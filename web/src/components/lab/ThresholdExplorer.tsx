// ThresholdExplorer - move the alert line and watch the trade-off: the
// confusion matrix, recall and false-alarm rate all come from the hold-out
// threshold sweep in metrics.json (one row per 1% step).
import { useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { pct, type Metrics, type SweepRow } from "../../lib/metrics";
import { INK, SERIES } from "./chart";

const W = 600, H = 250, L = 40, R = 16, T = 14, B = 34;
const x = (t: number) => L + t * (W - L - R);
const y = (v: number) => T + (1 - v) * (H - T - B);

function Cell({ n, label, total, good }: { n: number; label: string; total: number; good: boolean }) {
  return (
    <div className="rounded-lg p-3 bg-panel-2" style={{ borderLeft: `4px solid ${good ? SERIES.blue : SERIES.orange}` }}>
      <div className="text-2xl font-semibold tabular">{n}</div>
      <div className="text-sm">{label}</div>
      <div className="text-[11px] text-ink-3 tabular">{pct(n / total)}%</div>
    </div>
  );
}

export default function ThresholdExplorer({ m }: { m: Metrics }) {
  const { t } = useTranslation();
  const sweep = m.threshold_sweep;
  const chosen = Math.round(m.threshold.value * 100) / 100;
  const [thr, setThr] = useState(chosen);
  const [hover, setHover] = useState<SweepRow | null>(null);
  const svg = useRef<SVGSVGElement>(null);
  const row = (v: number) => sweep.reduce((a, b) => (Math.abs(b.threshold - v) < Math.abs(a.threshold - v) ? b : a));
  const r = row(thr);
  const pos = r.tp + r.fn, neg = r.fp + r.tn;

  const line = (key: "recall" | "false_alarm_rate") =>
    sweep.map((s, i) => `${i ? "L" : "M"}${x(s.threshold).toFixed(1)},${y(s[key]).toFixed(1)}`).join("");
  const fromPointer = (e: { clientX: number }) => {
    const box = svg.current!.getBoundingClientRect();
    const v = ((e.clientX - box.left) / box.width * W - L) / (W - L - R);
    return row(Math.max(0.01, Math.min(0.99, v)));
  };
  const labelAt = row(0.6);

  return (
    <div className="grid lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)] gap-6">
      <div>
        <div className="flex items-center gap-3 flex-wrap">
          <label className="label" htmlFor="thr">{t("lab.threshold")}</label>
          <input id="thr" type="range" min={0.01} max={0.99} step={0.01} value={thr}
            onChange={(e) => setThr(+e.target.value)} className="flex-1 min-w-40" />
          <span className="tabular font-semibold w-12 text-right">{pct(thr)}%</span>
          <button onClick={() => setThr(chosen)} disabled={thr === chosen}
            className="text-xs px-2 py-1 rounded-md border border-line disabled:opacity-40">{t("lab.reset", { v: pct(chosen) })}</button>
        </div>
        <div className="flex gap-4 text-xs text-ink-2 mt-3" aria-hidden>
          <span className="flex items-center gap-1.5"><span className="w-4 h-0.5" style={{ background: SERIES.blue }} />{t("lab.recall")}</span>
          <span className="flex items-center gap-1.5"><span className="w-4 h-0.5" style={{ background: SERIES.orange }} />{t("lab.farRate")}</span>
        </div>
        <div className="relative">
          <svg ref={svg} viewBox={`0 0 ${W} ${H}`} className="w-full block cursor-crosshair" role="img" aria-label={t("lab.chartThr")}
            onPointerMove={(e) => setHover(fromPointer(e))} onPointerLeave={() => setHover(null)}
            onClick={(e) => setThr(fromPointer(e).threshold)}>
            {[0, 0.25, 0.5, 0.75, 1].map((v) => (
              <g key={v}>
                <line x1={L} x2={W - R} y1={y(v)} y2={y(v)} stroke={INK.grid} />
                <text x={L - 6} y={y(v) + 4} textAnchor="end" fontSize={11} fill={INK.axis}>{v * 100}%</text>
              </g>
            ))}
            {[0, 0.2, 0.4, 0.6, 0.8, 1].map((v) => (
              <text key={v} x={x(v)} y={H - B + 16} textAnchor="middle" fontSize={11} fill={INK.axis}>{Math.round(v * 100)}%</text>
            ))}
            <text x={(L + W - R) / 2} y={H - 4} textAnchor="middle" fontSize={11} fill={INK.text}>{t("lab.threshold")}</text>
            <line x1={x(chosen)} x2={x(chosen)} y1={T} y2={H - B} stroke={INK.axis} strokeDasharray="3 3" />
            <path d={line("recall")} fill="none" stroke={SERIES.blue} strokeWidth={2} />
            <path d={line("false_alarm_rate")} fill="none" stroke={SERIES.orange} strokeWidth={2} />
            <text x={x(0.6)} y={y(labelAt.recall) - 8} fontSize={12} fill={INK.strong}>{t("lab.recall")}</text>
            <text x={x(0.6)} y={y(labelAt.false_alarm_rate) - 8} fontSize={12} fill={INK.strong}>{t("lab.farRate")}</text>
            <line x1={x(r.threshold)} x2={x(r.threshold)} y1={T} y2={H - B} stroke={INK.strong} strokeWidth={1.5} />
            {[["recall", SERIES.blue], ["false_alarm_rate", SERIES.orange]].map(([k, c]) => (
              <circle key={k} cx={x(r.threshold)} cy={y(r[k as "recall"])} r={5} fill={c} stroke="#171a20" strokeWidth={2} />
            ))}
            {hover && <line x1={x(hover.threshold)} x2={x(hover.threshold)} y1={T} y2={H - B} stroke={INK.text} strokeWidth={1} opacity={0.6} />}
          </svg>
          {hover && (
            <div className="absolute top-2 pointer-events-none panel px-2 py-1 text-xs tabular shadow-lg"
              style={{ left: `${(x(hover.threshold) / W) * 100}%`, transform: hover.threshold > 0.6 ? "translateX(calc(-100% - 8px))" : "translateX(8px)" }}>
              <div className="font-semibold">{t("lab.threshold")} {pct(hover.threshold)}%</div>
              <div>{t("lab.recall")}: {pct(hover.recall)}%</div>
              <div>{t("lab.farRate")}: {pct(hover.false_alarm_rate)}%</div>
            </div>
          )}
        </div>
        <p className="text-xs text-ink-3 mt-1">{t("lab.chosenBy")}</p>
      </div>

      <div>
        <div className="grid grid-cols-[auto_1fr_1fr] gap-2 items-stretch text-center">
          <div />
          <div className="label self-end">{t("lab.predAlert")}</div>
          <div className="label self-end">{t("lab.predQuiet")}</div>
          <div className="label text-right self-center w-24">{t("lab.actualImminent")}</div>
          <Cell n={r.tp} label={t("lab.caught")} total={pos} good />
          <Cell n={r.fn} label={t("lab.missed")} total={pos} good={false} />
          <div className="label text-right self-center w-24">{t("lab.actualQuiet")}</div>
          <Cell n={r.fp} label={t("lab.falseAlarm")} total={neg} good={false} />
          <Cell n={r.tn} label={t("lab.quiet")} total={neg} good />
        </div>
        <p className="text-sm mt-4 leading-relaxed">
          {t("lab.thrSummary", { t: pct(r.threshold), tp: r.tp, pos, recall: pct(r.recall), fp: r.fp, neg, far: pct(r.false_alarm_rate), precision: pct(r.precision) })}
        </p>
      </div>
    </div>
  );
}

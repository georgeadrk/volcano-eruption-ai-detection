// LabCharts - three small charts read straight from metrics.json:
//   Reliability   predicted probability vs how often it really was imminent
//   ByDistance    average probability in ten groups, far -> close to eruption
//   Importance    which features the model relies on most
// Hover any dot or bar for its exact numbers.
import { useTranslation } from "react-i18next";
import { fmt, pct, type Metrics } from "../../lib/metrics";
import { shortName } from "../WhyPanel";
import { barPath, columnPath, INK, SERIES } from "./chart";

export function Reliability({ m }: { m: Metrics }) {
  const { t } = useTranslation();
  const S = 300, P = 40, E = 12;
  const sx = (v: number) => P + v * (S - P - E);
  const sy = (v: number) => S - P + -v * (S - P - E);
  const pts = m.reliability_curve;
  return (
    <svg viewBox={`0 0 ${S} ${S}`} className="w-full max-w-[340px] block" role="img" aria-label={t("lab.relTitle")}>
      {[0, 0.5, 1].map((v) => (
        <g key={v}>
          <line x1={P} x2={S - E} y1={sy(v)} y2={sy(v)} stroke={INK.grid} />
          <line x1={sx(v)} x2={sx(v)} y1={E} y2={S - P} stroke={INK.grid} />
          <text x={P - 6} y={sy(v) + 4} textAnchor="end" fontSize={11} fill={INK.axis}>{v * 100}%</text>
          <text x={sx(v)} y={S - P + 16} textAnchor="middle" fontSize={11} fill={INK.axis}>{v * 100}%</text>
        </g>
      ))}
      <text x={(P + S - E) / 2} y={S - 6} textAnchor="middle" fontSize={11} fill={INK.text}>{t("lab.predicted")}</text>
      <text transform={`translate(11 ${(E + S - P) / 2}) rotate(-90)`} textAnchor="middle" fontSize={11} fill={INK.text}>{t("lab.observed")}</text>
      <line x1={sx(0)} y1={sy(0)} x2={sx(1)} y2={sy(1)} stroke={INK.axis} strokeDasharray="4 4" />
      {/* key for the diagonal, in the empty lower-right corner */}
      <line x1={sx(0.55)} x2={sx(0.63)} y1={sy(0.12)} y2={sy(0.12)} stroke={INK.axis} strokeDasharray="4 4" />
      <text x={sx(0.66)} y={sy(0.12) + 4} fontSize={11} fill={INK.axis}>{t("lab.perfect")}</text>
      <path d={pts.map((p, i) => `${i ? "L" : "M"}${sx(p.mean_predicted)},${sy(p.observed_rate)}`).join("")} fill="none" stroke={SERIES.blue} strokeWidth={2} />
      {pts.map((p) => (
        <circle key={p.bin} cx={sx(p.mean_predicted)} cy={sy(p.observed_rate)} r={5} fill={SERIES.blue} stroke="#171a20" strokeWidth={2}>
          <title>{`${t("lab.predicted")}: ${pct(p.mean_predicted)}%\n${t("lab.observed")}: ${pct(p.observed_rate)}%\n${p.n} ${t("lab.recordings")}`}</title>
        </circle>
      ))}
      {/* invisible bigger hit targets so the tooltip is easy to reach */}
      {pts.map((p) => (
        <circle key={`hit${p.bin}`} cx={sx(p.mean_predicted)} cy={sy(p.observed_rate)} r={12} fill="transparent">
          <title>{`${t("lab.predicted")}: ${pct(p.mean_predicted)}%\n${t("lab.observed")}: ${pct(p.observed_rate)}%\n${p.n} ${t("lab.recordings")}`}</title>
        </circle>
      ))}
    </svg>
  );
}

export function ByDistance({ m }: { m: Metrics }) {
  const { t } = useTranslation();
  const W = 420, H = 230, L = 40, R = 10, T = 12, B = 40;
  const groups = m.probability_by_time_to_eruption;
  const slot = (W - L - R) / groups.length;
  const bw = Math.min(24, slot * 0.6);
  const y = (v: number) => T + (1 - v) * (H - T - B);
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="w-full block" role="img" aria-label={t("lab.decTitle")}>
      {[0, 0.5, 1].map((v) => (
        <g key={v}>
          <line x1={L} x2={W - R} y1={y(v)} y2={y(v)} stroke={INK.grid} />
          <text x={L - 6} y={y(v) + 4} textAnchor="end" fontSize={11} fill={INK.axis}>{v * 100}%</text>
        </g>
      ))}
      <line x1={L} x2={W - R} y1={y(m.threshold.value)} y2={y(m.threshold.value)} stroke={INK.axis} strokeDasharray="3 3" />
      <text x={L + 4} y={y(m.threshold.value) - 4} fontSize={10} fill={INK.axis}>{t("lab.threshold")} {pct(m.threshold.value)}%</text>
      {groups.map((g, i) => {
        const cx = L + slot * (i + 0.5);
        const top = y(g.mean_probability);
        return (
          <g key={g.bucket}>
            <path d={columnPath(cx - bw / 2, top, bw, H - B - top)} fill={SERIES.blue} />
            <rect x={cx - slot / 2} y={T} width={slot} height={H - T - B} fill="transparent">
              <title>{`${t("lab.meanProb")}: ${pct(g.mean_probability)}%\n${t("lab.alerted")}: ${pct(g.share_alerted)}%`}</title>
            </rect>
          </g>
        );
      })}
      <text x={L + slot * (groups.length - 0.5)} y={y(groups.at(-1)!.mean_probability) - 6} textAnchor="middle" fontSize={11} fill={INK.strong}>
        {pct(groups.at(-1)!.mean_probability)}%
      </text>
      <text x={L + slot * 0.5} y={y(groups[0].mean_probability) - 6} textAnchor="middle" fontSize={11} fill={INK.strong}>
        {pct(groups[0].mean_probability)}%
      </text>
      <text x={L} y={H - B + 18} fontSize={11} fill={INK.text}>← {t("lab.farFrom")}</text>
      <text x={W - R} y={H - B + 18} textAnchor="end" fontSize={11} fill={INK.text}>{t("lab.closeTo")} →</text>
    </svg>
  );
}

export function Importance({ m, top = 10 }: { m: Metrics; top?: number }) {
  const { t, i18n } = useTranslation();
  const rows = [...m.feature_importance].sort((a, b) => b.permutation_pr_auc_drop - a.permutation_pr_auc_drop).slice(0, top);
  const max = rows[0].permutation_pr_auc_drop;
  const ROW = 26, LABEL = 250, W = 560, VAL = 54;
  const H = rows.length * ROW;
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="w-full block" role="img" aria-label={t("lab.impTitle")}>
      {rows.map((r, i) => {
        const w = Math.max(1, (r.permutation_pr_auc_drop / max) * (W - LABEL - VAL));
        const yy = i * ROW;
        return (
          <g key={r.feature}>
            <text x={LABEL - 8} y={yy + 17} textAnchor="end" fontSize={12} fill={INK.strong}>{shortName(r.feature, t)}</text>
            <path d={barPath(LABEL, yy + 6, w, 14)} fill={SERIES.blue} />
            <text x={LABEL + w + 6} y={yy + 17} fontSize={11} fill={INK.text} className="tabular">{fmt(r.permutation_pr_auc_drop, i18n.language, 3)}</text>
            <rect x={0} y={yy} width={W} height={ROW} fill="transparent">
              <title>{`${r.description}\nPR-AUC −${fmt(r.permutation_pr_auc_drop, i18n.language, 3)} (± ${fmt(r.permutation_std, i18n.language, 3)})`}</title>
            </rect>
          </g>
        );
      })}
    </svg>
  );
}

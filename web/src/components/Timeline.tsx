// Timeline - the whole scenario at a glance: the model's (12 h averaged)
// probability, then two lanes on the same time axis - when the AI would warn
// and the official PVMBG level - plus the scrubber. The gap between the lanes
// is the headline number.
import { useMemo } from "react";
import { useTranslation } from "react-i18next";
import { usePlayer } from "../lib/player";
import { COLORS, LEVELS } from "../lib/levels";
import { formatHour, hourOf } from "../lib/scenario";

const W = 1000; // SVG units; stretched to the panel width

/** Runs of equal values: [start, end, value]. */
function runs<T>(values: ArrayLike<T>): [number, number, T][] {
  const out: [number, number, T][] = [];
  let start = 0;
  for (let i = 1; i <= values.length; i++) {
    if (i === values.length || values[i] !== values[start]) {
      out.push([start, i, values[start]]);
      start = i;
    }
  }
  return out;
}

export default function Timeline() {
  const { t, i18n } = useTranslation();
  const sc = usePlayer((s) => s.scenario)!;
  const smooth = usePlayer((s) => s.smooth)!;
  const hour = usePlayer((s) => s.hour);
  const setHour = usePlayer((s) => s.setHour);
  const n = sc.n_hours;
  const x = (h: number) => (h / (n - 1)) * W;

  // Static drawings: computed once per scenario, not on every frame.
  const { path, aiRuns, levelRuns, ticks, headline } = useMemo(() => {
    const step = Math.max(1, Math.floor(n / W));
    let d = "";
    for (let i = 0; i < n; i += step) d += `${i ? "L" : "M"}${x(i).toFixed(1)},${(60 - smooth[i] * 56).toFixed(1)}`;
    const warning = Array.from(smooth, (p) => p >= sc.threshold);
    const ticks = sc.events.filter((e) => e.pause).map((e) => ({ h: hourOf(sc, e.time), real: e.real }));

    // Headline: first sustained AI warning vs official Siaga and the onset.
    const s = sc.summary;
    const days = (a: string, b: string) => Math.round(Math.abs(hourOf(sc, a) - hourOf(sc, b)) / 24);
    let headline: string;
    if (!s.first_sustained_warning) headline = t("sim.gapMissed");
    else if (s.first_official_siaga_or_higher && s.hours_ai_ahead_of_official_siaga! > 0)
      headline = t("sim.gapAhead", { days: days(s.first_sustained_warning, s.first_official_siaga_or_higher) });
    else if (s.first_official_siaga_or_higher)
      headline = t("sim.gapBehind", { days: days(s.first_sustained_warning, s.first_official_siaga_or_higher) })
        + " · " + t("sim.gapLead", { days: days(s.first_sustained_warning, sc.onset) });
    else headline = t("sim.gapLead", { days: days(s.first_sustained_warning, sc.onset) });
    return { path: d, aiRuns: runs(warning), levelRuns: runs(sc.official_level), ticks, headline };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sc, smooth, t]);

  return (
    <div className="panel p-3">
      <div className="flex items-baseline justify-between gap-4 mb-1">
        <span className="label">{t("sim.timeline")}</span>
        <span className="text-sm font-semibold text-ai text-right">{headline}</span>
      </div>
      <svg viewBox={`0 0 ${W} 100`} preserveAspectRatio="none" className="w-full h-24 block"
        role="img" aria-label="Probability over the whole scenario with AI warning and official level lanes">
        <line x1={0} x2={W} y1={60 - sc.threshold * 56} y2={60 - sc.threshold * 56}
          stroke={COLORS.threshold} strokeDasharray="4 4" strokeWidth={1} vectorEffect="non-scaling-stroke" />
        <path d={path} fill="none" stroke={COLORS.ai} strokeWidth={2} vectorEffect="non-scaling-stroke" />
        {ticks.map((k, i) => (
          <line key={i} x1={x(k.h)} x2={x(k.h)} y1={0} y2={62} stroke={k.real ? "#d0d4da" : COLORS.sim}
            strokeWidth={1} strokeDasharray="2 3" vectorEffect="non-scaling-stroke" opacity={0.5} />
        ))}
        {/* lane 1: AI warning */}
        {aiRuns.filter(([, , on]) => on).map(([a, b], i) => (
          <rect key={i} x={x(a)} width={Math.max(1, x(b) - x(a))} y={66} height={13} fill={COLORS.ai} />
        ))}
        {/* lane 2: official level */}
        {levelRuns.map(([a, b, lv], i) => (
          <rect key={i} x={x(a)} width={x(b) - x(a)} y={84} height={13} fill={LEVELS[lv].color} />
        ))}
        <line x1={x(hour)} x2={x(hour)} y1={0} y2={100} stroke="#ffffff" strokeWidth={1.5} vectorEffect="non-scaling-stroke" />
      </svg>
      <div className="flex justify-between text-[11px] text-ink-3 -mt-0.5">
        <span>{t("sim.aiLane")} · {t("sim.officialLane")}</span>
        <span className="flex gap-3">
          {[1, 2, 3, 4].filter((l) => sc.official_level.includes(l)).map((l) => (
            <span key={l} className="flex items-center gap-1">
              <span className="inline-block w-2.5 h-2.5 rounded-sm" style={{ background: LEVELS[l].color }} />
              {LEVELS[l].name}
            </span>
          ))}
        </span>
      </div>
      <input type="range" min={0} max={n - 1} step={1} value={Math.round(hour)}
        onChange={(e) => setHour(+e.target.value)} className="w-full mt-2" aria-label="Scenario time" />
      <div className="flex justify-between text-[11px] text-ink-3">
        <span>{formatHour(sc, 0, i18n.language, false)}</span>
        <span className="text-center">{t("sim.leadCaveat")}</span>
        <span>{formatHour(sc, n - 1, i18n.language, false)}</span>
      </div>
    </div>
  );
}

// SignalChart - one live signal: the last 7 days up to "now", its trailing
// 7-day average, and the change over the last 24 hours.
//
// smoothHours (seismic features only): each scenario hour is a different INGV
// recording, and Kaggle rescaled every recording separately, so the raw hourly
// values jump around. With smoothHours the main line, the big number and the
// 24 h change use the trailing mean over that many hours (the same window the
// probability uses); the raw hourly values stay visible as a faint line.
import { useMemo } from "react";
import { useTranslation } from "react-i18next";
import { ArrowDownRight, ArrowUpRight } from "lucide-react";
import { COLORS } from "../lib/levels";
import { trailingMean } from "../lib/scenario";

const WINDOW = 168; // hours = 7 days

function mean(values: ArrayLike<number | null>, a: number, b: number) {
  let sum = 0, n = 0;
  for (let i = Math.max(0, a); i < b; i++) if (values[i] != null) { sum += values[i]!; n++; }
  return n ? sum / n : null;
}

export default function SignalChart({ label, values, hour, unit, color = COLORS.ai, simulated = false, digits = 0, smoothHours, tip }: {
  label: string; values: (number | null)[]; hour: number; unit: string;
  color?: string; simulated?: boolean | "partly"; digits?: number;
  smoothHours?: number; // draw (and report) the trailing mean over this many hours
  tip?: string; // tooltip on the label
}) {
  const { t, i18n } = useTranslation();
  const now = Math.floor(hour);
  const start = Math.max(0, now - WINDOW + 1);
  // The series the numbers and the main line use: smoothed or as is.
  const main = useMemo<(number | null)[]>(
    () => (smoothHours ? Array.from(trailingMean(values.map((v) => v ?? 0), smoothHours)) : values),
    [values, smoothHours]);
  // y-scale fixed per signal (whole scenario), so the line doesn't jump around.
  // When smoothed, the scale follows the smoothed line; raw spikes are clipped.
  const max = useMemo(() => Math.max(...main.map((v) => v ?? 0)) || 1, [main]);
  const avg7 = mean(main, now - WINDOW + 1, now + 1);
  const last24 = mean(main, now - 23, now + 1);
  const prev24 = mean(main, now - 47, now - 23);
  const change = last24 != null && prev24 ? (last24 - prev24) / Math.abs(prev24) : null;
  const current = main[now];

  const y = (v: number) => 38 - (Math.min(v, max * 1.05) / max) * 34;
  const line = (series: (number | null)[]) => {
    const shown = series.slice(start, now + 1);
    return shown.map((v, i) => (v == null ? "" : `${i && shown[i - 1] != null ? "L" : "M"}${(i / (WINDOW - 1)) * 200},${y(v)}`)).join("");
  };
  const fmt = (v: number) => v.toLocaleString(i18n.language === "id" ? "id-ID" : "en-US", { minimumFractionDigits: digits, maximumFractionDigits: digits });

  return (
    <div className="py-2 border-t border-line first:border-t-0">
      <div className="flex items-baseline gap-2">
        <span className={`label flex-1 ${tip ? "cursor-help" : ""}`} title={tip}>
          {label} {simulated && <span className="sim-tag">{simulated === "partly" ? `${t("common.real")} + ${t("common.simulated")}` : t("common.simulated")}</span>}
        </span>
        <span className="tabular font-semibold">{current == null ? "–" : fmt(current)}<span className="text-ink-3 text-xs"> {unit}</span></span>
        {change != null && Math.abs(change) >= 0.005 && (
          <span className={`tabular text-xs flex items-center ${change > 0 ? "text-ink" : "text-ink-2"}`} title={t("sim.trend24")}>
            {change > 0 ? <ArrowUpRight size={14} aria-hidden /> : <ArrowDownRight size={14} aria-hidden />}
            {Math.round(change * 100)}% {t("sim.trend24")}
          </span>
        )}
      </div>
      <svg viewBox="0 0 200 40" preserveAspectRatio="none" className="w-full h-10 block overflow-hidden" aria-hidden>
        {avg7 != null && (
          <line x1={0} x2={200} y1={y(avg7)} y2={y(avg7)} stroke={COLORS.threshold} strokeDasharray="3 3"
            strokeWidth={1} vectorEffect="non-scaling-stroke" />
        )}
        {smoothHours && (
          <path d={line(values)} fill="none" stroke={color} strokeWidth={0.75} opacity={0.3}
            vectorEffect="non-scaling-stroke" strokeLinejoin="round" />
        )}
        <path d={line(main)} fill="none" stroke={color} strokeWidth={smoothHours ? 2 : 1.5} vectorEffect="non-scaling-stroke" strokeLinejoin="round" />
      </svg>
      <div className="text-[11px] text-ink-3">- - {t("sim.avg7")}</div>
    </div>
  );
}

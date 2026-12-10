// Gauge - half-circle dial for the model's probability, with the alert line.
import { COLORS } from "../lib/levels";

const R = 80;
const CX = 100;
const CY = 95;
/** Point on the arc for a probability 0..1 (left = 0, right = 1). */
function at(p: number, r = R) {
  const a = Math.PI * (1 - p);
  return [CX + r * Math.cos(a), CY - r * Math.sin(a)];
}
function arc(p0: number, p1: number) {
  const [x0, y0] = at(p0);
  const [x1, y1] = at(p1);
  return `M ${x0} ${y0} A ${R} ${R} 0 0 1 ${x1} ${y1}`;
}

export default function Gauge({ p, threshold }: { p: number; threshold: number }) {
  const [tx0, ty0] = at(threshold, R - 12);
  const [tx1, ty1] = at(threshold, R + 12);
  const above = p >= threshold;
  return (
    <svg viewBox="0 0 200 110" className="w-full max-w-[260px]" role="img"
      aria-label={`Eruption probability ${Math.round(p * 100)} percent`}>
      <path d={arc(0, 1)} stroke={COLORS.grid} strokeWidth={14} fill="none" strokeLinecap="round" />
      {p > 0.001 && (
        <path d={arc(0, Math.min(p, 0.999))} stroke={COLORS.ai} strokeWidth={14} fill="none" strokeLinecap="round" />
      )}
      <line x1={tx0} y1={ty0} x2={tx1} y2={ty1} stroke={COLORS.threshold} strokeWidth={2} />
      <text x={CX} y={CY - 8} textAnchor="middle" fontSize={34} fontWeight={600}
        fill="currentColor" className="tabular">{Math.round(p * 100)}%</text>
      <text x={CX} y={CY + 10} textAnchor="middle" fontSize={10} fill={above ? COLORS.ai : COLORS.threshold}>
        {above ? "▲" : "▼"} {Math.round(threshold * 100)}% line
      </text>
    </svg>
  );
}

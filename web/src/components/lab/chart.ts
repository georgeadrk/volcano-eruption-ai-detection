// chart.ts - shared drawing helpers for the Model Lab charts (plain SVG).
// Marks follow one style: 1px solid gridlines, 2px lines, bars at most 24px
// thick with a 4px rounded data end and a square end on the baseline.
export const INK = { grid: "#2c313b", axis: "#7c8491", text: "#a3aab5", strong: "#eceef1" };
export const SERIES = { blue: "#338ced", orange: "#e76624" }; // validated pair on the dark panel

/** Vertical bar growing up from the baseline, rounded at the top. */
export function columnPath(x: number, y: number, w: number, h: number) {
  const r = Math.min(4, h, w / 2);
  return `M${x},${y + h}V${y + r}Q${x},${y} ${x + r},${y}H${x + w - r}Q${x + w},${y} ${x + w},${y + r}V${y + h}Z`;
}
/** Horizontal bar growing right from the baseline, rounded at the right end. */
export function barPath(x: number, y: number, w: number, h: number) {
  const r = Math.min(4, w, h / 2);
  return `M${x},${y}H${x + w - r}Q${x + w},${y} ${x + w},${y + r}V${y + h - r}Q${x + w},${y + h} ${x + w - r},${y + h}H${x}Z`;
}

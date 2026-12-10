// levels.ts - PVMBG alert levels. Colour is always paired with the word and an
// icon, never colour alone (SPEC.md, "Visual and UX rules").
import { AlertCircle, AlertTriangle, CheckCircle2, OctagonAlert, type LucideIcon } from "lucide-react";

export interface LevelStyle {
  roman: string;
  name: string; // official Indonesian name, used in both languages
  color: string;
  Icon: LucideIcon;
}

export const LEVELS: Record<number, LevelStyle> = {
  1: { roman: "I", name: "Normal", color: "#0aac23", Icon: CheckCircle2 },
  2: { roman: "II", name: "Waspada", color: "#fbb315", Icon: AlertCircle },
  3: { roman: "III", name: "Siaga", color: "#f18a59", Icon: AlertTriangle },
  4: { roman: "IV", name: "Awas", color: "#dc3c3d", Icon: OctagonAlert },
};

/** Chart colours (reference data-viz palette, dark mode). */
export const COLORS = {
  ai: "#338ced", // the model's probability and warnings
  threshold: "#9c9c9c",
  grid: "#303030",
  axis: "#474747",
  sim: "#9887ef", // simulated streams
};

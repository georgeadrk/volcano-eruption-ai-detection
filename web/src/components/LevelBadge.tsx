// LevelBadge - official PVMBG level: colour + icon + word, never colour alone.
import { LEVELS } from "../lib/levels";

export default function LevelBadge({ level, large = false }: { level: number; large?: boolean }) {
  const s = LEVELS[level];
  return (
    <span className={`inline-flex items-center gap-2 rounded-lg font-semibold ${large ? "px-3 py-2 text-lg" : "px-2 py-1 text-sm"}`}
      style={{ border: `1.5px solid ${s.color}`, background: `${s.color}22` }}>
      <s.Icon size={large ? 20 : 16} color={s.color} aria-hidden />
      Level {s.roman} · {s.name}
    </span>
  );
}

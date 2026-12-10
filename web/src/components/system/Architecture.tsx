// Architecture - the IoT chain from sensors to warnings, as clickable cards.
// Left to right: field sensors -> edge node -> gateway -> model -> officer ->
// public warnings. Below it, the tsunami fast path that skips the human step.
// Each card says whether that part is real data, simulated, or a proposal.
import { useState } from "react";
import { useTranslation } from "react-i18next";
import {
  Activity, Antenna, ArrowRight, Bot, Camera, Cpu, HeartPulse, Mountain, Plane, Ship, Siren, UserCheck, Users, Waves,
  type LucideIcon,
} from "lucide-react";

type Tag = "real" | "sim" | "partly" | "proposed" | "human";
interface Node { id: string; Icon: LucideIcon; tag: Tag }

const COLUMNS: { key: string; nodes: Node[] }[] = [
  { key: "sensors", nodes: [
    { id: "seismo", Icon: Activity, tag: "real" },
    { id: "deform", Icon: Mountain, tag: "partly" },
    { id: "camera", Icon: Camera, tag: "sim" },
    { id: "sealevel", Icon: Waves, tag: "sim" },
  ] },
  { key: "edge", nodes: [{ id: "edge", Icon: Cpu, tag: "proposed" }] },
  { key: "gateway", nodes: [{ id: "gateway", Icon: Antenna, tag: "proposed" }] },
  { key: "model", nodes: [{ id: "model", Icon: Bot, tag: "real" }, { id: "health", Icon: HeartPulse, tag: "sim" }] },
  { key: "officer", nodes: [{ id: "officer", Icon: UserCheck, tag: "human" }] },
  { key: "public", nodes: [
    { id: "residents", Icon: Users, tag: "sim" },
    { id: "aviation", Icon: Plane, tag: "sim" },
    { id: "coast", Icon: Ship, tag: "sim" },
  ] },
];
const SIRENS: Node = { id: "sirens", Icon: Siren, tag: "sim" };
const TAG_STYLE: Record<Tag, string> = {
  real: "text-ai border-ai/50",
  sim: "text-sim border-sim/50",
  partly: "text-sim border-sim/50",
  proposed: "text-ink-2 border-line",
  human: "text-ink border-ink-3",
};

function Card({ node, selected, onSelect }: { node: Node; selected: boolean; onSelect: () => void }) {
  const { t } = useTranslation();
  return (
    <button onClick={onSelect} aria-pressed={selected}
      className={`w-full text-left rounded-lg p-2.5 bg-panel-2 border transition-colors ${selected ? "border-ai" : "border-line hover:border-ink-3"}`}>
      <div className="flex items-center gap-2 font-medium text-sm">
        <node.Icon size={16} className="shrink-0 text-ink-2" aria-hidden />{t(`sys.nodes.${node.id}.title`)}
      </div>
      <div className="text-xs text-ink-2 mt-0.5">{t(`sys.nodes.${node.id}.short`)}</div>
      <span className={`inline-block mt-1.5 text-[10px] border rounded px-1 ${TAG_STYLE[node.tag]}`}>{t(`sys.tags.${node.tag}`)}</span>
    </button>
  );
}

export default function Architecture() {
  const { t } = useTranslation();
  const [sel, setSel] = useState("model");
  const all = [...COLUMNS.flatMap((c) => c.nodes), SIRENS];
  const current = all.find((n) => n.id === sel)!;

  return (
    <div>
      <div className="flex flex-col lg:flex-row lg:items-center gap-2">
        {COLUMNS.map((col, i) => (
          <div key={col.key} className="contents">
            {i > 0 && <ArrowRight className="text-ink-3 shrink-0 self-center rotate-90 lg:rotate-0" size={18} aria-hidden />}
            <div className="flex-1 min-w-0">
              <div className="label mb-1.5 text-center">{t(`sys.cols.${col.key}`)}</div>
              <div className="space-y-2">
                {col.nodes.map((n) => <Card key={n.id} node={n} selected={sel === n.id} onSelect={() => setSel(n.id)} />)}
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Tsunami fast path: sea level -> gateway -> sirens, no human step */}
      <div className="mt-4 rounded-lg border-2 border-dashed p-3 flex flex-col md:flex-row md:items-center gap-3" style={{ borderColor: "#dc3c3d88" }}>
        <div className="flex items-center gap-2 font-semibold shrink-0" style={{ color: "#eb6263" }}>
          <Siren size={18} aria-hidden /> {t("sys.fastPath")}
        </div>
        <p className="text-sm text-ink-2 flex-1">{t("sys.fastPathText")}</p>
        <div className="md:w-48 shrink-0"><Card node={SIRENS} selected={sel === "sirens"} onSelect={() => setSel("sirens")} /></div>
      </div>

      <div className="mt-4 panel p-4 bg-panel-2" aria-live="polite">
        <div className="flex items-center gap-2 font-semibold">
          <current.Icon size={18} aria-hidden /> {t(`sys.nodes.${sel}.title`)}
          <span className={`text-[10px] border rounded px-1 font-normal ${TAG_STYLE[current.tag]}`}>{t(`sys.tags.${current.tag}`)}</span>
        </div>
        <p className="text-sm mt-1.5">{t(`sys.nodes.${sel}.detail`)}</p>
      </div>
    </div>
  );
}

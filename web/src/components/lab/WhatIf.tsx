// WhatIf - lecturers move three signals and the real ONNX model answers.
// Each slider shows the signal on the loudest sensor as a multiple of its
// normal level; moving it scales that signal on every sensor (both the
// "typical" and the "loudest" column), so the row stays realistic.
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { explain, loadModel, type Contribution, type ModelInfo } from "../../lib/model";
import { hourOf, loadScenario } from "../../lib/scenario";
import { pct } from "../../lib/metrics";
import Gauge from "../Gauge";
import { shortName } from "../WhyPanel";

const SIGNALS = [
  { key: "rsam", label: "RSAM (2–5 Hz tremor)" },
  { key: "dsar", label: "DSAR (MF/HF)" },
  { key: "zcr", label: "Zero-crossing rate" },
];

export default function WhatIf() {
  const { t } = useTranslation();
  const [info, setInfo] = useState<ModelInfo | null>(null);
  const [normal, setNormal] = useState<number[] | null>(null);
  const [before, setBefore] = useState<number[] | null>(null);
  const [row, setRow] = useState<number[] | null>(null);
  const [result, setResult] = useState<{ probability: number; parts: Contribution[] } | null>(null);

  // Presets: every feature at its normal median, and a real recording from
  // the Krakatau 2026 scenario six hours before the eruption.
  useEffect(() => {
    (async () => {
      const { info } = await loadModel();
      const sc = await loadScenario("krakatau-2026");
      const med = info.features.map((f) => f.median);
      setInfo(info);
      setNormal(med);
      setBefore(sc.features[Math.round(hourOf(sc, sc.onset)) - 6]);
      setRow(med);
    })();
  }, []);

  useEffect(() => {
    if (row) explain(row).then(setResult);
  }, [row]);

  if (!info || !row || !normal || !before) return <p className="text-ink-2">{t("common.loading")}</p>;
  const col = (name: string) => info.features.find((f) => f.name === name)!;
  const ratio = (key: string) => row[col(`${key}_max`).index] / col(`${key}_max`).median;
  const setRatio = (key: string, r: number) => {
    const k = r / ratio(key);
    setRow(row.map((v, i) => (i === col(`${key}_med`).index || i === col(`${key}_max`).index ? v * k : v)));
  };
  const p = result?.probability ?? 0;
  const threshold = info.threshold;

  return (
    <div className="grid md:grid-cols-[minmax(0,3fr)_minmax(0,2fr)] gap-6">
      <div className="space-y-4">
        <div className="flex gap-2 flex-wrap">
          <button onClick={() => setRow(normal)} className="text-sm px-3 py-1.5 rounded-md border border-line hover:border-ai">{t("lab.presetNormal")}</button>
          <button onClick={() => setRow(before)} className="text-sm px-3 py-1.5 rounded-md border border-line hover:border-ai">{t("lab.presetBefore")}</button>
        </div>
        {SIGNALS.map((s) => {
          const r = ratio(s.key);
          return (
            <label key={s.key} className="block">
              <div className="flex justify-between text-sm">
                <span>{s.label}</span>
                <span className="tabular font-semibold">{r.toFixed(2)}{t("lab.ratio")}</span>
              </div>
              {/* log scale: 0.1x .. 10x normal, so 1x sits in the middle */}
              <input type="range" min={-1} max={1} step={0.01} value={Math.log10(Math.min(10, Math.max(0.1, r)))}
                onChange={(e) => setRatio(s.key, 10 ** +e.target.value)} className="w-full" />
              <div className="flex justify-between text-[11px] text-ink-3"><span>0.1×</span><span>1×</span><span>10×</span></div>
            </label>
          );
        })}
      </div>
      <div className="space-y-3">
        <Gauge p={p} threshold={threshold} />
        <div className={`text-sm font-semibold ${p >= threshold ? "text-ai" : "text-ink-2"}`}>
          {p >= threshold ? t("sim.aiOn") : t("sim.aiOff")} ({pct(threshold)}%)
        </div>
        <div>
          <div className="label">{t("sim.why")} <span className="text-ink-3">· {t("sim.whyHint")}</span></div>
          <ul className="mt-1 space-y-1">
            {result?.parts.slice(0, 3).map((c) => (
              <li key={c.feature.name} className="flex gap-2 text-sm">
                <span className={`w-14 text-right tabular font-semibold ${c.effect > 0 ? "text-ai" : "text-ink-2"}`}>
                  {c.effect > 0 ? "+" : "−"}{Math.abs(Math.round(c.effect * 100))} pt
                </span>
                <span className="truncate">{shortName(c.feature.name, t)}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
}

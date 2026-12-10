// WhyPanel - which signals push the probability up right now. For the current
// hour the model is re-run with each feature reset to its normal level
// (src/lib/model.ts, explain). Recomputed at most ~3 times a second.
import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { usePlayer } from "../lib/player";
import { explain, type Contribution } from "../lib/model";

const SHORT: Record<string, string> = {
  rsam: "RSAM (2–5 Hz tremor)", mf: "MF (4–8 Hz)", hf: "HF (8–16 Hz)", dsar: "DSAR (MF/HF)",
  std: "Signal spread (std)", kurtosis: "Spikiness (kurtosis)", peak: "Peak amplitude",
  zcr: "Zero-crossing rate", centroid: "Spectral centroid",
};
export function shortName(name: string, t: (k: string) => string) {
  const [base, how] = [name.slice(0, name.lastIndexOf("_")), name.slice(name.lastIndexOf("_") + 1)];
  return `${SHORT[base] ?? base}${how === "max" ? " · " + t("sim.loudest") : " · " + t("sim.typical")}`;
}

export default function WhyPanel() {
  const { t } = useTranslation();
  const sc = usePlayer((s) => s.scenario);
  const hourInt = usePlayer((s) => Math.floor(s.hour));
  const [parts, setParts] = useState<Contribution[]>([]);
  const last = useRef(0);
  const timer = useRef<number | undefined>(undefined);

  useEffect(() => {
    if (!sc) return;
    const run = () => {
      last.current = performance.now();
      explain(sc.features[hourInt]).then((r) => setParts(r.parts.slice(0, 3)));
    };
    window.clearTimeout(timer.current);
    const wait = Math.max(0, 300 - (performance.now() - last.current));
    timer.current = window.setTimeout(run, wait);
  }, [sc, hourInt]);

  return (
    <div>
      <div className="label">{t("sim.why")} <span className="text-ink-3">· {t("sim.whyHint")}</span></div>
      <ul className="mt-1 space-y-1">
        {parts.map((c) => {
          const ratio = c.feature.median ? c.value / c.feature.median : 1;
          const up = c.effect > 0;
          return (
            <li key={c.feature.name} className="flex items-center gap-2 text-sm">
              <span className={`w-14 text-right tabular font-semibold ${up ? "text-ai" : "text-ink-2"}`}>
                {up ? "+" : "−"}{Math.abs(Math.round(c.effect * 100))} pt
              </span>
              <span className="flex-1 truncate">{shortName(c.feature.name, t)}</span>
              <span className="tabular text-xs text-ink-3">{ratio.toFixed(1)}× {t("sim.normal")}</span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

// ModelLab - "show the model is real" (SPEC.md): scores on unseen data, the
// alert-line trade-off, calibration, what the model relies on, a live what-if,
// how it was trained, and its honest limits.
import { useEffect, useState, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router-dom";
import { Info } from "lucide-react";
import { fmt, loadMetrics, type Metrics, type ModelKey } from "../lib/metrics";
import ThresholdExplorer from "../components/lab/ThresholdExplorer";
import { ByDistance, Importance, Reliability } from "../components/lab/LabCharts";
import WhatIf from "../components/lab/WhatIf";

function Section({ id, title, note, children }: { id?: string; title: string; note?: string; children: ReactNode }) {
  return (
    <section id={id} className="panel p-5 scroll-mt-16">
      <h2 className="text-lg font-semibold">{title}</h2>
      {note && <p className="text-sm text-ink-2 mt-1">{note}</p>}
      <div className="mt-4">{children}</div>
    </section>
  );
}

function Stat({ value, label, note }: { value: string; label: string; note: string }) {
  return (
    <div className="panel p-4">
      <div className="text-3xl font-semibold tabular">{value}</div>
      <div className="font-medium mt-1">{label}</div>
      <div className="text-xs text-ink-3 mt-0.5">{note}</div>
    </div>
  );
}

const MODELS: [ModelKey, string][] = [["random_forest", "lab.rf"], ["lightgbm", "lab.lgbm"], ["lightgbm_calibrated", "lab.lgbmCal"]];

export default function ModelLab() {
  const { t, i18n } = useTranslation();
  const [m, setM] = useState<Metrics | null>(null);
  useEffect(() => { loadMetrics().then(setM); }, []);
  if (!m) return <div className="p-8 text-ink-2">{t("common.loading")}</div>;
  const lang = i18n.language;
  const used = m.holdout.lightgbm_calibrated;
  const n = (v: number, d = 3) => fmt(v, lang, d);

  return (
    <div className="max-w-6xl mx-auto px-4 py-8 space-y-5">
      <header>
        <h1 className="text-3xl font-semibold">{t("lab.title")}</h1>
        <p className="text-ink-2 mt-2 max-w-3xl">{t("lab.intro", { n: m.dataset.n_holdout })}</p>
      </header>

      <div className="grid sm:grid-cols-3 gap-3">
        <Stat value={n(used.pr_auc, 2)} label={t("lab.prAuc")} note={t("lab.prAucNote", { chance: n(m.chance_level.pr_auc, 2) })} />
        <Stat value={n(used.roc_auc, 2)} label={t("lab.rocAuc")} note={t("lab.rocAucNote")} />
        <Stat value={n(used.brier, 3)} label={t("lab.brier")} note={t("lab.brierNote")} />
      </div>

      {/* The main caveats, right under the big numbers (details: About page, ml/reports/RESULTS.md). */}
      <aside className="panel p-4 border-l-4 border-l-ink-3" aria-labelledby="lab-caveats">
        <h2 id="lab-caveats" className="font-semibold flex items-center gap-2"><Info size={16} aria-hidden /> {t("lab.caveatTitle")}</h2>
        <ul className="mt-2 space-y-1 text-sm text-ink-2 list-disc pl-5">
          {Object.keys(t("lab.caveats", { returnObjects: true }) as object).map((k) => <li key={k}>{t(`lab.caveats.${k}`)}</li>)}
        </ul>
        <Link to="/about" className="inline-block mt-2 text-sm text-ai hover:underline">{t("lab.caveatMore")} →</Link>
      </aside>

      <Section title={t("lab.compareTitle")}>
        <div className="overflow-x-auto">
          <table className="w-full text-sm tabular">
            <thead className="text-ink-2 text-left">
              <tr><th className="font-normal pb-2" rowSpan={2}>{t("lab.model")}</th>
                <th className="font-normal" colSpan={3}>{t("lab.holdout")}</th><th className="font-normal" colSpan={3}>{t("lab.cv")}</th></tr>
              <tr className="text-xs text-ink-3">{["PR-AUC", "ROC-AUC", "Brier", "PR-AUC", "ROC-AUC", "Brier"].map((h, i) => <th key={i} className="font-normal pb-2 pr-4">{h}</th>)}</tr>
            </thead>
            <tbody>
              {MODELS.map(([k, label]) => {
                const h = m.holdout[k], cv = m.cross_validation[k];
                const isUsed = k === "lightgbm_calibrated";
                return (
                  <tr key={k} className={`border-t border-line ${isUsed ? "font-semibold" : "text-ink-2"}`}>
                    <td className="py-2 pr-4">{t(label)}</td>
                    <td className="pr-4">{n(h.pr_auc)}</td><td className="pr-4">{n(h.roc_auc)}</td><td className="pr-4">{n(h.brier)}</td>
                    <td className="pr-4">{n(cv.pr_auc.mean)} ± {n(cv.pr_auc.std)}</td>
                    <td className="pr-4">{n(cv.roc_auc.mean)} ± {n(cv.roc_auc.std)}</td>
                    <td className="pr-4">{n(cv.brier.mean)} ± {n(cv.brier.std)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </Section>

      <Section id="lab-threshold" title={t("lab.thrTitle")} note={t("lab.thrIntro")}><ThresholdExplorer m={m} /></Section>

      <div className="grid lg:grid-cols-2 gap-5">
        <Section title={t("lab.relTitle")} note={t("lab.relNote")}><Reliability m={m} /></Section>
        <Section title={t("lab.decTitle")} note={t("lab.decNote")}><ByDistance m={m} /></Section>
      </div>

      <Section title={t("lab.impTitle")} note={t("lab.impNote")}>
        <div className="grid lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)] gap-6 items-start">
          <Importance m={m} />
          <p className="text-sm leading-relaxed">{t("lab.impReading")}</p>
        </div>
      </Section>

      <Section title={t("lab.whatIfTitle")} note={t("lab.whatIfIntro")}><WhatIf /></Section>

      <div className="grid lg:grid-cols-2 gap-5">
        <Section title={t("lab.trainTitle")}>
          <ol className="space-y-2 text-sm list-decimal pl-5">
            {Object.keys(t("lab.steps", { returnObjects: true }) as object).map((k) => <li key={k}>{t(`lab.steps.${k}`)}</li>)}
          </ol>
        </Section>
        <Section title={t("lab.limitsTitle")}>
          <ul className="space-y-2 text-sm list-disc pl-5">
            {Object.keys(t("lab.limits", { returnObjects: true }) as object).map((k) => <li key={k}>{t(`lab.limits.${k}`)}</li>)}
          </ul>
        </Section>
      </div>
    </div>
  );
}

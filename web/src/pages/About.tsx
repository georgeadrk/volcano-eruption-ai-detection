// About - honesty and credits (SPEC.md): what is real vs simulated,
// limitations, sources, team.
import { useTranslation } from "react-i18next";
import { TEAM } from "../lib/team";

type Status = "real" | "retimed" | "sim" | "illus";
const ROWS: [string, Status][] = [
  ["model", "real"], ["seismic", "retimed"], ["events", "real"], ["leadtime", "illus"], ["deformation", "real"],
  ["plume", "sim"], ["wind", "sim"], ["sealevel", "sim"], ["health", "sim"], ["drum", "illus"],
];
const STATUS_STYLE: Record<Status, string> = {
  real: "text-ai border-ai/50", retimed: "text-ai border-ai/50", sim: "text-sim border-sim/50", illus: "text-ink-2 border-line",
};

const SOURCES: Record<string, [string, string][]> = {
  data: [
    ["Kaggle: INGV Volcanic Eruption Prediction", "https://www.kaggle.com/c/predict-volcanic-eruptions-ingv-oe"],
  ],
  k2026: [
    ["The Jakarta Post: rise in activity, 100 m ash plume", "https://www.thejakartapost.com/indonesia/2026/07/08/mount-anak-krakatau-erupts-sending-ash-plume-100-meters-into-the-sky"],
    ["Metro TV: raised to Level III (Siaga)", "https://www.metrotvnews.com/read/NxGCP9y3-gunung-anak-krakatau-naik-level-iii-siaga-warga-dilarang-mendekat"],
    ["Metro TV: eruption declared over", "https://www.metrotvnews.com/read/N0BC1Lm4-anak-krakatau-eruption-declared-over"],
    ["Al Jazeera: 1,558 flights affected", "https://www.aljazeera.com/news/2026/9/6/indonesias-main-airport-suspends-flights-due-to-anak-krakatoa-eruption"],
    ["Gulf News / AFP: ash clouds up to about 15,000 m; eight airports shut", "https://gulfnews.com/world/asia/list-of-8-airports-shut-international-flights-hit-by-anak-krakatau-eruption-1500-flights-grounded-170k-passengers-stranded-1.500665370"],
    ["ABC News / AP: passengers stranded", "https://abcnews.com/Business/wireStory/volcanic-island-indonesia-erupts-canceling-hundreds-flights-stranding-136239676"],
    ["Antara: no tsunami; BRIN sensor covered by ash", "https://en.antaranews.com/news/431272/no-tsunami-in-sunda-strait-after-anak-krakatau-eruption-brin"],
    ["Katadata: lowered to Level II (Waspada)", "https://katadata.co.id/berita/nasional/6ab1fdb45a30b/status-aktivitas-anak-krakatau-turun-dari-siaga-menjadi-waspada"],
    ["The Jakarta Post op-ed: a volcanic tsunami needs no earthquake", "https://thejakartapost.com/opinion/2026/09/09/anak-krakatau-doesnt-need-an-earthquake-to-kill"],
  ],
  k2018: [
    ["Wikipedia: 2018 Sunda Strait tsunami", "https://en.wikipedia.org/wiki/2018_Sunda_Strait_tsunami"],
  ],
  merapi: [
    ["Wikipedia: 2010 eruptions of Mount Merapi", "https://en.wikipedia.org/wiki/2010_eruptions_of_Mount_Merapi"],
    ["ESDM: Merapi status raised to Awas", "https://esdm.go.id/id/media-center/arsip-berita/status-g-merapi-ditingkatkan-menjadi-awas"],
    ["UGM: summit deformation", "https://ugm.ac.id/?p=37488"],
    ["USGS: thousands saved by accurate forecasts at Merapi", "https://www.usgs.gov/center-news/thousands-saved-accurate-eruption-forecasts-mount-merapi-indonesia"],
    ["USGS HVO Volcano Watch: evacuation zone widened", "https://usgs.gov/observatories/hvo/news/volcano-watch-thousands-saved-accurate-eruption-forecasts-mount-merapi"],
  ],
  research: [
    ["EGU26: PVMBG/ITB Random Forest eruption forecasting", "https://meetingorganizer.copernicus.org/EGU26/EGU26-16967.html"],
    ["Dempsey et al. 2020: Whakaari eruption forecasting", "https://pubmed.ncbi.nlm.nih.gov/32678107/"],
    ["Bulletin of Volcanology 2022: real-time testing at Whakaari", "https://link.springer.com/article/10.1007/s00445-022-01600-5"],
    ["Nature Communications 2025: data scarcity per volcano", "https://www.ncbi.nlm.nih.gov/pmc/articles/PMC11861682/"],
    ["NU Online: the MAGMA Indonesia app", "https://nu.or.id/nasional/cek-gunung-api-dan-kebencanaan-download-aplikasi-magma-indonesia-TXCYW"],
  ],
  software: [
    ["LightGBM", "https://lightgbm.readthedocs.io/"],
    ["scikit-learn", "https://scikit-learn.org/"],
    ["ONNX Runtime Web", "https://onnxruntime.ai/"],
    ["MapLibre GL JS", "https://maplibre.org/"],
    ["Map data © OpenStreetMap contributors", "https://www.openstreetmap.org/copyright"],
    ["Basemap © CARTO", "https://carto.com/attributions"],
  ],
};

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="panel p-5">
      <h2 className="text-lg font-semibold mb-3">{title}</h2>
      {children}
    </section>
  );
}

export default function About() {
  const { t } = useTranslation();
  return (
    <div className="max-w-5xl mx-auto px-4 py-8 space-y-5">
      <header>
        <h1 className="text-3xl font-semibold">{t("about.title")}</h1>
        <p className="text-ink-2 mt-2 max-w-3xl">{t("about.intro")}</p>
      </header>

      <Section title={t("about.realTitle")}>
        <p className="text-sm text-ink-2 -mt-1 mb-3">{t("about.realNote")}</p>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="text-left text-ink-2">
              <tr><th className="font-normal pb-2 pr-4">{t("about.colItem")}</th><th className="font-normal pb-2 pr-4">{t("about.colStatus")}</th><th className="font-normal pb-2">{t("about.colNote")}</th></tr>
            </thead>
            <tbody>
              {ROWS.map(([key, status]) => {
                const [item, note] = t(`about.rows.${key}`, { returnObjects: true }) as string[];
                return (
                  <tr key={key} className="border-t border-line align-top">
                    <td className="py-2 pr-4 font-medium">{item}</td>
                    <td className="py-2 pr-4"><span className={`text-xs border rounded px-1.5 whitespace-nowrap ${STATUS_STYLE[status]}`}>{t(`about.status.${status}`)}</span></td>
                    <td className="py-2 text-ink-2">{note}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </Section>

      <div className="grid md:grid-cols-2 gap-5">
        <Section title={t("about.limitsTitle")}>
          <ul className="space-y-2 text-sm list-disc pl-5">
            {Object.keys(t("about.limits", { returnObjects: true }) as object).map((k) => <li key={k}>{t(`about.limits.${k}`)}</li>)}
          </ul>
        </Section>
        <div className="space-y-5">
          <Section title={t("about.futureTitle")}><p className="text-sm">{t("about.future")}</p></Section>
          <Section title={t("about.teamTitle")}>
            {TEAM.length === 0 ? <p className="text-sm text-ink-3">{t("about.teamEmpty")}</p> : (
              <ul className="text-sm space-y-1">{TEAM.map((m) => <li key={m.name}><span className="font-medium">{m.name}</span>{m.role && <span className="text-ink-2"> · {m.role}</span>}</li>)}</ul>
            )}
            <p className="text-xs text-ink-3 mt-3">{t("about.course")}</p>
          </Section>
        </div>
      </div>

      <Section title={t("about.sourcesTitle")}>
        <div className="md:columns-2 gap-8">
          {Object.entries(SOURCES).map(([group, links]) => (
            <div key={group} className="break-inside-avoid mb-5">
              <h3 className="label mb-1.5">{t(`about.groups.${group}`)}</h3>
              <ul className="space-y-1 text-sm">
                {links.map(([label, url]) => (
                  <li key={url}><a href={url} target="_blank" rel="noreferrer" className="underline decoration-ink-3 hover:decoration-ai">{label}</a></li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </Section>
      <p className="text-xs text-ink-3">{t("common.prototype")}</p>
    </div>
  );
}

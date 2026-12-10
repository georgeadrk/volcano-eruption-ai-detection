// Home - the 10-second hook: the September 2026 story in three numbers,
// a start button, and the three scenario cards.
import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { Plane, Waves, Users, Presentation } from "lucide-react";
import { useTour } from "../lib/tour";
import { SCENARIO_IDS } from "../lib/scenario";

const STATS = [
  { value: "1,558", key: "stat1", source: "https://www.aljazeera.com/news/2026/9/6/indonesias-main-airport-suspends-flights-due-to-anak-krakatoa-eruption" },
  { value: "~170,000", key: "stat2", source: "https://abcnews.com/Business/wireStory/volcanic-island-indonesia-erupts-canceling-hundreds-flights-stranding-136239676" },
  { value: "25", key: "stat3", source: "https://www.metrotvnews.com/read/N0BC1Lm4-anak-krakatau-eruption-declared-over" },
];
const ICONS = { "krakatau-2026": Plane, "krakatau-2018": Waves, "merapi-2010": Users };
const TITLES = {
  "krakatau-2026": "Anak Krakatau 2026",
  "krakatau-2018": "Anak Krakatau 2018",
  "merapi-2010": "Merapi 2010",
};

export default function Home() {
  const { t } = useTranslation();
  return (
    <div className="max-w-5xl mx-auto px-6 py-12">
      <p className="text-ai text-sm mb-2">{t("home.kicker")}</p>
      <h1 className="text-4xl font-semibold leading-tight max-w-3xl">{t("home.title")}</h1>

      <div className="grid sm:grid-cols-3 gap-4 my-10">
        {STATS.map((s) => (
          <div key={s.key} className="panel p-5">
            <div className="text-4xl font-semibold tabular">{s.value}</div>
            <div className="text-ink-2 mt-1">{t(`home.${s.key}`)}</div>
            <a href={s.source} target="_blank" rel="noreferrer" className="text-xs text-ink-3 underline">
              {t("common.source")}
            </a>
          </div>
        ))}
      </div>

      <p className="text-lg text-ink-2 max-w-3xl">{t("home.pitch")}</p>
      <div className="flex flex-wrap gap-3 mt-6">
        <Link to="/simulator" className="px-5 py-2.5 rounded-lg bg-ai text-white font-medium">
          {t("home.start")}
        </Link>
        <button onClick={() => useTour.getState().start()}
          className="flex items-center gap-2 px-5 py-2.5 rounded-lg border border-line hover:border-ai font-medium">
          <Presentation size={18} aria-hidden /> {t("tour.startLong")}
        </button>
      </div>

      <h2 className="text-xl font-semibold mt-14 mb-4">{t("home.scenarios")}</h2>
      <div className="grid md:grid-cols-3 gap-4">
        {SCENARIO_IDS.map((id) => {
          const Icon = ICONS[id];
          return (
            <Link key={id} to={`/simulator?scenario=${id}`} className="panel p-5 hover:border-ai transition-colors">
              <Icon className="text-ai mb-3" size={22} aria-hidden />
              <div className="font-semibold">{TITLES[id]}</div>
              <p className="text-sm text-ink-2 mt-1">{t(`home.card.${id}`)}</p>
            </Link>
          );
        })}
      </div>
      <p className="text-xs text-ink-3 mt-10">{t("common.prototype")}</p>
    </div>
  );
}

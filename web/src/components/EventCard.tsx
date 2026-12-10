// EventCard - playback pauses on a key event and shows this card.
import { useTranslation } from "react-i18next";
import { usePlayer } from "../lib/player";
import { formatHour, hourOf } from "../lib/scenario";
import { eventTitle } from "../lib/eventText";

export default function EventCard() {
  const { t, i18n } = useTranslation();
  const card = usePlayer((s) => s.card);
  const sc = usePlayer((s) => s.scenario);
  const closeCard = usePlayer((s) => s.closeCard);
  if (!card || !sc) return null;
  return (
    <div className="absolute left-1/2 top-6 -translate-x-1/2 z-20 w-[min(460px,90%)] panel p-4 shadow-2xl border-ai">
      <div className="text-sm text-ai tabular">
        {formatHour(sc, hourOf(sc, card.time), i18n.language, card.time_known)} WIB
        {!card.real && <span className="sim-tag ml-2">{t("common.simulated")}</span>}
      </div>
      <div className="text-lg font-semibold mt-1">{eventTitle(sc.id, card, i18n.language)}</div>
      {card.note && <div className="text-xs text-ink-3 mt-1">{card.note}</div>}
      <div className="flex items-center gap-3 mt-3">
        <button onClick={closeCard} className="px-4 py-1.5 rounded-md bg-ai text-white text-sm font-medium">
          {t("sim.continue")}
        </button>
        {card.source && (
          <a href={card.source} target="_blank" rel="noreferrer" className="text-xs text-ink-3 underline">
            {t("common.source")}
          </a>
        )}
      </div>
    </div>
  );
}

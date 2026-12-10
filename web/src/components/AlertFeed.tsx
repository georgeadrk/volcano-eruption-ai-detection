// AlertFeed - the messages each audience would have received so far.
// Public audiences only get official messages; the AI's advice goes to the
// PVMBG officer, who decides (SPEC.md: a decision-support layer, not a replacement).
import { useMemo } from "react";
import { useTranslation } from "react-i18next";
import { Bot, Megaphone } from "lucide-react";
import { usePlayer, type Role } from "../lib/player";
import { formatHour, hourOf } from "../lib/scenario";
import { eventTitle } from "../lib/eventText";

const AUDIENCE: Record<string, Role[]> = {
  level: ["officer", "resident", "coastal", "aviation"],
  eruption: ["officer", "resident", "coastal", "aviation"],
  eruption_end: ["officer", "resident", "coastal", "aviation"],
  aviation: ["officer", "aviation"],
  sensor: ["officer", "coastal"],
  collapse: ["officer", "coastal"],
  sea_level: ["officer", "coastal"],
  siren: ["officer", "coastal", "resident"],
  tsunami: ["officer", "coastal", "resident"],
  evacuation: ["officer", "resident"],
  deformation: ["officer"],
  note: ["officer"],
};

interface Msg { hour: number; text: string; ai: boolean; real: boolean; source: string | null; timeKnown: boolean }

export default function AlertFeed() {
  const { t, i18n } = useTranslation();
  const sc = usePlayer((s) => s.scenario)!;
  const smooth = usePlayer((s) => s.smooth)!;
  const role = usePlayer((s) => s.role);
  const hourInt = usePlayer((s) => Math.floor(s.hour));

  const all = useMemo(() => {
    const msgs: Msg[] = sc.events
      .filter((e) => (AUDIENCE[e.type] ?? ["officer"]).includes(role))
      .map((e) => ({ hour: hourOf(sc, e.time), text: eventTitle(sc.id, e, i18n.language), ai: false,
        real: e.real, source: e.source, timeKnown: e.time_known }));
    if (role === "officer") {
      // AI messages when the 12 h mean crosses the line and stays there 6+ hours
      const on = Array.from(smooth, (p) => p >= sc.threshold);
      let state = false;
      for (let i = 0; i < on.length; i++) {
        if (on[i] !== state && on.slice(i, i + 6).every((v) => v === on[i])) {
          state = on[i];
          msgs.push({ hour: i, text: t(state ? "sim.msgAiOn" : "sim.msgAiOff"), ai: true, real: true, source: null, timeKnown: true });
        }
      }
    }
    return msgs.sort((a, b) => a.hour - b.hour);
  }, [sc, smooth, role, t, i18n.language]);

  const shown = all.filter((m) => m.hour <= hourInt + 1e-6).reverse();
  return (
    <div className="panel p-3 h-full flex flex-col min-h-0">
      <div className="label mb-1">{t("sim.alertFeed")} · {t(`sim.roles.${role}`)}</div>
      {role !== "officer" && <div className="text-[11px] text-ink-3 mb-1">{t("sim.onlyOfficer")}</div>}
      <ul className="overflow-y-auto flex-1 min-h-0 max-h-56 pr-1">
        {shown.length === 0 && <li className="text-sm text-ink-3">{t("sim.noAlerts")}</li>}
        {shown.map((m, i) => (
          <li key={i} className={`flex gap-2 py-1.5 border-t border-line first:border-t-0 text-sm ${i === 0 ? "text-ink" : "text-ink-2"}`}>
            {m.ai ? <Bot size={16} className="text-ai shrink-0 mt-0.5" aria-label="AI" /> : <Megaphone size={16} className="shrink-0 mt-0.5" aria-label="Official" />}
            <div>
              <div className="text-[11px] text-ink-3 tabular">
                {formatHour(sc, m.hour, i18n.language, m.timeKnown)}
                {!m.real && <span className="sim-tag ml-2">{t("common.simulated")}</span>}
                {m.source && <a href={m.source} target="_blank" rel="noreferrer" className="ml-2 underline">{t("common.source")}</a>}
              </div>
              {m.text}
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}

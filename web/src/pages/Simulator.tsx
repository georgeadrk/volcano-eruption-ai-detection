// Simulator - the core demo. Layout (SPEC.md, "Simulator layout"):
//   top     scenario, role, speed, play/pause, current time
//   left    map (~60%)            right   gauge + level, why panel, live signals
//   bottom  timeline lanes + scrubber, alert feed, role panel
import { useEffect, useMemo } from "react";
import { useSearchParams } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { Pause, Play, RotateCcw } from "lucide-react";
import { SPEEDS, startClock, usePlayer, WARNING_HOURS, type Role, type Speed } from "../lib/player";
import { formatHour, lerpAt, SCENARIO_IDS, type ScenarioId } from "../lib/scenario";
import { COLORS } from "../lib/levels";
import Gauge from "../components/Gauge";
import LevelBadge from "../components/LevelBadge";
import Timeline from "../components/Timeline";
import SignalChart from "../components/SignalChart";
import SeismoDrum from "../components/SeismoDrum";
import WhyPanel from "../components/WhyPanel";
import AlertFeed from "../components/AlertFeed";
import RolePanel from "../components/RolePanel";
import MapView from "../components/MapView";
import EventCard from "../components/EventCard";

let clockStarted = false;
const TITLES: Record<ScenarioId, string> = {
  "krakatau-2026": "Anak Krakatau 2026",
  "krakatau-2018": "Anak Krakatau 2018",
  "merapi-2010": "Merapi 2010",
};

function Controls() {
  const { t, i18n } = useTranslation();
  const [params, setParams] = useSearchParams();
  const p = usePlayer();
  const sc = p.scenario!;
  return (
    <div className="flex flex-wrap items-center gap-2 px-4 py-2 border-b border-line bg-panel text-sm">
      <label className="flex items-center gap-1.5">
        <span className="label">{t("sim.scenario")}</span>
        <select value={sc.id} onChange={(e) => { params.set("scenario", e.target.value); setParams(params); }}
          className="bg-panel-2 border border-line rounded-md px-2 py-1">
          {SCENARIO_IDS.map((id) => <option key={id} value={id}>{TITLES[id]}</option>)}
        </select>
      </label>
      <label className="flex items-center gap-1.5">
        <span className="label">{t("sim.role")}</span>
        <select value={p.role} onChange={(e) => p.setRole(e.target.value as Role)}
          className="bg-panel-2 border border-line rounded-md px-2 py-1">
          {(["officer", "resident", "coastal", "aviation"] as const).map((r) => <option key={r} value={r}>{t(`sim.roles.${r}`)}</option>)}
        </select>
      </label>
      <div className="flex rounded-md border border-line overflow-hidden" role="group" aria-label={t("sim.speed")}>
        {(Object.keys(SPEEDS) as Speed[]).map((s) => (
          <button key={s} onClick={() => p.setSpeed(s)}
            className={`px-2 py-1 ${p.speed === s ? "bg-ai text-white" : "text-ink-2 hover:text-ink"}`}>{t(`sim.speeds.${s}`)}</button>
        ))}
      </div>
      <button onClick={() => p.setPlaying(!p.playing)} className="flex items-center gap-1 px-3 py-1 rounded-md bg-ai text-white font-medium">
        {p.playing ? <Pause size={16} aria-hidden /> : <Play size={16} aria-hidden />} {p.playing ? t("sim.pause") : t("sim.play")}
      </button>
      <button onClick={() => p.setHour(0)} className="p-1.5 rounded-md border border-line text-ink-2" aria-label={t("sim.restart")}>
        <RotateCcw size={16} aria-hidden />
      </button>
      {sc.id === "krakatau-2026" && (
        <label className="flex items-center gap-1.5">
          <span className="label">{t("sim.wind")}</span>
          <input type="range" min={0} max={359} step={1} value={p.windDeg} onChange={(e) => p.setWind(+e.target.value)} className="w-24" />
          <span className="tabular w-9">{p.windDeg}°</span>
          <span className="sim-tag">{t("common.simulated")}</span>
        </label>
      )}
      <div className="ml-auto text-right">
        <div className="font-semibold tabular">{formatHour(sc, p.hour, i18n.language)} WIB</div>
        <div className="text-[11px] text-ink-3">{t("sim.daysUnrest", { days: Math.floor(p.hour / 24) + 1 })}</div>
      </div>
    </div>
  );
}

function RightColumn() {
  const { t } = useTranslation();
  const sc = usePlayer((s) => s.scenario)!;
  const probs = usePlayer((s) => s.probs)!;
  const smooth = usePlayer((s) => s.smooth)!;
  const hour = usePlayer((s) => s.hour);
  const h = Math.floor(hour);
  // Built once per scenario (not every frame), so the charts can memoise their smoothing.
  const [rsam, dsar] = useMemo(() => ["rsam_max", "dsar_max"].map((name) =>
    sc.features.map((r) => r[sc.feature_order.indexOf(name)])), [sc]);
  const p = lerpAt(smooth, hour) ?? 0;
  const warning = smooth[h] >= sc.threshold;
  const extra = sc.streams.deformation_cm
    ? { label: t("sim.deformation"), s: sc.streams.deformation_cm, unit: "cm", digits: 1 }
    : sc.streams.plume_height_m
      ? { label: t("sim.plume"), s: sc.streams.plume_height_m, unit: "m", digits: 0 }
      : sc.streams.sea_level_m
        ? { label: t("sim.seaLevel"), s: sc.streams.sea_level_m, unit: "m", digits: 2 }
        : null;

  return (
    <div className="flex flex-col gap-3 min-w-0">
      <div className="panel p-3">
        <div className="label">{t("sim.probability")} <span className="text-ink-3">· 12 h</span></div>
        <div className="flex items-center gap-3 flex-wrap">
          <Gauge p={p} threshold={sc.threshold} />
          <div className="space-y-2">
            <div className={`text-sm font-semibold ${warning ? "text-ai" : "text-ink-2"}`}>{warning ? t("sim.aiOn") : t("sim.aiOff")}</div>
            <div className="label">{t("sim.officialLevel")}</div>
            <LevelBadge level={sc.official_level[h]} large />
            <div className="text-[11px] text-ink-3 tabular">{t("sim.thisHour")}: {Math.round(probs[h] * 100)}%</div>
          </div>
        </div>
      </div>
      <div className="panel p-3"><WhyPanel /></div>
      <div className="panel p-3">
        <div className="label">{t("sim.signals")}</div>
        <SignalChart label={`RSAM (${t("sim.relative12")}) · ${t("sim.loudest")}`} values={rsam} hour={hour} unit=""
          smoothHours={WARNING_HOURS} tip={t("sim.relativeTip")} />
        <SignalChart label={`DSAR (${t("sim.relative12")}) · ${t("sim.loudest")}`} values={dsar} hour={hour} unit="" digits={2}
          smoothHours={WARNING_HOURS} tip={t("sim.relativeTip")} />
        {extra && <SignalChart label={extra.label} values={extra.s.values} hour={hour} unit={extra.unit}
          digits={extra.digits} color={COLORS.sim} simulated={extra.s.real === true ? false : extra.s.real === "partly" ? "partly" : true}
          tip={sc.streams.plume_height_m ? t("sim.plumeTip") : undefined} />}
        <div className="mt-2"><SeismoDrum /></div>
      </div>
    </div>
  );
}

export default function Simulator() {
  const { t } = useTranslation();
  const [params] = useSearchParams();
  const wanted = (params.get("scenario") as ScenarioId) ?? "krakatau-2026";
  const { scenario, loading, error, load } = usePlayer();

  useEffect(() => {
    if (!clockStarted) { startClock(); clockStarted = true; }
  }, []);
  // Load the scenario named in the address, only when the address changes.
  // (The guided tour loads scenarios itself before it changes the address;
  // reacting to the loaded scenario too would reload it from hour 0.)
  useEffect(() => {
    if (SCENARIO_IDS.includes(wanted) && usePlayer.getState().scenario?.id !== wanted) load(wanted);
  }, [wanted, load]);

  if (error) return <div className="p-8 text-red-400">Error: {error}</div>;
  if (!scenario || loading) return <div className="p-8 text-ink-2">{t("common.loading")}</div>;

  return (
    <div className="flex flex-col">
      <Controls />
      <div className="grid gap-3 p-3 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        {/* The map takes no height of its own (absolute), so on wide screens the row
            height comes from the right column and the map's bottom edge lines up
            with the Live signals panel. */}
        <div className="relative panel overflow-hidden h-[300px] sm:h-[420px] lg:h-auto lg:min-h-[420px]">
          <div className="absolute inset-0"><MapView /></div>
          <EventCard />
        </div>
        <RightColumn />
      </div>
      <div className="px-3"><Timeline /></div>
      <div className="grid gap-3 p-3 md:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <AlertFeed />
        <RolePanel />
      </div>
      <p className="px-4 pb-4 text-[11px] text-ink-3">
        {t("sim.modelInput")} · {scenario.time_mapping.unique_recordings_used} recordings · {t("common.prototype")}
      </p>
    </div>
  );
}

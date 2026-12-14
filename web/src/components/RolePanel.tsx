// RolePanel - "what does this mean for me right now?" for the chosen audience.
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Siren, PlaneTakeoff, ShieldCheck } from "lucide-react";
import { usePlayer } from "../lib/player";
import { hourOf } from "../lib/scenario";
import { AIRPORTS, inPlume, plumeLengthKm } from "../lib/geo";
import { COLORS } from "../lib/levels";
import LevelBadge from "./LevelBadge";

export default function RolePanel() {
  const { t, i18n } = useTranslation();
  const sc = usePlayer((s) => s.scenario)!;
  const role = usePlayer((s) => s.role);
  const hour = usePlayer((s) => s.hour);
  const wind = usePlayer((s) => s.windDeg);
  const parity = usePlayer((s) => s.parityMaxDiff);
  const [logged, setLogged] = useState(false);
  const h = Math.floor(hour);
  const level = sc.official_level[h];
  const radius = sc.exclusion_radius_km[h];

  if (role === "officer") {
    return (
      <div className="panel p-3 space-y-3">
        <div className="label">{t("sim.roles.officer")}</div>
        <button onClick={() => setLogged(true)} className="w-full py-2 rounded-md border border-line hover:border-ai text-sm font-medium flex items-center justify-center gap-2">
          <ShieldCheck size={16} aria-hidden /> {t("sim.raiseLevel")}
        </button>
        <p className="text-xs text-ink-3">{logged ? t("sim.logged") : t("sim.raiseLevelNote")}</p>
        {parity != null && <p className="text-[11px] text-ink-3">{t("sim.parity", { diff: parity.toExponential(1) })}</p>}
      </div>
    );
  }

  if (role === "resident") {
    return (
      <div className="panel p-3 space-y-2">
        <div className="label">{t("sim.roles.resident")}</div>
        <LevelBadge level={level} />
        <p className="text-base">{t(`todo.resident.${level}`)}</p>
        <p className="text-sm text-ink-2">{radius ? t("sim.exclusion", { km: radius }) : t("sim.noZone")}</p>
      </div>
    );
  }

  if (role === "coastal") {
    const detail = sc.streams.sea_level_detail;
    const sirenAt = sc.events.find((e) => e.type === "siren");
    const sirenOn = !!sirenAt && hour >= hourOf(sc, sirenAt.time);
    if (!detail) return <div className="panel p-3"><div className="label">{t("sim.roles.coastal")}</div><p className="text-sm text-ink-3 mt-2">{t("sim.noData")}</p></div>;
    // 1-minute sea-level series around the event, revealed up to "now"
    const minutesIn = (hour - hourOf(sc, detail.start)) * 60;
    const vals = detail.values_m;
    const upto = Math.max(0, Math.min(vals.length, Math.floor(minutesIn) + 1));
    const y = (v: number) => 30 - v * 12;
    const d = vals.slice(0, upto).map((v, i) => `${i ? "L" : "M"}${(i / (vals.length - 1)) * 200},${y(v)}`).join("");
    return (
      <div className="panel p-3 space-y-2">
        <div className="label flex justify-between"><span>{t("sim.seaLevel")} <span className="sim-tag">{t("common.simulated")}</span></span></div>
        <svg viewBox="0 0 200 60" preserveAspectRatio="none" className="w-full h-16" aria-label="Sea level around the collapse">
          <line x1={0} x2={200} y1={y(detail.siren_threshold_m)} y2={y(detail.siren_threshold_m)} stroke={COLORS.threshold} strokeDasharray="3 3" vectorEffect="non-scaling-stroke" />
          <path d={d} fill="none" stroke={COLORS.sim} strokeWidth={1.5} vectorEffect="non-scaling-stroke" />
        </svg>
        <div className="flex items-center gap-2 font-semibold" style={{ color: sirenOn ? "#dc3c3d" : undefined }}>
          <Siren size={18} aria-hidden /> {t("sim.siren")}: {sirenOn ? t("sim.sirenOn") : t("sim.sirenOff")}
        </div>
        <p className="text-sm">{sirenOn ? t("todo.coastalSiren") : t("todo.coastalCalm")}</p>
      </div>
    );
  }

  // aviation
  const plume = sc.streams.plume_height_m?.values[h] ?? 0;
  const lengthKm = plumeLengthKm(plume);
  const hit = AIRPORTS.filter((a) => inPlume(sc.volcano, a, wind, lengthKm));
  return (
    <div className="panel p-3 space-y-2">
      <div className="label">{t("sim.roles.aviation")}</div>
      {!sc.streams.plume_height_m ? <p className="text-sm text-ink-3">{t("sim.noData")}</p> : (
        <>
          <p className="text-base">{plume ? t("todo.aviationAsh", { m: plume.toLocaleString(i18n.language === "id" ? "id-ID" : "en-US") }) : t("todo.aviationCalm")}</p>
          <div className="label flex items-center gap-1"><PlaneTakeoff size={14} aria-hidden /> {t("sim.airportsAffected")}</div>
          <ul className="text-sm">
            {AIRPORTS.map((a) => {
              const on = hit.includes(a);
              return <li key={a.code} className="flex justify-between"><span>{a.code} {a.name}</span>
                <span style={{ color: on ? "#dc3c3d" : undefined }} className={on ? "font-semibold" : "text-ink-3"}>{on ? t("sim.inside") : t("sim.outside")}</span></li>;
            })}
          </ul>
          <p className="text-[11px] text-ink-3">{t("sim.airportNote")}</p>
        </>
      )}
    </div>
  );
}

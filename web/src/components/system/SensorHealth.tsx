// SensorHealth - the ash-on-a-solar-panel demo (SIMULATED, inspired by the real
// September 2026 failure of BRIN's sea-level sensor). One demo clock runs
// 24 hours after the ash fall in ~30 seconds:
//   hour 1    ash reaches the islands
//   hour 2    gauge SL-A's solar output collapses -> amber "on battery"
//   hour 12   battery 60%: gateway promotes backup gauge SL-B to primary
//   hour 22   battery 20%: officer alerted, field crew needed
// All node positions are illustrative.
import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import type { GeoJSONSource } from "maplibre-gl";
import { Pause, Play, RotateCcw } from "lucide-react";
import { DARK_STYLE, maplibregl } from "../../lib/maplibre";
import { LEVELS } from "../../lib/levels";
import { INK, SERIES } from "../lab/chart";

const HOURS = 24;
const SPEED = 0.8; // demo hours per real second -> 30 s

// --- the simulated physics -------------------------------------------------
const solar = (h: number) => (h < 2 ? 100 : Math.max(8, 100 - (h - 2) * 46)); // % of expected
const battery = (h: number) => (h < 2 ? 100 : Math.max(5, 100 - (h - 2) * 4)); // %
// The hour SL-A drops below 50% solar and switches to battery (status turns amber).
const BATTERY_AT = Math.ceil((2 + 50 / 46) * 10) / 10;
type Status = "ok" | "battery" | "backup" | "low";
function statusOf(id: string, h: number): Status {
  if (id === "SL-A") return battery(h) <= 20 ? "low" : solar(h) < 50 ? "battery" : "ok";
  if (id === "SL-B") return battery(h) <= 60 ? "backup" : "ok";
  return "ok";
}
const STATUS_LEVEL: Record<Status, number> = { ok: 1, backup: 1, battery: 2, low: 4 }; // colour + icon from levels.ts

// --- the network (illustrative positions) ----------------------------------
type Kind = "seismic" | "sealevel" | "gateway" | "siren" | "post";
const NODES: { id: string; kind: Kind; lon: number; lat: number }[] = [
  { id: "AK-S1", kind: "seismic", lon: 105.418, lat: -6.098 },
  { id: "RK-S2", kind: "seismic", lon: 105.44, lat: -6.155 },
  { id: "SR-S3", kind: "seismic", lon: 105.385, lat: -6.07 },
  { id: "PJ-S4", kind: "seismic", lon: 105.462, lat: -6.075 },
  { id: "SL-A", kind: "sealevel", lon: 105.458, lat: -6.122 },
  { id: "SL-B", kind: "sealevel", lon: 105.49, lat: -5.96 },
  { id: "GW-1", kind: "gateway", lon: 105.833, lat: -6.245 },
  { id: "GW-2", kind: "gateway", lon: 105.59, lat: -5.73 },
  { id: "Carita", kind: "siren", lon: 105.83, lat: -6.31 },
  { id: "Tanjung Lesung", kind: "siren", lon: 105.65, lat: -6.48 },
  { id: "Kalianda", kind: "siren", lon: 105.59, lat: -5.75 },
];
const KIND_COLOR: Record<Kind, string> = { seismic: "#d0d4da", sealevel: SERIES.blue, gateway: "#9887ef", siren: "#eb6263", post: "#d0d4da" };
const TO_GATEWAY: Record<string, string> = { "AK-S1": "GW-1", "RK-S2": "GW-1", "SR-S3": "GW-1", "PJ-S4": "GW-1", "SL-A": "GW-1", "SL-B": "GW-2" };

function SensorMap({ h }: { h: number }) {
  const el = useRef<HTMLDivElement>(null);
  const map = useRef<maplibregl.Map | null>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const m = new maplibregl.Map({ container: el.current!, style: DARK_STYLE, bounds: [[105.25, -6.55], [105.95, -5.65]], attributionControl: { compact: true } });
    m.on("load", () => {
      m.addSource("links", { type: "geojson", data: { type: "FeatureCollection", features: [] } });
      m.addSource("nodes", { type: "geojson", data: { type: "FeatureCollection", features: [] } });
      m.addLayer({ id: "links", type: "line", source: "links", paint: {
        "line-color": ["get", "color"], "line-width": ["get", "width"], "line-dasharray": [2, 1.5] } });
      m.addLayer({ id: "nodes", type: "circle", source: "nodes", paint: {
        "circle-radius": ["get", "r"], "circle-color": ["get", "color"],
        "circle-stroke-width": ["get", "ring"], "circle-stroke-color": ["get", "ringColor"] } });
      m.addLayer({ id: "labels", type: "symbol", source: "nodes", layout: {
        "text-field": ["get", "id"], "text-size": 11, "text-offset": [0, 1.2], "text-anchor": "top" },
        paint: { "text-color": "#eceef1", "text-halo-color": "#0e1014", "text-halo-width": 1.5 } });
      setReady(true);
    });
    map.current = m;
    return () => m.remove();
  }, []);

  // Redraw only when a status changes (a few times per demo), not every frame.
  const key = NODES.map((n) => statusOf(n.id, h)).join();
  useEffect(() => {
    const m = map.current;
    if (!m || !ready) return;
    const byId = Object.fromEntries(NODES.map((n) => [n.id, n]));
    const nodes = NODES.map((n) => {
      const s = statusOf(n.id, h);
      const flagged = s !== "ok";
      return { type: "Feature" as const, geometry: { type: "Point" as const, coordinates: [n.lon, n.lat] },
        properties: { id: n.id, color: KIND_COLOR[n.kind], r: n.kind === "gateway" ? 7 : 5,
          ring: flagged ? 4 : 2, ringColor: flagged ? LEVELS[STATUS_LEVEL[s]].color : "#0e1014" } };
    });
    const links = Object.entries(TO_GATEWAY).map(([from, to]) => {
      const s = statusOf(from, h);
      const color = s === "backup" ? LEVELS[1].color : s === "ok" ? "#7c8491" : LEVELS[STATUS_LEVEL[s]].color;
      return { type: "Feature" as const, properties: { color, width: s === "backup" ? 3 : 1.5 },
        geometry: { type: "LineString" as const, coordinates: [[byId[from].lon, byId[from].lat], [byId[to].lon, byId[to].lat]] } };
    });
    (m.getSource("nodes") as GeoJSONSource).setData({ type: "FeatureCollection", features: nodes });
    (m.getSource("links") as GeoJSONSource).setData({ type: "FeatureCollection", features: links });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, ready]);

  return <div ref={el} className="w-full h-full rounded-lg overflow-hidden" />;
}

function PowerChart({ h }: { h: number }) {
  const { t } = useTranslation();
  const W = 420, H = 150, L = 36, R = 8, T = 8, B = 22;
  const x = (v: number) => L + (v / HOURS) * (W - L - R);
  const y = (v: number) => T + (1 - v / 100) * (H - T - B);
  const path = (f: (v: number) => number) => {
    let d = "";
    for (let v = 0; v <= h; v += 0.25) d += `${d ? "L" : "M"}${x(v).toFixed(1)},${y(f(v)).toFixed(1)}`;
    return d;
  };
  return (
    <div>
      <div className="flex gap-4 text-xs text-ink-2" aria-hidden>
        <span className="flex items-center gap-1.5"><span className="w-4 h-0.5" style={{ background: SERIES.orange }} />{t("sys.solar")}</span>
        <span className="flex items-center gap-1.5"><span className="w-4 h-0.5" style={{ background: SERIES.blue }} />{t("sys.battery")}</span>
      </div>
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full block" role="img" aria-label={`SL-A: ${t("sys.solar")} ${Math.round(solar(h))}%, ${t("sys.battery")} ${Math.round(battery(h))}%`}>
        {[0, 50, 100].map((v) => (
          <g key={v}>
            <line x1={L} x2={W - R} y1={y(v)} y2={y(v)} stroke={INK.grid} />
            <text x={L - 5} y={y(v) + 4} textAnchor="end" fontSize={10} fill={INK.axis}>{v}%</text>
          </g>
        ))}
        {[0, 6, 12, 18, 24].map((v) => <text key={v} x={x(v)} y={H - 6} textAnchor="middle" fontSize={10} fill={INK.axis}>{v} h</text>)}
        <path d={path(solar)} fill="none" stroke={SERIES.orange} strokeWidth={2} />
        <path d={path(battery)} fill="none" stroke={SERIES.blue} strokeWidth={2} />
        <circle cx={x(h)} cy={y(solar(h))} r={4} fill={SERIES.orange} stroke="#171a20" strokeWidth={2} />
        <circle cx={x(h)} cy={y(battery(h))} r={4} fill={SERIES.blue} stroke="#171a20" strokeWidth={2} />
      </svg>
    </div>
  );
}

export default function SensorHealth() {
  const { t, i18n } = useTranslation();
  const [h, setH] = useState(0);
  const [playing, setPlaying] = useState(false);

  useEffect(() => {
    if (!playing) return;
    let last = performance.now(), raf = 0;
    const step = (now: number) => {
      // Work out the step now: React runs the updater later, during render.
      const dt = ((now - last) / 1000) * SPEED;
      last = now;
      setH((v) => Math.min(HOURS, v + dt));
      raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [playing]);
  // Stop at the end of the 24 hours.
  useEffect(() => { if (h >= HOURS) setPlaying(false); }, [h]);

  const log = [
    { at: 1, text: t("sys.log.ash") },
    { at: BATTERY_AT, text: t("sys.log.battery", { v: Math.round(solar(BATTERY_AT)) }) },
    { at: 12, text: t("sys.log.promote") },
    { at: 22, text: t("sys.log.low") },
  ].filter((e) => h >= e.at).reverse();
  const watched = ["SL-A", "SL-B", "AK-S1", "GW-1"];

  return (
    <div className="grid lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)] gap-4">
      <div className="relative h-[380px] lg:h-auto lg:min-h-[420px] panel overflow-hidden">
        <div className="absolute inset-0"><SensorMap h={h} /></div>
        <div className="absolute left-2 bottom-2 panel px-2 py-1.5 text-[11px] space-y-0.5 bg-panel/90">
          {(["seismic", "sealevel", "gateway", "siren"] as Kind[]).map((k) => (
            <div key={k} className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full" style={{ background: KIND_COLOR[k] }} />{t(`sys.legend.${k}`)}
            </div>
          ))}
        </div>
      </div>

      <div className="space-y-3">
        <div className="flex items-center gap-2">
          <button onClick={() => { if (h >= HOURS) setH(0); setPlaying(!playing); }}
            className="flex items-center gap-1 px-3 py-1.5 rounded-md bg-ai text-white text-sm font-medium">
            {playing ? <Pause size={16} aria-hidden /> : <Play size={16} aria-hidden />} {playing ? t("sys.pause") : t("sys.play")}
          </button>
          <button onClick={() => { setPlaying(false); setH(0); }} className="p-1.5 rounded-md border border-line text-ink-2" aria-label={t("sys.reset")}>
            <RotateCcw size={16} aria-hidden />
          </button>
          <span className="ml-auto text-sm tabular text-ink-2">{t("sys.hoursAfter", { h: Math.floor(h) })}</span>
        </div>
        <input type="range" min={0} max={HOURS} step={0.25} value={h} onChange={(e) => { setPlaying(false); setH(+e.target.value); }}
          className="w-full" aria-label={t("sys.hoursAfter", { h: Math.floor(h) })} />

        <ul className="space-y-1.5">
          {watched.map((id) => {
            const s = statusOf(id, h);
            const lv = LEVELS[STATUS_LEVEL[s]];
            return (
              <li key={id} className="flex items-center gap-2 text-sm">
                <lv.Icon size={16} color={lv.color} aria-hidden />
                <span className="font-medium w-14">{id}</span>
                <span className="text-ink-2 flex-1">{t(`sys.status.${s}`)}</span>
                {id === "SL-A" && <span className="tabular text-xs text-ink-3">{Math.round(battery(h))}%</span>}
              </li>
            );
          })}
        </ul>

        <div className="panel p-3 bg-panel-2"><div className="label mb-1">SL-A</div><PowerChart h={h} /></div>

        <ul className="text-sm space-y-1.5 min-h-[5rem]" aria-live="polite">
          {log.length === 0 && <li className="text-ink-3">{t("sys.log.standby")}</li>}
          {log.map((e, i) => (
            <li key={e.at} className={i === 0 ? "text-ink" : "text-ink-3"}>
              <span className="tabular text-xs text-ink-3 mr-2">+{e.at.toLocaleString(i18n.language === "id" ? "id-ID" : "en-GB")} h</span>{e.text}
            </li>
          ))}
        </ul>
        <span className="sim-tag">{t("common.simulated")}</span>
      </div>
    </div>
  );
}

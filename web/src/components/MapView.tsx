// MapView - MapLibre map with the layers for each scenario:
//   all       volcano + current official exclusion zone
//   2026      ash plume drifting with the wind slider (SIMULATED) + airports
//   2018      coastal places + siren state
//   Merapi    the 10 / 15 / 20 km evacuation rings of 2010
// Basemap: CARTO "Dark Matter" (OpenStreetMap data), free, no API key.
import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import type { GeoJSONSource } from "maplibre-gl";
import { DARK_STYLE as STYLE, maplibregl } from "../lib/maplibre";
import { usePlayer } from "../lib/player";
import { hourOf } from "../lib/scenario";
import { AIRPORTS, COAST_2018, circle, destination, inPlume, plumeLengthKm, plumeWedge } from "../lib/geo";

const VIEW: Record<string, [[number, number], [number, number]]> = {
  "krakatau-2026": [[104.7, -6.75], [107.1, -4.95]],
  "krakatau-2018": [[104.95, -6.75], [106.1, -5.45]],
  "merapi-2010": [[110.2, -7.76], [110.7, -7.31]],
};
const RED = "#dc3c3d";
const empty = { type: "FeatureCollection" as const, features: [] };

function polygon(coords: [number, number][], props = {}) {
  return { type: "Feature" as const, properties: props, geometry: { type: "Polygon" as const, coordinates: [coords] } };
}
function point(lon: number, lat: number, props = {}) {
  return { type: "Feature" as const, properties: props, geometry: { type: "Point" as const, coordinates: [lon, lat] } };
}

export default function MapView() {
  const { t } = useTranslation();
  const el = useRef<HTMLDivElement>(null);
  const map = useRef<maplibregl.Map | null>(null);
  const [ready, setReady] = useState(false);
  const sc = usePlayer((s) => s.scenario);
  // Only re-render when what the map shows changes, not 60 times a second.
  const radius = usePlayer((s) => s.scenario?.exclusion_radius_km[Math.floor(s.hour)] ?? null);
  const plume = usePlayer((s) => s.scenario?.streams.plume_height_m?.values[Math.floor(s.hour)] ?? 0);
  const wind = usePlayer((s) => s.windDeg);
  const sirenOn = usePlayer((s) => {
    const e = s.scenario?.events.find((x) => x.type === "siren");
    return !!e && !!s.scenario && s.hour >= hourOf(s.scenario, e.time);
  });

  // Create the map once.
  useEffect(() => {
    const m = new maplibregl.Map({ container: el.current!, style: STYLE, center: [105.9, -6.1], zoom: 7, attributionControl: { compact: true } });
    m.addControl(new maplibregl.NavigationControl({ showCompass: false }), "top-right");
    m.on("load", () => {
      for (const id of ["rings", "zone", "zone-label", "plume", "places", "volcano"]) m.addSource(id, { type: "geojson", data: empty });
      m.addLayer({ id: "rings", type: "line", source: "rings", paint: { "line-color": "#a3aab5", "line-width": 1, "line-dasharray": [2, 2] } });
      m.addLayer({ id: "zone-fill", type: "fill", source: "zone", paint: { "fill-color": RED, "fill-opacity": 0.12 } });
      m.addLayer({ id: "zone-line", type: "line", source: "zone", paint: { "line-color": RED, "line-width": 2.5 } });
      // "5 km" label on the ring's south edge (the volcano name sits above): the Krakatau zone is small at the default zoom.
      m.addLayer({ id: "zone-label", type: "symbol", source: "zone-label", layout: {
        "text-field": ["get", "label"], "text-size": 12, "text-anchor": "top", "text-offset": [0, 0.2] },
        paint: { "text-color": "#ff8a8b", "text-halo-color": "#0e1014", "text-halo-width": 1.5 } });
      m.addLayer({ id: "plume", type: "fill", source: "plume", paint: { "fill-color": "#9887ef", "fill-opacity": 0.35 } });
      m.addLayer({ id: "places", type: "circle", source: "places", paint: {
        "circle-radius": 6, "circle-stroke-width": 2, "circle-stroke-color": "#0e1014",
        "circle-color": ["case", ["get", "alert"], RED, "#d0d4da"] } });
      m.addLayer({ id: "places-label", type: "symbol", source: "places", layout: {
        "text-field": ["get", "name"], "text-size": 12, "text-offset": [0, 1.2], "text-anchor": "top" },
        paint: { "text-color": "#eceef1", "text-halo-color": "#0e1014", "text-halo-width": 1.5 } });
      m.addLayer({ id: "volcano", type: "circle", source: "volcano", paint: {
        "circle-radius": 6, "circle-color": "#f18a59", "circle-stroke-width": 2, "circle-stroke-color": "#0e1014" } });
      m.addLayer({ id: "volcano-label", type: "symbol", source: "volcano", layout: {
        "text-field": ["get", "name"], "text-size": 13, "text-offset": [0, -1.4], "text-anchor": "bottom" },
        paint: { "text-color": "#eceef1", "text-halo-color": "#0e1014", "text-halo-width": 1.5 } });
      setReady(true); // the layers exist now: draw them
    });
    map.current = m;
    return () => m.remove();
  }, []);

  // Fit the view when the scenario changes, and again whenever the map's box
  // changes size (it stretches with the panels next to it).
  useEffect(() => {
    const m = map.current;
    if (!sc || !m) return;
    const fit = () => m.fitBounds(VIEW[sc.id], { padding: 20, duration: 0 });
    fit();
    m.on("resize", fit);
    return () => { m.off("resize", fit); };
  }, [sc, ready]);

  // Update the layers.
  useEffect(() => {
    const m = map.current;
    if (!m || !ready || !sc) return;
    const v = sc.volcano;
    const src = (id: string) => m.getSource(id) as GeoJSONSource;
    src("volcano").setData({ type: "FeatureCollection", features: [point(v.lon, v.lat, { name: v.name })] });
    src("zone").setData(radius ? { type: "FeatureCollection", features: [polygon(circle(v.lat, v.lon, radius))] } : empty);
    src("zone-label").setData(radius ? { type: "FeatureCollection", features: [
      point(...destination(v.lat, v.lon, 180, radius), { label: `${radius} km` })] } : empty);
    src("rings").setData(sc.id === "merapi-2010"
      ? { type: "FeatureCollection", features: [10, 15, 20].map((km) => polygon(circle(v.lat, v.lon, km))) } : empty);

    const lengthKm = plumeLengthKm(plume);
    src("plume").setData(sc.id === "krakatau-2026" && lengthKm > 0
      ? { type: "FeatureCollection", features: [polygon(plumeWedge(v, wind, lengthKm))] } : empty);

    const places = sc.id === "krakatau-2026"
      ? AIRPORTS.map((a) => point(a.lon, a.lat, { name: a.code, alert: inPlume(v, a, wind, lengthKm) }))
      : sc.id === "krakatau-2018"
        ? COAST_2018.map((c) => point(c.lon, c.lat, { name: c.name, alert: sirenOn }))
        : [];
    src("places").setData({ type: "FeatureCollection", features: places });
  });

  return (
    <div className="relative w-full h-full">
      <div ref={el} className="w-full h-full rounded-xl overflow-hidden" />
      {/* MapLibre needs a few seconds for the style and tiles; say so instead of a black box. */}
      {!ready && (
        <div className="absolute inset-0 flex items-center justify-center bg-panel-2 rounded-xl text-sm text-ink-2" role="status">
          <span className="animate-pulse">{t("sim.mapLoading")}</span>
        </div>
      )}
    </div>
  );
}

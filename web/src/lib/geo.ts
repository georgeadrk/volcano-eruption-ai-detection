// geo.ts - small map helpers (no GIS library needed at this scale).
export type LonLat = [number, number];

/** Point `km` away from (lat, lon) in direction `bearing` (degrees, 0 = north). */
export function destination(lat: number, lon: number, bearing: number, km: number): LonLat {
  const b = (bearing * Math.PI) / 180;
  const dLat = (km * Math.cos(b)) / 111.32;
  const dLon = (km * Math.sin(b)) / (111.32 * Math.cos((lat * Math.PI) / 180));
  return [lon + dLon, lat + dLat];
}

export function circle(lat: number, lon: number, km: number, steps = 96): LonLat[] {
  return Array.from({ length: steps + 1 }, (_, i) => destination(lat, lon, (i * 360) / steps, km));
}

export function distanceKm(a: { lat: number; lon: number }, b: { lat: number; lon: number }) {
  const dy = (b.lat - a.lat) * 111.32;
  const dx = (b.lon - a.lon) * 111.32 * Math.cos((a.lat * Math.PI) / 180);
  return Math.hypot(dx, dy);
}

export function bearingDeg(a: { lat: number; lon: number }, b: { lat: number; lon: number }) {
  const dy = b.lat - a.lat;
  const dx = (b.lon - a.lon) * Math.cos((a.lat * Math.PI) / 180);
  return ((Math.atan2(dx, dy) * 180) / Math.PI + 360) % 360;
}

// Ash plume (SIMULATED): a wedge that drifts with the wind. Its length grows
// with plume height (2 km high -> ~150 km downwind), capped at 250 km so a
// 15 km plume reaches Jakarta and Lampung (where ash fell in Sep 2026) without
// running far off the map; 20 degrees each side.
export const PLUME_KM_PER_KM_HEIGHT = 75;
export const PLUME_MAX_KM = 250;
export function plumeLengthKm(heightM: number | null) {
  return Math.min(PLUME_MAX_KM, ((heightM ?? 0) / 1000) * PLUME_KM_PER_KM_HEIGHT);
}
export const PLUME_HALF_ANGLE = 20;

export function plumeWedge(v: { lat: number; lon: number }, toward: number, lengthKm: number): LonLat[] {
  const pts: LonLat[] = [[v.lon, v.lat]];
  for (let a = -PLUME_HALF_ANGLE; a <= PLUME_HALF_ANGLE; a += 4) pts.push(destination(v.lat, v.lon, toward + a, lengthKm));
  pts.push([v.lon, v.lat]);
  return pts;
}

export function inPlume(v: { lat: number; lon: number }, p: { lat: number; lon: number }, toward: number, lengthKm: number) {
  if (lengthKm <= 0) return false;
  const diff = Math.abs(((bearingDeg(v, p) - toward + 540) % 360) - 180);
  return diff <= PLUME_HALF_ANGLE && distanceKm(v, p) <= lengthKm;
}

/** Airports near the Sunda Strait (real locations). */
export const AIRPORTS = [
  { code: "CGK", name: "Soekarno-Hatta", lat: -6.1256, lon: 106.6559 },
  { code: "HLP", name: "Halim Perdanakusuma", lat: -6.2666, lon: 106.891 },
  { code: "TKG", name: "Radin Inten II (Lampung)", lat: -5.2406, lon: 105.1756 },
];

/** Coastal places hit in 2018 (approximate locations, for the map only). */
export const COAST_2018 = [
  { name: "Tanjung Lesung", lat: -6.48, lon: 105.65 },
  { name: "Carita", lat: -6.31, lon: 105.83 },
  { name: "Kalianda", lat: -5.73, lon: 105.59 },
];

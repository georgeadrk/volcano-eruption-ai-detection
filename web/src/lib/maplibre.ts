// maplibre.ts - one place to set up MapLibre for every map on the site.
import * as maplibregl from "maplibre-gl";
// MapLibre draws tiles in a Web Worker. Bundlers move the library, so tell it
// where its worker file is; "?url" makes Vite copy the file into the site.
import workerUrl from "maplibre-gl/dist/maplibre-gl-worker.mjs?url";

maplibregl.setWorkerUrl(workerUrl);

// Basemap: CARTO "Dark Matter" (OpenStreetMap data), free, no API key.
export const DARK_STYLE = "https://basemaps.cartocdn.com/gl/dark-matter-gl-style/style.json";
export { maplibregl };

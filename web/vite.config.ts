import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

// base "./" = relative asset paths, so the built site works on GitHub Pages
// under any repository name. The app uses a hash router (#/simulator), so a
// page refresh never asks the server for a path that doesn't exist.
export default defineConfig({
  base: "./",
  plugins: [react(), tailwindcss()],
  // onnxruntime-web loads its own .wasm/.mjs files at run time; pre-bundling breaks that.
  optimizeDeps: { exclude: ["onnxruntime-web"] },
  // MapLibre alone is ~1 MB; it loads only on the map pages, so the default
  // 500 kB warning is expected noise.
  build: { chunkSizeWarningLimit: 1200 },
});

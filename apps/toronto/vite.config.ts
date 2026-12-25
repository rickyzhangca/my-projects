import path from "node:path";

import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig, lazyPlugins, loadEnv } from "vite-plus";

import { hasLocalMap, LIVE_DATA } from "./vite/config-paths.ts";
import { mapData } from "./vite/map-data.ts";

export default defineConfig(({ mode }) => {
  // Where the map's data is served from. index.html's %VITE_DATA_BASE% needs a value even when it isn't set.
  const env = loadEnv(mode, import.meta.dirname, "VITE_");
  const dataBase =
    process.env.VITE_DATA_BASE ??
    env.VITE_DATA_BASE ??
    (hasLocalMap() ? "/" : LIVE_DATA);
  process.env.VITE_DATA_BASE = dataBase;
  return {
    plugins: lazyPlugins(() => [react(), tailwindcss(), mapData(dataBase)]),
    // The live data allows this localhost port only (CORS).
    preview: { port: 5173 },
    resolve: { alias: { "@": path.resolve(import.meta.dirname, "src") } },
    build: {
      target: "es2023",
      // MapLibre is the bulk of the code and changes rarely: its own chunk stays cached across deploys. (It's
      // ~1.1 MB before compression, on its own.)
      chunkSizeWarningLimit: 1200,
      rolldownOptions: {
        output: {
          codeSplitting: {
            groups: [
              { name: "maplibre", test: /node_modules[\\/]maplibre-gl/u },
            ],
          },
        },
      },
    },
  };
});

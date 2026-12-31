import { fileURLToPath } from "node:url";

import {
  analytics,
  build,
  server,
  versionedData,
} from "@my-projects/icon-history/build/vite";
import babel from "@rolldown/plugin-babel";
import tailwindcss from "@tailwindcss/vite";
import react, { reactCompilerPreset } from "@vitejs/plugin-react";
import { defineConfig, lazyPlugins } from "vite-plus";

// https://vite.dev/config/
export default defineConfig({
  resolve: {
    alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) },
  },
  build,
  server,
  // React Compiler (Babel; the plugin's own Rust port is still experimental): memoises components
  // and hooks automatically.
  plugins: lazyPlugins(() => [
    react(),
    babel({ presets: [reactCompilerPreset()] }),
    tailwindcss(),
    analytics("GTM-5553MZXD"),
    versionedData(),
  ]),
});

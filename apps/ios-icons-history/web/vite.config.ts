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

export default defineConfig({
  build,
  plugins: lazyPlugins(() => [
    react(),
    babel({ presets: [reactCompilerPreset()] }),
    tailwindcss(),
    analytics("GTM-MXTVZB6L"),
    versionedData(),
  ]),
  server,
});

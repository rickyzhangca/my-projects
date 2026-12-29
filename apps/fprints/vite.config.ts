import path from "node:path";

import babel from "@rolldown/plugin-babel";
import tailwindcss from "@tailwindcss/vite";
import react, { reactCompilerPreset } from "@vitejs/plugin-react";
import { defineConfig, lazyPlugins } from "vite-plus";

export default defineConfig({
  plugins: lazyPlugins(() => [
    tailwindcss(),
    react(),
    babel({ presets: [reactCompilerPreset()] }),
  ]),
  resolve: { alias: { "@": path.resolve(import.meta.dirname, "src") } },
  build: { sourcemap: true },
});

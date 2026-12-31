import path from "node:path";

import babel from "@rolldown/plugin-babel";
import tailwindcss from "@tailwindcss/vite";
import react, { reactCompilerPreset } from "@vitejs/plugin-react";
import { defineConfig, lazyPlugins } from "vite-plus";

// The app again as 404.html, which makes Cloudflare answer 404 for an address
// that names nothing (public/_redirects names the app's own); the app then opens the home page.
const notFoundPage = () => ({
  name: "not-found-page",
  apply: "build" as const,
  enforce: "post" as const,
  generateBundle(
    this: {
      emitFile: (file: {
        type: "asset";
        fileName: string;
        source: string | Uint8Array;
      }) => void;
    },
    _options: unknown,
    bundle: Record<string, { type: string; source?: string | Uint8Array }>
  ) {
    const source = bundle["index.html"]?.source;
    if (source === undefined) {
      throw new Error("The build has no index.html");
    }
    this.emitFile({ type: "asset", fileName: "404.html", source });
  },
});

export default defineConfig({
  plugins: lazyPlugins(() => [
    tailwindcss(),
    react(),
    babel({ presets: [reactCompilerPreset()] }),
    notFoundPage(),
  ]),
  resolve: { alias: { "@": path.resolve(import.meta.dirname, "src") } },
  build: { sourcemap: true },
});

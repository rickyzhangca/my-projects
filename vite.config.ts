// Lint and format settings for every app. Vite+ reads these only from the
// workspace root; an app's own vite.config.ts holds its Vite and Vitest setup.
// Every app gets the same rules: ultracite's presets plus the choices below.
import {
  presetIgnores,
  scoped,
  ultracite,
  ultraciteFmt,
} from "@my-projects/vp-config";
import { defineConfig } from "vite-plus";

import { iconsBaseline } from "./apps/macos-icons-history/lint-baseline.mjs";
import { portfolioBaseline } from "./apps/portfolio-v10/lint-baseline.mjs";

// Each app and the rules it does not meet yet (see its lint-baseline.mjs).
const apps = [
  { dir: "apps/portfolio-v10", baseline: portfolioBaseline },
  { dir: "apps/macos-icons-history", baseline: iconsBaseline },
  { dir: "apps/apple-summary-slides", baseline: [] },
];

// Not linted or formatted: vendored code, generated files and snapshots.
const generated = [
  // Liquid Glass UI is vendored verbatim; update it from upstream, never by hand.
  "apps/portfolio-v10/src/components/liquid-glass/**",
  "apps/macos-icons-history/web/src/components/liquid-glass/**",
  // Forks of it, kept in its style so upstream changes can be carried over.
  "apps/macos-icons-history/web/src/components/icon-popover/glass-popup.tsx",
  "apps/macos-icons-history/web/src/components/icon-popover/glass-lens.tsx",
  "apps/macos-icons-history/web/src/components/icon-popover/glass-tabs.tsx",
  // Our fork of it, kept in its style so upstream changes merge (its README).
  "packages/liquid-glass/src/**",
  "apps/portfolio-v10/e2e/visual/__snapshots__/**",
  // Bake manifests are written by tools/blender/bake_common.py.
  "**/*.bake.json",
  "apps/macos-icons-history/web/public/**",
  // Google's gtag snippet, as Google ships it (gtag must push `arguments`).
  "apps/apple-summary-slides/public/analytics.js",
  // Written by `pnpm slides`.
  "apps/apple-summary-slides/src/data/slides.json",
];

const presets = await ultracite("core", "react", "vitest", "playwright");

const shared = {
  rules: {
    // Files stay under 200 lines, blank lines and comments included: split a
    // module by what its parts do rather than raising the limit.
    "max-lines": ["error", { max: 200 }],
  },
};

// Turned off in every app: regexes stay positional, `vi.mock` must precede
// the imports it replaces, class mocks and error boundaries keep empty hooks,
// and cognitive complexity is not limited.
const disabled = [
  "prefer-named-capture-group",
  "import/first",
  "class-methods-use-this",
  "complexity",
];

export default defineConfig({
  fmt: {
    ...ultraciteFmt,
    ignorePatterns: [...generated, "**/*.svg"],
  },
  lint: {
    jsPlugins: [{ name: "vite-plus", specifier: "vite-plus/oxlint-plugin" }],
    rules: { "vite-plus/prefer-vite-plus-imports": "error" },
    options: { typeAware: true, typeCheck: true },
    ignorePatterns: [...(await presetIgnores("core")), ...generated],
    overrides: apps.flatMap(({ dir, baseline }) =>
      scoped(dir, [...presets, shared], {
        disable: [...disabled, ...baseline],
      })
    ),
  },
});

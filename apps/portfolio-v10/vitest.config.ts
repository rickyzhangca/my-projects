import path from "node:path";

import { defineConfig } from "vite-plus";

import { shaderPlugin } from "./tools/shaders.ts";

export default defineConfig({
  plugins: [shaderPlugin()],
  resolve: {
    alias: {
      "@": path.resolve(import.meta.dirname, "./src"),
    },
  },
  test: {
    coverage: {
      exclude: [
        "node_modules/",
        "src/test-utils/**",
        "src/assets/**",
        "src/content/**",
        "src/scenes/**",
        "src/types/**",
        "src/context/atoms.ts",
        "src/cards/about/**",
        "src/cards/cover/**",
        "src/cards/profilepic/**",
        "src/cards/project/**",
        "src/cards/resume/**",
        "**/.DS_Store",
        "**/*.md",
        "**/*.d.ts",
        "**/*.config.*",
        "src/vite-env.d.ts",
      ],
      include: ["src/**/*.{ts,tsx}"],
      provider: "v8",
      reporter: ["text", "json", "html", "lcov"],
      // A ratchet just under the measured floor: `vp test run --coverage`
      // fails on a drop. Most of what stays uncovered draws with WebGPU or
      // WebGL (lamp, Moss World, street map, time machine); the visual suite
      // checks those, not happy-dom. Raise these as coverage grows; never
      // lower them to pass.
      thresholds: {
        branches: 55,
        functions: 62,
        lines: 60,
        statements: 60,
      },
    },
    // Instrumented code runs slower: timing tests read this and stand aside.
    env: { COVERAGE: process.argv.includes("--coverage") ? "1" : "" },
    environment: "happy-dom",
    globals: true,
    include: ["src/**/*.test.{ts,tsx}", "tools/**/*.test.ts"],
    setupFiles: ["./src/test-utils/vitest.setup.ts"],
  },
});

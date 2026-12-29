import { defineConfig } from "@playwright/test";

import {
  APP_PORT,
  BACKEND_URL,
  PUBLISHABLE_KEY,
} from "./e2e/support/accounts.ts";

const DIST = "node_modules/.tmp/e2e-dist";
const url = `http://localhost:${APP_PORT}`;

// The app against a backend of its own (e2e/support): never the live project.
export default defineConfig({
  testDir: "./e2e",
  testMatch: "**/*.e2e.ts",
  forbidOnly: true,
  // The tests share a database: each names its blueprints for itself.
  fullyParallel: true,
  workers: 4,
  timeout: 30_000,
  outputDir: "./node_modules/.tmp/e2e",
  use: {
    actionTimeout: 5000,
    baseURL: url,
    browserName: "chromium",
    channel: "chrome",
    viewport: { width: 1280, height: 900 },
    trace: "retain-on-failure",
  },
  webServer: [
    {
      command: "node e2e/support/backend.ts",
      url: BACKEND_URL,
      reuseExistingServer: false,
      timeout: 120_000,
    },
    {
      command: `vp build --outDir ${DIST} && vp preview --outDir ${DIST} --port ${APP_PORT} --strictPort`,
      timeout: 120_000,
      url,
      reuseExistingServer: false,
      env: {
        VITE_SUPABASE_URL: BACKEND_URL,
        VITE_SUPABASE_KEY: PUBLISHABLE_KEY,
      },
    },
  ],
});

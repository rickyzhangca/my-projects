import { defineConfig } from "@playwright/test";

import { chrome, webkitPath } from "./tests/support/browsers.ts";

const port = 5181;

export default defineConfig({
  testDir: "./tests",
  fullyParallel: true,
  forbidOnly: true,
  timeout: 40_000,
  reporter: [["list"], ["html", { open: "never" }]],
  expect: {
    toHaveScreenshot: {
      pathTemplate: "{testDir}/visual/__snapshots__/{arg}{ext}",
      // The clock stands still, so what still moves is a bug: nothing is stopped or finished first.
      animations: "allow",
      scale: "device",
      // The GPU is not exact to the last bit from run to run; past that, a change is a change.
      threshold: 0.02,
      maxDiffPixels: 20,
    },
  },
  use: {
    baseURL: `http://127.0.0.1:${port}`,
    viewport: { width: 640, height: 560 },
    deviceScaleFactor: 2,
    trace: "retain-on-failure",
  },
  projects: [
    {
      name: "chromium",
      testMatch: "e2e/**/*.test.ts",
      use: { browserName: "chromium", ...chrome },
    },
    {
      name: "webkit",
      testMatch: "e2e/**/*.test.ts",
      use: {
        browserName: "webkit",
        launchOptions: { executablePath: webkitPath() },
      },
    },
    {
      name: "visual",
      testMatch: "visual/**/*.test.ts",
      use: { browserName: "chromium", ...chrome },
    },
  ],
  // Always a server of its own: an older build on the port would be tested as if it were this one.
  webServer: {
    command: `pnpm exec vp preview --host 127.0.0.1 --port ${port} --strictPort`,
    url: `http://127.0.0.1:${port}`,
    reuseExistingServer: false,
  },
});

import { existsSync, readdirSync } from "node:fs";
import path from "node:path";

import { webkit } from "@playwright/test";

/** The Chrome on this machine, on its real GPU: the software one draws the glass otherwise. */
export const chrome = {
  channel: "chrome",
  launchOptions: { args: ["--use-angle=metal"] },
};

/**
 * Playwright's WebKit, or the newest older one it has left on this machine. With neither, the
 * tests in WebKit fail with Playwright's own advice (`playwright install webkit`).
 */
export const webkitPath = (): string | undefined => {
  const own = webkit.executablePath();
  if (existsSync(own)) {
    return own;
  }
  const folder = path.dirname(path.dirname(own));
  const kept = existsSync(folder)
    ? readdirSync(folder)
        .filter((name) => /^webkit-\d+$/u.test(name))
        .toSorted((a, b) => Number(b.slice(7)) - Number(a.slice(7)))
        .map((name) => path.join(folder, name, path.basename(own)))
        .find((file) => existsSync(file))
    : undefined;
  return kept;
};

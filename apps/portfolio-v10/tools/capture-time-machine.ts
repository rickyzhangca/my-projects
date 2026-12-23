/**
 * Captures the time machine's stand-in screenshots of earlier portfolio
 * versions: what each window shows until its live page has loaded.
 *
 *   node tools/capture-time-machine.ts [version...]
 *
 * Earlier portfolios that are no longer online are static copies in the
 * `portfolio-archive` repository, served from archive.rickyzhang.me.
 *
 * Pages are shot at every width they are laid out at (`PAGE_WIDTHS`), and
 * those that follow the system into dark once more that way, into
 * `src/assets/time-machine/pages/<version>-<width>[-dark].webp`. What hangs
 * from the bottom of the browser's window is left out: it has its place only
 * once the window's height is known. `CHROMIUM_PATH` picks another browser
 * than Playwright's own.
 */
import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

import { type Browser, chromium, type Page } from "@playwright/test";

import {
  PAGE_ASPECT,
  PAGE_WIDTHS,
} from "../src/lib/time-machine/time-machine-page.ts";
import { PROJECT_ROOT } from "./articles.ts";

const ARCHIVE_ORIGIN = "https://archive.rickyzhang.me";
const VERSIONS: Record<string, string> = {
  "2018": `${ARCHIVE_ORIGIN}/2018/`,
  "2019": `${ARCHIVE_ORIGIN}/2019/`,
  "2022-05": `${ARCHIVE_ORIGIN}/2022-05/`,
  "2022-12": `${ARCHIVE_ORIGIN}/2022-12/`,
  v8: "https://v8.rickyzhang.me",
  v9: process.env.TIME_MACHINE_V9 ?? "https://v9.rickyzhang.me",
};
/**
 * Shoots the archive from another origin, such as a local server over a
 * `portfolio-archive` checkout, before it is deployed:
 * `TIME_MACHINE_ARCHIVE=http://localhost:4199 node tools/capture-time-machine.ts 2018`.
 */
const archiveOverride = process.env.TIME_MACHINE_ARCHIVE;
/** Lets the page's own entrance animation finish before the shot. */
const SETTLE_MS = 2500;
const NETWORK_IDLE_TIMEOUT_MS = 10_000;

/** Sharp on a 2x screen, up to this many px across. */
const MAX_WIDTH_PX = 3000;
/** These follow the system's scheme (`hasDark` in `versions.ts`). */
const WITH_DARK = new Set(["2022-05", "2022-12"]);
const PAGES = path.join(PROJECT_ROOT, "src/assets/time-machine/pages");

/** Hides what moves as the window's height changes. */
const hideHanging = async (page: Page, width: number, height: number) => {
  const getTops = () =>
    page.evaluate(() =>
      [...document.querySelectorAll("body *")].map(
        (element) => element.getBoundingClientRect().top
      )
    );
  const before = await getTops();
  await page.setViewportSize({ height: height - 100, width });
  await page.waitForTimeout(300);
  const after = await getTops();
  await page.setViewportSize({ height, width });
  await page.evaluate(
    (moved) => {
      const elements = [...document.querySelectorAll<HTMLElement>("body *")];
      for (const index of moved) {
        elements[index]?.style.setProperty("visibility", "hidden", "important");
      }
    },
    before.flatMap((top, index) =>
      Math.abs(top - (after[index] ?? top)) > 20 ? [index] : []
    )
  );
  await page.waitForTimeout(500);
};

const capture = async (
  browser: Browser,
  url: string,
  width: number,
  colorScheme: "dark" | "light",
  png: string
) => {
  const height = Math.round(width / PAGE_ASPECT);
  const page = await browser.newPage({
    colorScheme,
    deviceScaleFactor: Math.min(2, MAX_WIDTH_PX / width),
    viewport: { height, width },
  });
  await page.goto(url, { waitUntil: "load" });
  await page
    .waitForLoadState("networkidle", { timeout: NETWORK_IDLE_TIMEOUT_MS })
    .catch(() => {
      // A live map keeps streaming tiles and never goes idle.
    });
  await page.waitForTimeout(SETTLE_MS);
  await hideHanging(page, width, height);
  await page.screenshot({ path: png });
  await page.close();
};

const requested = process.argv.slice(2);
const versions = requested.length > 0 ? requested : Object.keys(VERSIONS);
const scratch = mkdtempSync(path.join(tmpdir(), "time-machine-"));
mkdirSync(PAGES, { recursive: true });
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH,
});

try {
  for (const version of versions) {
    const configured = VERSIONS[version];
    if (!configured) {
      throw new Error(`Unknown version ${version}`);
    }
    const url = archiveOverride
      ? configured.replace(ARCHIVE_ORIGIN, archiveOverride)
      : configured;
    const schemes = WITH_DARK.has(version)
      ? (["light", "dark"] as const)
      : (["light"] as const);
    const shots = PAGE_WIDTHS.flatMap((width) =>
      schemes.map((scheme) => ({
        name: `${version}-${width}${scheme === "dark" ? "-dark" : ""}`,
        scheme,
        width,
      }))
    );
    await Promise.all(
      shots.map(async ({ name, scheme, width }) => {
        const png = path.join(scratch, `${name}.png`);
        await capture(browser, url, width, scheme, png);
        execFileSync("cwebp", [
          "-quiet",
          "-q",
          "80",
          "-m",
          "6",
          "-sharp_yuv",
          png,
          "-o",
          path.join(PAGES, `${name}.webp`),
        ]);
      })
    );
    console.log(`Captured ${version}, ${shots.length} pages`);
  }
} finally {
  await browser.close();
  rmSync(scratch, { force: true, recursive: true });
}

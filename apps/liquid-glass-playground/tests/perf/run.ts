// How smoothly the glass moves, on a processor slowed to a quarter, against the build kept by
// `perf:baseline` if there is one. The builds take turns, so what else the machine does falls on
// both; run it with nothing else going on.
import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";

import { chromium } from "@playwright/test";
import type { Browser } from "@playwright/test";

import "../../src/lab/api.ts";
import { chrome } from "../support/browsers.ts";
import { SCENARIOS } from "./scenarios.ts";
import { serve } from "./serve.ts";

const ROUNDS = Number(process.argv[2] ?? 2);
/** A frame this long (ms) has missed at least one of the screen's. */
const LATE = 25;

const folder = (name: string) =>
  fileURLToPath(new URL(`../../${name}`, import.meta.url));

const measure = async (
  browser: Browser,
  url: string,
  { query, preset, run }: (typeof SCENARIOS)[number]
): Promise<number[]> => {
  const page = await browser.newPage({
    viewport: { width: 1000, height: 720 },
    deviceScaleFactor: 2,
  });
  await page.goto(`${url}?panel=off&${query}`);
  await page.evaluate(
    ({ scene, name }) => {
      const found = window.glassLab.scenes
        .find(({ id }) => id === scene)
        ?.presets.find((one) => one.name === name);
      if (found) {
        window.glassLab.setValues(found.values);
      }
    },
    { scene: new URLSearchParams(query).get("scene"), name: preset }
  );
  await page.waitForTimeout(900);
  const session = await page.context().newCDPSession(page);
  await session.send("Emulation.setCPUThrottlingRate", { rate: 4 });
  const times = await page.evaluateHandle(() => {
    const seen: number[] = [];
    const next = (time: number) => {
      seen.push(time);
      requestAnimationFrame(next);
    };
    requestAnimationFrame(next);
    return seen;
  });
  await run(page);
  const seen = await times.jsonValue();
  await page.close();
  return seen.slice(1).map((time, i) => time - (seen[i] ?? time));
};

const summary = (frames: number[]) => {
  const sorted = frames.toSorted((a, b) => a - b);
  const at = (share: number) =>
    (sorted[Math.floor(sorted.length * share)] ?? 0).toFixed(1);
  const late = frames.filter((frame) => frame > LATE).length;
  return {
    "late frames": `${((late / frames.length) * 100).toFixed(1)}%`,
    median: at(0.5),
    p95: at(0.95),
    worst: at(1 - 1 / sorted.length),
  };
};

const names = ["dist-baseline", "dist"].filter((name) =>
  existsSync(folder(name))
);
const builds = await Promise.all(
  names.map(async (name) => ({ name, ...(await serve(folder(name))) }))
);
const browser = await chromium.launch({
  channel: chrome.channel,
  ...chrome.launchOptions,
});
const table: Record<string, ReturnType<typeof summary>> = {};
for (const scenario of SCENARIOS) {
  const frames = new Map<string, number[]>(names.map((name) => [name, []]));
  for (let round = 0; round < ROUNDS; round += 1) {
    for (const { name, url } of builds) {
      // oxlint-disable-next-line no-await-in-loop -- one at a time, or they slow each other
      frames.get(name)?.push(...(await measure(browser, url, scenario)));
    }
  }
  for (const [name, seen] of frames) {
    const build = name === "dist" ? "now" : "baseline";
    table[`${scenario.name}, ${build}`] = summary(seen);
  }
}
console.table(table);
await browser.close();
for (const { stop } of builds) {
  stop();
}

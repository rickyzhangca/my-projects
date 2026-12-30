// The playground as a test drives it: a scene from the address, and time that passes only when
// told to, so the same frame can be looked at in every run.
import { test as base, expect } from "@playwright/test";
import type { Page } from "@playwright/test";

import "../../src/lab/api.ts";

type Values = Record<string, boolean | number | string>;

export interface Ask {
  scene: string;
  backdrop?: string;
  theme?: "dark";
  webgl?: "off";
  /** The name of one of the scene's presets, under `values`. */
  preset?: string;
  values?: Values;
}

export class Lab {
  readonly page: Page;

  constructor(page: Page) {
    this.page = page;
  }

  /** Opens a scene and lets it come to rest. */
  async open({ preset, values, ...ask }: Ask) {
    const query = new URLSearchParams({
      ...ask,
      panel: "off",
      clock: "manual",
      ...Object.fromEntries(
        Object.entries(values ?? {}).map(([k, v]) => [`v.${k}`, String(v)])
      ),
    });
    await this.page.goto(`/?${query}`);
    await this.page.waitForFunction(() => "glassLab" in window);
    if (preset !== undefined) {
      await this.page.evaluate(
        ({ scene, name, over }) => {
          const found = window.glassLab.scenes
            .find(({ id }) => id === scene)
            ?.presets.find((one) => one.name === name);
          if (!found) {
            throw new Error(`No preset "${name}" in ${scene}`);
          }
          window.glassLab.setValues({ ...found.values, ...over });
        },
        { scene: ask.scene, name: preset, over: values ?? {} }
      );
    }
    await this.rest();
  }

  /** Lets about this many ms pass. */
  async advance(ms: number) {
    await this.page.evaluate(async (time) => {
      await window.glassLab.clock.advance(time);
    }, ms);
  }

  /** Lets time pass until nothing asks for another frame, for at most `most` ms. */
  async rest(most = 6000) {
    const rested = await this.page.evaluate(async (limit) => {
      const { clock } = window.glassLab;
      // What is set off by a timeout (a shadow's reading) comes after a quiet moment.
      let quiet = 0;
      for (let time = 0; time < limit && quiet < 700; time += 100) {
        // oxlint-disable-next-line no-await-in-loop -- time passes in order
        await clock.advance(100);
        quiet = clock.busy() ? 0 : quiet + 100;
      }
      return quiet >= 700;
    }, most);
    expect(rested, `at rest within ${most} ms`).toBe(true);
  }

  async shot(selector?: string) {
    const target =
      selector === undefined ? this.page : this.page.locator(selector);
    return await target.screenshot({ animations: "allow", scale: "device" });
  }
}

export const test = base.extend<{ lab: Lab }>({
  lab: async ({ page }, provide) => {
    const problems: string[] = [];
    page.on("pageerror", (error) => problems.push(String(error)));
    page.on("console", (message) => {
      if (["error", "warning"].includes(message.type())) {
        problems.push(message.text());
      }
    });
    await provide(new Lab(page));
    expect(problems, "errors and warnings in the console").toEqual([]);
  },
});

export { expect } from "@playwright/test";

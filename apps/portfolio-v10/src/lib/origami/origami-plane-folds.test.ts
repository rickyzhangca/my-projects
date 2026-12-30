import { describe, expect, it } from "vite-plus/test";

import { UNFOLD_DURATION_S } from "@/components/lighting/plane/lit-plane-support";

import { ARROWHEAD_MODEL, BASIC_DART_MODEL } from "./origami-plane";
import { evalPanelPointRaw } from "./origami-plane-eval";
import type { OrigamiModel, OrigamiPanelDef } from "./origami-plane-types";

const heights = (model: OrigamiModel, panels: OrigamiPanelDef[], at: number) =>
  panels.flatMap((panel) =>
    panel.polygon.map(
      ([s, t]) => evalPanelPointRaw(panel, s, t, model.sheetLength, at).pos[2]
    )
  );

const flatFolds = [ARROWHEAD_MODEL, BASIC_DART_MODEL].flatMap((model) => {
  const names = new Set(
    model.panels.flatMap((panel) =>
      panel.steps.filter((step) => !step.is3D).map((step) => step.name)
    )
  );
  return [...names].map((name) => ({ id: model.id, model, name }));
});

describe("flat folds of the paper planes", () => {
  it.each(flatFolds)(
    "$id $name swings over the side it ends on",
    ({ model, name }) => {
      const flap = model.panels.filter((panel) =>
        panel.steps.some((step) => step.name === name)
      );
      const step = flap[0].steps.find((each) => each.name === name);
      if (!step) {
        throw new Error(`No step ${name}`);
      }
      const [from, to] = step.window;
      const halfway = heights(model, flap, (from + to) / 2);
      const settled = heights(model, flap, to);
      const swing = Math.max(...halfway) + Math.min(...halfway);

      expect(Math.abs(swing)).toBeGreaterThan(20);

      // Every layer of the flap ends on that side of the sheet, so none of it
      // has to pass through the sheet to get there.
      for (const height of settled) {
        expect(Math.sign(height)).toBe(Math.sign(swing));
      }
    }
  );

  it.each(flatFolds)(
    "$id $name takes long enough to be seen turning",
    ({ id, model, name }) => {
      const step = model.panels
        .flatMap((panel) => panel.steps)
        .find((each) => each.name === name);
      if (!step) {
        throw new Error(`No step ${name}`);
      }
      const [from, to] = step.window;

      expect((to - from) * UNFOLD_DURATION_S[id]).toBeGreaterThan(0.17);
    }
  );
});

import { describe, expect, it } from "vite-plus/test";

import { DEFAULT_LAMP_CONFIG } from "./lamp-config";
import { FALLOFF_STEPS, getRoomFalloff } from "./room-falloff";
import { getRoomGradientTones } from "./room-gradient";

describe(getRoomFalloff, () => {
  const falloff = getRoomFalloff(DEFAULT_LAMP_CONFIG);
  const alphas = falloff.map((tone) => tone[3]);

  it("starts and ends on the designed stops", () => {
    const tones = getRoomGradientTones(DEFAULT_LAMP_CONFIG);

    expect(alphas[0]).toBeCloseTo(tones[0].overlay.alpha, 6);
    expect(alphas.at(-1)).toBeCloseTo(tones.at(-1)?.overlay.alpha ?? 0, 6);
  });

  it("only darkens on its way out, and without a corner", () => {
    const steps = alphas.slice(1).map((alpha, index) => alpha - alphas[index]);

    expect(Math.min(...steps)).toBeGreaterThanOrEqual(0);

    const bends = steps.slice(1).map((step, index) => step - steps[index]);

    // A corner turns the slope at once: here no step does half of it.
    expect(Math.max(...bends.map(Math.abs))).toBeLessThan(
      Math.max(...steps) / 2
    );
    expect(steps.at(-1)).toBeLessThan(1 / 255 / 2);
  });

  it("is even where the stops are", () => {
    const flat = getRoomFalloff({ poolRadiusPx: 400, roomDim: 0 });

    expect(flat).toHaveLength(FALLOFF_STEPS + 1);
    expect(flat.flat().every((value) => value === 0)).toBe(true);
  });
});

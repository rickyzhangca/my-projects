import { describe, expect, it } from "vite-plus/test";

import { restingPosition } from "@/components/lighting/lamp/desk-lamp-state";

import { DEFAULT_LAMP_CONFIG } from "../lamp/lamp-config";
import { getRoomFalloff } from "../lamp/room-falloff";
import { FIRST_POOL_STOPS, FIRST_POOL_STRIDE } from "./first-desk";

const toCss = ([red, green, blue, alpha]: readonly number[]) => {
  const [r, g, b] = [red, green, blue].map((channel) =>
    alpha > 0 ? Math.round((channel / alpha) * 255) : 0
  );
  return `rgb(${r} ${g} ${b} / ${alpha.toFixed(3)})`;
};

describe("the prerendered desk", () => {
  it("is lit by the pool the lamp room draws", () => {
    const stops = getRoomFalloff(DEFAULT_LAMP_CONFIG)
      .filter((_, step) => step % FIRST_POOL_STRIDE === 0)
      .map(toCss);

    expect(FIRST_POOL_STOPS).toEqual(stops);
    // `.first-desk-pool` in first-desk.css.
    expect(DEFAULT_LAMP_CONFIG.poolRadiusPx).toBe(1000);
    expect(restingPosition()).toEqual({
      x: window.innerWidth * 0.3,
      y: window.innerHeight * 0.18,
    });
  });
});

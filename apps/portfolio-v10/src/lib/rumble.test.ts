import { describe, expect, it } from "vite-plus/test";

import { getRumble, getRumbleStrength } from "./rumble";

describe("rumble", () => {
  it("is still until the car is a little charged, then builds", () => {
    expect(getRumbleStrength(0.1)).toBe(0);
    expect(getRumbleStrength(0.5)).toBeLessThan(getRumbleStrength(0.8));
    expect(getRumbleStrength(1)).toBe(1);
  });

  it("moves by the clock alone, so that all of the car moves as one", () => {
    expect(getRumble(1234, 1)).toEqual(getRumble(1234, 1));
    expect(Math.abs(getRumble(1234, 0).x)).toBe(0);
  });

  it("never throws the car about", () => {
    for (let now = 0; now < 4000; now += 7) {
      const { turn, x, y } = getRumble(now, 1);
      const next = getRumble(now + 16, 1);

      expect(Math.hypot(x, y)).toBeLessThan(0.8);
      expect(Math.abs(turn)).toBeLessThan(0.2);
      expect(Math.abs(next.y - y)).toBeLessThan(0.9);
    }
  });
});

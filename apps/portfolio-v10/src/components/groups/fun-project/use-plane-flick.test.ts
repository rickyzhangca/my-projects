import { expect, it } from "vite-plus/test";

import { getFlickPower } from "./use-plane-flick";

const drag = (stepX: number, stepY: number, stepMs = 16) =>
  Array.from({ length: 6 }, (_, i) => ({
    at: 100 + i * stepMs,
    x: i * stepX,
    y: i * stepY,
  }));

it("throws a plane let go of at speed, harder the faster", () => {
  const gentle = getFlickPower(drag(24, -6));
  const hard = getFlickPower(drag(70, -16));

  expect(gentle).toBeGreaterThan(0.35);
  expect(hard).toBe(1);
  expect(gentle).toBeLessThan(hard ?? 0);
});

it("only puts down a plane dragged slowly, or backwards", () => {
  expect(getFlickPower(drag(8, -2))).toBeNull();
  expect(getFlickPower(drag(-60, 10))).toBeNull();
  expect(getFlickPower(drag(2, 60))).toBeNull();
});

it("only puts down a plane that was held still before letting go", () => {
  const held = { at: 180 + 200, x: 300, y: -50 };

  expect(getFlickPower([...drag(60, -10), held])).toBeNull();
});

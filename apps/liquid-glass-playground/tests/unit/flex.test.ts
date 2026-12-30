import { createFlex } from "@my-projects/liquid-glass/glass-flex";
import { describe, expect, it } from "vite-plus/test";

const FRAME = 1 / 60;

/** Runs the lens along at `speed` px a second, then holds it still. */
const run = (speed: number, moving: number, still: number) => {
  const flex = createFlex();
  let at = 0;
  let most = 1;
  flex.step(FRAME, at, 60, 40);
  for (let i = 0; i < moving; i += 1) {
    at += speed * FRAME;
    flex.step(FRAME, at, 60, 40);
    most = Math.max(most, flex.along);
  }
  for (let i = 0; i < still; i += 1) {
    flex.step(FRAME, at, 60, 40);
  }
  return { flex, most };
};

describe(createFlex, () => {
  it("is at rest until it moves", () => {
    const { flex } = run(0, 30, 0);

    expect(flex.along).toBeCloseTo(1, 5);
    expect(flex.across).toBeCloseTo(1, 5);
  });

  it("stretches along its way, more the faster it goes, and stays in bounds", () => {
    const slow = run(200, 20, 0).most;
    const fast = run(1200, 20, 0).most;

    expect(slow).toBeGreaterThan(1);
    expect(fast).toBeGreaterThan(slow);
    expect(run(100_000, 20, 0).most).toBeLessThan(2);
  });

  it("comes back to its own shape", () => {
    const { flex } = run(1200, 20, 180);

    expect(flex.along).toBeCloseTo(1, 2);
    expect(flex.across).toBeCloseTo(1, 2);
    expect(flex.offset).toBeCloseTo(0, 1);
  });
});

import { afterEach, describe, expect, it } from "vite-plus/test";

import { add, dot, scale, subtract, type Vec3 } from "../space";
import { getLens } from "../time-machine/time-machine-projection";
import {
  dropDeskLean,
  getHeldLean,
  getLeanLens,
  holdDeskLean,
  leanDesk,
  releaseDeskLean,
} from "./desk-lean";

const VIEWPORT = { height: 900, width: 1440 };
const CARS = [
  { x: 720, y: 450 },
  { x: 120, y: 80 },
  { x: 1340, y: 840 },
];

const setUp = () => {
  document.body.innerHTML = `
    <div class="react-transform-wrapper"><button type="button"></button></div>`;
  const content = document.querySelector<HTMLElement>(
    ".react-transform-wrapper"
  );
  const button = document.querySelector("button");
  if (!(content && button)) {
    throw new Error("no desk");
  }
  return { button, content };
};

describe("the desk's lean", () => {
  afterEach(() => {
    leanDesk(null, 0);
    releaseDeskLean();
    document.body.innerHTML = "";
  });

  it("is the flat camera until the car charges", () => {
    const flat = getLens(VIEWPORT, {
      pitch: 0,
      scale: 1,
      x: 720,
      y: 450,
      yaw: 0,
    });
    const lens = getLeanLens(VIEWPORT, { x: 200, y: 200 }, 0);

    expect(Math.hypot(...subtract(lens.eye, flat.eye))).toBeLessThan(1e-6);
  });

  it.each(CARS)("never shows past the desk's edge, car at $x, $y", (car) => {
    for (const charge of [0.25, 0.5, 0.75, 1]) {
      const lens = getLeanLens(VIEWPORT, car, charge);
      for (const [x, y] of [
        [-720, -450],
        [720, -450],
        [-720, 450],
        [720, 450],
      ] as const) {
        // Where the corner of the screen looks at the desk.
        const ray = add(
          scale(lens.forward, lens.focal),
          add(scale(lens.right, x), scale(lens.down, y))
        );
        const normal: Vec3 = [0, 0, 1];
        const far = -dot(lens.eye, normal) / dot(ray, normal);
        const at = add(lens.eye, scale(ray, far));

        expect(at[0]).toBeGreaterThan(-0.5);
        expect(at[0]).toBeLessThan(VIEWPORT.width + 0.5);
        expect(at[1]).toBeGreaterThan(-0.5);
        expect(at[1]).toBeLessThan(VIEWPORT.height + 0.5);
      }
    }
  });

  it("leans with the charge and leaves nothing behind", () => {
    const { button, content } = setUp();
    leanDesk(button, 0.6);

    expect(content.style.transform).toContain("matrix3d");

    leanDesk(button, 0);

    expect(content.style.transform).toBe("");
    expect(content.style.transformOrigin).toBe("");
  });

  it("hands its lean to the time machine and lies flat meanwhile", () => {
    const { button, content } = setUp();
    leanDesk(button, 0.8);

    expect(getHeldLean(VIEWPORT)).toBeNull();

    holdDeskLean();

    expect(content.style.transform).toBe("");
    expect(getHeldLean(VIEWPORT)?.charge).toBe(0.8);

    leanDesk(button, 1);

    expect(content.style.transform).toBe("");

    dropDeskLean();

    expect(getHeldLean(VIEWPORT)).toBeNull();
  });
});

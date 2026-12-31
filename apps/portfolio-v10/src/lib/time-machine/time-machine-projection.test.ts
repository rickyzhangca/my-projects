import { describe, expect, it } from "vite-plus/test";

import { toScreen } from "@/lib/time-machine/time-machine-camera";
import {
  getDepth,
  getLens,
  getPlaneLinear,
  getPlanePoint,
  getPlaneTransform,
  isTurned,
  type TurnedCamera,
} from "@/lib/time-machine/time-machine-projection";

const LAPTOP = { height: 900, width: 1440 };
const SQUARE: TurnedCamera = { pitch: 0, scale: 0.6, x: 700, y: 400, yaw: 0 };
const NUMBERS = /-?[\d.]+(?:e-?\d+)?/gu;

/** Where the transform puts the element's local point. */
const apply = (transform: string, x: number, y: number) => {
  const m = (transform.replace("matrix3d", "").match(NUMBERS) ?? []).map(
    Number
  );
  const w = m[3] * x + m[7] * y + m[15];
  return {
    x: (m[0] * x + m[4] * y + m[12]) / w,
    y: (m[1] * x + m[5] * y + m[13]) / w,
  };
};

describe("time machine projection", () => {
  it("is the flat camera when it faces the windows squarely", () => {
    const origin = { x: 1500, y: 40 };
    const transform = getPlaneTransform(
      LAPTOP,
      getLens(LAPTOP, SQUARE),
      origin
    );
    for (const [x, y] of [
      [0, 0],
      [1360, 0],
      [1360, 732],
    ]) {
      const flat = toScreen(LAPTOP, SQUARE, { x: origin.x + x, y: 40 + y });
      const turned = apply(transform, x, y);

      expect(turned.x).toBeCloseTo(flat.x, 3);
      expect(turned.y).toBeCloseTo(flat.y, 3);
    }

    expect(getDepth(getLens(LAPTOP, SQUARE), origin)).toBeCloseTo(1, 9);
    expect(isTurned(SQUARE)).toBe(false);
  });

  it("finds the plane's point, and how it runs there, from the screen", () => {
    const lens = getLens(LAPTOP, { ...SQUARE, pitch: -0.2, yaw: 0.3 });
    const transform = getPlaneTransform(LAPTOP, lens, { x: 0, y: 0 });
    const at = apply(transform, 900, 250);
    const point = getPlanePoint(LAPTOP, lens, at);

    expect(point.x).toBeCloseTo(900, 2);
    expect(point.y).toBeCloseTo(250, 2);

    const { a, b, c, d } = getPlaneLinear(LAPTOP, lens, at);
    const right = apply(transform, 900.5, 250);
    const left = apply(transform, 899.5, 250);
    const below = apply(transform, 900, 250.5);
    const above = apply(transform, 900, 249.5);

    expect(a).toBeCloseTo(right.x - left.x, 4);
    expect(b).toBeCloseTo(right.y - left.y, 4);
    expect(c).toBeCloseTo(below.x - above.x, 4);
    expect(d).toBeCloseTo(below.y - above.y, 4);
  });

  it("holds the point it looks at still while it turns", () => {
    const camera = { ...SQUARE, pitch: 0.2, yaw: 0.6 };
    const transform = getPlaneTransform(LAPTOP, getLens(LAPTOP, camera), {
      x: 0,
      y: 0,
    });
    const target = apply(transform, camera.x, camera.y);

    expect(target.x).toBeCloseTo(720, 2);
    expect(target.y).toBeCloseTo(450, 2);
    expect(isTurned(camera)).toBe(true);
  });

  it("sends the past into the distance as it turns to look along the row", () => {
    const camera = { ...SQUARE, yaw: 0.6 };
    const near = getDepth(getLens(LAPTOP, camera), { x: 0, y: 400 });
    const far = getDepth(getLens(LAPTOP, camera), { x: 4000, y: 400 });

    expect(near).toBeLessThan(1);
    expect(far).toBeGreaterThan(1.5);
  });

  it("raises the camera so the windows' feet are further than their heads", () => {
    const camera = { ...SQUARE, pitch: 0.2 };
    const head = getDepth(getLens(LAPTOP, camera), { x: 700, y: 0 });
    const foot = getDepth(getLens(LAPTOP, camera), { x: 700, y: 800 });

    expect(foot).toBeGreaterThan(head);
  });
});

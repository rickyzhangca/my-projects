import { expect, it } from "vite-plus/test";

import type { FlightStep } from "./plane-flight-overlay-types";
import { createFlightView } from "./plane-flight-view";

const VIEWPORT = { height: 900, width: 1440 };

const flownTo = (x: number, y: number, deskBlend = 0): FlightStep => ({
  anchor: { x: 0, y: 0 },
  deskBlend,
  done: false,
  landed: false,
  pose: {
    opacity: 1,
    pitch: 0,
    roll: 0,
    shadowOpacity: deskBlend,
    size: 0.35,
    x,
    y,
    yaw: 0,
    z: 0,
  },
  skyLight: 1,
});

it("covers the screen over the desk and only the plane in the sky", () => {
  const canvas = document.createElement("canvas");
  const view = createFlightView(canvas);

  expect(view.fit(flownTo(700, 500, 1), 1, VIEWPORT).width).toBe(1440);

  const box = view.fit(flownTo(1300, 380), 1, VIEWPORT);

  expect(box.width).toBeLessThan(400);
  expect(canvas.style.width).toBe(`${box.width}px`);
  expect(view.fit(flownTo(1306, 372), 1, VIEWPORT)).toBe(box);

  const moved = view.fit(flownTo(900, 372), 1, VIEWPORT);

  expect(moved).not.toBe(box);
  expect(moved.width).toBe(box.width);

  view.fit(flownTo(700, 500, 1), 1, VIEWPORT);

  expect(canvas.style.width).toBe("");
});

it("skips a frame that would look the same", () => {
  const view = createFlightView(document.createElement("canvas"));

  expect(view.needsDrawing(flownTo(1300, 380), "day")).toBe(true);
  expect(view.needsDrawing(flownTo(1300.1, 380), "day")).toBe(false);
  expect(view.needsDrawing(flownTo(1300.3, 380), "day")).toBe(true);
  expect(view.needsDrawing(flownTo(1300.3, 380), "night")).toBe(true);
});

import { afterEach, describe, expect, it } from "vite-plus/test";

import { mossTrip, resetMossTrip } from "@/lib/moss/moss-trip";
import {
  CIRCUIT_POINTS,
  getCircuit,
  getCircuitPoint,
  getSkySize,
} from "@/lib/plane/plane-circuit";
import { angleDelta } from "@/lib/plane/plane-flight-math";
import { toScreen } from "@/lib/plane/plane-flight-path";

import { createDive } from "./plane-flight-dive";
import type { FlightStep } from "./plane-flight-overlay-types";

const VIEWS = [
  {
    home: { x: 900, y: 640 },
    ipad: { bottom: 752, left: 286, right: 1154, top: 81 },
    name: "a wide window",
    viewport: { height: 900, width: 1440 },
  },
  {
    home: { x: 690, y: 800 },
    ipad: { bottom: 950, left: 160, right: 1020, top: 280 },
    name: "a tall window",
    viewport: { height: 1320, width: 1180 },
  },
];
const FRAME_MS = 1000 / 60;

/** Every frame of the way home from `at` of the way round the clouds. */
const flyHome = (at: number, { home, ipad, viewport }: (typeof VIEWS)[0]) => {
  const circuit = getCircuit(ipad, viewport);
  const here = getCircuitPoint(circuit, at);
  const next = getCircuitPoint(circuit, at + 0.002);
  const from = {
    pose: {
      ...here,
      opacity: 1,
      pitch: 0.08,
      roll: -0.2,
      shadowOpacity: 0,
      size: getSkySize(viewport, 1),
      yaw: Math.atan2(next.y - here.y, next.x - here.x),
    },
    skyLight: 1,
  } as FlightStep;
  mossTrip.remainingMs = 3790;
  const dive = createDive(from, 36, home, viewport);
  const frames = [];
  for (let ms = 0; ms <= dive.durationMs; ms += FRAME_MS) {
    const { pose } = dive.sample(ms, viewport, home);
    const { mag, x, y } = toScreen(pose, viewport);
    frames.push({
      roll: pose.roll,
      size: mag * (pose.size ?? 1),
      x,
      y,
      yaw: pose.yaw,
    });
  }
  return frames;
};

describe.each(VIEWS)("the way home in $name", (view) => {
  afterEach(resetMossTrip);

  it.each(Array.from({ length: CIRCUIT_POINTS / 2 }, (_, i) => i * 2))(
    "is one smooth flight from point %i of the round",
    (point) => {
      const frames = flyHome(point / CIRCUIT_POINTS, view);
      let pace = 0;
      for (let i = 1; i < frames.length; i += 1) {
        const [a, b] = [frames[i - 1], frames[i]];
        const step = Math.hypot(b.x - a.x, b.y - a.y);

        // No jolt, no snap of the nose, no sudden lean.
        expect(Math.abs(step - pace)).toBeLessThan(1.4);
        expect(Math.abs(angleDelta(a.yaw, b.yaw))).toBeLessThan(0.13);
        expect(Math.abs(b.roll - a.roll)).toBeLessThan(0.045);

        pace = step;

        expect(b.x).toBeGreaterThan(0);
        expect(b.x).toBeLessThan(view.viewport.width);
        expect(b.y).toBeGreaterThan(0);
        expect(b.y).toBeLessThan(view.viewport.height);
      }
    }
  );

  it("grows until it sinks to the desk, and never shrinks before", () => {
    const sizes = flyHome(0.4, view).map(({ size }) => size);
    const peak = sizes.indexOf(Math.max(...sizes));
    for (let i = 1; i < sizes.length; i += 1) {
      const change = sizes[i] - sizes[i - 1];

      expect(i <= peak ? change : -change).toBeGreaterThan(-1e-3);
    }

    expect(sizes[peak]).toBeLessThan(1.3);
    expect(sizes.at(-1)).toBeCloseTo(1, 2);
  });

  it("does not hang about in any corner", () => {
    for (let point = 0; point < CIRCUIT_POINTS; point += 1) {
      const frames = flyHome(point / CIRCUIT_POINTS, view);
      const second = Math.round(1000 / FRAME_MS);
      // Once under way, until it slows down for the desk.
      for (let i = second; i < frames.length - 2 * second; i += 10) {
        const [a, b] = [frames[i], frames[i + Math.round(second / 2)]];

        expect(Math.hypot(b.x - a.x, b.y - a.y)).toBeGreaterThan(60);
      }
    }
  });
});

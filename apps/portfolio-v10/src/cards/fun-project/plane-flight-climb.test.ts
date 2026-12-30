import { afterEach, expect, it } from "vite-plus/test";

import { mossTrip, resetMossTrip } from "@/lib/moss/moss-trip";
import { HOVER_LOCAL_POSE } from "@/lib/plane/plane-flight";
import { toScreen } from "@/lib/plane/plane-flight-path";

import { createFlightDirector } from "./plane-flight-director";

const FRAME_MS = 1000 / 60;
const LAUNCH_MS = 620;
const ASCENT_MS = 3660;

const VIEWS = [
  {
    home: { x: 860, y: 690 },
    ipad: { bottom: 752, left: 286, right: 1154, top: 81 },
    name: "a wide window",
    viewport: { height: 900, width: 1440 },
  },
  {
    home: { x: 895, y: 729 },
    ipad: { bottom: 950, left: 160, right: 1020, top: 280 },
    name: "a tall window",
    viewport: { height: 1320, width: 1180 },
  },
];

/** Every frame from the throw to well into the round over the clouds. */
const flyUp = ({ home, ipad, viewport }: (typeof VIEWS)[0]) => {
  const director = createFlightDirector({
    initialPose: HOVER_LOCAL_POSE,
    measureTarget: () => home,
    mode: "takeoff",
    power: 0,
    scale: 1,
    startPoint: () => home,
  });
  const frames = [];
  for (let ms = 0; ms < 7000; ms += FRAME_MS) {
    if (ms > LAUNCH_MS) {
      const left = LAUNCH_MS + ASCENT_MS - ms;
      mossTrip.phase = left > 0 ? "ascent" : "open";
      mossTrip.remainingMs = left > 0 ? left : null;
      mossTrip.ipad = ipad;
      mossTrip.cloud = Math.min(1, Math.max(0, (ms - 1900) / 2300));
    }
    const { pose } = director.step(1000 + ms, viewport);
    const { mag, y } = toScreen(pose, viewport);
    const size = mag * (pose.size ?? 1);
    // What is seen of a sheet that leans away from the camera.
    const seen = size ** 2 * Math.cos(pose.pitch) * Math.cos(pose.roll);
    frames.push({ ms, opacity: pose.opacity, roll: pose.roll, seen, y });
  }
  return frames;
};

afterEach(resetMossTrip);

it.each(VIEWS)("climbs out of $name solid, never folding up", (view) => {
  const frames = flyUp(view).filter(({ ms }) => ms > 1100);
  const peak = Math.max(...frames.map(({ seen }) => seen));
  const top = frames.findIndex(({ seen }) => seen === peak);
  for (let i = 1; i < frames.length; i += 1) {
    const [a, b] = [frames[i - 1], frames[i]];

    expect(b.opacity).toBe(1);
    expect(Math.abs(b.roll - a.roll)).toBeLessThan(0.045);
    expect(b.y).toBeLessThan(view.viewport.height * 0.83);

    // It comes up to the camera and then only sinks away from it.
    const change = i <= top ? b.seen - a.seen : a.seen - b.seen;

    expect(change).toBeGreaterThan(-0.02);
  }
});

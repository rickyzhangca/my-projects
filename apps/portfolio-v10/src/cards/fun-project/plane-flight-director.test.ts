import { afterEach, expect, it } from "vite-plus/test";

import { mossTrip, resetMossTrip } from "@/lib/moss/moss-trip";
import { HOVER_LOCAL_POSE } from "@/lib/plane/plane-flight";

import { createFlightDirector } from "./plane-flight-director";
import type { FlightStep } from "./plane-flight-overlay-types";

const VIEWPORT = { height: 900, width: 1440 };
const HOME = { x: 900, y: 700 };
const FRAME_MS = 1000 / 60;

const createFlight = () => {
  const director = createFlightDirector({
    initialPose: HOVER_LOCAL_POSE,
    measureTarget: () => HOME,
    mode: "takeoff",
    power: 0,
    scale: 1,
    startPoint: () => HOME,
  });
  let now = 1000;
  const fly = (ms: number) => {
    const steps: FlightStep[] = [];
    for (let t = 0; t < ms; t += FRAME_MS) {
      now += FRAME_MS;
      if (mossTrip.remainingMs !== null) {
        mossTrip.remainingMs = Math.max(0, mossTrip.remainingMs - FRAME_MS);
      }
      steps.push(director.step(now, VIEWPORT));
    }
    return steps;
  };
  return { fly };
};

const getLongestStep = (steps: readonly FlightStep[]) => {
  let longest = 0;
  for (let i = 1; i < steps.length; i += 1) {
    const [a, b] = [steps[i - 1].pose, steps[i].pose];
    longest = Math.max(longest, Math.hypot(b.x - a.x, b.y - a.y));
  }
  return longest;
};

afterEach(resetMossTrip);

it("flies up, waits by the iPad and comes home in one unbroken line", () => {
  const { fly } = createFlight();
  const steps = fly(1000);
  mossTrip.phase = "ascent";
  mossTrip.remainingMs = 3400;
  steps.push(...fly(3400));
  mossTrip.phase = "open";
  mossTrip.remainingMs = null;
  mossTrip.cloud = 1;
  const waiting = fly(4000);
  steps.push(...waiting);

  expect(waiting.at(-1)?.done).toBe(false);
  expect(waiting.at(-1)?.pose.opacity).toBe(1);

  mossTrip.phase = "descent";
  mossTrip.remainingMs = 2600;
  mossTrip.cloud = 0;
  steps.push(...fly(6000));
  const landed = steps.at(-1);

  expect(landed?.done).toBe(true);
  expect(landed?.landed).toBe(true);
  expect(landed?.pose.x).toBeCloseTo(HOME.x, 0);
  expect(landed?.pose.y).toBeCloseTo(HOME.y, 0);
  expect(getLongestStep(steps)).toBeLessThan(60);
});

it("turns round in the air when it is called back during the takeoff", () => {
  const { fly } = createFlight();
  const steps = fly(600);
  mossTrip.phase = "ascent";
  mossTrip.remainingMs = 3400;
  steps.push(...fly(1200));
  mossTrip.phase = "descent";
  mossTrip.remainingMs = 1900;
  steps.push(...fly(5000));

  expect(steps.at(-1)?.done).toBe(true);
  expect(getLongestStep(steps)).toBeLessThan(75);
});

it("fades out at the end of the takeoff where no sky opens", () => {
  const { fly } = createFlight();
  fly(1000);
  mossTrip.phase = "grounded";
  const last = fly(3000).at(-1);

  expect(last?.done).toBe(true);
  expect(last?.landed).toBe(false);
  expect(last?.pose.opacity).toBe(0);
});

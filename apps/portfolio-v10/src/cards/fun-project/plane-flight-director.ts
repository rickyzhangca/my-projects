import { mossTrip } from "@/lib/moss-trip";
import {
  type LocalPlanePose,
  PLANE_LANDING_DURATION_MS,
  type ScreenPoint,
  type ViewportSize,
} from "@/lib/plane-flight";
import { sampleLandingFlight, TOUCHDOWN_T } from "@/lib/plane-flight-landing";
import { clamp } from "@/lib/plane-flight-math";
import { toScreen } from "@/lib/plane-flight-path";
import {
  getTakeoffDuration,
  sampleTakeoffFlight,
} from "@/lib/plane-flight-takeoff";
import { getSkyLight } from "@/lib/plane-sky";

import { createDive } from "./plane-flight-dive";
import { smoothstep01 } from "./plane-flight-overlay-support";
import type { FlightStep, PlaneFlightMode } from "./plane-flight-overlay-types";
import { createSkyLeg } from "./plane-flight-sky-leg";

interface DirectorOptions {
  initialPose: LocalPlanePose;
  /** The desk plane's centre, measured live. */
  measureTarget: () => ScreenPoint;
  mode: PlaneFlightMode;
  power: number;
  scale: number;
  startPoint: () => ScreenPoint;
}

/** Without a way up by then, the plane goes home. */
const WAIT_LIMIT_MS = 8000;

/**
 * Flies the plane frame by frame: off the desk, up through the cloud with the
 * camera, beside the iPad while Moss World is open, then ahead of the camera
 * back down to the desk. Where Moss World opens without its sky, the plane
 * fades out at the end of the takeoff, and a flight in `landing` mode brings
 * it home.
 */
export const createFlightDirector = ({
  initialPose,
  measureTarget,
  mode,
  power,
  scale,
  startPoint,
}: DirectorOptions) => {
  let stage: "takeoff" | "sky" | "dive" | "landing" = mode;
  let stageMs: number | null = null;
  let lastMs = 0;
  let start: ScreenPoint | null = null;
  let last: FlightStep | null = null;
  let visited = false;
  let presence = 1;
  /** Px per second on the screen. */
  let speed = 0;
  let dive: ReturnType<typeof createDive> | null = null;
  const takeoffMs = getTakeoffDuration(power);
  const sky = createSkyLeg({ initialPose, power, scale, takeoffMs });

  const enter = (next: typeof stage, now: number) => {
    stage = next;
    stageMs = now;
  };

  const land = (elapsed: number, viewport: ViewportSize): FlightStep => {
    const rawT = elapsed / PLANE_LANDING_DURATION_MS;
    const anchor = measureTarget();
    return {
      anchor,
      deskBlend: smoothstep01((rawT - 0.45) / 0.35),
      done: rawT >= 1,
      landed: true,
      pose: sampleLandingFlight(elapsed, anchor, viewport),
      skyLight: 0,
    };
  };

  // The plane shows while a camera is climbing with it, and else leaves as
  // the takeoff ends; `presence` only ever returns gradually.
  const stepPresence = (rawT: number, dt: number) => {
    const climbing = mossTrip.remainingMs !== null || mossTrip.phase === "open";
    const target = climbing ? 1 : 1 - smoothstep01((rawT - 0.76) / 0.22);
    presence = Math.min(target, presence + dt * 1.6);
    return presence;
  };

  const step = (now: number, viewport: ViewportSize): FlightStep => {
    stageMs ??= now;
    start ??= startPoint();
    const dt = lastMs === 0 ? 0 : clamp((now - lastMs) / 1000, 0, 0.05);
    lastMs = now;
    visited ||= mossTrip.phase !== "idle";

    if (stage === "takeoff" || stage === "sky") {
      if (mossTrip.phase === "descent" && last) {
        dive = createDive(last, speed, start, viewport);
        enter("dive", now);
      } else if (stage === "takeoff" && now - stageMs >= takeoffMs) {
        enter("sky", stageMs + takeoffMs);
      }
    }
    if (stage === "dive" && dive && now - stageMs >= dive.durationMs) {
      const keelMs = PLANE_LANDING_DURATION_MS * TOUCHDOWN_T;
      enter("landing", stageMs + dive.durationMs - keelMs);
    }
    const elapsed = now - stageMs;
    if (stage === "landing") {
      return land(elapsed, viewport);
    }
    if (stage === "dive" && dive) {
      return dive.sample(elapsed, viewport, measureTarget());
    }

    const rawT = stage === "takeoff" ? clamp(elapsed / takeoffMs, 0, 1) : 1;
    const isShown = stepPresence(rawT, dt);
    const beyond = sky.getWaypoints(viewport);
    const pose =
      stage === "takeoff"
        ? sampleTakeoffFlight(elapsed, start, viewport, initialPose, scale, {
            beyond,
            power,
          })
        : sky.step(dt, start, viewport);
    const isOver =
      mossTrip.phase === "grounded" ||
      (mossTrip.phase === "idle" && (visited || elapsed > WAIT_LIMIT_MS));
    if (last && dt > 0) {
      const [a, b] = [toScreen(last.pose, viewport), toScreen(pose, viewport)];
      speed = Math.hypot(b.x - a.x, b.y - a.y) / dt;
    }
    last = {
      anchor: start,
      deskBlend: stage === "takeoff" ? 1 - smoothstep01(rawT / 0.28) : 0,
      done: stage === "sky" && isOver,
      landed: false,
      pose: { ...pose, opacity: pose.opacity * isShown },
      skyLight: getSkyLight(mossTrip.cloud),
    };
    return last;
  };
  return { step };
};

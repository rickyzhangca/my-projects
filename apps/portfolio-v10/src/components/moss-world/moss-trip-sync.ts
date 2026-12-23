import { useLayoutEffect } from "react";

import { getMossFlightDuration } from "@/lib/moss/moss-flight";
import { MOSS_FLOOR, worldToViewport } from "@/lib/moss/moss-floor";
import { mossTrip, resetMossTrip, stepSkyPlane } from "@/lib/moss/moss-trip";
import { getTypeShare } from "@/lib/plane/plane-sky";

import type { MossWorldRefs } from "./moss-world-refs";

/** Announces the trip while Moss World is up, before its camera sets off. */
export const useMossTrip = (isFallback: boolean) => {
  useLayoutEffect(() => {
    mossTrip.phase = isFallback ? "grounded" : "ascent";
    stepSkyPlane(performance.now());
  }, [isFallback]);
  useLayoutEffect(() => resetMossTrip, []);
};

/** Tells the paper plane, once a frame, how far the camera has come. */
export const syncMossTrip = (
  refs: MossWorldRefs,
  now: number,
  width: number,
  height: number
) => {
  const phase = refs.transitionPhaseRef.current;
  const startMs = refs.transitionStartMsRef.current;
  mossTrip.phase = phase;
  const cloud = refs.transitionStateRef.current.skyProgress;
  mossTrip.cloud = cloud;
  mossTrip.type =
    refs.renderModeRef.current === "ascii" ? getTypeShare(cloud) : 0;
  mossTrip.remainingMs =
    phase === "open" || startMs === null
      ? null
      : Math.max(0, getMossFlightDuration(phase) - (now - startMs));
  const { ipadOffsetX, ipadOffsetY, ipadOpacity, ipadScale } =
    refs.transitionStateRef.current;
  const getBox = (scale: number, offsetX: number, offsetY: number) => {
    const { bodyHalf, glassCornerPx, x, y } = MOSS_FLOOR.ipad;
    const corner = (side: -1 | 1) =>
      worldToViewport(
        x + offsetX + side * bodyHalf[0] * scale,
        y + offsetY + side * bodyHalf[1] * scale,
        refs.currentCameraRef.current,
        width,
        height
      );
    const { x: left, y: top } = corner(-1);
    const { x: right, y: bottom } = corner(1);
    const radius = (glassCornerPx * (right - left)) / (2 * bodyHalf[0]);
    return { bottom, left, radius, right, top };
  };
  mossTrip.ipad = getBox(1, 0, 0);
  // In flight the iPad is nearer the camera, as the screen layer places it.
  mossTrip.cover =
    ipadOpacity > 0.5
      ? getBox(ipadScale, ipadOffsetX ?? 0, ipadOffsetY ?? 0)
      : null;
  stepSkyPlane(now);
};

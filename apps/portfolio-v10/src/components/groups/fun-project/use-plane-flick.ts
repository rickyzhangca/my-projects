import { type PointerEvent, useCallback, useRef } from "react";

import { PLANE_REST_ROTATE_DEG } from "@/lib/origami/origami-plane";

interface Sample {
  at: number;
  x: number;
  y: number;
}

/** The hand's speed is read over its last moments, not the whole drag. */
const WINDOW_MS = 90;
/** Slower than this (px per ms), letting go only puts the plane down. */
const MIN_SPEED = 1.1;
const FULL_SPEED = 3.2;
/** How far from its nose a paper plane can still be thrown. */
const MAX_ANGLE_COS = Math.cos((70 * Math.PI) / 180);

const NOSE = (PLANE_REST_ROTATE_DEG * Math.PI) / 180;

/** The strength of a throw, 0.35 to 1, or null when the plane was set down. */
export const getFlickPower = (samples: readonly Sample[]) => {
  const last = samples.at(-1);
  const first = samples.find(
    (sample) => last !== undefined && last.at - sample.at <= WINDOW_MS
  );
  if (!(first && last) || last.at <= first.at) {
    return null;
  }
  const dx = last.x - first.x;
  const dy = last.y - first.y;
  const distance = Math.hypot(dx, dy);
  const speed = distance / (last.at - first.at);
  const forward = dx * Math.cos(NOSE) + dy * Math.sin(NOSE);
  if (speed < MIN_SPEED || forward < distance * MAX_ANGLE_COS) {
    return null;
  }
  const strength = (speed - MIN_SPEED) / (FULL_SPEED - MIN_SPEED);
  return Math.min(1, 0.35 + 0.65 * strength);
};

/** Letting go of the dragged plane while the hand still moves throws it. */
export const usePlaneFlick = (onThrow: (power: number) => void) => {
  const samplesRef = useRef<Sample[]>([]);

  const onPointerDown = useCallback((event: PointerEvent<HTMLElement>) => {
    samplesRef.current =
      event.button === 0
        ? [{ at: event.timeStamp, x: event.clientX, y: event.clientY }]
        : [];
  }, []);

  const onPointerMove = useCallback((event: PointerEvent<HTMLElement>) => {
    const samples = samplesRef.current;
    if (samples.length === 0) {
      return;
    }
    samples.push({ at: event.timeStamp, x: event.clientX, y: event.clientY });
    while (samples.length > 2 && event.timeStamp - samples[0].at > WINDOW_MS) {
      samples.shift();
    }
  }, []);

  const onPointerCancel = useCallback(() => {
    samplesRef.current = [];
  }, []);

  const onPointerUp = useCallback(
    (event: PointerEvent<HTMLElement>) => {
      const samples = samplesRef.current;
      samplesRef.current = [];
      if (samples.length < 2) {
        return;
      }
      const power = getFlickPower([
        ...samples,
        { at: event.timeStamp, x: event.clientX, y: event.clientY },
      ]);
      if (power !== null) {
        onThrow(power);
      }
    },
    [onThrow]
  );
  return { onPointerCancel, onPointerDown, onPointerMove, onPointerUp };
};

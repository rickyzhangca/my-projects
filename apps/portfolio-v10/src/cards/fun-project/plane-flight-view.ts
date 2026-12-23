import { PLANE_WIDTH } from "@/lib/origami/origami-plane";
import type { FlightFramePose, ViewportSize } from "@/lib/plane/plane-flight";

import { getSeenPlane } from "./plane-flight-cover";
import type { FlightStep } from "./plane-flight-overlay-types";

interface Box {
  height: number;
  width: number;
  x: number;
  y: number;
}

/** Boxes come in steps, so the canvas is seldom reallocated. */
const STEP_PX = 128;
/** A glide this slow is drawn when it shows: under half a device pixel. */
const STILL_PX = 0.2;

/** Room for the plane and as much again to drift in, before the box moves. */
const getSide = (reach: number) => Math.ceil((reach * 2.5) / STEP_PX) * STEP_PX;

/**
 * The part of the screen the flight is drawn on. Over the desk that is all of
 * it, for the shadow; in the sky only a box about the plane, so that Moss
 * World is not composited under a screen of nothing.
 */
export const createFlightView = (canvas: HTMLCanvasElement) => {
  let box: Box | null = null;
  let drawn: { at: string; pose: FlightFramePose } | null = null;

  const place = (next: Box | null) => {
    if (next === box) {
      return;
    }
    box = next;
    canvas.style.width = next ? `${next.width}px` : "";
    canvas.style.height = next ? `${next.height}px` : "";
    canvas.style.transform = next
      ? `translate3d(${next.x}px, ${next.y}px, 0)`
      : "";
  };

  /** Moves the canvas to where `flown` is seen, and returns what it covers. */
  const fit = (
    { deskBlend, pose }: FlightStep,
    scale: number,
    viewport: ViewportSize
  ): Box => {
    if (deskBlend > 0 || pose.shadowOpacity > 0.001) {
      place(null);
      return { ...viewport, x: 0, y: 0 };
    }
    const { reach, x, y } = getSeenPlane(pose, scale, viewport);
    const needed = getSide(reach);
    const side = box && box.width >= needed && box.width < needed * 2;
    const isInside =
      box !== null &&
      side &&
      x - reach >= box.x &&
      x + reach <= box.x + box.width &&
      y - reach >= box.y &&
      y + reach <= box.y + box.height;
    if (box === null || !isInside) {
      const size = box && side ? box.width : needed;
      place({
        height: size,
        width: size,
        x: Math.round(x - size / 2),
        y: Math.round(y - size / 2),
      });
    }
    return box ?? { ...viewport, x: 0, y: 0 };
  };

  /** Whether `flown` would look any different from what is on the canvas. */
  const needsDrawing = (
    { deskBlend, pose, skyLight }: FlightStep,
    light: string,
    isSkys = false
  ) => {
    const at = [
      light,
      isSkys,
      box?.x,
      box?.y,
      box?.width,
      skyLight.toFixed(2),
    ].join(",");
    if (drawn && drawn.at === at && deskBlend === 0) {
      const last = drawn.pose;
      const arm = PLANE_WIDTH * 0.5 * (pose.size ?? 1);
      const moved = Math.max(
        Math.abs(pose.x - last.x),
        Math.abs(pose.y - last.y),
        Math.abs(pose.z - last.z) * 0.5,
        Math.abs(pose.yaw - last.yaw) * arm,
        Math.abs(pose.pitch - last.pitch) * arm,
        Math.abs(pose.roll - last.roll) * arm,
        Math.abs((pose.size ?? 1) - (last.size ?? 1)) * PLANE_WIDTH,
        Math.abs(pose.opacity - last.opacity) * 40
      );
      if (moved < STILL_PX) {
        return false;
      }
    }
    drawn = { at, pose };
    return true;
  };
  return { fit, needsDrawing };
};

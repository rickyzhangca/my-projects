import {
  getWindowRect,
  type Rect,
  type Size,
  type TimelineGeometry,
} from "@/lib/time-machine/time-machine";
import type { Lens } from "@/lib/time-machine/time-machine-projection";

import { WINDOW_COUNT } from "../time-machine-constants";

/** What room-scene.glsl reads, but for its pages. */
export const ROOM_UNIFORMS = [
  "uFocal",
  "uLayout",
  "uPresent",
  "uPresentLight",
  "uReach",
  "uRow",
] as const;

export interface RoomSpaceFrame {
  geometry: TimelineGeometry;
  /** Over the desk it draws only that, going on past the page. */
  isOverDesk?: boolean;
  lens: Lens;
  /** The present's rectangle and corner radius, in world px. */
  present: Rect & { radius: number };
  /** How much of the desk's light the present gives, 0 to 1. */
  presentLight: number;
  radius: number;
  viewport: Size;
}

export const setRoomUniforms = (
  gl: WebGL2RenderingContext,
  locations: Record<
    (typeof ROOM_UNIFORMS)[number],
    WebGLUniformLocation | null
  >,
  { geometry, lens, present, presentLight, radius }: RoomSpaceFrame
) => {
  const first = getWindowRect(geometry, 1);
  gl.uniform1f(locations.uFocal, lens.focal);
  gl.uniform1f(locations.uReach, lens.reach);
  gl.uniform1f(locations.uPresentLight, presentLight);
  gl.uniform4f(locations.uRow, first.x, first.y, first.width, first.height);
  gl.uniform4f(
    locations.uPresent,
    present.x,
    present.y,
    present.width,
    present.height
  );
  gl.uniform4f(
    locations.uLayout,
    geometry.step,
    WINDOW_COUNT,
    radius,
    present.radius
  );
};

import { frameData } from "motion/react";

import { getRumble, getRumbleStrength } from "@/lib/rumble";

import { getDeskCovers } from "../desk/desk-covers";
import { getRaisedItems } from "../desk/desk-items";
import type { Rgb } from "../read-color";
import { setRoomUniforms, type RoomSpaceFrame } from "../room/room-uniforms";
import { getBurstLight } from "./burst";
import { toRoadShake } from "./car/car-tubes";
import { FLAME_GAP, FLAMES } from "./fire";
import { getRide } from "./item-solids";
import type { Pass } from "./passes";
import { CAR, type Moment, type Script } from "./script";
import type { Track } from "./track";

export interface LayerFrame {
  moment: Moment;
  ms: number;
  /** The room as its own canvas draws it. */
  room: Omit<RoomSpaceFrame, "lens">;
  script: Script;
  track: Track;
}

/** The slice fully open: half its width and height, metres. */
const SLICE = { height: 1.75, width: 1.75 };
/** How many times that it is once it has given way. */
const SWELL = 60;
/** How much darker the charge has the desk's edges than its middle. */
const EDGE_DIM = 1.16;
/** Its tone (charge-shade.glsl). */
const SHADE = [0.022, 0.03, 0.062] as const;
/** How long each frame is open to a turning wheel, and to how much of it. */
const SHUTTER_MS = 8;
const MAX_BLUR = 0.22;

interface LayerLight {
  density: number;
  deskColor: Rgb;
  /** How much of the fire's light is left, 0 to 1. */
  fire: number;
  frame: LayerFrame;
  /** Whether there is a picture for the car to wear. */
  hasPicture: boolean;
}

/** How high what lies on the desk lifts a tyre there; the room is bare. */
export const getFrameRide = ({ moment, track }: LayerFrame) => {
  const { items, share } = getRaisedItems();
  return (at: number) =>
    share > 0 && moment.side === "desk" ? getRide(items, track, at) * share : 0;
};

/** What lifts the car at `at`: what lies there, and its own springs. */
export const getCarRide = (frame: LayerFrame) => {
  const { carAt, squat } = frame.moment;
  const ride = getFrameRide(frame);
  return (at: number) => ride(at) + squat * (at - carAt);
};

/** The engine shakes it on as it did on the desk, by the same clock. */
export const getFrameShake = ({ moment, track }: LayerFrame) =>
  toRoadShake(
    getRumble(frameData.timestamp, getRumbleStrength(moment.charge)),
    moment.carDepth,
    track.carScale
  );

/** Starts a pass and gives it the moment, as road.glsl describes it. */
export const setLayerUniforms = (
  gl: WebGL2RenderingContext,
  { at, program }: Pass,
  { density, deskColor, fire, frame, hasPicture }: LayerLight
) => {
  const { moment, ms, room, script, track } = frame;
  const { charge, desk: lit, lens, slice, swell } = moment;
  const { viewport } = room;
  const { carScale: metre, desk, room: placement } = track;
  const { roomAhead } = track;
  const size = metre * SWELL ** swell;
  const isThrough = (moment.side === "room") === roomAhead;
  gl.useProgram(program);
  gl.uniform2f(at.uViewport, viewport.width, viewport.height);
  gl.uniform1f(at.uDensity, density);
  gl.uniform1f(at.uTime, ms / 1000);
  gl.uniform1f(at.uLens, lens.focal);
  gl.uniform3f(at.uEye, ...lens.eye);
  gl.uniformMatrix3fv(at.uAxes, false, [
    ...lens.right,
    ...lens.down,
    ...lens.forward,
  ]);
  gl.uniform4f(
    at.uSlice,
    SLICE.width * size * (0.03 + 0.97 * slice ** 1.8),
    SLICE.height * size * slice ** 0.5,
    slice,
    // Its light thins out as it spreads: it must not fill the picture.
    Math.min(1, slice * 2.5) * (1 - 0.7 * swell)
  );
  gl.uniform4f(
    at.uRoad,
    roomAhead ? 1 : -1,
    isThrough ? 1 : 0,
    metre,
    moment.dark
  );
  gl.uniform4f(
    at.uCar,
    moment.carAt,
    moment.carShare,
    moment.carDepth,
    moment.frost
  );
  gl.uniform1f(at.uRush, moment.speed * 100);
  gl.uniform2f(
    at.uRolled,
    (moment.carAt - track.parkedAt) / metre,
    Math.min(moment.speed * SHUTTER_MS, MAX_BLUR)
  );
  gl.uniform3f(at.uShake, ...getFrameShake(frame));
  gl.uniform2f(at.uWorn, hasPicture ? moment.picture : 0, moment.deskCar);
  const ride = getCarRide(frame);
  gl.uniform2f(
    at.uRide,
    ride(moment.carAt + CAR.front * metre),
    ride(moment.carAt - CAR.rear * metre)
  );
  gl.uniform2f(at.uItems, getRaisedItems().share, lit);
  gl.uniform2f(at.uFire, fire, moment.orb);
  gl.uniform1f(at.uBurst, getBurstLight(ms - script.burstMs));
  gl.uniform1f(at.uBurnLength, FLAMES * FLAME_GAP * metre);
  gl.uniform2f(at.uCharge, charge, moment.orbAt);
  gl.uniform4f(
    at.uDesk,
    desk.origin[0],
    desk.origin[1],
    viewport.width,
    viewport.height
  );
  const [red, green, blue] = deskColor;
  // Past its edges, far from the car, it is darker than round it.
  const edge = 1 - (1 - lit) * EDGE_DIM;
  gl.uniform3f(at.uDeskColor, red * edge, green * edge, blue * edge);
  const covers = getDeskCovers();
  const [shadeRed, shadeGreen, shadeBlue] = SHADE.map(
    (tone) => tone * (1 - edge)
  );
  gl.uniform4f(at.uRoomBox, ...covers.room.box);
  gl.uniform4f(at.uRoomTone, ...covers.room.tone);
  gl.uniform4f(at.uShadeBox, ...covers.shade.box);
  gl.uniform4f(at.uShadeTone, shadeRed, shadeGreen, shadeBlue, 1 - edge);
  gl.uniform3f(at.uRoomOrigin, ...placement.origin);
  gl.uniformMatrix3fv(at.uRoomAxes, false, [
    ...placement.s,
    ...placement.l,
    ...placement.h,
  ]);
  if (at.uRow) {
    setRoomUniforms(gl, at, { ...room, lens });
  }
};

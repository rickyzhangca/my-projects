import { frameData } from "motion/react";

import { projectTubes, TUBE_COUNT, TUBE_PHOTO } from "./car/car-tubes";
import { getCarRide, getFrameShake, type LayerFrame } from "./layer-uniforms";
import type { Pass } from "./passes";

/** Draws the car's glowing bands (tubes.glsl), in a pass already begun. */
export const drawTubes = (
  gl: WebGL2RenderingContext,
  { at }: Pass,
  frame: LayerFrame,
  middle: number
) => {
  const { moment, room, track } = frame;
  const { boxes, points, screens, ways } = projectTubes({
    getRide: getCarRide(frame),
    lens: moment.lens,
    metre: track.carScale,
    middle,
    moment,
    shake: getFrameShake(frame),
    viewport: room.viewport,
  });
  gl.uniform4fv(at.uTubeBox, boxes);
  gl.uniform4fv(at.uTubePhoto, TUBE_PHOTO);
  gl.uniform3fv(at.uTubePoint, points);
  gl.uniform4fv(at.uTubeScreen, screens);
  gl.uniform4fv(at.uTubeWays, ways);
  // The desk's own car, still under it, still gives off its own.
  gl.uniform2f(
    at.uTubeShare,
    moment.carShare * (1 - moment.deskCar),
    (frameData.timestamp / 1000) % 60
  );
  gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, TUBE_COUNT);
};

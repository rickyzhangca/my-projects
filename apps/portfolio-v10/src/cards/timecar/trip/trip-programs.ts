import {
  FIRE_SHEET,
  STEAM_SHEET,
  STOPPED_MS,
} from "@/lib/time-machine/flux-charge";

import type { TripFrame, TripGeometry } from "./trip-types";
import {
  getTripUniforms,
  setTripGeometry,
  type TripUniforms,
} from "./trip-uniforms";

interface TripProgram {
  locations: TripUniforms;
  program: WebGLProgram;
}

/** What stays the same from frame to frame. */
export const setUpTripProgram = (
  gl: WebGL2RenderingContext,
  program: WebGLProgram,
  geometry: TripGeometry,
  pad: number
): TripProgram => {
  gl.useProgram(program);
  const locations = getTripUniforms(gl, program);
  gl.uniform1i(locations.texture, 0);
  gl.uniform1i(locations.steamSheet, 1);
  gl.uniform1i(locations.fireSheet, 2);
  const { region } = STEAM_SHEET;
  gl.uniform4f(
    locations.steamRegion,
    region.left,
    region.top,
    region.width,
    region.height
  );
  gl.uniform3f(
    locations.fireTile,
    FIRE_SHEET.tile.width,
    FIRE_SHEET.tile.height,
    FIRE_SHEET.tile.base
  );
  setTripGeometry(gl, locations, geometry, pad);
  return { locations, program };
};

/** How much of each sheet shows: 0 until it is loaded. */
export const setTripSheets = (
  gl: WebGL2RenderingContext,
  locations: TripUniforms,
  steam: number,
  fire: number
) => {
  gl.uniform4f(
    locations.steamGrid,
    STEAM_SHEET.cols,
    STEAM_SHEET.rows,
    STEAM_SHEET.frames,
    steam
  );
  gl.uniform4f(
    locations.fireGrid,
    FIRE_SHEET.cols,
    FIRE_SHEET.rows,
    FIRE_SHEET.frames,
    fire
  );
};

/** The car is home and still: only its ice, its vapour and its steam are left. */
export const isThawing = ({ arrival, car, rift, trails }: TripFrame) =>
  arrival >= STOPPED_MS &&
  trails.length === 0 &&
  car.glare === 0 &&
  car.blur.share === 0 &&
  rift.open === 0 &&
  rift.heat === 0 &&
  rift.since < 0;

import { getTimelineGeometry } from "@/lib/time-machine/time-machine";
import { buildProgram } from "@/lib/webgl-program";

import { FLOOR, loadBakedSheet } from "../baked-sheet";
import { fitCanvas, getWindowSize } from "../fit-canvas";
import { loadPageImage } from "../page-image";
import { type Rgb, readColor } from "../read-color";
import { takeTurn } from "../take-turn";
import { TIMELINE, WINDOW_COUNT } from "../time-machine-constants";
import { getScreenshotNow } from "../version-screenshot";
import sceneSource from "./room-scene.glsl?raw";
import { createPages, FLOOR_PAGE } from "./room-space-pages";
import mainSource from "./room-space-shader.glsl?raw";
import {
  ROOM_UNIFORMS,
  type RoomSpaceFrame,
  setRoomUniforms,
} from "./room-uniforms";

const VERTEX_SOURCE = `#version 300 es
void main() {
  vec2 corner = vec2(gl_VertexID & 1, gl_VertexID >> 1) * 4.0 - 1.0;
  gl_Position = vec4(corner, 0.0, 1.0);
}`;

const FRAGMENT_SOURCE = `#version 300 es
precision highp float;
precision highp sampler2DArray;
${sceneSource}
${mainSource}`;

/** A dark, blurred floor gains nothing from more. */
const MAX_DENSITY = 1.5;
const FLOOR_UNIT = 1;
const getDensity = () => Math.min(MAX_DENSITY, window.devicePixelRatio || 1);
const UNIFORMS = [
  "uAxes",
  "uBare",
  "uDensity",
  "uEye",
  "uFloor",
  "uPages",
  "uViewport",
  ...ROOM_UNIFORMS,
] as const;

interface RoomSpace {
  canvas: HTMLCanvasElement;
  draw: (frame: RoomSpaceFrame) => void;
  setDeskColor: (color: string) => void;
  /** What the present's window shows, for the floor (desk-picture.ts). */
  setDeskPicture: (picture: HTMLCanvasElement) => void;
}

const buildRoomSpace = async (): Promise<RoomSpace> => {
  const canvas = document.createElement("canvas");
  canvas.style.cssText = "position:absolute;inset:0;width:100%;height:100%";
  const gl = canvas.getContext("webgl2", {
    alpha: true,
    antialias: false,
    depth: false,
    premultipliedAlpha: true,
  });
  if (!gl) {
    throw new Error("No WebGL2");
  }
  const program = await buildProgram(
    gl,
    "Room",
    VERTEX_SOURCE,
    FRAGMENT_SOURCE
  );
  gl.useProgram(program);
  gl.bindVertexArray(gl.createVertexArray());
  const locations = Object.fromEntries(
    UNIFORMS.map((name) => [name, gl.getUniformLocation(program, name)])
  ) as Record<(typeof UNIFORMS)[number], WebGLUniformLocation | null>;
  const pages = createPages(gl, WINDOW_COUNT);
  gl.uniform1i(locations.uPages, 0);
  gl.uniform1i(locations.uFloor, FLOOR_UNIT);

  fitCanvas(canvas, getWindowSize(), getDensity());

  let bare: Rgb = [1, 1, 1];
  let last: RoomSpaceFrame | undefined;
  const draw = (frame: RoomSpaceFrame) => {
    last = frame;
    const { lens, viewport } = frame;
    const density = getDensity();
    const { height, width } = fitCanvas(canvas, viewport, density);
    gl.viewport(0, 0, width, height);
    gl.uniform2f(locations.uViewport, viewport.width, viewport.height);
    gl.uniform1f(locations.uDensity, density);
    gl.uniform3f(locations.uEye, ...lens.eye);
    gl.uniformMatrix3fv(locations.uAxes, false, [
      ...lens.right,
      ...lens.down,
      ...lens.forward,
    ]);
    gl.uniform4f(locations.uBare, ...bare, frame.isOverDesk ? 1 : 0);
    setRoomUniforms(gl, locations, frame);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  };

  const loadSurface = async () => {
    try {
      await loadBakedSheet(gl, FLOOR_UNIT, FLOOR);
      if (last) {
        draw(last);
      }
    } catch {
      // It stays plain.
    }
  };
  void loadSurface();
  const { window: size } = getTimelineGeometry(
    { height: window.innerHeight, width: window.innerWidth },
    WINDOW_COUNT
  );
  const lightFrom = async (
    version: (typeof TIMELINE)[number],
    page: number
  ) => {
    try {
      const url = getScreenshotNow(version);
      const image = await loadPageImage(url, size, FLOOR_PAGE);
      await takeTurn(() => {
        pages.setImage(page, image);
        if (last) {
          draw(last);
        }
      });
    } catch {
      // Its window lights no floor.
    }
  };
  for (const [position, version] of TIMELINE.entries()) {
    void lightFrom(version, position + 1);
  }
  return {
    canvas,
    draw,
    setDeskColor: (color) => {
      bare = readColor(color);
      pages.setColor(0, color);
    },
    setDeskPicture: (picture) => pages.setPicture(0, picture),
  };
};

let current: RoomSpace | null = null;
let building: Promise<void> | undefined;

/** The room, once built; it is kept, so opening again costs nothing. */
export const getRoomSpace = () => current;

/**
 * Builds the room ahead of its opening. Without WebGL2 the windows stand in
 * the plain vignette.
 */
export const loadRoomSpace = async () => {
  building ??= (async () => {
    try {
      current = await buildRoomSpace();
    } catch (error) {
      current = null;
      if (import.meta.env.DEV) {
        console.warn("The time machine's room has no floor:", error);
      }
    }
  })();
  await building;
  return current;
};

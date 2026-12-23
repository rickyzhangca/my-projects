import type { Pass } from "./passes";

/** Both tracks' sheets of fire, and of its reflection (flames-vertex.glsl). */
const SHEETS = 6;
const MIRRORED = 2;
/** The floor is rough: it draws out what stands on it, towards the viewer. */
const DRAWN_OUT = 1.9;

/** The fire, or what the floor shows of it, in a pass already begun. */
export const drawFlames = (
  gl: WebGL2RenderingContext,
  { at }: Pass,
  isMirrored: boolean
) => {
  gl.enable(gl.DEPTH_TEST);
  gl.depthMask(false);
  gl.uniform1f(at.uMirror, isMirrored ? -DRAWN_OUT : 1);
  gl.drawArraysInstanced(
    gl.TRIANGLE_STRIP,
    0,
    4,
    isMirrored ? MIRRORED : SHEETS
  );
  gl.depthMask(true);
};

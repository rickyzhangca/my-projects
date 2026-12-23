import type { Size } from "@/lib/time-machine";

import type { GlowLayer } from "./glow-layer";
import type { Pass, Passes } from "./passes";

/**
 * Has the GPU make each pass ready to draw. It does that at a pass's first
 * draw, which would hold up the frame of the click. One px, wiped at once.
 */
export const warmPasses = (
  gl: WebGL2RenderingContext,
  passes: Passes,
  arrays: Record<"car" | "empty" | "items" | "spark", WebGLVertexArrayObject>,
  glow: GlowLayer,
  { height, width }: Size
) => {
  const warm = (
    { program }: Pass,
    array: WebGLVertexArrayObject,
    mode: number = gl.TRIANGLES
  ) => {
    gl.useProgram(program);
    gl.bindVertexArray(array);
    gl.drawArraysInstanced(mode, 0, 3, 1);
  };
  gl.enable(gl.BLEND);
  gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  glow.prepare("air", width, height, () =>
    warm(passes.flames, arrays.empty, gl.TRIANGLE_STRIP)
  );
  gl.viewport(0, 0, 1, 1);
  glow.show("air", width, height, 0);
  for (const pass of [passes.ground, passes.slice, passes.tracks]) {
    warm(pass, arrays.empty);
  }
  warm(passes.items, arrays.items);
  gl.enable(gl.DEPTH_TEST);
  warm(passes.car, arrays.car);
  for (const pass of [passes.tubes, passes.flames]) {
    warm(pass, arrays.empty, gl.TRIANGLE_STRIP);
  }
  warm(passes.spark, arrays.spark, gl.TRIANGLE_STRIP);
  gl.colorMask(false, false, false, false);
  warm(passes.carDepth, arrays.car);
  warm(passes.items, arrays.items);
  gl.colorMask(true, true, true, true);
  gl.bindVertexArray(null);
  gl.disable(gl.DEPTH_TEST);
  gl.clearColor(0, 0, 0, 0);
  gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
};

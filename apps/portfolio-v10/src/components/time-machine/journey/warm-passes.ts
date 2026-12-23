import type { Size } from "@/lib/time-machine/time-machine";

import type { GlowLayer } from "./glow-layer";
import type { Pass, Passes } from "./passes";

const nextFrame = () =>
  new Promise<void>((resolve) => {
    requestAnimationFrame(() => resolve());
  });

/**
 * Has the GPU make each pass ready to draw. It does that at a pass's first
 * draw, up to 70ms each on a first visit, and nothing else on the page is
 * drawn meanwhile: all at once they held it still for 400ms. So one a frame,
 * with a frame between to breathe. One px, wiped at once.
 */
export const warmPasses = async (
  gl: WebGL2RenderingContext,
  passes: Passes,
  arrays: Record<
    "car" | "empty" | "items" | "shade" | "spark",
    WebGLVertexArrayObject
  >,
  glow: GlowLayer,
  { height, width }: Size
) => {
  const draw = (
    { program }: Pass,
    array: WebGLVertexArrayObject,
    mode: number = gl.TRIANGLES
  ) => {
    gl.useProgram(program);
    gl.bindVertexArray(array);
    gl.drawArraysInstanced(mode, 0, 3, 1);
  };
  const flat = (pass: Pass, array: WebGLVertexArrayObject) => () =>
    draw(pass, array);
  const deep = (pass: Pass, array: WebGLVertexArrayObject, mode?: number) => {
    const step = () => {
      gl.enable(gl.DEPTH_TEST);
      draw(pass, array, mode);
    };
    return step;
  };
  const depthOnly = (pass: Pass, array: WebGLVertexArrayObject) => () => {
    gl.enable(gl.DEPTH_TEST);
    gl.colorMask(false, false, false, false);
    draw(pass, array);
    gl.colorMask(true, true, true, true);
  };
  const strip = gl.TRIANGLE_STRIP;
  const steps = [
    () =>
      glow.prepare("air", width, height, () =>
        draw(passes.flames, arrays.empty, strip)
      ),
    () => glow.show("air", width, height, 0),
    flat(passes.ground, arrays.empty),
    flat(passes.slice, arrays.empty),
    flat(passes.tracks, arrays.empty),
    flat(passes.items, arrays.items),
    deep(passes.shade, arrays.shade, strip),
    deep(passes.car, arrays.car),
    deep(passes.tubes, arrays.empty, strip),
    deep(passes.flames, arrays.empty, strip),
    deep(passes.spark, arrays.spark, strip),
    depthOnly(passes.carDepth, arrays.car),
    depthOnly(passes.items, arrays.items),
  ];
  for (const step of steps) {
    // The layer's other loads use the same context in between.
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.viewport(0, 0, 1, 1);
    step();
    gl.bindVertexArray(null);
    gl.disable(gl.DEPTH_TEST);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    // The canvas is not on the page yet, so nothing else sends this off: it
    // all waited for the click, and held that up instead.
    gl.flush();
    // oxlint-disable-next-line no-await-in-loop -- one after another is the point
    await nextFrame();
    // oxlint-disable-next-line no-await-in-loop -- as above
    await nextFrame();
  }
};

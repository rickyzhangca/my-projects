import type { Pass, Passes } from "../passes";
import type { createPictureLayer } from "../picture-layer";
import type { CarMesh } from "./car-mesh";

interface CarParts {
  array: WebGLVertexArrayObject | null;
  begin: (pass: Pass) => void;
  /** Puts back the depth of what hides it on the desk. */
  drawItemsDepth: (() => void) | null;
  /** The floor shows it upside down; the desk is too dull to. */
  hasReflection: boolean;
  mesh: CarMesh;
  passes: Passes;
  picture: ReturnType<typeof createPictureLayer>;
}

/** The car, and before it its reflection in the floor (car.glsl). */
export const drawCar = (
  gl: WebGL2RenderingContext,
  {
    array,
    begin,
    drawItemsDepth,
    hasReflection,
    mesh,
    passes,
    picture,
  }: CarParts
) => {
  const { glassFrom, index } = mesh;
  gl.enable(gl.DEPTH_TEST);
  for (const side of hasReflection ? [-1, 1] : [1]) {
    begin(passes.carDepth);
    picture.setPose(passes.carDepth, side);
    gl.bindVertexArray(array);
    gl.colorMask(false, false, false, false);
    // A little behind itself, so that no rounding hides it from its own look.
    gl.enable(gl.POLYGON_OFFSET_FILL);
    gl.polygonOffset(1, 2);
    gl.drawElements(gl.TRIANGLES, glassFrom, gl.UNSIGNED_INT, 0);
    gl.disable(gl.POLYGON_OFFSET_FILL);
    gl.colorMask(true, true, true, true);
    begin(passes.car);
    picture.setPose(passes.car, side);
    gl.depthMask(false);
    // Its windows come last.
    gl.drawElements(gl.TRIANGLES, index.length, gl.UNSIGNED_INT, 0);
    gl.depthMask(true);
    if (side < 0) {
      gl.clear(gl.DEPTH_BUFFER_BIT);
      drawItemsDepth?.();
    }
  }
};

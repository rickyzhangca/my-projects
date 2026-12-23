import paintUrl from "@/assets/timecar/delorean-color.webp";
import facingUrl from "@/assets/timecar/delorean-facing.webp";

import { UNITS } from "../units";

/** Smaller than this, its parts would run into each other. */
const COARSEST = 2;

const loadTexture = async (
  gl: WebGL2RenderingContext,
  unit: number,
  url: string
) => {
  const response = await fetch(url);
  const sheet = await createImageBitmap(await response.blob(), {
    colorSpaceConversion: "none",
  });
  gl.activeTexture(gl.TEXTURE0 + unit);
  gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, sheet);
  sheet.close();
  gl.generateMipmap(gl.TEXTURE_2D);
  gl.texParameteri(
    gl.TEXTURE_2D,
    gl.TEXTURE_MIN_FILTER,
    gl.LINEAR_MIPMAP_LINEAR
  );
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAX_LEVEL, COARSEST);
  gl.activeTexture(gl.TEXTURE0);
};

/** What tools/bake-timecar-mesh.py baked off the whole model for the car. */
export const loadCarAtlas = (gl: WebGL2RenderingContext) =>
  Promise.all([
    loadTexture(gl, UNITS.paint, paintUrl),
    loadTexture(gl, UNITS.facing, facingUrl),
  ]);

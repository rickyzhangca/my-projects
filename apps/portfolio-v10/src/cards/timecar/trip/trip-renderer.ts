import fireSheetUrl from "@/assets/timecar/fire.webp";

import { writeTripFrame } from "./trip-frame";
import { createTripGl } from "./trip-gl";
import { isThawing, setTripSheets, setUpTripProgram } from "./trip-programs";
import { createTripSteam } from "./trip-steam";
import type { TripGeometry, TripRenderer } from "./trip-types";

export type {
  BackingSize,
  TripBounds,
  TripFrame,
  TripGeometry,
  TripRenderer,
  TripTrails,
} from "./trip-types";

/**
 * Resizing a WebGL canvas reallocates its drawing buffer, which waits on the
 * GPU: on the return, with the desk lamp's surfaces relighting, one resize
 * held the main thread for 70 ms. The backing store only grows, by this share
 * past what is asked and in steps of `BACKING_STEP` device px, and frames
 * draw into its bottom-left corner.
 */
const BACKING_HEADROOM = 1.15;
const BACKING_STEP = 128;
/** The largest backing store dimension, device px. */
const MAX_BACKING_PX = 4096;

const toBacking = (needed: number) =>
  Math.min(
    Math.max(needed, MAX_BACKING_PX),
    Math.ceil((needed * BACKING_HEADROOM) / BACKING_STEP) * BACKING_STEP
  );

/**
 * Draws the time machine's trip with WebGL2 on `canvas`, which covers each
 * frame's `bounds`: room around the car's box and the trails wherever
 * they lie. Throws when WebGL2 is unavailable
 * or the shader does not compile; the effect then goes without it.
 */
export const createTripRenderer = async (
  canvas: HTMLCanvasElement,
  image: HTMLImageElement,
  geometry: TripGeometry
): Promise<TripRenderer> => {
  const gl = canvas.getContext("webgl2", {
    alpha: true,
    antialias: false,
    premultipliedAlpha: true,
  });
  if (!gl) {
    throw new Error("No WebGL2");
  }
  const { buffer, pad, program, texture, thaw, vao } = await createTripGl(
    gl,
    image,
    geometry.width
  );

  const whole = setUpTripProgram(gl, program, geometry, pad);
  const thawing = setUpTripProgram(gl, thaw, geometry, pad);
  let destroyed = false;
  // The trails' fire: decoded off the main thread, then one grey texture.
  // Until it is in, or without it, the shader's own flames stand in.
  let fireTexture: WebGLTexture | null = null;
  fetch(fireSheetUrl)
    .then((response) => response.blob())
    .then((blob) => createImageBitmap(blob))
    .then((sheet) => {
      if (destroyed) {
        sheet.close();
        return;
      }
      fireTexture = gl.createTexture();
      gl.activeTexture(gl.TEXTURE2);
      gl.bindTexture(gl.TEXTURE_2D, fireTexture);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, gl.RED, gl.UNSIGNED_BYTE, sheet);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.activeTexture(gl.TEXTURE0);
      sheet.close();
    })
    .catch(() => undefined);
  const steam = createTripSteam(gl);

  const reserve = (width: number, height: number) => {
    if (canvas.width >= width && canvas.height >= height) {
      return;
    }
    canvas.width = Math.max(canvas.width, toBacking(width));
    canvas.height = Math.max(canvas.height, toBacking(height));
  };

  return {
    destroy: () => {
      destroyed = true;
      steam.destroy();
      gl.deleteTexture(texture);
      gl.deleteTexture(fireTexture);
      gl.deleteBuffer(buffer);
      gl.deleteVertexArray(vao);
      gl.deleteProgram(program);
      gl.deleteProgram(thaw);
    },
    prepareSteam: steam.prepare,
    reserve,
    render: (frame) => {
      const pixelWidth = Math.round(frame.bounds.width * frame.scale);
      const pixelHeight = Math.round(frame.bounds.height * frame.scale);
      reserve(pixelWidth, pixelHeight);
      // gl_FragCoord counts from the bottom, so the frame's own px line up
      // with the shader's whatever the backing store's extra size.
      gl.viewport(0, 0, pixelWidth, pixelHeight);
      const { locations, program: current } = isThawing(frame)
        ? thawing
        : whole;
      gl.useProgram(current);
      gl.bindVertexArray(vao);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, texture);
      setTripSheets(gl, locations, steam.bind(), fireTexture ? 1 : 0);
      writeTripFrame(gl, locations, frame, geometry, pixelWidth, pixelHeight);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      return { height: canvas.height, width: canvas.width };
    },
  };
};

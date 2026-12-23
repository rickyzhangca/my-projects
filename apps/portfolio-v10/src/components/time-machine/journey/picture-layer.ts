import { getTimecarPicture, PICTURE } from "@/lib/time-machine/timecar-picture";

import type { CarMesh } from "./car/car-mesh";
import type { Pass } from "./passes";
import { PHOTO } from "./track";
import { UNITS } from "./units";

/** The photo camera's view of the car, for what it could see, px. */
const REACH = { height: 566, width: 1200 };

const createTexture = (
  gl: WebGL2RenderingContext,
  unit: number,
  filter: number
) => {
  const texture = gl.createTexture();
  gl.activeTexture(gl.TEXTURE0 + unit);
  gl.bindTexture(gl.TEXTURE_2D, texture);
  for (const [name, value] of [
    [
      gl.TEXTURE_MIN_FILTER,
      filter === gl.LINEAR ? gl.LINEAR_MIPMAP_NEAREST : filter,
    ],
    [gl.TEXTURE_MAG_FILTER, filter],
    [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE],
    [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE],
  ] as const) {
    gl.texParameteri(gl.TEXTURE_2D, name, value);
  }
  return texture;
};

/** Gives a pass the camera that took the car's photo, as photo.glsl has it. */
const setPhotoCamera = (
  gl: WebGL2RenderingContext,
  { at }: Pass,
  { middle }: CarMesh,
  side: number
) => {
  const { height, margin, width } = PICTURE;
  gl.uniform4f(
    at.uPose,
    Math.cos(PHOTO.tilt),
    Math.sin(PHOTO.tilt),
    middle,
    side
  );
  gl.uniform4f(
    at.uBox,
    width / PHOTO.pxPerMetre,
    height / PHOTO.pxPerMetre,
    (width + margin * 2) / PHOTO.pxPerMetre,
    (height + margin * 2) / PHOTO.pxPerMetre
  );
};

/** Draws the car from the photo's camera once, to know what it could see. */
const drawReach = (
  gl: WebGL2RenderingContext,
  pass: Pass,
  car: WebGLVertexArrayObject | null,
  mesh: CarMesh
) => {
  const { height, width } = REACH;
  const texture = createTexture(gl, UNITS.witness, gl.NEAREST);
  gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT24, width, height);
  const target = gl.createFramebuffer();
  gl.bindFramebuffer(gl.FRAMEBUFFER, target);
  gl.framebufferTexture2D(
    gl.FRAMEBUFFER,
    gl.DEPTH_ATTACHMENT,
    gl.TEXTURE_2D,
    texture,
    0
  );
  gl.viewport(0, 0, width, height);
  gl.enable(gl.DEPTH_TEST);
  gl.depthMask(true);
  gl.clear(gl.DEPTH_BUFFER_BIT);
  gl.useProgram(pass.program);
  setPhotoCamera(gl, pass, mesh, 1);
  gl.bindVertexArray(car);
  // It saw the cabin through the windows.
  gl.drawElements(gl.TRIANGLES, mesh.glassFrom, gl.UNSIGNED_INT, 0);
  gl.bindVertexArray(null);
  gl.disable(gl.DEPTH_TEST);
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  gl.deleteFramebuffer(target);
};

/** The desk's picture of the car, for the car to wear (car-picture.glsl). */
export const createPictureLayer = (
  gl: WebGL2RenderingContext,
  reach: Pass,
  car: WebGLVertexArrayObject | null,
  mesh: CarMesh
) => {
  drawReach(gl, reach, car, mesh);
  createTexture(gl, UNITS.picture, gl.LINEAR);
  // Nothing yet: clear.
  gl.texImage2D(
    gl.TEXTURE_2D,
    0,
    gl.RGBA,
    1,
    1,
    0,
    gl.RGBA,
    gl.UNSIGNED_BYTE,
    new Uint8Array(4)
  );
  gl.activeTexture(gl.TEXTURE0);
  let shown: OffscreenCanvas | undefined;
  let version = -1;
  /** Takes in what the desk has painted since; false without a picture. */
  const update = () => {
    const picture = getTimecarPicture();
    if (!picture) {
      return false;
    }
    if (picture.canvas !== shown || picture.version !== version) {
      shown = picture.canvas;
      ({ version } = picture);
      gl.activeTexture(gl.TEXTURE0 + UNITS.picture);
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
      gl.texImage2D(
        gl.TEXTURE_2D,
        0,
        gl.RGBA,
        gl.RGBA,
        gl.UNSIGNED_BYTE,
        picture.canvas
      );
      // Its coarse levels say how the desk lights it.
      gl.generateMipmap(gl.TEXTURE_2D);
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
      gl.activeTexture(gl.TEXTURE0);
    }
    return true;
  };
  return {
    /** For the car and what sits on it (body.glsl); -1 is its reflection. */
    setPose: (pass: Pass, side = 1) => {
      setPhotoCamera(gl, pass, mesh, side);
    },
    update,
  };
};

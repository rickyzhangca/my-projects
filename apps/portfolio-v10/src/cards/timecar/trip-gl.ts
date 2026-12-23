import { buildProgram } from "@/lib/webgl-program";

import fragmentSource from "./trip-shader.glsl?raw";

const VERTEX_SOURCE = `#version 300 es
layout(location = 0) in vec2 position;
void main() {
  gl_Position = vec4(position, 0.0, 1.0);
}`;

/**
 * Transparent room around the photo in its texture, local px: the ice
 * reads coarse mip levels past the car's edge, where a clamped edge texel
 * would smear across the canvas.
 */
const TEXTURE_PAD = 24;

const padImage = (image: HTMLImageElement, width: number) => {
  const density = image.naturalWidth / width;
  const pad = Math.round(TEXTURE_PAD * density);
  const canvas = document.createElement("canvas");
  canvas.width = image.naturalWidth + pad * 2;
  canvas.height = image.naturalHeight + pad * 2;
  canvas.getContext("2d")?.drawImage(image, pad, pad);
  return { canvas, pad: pad / density };
};

export const createTripGl = async (
  gl: WebGL2RenderingContext,
  image: HTMLImageElement,
  width: number
) => {
  const thawSource = fragmentSource.replace("\n", "\n#define THAW\n");
  const [program, thaw] = await Promise.all([
    buildProgram(gl, "Trip", VERTEX_SOURCE, fragmentSource),
    buildProgram(gl, "Thaw", VERTEX_SOURCE, thawSource),
  ]);

  const buffer = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
  gl.bufferData(
    gl.ARRAY_BUFFER,
    new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]),
    gl.STATIC_DRAW
  );
  const vao = gl.createVertexArray();
  gl.bindVertexArray(vao);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);

  // Premultiplied and mipmapped: the ice reads a coarse level for its edges.
  const padded = padImage(image, width);
  const texture = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, texture);
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
  gl.texImage2D(
    gl.TEXTURE_2D,
    0,
    gl.RGBA,
    gl.RGBA,
    gl.UNSIGNED_BYTE,
    padded.canvas
  );
  gl.generateMipmap(gl.TEXTURE_2D);
  gl.texParameteri(
    gl.TEXTURE_2D,
    gl.TEXTURE_MIN_FILTER,
    gl.LINEAR_MIPMAP_LINEAR
  );
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  return { buffer, pad: padded.pad, program, texture, thaw, vao };
};

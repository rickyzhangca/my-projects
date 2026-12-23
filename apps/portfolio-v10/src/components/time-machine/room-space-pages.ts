import type { Size } from "@/lib/time-machine";

/** The floor only ever shows the pages blurred. */
const FLOOR_PAGE: Size = { height: 160, width: 256 };

/** One small mipmapped layer per window; the present's (0) is its desk. */
export const createPages = (
  gl: WebGL2RenderingContext,
  count: number,
  page = FLOOR_PAGE
) => {
  const texture = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D_ARRAY, texture);
  const levels = Math.floor(Math.log2(page.width)) + 1;
  gl.texStorage3D(
    gl.TEXTURE_2D_ARRAY,
    levels,
    gl.RGBA8,
    page.width,
    page.height,
    count
  );
  const set = (name: number, value: number) =>
    gl.texParameteri(gl.TEXTURE_2D_ARRAY, name, value);
  set(gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
  set(gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  set(gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  set(gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);

  const canvas = document.createElement("canvas");
  canvas.width = page.width;
  canvas.height = page.height;
  const context = canvas.getContext("2d", { willReadFrequently: true });
  const upload = (layer: number) => {
    gl.texSubImage3D(
      gl.TEXTURE_2D_ARRAY,
      0,
      0,
      0,
      layer,
      page.width,
      page.height,
      1,
      gl.RGBA,
      gl.UNSIGNED_BYTE,
      canvas
    );
    gl.generateMipmap(gl.TEXTURE_2D_ARRAY);
  };
  const pictured = new Set<number>();
  return {
    /** What its window is until there is a picture of it. */
    setColor: (layer: number, color: string) => {
      if (context && !pictured.has(layer)) {
        context.fillStyle = color;
        context.fillRect(0, 0, page.width, page.height);
        upload(layer);
      }
    },
    /** A picture of exactly what its window shows. */
    setPicture: (layer: number, picture: HTMLCanvasElement) => {
      if (context) {
        context.drawImage(picture, 0, 0, page.width, page.height);
        pictured.add(layer);
        upload(layer);
      }
    },
    /** Cropped as its window crops it: covering, from the top left. */
    setImage: (layer: number, image: HTMLImageElement, window: Size) => {
      if (context && image.naturalWidth > 0) {
        const cover = Math.max(
          window.width / image.naturalWidth,
          window.height / image.naturalHeight
        );
        context.drawImage(
          image,
          0,
          0,
          window.width / cover,
          window.height / cover,
          0,
          0,
          page.width,
          page.height
        );
        upload(layer);
      }
    },
  };
};

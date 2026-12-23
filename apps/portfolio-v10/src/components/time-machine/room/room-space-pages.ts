import type { Size } from "@/lib/time-machine/time-machine";

/** The floor only ever shows the pages blurred. */
const FLOOR_PAGE: Size = { height: 160, width: 256 };

/**
 * Puts a canvas the GPU painted into a layer without its pixels ever leaving
 * the GPU: a layer takes a canvas only by way of the CPU, and reading this
 * one back held the click up for up to 300ms, until the GPU was through with
 * all it had to do. A plain texture takes it as it is, and is copied over.
 */
const copyToLayer = (
  gl: WebGL2RenderingContext,
  picture: HTMLCanvasElement,
  pages: WebGLTexture | null,
  layer: number,
  page: Size
) => {
  const plain = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, plain);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, picture);
  const [from, to] = [gl.createFramebuffer(), gl.createFramebuffer()];
  gl.bindFramebuffer(gl.READ_FRAMEBUFFER, from);
  gl.framebufferTexture2D(
    gl.READ_FRAMEBUFFER,
    gl.COLOR_ATTACHMENT0,
    gl.TEXTURE_2D,
    plain,
    0
  );
  gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, to);
  gl.framebufferTextureLayer(
    gl.DRAW_FRAMEBUFFER,
    gl.COLOR_ATTACHMENT0,
    pages,
    0,
    layer
  );
  const { height, width } = picture;
  const { COLOR_BUFFER_BIT, LINEAR } = gl;
  gl.blitFramebuffer(
    ...([0, 0, width, height] as const),
    ...([0, 0, page.width, page.height] as const),
    COLOR_BUFFER_BIT,
    LINEAR
  );
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  gl.bindTexture(gl.TEXTURE_2D, null);
  gl.deleteFramebuffer(from);
  gl.deleteFramebuffer(to);
  gl.deleteTexture(plain);
};

/** The same picture at the page's size, smoothed on the way down. */
const shrink = (picture: HTMLCanvasElement, page: Size) => {
  if (picture.width <= page.width) {
    return picture;
  }
  const small = document.createElement("canvas");
  small.width = page.width;
  small.height = page.height;
  const context = small.getContext("2d");
  if (!context) {
    return picture;
  }
  context.imageSmoothingQuality = "high";
  context.drawImage(picture, 0, 0, page.width, page.height);
  return small;
};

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
      copyToLayer(gl, shrink(picture, page), texture, layer, page);
      gl.generateMipmap(gl.TEXTURE_2D_ARRAY);
      pictured.add(layer);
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

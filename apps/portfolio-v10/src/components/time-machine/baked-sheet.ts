import floorUrl from "@/assets/time-machine/floor.webp";
import wheelUrl from "@/assets/timecar/wheel.webp";

/** A sheet's grey parts, side by side; each becomes a channel. */
const PARTS = 3;

interface BakedSheet {
  /** What every texel is until the sheet is there. */
  plain: readonly [number, number, number];
  url: string;
}

/** Slope across and down, and roughness: tools/render-floor.py. */
export const FLOOR: BakedSheet = { plain: [128, 128, 110], url: floorUrl };
/** Colour, and facing ahead and up: tools/bake-timecar-wheel.py. */
export const WHEEL: BakedSheet = { plain: [150, 128, 128], url: wheelUrl };

const readSheet = async (url: string) => {
  const response = await fetch(url);
  const sheet = await createImageBitmap(await response.blob());
  const size = sheet.height;
  // Kept off the GPU: reading back from it waits for everything it is doing.
  const context = new OffscreenCanvas(sheet.width, size).getContext("2d", {
    willReadFrequently: true,
  });
  if (!context) {
    throw new Error("No canvas to read a sheet on");
  }
  context.drawImage(sheet, 0, 0);
  sheet.close();
  const { data } = context.getImageData(0, 0, size * PARTS, size);
  const texels = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      const to = (y * size + x) * 4;
      for (let part = 0; part < PARTS; part += 1) {
        texels[to + part] = data[(y * size * PARTS + part * size + x) * 4];
      }
      texels[to + 3] = 255;
    }
  }
  return { size, texels };
};

const readings = new Map<string, ReturnType<typeof readSheet>>();

/** Puts a sheet in a texture unit, once it is loaded. */
export const loadBakedSheet = async (
  gl: WebGL2RenderingContext,
  unit: number,
  { plain, url }: BakedSheet
) => {
  const texture = gl.createTexture();
  const write = (size: number, texels: Uint8Array) => {
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.texImage2D(
      gl.TEXTURE_2D,
      0,
      gl.RGBA8,
      size,
      size,
      0,
      gl.RGBA,
      gl.UNSIGNED_BYTE,
      texels
    );
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.activeTexture(gl.TEXTURE0);
  };
  write(1, new Uint8Array([...plain, 255]));
  const reading = readings.get(url) ?? readSheet(url);
  readings.set(url, reading);
  const { size, texels } = await reading;
  write(size, texels);
  // Seen this flat, plain mipmaps would smear it.
  const sharp = gl.getExtension("EXT_texture_filter_anisotropic");
  if (sharp) {
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.texParameterf(gl.TEXTURE_2D, sharp.TEXTURE_MAX_ANISOTROPY_EXT, 8);
    gl.activeTexture(gl.TEXTURE0);
  }
};

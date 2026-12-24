import { loadLampData } from "../gpu/lamp-data";

/**
 * For a canvas that only unpacks a baked sheet: kept in memory, its pixels are
 * read at once. On the GPU, reading them waits until it has done all it was
 * given, and at load that is a lot: 75ms for all of them in Chrome, now 11.
 */
export const READ_BACK = {
  willReadFrequently: true,
} as const satisfies CanvasRenderingContext2DSettings;

// Use the same image request as the DOM card or its preload. A separate
// fetch can transfer the file twice when the HTTP cache isn't available.
export async function loadLampBitmap(
  src: string,
  options?: ImageBitmapOptions,
  signal?: AbortSignal
) {
  signal?.throwIfAborted();
  const image = new Image();
  image.src = src;
  await image.decode();
  signal?.throwIfAborted();
  return await createImageBitmap(image, options);
}

export const loadPremultipliedBitmap = (src: string) =>
  loadLampBitmap(src, {
    colorSpaceConversion: "none",
    premultiplyAlpha: "premultiply",
  });

export const loadPremultipliedData = (src: string) =>
  loadLampData(src, {
    colorSpaceConversion: "none",
    premultiplyAlpha: "premultiply",
  });

export type Rgb = readonly [number, number, number];

/** Any CSS colour as red, green and blue, 0 to 1. */
export const readColor = (color: string): Rgb => {
  // Kept off the GPU: reading back from it waits for everything it is doing.
  const context = new OffscreenCanvas(1, 1).getContext("2d", {
    willReadFrequently: true,
  });
  if (!context) {
    return [1, 1, 1];
  }
  context.fillStyle = color;
  context.fillRect(0, 0, 1, 1);
  const [red, green, blue] = context.getImageData(0, 0, 1, 1).data;
  return [red / 255, green / 255, blue / 255];
};

const TILE = 128;
/** The most any pixel lightens or darkens what is under it, of 255. */
const STRENGTH = 3;

let grain: string | undefined;

/**
 * A CSS background of grain too fine to see. A blur averages away the dither
 * that keeps the desk's long, dark falloff smooth, and rounds what is left to
 * 8 bits: rings a level apart, all round the lamp. Laid over the blur, this
 * hides them. Two device px share one CSS px on the screens that show it best.
 */
export const getFilmGrain = () => {
  if (grain !== undefined) {
    return grain;
  }
  grain = "";
  const canvas = document.createElement("canvas");
  canvas.width = TILE;
  canvas.height = TILE;
  const context = canvas.getContext("2d");
  if (!context) {
    return grain;
  }
  const image = context.createImageData(TILE, TILE);
  for (let at = 0; at < image.data.length; at += 4) {
    // Light grains show on the night desk, dark ones by day.
    image.data.fill(Math.random() < 0.5 ? 0 : 255, at, at + 3);
    image.data[at + 3] = Math.round(Math.random() * STRENGTH);
  }
  context.putImageData(image, 0, 0);
  grain = `url(${canvas.toDataURL()}) 0 0 / ${TILE / 2}px ${TILE / 2}px`;
  return grain;
};

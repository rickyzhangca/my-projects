/** A clear 1 x 1 tile (stretched over the tile): where there's nothing, so nothing coarser shows through. */
let blank: Promise<ImageBitmap> | undefined;
export const emptyTile = async () =>
  await (blank ??= createImageBitmap(new ImageData(1, 1)));

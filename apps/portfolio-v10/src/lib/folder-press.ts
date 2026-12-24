/** How near a sticker's edge, in CSS px, still counts as pressing it. */
const REACH = 6;
/** Of 255: fainter than this, the desk is what shows. */
const VISIBLE_ALPHA = 32;

let context: CanvasRenderingContext2D | null | undefined;

/** Whether the picture shows anything within reach of a spot on its box. */
const isPaintedAt = (image: HTMLImageElement, x: number, y: number) => {
  const side = REACH * 2;
  context ??= Object.assign(document.createElement("canvas"), {
    height: side,
    width: side,
  }).getContext("2d", { willReadFrequently: true });
  if (!(context && image.naturalWidth > 0)) {
    return true;
  }
  // Drawn as `object-contain` lays it out.
  const { naturalHeight, naturalWidth, offsetHeight, offsetWidth } = image;
  const scale = Math.min(
    offsetWidth / naturalWidth,
    offsetHeight / naturalHeight
  );
  const width = naturalWidth * scale;
  const height = naturalHeight * scale;
  context.clearRect(0, 0, side, side);
  context.drawImage(
    image,
    (offsetWidth - width) / 2 - x + REACH,
    (offsetHeight - height) / 2 - y + REACH,
    width,
    height
  );
  const { data } = context.getImageData(0, 0, side, side);
  return data.some((value, at) => at % 4 === 3 && value > VISIBLE_ALPHA);
};

/**
 * Whether a press inside an open folder lands on nothing that answers it: a
 * print, its caption, or the desk that shows round a sticker, whose box is a
 * rectangle though the sticker is not.
 */
export const isIdlePress = (event: PointerEvent) => {
  const { target } = event;
  if (!(target instanceof Element)) {
    return false;
  }
  const control = target.closest("a, button, [role='button']");
  const image = control
    ?.closest("[data-swag-index]")
    ?.querySelector<HTMLImageElement>("button img");
  return (
    !control ||
    // Offsets are in the box's own px, however it is turned or scaled.
    (!!image && !isPaintedAt(image, event.offsetX, event.offsetY))
  );
};

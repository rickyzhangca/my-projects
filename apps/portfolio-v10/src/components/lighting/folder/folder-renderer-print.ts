import { READ_BACK } from "../lamp/lamp-bitmap";
import { tintFolderPrint } from "./folder-print-tint";

const drawImageCover = (
  ctx: OffscreenCanvasRenderingContext2D,
  img: ImageBitmap,
  x: number,
  y: number,
  w: number,
  h: number
) => {
  const scale = Math.max(w / img.width, h / img.height);
  const dw = img.width * scale;
  const dh = img.height * scale;
  ctx.drawImage(img, x + (w - dw) / 2, y + (h - dh) / 2, dw, dh);
};

/**
 * Renders one canonical square project print (`[0..1] × [0..1]`) with a crisp
 * 5px `#f4f4f1` border around rich dark-contrasted `#070f13` artwork so the
 * frosted sleeve reveals dramatic `frostfolder` silhouette contrast against
 * the translucent back cover.
 */
export const drawProjectCardLayer = (
  ctx: OffscreenCanvasRenderingContext2D,
  img: ImageBitmap | null,
  sizePx: number
) => {
  const border = Math.max(4, Math.round((5 / 350) * sizePx));
  ctx.fillStyle = "#f4f4f1";
  ctx.fillRect(0, 0, sizePx, sizePx);

  const innerW = sizePx - border * 2;
  const innerH = sizePx - border * 2;
  ctx.fillStyle = "#070f13";
  ctx.fillRect(border, border, innerW, innerH);

  if (img) {
    const scratch = new OffscreenCanvas(innerW, innerH);
    const sctx = scratch.getContext("2d", READ_BACK);
    if (sctx) {
      drawImageCover(sctx, img, 0, 0, innerW, innerH);
      const imageData = sctx.getImageData(0, 0, innerW, innerH);
      tintFolderPrint(imageData.data);
      sctx.putImageData(imageData, 0, 0);
      ctx.drawImage(scratch, border, border, innerW, innerH);
    }
  } else {
    // Fallback architectural plate if an image is unavailable.
    const grad = ctx.createLinearGradient(border, border, sizePx, sizePx);
    grad.addColorStop(0, "#101c22");
    grad.addColorStop(1, "#060c10");
    ctx.fillStyle = grad;
    ctx.fillRect(border, border, innerW, innerH);
  }
};

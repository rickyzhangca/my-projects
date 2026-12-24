import sideProjectsInkUrl from "@/assets/paper-plane/side-projects-ink.webp";
import {
  DART_SHEET_LENGTH,
  DART_SHEET_WIDTH,
} from "@/lib/origami/origami-plane";
import {
  ARROWHEAD_INK_ANCHOR,
  PAPER_SIDES,
} from "@/lib/origami/origami-plane-ink";

import { runDeskJob } from "../worker/desk-worker";
import { getArrowheadUpperWingAffine } from "./plane-renderer-affine";
import { loadPlaneBitmap } from "./plane-renderer-bakes";

export { ARROWHEAD_INK_ANCHOR } from "@/lib/origami/origami-plane-ink";

/** 4x supersampled unfolded sheet texture (`1224 × 1584`) for razor-sharp grid & handwriting. */
const SHEET_TEX_SCALE = 4;

/**
 * Rasterizes ONE single physical 8.5 x 11 graph-paper sheet shared by all
 * variants. Ricky's `Side projects` handwriting is stamped once at its fixed
 * sheet coordinates (calibrated to Arrowhead's upper wing on Layer 0, with a
 * faint 14% reverse-side paper bleed-through on Layer 1) so the ink NEVER
 * teleports when unfolding or refolding into other variants!
 */
export const rasterizeSharedSheet = async (): Promise<
  [ImageBitmap, ImageBitmap]
> => {
  const drawSide = async ({ fill, print }: { fill: string; print: number }) => {
    const paper = await runDeskJob("paper", {
      fill,
      height: DART_SHEET_LENGTH,
      print,
      scale: SHEET_TEX_SCALE,
      width: DART_SHEET_WIDTH,
    });
    const canvas = new OffscreenCanvas(paper.width, paper.height);
    const context = canvas.getContext("2d");
    if (!context) {
      throw new Error("No 2D context for the paper plane's sheet");
    }
    context.drawImage(paper, 0, 0);
    paper.close();
    context.scale(SHEET_TEX_SCALE, SHEET_TEX_SCALE);
    context.imageSmoothingQuality = "high";
    return { canvas, context };
  };
  const [front, back, ink] = await Promise.all([
    drawSide(PAPER_SIDES.front),
    drawSide(PAPER_SIDES.back),
    loadPlaneBitmap(sideProjectsInkUrl),
  ]);
  if (ink) {
    try {
      const [a, b, c, d, e, f] = getArrowheadUpperWingAffine();
      const stampInk = (
        ctx: OffscreenCanvasRenderingContext2D,
        alpha: number
      ) => {
        ctx.save();
        ctx.transform(a, b, c, d, e, f);
        ctx.translate(ARROWHEAD_INK_ANCHOR.cx, ARROWHEAD_INK_ANCHOR.cy);
        ctx.rotate((ARROWHEAD_INK_ANCHOR.angleDeg * Math.PI) / 180);
        ctx.globalAlpha = alpha;
        ctx.drawImage(
          ink,
          -ARROWHEAD_INK_ANCHOR.width * 0.5,
          -ARROWHEAD_INK_ANCHOR.height * 0.5,
          ARROWHEAD_INK_ANCHOR.width,
          ARROWHEAD_INK_ANCHOR.height
        );
        ctx.restore();
      };
      // Layer 0 (front face): full ballpoint ink; Layer 1 (back face): subtle
      // reverse-side bleed-through when a flap folds upside down over the ink!
      stampInk(front.context, PAPER_SIDES.front.ink);
      stampInk(back.context, PAPER_SIDES.back.ink);
    } finally {
      ink.close();
    }
  }

  const [frontBitmap, backBitmap] = await Promise.all([
    createImageBitmap(front.canvas, {
      colorSpaceConversion: "none",
      premultiplyAlpha: "premultiply",
    }),
    createImageBitmap(back.canvas, {
      colorSpaceConversion: "none",
      premultiplyAlpha: "premultiply",
    }),
  ]);
  return [frontBitmap, backBitmap];
};

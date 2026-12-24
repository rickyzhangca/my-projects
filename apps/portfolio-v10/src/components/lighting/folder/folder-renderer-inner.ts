import { runDeskJob, warmDeskWorker } from "../worker/desk-worker";
import { drawArticleCardLayer } from "./folder-renderer-card-layers";
import {
  ARTICLE_CARD_LAYER_H,
  ARTICLE_CARD_LAYER_W,
  MAX_LIVE_CARDS,
  PROJECT_CARD_LAYER_PX,
} from "./folder-renderer-constants";
import { loadOptionalBitmap } from "./folder-renderer-textures";
import type { FolderCardPreview } from "./folder-renderer-types";

const drawOnPage = (
  width: number,
  height: number,
  card?: Extract<FolderCardPreview, { kind: "article" }>
) => {
  const canvas = new OffscreenCanvas(width, height);
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    throw new Error("No 2D context for folder inner card layer");
  }
  if (card) {
    drawArticleCardLayer(ctx, card, width, height);
  }
  return createImageBitmap(canvas, {
    colorSpaceConversion: "none",
    premultiplyAlpha: "premultiply",
  });
};

const drawPrint = async (imageSrc: string | undefined) => {
  void warmDeskWorker();
  const image = await loadOptionalBitmap(imageSrc);
  return await runDeskJob(
    "print",
    { image, size: PROJECT_CARD_LAYER_PX },
    image ? [image] : []
  );
};

/**
 * Rasterizes up to 3 cards into a 3-layer canonical `innerCards` bitmap array
 * (`420 × 420` per layer for projects, `360 × 540` per layer for articles).
 * Prints are toned pixel by pixel in the desk's worker; articles are text,
 * whose font only the page has.
 */
export const rasterizeInnerCardLayers = async (
  previews: readonly FolderCardPreview[]
): Promise<ImageBitmap[] | null> => {
  const sliced = previews.slice(0, MAX_LIVE_CARDS);
  if (sliced.length === 0) {
    return null;
  }
  const isArticle = sliced[0]?.kind === "article";
  const width = isArticle ? ARTICLE_CARD_LAYER_W : PROJECT_CARD_LAYER_PX;
  const height = isArticle ? ARTICLE_CARD_LAYER_H : PROJECT_CARD_LAYER_PX;
  return await Promise.all(
    Array.from({ length: MAX_LIVE_CARDS }, (_, index) => {
      const card = sliced[index];
      return card?.kind === "project"
        ? drawPrint(card.imageSrc)
        : drawOnPage(width, height, card);
    })
  );
};

import { drawRoundedRect, wrapLines } from "./folder-renderer-draw";
import type { FolderCardPreview } from "./folder-renderer-types";

/**
 * Renders one canonical article card (`240 × 360` scaled 1.5× -> `360 × 540`)
 * with crisp `#f5f7fa` cotton paper and rich dark `#11181c` editorial header,
 * graphic figure block, and prose columns.
 */
export const drawArticleCardLayer = (
  ctx: OffscreenCanvasRenderingContext2D,
  card: Extract<FolderCardPreview, { kind: "article" }>,
  width: number,
  height: number
) => {
  const scale = width / 240;
  ctx.save();
  ctx.scale(scale, scale);
  const w = 240;
  const h = height / scale;

  ctx.fillStyle = "#f5f7fa";
  ctx.fillRect(0, 0, w, h);

  const inset = 18;
  const contentW = w - inset * 2;
  let y = inset + 14;

  const metaParts = [
    card.date,
    card.readingMinutes ? `${card.readingMinutes} min read` : undefined,
  ].filter(Boolean);
  if (metaParts.length > 0) {
    ctx.fillStyle = "#48545c";
    ctx.font = "600 9px Allo, -apple-system, BlinkMacSystemFont, sans-serif";
    ctx.fillText(metaParts.join(" · ").toUpperCase(), inset, y);
    y += 20;
  } else {
    y += 8;
  }

  ctx.fillStyle = "#11181c";
  ctx.font = "700 18px Allo, -apple-system, BlinkMacSystemFont, sans-serif";
  for (const line of wrapLines(ctx, card.title, contentW, 3)) {
    ctx.fillText(line, inset, y);
    y += 22;
  }

  y += 4;
  ctx.fillStyle = "rgba(17, 24, 28, 0.28)";
  ctx.fillRect(inset, y, contentW * 0.72, 1.2);
  y += 14;

  if (card.subtitle) {
    ctx.fillStyle = "#263238";
    ctx.font = "400 10.5px Allo, -apple-system, BlinkMacSystemFont, sans-serif";
    for (const line of wrapLines(ctx, card.subtitle, contentW, 3)) {
      ctx.fillText(line, inset, y);
      y += 15;
    }
    y += 8;
  }

  // Subtle warm-editorial callout box & balanced prose paragraphs (no black brick).
  const proseWidths = [
    0.95, 0.98, 0.89, 0.76, 0.94, 0.97, 0.86, 0.92, 0.81, 0.64,
  ];
  ctx.fillStyle = "rgba(28, 24, 20, 0.28)";
  for (const [lineIndex, ratio] of proseWidths.entries()) {
    if (y > h - inset - 6) {
      break;
    }
    drawRoundedRect(ctx, inset, y, contentW * ratio, 3.6, 1.2);
    ctx.fill();
    y += lineIndex === 3 ? 17 : 10.5;
  }
  ctx.restore();
};

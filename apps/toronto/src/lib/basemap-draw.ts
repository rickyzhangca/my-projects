import type { Layers } from "./basemap-layers";
import { LINES, STYLE } from "./basemap-style";
import type { LodFile } from "./basemap-types";
import type { Box } from "./worker-tiles";

// The map shows a level at about one tile px per screen px (from ~0.7 to ~1.4): line widths assume about this.
const TILE_PX_ON_SCREEN = 0.7;

/** How much of a gradient's clear-to-opaque run a point is along (0 clear, 1 opaque). */
const along = (
  [x0, y0, x1, y1]: LodFile["fade"][number],
  x: number,
  y: number
) => {
  const dx = x1 - x0;
  const dy = y1 - y0;
  return ((x - x0) * dx + (y - y0) * dy) / (dx * dx + dy * dy);
};

/** Draws a tile; false if there's nothing in it (then it's left clear). */
export const draw = (
  ctx: OffscreenCanvasRenderingContext2D,
  lod: Layers,
  box: Box,
  scale: number,
  dpr: number,
  mpp: number
): boolean => {
  // Past the fade at an edge, nothing shows; well inside every edge, the fade doesn't apply.
  const corners = [
    [box[0], box[1]],
    [box[2], box[1]],
    [box[0], box[3]],
    [box[2], box[3]],
  ];
  const fades = [];
  for (const f of lod.fade) {
    const t = corners.map(([x, y]) => along(f, x, y));
    if (Math.max(...t) <= 0) {
      return false;
    }
    if (Math.min(...t) < 1) {
      fades.push(f);
    }
  }
  ctx.setTransform(
    1 / scale,
    0,
    0,
    1 / scale,
    -box[0] / scale,
    -box[1] / scale
  );
  ctx.lineJoin = "round";
  ctx.lineCap = "round";
  const minScale = dpr / TILE_PX_ON_SCREEN;
  let drew = false;

  // Lines first, then the water under them; then everything fades out towards the edge of the data.
  for (const kind of LINES) {
    const style = STYLE[kind];
    // In map px.
    const width = Math.max(
      (style.min ?? 0) * minScale * scale,
      (style.metres ?? 0) / mpp
    );
    const reach = width / 2 + scale;
    const path = lod.kinds
      .get(kind)
      ?.query([box[0] - reach, box[1] - reach, box[2] + reach, box[3] + reach]);
    if (!path) {
      continue;
    }
    ctx.strokeStyle = style.color;
    ctx.lineWidth = width;
    ctx.stroke(path);
    drew = true;
  }
  const water = lod.kinds
    .get("water")
    ?.query([box[0] - scale, box[1] - scale, box[2] + scale, box[3] + scale]);
  if (water) {
    ctx.globalCompositeOperation = "destination-over";
    ctx.fillStyle = STYLE.water.color;
    ctx.fill(water, "nonzero");
    drew = true;
  }
  if (drew && fades.length) {
    ctx.globalCompositeOperation = "destination-in";
    for (const f of fades) {
      const g = ctx.createLinearGradient(...f);
      g.addColorStop(0, "transparent");
      g.addColorStop(0.5, "rgb(0 0 0 / 0.6)");
      g.addColorStop(1, "#000");
      ctx.fillStyle = g;
      ctx.fillRect(box[0], box[1], box[2] - box[0], box[3] - box[1]);
    }
  }
  ctx.globalCompositeOperation = "source-over";
  return drew;
};

import { addCanvasLayer } from "./canvas-layer";
import { METHOD_STYLES, SEAM_STYLE } from "./dev-methods";
import type { MethodGroup } from "./dev-methods";
import type { ParsedRegistry } from "./dev-registry";
import type { ScreenView, Viewer } from "./map-coords";
import { tileId } from "./tile-id";
import type { TileIndex } from "./tile-index";

const STEP = 992;
const SIZE = 1248;
const OVERLAP = 256;

const FILL_BY_GROUP = new Map<MethodGroup, string>(
  METHOD_STYLES.map((s) => [s.id, s.fill])
);
const STROKE_BY_GROUP = new Map<MethodGroup, string>(
  METHOD_STYLES.map((s) => [s.id, s.stroke])
);

/** Dev-only canvas overlay painting each grid tile by its generation method + repaired seam strips. */
export const addProvenanceOverlay = (
  viewer: Viewer,
  index: TileIndex,
  registry: ParsedRegistry
): (() => void) => {
  const { world } = index.meta;
  const half = world / 2;

  const seams = Object.values(registry.raw.seams ?? {});

  const draw = (
    ctx: CanvasRenderingContext2D,
    { x0, y0, k, w, h, dpr }: ScreenView
  ) => {
    const x1 = x0 + w / k;
    const y1 = y0 + h / k;

    const cMin = Math.floor((x0 - half) / STEP) - 1;
    const cMax = Math.ceil((x1 - half) / STEP) + 1;
    const rMin = Math.floor((y0 - half) / STEP) - 1;
    const rMax = Math.ceil((y1 - half) / STEP) + 1;

    ctx.setTransform(k * dpr, 0, 0, k * dpr, -x0 * k * dpr, -y0 * k * dpr);

    // Batch fills by color group to minimize state changes.
    const buckets = new Map<MethodGroup, [number, number][]>();
    for (let r = rMin; r <= rMax; r += 1) {
      for (let c = cMin; c <= cMax; c += 1) {
        const hit = registry.grid.get(tileId(c, r));
        if (!hit) {
          continue;
        }
        let list = buckets.get(hit.group);
        if (!list) {
          list = [];
          buckets.set(hit.group, list);
        }
        list.push([c * STEP + half, r * STEP + half]);
      }
    }

    const cellPx = STEP * k;
    const drawBorders = cellPx >= 14;
    ctx.lineWidth = Math.max(0.75, 1 / k);
    for (const [group, coords] of buckets) {
      ctx.fillStyle = FILL_BY_GROUP.get(group) ?? "rgba(148,163,184,0.34)";
      ctx.beginPath();
      for (const [wx, wy] of coords) {
        ctx.rect(wx, wy, STEP, STEP);
      }
      ctx.fill();
      if (drawBorders) {
        ctx.strokeStyle = STROKE_BY_GROUP.get(group) ?? "rgba(255,255,255,0.4)";
        ctx.stroke();
      }
    }

    // Highlight repaired seam-infill strips.
    if (seams.length > 0 && cellPx >= 4) {
      ctx.fillStyle = SEAM_STYLE.fill;
      ctx.beginPath();
      const bar = Math.max(48, 2.5 / k);
      for (const sm of seams) {
        if (
          sm.c < cMin - 1 ||
          sm.c > cMax + 1 ||
          sm.r < rMin - 1 ||
          sm.r > rMax + 1
        ) {
          continue;
        }
        if (sm.dc === 1) {
          const sx = (sm.c + 1) * STEP + OVERLAP / 2 + half - bar / 2;
          const sy = sm.r * STEP + 64 + half;
          ctx.rect(sx, sy, bar, SIZE - 128);
        } else {
          const sx = sm.c * STEP + 64 + half;
          const sy = (sm.r + 1) * STEP + OVERLAP / 2 + half - bar / 2;
          ctx.rect(sx, sy, SIZE - 128, bar);
        }
      }
      ctx.fill();
    }
  };

  return addCanvasLayer(viewer, world, "dev-provenance", draw);
};

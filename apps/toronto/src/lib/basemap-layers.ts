import { ORDER } from "./basemap-style";
import type { Kind, LodFile } from "./basemap-types";
import { Grid } from "./feature-grid";
import { area, clipRing, grow, reversed, ringBox } from "./polygon";
import type { Box } from "./worker-tiles";

// Water cut at a cell's edge reaches this far past it (map px), so neighbouring cells' pieces overlap.
const MARGIN = 64;

/**
 * A polygon cut into the grid's cells: halves of the square it lies in, recursively (each level clips what the last
 * one kept, so the lake isn't clipped whole once per cell). Rings are wound one way and holes the other, so the
 * pieces of all features fill as one with the non-zero rule: overlapping water doesn't cancel out, holes stay.
 */
const cutPolygon = (
  grid: Grid,
  rings: number[][],
  x0: number,
  y0: number,
  size: number,
  k: number
) => {
  if (size <= grid.size) {
    grid.rings(Math.floor(x0 / grid.size), Math.floor(y0 / grid.size), rings);
    return;
  }
  const h = size / 2;
  for (const [qx, qy] of [
    [x0, y0],
    [x0 + h, y0],
    [x0, y0 + h],
    [x0 + h, y0 + h],
  ]) {
    const m = MARGIN * k;
    const win: Box = [qx - m, qy - m, qx + h + m, qy + h + m];
    const part = rings.map((r) => clipRing(r, win)).filter((r) => r !== null);
    if (part.length) {
      cutPolygon(grid, part, qx, qy, h, k);
    }
  }
};

export interface Layers {
  fade: LodFile["fade"];
  kinds: Map<Kind, Grid>;
  /** Everything drawn lies in here (map px). */
  extent: Box;
}

export const layers = (file: LodFile, cell: number, k: number): Layers => {
  const out = new Map<Kind, Grid>();
  const extent: Box = [Infinity, Infinity, -Infinity, -Infinity];
  let lineId = 0;
  for (const kind of ORDER) {
    const grid = new Grid(cell);
    for (const feature of file.kinds[kind] ?? []) {
      // Delta-encoded map px / q -> absolute map px.
      let rings = feature.map((ring) => {
        const pts = Array.from<number>({ length: ring.length });
        let x = 0;
        let y = 0;
        for (let i = 0; i < ring.length; i += 2) {
          x += ring[i] * file.q;
          y += ring[i + 1] * file.q;
          pts[i] = x;
          pts[i + 1] = y;
        }
        return pts;
      });
      const box: Box = [Infinity, Infinity, -Infinity, -Infinity];
      for (const r of rings) {
        grow(box, ringBox(r));
      }
      grow(extent, box);
      if (kind !== "water") {
        for (const r of rings) {
          grid.line(lineId, r);
          lineId += 1;
        }
        continue;
      }
      // The first ring is the outline, the rest are holes (scripts/basemap.py pack).
      rings = rings.map((r, i) =>
        area(r) > 0 === (i === 0) ? r : reversed(r)
      );
      const side = Math.max(box[2] - box[0], box[3] - box[1]);
      if (side <= cell / 2) {
        // Small: whole, into the cell of its middle.
        grid.rings(
          Math.floor((box[0] + box[2]) / 2 / cell),
          Math.floor((box[1] + box[3]) / 2 / cell),
          rings
        );
        continue;
      }
      const x0 = Math.floor(box[0] / cell) * cell;
      const y0 = Math.floor(box[1] / cell) * cell;
      let size = cell;
      while (x0 + size < box[2] || y0 + size < box[3]) {
        size *= 2;
      }
      cutPolygon(grid, rings, x0, y0, size, k);
    }
    out.set(kind, grid);
  }
  return { fade: file.fade, kinds: out, extent };
};

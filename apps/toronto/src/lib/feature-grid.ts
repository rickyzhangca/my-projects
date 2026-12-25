import { grow, overlaps, ringBox } from "./polygon";
import type { Box } from "./worker-tiles";

/** What one cell holds of one kind. */
interface Cell {
  path: Path2D;
  /** Everything in it lies in here (map px). */
  box: Box;
  /** Where the path's pen is, for continuing a line: the line's number and point index. */
  line: number;
  at: number;
}

/** One kind's features on a grid of cells. */
export class Grid {
  private readonly cells = new Map<number, Cell>();
  readonly size: number;

  constructor(size: number) {
    this.size = size;
  }

  private cell(cx: number, cy: number): Cell {
    const key = (cx + 1) * 4096 + cy + 1;
    let c = this.cells.get(key);
    if (!c) {
      c = {
        path: new Path2D(),
        box: [Infinity, Infinity, -Infinity, -Infinity],
        line: -1,
        at: -1,
      };
      this.cells.set(key, c);
    }
    return c;
  }

  /** Closed rings (absolute map px, flat x, y) into the cell at (cx, cy). */
  rings(cx: number, cy: number, rings: number[][]) {
    const c = this.cell(cx, cy);
    for (const r of rings) {
      c.path.moveTo(r[0], r[1]);
      for (let i = 2; i < r.length; i += 2) {
        c.path.lineTo(r[i], r[i + 1]);
      }
      c.path.closePath();
      grow(c.box, ringBox(r));
    }
  }

  /** A line (absolute map px, flat x, y): each segment goes into every cell its box touches. */
  line(id: number, pts: number[]) {
    const s = this.size;
    for (let i = 0; i + 3 < pts.length; i += 2) {
      const [x0, y0, x1, y1] = [pts[i], pts[i + 1], pts[i + 2], pts[i + 3]];
      const seg: Box = [
        Math.min(x0, x1),
        Math.min(y0, y1),
        Math.max(x0, x1),
        Math.max(y0, y1),
      ];
      for (
        let cy = Math.floor(seg[1] / s);
        cy <= Math.floor(seg[3] / s);
        cy += 1
      ) {
        for (
          let cx = Math.floor(seg[0] / s);
          cx <= Math.floor(seg[2] / s);
          cx += 1
        ) {
          const c = this.cell(cx, cy);
          if (c.line !== id || c.at !== i) {
            c.path.moveTo(x0, y0);
          }
          c.path.lineTo(x1, y1);
          c.line = id;
          c.at = i + 2;
          grow(c.box, seg);
        }
      }
    }
  }

  /** One path of everything that may show in `box` (so a tile is one stroke or fill per kind), or null. */
  query(box: Box): Path2D | null {
    // Content can reach half a cell past its own (small features go whole into the cell of their middle).
    const s = this.size;
    let out: Path2D | null = null;
    for (
      let cy = Math.floor((box[1] - s / 2) / s);
      cy <= Math.floor((box[3] + s / 2) / s);
      cy += 1
    ) {
      for (
        let cx = Math.floor((box[0] - s / 2) / s);
        cx <= Math.floor((box[2] + s / 2) / s);
        cx += 1
      ) {
        const c = this.cells.get((cx + 1) * 4096 + cy + 1);
        if (!c || !overlaps(c.box, box)) {
          continue;
        }
        out ??= new Path2D();
        out.addPath(c.path);
      }
    }
    return out;
  }
}

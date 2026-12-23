import { STOCK_LOOK } from "../desk-item-stock";
import type { DeskItem } from "../desk-items";
import type { Track } from "./track";

/** x, y, height, up the side 0 to 1; normal x, y, look, thickness; colour. */
export const ITEM_FLOATS = 11;
const CORNER_STEPS = 5;
const ROUND_STEPS = 16;
const ROUND_RADIUS = 24;
/** Under its picture by this much, so no gap opens between the two, px. */
const INSET = 0.4;
/** The way a tyre rises before it is over an edge, metres. */
const CLIMB = 0.3;
/** Half the width the car's tyres run on, metres. */
const LANE_HALF = 0.85;

interface Corner {
  nx: number;
  ny: number;
  x: number;
  y: number;
}

/** Points round an outline on the desk with the way out at each. */
export const getOutline = ({
  cosA,
  cx,
  cy,
  halfH,
  halfW,
  radius,
  sinA,
}: DeskItem["outline"]): Corner[] => {
  const steps = radius > ROUND_RADIUS ? ROUND_STEPS : CORNER_STEPS;
  const [w, h] = [halfW - INSET, halfH - INSET];
  const r = Math.min(Math.max(radius, 0.5), w, h);
  const corners: Corner[] = [];
  for (let quarter = 0; quarter < 4; quarter += 1) {
    const signX = quarter === 0 || quarter === 3 ? 1 : -1;
    const signY = quarter < 2 ? 1 : -1;
    for (let step = 0; step <= steps; step += 1) {
      const angle = ((quarter + step / steps) * Math.PI) / 2;
      const [c, s] = [Math.cos(angle), Math.sin(angle)];
      const x = signX * (w - r) + c * r;
      const y = signY * (h - r) + s * r;
      corners.push({
        nx: c * cosA - s * sinA,
        ny: c * sinA + s * cosA,
        x: cx + x * cosA - y * sinA,
        y: cy + x * sinA + y * cosA,
      });
    }
  }
  return corners;
};

/** The items' sides, then their tops, as triangles on the flat desk. */
export const buildItemSolids = (items: readonly DeskItem[]) => {
  const sides: number[] = [];
  const tops: number[] = [];
  for (const item of items) {
    if (item.hasSides) {
      const { base, color, outline, thickness, top } = item;
      const corners = getOutline(outline);
      const put = (to: number[], at: Corner, up: number, look: number) =>
        to.push(
          at.x,
          at.y,
          up > 0 ? top : base,
          up,
          at.nx,
          at.ny,
          look,
          thickness,
          ...color
        );
      for (const [index, a] of corners.entries()) {
        const b = corners[(index + 1) % corners.length];
        // A binder's spine, on its left, is one piece of its cover.
        const isSpine =
          (a.nx + b.nx) * outline.cosA + (a.ny + b.ny) * outline.sinA < -1.4;
        const look = isSpine ? STOCK_LOOK.solid : item.look;
        for (const [at, up] of [
          [a, 0],
          [b, 0],
          [b, 1],
          [a, 0],
          [b, 1],
          [a, 1],
        ] as const) {
          put(sides, at, up, look);
        }
        if (index > 1) {
          put(tops, corners[0], 1, look);
          put(tops, corners[index - 1], 1, look);
          put(tops, a, 1, look);
        }
      }
    }
  }
  return {
    data: new Float32Array([...sides, ...tops]),
    sides: sides.length / ITEM_FLOATS,
    tops: tops.length / ITEM_FLOATS,
  };
};

const smooth = (t: number) => {
  const s = Math.min(1, Math.max(0, t));
  return s * s * (3 - 2 * s);
};

/** How high the car's tyres stand on what lies at `at` along its road, px. */
export const getRide = (
  items: readonly DeskItem[],
  { carScale, desk: { origin } }: Pick<Track, "carScale" | "desk">,
  at: number
) => {
  let ride = 0;
  for (const { hasSides, outline, top } of items) {
    const { cosA, cx, cy, halfH, halfW, sinA } = outline;
    const reachX = Math.abs(cosA) * halfW + Math.abs(sinA) * halfH;
    const reachY = Math.abs(sinA) * halfW + Math.abs(cosA) * halfH;
    const across = Math.abs(cy - origin[1]) - reachY;
    if (hasSides && across < LANE_HALF * carScale) {
      const outside = Math.abs(cx - (origin[0] - at)) - reachX;
      ride = Math.max(ride, top * smooth(1 - outside / (CLIMB * carScale)));
    }
  }
  return ride;
};

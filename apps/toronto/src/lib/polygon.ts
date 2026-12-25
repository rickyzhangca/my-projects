import type { Box } from "./worker-tiles";

export const grow = (a: Box, b: Box) => {
  a[0] = Math.min(a[0], b[0]);
  a[1] = Math.min(a[1], b[1]);
  a[2] = Math.max(a[2], b[2]);
  a[3] = Math.max(a[3], b[3]);
};

export const overlaps = (a: Box, b: Box) =>
  a[0] <= b[2] && a[2] >= b[0] && a[1] <= b[3] && a[3] >= b[1];

export const ringBox = (r: number[]): Box => {
  const b: Box = [Infinity, Infinity, -Infinity, -Infinity];
  for (let i = 0; i < r.length; i += 2) {
    grow(b, [r[i], r[i + 1], r[i], r[i + 1]]);
  }
  return b;
};

/** Twice a ring's signed area (its winding direction). */
export const area = (r: number[]) => {
  let a = 0;
  for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) {
    a += (r[j] - r[i]) * (r[j + 1] + r[i + 1]);
  }
  return a;
};

/** A ring's points (flat x, y) reversed. */
export const reversed = (r: number[]) => {
  const out = Array.from<number>({ length: r.length });
  for (let i = 0; i < r.length; i += 2) {
    out[r.length - 2 - i] = r[i];
    out[r.length - 1 - i] = r[i + 1];
  }
  return out;
};

/** The part of a ring on one side of an axis-aligned line (Sutherland-Hodgman, one edge of the window). */
const clipSide = (
  r: number[],
  axis: 0 | 1,
  at: number,
  above: boolean
): number[] => {
  const out: number[] = [];
  const n = r.length;
  let px = r[n - 2];
  let py = r[n - 1];
  let pin = above ? (axis ? py : px) >= at : (axis ? py : px) <= at;
  for (let i = 0; i < n; i += 2) {
    const x = r[i];
    const y = r[i + 1];
    const v = axis ? y : x;
    const inside = above ? v >= at : v <= at;
    if (inside !== pin) {
      const pv = axis ? py : px;
      const t = (at - pv) / (v - pv);
      out.push(px + (x - px) * t, py + (y - py) * t);
    }
    if (inside) {
      out.push(x, y);
    }
    px = x;
    py = y;
    pin = inside;
  }
  return out;
};

export const clipRing = (r: number[], b: Box): number[] | null => {
  let out = r;
  for (const [axis, at, above] of [
    [0, b[0], true],
    [0, b[2], false],
    [1, b[1], true],
    [1, b[3], false],
  ] as const) {
    out = clipSide(out, axis, at, above);
    if (out.length < 6) {
      return null;
    }
  }
  return out;
};

// The view in the URL (#x=..&y=..&z=..: world px of the centre and the zoom), so a link opens the same spot.
// Same format as the first viewer, so old links keep working. The true-north map (index "frame": "north") marks its
// links m=n; a link from the other map is moved to the same spot on this one.

import type { IndexMeta } from "./tile-index";

export interface ViewState {
  x: number;
  y: number;
  z: number;
}

// The first map's world px -> the true-north map's (least squares over the city, within ~60 m: both are oblique
// views of uneven ground, so no affine map is exact). Zoom is the same: both worlds are ~154 km across.
const TO_NORTH = [
  [3.82430107, 1.64718488, -385_737.07459995],
  [-0.82720399, 3.82590998, 262_377.2573614],
];

const toNorth = (x: number, y: number): [number, number] => {
  const [a, b] = TO_NORTH;
  return [a[0] * x + a[1] * y + a[2], b[0] * x + b[1] * y + b[2]];
};

const fromNorth = (x: number, y: number): [number, number] => {
  const [[a, b, c], [d, e, f]] = TO_NORTH;
  const det = a * e - b * d;
  const [u, v] = [x - c, y - f];
  return [(e * u - b * v) / det, (a * v - d * u) / det];
};

const north = (meta?: IndexMeta) => meta?.frame === "north";

export const readHash = (
  hash = location.hash,
  meta?: IndexMeta
): ViewState | null => {
  const p = new URLSearchParams(hash.replace(/^#/u, ""));
  const v = {
    x: Number(p.get("x")),
    y: Number(p.get("y")),
    z: Number(p.get("z")),
  };
  if (!(
    p.has("x") &&
    p.has("y") &&
    p.has("z") &&
    Object.values(v).every(Number.isFinite) &&
    v.z > 0
  )) {
    return null;
  }
  const linkNorth = p.get("m") === "n";
  if (meta && linkNorth !== north(meta)) {
    const [x, y] = linkNorth ? fromNorth(v.x, v.y) : toNorth(v.x, v.y);
    v.x = x;
    v.y = y;
  }
  return v;
};

export const formatHash = ({ x, y, z }: ViewState, meta?: IndexMeta): string =>
  `#${north(meta) ? "m=n&" : ""}x=${Math.round(x)}&y=${Math.round(y)}&z=${z.toFixed(1)}`;

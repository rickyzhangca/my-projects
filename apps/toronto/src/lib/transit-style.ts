import type { Mode } from "./transit-data";
import type { RGBA } from "./transit-gl";

// How each transit mode is drawn: sizes, colours and the order of the modes.

/** A size in CSS px: `metres` on the ground, but within [min, max]. */
export interface Size {
  metres: number;
  min: number;
  max: number;
}

interface Style {
  /** Lines without a colour of their own, and the outline of stops. */
  colour: string;
  line: Size;
  /** The white edge either side of a line, CSS px. */
  casing: number;
  /** Stop radius. */
  stop: Size;
  /** Stops show from this close in: metres per CSS px (they fade in over the last quarter of the way). */
  stopsFrom: number;
}

export const rgba = (hex: string, alpha = 1): RGBA => {
  const n = Number.parseInt(hex.slice(1), 16);
  return [
    // oxlint-disable-next-line no-bitwise -- the red byte of a hex colour
    ((n >> 16) & 255) / 255,
    // oxlint-disable-next-line no-bitwise -- the green byte of a hex colour
    ((n >> 8) & 255) / 255,
    // oxlint-disable-next-line no-bitwise -- the blue byte of a hex colour
    (n & 255) / 255,
    alpha,
  ];
};

export const STYLES: Record<Mode, Style> = {
  subway: {
    colour: "#1d1d1b",
    line: { metres: 10, min: 3.5, max: 8 },
    casing: 1,
    stop: { metres: 14, min: 3, max: 7 },
    stopsFrom: Infinity,
  },
  streetcar: {
    colour: "#c8392b",
    line: { metres: 7, min: 2.2, max: 6 },
    casing: 0.9,
    stop: { metres: 5, min: 1.8, max: 4.5 },
    stopsFrom: 12,
  },
  regional: {
    colour: "#1f3f77",
    line: { metres: 10, min: 2.6, max: 7 },
    casing: 1,
    stop: { metres: 14, min: 2.6, max: 7 },
    stopsFrom: Infinity,
  },
};
// Bottom to top.
export const ORDER: Mode[] = ["regional", "streetcar", "subway"];
// (Opaque: where two segments' round ends overlap, a see-through casing would show the overlap.)
export const CASING: RGBA = [1, 1, 1, 1];
export const WHITE: RGBA = [1, 1, 1, 1];
// Stations under construction: a grey outline.
export const BUILDING_STOP = rgba("#8a8a8a");
// radius of an interchange, times a station's
export const INTERCHANGE = 1.35;

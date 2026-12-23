/**
 * Handwriting placement in plane-card pixels, mapped onto the shared sheet
 * through Arrowhead's upper wing so the ink stays on the same paper patch.
 */
export const ARROWHEAD_INK_ANCHOR = {
  angleDeg: 16.5,
  cx: 164,
  cy: 77,
  height: 33.6,
  width: 96,
} as const;

/**
 * The pad is printed on one side: the paper's back is a shade duller, and its
 * lines and ink show through this much. With the same grid on both sides a flap
 * lying on the sheet could not be told from it, and seemed to come out of
 * nowhere as it lifted.
 */
export const PAPER_SIDES = {
  back: { fill: "#f8f8f7", ink: 0.14, print: 0.32 },
  front: { fill: "#fcfcfb", ink: 0.92, print: 1 },
} as const;

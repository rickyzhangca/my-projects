/** The id of a grid tile (g+12_-3), as sunzone.tile_id names it. */
export const tileId = (c: number, r: number) =>
  `g${c >= 0 ? "+" : ""}${c}_${r >= 0 ? "+" : ""}${r}`;

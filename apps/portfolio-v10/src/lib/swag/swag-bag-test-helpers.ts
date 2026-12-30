import {
  BAG_POCKET,
  type BagSimulation,
  type BagSticker,
  FILM_CELL,
  FILM_COLS,
} from "./swag-bag";

/** Twenty-nine pictures, as many as the text-free whitelist holds. */
export const ASPECTS = Array.from({ length: 29 }, (_, index) =>
  index % 2 === 0 ? 0.8 : 1.2
);

export const filmAt = (simulation: BagSimulation, x: number, y: number) =>
  simulation.film[
    Math.floor(y / FILM_CELL) * FILM_COLS + Math.floor(x / FILM_CELL)
  ] ?? 0;

export const run = (simulation: BagSimulation, seconds: number) => {
  for (let elapsed = 0; elapsed < seconds; elapsed += 1 / 60) {
    simulation.step(1 / 60);
  }
};

export const settle = (simulation: BagSimulation) => {
  for (let frame = 0; frame < 2000 && simulation.isActive(); frame += 1) {
    simulation.step(1 / 60);
  }
};

export const cornersInside = (sticker: BagSticker) => {
  const cos = Math.cos(sticker.angle);
  const sin = Math.sin(sticker.angle);
  return [
    [-1, -1],
    [1, -1],
    [1, 1],
    [-1, 1],
  ].every(([sx = 0, sy = 0]) => {
    const lx = sx * sticker.halfWidth;
    const ly = sy * sticker.halfHeight;
    const x = sticker.x + lx * cos - ly * sin;
    const y = sticker.y + lx * sin + ly * cos;
    return (
      x >= BAG_POCKET.left - 0.5 &&
      x <= BAG_POCKET.right + 0.5 &&
      y >= BAG_POCKET.top - 0.5 &&
      y <= BAG_POCKET.bottom + 0.5
    );
  });
};

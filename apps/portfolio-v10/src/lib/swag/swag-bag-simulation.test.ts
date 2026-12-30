import { expect, it } from "vite-plus/test";

import { createBagSimulation } from "./swag-bag-simulation";

const ASPECTS = [0.8, 1.2, 1, 0.8, 1.2];

it("starts from a film the same pile settled elsewhere", () => {
  const settled = createBagSimulation(ASPECTS);
  const given = createBagSimulation(ASPECTS, { settled: settled.film });

  expect(given.film).toStrictEqual(settled.film);
  expect(given.fill).toBe(settled.fill);

  for (const simulation of [settled, given]) {
    simulation.step(1 / 60);
  }

  expect(given.film).toStrictEqual(settled.film);
});

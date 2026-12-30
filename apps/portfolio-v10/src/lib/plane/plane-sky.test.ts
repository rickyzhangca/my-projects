import { expect, it } from "vite-plus/test";

import { CIRCUIT_POINTS, getCircuit, getSkyLength } from "./plane-circuit";
import { getCircuitWaypoints } from "./plane-sky";

const WIDE = {
  ipad: { bottom: 752, left: 286, right: 1154, top: 81 },
  viewport: { height: 900, width: 1440 },
};
const TALL = {
  ipad: { bottom: 950, left: 160, right: 1020, top: 280 },
  viewport: { height: 1320, width: 1180 },
};

it.each([
  ["wide", WIDE],
  ["tall", TALL],
])("keeps the round on the screen, half hidden, in a %s window", (_, view) => {
  const { ipad, viewport } = view;
  const reach = getSkyLength(viewport) / 2;
  const points = getCircuitWaypoints(
    getCircuit(ipad, viewport),
    0,
    CIRCUIT_POINTS
  );
  let hidden = 0;
  for (const { x, y } of points) {
    expect(x).toBeGreaterThan(reach);
    expect(x).toBeLessThan(viewport.width - reach);
    expect(y).toBeGreaterThan(reach);
    expect(y).toBeLessThan(viewport.height - reach);

    if (x > ipad.left && x < ipad.right && y > ipad.top && y < ipad.bottom) {
      hidden += 1;
    }
  }

  expect(hidden / CIRCUIT_POINTS).toBeGreaterThan(0.2);
  expect(hidden / CIRCUIT_POINTS).toBeLessThan(0.7);
});

it("goes round evenly, counter-clockwise, and meets itself", () => {
  const circuit = getCircuit(WIDE.ipad, WIDE.viewport);
  const points = getCircuitWaypoints(circuit, 0, CIRCUIT_POINTS + 1);

  expect(points[CIRCUIT_POINTS].x).toBeCloseTo(points[0].x);
  expect(points[CIRCUIT_POINTS].y).toBeCloseTo(points[0].y);

  let area = 0;
  for (let i = 0; i < CIRCUIT_POINTS; i += 1) {
    const [a, b] = [points[i], points[i + 1]];
    area += a.x * b.y - b.x * a.y;
    const step = Math.hypot(b.x - a.x, b.y - a.y);

    expect(step).toBeGreaterThan((circuit.lap / CIRCUIT_POINTS) * 0.9);
  }

  // Counter-clockwise on a screen, whose y grows downwards.
  expect(area).toBeLessThan(0);
});

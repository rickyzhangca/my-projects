import { describe, expect, it } from "vite-plus/test";

import { isOnMossIpadBody, MOSS_FLOOR } from "./moss-floor";
import {
  getMossTurnMatrix,
  isMossScreenFacing,
  unturnMossPoint,
} from "./moss-ipad-plane";
import {
  createMossTurn,
  grabMossTurn,
  isMossTurned,
  isMossTurnSettled,
  pullMossTurn,
  stepMossTurn,
} from "./moss-ipad-turn";
import { fromVector, multiply, toAxes } from "./moss-rotation";
import { MOSS_SCREEN_HEIGHT, MOSS_SCREEN_WIDTH } from "./moss-screen-layout";

const { ipad } = MOSS_FLOOR;
const run = (turn: ReturnType<typeof createMossTurn>, seconds: number) => {
  for (let t = 0; t < seconds; t += 1 / 60) {
    stepMossTurn(turn, false, 1 / 60);
  }
};

describe(stepMossTurn, () => {
  it("swings with a sideways drag, its back only after a long one", () => {
    const turn = createMossTurn();
    grabMossTurn(turn);
    pullMossTurn(turn, 100, 0);
    run(turn, 1);

    expect(isMossTurnSettled(turn)).toBe(true);

    // The front follows the pointer: its right edge goes away from the viewer.
    const [right] = toAxes(turn.rotation);

    expect(right[2]).toBeLessThan(-0.15);
    expect(right[2]).toBeGreaterThan(-0.3);

    pullMossTurn(turn, 400, 0);
    run(turn, 1);

    expect(isMossScreenFacing(turn.rotation)).toBe(true);

    pullMossTurn(turn, 500, 0);
    run(turn, 1);

    expect(isMossScreenFacing(turn.rotation)).toBe(false);

    turn.active = false;

    expect(isMossTurnSettled(turn)).toBe(false);

    run(turn, 3);

    expect(isMossTurned(turn)).toBe(false);
    expect(isMossTurnSettled(turn)).toBe(true);
  });

  it("stays upright however it is thrown about", () => {
    const turn = createMossTurn();
    grabMossTurn(turn);
    let upright = 1;
    const check = () => {
      stepMossTurn(turn, false, 1 / 60);
      const [, down] = toAxes(turn.rotation);
      upright = Math.min(upright, down[1]);
    };
    for (let i = 0; i < 240; i += 1) {
      pullMossTurn(turn, 90 * Math.sin(i / 9), 120 * Math.cos(i / 14));
      check();
    }
    pullMossTurn(turn, 0, 5000);
    turn.active = false;
    for (let i = 0; i < 120; i += 1) {
      check();
    }

    expect(upright).toBeGreaterThan(0.9);
  });

  it("is taken hold of on its way home without a jump", () => {
    const turn = createMossTurn();
    grabMossTurn(turn);
    pullMossTurn(turn, 600, 40);
    run(turn, 1);
    turn.active = false;
    run(turn, 0.15);
    const before = turn.rotation;
    grabMossTurn(turn);
    run(turn, 0.5);

    expect(turn.rotation.y).toBeCloseTo(before.y, 3);
    expect(turn.rotation.x).toBeCloseTo(before.x, 3);
  });

  it("goes straight home under reduced motion", () => {
    const turn = createMossTurn();
    grabMossTurn(turn);
    pullMossTurn(turn, 100, 0);
    stepMossTurn(turn, true, 1 / 60);

    expect(isMossTurned(turn)).toBe(true);
    expect(isMossTurnSettled(turn)).toBe(true);

    turn.active = false;
    stepMossTurn(turn, true, 1 / 60);

    expect(isMossTurned(turn)).toBe(false);
  });
});

it("lays the DOM layer where a hit test finds the turned screen", () => {
  const rotation = multiply(fromVector(-0.4, 0, 0.2), fromVector(0, 0.6, 0));
  // One CSS px to the world px, the world's origin at the viewport's corner.
  const place = {
    scale: 1,
    x: ipad.x - MOSS_SCREEN_WIDTH / 2,
    y: ipad.y - MOSS_SCREEN_HEIGHT / 2,
  };
  const m = getMossTurnMatrix(place, rotation)
    .slice("matrix3d(".length, -1)
    .split(", ")
    .map(Number);
  for (const [u, v] of [
    [0, 0],
    [MOSS_SCREEN_WIDTH, 40],
    [100, MOSS_SCREEN_HEIGHT],
  ]) {
    const w = m[3] * u + m[7] * v + m[15];
    const level = unturnMossPoint(
      {
        x: (m[0] * u + m[4] * v + m[12]) / w,
        y: (m[1] * u + m[5] * v + m[13]) / w,
      },
      rotation
    );

    expect(level.x).toBeCloseTo(place.x + u, 1);
    expect(level.y).toBeCloseTo(place.y + v, 1);
  }
});

it("takes hold only of the body around the screen", () => {
  const [screenHalf] = ipad.screenHalf;
  const [bodyHalf] = ipad.bodyHalf;

  expect(isOnMossIpadBody(ipad.x, ipad.y)).toBe(false);
  expect(isOnMossIpadBody(ipad.x + screenHalf - 4, ipad.y)).toBe(false);
  expect(isOnMossIpadBody(ipad.x + bodyHalf - 4, ipad.y)).toBe(true);
  expect(isOnMossIpadBody(ipad.x + bodyHalf + 20, ipad.y)).toBe(false);
  // Turned over there is no screen: all of it can be held.
  expect(isOnMossIpadBody(ipad.x, ipad.y, false)).toBe(true);
});

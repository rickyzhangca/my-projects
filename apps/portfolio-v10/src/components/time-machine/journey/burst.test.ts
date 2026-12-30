import { describe, expect, it } from "vite-plus/test";

import {
  BURST_CELLS,
  getBurstCell,
  getBurstLight,
  getWear,
  GONE_MS,
  MAX_BURST_CARDS,
  writeBurst,
} from "./burst";
import { getJet, JETS } from "./jets";

const KINDS = { burst: 4, drop: 5, head: 2, jet: 7 };

const getCards = (ms: number) => {
  const cards: number[][] = [];
  writeBurst((...values) => cards.push(values), ms, 60, KINDS);
  return cards;
};

describe("the burst the car is gone in", () => {
  it("is all there within a few frames, then swells on", () => {
    const full = getBurstCell(100);

    expect(getBurstCell(0)).toBe(0);
    expect(full).toBeGreaterThan(8);

    let last = full;
    for (let ms = 100; ms < GONE_MS; ms += 10) {
      const cell = getBurstCell(ms);

      expect(cell).toBeGreaterThanOrEqual(last);

      last = cell;
    }
  });

  it("goes dark first, then comes apart, with nothing left to vanish", () => {
    let left = 1;
    for (let ms = 200; ms < GONE_MS; ms += 10) {
      expect(getBurstLight(ms)).toBeLessThanOrEqual(getBurstLight(ms - 10));
      expect(1 - getWear(ms)).toBeLessThanOrEqual(left);

      left = 1 - getWear(ms);
    }

    expect(getBurstLight(900)).toBeLessThan(0.05);
    expect(1 - getWear(900)).toBeGreaterThan(0.3);
    expect(left).toBeLessThan(0.02);
  });

  it("throws its jets out, where they thin to nothing", () => {
    for (let i = 0; i < JETS; i += 1) {
      const long = (ms: number) => getJet(i, ms).tip;

      expect(long(130)).toBeGreaterThan(1.2);
      expect(long(700)).toBeGreaterThanOrEqual(long(130));
      expect(getJet(i, 60).left).toBe(1);
      expect(getJet(i, 760).left).toBe(0);
    }
  });

  it("is not there before it goes off, nor once its mist is gone", () => {
    expect(getCards(-1)).toEqual([]);
    expect(getCards(Number.NaN)).toEqual([]);
    expect(getCards(4000)).toEqual([]);
    expect(getBurstLight(-1)).toBe(0);
    expect(getBurstLight(Number.NaN)).toBe(0);
  });

  it("keeps to its sheet, and to the cards there is room for", () => {
    for (let ms = 0; ms < 3500; ms += 16) {
      const cards = getCards(ms);

      expect(cards.length).toBeLessThanOrEqual(MAX_BURST_CARDS);

      for (const [, , , , kind, cell] of cards) {
        if (kind === KINDS.burst) {
          expect(cell).toBeGreaterThanOrEqual(0);
          expect(cell).toBeLessThan(BURST_CELLS - 1);
        }
      }
    }
  });
});

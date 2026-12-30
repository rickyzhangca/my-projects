import { describe, expect, it } from "vite-plus/test";

import { STOCK_LOOK } from "../desk/desk-item-stock";
import type { DeskItem } from "../desk/desk-items";
import {
  buildItemSolids,
  getOutline,
  getRide,
  ITEM_FLOATS,
} from "./item-solids";
import type { Track } from "./track";

const outline = {
  cosA: Math.cos(0.3),
  cx: 400,
  cy: 300,
  halfH: 120,
  halfW: 90,
  radius: 7,
  shape: "folder" as const,
  sinA: Math.sin(0.3),
  zIndex: 0,
};
const item: DeskItem = {
  base: 2,
  color: [1, 1, 1],
  hasSides: true,
  home: outline,
  look: STOCK_LOOK.binder,
  outline,
  root: document.createElement("div"),
  rootAt: { x: 0, y: 0 },
  scale: 1,
  thickness: 10,
  top: 12,
};
const track: Pick<Track, "carScale" | "desk"> = {
  carScale: 57.3,
  desk: { h: [0, 0, 1], l: [0, 1, 0], origin: [800, 300, 0], s: [-1, 0, 0] },
};

describe("the items' solids", () => {
  it("keeps an outline's corners on it, with the way out at each", () => {
    for (const { nx, ny, x, y } of getOutline(outline)) {
      const [dx, dy] = [x - outline.cx, y - outline.cy];
      const across = Math.abs(dx * outline.cosA + dy * outline.sinA);
      const down = Math.abs(dy * outline.cosA - dx * outline.sinA);

      expect(across).toBeLessThanOrEqual(outline.halfW);
      expect(down).toBeLessThanOrEqual(outline.halfH);
      expect(Math.hypot(nx, ny)).toBeCloseTo(1, 6);
      expect(dx * nx + dy * ny).toBeGreaterThan(0);
    }
  });

  it("goes from its base to its top, and gives a sheet no sides", () => {
    const { data, sides, tops } = buildItemSolids([item]);

    expect(data).toHaveLength((sides + tops) * ITEM_FLOATS);

    const heights = new Set<number>();
    for (let i = 2; i < data.length; i += ITEM_FLOATS) {
      heights.add(data[i]);
    }

    expect([...heights].toSorted((a, b) => a - b)).toEqual([2, 12]);
    expect(buildItemSolids([{ ...item, hasSides: false }]).data).toHaveLength(
      0
    );
  });

  it("lifts the car's tyres over what lies in their way, and not beside", () => {
    expect(getRide([item], track, 400)).toBe(12);
    expect(getRide([item], track, 0)).toBe(0);

    const beside = { ...item, outline: { ...outline, cy: 900 } };

    expect(getRide([beside], track, 400)).toBe(0);
  });
});

import type { LaneItem } from "@/lib/desk/desk-lane";
import { ease } from "@/lib/space";

import type { ItemOutline } from "./desk-item-outline";
import type { DeskItem } from "./desk-items";

/** Sliding over another, an item has climbed it by this much overlap, px. */
const CLIMB = 22;
const FULL_TURN = Math.PI / 180;

/**
 * An outline as the car has moved it aside (1), or, seen there, as it was
 * before that (-1).
 */
export const moveOutline = (
  outline: ItemOutline,
  { rootAt, scale }: Pick<DeskItem, "rootAt" | "scale">,
  { origin, out, turn, y }: LaneItem,
  way: -1 | 1
): ItemOutline => {
  const angle = turn * out * FULL_TURN * way;
  const [cos, sin] = [Math.cos(angle), Math.sin(angle)];
  const slide = y * out * scale;
  const middle = {
    x: rootAt.x + origin.x * scale,
    y: rootAt.y + origin.y * scale,
  };
  const x = outline.cx - middle.x;
  const from = outline.cy - middle.y - (way < 0 ? slide : 0);
  return {
    ...outline,
    cosA: outline.cosA * cos - outline.sinA * sin,
    cx: middle.x + x * cos - from * sin,
    cy: middle.y + x * sin + from * cos + (way > 0 ? slide : 0),
    sinA: outline.sinA * cos + outline.cosA * sin,
  };
};

/** How far one item has got over another, 0 to 1. */
const getOverlap = (a: ItemOutline, b: ItemOutline) =>
  ease(
    0,
    CLIMB,
    Math.min(
      a.halfW + b.halfW - Math.abs(a.cx - b.cx),
      a.halfH + b.halfH - Math.abs(a.cy - b.cy)
    )
  );

/** Lays the items, lowest first, on whatever is under them. */
export const stackItems = (items: readonly DeskItem[]) => {
  const stacked: DeskItem[] = [];
  for (const item of items) {
    let base = 0;
    for (const under of stacked) {
      base = Math.max(
        base,
        under.top * getOverlap(under.outline, item.outline)
      );
    }
    stacked.push({ ...item, base, top: base + item.thickness * item.scale });
  }
  return stacked;
};

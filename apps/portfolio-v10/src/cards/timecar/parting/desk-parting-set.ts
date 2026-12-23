import type { RefObject } from "react";

import { wakeLamp } from "@/components/lighting/lamp/desk-lamp";
import type { LaneItem, LaneWay } from "@/lib/desk/desk-lane";
import { poseDeskItem } from "@/lib/desk/desk-pose";

import { getCarPlace } from "../car-place";
import {
  getPose,
  type PartedItem,
  setSince,
  setStill,
  writeItems,
} from "./desk-parting-items";
import { measureLane } from "./desk-parting-measure";

/** Thrown, it slides to a stop. */
const SLIDE_SECONDS = 0.13;
/** Put down elsewhere, the car has to lie still this long to count. */
const STILL_MS = 120;
const SETTLED = 0.002;

/** What lies in the car's way, and how far each has been thrown out of it. */
export const createPartedSet = (
  bodyRef: RefObject<HTMLDivElement | null>,
  width: number,
  height: number
) => {
  let items: PartedItem[] = [];
  /** How far they have been thrown, 0 to 1. */
  let out = 0;
  /** Where the car lies on the desk, and lay as its way was measured. */
  let place: string | undefined;
  let measuredPlace: string | undefined;
  let way: LaneWay | undefined;
  let movedAt = 0;

  const restore = () => {
    for (const { root } of items) {
      poseDeskItem(root, null);
    }
    if (items.length > 0) {
      wakeLamp();
    }
    items = [];
    out = 0;
  };

  /** Goes on from where they are now. */
  const rebase = () => {
    for (const item of items) {
      item.from = getPose(item, out);
      setSince(item, 0);
    }
    out = 0;
  };

  /** Finds what is in the way, and lets go of what no longer is. */
  const measure = (next: LaneWay) => {
    way = next;
    measuredPlace = place;
    const button = bodyRef.current?.parentElement;
    if (!button) {
      return;
    }
    rebase();
    for (const { root } of items) {
      poseDeskItem(root, null);
    }
    const known = new Map(items.map((item) => [item.root, item]));
    const found = measureLane(button, width, height, next);
    items = [...new Set([...known.keys(), ...found.keys()])].map((root) => {
      const move = found.get(root);
      const before = known.get(root);
      return {
        from: before?.from ?? { turn: 0, y: 0 },
        isOnCar: move?.isOnCar ?? false,
        left: move?.left ?? before?.left ?? 0,
        origin: move?.origin ?? before?.origin ?? { x: 0, y: 0 },
        right: move?.right ?? before?.right ?? 0,
        root,
        since: 0,
        still: 1,
        to: move ?? { turn: 0, y: 0 },
      };
    });
  };

  return {
    getItems: () => items,
    getOut: () => out,
    getWay: () => way,
    isBack: () => items.every(({ still }) => out * still < SETTLED),
    /** Whether the car lies still somewhere its way was not measured from. */
    isElsewhere: (now: number) => {
      const next = getCarPlace(bodyRef.current?.parentElement);
      if (next !== place) {
        movedAt = place === undefined ? -STILL_MS : now;
        place = next;
      }
      return place !== measuredPlace && now - movedAt >= STILL_MS;
    },
    /** The items as the time machine moves them, from where they are. */
    lend: (): readonly LaneItem[] =>
      items.map(({ left, origin, right, root, ...item }) => ({
        left,
        origin,
        out: item.to.y
          ? getPose({ ...item, left, origin, right, root }, out).y / item.to.y
          : 0,
        right,
        root,
        turn: item.to.turn,
        y: item.to.y,
      })),
    measure,
    rebase,
    restore,
    /** Has them back wherever the time machine has left them. */
    takeBack: (lent: readonly LaneItem[]) => {
      const left = new Map(lent.map((item) => [item.root, item.out]));
      for (const item of items) {
        setStill(item, left.get(item.root) ?? 0);
      }
      out = 1;
    },
    throwOut: (dt: number) => {
      out += (1 - out) * (1 - Math.exp(-dt / SLIDE_SECONDS));
      out = 1 - out < SETTLED ? 1 : out;
    },
    write: (now: number, strength: number) =>
      writeItems(items, out, now, strength),
  };
};

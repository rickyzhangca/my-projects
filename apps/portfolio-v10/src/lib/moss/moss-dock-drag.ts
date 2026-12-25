import { clamp } from "@/lib/math";

import { getDockMagnification, getMossDockSlot } from "./moss-dock";
import {
  MOSS_DOCK_GAP,
  MOSS_DOCK_ICON,
  MOSS_DOCK_PAD,
} from "./moss-screen-layout";

export const MOSS_DOCK_SLOT = MOSS_DOCK_ICON + MOSS_DOCK_GAP;

export interface Point {
  x: number;
  y: number;
}

export interface Spring {
  value: number;
  velocity: number;
}

/**
 * One step of a critically damped spring: it sets off gently, never passes
 * its target, and turns round smoothly when that changes on the way.
 */
export const stepSpring = (
  { value, velocity }: Spring,
  target: number,
  rate: number,
  dt: number
): Spring => {
  const away = value - target;
  const push = (velocity + rate * away) * dt;
  const decay = Math.exp(-rate * dt);
  return {
    value: target + (away + push) * decay,
    velocity: (velocity - rate * push) * decay,
  };
};

/**
 * Where the icons, and the gaps opening between them, lie with nothing
 * magnified, in slots from the first. `openings` says how far each gap has
 * opened, from 0 to 1: one before every icon and one after the last.
 */
export const getDockRests = (count: number, openings: readonly number[]) => {
  const gaps: number[] = [];
  const icons: number[] = [];
  let total = 0;
  for (let index = 0; index <= count; index += 1) {
    const open = openings[index] ?? 0;
    gaps.push(total + (open - 1) / 2);
    total += open;
    if (index < count) {
      icons.push(total);
      total += 1;
    }
  }
  return { gaps, icons, total };
};

/** The dock on the screen, in CSS px. */
export interface DockShown {
  bottom: number;
  /** The ends of the room it has, past which its icons scroll out of sight. */
  bounds: readonly [left: number, right: number];
  /** The middle of each gap held open in it. */
  gaps: readonly number[];
  left: number;
  /** The middle of its row of icons, some of which may be scrolled away. */
  middle: number;
  /** What the icon under the pointer grows to. */
  peak: number;
  top: number;
}

/**
 * The borders of a full dock's slots once it has settled around a pointer,
 * or at rest without one.
 */
export const getDockBorders = (
  count: number,
  middle: number,
  pointerX: number | null,
  peak?: number
) => {
  const first = middle - ((count - 1) / 2) * MOSS_DOCK_SLOT;
  const borders = [0];
  for (let index = 0; index < count; index += 1) {
    const away = (pointerX ?? 0) - first - index * MOSS_DOCK_SLOT;
    const scale =
      pointerX === null ? 1 : getDockMagnification(Math.abs(away), peak);
    borders.push(borders[index] + getMossDockSlot(scale).width);
  }
  const start = middle - (borders.at(-1) ?? 0) / 2;
  return borders.map((x) => start + x);
};

/** How far outside the dock its gap still follows the icon, in slots. */
const OUT_ABOVE = 1.6;
const OUT_BESIDE = 1;

interface DockHold {
  count: number;
  /** The place it has now. */
  current: number | null;
  /** The pointer the dock is magnified around, if it is. */
  pointerX: number | null;
}

/**
 * Where an icon held with its middle at a point would be put down, or null
 * once it is well clear of the dock. As in macOS's dock, the icon beside it
 * makes way only once the two lie one over the other; that one then lies a
 * slot behind, so a trembling hand does not toss it about.
 */
export const getDockPlace = (
  { x, y }: Point,
  { bottom, bounds, middle, peak, top }: DockShown,
  { count, current, pointerX }: DockHold
): number | null => {
  const borders = getDockBorders(count, middle, pointerX, peak);
  const above = OUT_ABOVE * MOSS_DOCK_SLOT;
  const beside = OUT_BESIDE * MOSS_DOCK_SLOT;
  if (
    y < top - above ||
    y > bottom + above ||
    x < Math.max(borders[0], bounds[0]) - beside ||
    x > Math.min(borders[count], bounds[1]) + beside
  ) {
    return null;
  }
  if (current === null) {
    return borders.slice(1, count).filter((border) => border <= x).length;
  }
  const passed = borders
    .slice(1)
    .filter((border, index) => (borders[index] + border) / 2 <= x).length;
  return Math.max(Math.min(current, passed), passed - 1);
};

/** An icon held this near an end (CSS px) scrolls the dock, at most this fast. */
const SLIDE_ZONE = MOSS_DOCK_PAD + MOSS_DOCK_ICON / 2;
const SLIDE_SPEED = 560;

/**
 * How fast (CSS px a second) a dock from `left` to `right` scrolls under a
 * pointer at `x` with an icon in hand: faster toward either end, and not at
 * all from the middle of an icon resting there, so lifting one stays calm.
 */
export const getDockSlide = (
  x: number,
  left: number,
  right: number
): number => {
  const into = (depth: number) => clamp(depth / SLIDE_ZONE, 0, 1) ** 1.5;
  return (
    (into(x - right + SLIDE_ZONE) - into(left + SLIDE_ZONE - x)) * SLIDE_SPEED
  );
};

import { getDeskProxies } from "@/components/lighting/desk/desk-proxies";
import { getLanePose, type LaneItem } from "@/lib/desk/desk-lane";
import {
  getDeskPose,
  layDeskItem,
  liftDeskItem,
  poseDeskItem,
} from "@/lib/desk/desk-pose";
import { ease } from "@/lib/space";
import type { Point } from "@/lib/time-machine/time-machine";
import type { Lens } from "@/lib/time-machine/time-machine-projection";

import { moveOutline, stackItems } from "./desk-item-moves";
import { type ItemOutline, measureItem } from "./desk-item-outline";
import { getItemStock, type ItemStock } from "./desk-item-stock";

/**
 * The desk's items stand up as the camera tilts off it. Their tops stay the
 * live page, moved to where a sheet at that height is seen; the journey's
 * layer draws only their sides. Straight down, height cannot be seen, so
 * there the desk is exactly as it is without this.
 */
export interface DeskItem extends ItemStock {
  /** The height it lies at, on what is under it, and its top's, px. */
  base: number;
  /** Its outline on the flat desk where the visitor left it, px. */
  home: ItemOutline;
  /** And where it is now: the car may have thrown it aside. */
  outline: ItemOutline;
  root: HTMLElement;
  /** Where its root's own zero lies on the flat desk, and at what scale. */
  rootAt: Point;
  scale: number;
  top: number;
}

/** The toy car goes its own way. */
const ITEM_SELECTOR =
  ".canvas-entrance-item[data-canvas-item-id]:not([data-canvas-item-id='timecar-item'])";
/** From this much tilt to that, radians, they rise to their full height. */
const RISE_TILT = [0.09, 0.5] as const;
/** The camera never gets this close to a top, as a share of its height. */
const MOST_NEAR = 0.8;

let items: readonly DeskItem[] = [];
let share = 0;
/** What the driving car has put aside (journey/lane.ts). */
let lane: ReadonlyMap<HTMLElement, LaneItem> = new Map();

export const getRiseShare = (forward: Lens["forward"]) =>
  ease(...RISE_TILT, Math.acos(Math.min(1, Math.max(-1, -forward[2]))));

/** Where a sheet at `height` over the desk is seen, as a move on the desk. */
export const getLiftedPlace = (
  { rootAt, scale }: Pick<DeskItem, "rootAt" | "scale">,
  height: number,
  eye: Lens["eye"]
) => {
  const grow = 1 / (1 - Math.min(MOST_NEAR, height / eye[2]));
  return {
    grow,
    x: ((grow - 1) * (rootAt.x - eye[0])) / scale,
    y: ((grow - 1) * (rootAt.y - eye[1])) / scale,
  };
};

/** Lays every item flat again. */
export const lowerDeskItems = () => {
  share = 0;
  for (const { root } of items) {
    layDeskItem(root);
  }
};

/** What the lamp has measured of each item, at its widest. */
const getLitOutlines = () => {
  const found = new Map<Element, ItemOutline>();
  for (const proxy of getDeskProxies()) {
    const { halfH, halfW, itemRoot } = proxy;
    const known = itemRoot && found.get(itemRoot);
    if (itemRoot && (!known || halfW * halfH > known.halfW * known.halfH)) {
      found.set(itemRoot, proxy);
    }
  }
  return found;
};

/** What the root is already moved by, about its own origin. */
const getOwnTransform = (root: HTMLElement) => {
  const own = getDeskPose(root);
  if (!own?.transform) {
    return "";
  }
  const [x = "0px", y = "0px"] = own.origin.split(" ");
  return ` translate(${x}, ${y}) ${own.transform} translate(calc(-1 * ${x}), calc(-1 * ${y}))`;
};

/** Takes the outlines of the items in `desk`, while it lies flat. */
export const readDeskItems = (desk: HTMLElement) => {
  lowerDeskItems();
  const lit = getLitOutlines();
  const found: [HTMLElement, ItemOutline][] = [];
  for (const root of desk.querySelectorAll<HTMLElement>(ITEM_SELECTOR)) {
    const outline = lit.get(root) ?? measureItem(root);
    if (outline) {
      found.push([root, outline]);
    }
  }
  found.sort(([, a], [, b]) => a.zIndex - b.zIndex);
  items = stackItems(
    found.map(([root, outline]) => {
      // Thrown aside by the car, it is raised from where it was put.
      const { transform } = root.style;
      root.style.transform = "";
      const at = root.getBoundingClientRect();
      root.style.transform = transform;
      const parent = root.parentElement;
      const scale =
        (parent?.getBoundingClientRect().width ?? 0) /
          (parent?.offsetWidth || 1) || 1;
      const place = { rootAt: { x: at.x, y: at.y }, scale };
      const aside = lane.get(root);
      return {
        ...getItemStock(outline, root.dataset.canvasItemId),
        ...place,
        base: 0,
        home: aside ? moveOutline(outline, place, aside, -1) : outline,
        outline,
        root,
        top: 0,
      };
    })
  );
};

/**
 * Has the items in the car's lane moved by it from here on, or by nobody.
 * They lie where `out` has them as this is called.
 */
export const setDeskLane = (next: readonly LaneItem[]) => {
  lane = new Map(next.map((item) => [item.root, item]));
  items = items.map((item) => {
    const aside = lane.get(item.root);
    const home = aside
      ? moveOutline(item.outline, item, aside, -1)
      : item.outline;
    return { ...item, home };
  });
};

/** Puts the lane's items where their `out` says. */
export const moveDeskLane = () => {
  for (const { origin, out, root, turn, y } of lane.values()) {
    poseDeskItem(root, getLanePose(origin, turn * out, { x: 0, y: y * out }));
  }
  items = stackItems(
    items.map((item) => {
      const aside = lane.get(item.root);
      return aside
        ? { ...item, outline: moveOutline(item.home, item, aside, 1) }
        : item;
    })
  );
};

/** The items, and how much of their height they stand at, 0 to 1. */
export const getRaisedItems = () => ({ items, share });

/** Stands the items up as far as the camera over the desk is tilted. */
export const raiseDeskItems = ({ eye, forward }: Lens) => {
  const next = getRiseShare(forward);
  if (next <= 0) {
    lowerDeskItems();
    return;
  }
  share = next;
  for (const item of items) {
    liftDeskItem(item.root);
    const { grow, x, y } = getLiftedPlace(item, item.top * share, eye);
    item.root.style.transform = `translate(${x.toFixed(3)}px, ${y.toFixed(3)}px) scale(${grow.toFixed(6)})${getOwnTransform(item.root)}`;
  }
};

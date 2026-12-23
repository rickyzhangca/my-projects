import { measureItem } from "@/components/time-machine/desk/desk-item-outline";
import type { LaneItem, LaneWay } from "@/lib/desk/desk-lane";

import { getPartingMove, type LaneBox } from "./desk-parting-lane";

/** An item's box on the desk, px from the corner of the car's own. */
const measureBox = (root: HTMLElement, car: DOMRect, zoom: number) => {
  const outline = measureItem(root);
  if (!(outline && zoom > 0)) {
    return;
  }
  const { cx, cy, halfH, halfW } = outline;
  const box: LaneBox = {
    bottom: (cy + halfH - car.y) / zoom,
    left: (cx - halfW - car.x) / zoom,
    right: (cx + halfW - car.x) / zoom,
    top: (cy - halfH - car.y) / zoom,
  };
  return box;
};

type LaneMove = Omit<LaneItem, "out" | "root"> & { isOnCar: boolean };

/** What must move for the car on this way, and where to. */
export const measureLane = (
  button: HTMLElement,
  width: number,
  height: number,
  way: LaneWay
) => {
  const own = button.closest(".canvas-entrance-item");
  const host = own?.closest(".react-transform-component");
  const car = button.getBoundingClientRect();
  const zoom = car.width / width;
  const found = new Map<HTMLElement, LaneMove>();
  for (const root of host?.querySelectorAll<HTMLElement>(
    ".canvas-entrance-item[data-canvas-item-id]"
  ) ?? []) {
    const box = root === own ? undefined : measureBox(root, car, zoom);
    const move = box && getPartingMove(box, width, height, way);
    if (box && move) {
      const at = root.getBoundingClientRect();
      const x = (box.left + box.right) / 2 - (at.x - car.x) / zoom;
      const y = (box.top + box.bottom) / 2 - (at.y - car.y) / zoom;
      const { left, right } = box;
      found.set(root, { ...move, left, origin: { x, y }, right });
    }
  }
  return found;
};

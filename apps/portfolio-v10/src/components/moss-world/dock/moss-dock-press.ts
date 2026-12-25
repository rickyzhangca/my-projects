import type { PointerEvent } from "react";

import type { Point } from "@/lib/moss/moss-dock-drag";

/** A press has to travel this far (CSS px) to pick the icon up. */
const LIFT_PX = { mouse: 4, touch: 8 };
/** In a dock a finger scrolls, one that rests this long picks the icon up. */
const HOLD_MS = 350;

interface Press {
  button: HTMLElement;
  grab: Point;
  id: number;
  /** Sideways this press scrolls the dock, so it lifts only up or by resting. */
  isScroll: boolean;
  start: Point;
}

export const getDockItem = (target: EventTarget | null) =>
  target instanceof Element
    ? target.closest<HTMLElement>("[data-moss-dock-item]")
    : null;

/** A press on an icon, until it is a click, a scroll or a lift. */
export const createDockPress = (
  isScrolling: () => boolean,
  onLift: (press: Press, at: Point) => void
) => {
  let press: Press | null = null;
  return {
    begin: (event: PointerEvent<HTMLElement>) => {
      const button = getDockItem(event.target);
      const icon = button?.firstElementChild?.getBoundingClientRect();
      if (!(button && icon) || event.button !== 0 || event.ctrlKey) {
        return;
      }
      const start = { x: event.clientX, y: event.clientY };
      const grab = {
        x: (start.x - icon.left) / icon.width - 0.5,
        y: (start.y - icon.top) / icon.height - 0.5,
      };
      // A quick pull leaves the dock before it has gone far enough to lift.
      button.setPointerCapture(event.pointerId);
      const isScroll = event.pointerType !== "mouse" && isScrolling();
      const next = { button, grab, id: event.pointerId, isScroll, start };
      press = next;
      if (isScroll) {
        setTimeout(() => {
          if (press === next) {
            press = null;
            onLift(next, start);
          }
        }, HOLD_MS);
      }
    },
    end: () => {
      press = null;
    },
    /** Follows the pointer; whether that picked the icon up. */
    travel: ({ clientX, clientY, pointerId, pointerType }: PointerEvent) => {
      if (press?.id !== pointerId) {
        return false;
      }
      const dx = Math.abs(clientX - press.start.x);
      const dy = Math.abs(clientY - press.start.y);
      const far = pointerType === "mouse" ? LIFT_PX.mouse : LIFT_PX.touch;
      if (Math.hypot(dx, dy) <= far) {
        return false;
      }
      const gone = press;
      press = null;
      if (gone.isScroll && dx >= dy) {
        return false;
      }
      onLift(gone, { x: clientX, y: clientY });
      return true;
    },
  };
};

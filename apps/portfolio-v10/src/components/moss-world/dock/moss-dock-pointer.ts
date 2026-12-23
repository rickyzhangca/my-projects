import type { FocusEvent, MouseEvent, PointerEvent, RefObject } from "react";
import { useEffect, useRef, useState } from "react";

import type { Point } from "@/lib/moss/moss-dock-drag";

import { prefersReducedMotion } from "../moss-world-environment";
import { createDockLoop } from "./moss-dock-loop";
import { moveMossStation } from "./moss-order";

/** A press has to travel this far (CSS px) to pick the icon up. */
const LIFT_PX = { mouse: 4, touch: 8 };

interface Press {
  button: HTMLElement;
  grab: Point;
  id: number;
  start: Point;
}

const getItem = (target: EventTarget | null) =>
  target instanceof Element
    ? target.closest<HTMLElement>("[data-moss-dock-item]")
    : null;

const getName = (target: EventTarget | null) =>
  getItem(target)?.dataset.mossDockItem ?? null;

const createDockPointer = (
  dockRef: RefObject<HTMLElement | null>,
  labelRef: RefObject<HTMLElement | null>,
  onLabel: (item: string | null) => void
) => {
  let onLayout: ((now: number) => void) | undefined;
  let press: Press | null = null;
  /** The mouse while it is over the dock, to pick up where a drag left it. */
  let mouse: Point | null = null;
  /** The click that ends a drag opens nothing. */
  let isClickSpent = false;

  const hover = (item: string | null) => {
    onLabel(item);
    loop.label(item);
  };
  const point = () => {
    loop.point(mouse && !prefersReducedMotion() ? mouse.x : null);
  };
  const loop = createDockLoop({
    getDock: () => dockRef.current,
    getLabel: () => labelRef.current,
    onLanded: () => {
      if (mouse) {
        hover(getName(document.elementFromPoint(mouse.x, mouse.y)));
      }
      point();
    },
    onLayout: (now) => onLayout?.(now),
  });

  const release = (isCancelled: boolean) => {
    window.removeEventListener("keydown", onKeyDown, true);
    press = null;
    const move = loop.drop(isCancelled);
    if (move) {
      isClickSpent = true;
      moveMossStation(move.from, move.to);
    }
  };
  // Escape puts the icon back, and does not also leave Moss World.
  const onKeyDown = (event: KeyboardEvent) => {
    if (event.key === "Escape") {
      event.preventDefault();
      event.stopPropagation();
      release(true);
    }
  };

  const lift = ({ button, grab }: Press, at: Point) => {
    window.addEventListener("keydown", onKeyDown, true);
    hover(null);
    loop.lift(button, grab, at);
  };

  return {
    handlers: {
      onBlur: () => {
        if (!mouse) {
          hover(null);
        }
      },
      onClickCapture: (event: MouseEvent<HTMLElement>) => {
        // A key's click has no count, and is never the end of a drag.
        if (isClickSpent && event.detail > 0) {
          event.preventDefault();
          event.stopPropagation();
        }
        isClickSpent = false;
      },
      onFocus: (event: FocusEvent<HTMLElement>) => {
        if (event.target.matches(":focus-visible")) {
          hover(getName(event.target));
        }
      },
      onPointerCancel: () => release(true),
      onPointerDown: (event: PointerEvent<HTMLElement>) => {
        const button = getItem(event.target);
        const icon = button?.firstElementChild?.getBoundingClientRect();
        isClickSpent = false;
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
        press = { button, grab, id: event.pointerId, start };
      },
      onPointerLeave: () => {
        mouse = null;
        press = null;
        hover(null);
        loop.point(null);
      },
      onPointerMove: (event: PointerEvent<HTMLElement>) => {
        const at = { x: event.clientX, y: event.clientY };
        const isMouse = event.pointerType === "mouse";
        mouse = isMouse ? at : null;
        // The dock goes on magnifying around a mouse with an icon in hand.
        point();
        if (loop.isHeld()) {
          loop.move(at);
          return;
        }
        if (press?.id === event.pointerId) {
          const { start } = press;
          const far = Math.hypot(at.x - start.x, at.y - start.y);
          if (far > (isMouse ? LIFT_PX.mouse : LIFT_PX.touch)) {
            lift(press, at);
            return;
          }
        }
        if (isMouse && !loop.isCarrying()) {
          hover(getName(event.target));
        }
      },
      onPointerUp: () => release(false),
    },
    setOnLayout: (next: ((now: number) => void) | undefined) => {
      onLayout = next;
    },
    stop: () => {
      window.removeEventListener("keydown", onKeyDown, true);
      loop.stop();
    },
  };
};

/**
 * The dock under a pointer, as macOS's: its icons grow around a mouse
 * (`createDockLoop`), the one under it (or with keyboard focus) is named in a
 * label above it, and a press that travels picks the icon up to move it
 * (`createDockCarry`). `onLayoutChange` draws the glass under it.
 */
export const useDockPointer = (
  dockRef: RefObject<HTMLElement | null>,
  onLayoutChange?: (now: number) => void
) => {
  const labelRef = useRef<HTMLDivElement | null>(null);
  // The last name stays in the label while it fades out.
  const [label, setLabel] = useState<{ index: number | null; shown: boolean }>({
    index: null,
    shown: false,
  });
  const [pointer] = useState(() =>
    createDockPointer(dockRef, labelRef, (item) =>
      setLabel((was) => {
        const index = item === null ? was.index : Number(item);
        const shown = item !== null;
        return was.index === index && was.shown === shown
          ? was
          : { index, shown };
      })
    )
  );
  useEffect(() => {
    pointer.setOnLayout(onLayoutChange);
  }, [onLayoutChange, pointer]);
  useEffect(() => pointer.stop, [pointer]);
  return { handlers: pointer.handlers, label, labelRef };
};

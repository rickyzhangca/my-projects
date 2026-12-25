import type { FocusEvent, MouseEvent, PointerEvent, RefObject } from "react";
import { useEffect, useLayoutEffect, useRef, useState } from "react";

import type { Point } from "@/lib/moss/moss-dock-drag";

import { prefersReducedMotion } from "../moss-world-environment";
import { createDockLoop } from "./moss-dock-loop";
import { createDockPress, getDockItem } from "./moss-dock-press";
import { isDockScrolling, useDockScroll } from "./moss-dock-scroll";
import { moveMossStation } from "./moss-order";

const getName = (target: EventTarget | null) =>
  getDockItem(target)?.dataset.mossDockItem ?? null;

const createDockPointer = (
  dockRef: RefObject<HTMLElement | null>,
  labelRef: RefObject<HTMLElement | null>,
  onLabel: (item: string) => void
) => {
  let onLayout: ((now: number) => void) | undefined;
  /** The mouse while it is over the dock, to pick up where a drag left it. */
  let mouse: Point | null = null;
  /** The click that ends a drag opens nothing. */
  let isClickSpent = false;

  const hover = (item: string | null) => {
    if (item !== null) {
      onLabel(item);
    }
    loop.label(item);
  };
  const point = () => {
    loop.point(mouse && !prefersReducedMotion() ? mouse.x : null);
  };
  /** Names what has come to lie under a mouse that did not move. */
  const hoverAgain = () => {
    if (mouse && !loop.isCarrying()) {
      hover(getName(document.elementFromPoint(mouse.x, mouse.y)));
    }
  };
  const loop = createDockLoop({
    getDock: () => dockRef.current,
    getLabel: () => labelRef.current,
    onLanded: () => {
      hoverAgain();
      point();
    },
    onLayout: (now) => onLayout?.(now),
  });

  const release = (isCancelled: boolean) => {
    window.removeEventListener("keydown", onKeyDown, true);
    press.end();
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

  const press = createDockPress(
    () => isDockScrolling(dockRef.current),
    ({ button, grab }, at) => {
      window.addEventListener("keydown", onKeyDown, true);
      hover(null);
      loop.lift(button, grab, at);
    }
  );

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
      onContextMenu: (event: MouseEvent<HTMLElement>) => {
        // A finger resting on an icon picks it up, and opens no menu.
        if (loop.isHeld()) {
          event.preventDefault();
        }
      },
      onFocus: (event: FocusEvent<HTMLElement>) => {
        if (event.target.matches(":focus-visible")) {
          hover(getName(event.target));
        }
      },
      onPointerCancel: () => release(true),
      onPointerDown: (event: PointerEvent<HTMLElement>) => {
        isClickSpent = false;
        press.begin(event);
      },
      onPointerLeave: () => {
        mouse = null;
        press.end();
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
        if (press.travel(event)) {
          return;
        }
        if (isMouse && !loop.isCarrying()) {
          hover(getName(event.target));
        }
      },
      onPointerUp: () => release(false),
    },
    isHeld: loop.isHeld,
    onScroll: () => {
      hoverAgain();
      loop.wake();
    },
    setOnLayout: (next: ((now: number) => void) | undefined) => {
      onLayout = next;
    },
    stop: () => {
      press.end();
      window.removeEventListener("keydown", onKeyDown, true);
      loop.stop();
    },
    wake: loop.wake,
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
  activeIndex: number,
  onLayoutChange?: (now: number) => void
) => {
  const labelRef = useRef<HTMLDivElement | null>(null);
  // The last name stays in the label while it fades out.
  const [label, setLabel] = useState<number | null>(null);
  const [pointer] = useState(() =>
    createDockPointer(dockRef, labelRef, (item) => setLabel(Number(item)))
  );
  // Another name is another width, and the glass is drawn to it.
  useLayoutEffect(() => pointer.wake(), [label, pointer]);
  useEffect(() => {
    pointer.setOnLayout(onLayoutChange);
  }, [onLayoutChange, pointer]);
  useEffect(() => pointer.stop, [pointer]);
  const { handlers, isHeld, onScroll, wake } = pointer;
  useDockScroll({ activeIndex, dockRef, isHeld, wake });
  return { handlers, label, labelRef, onScroll };
};

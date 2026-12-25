import { type RefObject, useEffect } from "react";

import { getDockSlide, MOSS_DOCK_SLOT } from "@/lib/moss/moss-dock-drag";

import { prefersReducedMotion } from "../moss-world-environment";

/**
 * The dock keeps its icons' size, so in a window too narrow for them it
 * scrolls sideways (`data-scrolls`, set by `createDockLayout`). The scroller
 * inside the pane is never positioned: an icon in the hand and the label hang
 * off the pane itself, so it neither clips nor scrolls them.
 */
const WHEEL_LINE_PX = 16;

export const isDockScrolling = (dock: HTMLElement | null) =>
  dock?.hasAttribute("data-scrolls") ?? false;

export const getDockScroller = (dock: HTMLElement) =>
  dock.querySelector<HTMLElement>("[data-moss-dock-scroller]");

/** The widest the dock may be: its CSS `max-width`, which knows the row. */
export const getDockRoom = (dock: HTMLElement) =>
  Number.parseFloat(getComputedStyle(dock).maxWidth) ||
  Number.POSITIVE_INFINITY;

/** Scrolls the dock along under an icon held near one of its ends. */
export const createDockSlide = () => {
  /** What the browser rounded off the last step. */
  let rest = 0;
  return (dock: HTMLElement, x: number | null, dt: number) => {
    const scroller = getDockScroller(dock);
    const { left, right } = dock.getBoundingClientRect();
    const speed =
      x === null || !isDockScrolling(dock) ? 0 : getDockSlide(x, left, right);
    if (!scroller || speed === 0) {
      rest = 0;
      return false;
    }
    const end = scroller.scrollWidth - scroller.clientWidth;
    const from = scroller.scrollLeft;
    if (speed < 0 ? from <= 0 : from >= end - 1) {
      return false;
    }
    const to = from + speed * dt + rest;
    scroller.scrollLeft = to;
    rest = to - scroller.scrollLeft;
    return true;
  };
};

interface DockScrollOptions {
  activeIndex: number;
  dockRef: RefObject<HTMLElement | null>;
  isHeld: () => boolean;
  wake: () => void;
}

/**
 * Turns the wheel over a scrolling dock into its scroll rather than the
 * world's zoom, keeps a finger holding an icon from scrolling it, and brings
 * the project on the screen into view.
 */
export const useDockScroll = ({
  activeIndex,
  dockRef,
  isHeld,
  wake,
}: DockScrollOptions) => {
  useEffect(() => {
    const dock = dockRef.current;
    if (!dock) {
      return;
    }
    const handleWheel = (event: WheelEvent) => {
      const scroller = getDockScroller(dock);
      if (!(scroller && isDockScrolling(dock)) || event.ctrlKey) {
        return;
      }
      event.preventDefault();
      event.stopPropagation();
      const { deltaMode, deltaX, deltaY } = event;
      const delta = Math.abs(deltaX) > Math.abs(deltaY) ? deltaX : deltaY;
      scroller.scrollLeft +=
        delta * (deltaMode === WheelEvent.DOM_DELTA_LINE ? WHEEL_LINE_PX : 1);
    };
    const handleTouchMove = (event: TouchEvent) => {
      if (isHeld() && event.cancelable) {
        event.preventDefault();
      }
    };
    dock.addEventListener("wheel", handleWheel, { passive: false });
    dock.addEventListener("touchmove", handleTouchMove, { passive: false });
    window.addEventListener("resize", wake);
    return () => {
      dock.removeEventListener("wheel", handleWheel);
      dock.removeEventListener("touchmove", handleTouchMove);
      window.removeEventListener("resize", wake);
    };
  }, [dockRef, isHeld, wake]);

  useEffect(() => {
    const dock = dockRef.current;
    const button = dock?.querySelector(
      `[data-moss-dock-item="${activeIndex}"]`
    );
    if (!(dock && button && isDockScrolling(dock))) {
      return;
    }
    const pane = dock.getBoundingClientRect();
    const slot = button.getBoundingClientRect();
    // Half of the next icon shows too, so the dock is seen to go on.
    const peek = MOSS_DOCK_SLOT / 2;
    const left =
      Math.min(0, slot.left - peek - pane.left) ||
      Math.max(0, slot.right + peek - pane.right);
    getDockScroller(dock)?.scrollBy({
      behavior: prefersReducedMotion() ? "auto" : "smooth",
      left,
    });
  }, [activeIndex, dockRef]);
};

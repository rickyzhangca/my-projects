import {
  type PointerEvent as ReactPointerEvent,
  type RefObject,
  useEffect,
} from "react";

import type { ColorScheme } from "@/lib/color-scheme";

import { DRAG_THRESHOLD_PX, LAUNCH_TIMEOUT_MS } from "./canvas-controls-styles";

/**
 * Clears `launchFrom` once the kit's lens starts moving (it marks the tabs
 * `data-glass-moving`), or after a timeout if it never does.
 */
export const useLensTakeover = (
  surfaceRef: RefObject<HTMLDivElement | null>,
  launchFrom: ColorScheme | null,
  clear: () => void
) => {
  useEffect(() => {
    const tabs =
      surfaceRef.current?.querySelector<HTMLElement>("[role=radiogroup]");
    if (launchFrom === null || !tabs) {
      return;
    }
    if ("glassMoving" in tabs.dataset) {
      clear();
      return;
    }
    const observer = new MutationObserver(() => {
      if ("glassMoving" in tabs.dataset) {
        clear();
      }
    });
    observer.observe(tabs, {
      attributeFilter: ["data-glass-moving"],
      attributes: true,
    });
    const timeout = window.setTimeout(clear, LAUNCH_TIMEOUT_MS);
    return () => {
      observer.disconnect();
      window.clearTimeout(timeout);
    };
  }, [clear, launchFrom, surfaceRef]);
};

/**
 * Notes how a press on an option will arrive: a tap, or a drag once it
 * travels as far as the kit's drag threshold.
 */
export const trackPointerChoice = (
  event: ReactPointerEvent<HTMLDivElement>,
  setPointerChoice: (choice: "drag" | "tap") => void
) => {
  if (!(
    event.target instanceof Element && event.target.closest("[role=radio]")
  )) {
    return;
  }
  setPointerChoice("tap");
  const { clientY: startY, pointerId } = event;
  const handleMove = (move: PointerEvent) => {
    if (
      move.pointerId === pointerId &&
      Math.abs(move.clientY - startY) >= DRAG_THRESHOLD_PX
    ) {
      setPointerChoice("drag");
      removeEventListener("pointermove", handleMove);
    }
  };
  const handleEnd = (end: PointerEvent) => {
    if (end.pointerId === pointerId) {
      removeEventListener("pointermove", handleMove);
      removeEventListener("pointerup", handleEnd);
      removeEventListener("pointercancel", handleEnd);
    }
  };
  addEventListener("pointermove", handleMove);
  addEventListener("pointerup", handleEnd);
  addEventListener("pointercancel", handleEnd);
};

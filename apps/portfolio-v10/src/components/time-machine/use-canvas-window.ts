import { type RefObject, useLayoutEffect, useRef } from "react";

import { pauseLamp } from "@/components/lighting/lamp/desk-lamp";
import { holdDeskLean, releaseDeskLean } from "@/lib/desk/desk-lean";

import { lowerDeskItems } from "./desk/desk-items";
import { releaseLane } from "./journey/journey";
import { syncDeskLight } from "./sync-desk-light";

/**
 * The canvas becomes a window: a fixed desk colour behind it, its own layer,
 * above the backdrop. Restored as it was when the stage unmounts, so this runs
 * before the first camera write.
 */
export const useCanvasWindow = (
  canvasWindow: RefObject<HTMLElement | null>,
  deskColor: string
) => {
  const isStandingRef = useRef(false);

  useLayoutEffect(() => {
    const element = canvasWindow.current;
    if (!element) {
      return;
    }
    isStandingRef.current = true;
    holdDeskLean();
    const previousStyle = element.getAttribute("style");
    Object.assign(element.style, {
      background: deskColor,
      transformOrigin: "0 0",
      willChange: "transform",
      zIndex: "1",
    } satisfies Partial<CSSStyleDeclaration>);
    pauseLamp(true);
    // The shadows on the desk were drawn for a desk that leaned in under
    // them; from here they lean with it. Painted once before they are redrawn
    // flat, they lean twice, and flash up longer and darker. The light stays
    // where the charging car has it.
    syncDeskLight(element, false);
    return () => {
      if (previousStyle === null) {
        element.removeAttribute("style");
      } else {
        element.setAttribute("style", previousStyle);
      }
      element.removeAttribute("data-desk-open");
      lowerDeskItems();
      isStandingRef.current = false;
      // Strict mode puts the stage straight back up, and the journey that is
      // on its way still has the lane then.
      queueMicrotask(() => {
        if (!isStandingRef.current) {
          releaseLane();
        }
      });
      releaseDeskLean();
      pauseLamp(false);
    };
  }, [canvasWindow, deskColor]);
};

import { type RefObject, useLayoutEffect, useRef } from "react";

import {
  moveLampFlare,
  pauseLamp,
  setLampFlare,
} from "@/components/lighting/lamp/desk-lamp";
import {
  getHeldLean,
  holdDeskLean,
  releaseDeskLean,
} from "@/lib/desk/desk-lean";
import { getPlanePoint } from "@/lib/time-machine/time-machine-projection";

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
    // where the charging car has it on the desk, not where that was on screen.
    const viewport = { height: window.innerHeight, width: window.innerWidth };
    const lean = getHeldLean(viewport);
    if (lean) {
      moveLampFlare((at) => getPlanePoint(viewport, lean.lens, at));
    }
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
          // The car's light, if it never got as far as the room with it.
          setLampFlare(null);
        }
      });
      releaseDeskLean();
      pauseLamp(false);
    };
  }, [canvasWindow, deskColor]);
};

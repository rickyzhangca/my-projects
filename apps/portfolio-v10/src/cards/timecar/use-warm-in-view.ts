import { type RefObject, useEffect, useEffectEvent } from "react";

import { useCanvasSession } from "@/context/canvas-session";
import { whenPageIdle } from "@/hooks/page-idle";

/**
 * It has to stay in view this long, with the desk left alone: passing over it
 * is no interest, and its shaders cost a desk being dragged its frames.
 */
const REST_MS = 700;

const PASSIVE = { capture: true, passive: true };

/** Network Information API: Chromium only, and not in TypeScript's DOM. */
interface NetworkHints {
  effectiveType?: string;
  saveData?: boolean;
}

/** About 2 MB is not for a metered or a slow connection to fetch unasked. */
const isFrugal = () => {
  const { connection } = navigator as Navigator & {
    connection?: NetworkHints;
  };
  return (
    connection?.saveData === true ||
    (connection?.effectiveType ?? "4g") !== "4g"
  );
};

/**
 * Readies the journey once the car and the desk rest, ahead of any hover. Loaded
 * at the hover it was often not there for the click, which then plays without
 * the 3D car, and a first visit's shaders held the hover up. Not while
 * something else is open: the camera brings the car into view on
 * its way to the paper plane, and this cost Moss World's opening its frames.
 */
export const useWarmInView = (
  ref: RefObject<HTMLElement | null>,
  warm: () => void,
  isObscured: boolean
) => {
  const { mossWorldOpen } = useCanvasSession();
  const isPaused = isObscured || mossWorldOpen === true;
  const handleRest = useEffectEvent(warm);
  useEffect(() => {
    const element = ref.current;
    if (
      isPaused ||
      !element ||
      !("IntersectionObserver" in window) ||
      isFrugal()
    ) {
      return;
    }
    let rest: number | undefined;
    let isInView = false;
    let isHeld = false;
    const settle = () => {
      window.clearTimeout(rest);
      rest = undefined;
      if (!isInView || isHeld) {
        return;
      }
      const timer = window.setTimeout(async () => {
        await whenPageIdle();
        // Moved again, or gone, while the page was busy.
        if (rest === timer) {
          stop();
          handleRest();
        }
      }, REST_MS);
      rest = timer;
    };
    const handlePress = () => {
      isHeld = true;
      settle();
    };
    const handleRelease = () => {
      isHeld = false;
      settle();
    };
    const observer = new IntersectionObserver(
      ([entry]) => {
        isInView = entry?.isIntersecting ?? false;
        settle();
      },
      { threshold: 0.5 }
    );
    const stop = () => {
      window.clearTimeout(rest);
      rest = undefined;
      observer.disconnect();
      window.removeEventListener("wheel", settle, PASSIVE);
      window.removeEventListener("pointerdown", handlePress, PASSIVE);
      window.removeEventListener("pointerup", handleRelease, PASSIVE);
      window.removeEventListener("pointercancel", handleRelease, PASSIVE);
    };
    observer.observe(element);
    window.addEventListener("wheel", settle, PASSIVE);
    window.addEventListener("pointerdown", handlePress, PASSIVE);
    window.addEventListener("pointerup", handleRelease, PASSIVE);
    window.addEventListener("pointercancel", handleRelease, PASSIVE);
    return stop;
  }, [isPaused, ref]);
};

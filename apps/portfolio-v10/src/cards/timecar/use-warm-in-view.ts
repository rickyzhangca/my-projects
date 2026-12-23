import { type RefObject, useEffect, useEffectEvent } from "react";

import { whenPageIdle } from "@/hooks/page-idle";

/** It has to stay in view this long: passing over it is no interest. */
const REST_MS = 700;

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
 * Readies the journey once the car rests in view, ahead of any hover. Loaded
 * at the hover it was often not there for the click, which then plays without
 * the 3D car, and a first visit's shaders held the hover up.
 */
export const useWarmInView = (
  ref: RefObject<HTMLElement | null>,
  warm: () => void
) => {
  const handleRest = useEffectEvent(warm);
  useEffect(() => {
    const element = ref.current;
    if (!element || !("IntersectionObserver" in window) || isFrugal()) {
      return;
    }
    let rest: number | undefined;
    const observer = new IntersectionObserver(
      ([entry]) => {
        window.clearTimeout(rest);
        if (entry?.isIntersecting) {
          rest = window.setTimeout(async () => {
            observer.disconnect();
            await whenPageIdle();
            handleRest();
          }, REST_MS);
        }
      },
      { threshold: 0.5 }
    );
    observer.observe(element);
    return () => {
      observer.disconnect();
      window.clearTimeout(rest);
    };
  }, [ref]);
};

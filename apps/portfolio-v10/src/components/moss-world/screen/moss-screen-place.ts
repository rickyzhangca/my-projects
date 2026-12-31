import { useLayoutEffect } from "react";

import {
  getViewportSize,
  prefersReducedMotion,
} from "../moss-world-environment";
import type { MossWorldRefs } from "../moss-world-refs";
import { resizeMossScreenLayer } from "./moss-screen-sync";

/** Lays the screen out before the first paint and whenever the window does. */
export const useMossScreenPlace = (refs: MossWorldRefs, isMounted: boolean) => {
  useLayoutEffect(() => {
    if (!isMounted) {
      return;
    }
    const place = () => {
      const { height, width } = getViewportSize();
      resizeMossScreenLayer(refs, width, height, prefersReducedMotion());
    };
    place();
    window.addEventListener("resize", place);
    return () => window.removeEventListener("resize", place);
  }, [isMounted, refs]);
};

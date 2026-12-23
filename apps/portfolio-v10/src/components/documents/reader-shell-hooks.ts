import { animate, useMotionValue, usePresence } from "motion/react";
import { type RefObject, useLayoutEffect, useRef } from "react";

import { SPRING_PRESETS } from "@/lib/animation";

import {
  BACKDROP_FADE_IN,
  BACKDROP_FADE_OUT,
  RETURN_FADE,
  RETURN_FADE_MIN_SCROLL,
} from "./reader-shell-types";

export function useReaderPresence(
  isPresent: boolean,
  viewportRef: RefObject<HTMLDivElement | null>
) {
  const wasPresentRef = useRef(isPresent);
  useLayoutEffect(() => {
    // A canceled exit reuses the open dialog, so Base UI's initialFocus won't rerun.
    if (isPresent && !wasPresentRef.current) {
      viewportRef.current?.focus({ preventScroll: true });
    }
    wasPresentRef.current = isPresent;
  }, [isPresent]);
}

/**
 * How far the desk has faded behind the reader. A value of its own rather than
 * an `animate` prop: that would run on the compositor, on another clock than
 * the paper's projection, and be half way before a busy page had moved the
 * paper at all. Not being an `exit`, it holds the closing reader itself.
 */
export function useReaderBackdropFade(reducedMotion: boolean) {
  const [isPresent, safeToRemove] = usePresence();
  const opacity = useMotionValue(reducedMotion ? 1 : 0);
  useLayoutEffect(() => {
    const target = isPresent ? 1 : 0;
    if (reducedMotion) {
      opacity.set(target);
      safeToRemove?.();
      return;
    }
    const controls = animate(
      opacity,
      target,
      isPresent
        ? BACKDROP_FADE_IN
        : { ...BACKDROP_FADE_OUT, onComplete: () => safeToRemove?.() }
    );
    return () => controls.stop();
  }, [isPresent, opacity, reducedMotion, safeToRemove]);
  return opacity;
}

export function useReaderReturnSlide(
  isPresent: boolean,
  documentRef: RefObject<HTMLDivElement | null>,
  returnScrollRef: RefObject<number>,
  viewportRef?: RefObject<HTMLDivElement | null>
) {
  useLayoutEffect(() => {
    const documentElement = documentRef.current;
    if (!documentElement || isPresent) {
      return;
    }
    let offset = returnScrollRef.current;
    if (
      offset <= 0 &&
      viewportRef?.current &&
      viewportRef.current.scrollTop > 0
    ) {
      offset = viewportRef.current.scrollTop;
      viewportRef.current.scrollTop = 0;
    }
    if (offset <= 0) {
      return;
    }
    // The viewport is already at the top for the projection measurement.
    // Slide the page down from the scrolled position on the same spring.
    documentElement.style.transform = `translateY(${-offset}px)`;
    const controls = animate(offset, 0, {
      ...SPRING_PRESETS.smooth,
      onUpdate: (value) => {
        documentElement.style.transform =
          value <= 0.5 ? "" : `translateY(${-value}px)`;
      },
    });
    // The card shows the top of the page, so text still sliding down would
    // cross it as a second copy. Clear it before the paper starts to fade.
    const fade =
      offset > RETURN_FADE_MIN_SCROLL
        ? animate(1, 0, {
            ...RETURN_FADE,
            onUpdate: (value) => {
              documentElement.style.opacity = String(value);
            },
          })
        : null;
    return () => {
      controls.stop();
      fade?.stop();
      documentElement.style.transform = "";
      documentElement.style.opacity = "";
    };
  }, [isPresent]);
}

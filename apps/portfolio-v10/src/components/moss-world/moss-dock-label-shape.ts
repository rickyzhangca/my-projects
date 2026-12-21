import { useLayoutEffect, useRef } from "react";

/** The bubble's corner radius, and the pointer's width and height, in px. */
export const LABEL_RADIUS = 10;
export const POINTER_WIDTH = 14;
export const POINTER_HEIGHT = 7;

/**
 * The outline of the bubble and its pointer as one SVG path, for a box
 * `width` wide whose bottom `POINTER_HEIGHT` px hold the pointer. One shape
 * lets one glass layer fill both, so they blur one backdrop and meet with no
 * seam.
 */
export const getLabelPath = (width: number, height: number) => {
  const r = LABEL_RADIUS;
  const bottom = height - POINTER_HEIGHT;
  const mid = width / 2;
  const half = POINTER_WIDTH / 2;
  return [
    `M${r} 0`,
    `H${width - r}`,
    `A${r} ${r} 0 0 1 ${width} ${r}`,
    `V${bottom - r}`,
    `A${r} ${r} 0 0 1 ${width - r} ${bottom}`,
    `H${mid + half}`,
    `L${mid} ${height}`,
    `L${mid - half} ${bottom}`,
    `H${r}`,
    `A${r} ${r} 0 0 1 0 ${bottom - r}`,
    `V${r}`,
    `A${r} ${r} 0 0 1 ${r} 0`,
    "Z",
  ].join(" ");
};

/** Clips the element to the label outline, again whenever it resizes. */
export const useLabelClip = () => {
  const ref = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const element = ref.current;
    if (!element || typeof ResizeObserver === "undefined") {
      return;
    }
    const clip = () => {
      const path = getLabelPath(element.offsetWidth, element.offsetHeight);
      element.style.clipPath = `path("${path}")`;
    };
    clip();
    const observer = new ResizeObserver(clip);
    observer.observe(element);
    return () => {
      observer.disconnect();
    };
  }, []);
  return ref;
};

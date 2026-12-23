import type { Size } from "./time-machine";

/**
 * The widths earlier portfolios are laid out at. A page's layout follows its
 * width and not its height, so a page held to one of these widths, and scaled
 * into its window, is the screenshot taken at that width
 * (`tools/capture-time-machine.ts`) to the pixel. Laid out at the window's
 * own width, whatever that was, it moved as it took the screenshot's place.
 * Each is a quarter wider than the last: nothing is scaled by over an eighth.
 */
export const PAGE_WIDTHS = [1120, 1360, 1720, 2200] as const;
/** The screenshots' shape: taller than any window, which crops them. */
export const PAGE_ASPECT = 1.6;

export type PageWidth = (typeof PAGE_WIDTHS)[number];

export interface PageLayout {
  /** The page's own viewport, CSS px. */
  height: number;
  /** From the page's px to its window's. */
  scale: number;
  width: PageWidth;
}

/** How a page is laid out in a window, at the width nearest to it. */
export const getPageLayout = (window: Size): PageLayout => {
  const getStretch = (width: number) =>
    Math.abs(Math.log(window.width / width));
  let [width]: readonly PageWidth[] = PAGE_WIDTHS;
  for (const other of PAGE_WIDTHS) {
    if (getStretch(other) < getStretch(width)) {
      width = other;
    }
  }
  const scale = window.width / width;
  return { height: window.height / scale, scale, width };
};

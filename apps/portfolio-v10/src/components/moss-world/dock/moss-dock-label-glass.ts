import type { MossLabelGlass } from "../renderer/moss-renderer-types";

/**
 * The dock label's glass for the renderer to draw, or null while there is none
 * for it: no label, or one over the line under the screenshot (in a short
 * window). That line is the page's text, which only CSS glass can soften, so
 * there the label is told to be that (`data-over-text`).
 */
export const measureLabel = (
  dock: HTMLElement | null,
  screen: HTMLElement | null
): MossLabelGlass | null => {
  const el = dock?.querySelector<HTMLElement>("[data-moss-dock-label]");
  const opacity = Number(el?.style.opacity ?? 0);
  if (!el || opacity === 0) {
    return null;
  }
  const { height, left: x, top: y, width } = el.getBoundingClientRect();
  const line = screen
    ?.querySelector("[data-moss-line]")
    ?.getBoundingClientRect();
  const isOverText =
    line !== undefined && y < line.bottom && y + height > line.top;
  el.toggleAttribute("data-over-text", isOverText);
  return isOverText ? null : { height, opacity, width, x, y };
};

import { type RefObject, useEffect, useState } from "react";

import type { App, Version } from "@/lib/catalog";
import { cameFrom } from "@/lib/navigation";
import { shownAt } from "@/lib/releases";

/**
 * The release an app's history was opened from ("View history" on a release's page), to light up
 * in its grid at `ref`; the column is scrolled to it, marked `data-origin` there.
 */
export function useOrigin(
  ref: RefObject<HTMLElement | null>,
  app: App,
  versions: Version[]
) {
  // Read once for each app shown: another chosen in the sidebar was not opened from a release.
  const [from, setFrom] = useState(() => ({ app, key: cameFrom() }));
  if (from.app !== app) setFrom({ app, key: cameFrom() });
  const origin = from.key && shownAt(app, versions, from.key);
  useEffect(() => {
    const grid = ref.current;
    if (!origin || !grid) return;
    const show = () => {
      const cell = grid.querySelector("[data-origin]");
      const column = grid.closest("[data-slot=scroll-area-viewport]");
      if (!cell || !column) return;
      const c = cell.getBoundingClientRect(),
        box = column.getBoundingClientRect();
      column.scrollTop += c.top + c.height / 2 - (box.top + box.height / 2);
    };
    // Once the grid is laid out, and again as it settles into its columns; then it is left alone.
    const watch = new ResizeObserver(show);
    watch.observe(grid);
    const settled = setTimeout(() => watch.disconnect(), 400);
    return () => {
      clearTimeout(settled);
      watch.disconnect();
    };
  }, [ref, app, origin]);
  return origin;
}

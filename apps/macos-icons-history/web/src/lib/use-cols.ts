import { type RefObject, useEffect, useState } from "react";

import { minCell } from "@/lib/runs";

/** How many cells a row of the grid at `ref` holds, at its width (see minCell). */
export function useCols(ref: RefObject<HTMLElement | null>) {
  const [cols, setCols] = useState(6);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) =>
      setCols(
        Math.max(
          1,
          Math.floor(e.contentRect.width / minCell(e.contentRect.width))
        )
      )
    );
    ro.observe(el);
    return () => ro.disconnect();
  }, [ref]);
  return cols;
}

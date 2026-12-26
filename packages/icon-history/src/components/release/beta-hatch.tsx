import { useLayoutEffect, useRef } from "react";

import type { Version } from "../../lib/catalog.ts";

// A beta's columns in a cell are hatched, as a technical drawing marks what isn't final: one
// stretch for each run of them, so the lines carry on across merged columns. Laid under the
// cell's contents (the cell isolates it) and clipped to its rounded corners. Each stretch's tiles
// start from the grid's corner, so the lines of neighbouring cells meet. Beside a release in the same
// cell, with no border between them, the lines fade out over half a column.
const FADE = 0.5;
const fadeOf = (span: number, before: boolean, after: boolean) => {
  if (!before && !after) return undefined;
  const share = (FADE / span) * 100;
  return `linear-gradient(to right, ${before ? "transparent" : "#000"}, #000 ${share}%, #000 ${100 - share}%, ${after ? "transparent" : "#000"})`;
};

export function BetaHatch({ versions }: { versions: Version[] }) {
  const stretches: { from: number; span: number }[] = [];
  versions.forEach((v, i) => {
    if (v.of === undefined) return;
    const last = stretches.at(-1);
    if (last && last.from + last.span === i) last.span++;
    else stretches.push({ from: i, span: 1 });
  });
  const ref = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const box = ref.current,
      grid = box?.closest("ul");
    if (!box || !grid) return;
    const place = () => {
      const g = grid.getBoundingClientRect();
      for (const el of box.children as HTMLCollectionOf<HTMLElement>) {
        const r = el.getBoundingClientRect();
        el.style.backgroundPosition = `${g.left - r.left}px ${g.top - r.top}px`;
      }
    };
    place();
    const watch = new ResizeObserver(place);
    watch.observe(grid);
    return () => watch.disconnect();
  }, [versions]);
  if (!stretches.length) return null;
  return (
    <div
      ref={ref}
      aria-hidden
      className="pointer-events-none absolute inset-0 -z-10 grid overflow-hidden rounded-[inherit]"
      style={{
        gridTemplateColumns: `repeat(${versions.length}, minmax(0, 1fr))`,
      }}
    >
      {stretches.map((s) => (
        <div
          key={s.from}
          className="hatch"
          style={{
            gridColumn: `${s.from + 1} / span ${s.span}`,
            maskImage: fadeOf(
              s.span,
              s.from > 0,
              s.from + s.span < versions.length
            ),
          }}
        />
      ))}
    </div>
  );
}

import { type RefObject, useLayoutEffect, useRef, useState } from "react";

import { SectionLabel } from "@/components/sidebar/section-label";
import { HEADING } from "@/components/sidebar/use-heading-fade";
import type { Version } from "@/lib/catalog";
import type { Section } from "@/lib/tree";

// The drawer's sticky heading. On frosted glass a heading has no colour to hide the rows under it
// with, so the list itself fades out there, its own heading with it, and this shows that heading's
// text over the gap. Only the text: the heading underneath is what is pressed, focused and read.
export function PinnedHeading({
  groups,
  isOpen,
  listRef,
  versions,
}: {
  groups: Section[];
  isOpen: (name: string) => boolean;
  listRef: RefObject<HTMLDivElement | null>;
  versions: Version[];
}) {
  const label = useRef<HTMLDivElement>(null);
  const [name, setName] = useState("");

  useLayoutEffect(() => {
    const view = listRef.current;
    const list = view?.querySelector("ul");
    if (!view || !list) return;
    const place = () => {
      const { top } = view.getBoundingClientRect();
      const headings = [
        ...list.querySelectorAll<HTMLElement>("[data-section]"),
      ];
      // The last section that has come up into the heading's place.
      const pinned =
        headings.findLast(
          (h) =>
            h.parentElement!.getBoundingClientRect().top <= top + HEADING / 2
        ) ?? headings[0];
      for (const h of headings) h.toggleAttribute("data-pinned", h === pinned);
      setName(pinned?.dataset.section ?? "");
      // Pulled past its top, the list takes its heading along.
      const pull = Math.max(0, list.getBoundingClientRect().top - top);
      if (label.current) label.current.style.translate = `0 ${pull}px`;
    };
    place();
    view.addEventListener("scroll", place, { passive: true });
    const sized = new ResizeObserver(place); // a fold, a search, another release
    sized.observe(list);
    return () => {
      view.removeEventListener("scroll", place);
      sized.disconnect();
    };
  }, [groups, listRef]);

  const g = groups.find((x) => x.name === name) ?? groups[0];
  if (!g) return null;
  return (
    <div
      ref={label}
      aria-hidden
      className="pointer-events-none absolute inset-x-0 top-0 ps-3 pe-6 pt-3 pb-1 font-semibold text-neutral-500 group-has-[[data-pinned]:focus-visible]/list:text-blue-600"
    >
      <div
        key={g.name}
        className="flex items-center gap-1 transition-opacity duration-150 starting:opacity-0"
      >
        <SectionLabel g={g} open={isOpen(g.name)} versions={versions} />
      </div>
    </div>
  );
}

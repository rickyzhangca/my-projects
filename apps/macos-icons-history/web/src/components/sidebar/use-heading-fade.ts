import { type RefObject, useLayoutEffect } from "react";

/** A section heading's height, px: AppList keeps the list's fade this far down. */
export const HEADING = 35;
/** The longest fade, px (index.css, --fade): more hidden than that changes nothing. */
const FADE = 28;

// How far the list fades below its sticky heading (--fade-top): by what is hidden there, not by how
// far the whole list has scrolled. With a section shut, or just scrolled past, nothing is, and the
// heading that comes next is as crisp as any.
export function useHeadingFade(
  listRef: RefObject<HTMLDivElement | null>,
  narrow: boolean,
  groups: unknown
) {
  useLayoutEffect(() => {
    const view = listRef.current;
    const list = view?.querySelector("ul");
    if (!view || !list) return;
    let set = -1;
    const place = () => {
      const line = view.getBoundingClientRect().top + HEADING;
      let hidden = 0;
      for (const h of list.querySelectorAll("[data-section]")) {
        const fold = h.nextElementSibling;
        const rows = fold?.firstElementChild;
        if (!fold || !rows) continue;
        // (The rows' own top: while a section shuts they are held above its box, see Fold.)
        const above = line - rows.getBoundingClientRect().top;
        const below = fold.getBoundingClientRect().bottom - line;
        hidden = Math.max(hidden, Math.min(above, below));
        // In the drawer the next heading goes under the line too, until it takes the place itself.
        const next = line - h.parentElement!.getBoundingClientRect().top;
        if (narrow && next < HEADING / 2) hidden = Math.max(hidden, next);
      }
      hidden = Math.min(hidden, FADE);
      if (hidden === set) return;
      set = hidden;
      view.style.setProperty("--fade-top", `${hidden}px`);
    };
    place();
    view.addEventListener("scroll", place, { passive: true });
    const sized = new ResizeObserver(place); // each frame of a fold, a search, another release
    sized.observe(list);
    return () => {
      view.removeEventListener("scroll", place);
      sized.disconnect();
    };
  }, [groups, listRef, narrow]);
}

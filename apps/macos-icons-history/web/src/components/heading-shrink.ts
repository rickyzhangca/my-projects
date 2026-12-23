import { type RefObject, useEffect, useRef } from "react";

// How the page's heading grows compact as its column scrolls: from FULL px tall with a 96 px icon
// and a 30 px title to COMPACT px with a 40 px icon and an 18 px title. On a phone it starts LIFT px
// down, under the sidebar button, and rises beside it as it shrinks. The heading is laid out once,
// full, and only its parts move: each is transformed (translated, and the icon and title scaled)
// along a scroll timeline on the column, so the browser moves them in step with the scroll, off
// the main thread, with no layout or text re-rendering per frame. Without scroll timelines, the
// same animations are seeked from a scroll listener instead.
export const COMPACT = 68;
const ICON = 96,
  ICON_COMPACT = 40,
  GAP = 20,
  GAP_COMPACT = 14,
  TITLE = 30,
  TITLE_COMPACT = 18,
  LEADING = 1.2,
  LABEL = 16, // the label's line height (text-xs)
  SPACE = 4, // between title and label
  SPACE_COMPACT = 2;

export const sizes = (narrow: boolean) => {
  const full = narrow ? 128 : 160,
    lift = narrow ? 52 : 0;
  return {
    full,
    lift,
    pad: narrow ? 16 : 32,
    padCompact: narrow ? 64 : 32,
    shrink: full + lift - COMPACT,
  };
};

// Where each part ends up when compact, as a transform (from its top left corner) from where it
// lies when full, both measured from the column's top.
const targets = (narrow: boolean, hasIcon: boolean) => {
  const { full, lift, pad, padCompact } = sizes(narrow);
  const mid = lift + full / 2;
  const textTop = mid - (TITLE * LEADING + SPACE + LABEL) / 2;
  const textTopCompact =
    (COMPACT - (TITLE_COMPACT * LEADING + SPACE_COMPACT + LABEL)) / 2;
  // The text moves left as the icon beside it shrinks.
  const beside = hasIcon ? ICON_COMPACT + GAP_COMPACT - (ICON + GAP) : 0;
  const x = padCompact - pad + beside;
  return {
    img: `translate(${padCompact - pad}px, ${(COMPACT - ICON_COMPACT) / 2 - (mid - ICON / 2)}px) scale(${ICON_COMPACT / ICON})`,
    h2: `translate(${x}px, ${textTopCompact - textTop}px) scale(${TITLE_COMPACT / TITLE})`,
    p: `translate(${x}px, ${textTopCompact + TITLE_COMPACT * LEADING + SPACE_COMPACT - (textTop + TITLE * LEADING + SPACE)}px)`,
  };
};

/** Shrinks the heading with the column beside it (its parent's scroll area), and returns the column. */
export function useShrink(
  heading: RefObject<HTMLDivElement | null>,
  narrow: boolean,
  hasIcon: boolean
) {
  const column = useRef<HTMLElement | null>(null);
  useEffect(() => {
    const box = heading.current?.parentElement;
    const scroller = box?.querySelector<HTMLElement>(
      "[data-slot=scroll-area-viewport]"
    );
    if (!heading.current || !box || !scroller) return;
    column.current = scroller;
    const { shrink } = sizes(narrow);
    // The column's mask hides what passes above the compact heading, and starts fading it only
    // once the heading is compact (see scroll-fade-under).
    box.style.setProperty("--fade-from", `${COMPACT}px`);
    box.style.setProperty("--fade-after", `${shrink}px`);

    const to = targets(narrow, hasIcon);
    const parts = (["img", "h2", "p"] as const).flatMap((tag) => {
      const el = heading.current?.querySelector(tag);
      return el ? [[el, to[tag]] as const] : [];
    });
    const animate = (options: KeyframeAnimationOptions) =>
      parts.map(([el, transform]) =>
        el.animate([{ transform: "none" }, { transform }], {
          fill: "both",
          ...options,
        })
      );

    if ("ScrollTimeline" in window) {
      const timeline = new ScrollTimeline({ source: scroller, axis: "block" });
      const running = animate({
        timeline,
        rangeStart: "0px",
        rangeEnd: `${shrink}px`,
      });
      return () => {
        for (const a of running) a.cancel();
      };
    }
    const seeked = animate({ duration: 1 });
    const update = () => {
      const t = Math.min(1, Math.max(0, scroller.scrollTop / shrink));
      for (const a of seeked) {
        a.pause();
        a.currentTime = t;
      }
    };
    update();
    scroller.addEventListener("scroll", update, { passive: true });
    return () => {
      scroller.removeEventListener("scroll", update);
      for (const a of seeked) a.cancel();
    };
  }, [heading, narrow, hasIcon]);
  return column;
}

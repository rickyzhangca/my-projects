import {
  type CSSProperties,
  type WheelEvent,
  memo,
  useEffect,
  useRef,
} from "react";

import { IconImage } from "@/components/release/icon-image";
import type { Icon } from "@/lib/catalog";

// The page's heading (an app's, or a release's), over the top of the main column (outside its scroller, so a pull past the
// column's ends leaves it still). As the column scrolls it grows compact (--t: 0 full, 1 compact,
// written from the scroll position): from FULL px tall with a 96 px icon to 68 px with a 40 px
// icon. On a phone it starts LIFT px down, under the sidebar button, and rises beside it as it
// shrinks. The column keeps LIFT + FULL px clear for it at the top (see App), and is masked out
// above the heading's lower edge and faded in below it (scroll-fade-under, --fade-from), so the
// heading needs no backing of its own: its lower edge falls one pixel per pixel scrolled, keeping
// to the grid's top, then the grid slides away under it. It takes no pointer, so a wheel over it
// scrolls the column beneath, except on its two lines of text, which can be selected and pass
// their wheel on to the column.
const COMPACT = 68;
const sizes = (narrow: boolean) => {
  const full = narrow ? 128 : 160,
    lift = narrow ? 52 : 0;
  return { full, lift, shrink: full + lift - COMPACT };
};
const styleOf = (narrow: boolean) => {
  const { full, lift } = sizes(narrow);
  return {
    top: `calc(${lift}px * (1 - var(--t, 0)))`,
    height: `calc(${full}px - ${full - COMPACT}px * var(--t, 0))`,
    gap: "calc(20px - 6px * var(--t, 0))",
    paddingLeft: narrow ? "calc(16px + 48px * var(--t, 0))" : undefined,
  } as CSSProperties;
};

export const Heading = memo(function Heading({
  icon,
  title,
  label,
  mono = false,
  narrow,
}: {
  icon?: Icon;
  title: string;
  /** The line under the title: an app's bundle IDs (`mono`), a release's codename and apps. */
  label: string;
  mono?: boolean;
  narrow: boolean;
}) {
  const heading = useRef<HTMLDivElement>(null);
  const column = useRef<HTMLElement | null>(null);
  // How far the heading has shrunk, from the column's scroll, written to the element holding both
  // (the heading reads --t, the column's mask --fade-from).
  useEffect(() => {
    const box = heading.current?.parentElement;
    const scroller = box?.querySelector<HTMLElement>(
      "[data-slot=scroll-area-viewport]"
    );
    if (!box || !scroller) return;
    column.current = scroller;
    const { full, lift, shrink } = sizes(narrow);
    const update = () => {
      const t = Math.min(1, Math.max(0, scroller.scrollTop / shrink));
      box.style.setProperty("--t", t.toFixed(4));
      box.style.setProperty(
        "--fade-from",
        `${(full + lift - shrink * t).toFixed(1)}px`
      );
    };
    update();
    scroller.addEventListener("scroll", update, { passive: true });
    return () => scroller.removeEventListener("scroll", update);
  }, [narrow]);
  // A wheel over the text scrolls the column as it would anywhere else on the heading.
  const passWheel = (e: WheelEvent) => {
    const unit = e.deltaMode === 1 ? 16 : 1; // lines (Firefox), not pixels
    column.current?.scrollBy({ left: e.deltaX * unit, top: e.deltaY * unit });
  };
  const text = "pointer-events-auto w-fit max-w-full truncate select-text";
  return (
    <div
      ref={heading}
      style={styleOf(narrow)}
      className="pointer-events-none absolute right-2.5 left-0 z-20 flex items-center px-8 max-md:pr-4"
    >
      {icon && (
        <IconImage
          icon={icon}
          name={title}
          className="size-[calc(96px-56px*var(--t,0))] shrink-0"
        />
      )}
      <div className="min-w-0 flex-1">
        <h2
          onWheel={passWheel}
          className={`${text} text-[calc(30px-12px*var(--t,0))] leading-[1.2] font-semibold tracking-tight`}
        >
          {title}
        </h2>
        <p
          onWheel={passWheel}
          className={`${text} mt-[calc(4px-2px*var(--t,0))] text-xs text-neutral-500 ${mono ? "font-mono" : ""}`}
        >
          {label}
        </p>
      </div>
    </div>
  );
});

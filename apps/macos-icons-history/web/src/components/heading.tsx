import { type CSSProperties, memo, useEffect, useRef } from "react";

import { IconImage } from "@/components/release/icon-image";
import { type Version, KIND_NOTE, type App } from "@/lib/catalog";
import { latestIcon } from "@/lib/tree";

// The app's heading, over the top of the main column (outside its scroller, so a pull past the
// column's ends leaves it still). As the column scrolls it grows compact (--t: 0 full, 1 compact,
// written from the scroll position): from FULL px tall with a 96 px icon to 68 px with a 40 px
// icon. On a phone it starts LIFT px down, under the sidebar button, and rises beside it as it
// shrinks. The column keeps LIFT + FULL px clear for it at the top (see App), and is masked out
// above the heading's lower edge and faded in below it (scroll-fade-under, --fade-from), so the
// heading needs no backing of its own: its lower edge falls one pixel per pixel scrolled, keeping
// to the grid's top, then the grid slides away under it. It takes no pointer: a wheel over it
// scrolls the column beneath.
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
  app,
  versions,
  narrow,
}: {
  app: App;
  versions: Version[];
  narrow: boolean;
}) {
  const icon = latestIcon(app, versions);
  const ids = [app.bundleId, ...(app.aliases ?? [])];
  const heading = useRef<HTMLDivElement>(null);
  // How far the heading has shrunk, from the column's scroll, written to the element holding both
  // (the heading reads --t, the column's mask --fade-from).
  useEffect(() => {
    const box = heading.current?.parentElement;
    const scroller = box?.querySelector<HTMLElement>(
      "[data-slot=scroll-area-viewport]"
    );
    if (!box || !scroller) return;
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
  const label = app.kind ? KIND_NOTE[app.kind] : ids.join(", ");
  return (
    <div
      ref={heading}
      style={styleOf(narrow)}
      className="pointer-events-none absolute right-2.5 left-0 z-20 flex items-center px-8 max-md:pr-4"
    >
      {icon && (
        <IconImage
          icon={icon}
          name={app.name}
          className="size-[calc(96px-56px*var(--t,0))] shrink-0"
        />
      )}
      <div className="min-w-0 flex-1">
        <h2 className="truncate text-[calc(30px-12px*var(--t,0))] leading-[1.2] font-semibold tracking-tight">
          {app.name}
        </h2>
        <p className="mt-[calc(4px-2px*var(--t,0))] truncate font-mono text-xs text-neutral-500">
          {label}
        </p>
      </div>
    </div>
  );
});

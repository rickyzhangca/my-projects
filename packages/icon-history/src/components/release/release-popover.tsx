import {
  GlassPopupAnchor,
  GlassPopupContext,
  useGlassPopup,
} from "@my-projects/liquid-glass/glass-popup";
import { Popover, PopoverTrigger } from "@ui-sdk/react/popover";
import { type ReactNode, useRef, useState } from "react";

import type { Version, App } from "../../lib/catalog.ts";
import { rangeLabel } from "../../lib/runs.ts";
import { useSite } from "../../lib/use-site.ts";
import {
  EDGE,
  EDGE_MORPH,
  GLASS_MORPH,
  panelWidth,
  SLIDE,
} from "./popover-tune.ts";
import { ReleaseCard } from "./release-card.tsx";

// A run's details (`children`), in a glass popover that the clicked icon becomes.
//
// The popover's control is a box laid over that icon, of its size and corners, so the card grows out
// of the icon itself rather than out of the whole cell. Tuned for this (GLASS_MORPH): the card's big
// icon (data-glass-hero) lies exactly over the grid's icon while the card is the icon's size and
// rides it out to its place, so the icon itself grows into the card and the card draws back into it,
// ending as the icon. The card keeps the icon's rounded-square corners all the way to its own; it
// fades in as it leaves the icon and out as it lands, and the rest of the contents fade with it.
//
// Placed beside a zero-width anchor at the clicked column, so the card is centred on that icon
// (kept inside the main column) with its top on the cell's top; when the room below is short it
// slides up rather than scroll, and scrolls only when the window can't hold it. In a merged cell,
// pressing another of its icons while the card is open slides the card over to it (SLIDE).

export function ReleasePopover({
  app,
  run,
  wide = false,
  children,
}: {
  app: App;
  run: Version[];
  wide?: boolean; // two icons in it: a wider card
  children: ReactNode;
}) {
  const glass = useGlassPopup({
    opening: "morph",
    from: "top",
    tempo: "quick",
    morph: useSite().edgeToEdge ? EDGE_MORPH : GLASS_MORPH,
  });
  // The glass is there only while the cell is pointed at, focused or open: the engine goes over
  // every glass on the page at each move of the mouse, and a release's page has close to 200 cells.
  const [armed, setArmed] = useState(false);
  const busy = useRef(false); // open, or still closing
  const arm = () => setArmed(true);
  const disarm = () => {
    if (!busy.current && !trigger.current?.matches(":hover, :focus"))
      setArmed(false);
  };
  const trigger = useRef<HTMLButtonElement>(null);
  const host = useRef<HTMLSpanElement>(null);
  const col = useRef(0);
  const open = useRef(false);
  // Set by a press on another icon of the open card's cell: that press moves the card, not closes it.
  const moving = useRef(false);
  // The slide under way: the card's offset from its place when it began (px), its speed then, and when.
  const slide = useRef({ x: 0, v: 0, at: 0 });
  // Where the slide is now: x(t) = (x0 + (v0 + ωx0)t)e^(−ωt), and its speed.
  const slideNow = () => {
    const { x, v, at } = slide.current;
    if (!x && !v) return { x: 0, v: 0 };
    const t = (performance.now() - at) / 1000;
    const b = v + SLIDE * x;
    const e = Math.exp(-SLIDE * t);
    const now = { x: (x + b * t) * e, v: (b - SLIDE * (x + b * t)) * e };
    if (Math.abs(now.x) < 0.05 && Math.abs(now.v) < 1) {
      slide.current = { x: 0, v: 0, at: 0 };
      return { x: 0, v: 0 };
    }
    return now;
  };
  // How many of the run's icons this cell shows: a run that wraps is cut into a cell per row.
  const cols = () =>
    trigger.current?.parentElement?.querySelectorAll(
      ":scope > div:first-child > div"
    ).length || 1;
  // Where the card's left edge goes for a column, kept within the main column (clear of the sidebar) and the window.
  const placeOf = (c: number) => {
    const r = trigger.current?.getBoundingClientRect() ?? new DOMRect();
    const w = r.width / cols();
    const card = panelWidth(wide);
    const left =
      trigger.current?.closest("main")?.getBoundingClientRect().left ?? 0;
    return Math.min(
      Math.max(r.left + w * (c + 0.5) - card / 2, left + EDGE),
      innerWidth - EDGE - card
    );
  };
  // A zero-width line where the card's left edge goes, as tall as the cell. Popover reads it again on
  // every frame, so the card follows the page, and the slide, as they move.
  const [anchor] = useState(() => ({
    getBoundingClientRect() {
      const r = trigger.current?.getBoundingClientRect() ?? new DOMRect();
      return new DOMRect(
        placeOf(col.current) + slideNow().x,
        r.top,
        0,
        r.height
      );
    },
  }));
  // Lays the control over the icon of the column pressed (or the first, from the keyboard).
  const aim = (clientX?: number) => {
    const t = trigger.current;
    const h = host.current;
    if (!t || !h) return;
    const r = t.getBoundingClientRect();
    const next =
      clientX === undefined
        ? 0
        : Math.min(
            cols() - 1,
            Math.max(0, Math.floor(((clientX - r.left) / r.width) * cols()))
          );
    // Another icon of the open card's cell: the card slides over to it from wherever it is now.
    moving.current = open.current && next !== col.current;
    if (moving.current) {
      const now = slideNow();
      slide.current = {
        x: now.x + placeOf(col.current) - placeOf(next),
        v: now.v,
        at: performance.now(),
      };
    } else if (open.current) return;
    col.current = next;
    const img = t.parentElement?.querySelectorAll<HTMLImageElement>(
      ":scope > div:first-child img"
    )[next];
    const i =
      img?.getBoundingClientRect() ??
      new DOMRect(r.left + r.width / 2 - 48, r.top + 12, 96, 96);
    h.style.left = `${i.left - r.left}px`;
    h.style.top = `${i.top - r.top}px`;
    h.style.width = `${i.width}px`;
    h.style.height = `${i.height}px`;
    h.style.borderRadius = `${(i.width * 22) / 96}px`;
  };

  return (
    <GlassPopupContext.Provider value={glass}>
      <Popover
        onOpenChange={(next, details) => {
          if (!next && moving.current && details.reason === "trigger-press") {
            moving.current = false;
            return details.cancel();
          }
          moving.current = false;
          open.current = next;
          if (next) busy.current = true;
          if (!next) slide.current = { x: 0, v: 0, at: 0 };
        }}
        onOpenChangeComplete={(next) => {
          busy.current = next;
          if (!next) disarm();
        }}
      >
        <PopoverTrigger
          ref={trigger}
          aria-label={`${app.name}, ${rangeLabel(run)}`}
          onPointerEnter={arm}
          onPointerLeave={disarm}
          onFocus={arm}
          onBlur={disarm}
          onPointerDown={(e) => aim(e.clientX)}
          onKeyDown={(e) => {
            // (From the keyboard an open card closes: it never slides.)
            if ((e.key === "Enter" || e.key === " ") && !open.current) aim();
          }}
          className="absolute inset-0 cursor-pointer rounded-[inherit] outline-none focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:ring-inset"
        >
          <span
            ref={host}
            aria-hidden
            className="pointer-events-none absolute top-3 left-3 size-24 rounded-[22px] [&>canvas]:invisible"
          >
            {armed && <GlassPopupAnchor popup={glass} />}
          </span>
        </PopoverTrigger>
        <ReleaseCard glass={glass} anchor={anchor} wide={wide}>
          {children}
        </ReleaseCard>
      </Popover>
    </GlassPopupContext.Provider>
  );
}

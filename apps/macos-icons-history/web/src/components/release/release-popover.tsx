import { Popover, PopoverContent, PopoverTrigger } from "@ui-sdk/react/popover";
import { useRef, useState } from "react";

import {
  GlassPopupAnchor,
  GlassPopupContext,
  GlassPopupSurface,
  useGlassPopup,
} from "@/components/icon-popover/glass-popup";
import { Detail } from "@/components/release/detail";
import {
  PANEL_W,
  EDGE,
  GLASS_MORPH,
  SLIDE,
} from "@/components/release/popover-tune";
import { ScrollArea } from "@/components/ui/scroll-area";
import type { Version, App } from "@/lib/catalog";
import { rangeLabel } from "@/lib/runs";

// A run's details, in a frosted popover that the clicked icon becomes.
//
// The popover's control is a box laid over that icon, of its size and corners, so the card grows out
// of the icon itself rather than out of the whole cell. Tuned for this (GLASS_MORPH, and the fork in
// components/icon-popover): the card's big icon (data-glass-hero) lies exactly over the grid's icon
// while the card is the icon's size and rides it out to its place, so the icon itself grows into the
// card and the card draws back into it, ending as the icon. The card keeps the icon's rounded-square
// corners all the way to its own and is frosted, not glass; it fades in as it leaves the icon and out
// as it lands, and the rest of the contents fade with it.
//
// Placed beside a zero-width anchor at the clicked column, so the card is centred on that icon
// (kept inside the main column) with its top on the cell's top; when the room below is short it
// slides up rather than scroll, and scrolls only when the window can't hold it. In a merged cell,
// pressing another of its icons while the card is open slides the card over to it (SLIDE).

export function ReleasePopover({ app, run }: { app: App; run: Version[] }) {
  const glass = useGlassPopup({
    opening: "morph",
    from: "top",
    tempo: "quick",
    morph: GLASS_MORPH,
  });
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
    const left =
      trigger.current?.closest("main")?.getBoundingClientRect().left ?? 0;
    return Math.min(
      Math.max(r.left + w * (c + 0.5) - PANEL_W / 2, left + EDGE),
      innerWidth - EDGE - PANEL_W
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
          if (!next) slide.current = { x: 0, v: 0, at: 0 };
        }}
      >
        <PopoverTrigger
          ref={trigger}
          aria-label={`${app.name}, ${rangeLabel(run)}`}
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
            <GlassPopupAnchor popup={glass} />
          </span>
        </PopoverTrigger>
        <PopoverContent
          anchor={anchor}
          side="right"
          align="start"
          sideOffset={0}
          collisionPadding={EDGE}
          data-glass-popup=""
          data-glass-skip=""
          className="group/glass z-50 flex max-h-(--available-height) w-80 max-w-[calc(100vw-1rem)] flex-col rounded-[26px] p-2 text-[15px] text-neutral-900 outline-none data-[glass-tone=dark]:text-white"
        >
          <GlassPopupSurface popup={glass} />
          <GlassPopupContext.Provider value={null}>
            <div data-glass-list="" className="flex min-h-0 flex-1 flex-col">
              <ScrollArea
                className="flex min-h-0 flex-1 flex-col"
                viewportClassName="min-h-0 flex-1"
              >
                {/* Everything but the hero fades with the card's content; the hero is the icon itself. */}
                <div className="flex flex-col gap-3 p-2 [&>:not([data-hero-box])]:opacity-(--glass-out)">
                  <Detail app={app} run={run} />
                </div>
              </ScrollArea>
            </div>
          </GlassPopupContext.Provider>
        </PopoverContent>
      </Popover>
    </GlassPopupContext.Provider>
  );
}

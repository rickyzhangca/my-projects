import {
  type GlassPopup,
  GlassPopupContext,
  GlassPopupSurface,
} from "@my-projects/liquid-glass/glass-popup";
import { PopoverContent } from "@ui-sdk/react/popover";
import type { ReactNode } from "react";

import { EDGE } from "@/components/release/popover-tune";
import { ScrollArea } from "@/components/ui/scroll-area";

/** The card a release popover opens: its frosted surface, and its contents, scrolled when too tall. */
export function ReleaseCard({
  glass,
  anchor,
  wide,
  children,
}: {
  glass: GlassPopup;
  anchor: { getBoundingClientRect: () => DOMRect };
  wide: boolean;
  children: ReactNode;
}) {
  return (
    <PopoverContent
      anchor={anchor}
      side="right"
      align="start"
      sideOffset={0}
      collisionPadding={EDGE}
      data-glass-popup=""
      data-glass-skip=""
      className={`group/glass rounded-smooth-26 z-50 flex max-h-(--available-height) max-w-[calc(100vw-1.5rem)] flex-col p-2 text-[15px] text-neutral-900 outline-none data-[glass-tone=dark]:text-white ${wide ? "w-120" : "w-80"}`}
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
              {children}
            </div>
          </ScrollArea>
        </div>
      </GlassPopupContext.Provider>
    </PopoverContent>
  );
}

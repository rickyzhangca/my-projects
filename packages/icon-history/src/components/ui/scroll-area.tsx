// shadcn/ui's Scroll Area, Base UI flavour (registry: base-nova/scroll-area). Changes from the
// registry copy: `viewportRef` and `viewportClassName`, for callers that scroll the viewport
// themselves or lay out inside it, and the thumb's and ring's colours in plain Tailwind (this
// project has no shadcn theme tokens), and the scrollbar's orientation styles keyed to the
// `data-orientation` Base UI sets (the registry's `data-vertical:` variant matched nothing here,
// leaving a 2 px bar). The bar shows only while the area is hovered or scrolled (Base UI's
// `data-hovering` / `data-scrolling`), and `scrollbarClassName` places it.
import { ScrollArea as ScrollAreaPrimitive } from "@base-ui/react/scroll-area";
import type * as React from "react";

import { cn } from "../../lib/utils.ts";

function ScrollArea({
  className,
  children,
  viewportRef,
  viewportClassName,
  scrollbarClassName,
  ...props
}: ScrollAreaPrimitive.Root.Props & {
  viewportRef?: React.Ref<HTMLDivElement>;
  viewportClassName?: string;
  scrollbarClassName?: string;
}) {
  return (
    <ScrollAreaPrimitive.Root
      data-slot="scroll-area"
      className={cn("relative", className)}
      {...props}
    >
      <ScrollAreaPrimitive.Viewport
        ref={viewportRef}
        data-slot="scroll-area-viewport"
        className={cn(
          "size-full rounded-[inherit] transition-[color,box-shadow] outline-none focus-visible:ring-[3px] focus-visible:ring-blue-500/50 focus-visible:outline-1",
          viewportClassName
        )}
      >
        {/* Watched for its height: without it the fades and the bar's thumb keep their old measure when
            the content grows or shrinks. (No wider than the view, so that long names are cut short.) */}
        <ScrollAreaPrimitive.Content style={{ minWidth: 0 }}>
          {children}
        </ScrollAreaPrimitive.Content>
      </ScrollAreaPrimitive.Viewport>
      <ScrollBar className={scrollbarClassName} />
      <ScrollAreaPrimitive.Corner />
    </ScrollAreaPrimitive.Root>
  );
}

function ScrollBar({
  className,
  orientation = "vertical",
  ...props
}: ScrollAreaPrimitive.Scrollbar.Props) {
  return (
    <ScrollAreaPrimitive.Scrollbar
      data-slot="scroll-area-scrollbar"
      data-orientation={orientation}
      orientation={orientation}
      className={cn(
        "flex touch-none p-px opacity-0 transition-opacity duration-300 select-none data-hovering:opacity-100 data-hovering:duration-100 data-scrolling:opacity-100 data-scrolling:duration-100 data-[orientation=horizontal]:h-2.5 data-[orientation=horizontal]:flex-col data-[orientation=horizontal]:border-t data-[orientation=horizontal]:border-t-transparent data-[orientation=vertical]:h-full data-[orientation=vertical]:w-2.5 data-[orientation=vertical]:border-l data-[orientation=vertical]:border-l-transparent",
        className
      )}
      {...props}
    >
      <ScrollAreaPrimitive.Thumb
        data-slot="scroll-area-thumb"
        className="relative flex-1 rounded-full bg-black/15"
      />
    </ScrollAreaPrimitive.Scrollbar>
  );
}

export { ScrollArea, ScrollBar };

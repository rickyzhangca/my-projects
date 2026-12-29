import { ScrollArea as Base } from "@base-ui/react/scroll-area";
import { useEffect, useRef, useState } from "react";

import { tw } from "@/utils";

import type { PartProps } from "../popup";

/** Scrolls sideways, with the mouse wheel too. */
export const ScrollArea = ({
  className,
  children,
  alwaysShowBar = false,
  ...props
}: PartProps<typeof Base.Root> & {
  /** Shows the bar without hovering when there is more to see. */
  alwaysShowBar?: boolean;
}) => {
  const viewportRef = useRef<HTMLDivElement>(null);
  const [isOverflowing, setIsOverflowing] = useState(false);

  useEffect(() => {
    const viewport = viewportRef.current;
    if (!viewport) {
      return;
    }
    const checkOverflow = () => {
      setIsOverflowing(viewport.scrollWidth > viewport.clientWidth);
    };
    const onWheel = (event: WheelEvent) => {
      if (
        event.deltaY === 0 ||
        event.deltaX !== 0 ||
        viewport.scrollWidth <= viewport.clientWidth
      ) {
        return;
      }
      event.preventDefault();
      event.stopPropagation();
      viewport.scrollLeft += event.deltaY;
    };

    const observer = new ResizeObserver(checkOverflow);
    observer.observe(viewport);
    for (const child of viewport.children) {
      observer.observe(child);
    }
    viewport.addEventListener("wheel", onWheel, { passive: false });
    return () => {
      observer.disconnect();
      viewport.removeEventListener("wheel", onWheel);
    };
  }, []);

  return (
    <Base.Root
      className={tw(
        "relative overflow-hidden",
        isOverflowing && "h-full pt-2",
        className
      )}
      {...props}
    >
      <Base.Viewport
        ref={viewportRef}
        className="h-full w-full rounded-[inherit] outline-none"
      >
        <Base.Content>{children}</Base.Content>
      </Base.Viewport>
      <Base.Scrollbar
        orientation="horizontal"
        className={tw(
          "flex h-2.5 touch-none flex-col border-t border-t-transparent p-px select-none",
          !alwaysShowBar &&
            "opacity-0 transition-opacity data-hovering:opacity-100 data-scrolling:opacity-100"
        )}
        onClick={(event) => {
          event.stopPropagation();
        }}
      >
        <Base.Thumb className="bg-steel-400 relative flex-1 rounded-full" />
      </Base.Scrollbar>
    </Base.Root>
  );
};

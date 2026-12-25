import type { MouseEvent, RefObject, SyntheticEvent } from "react";
import { useRef } from "react";

import { getMossDockSlot } from "@/lib/moss/moss-dock";
import type { MossProject } from "@/lib/moss/moss-project";
import {
  MOSS_DOCK_GAP,
  MOSS_DOCK_HEIGHT,
  MOSS_DOCK_ICON,
  MOSS_DOCK_PAD,
  MOSS_DOCK_RADIUS,
} from "@/lib/moss/moss-screen-layout";
import { tw } from "@/lib/utils";

import { MossDockLabel } from "./moss-dock-label";
import { useDockPointer } from "./moss-dock-pointer";
import { useMossOrder } from "./moss-order";

interface MossDockProps {
  activeIndex: number;
  dockRef?: RefObject<HTMLElement | null>;
  /** Without WebGPU the dock's glass is CSS rather than the renderer's lens. */
  isFallback: boolean;
  onDockClick: (event: MouseEvent<HTMLButtonElement>) => void;
  onDockIntent: (event: SyntheticEvent<HTMLButtonElement>) => void;
  /** The dock changed size (magnification). */
  onLayoutChange?: (now: number) => void;
  projects: readonly MossProject[];
  visible: boolean;
}

/**
 * The app dock beside the Close button at the foot of the viewport, as tall
 * as it, with a light and a night icon for each project. Its glass is the renderer's lens 0, measured from this box, and it
 * magnifies under a mouse as far as it has room, scrolls sideways where even
 * its resting icons do not fit (`useDockScroll`), and lets its icons be dragged into another order, as
 * macOS's dock does (`useDockPointer`).
 */
export const MossDock = ({
  activeIndex,
  dockRef,
  isFallback,
  onDockClick,
  onDockIntent,
  onLayoutChange,
  projects,
  visible,
}: MossDockProps) => {
  const localRef = useRef<HTMLElement | null>(null);
  const ref = dockRef ?? localRef;
  const { handlers, label, labelRef, onScroll } = useDockPointer(
    ref,
    activeIndex,
    onLayoutChange
  );
  const order = useMossOrder();
  return (
    <nav
      aria-label="Fun projects dock"
      className={tw(
        // The most room it may take, beside Close or above it: read back as
        // its limit by `getDockRoom`.
        "group/dock relative flex max-w-[calc(100vw-100px)] shrink-0 transition-opacity duration-220 ease-out max-[710px]:max-w-[calc(100vw-32px)]",
        isFallback && "moss-hud-fallback glass-rim",
        !visible && "pointer-events-none opacity-0"
      )}
      data-moss-dock=""
      inert={!visible}
      ref={ref}
      {...handlers}
      style={{ borderRadius: MOSS_DOCK_RADIUS, height: MOSS_DOCK_HEIGHT }}
    >
      <MossDockLabel
        isFallback={isFallback}
        labelRef={labelRef}
        title={label === null ? undefined : projects[label]?.title}
      />
      <div
        className="hide-scrollbar flex min-w-0 touch-pan-x items-end rounded-[inherit] select-none [-webkit-touch-callout:none] group-data-scrolls/dock:overflow-x-auto group-data-scrolls/dock:overscroll-contain"
        data-moss-dock-scroller=""
        onScroll={onScroll}
        style={{
          // Each slot carries half a gap either side (`getMossDockSlot`).
          padding: `${MOSS_DOCK_PAD}px ${MOSS_DOCK_PAD - MOSS_DOCK_GAP / 2}px`,
        }}
      >
        {order.map((index) => {
          const item = projects[index];
          return (
            <button
              aria-current={index === activeIndex ? "true" : undefined}
              aria-label={item.title}
              className="group relative flex shrink-0 cursor-pointer touch-none group-data-scrolls/dock:touch-pan-x focus-visible:outline-none data-carried:cursor-default"
              data-moss-dock-item={index}
              key={item.id}
              onClick={onDockClick}
              onFocus={onDockIntent}
              onPointerEnter={onDockIntent}
              style={getMossDockSlot(1)}
              type="button"
            >
              <span
                // The icons' own corners are ~26% of a side at any magnification.
                className="block h-full w-full overflow-hidden rounded-[26.3%] shadow-[0_2px_6px_rgba(0,0,0,0.22)] transition-transform duration-150 group-active:not-group-data-carried:scale-(--glass-press-scale)"
              >
                <img
                  alt=""
                  draggable={false}
                  // White icons glare in the night sky at full brightness.
                  className="h-full w-full object-cover dark:brightness-78"
                  height={MOSS_DOCK_ICON}
                  src={item.icon}
                  width={MOSS_DOCK_ICON}
                />
              </span>
            </button>
          );
        })}
      </div>
    </nav>
  );
};

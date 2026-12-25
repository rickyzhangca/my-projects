import {
  getDockMagnification,
  getMossDockPeak,
  getMossDockSlot,
} from "@/lib/moss/moss-dock";
import {
  type DockShown,
  getDockRests,
  MOSS_DOCK_SLOT,
} from "@/lib/moss/moss-dock-drag";
import {
  getMossDockWidth,
  MOSS_DOCK_GAP,
  MOSS_DOCK_ICON,
  MOSS_DOCK_PAD,
} from "@/lib/moss/moss-screen-layout";

import type { DockGap } from "./moss-dock-carry";
import { getDockRoom, getDockScroller } from "./moss-dock-scroll";

/** Per-second easing: near 1:1 tracking (~26ms), a softer settle (~45ms). */
const TRACK_RATE = 38;
const SETTLE_RATE = 22;
const SETTLED = 0.0005;
/** From the dock's edge to its first slot. */
const EDGE = MOSS_DOCK_PAD - MOSS_DOCK_GAP / 2;

interface DockLayoutInput {
  dock: HTMLElement;
  dt: number;
  /** Room held open for an icon in the hand, before each icon and the end. */
  gaps: DockGap[];
  /** The icons in the dock, without one in the hand. */
  icons: readonly HTMLElement[];
  /** The pointer that magnifies them, or null to let them rest. */
  pointerX: number | null;
}

/**
 * Grows the icons around the pointer, pushing their neighbours apart so the
 * dock widens, as far as the window has room for. Where even the resting icons
 * do not fit, they keep their size and the dock scrolls. A gap held open grows as the icon it is for would. Distances
 * are taken from resting places, so the growth never chases itself.
 */
export const createDockLayout = () => {
  const scales = new WeakMap<HTMLElement, number>();
  const getScale = (icon: HTMLElement) => scales.get(icon) ?? 1;

  const layOut = ({ dock, dt, gaps, icons, pointerX }: DockLayoutInput) => {
    const box = dock.getBoundingClientRect();
    // The dock stays centred, whatever its width.
    const middle = box.left + box.width / 2;
    const room = getDockRoom(dock);
    // An icon in the hand counts: it has a gap in the dock to go back to.
    const count = gaps.length || icons.length;
    const peak = getMossDockPeak(count, room);
    const isScrolling = getMossDockWidth(count) > room;
    const scrolled = getDockScroller(dock)?.scrollLeft ?? 0;
    dock.toggleAttribute("data-scrolls", isScrolling);
    const rests = getDockRests(
      icons.length,
      gaps.map(({ open }) => open.value)
    );
    const first =
      middle -
      getMossDockWidth(rests.total) / 2 +
      MOSS_DOCK_PAD +
      MOSS_DOCK_ICON / 2;
    const rate = pointerX === null ? SETTLE_RATE : TRACK_RATE;
    const ease = 1 - Math.exp(-rate * dt);
    let isMoving = false;
    const grow = (scale: number, place: number) => {
      const target =
        pointerX === null
          ? 1
          : getDockMagnification(
              Math.abs(pointerX - first - place * MOSS_DOCK_SLOT),
              peak
            );
      if (Math.abs(target - scale) < SETTLED) {
        return target;
      }
      isMoving = true;
      return scale + (target - scale) * ease;
    };

    const shownGaps: number[] = [];
    let width = EDGE;
    const openGap = (index: number) => {
      const gap = gaps[index];
      if (!gap) {
        return 0;
      }
      gap.scale = grow(gap.scale, rests.gaps[index]);
      const opened = getMossDockSlot(gap.scale).width * gap.open.value;
      shownGaps.push(width + opened / 2);
      width += opened;
      return opened;
    };
    icons.forEach((icon, index) => {
      icon.style.marginLeft = `${openGap(index).toFixed(2)}px`;
      const scale = grow(getScale(icon), rests.icons[index]);
      scales.set(icon, scale);
      const slot = getMossDockSlot(scale);
      icon.style.width = `${slot.width.toFixed(2)}px`;
      icon.style.height = `${slot.height.toFixed(2)}px`;
      icon.style.paddingInline = `${slot.paddingInline.toFixed(2)}px`;
      icon.style.marginRight = "0";
      width += slot.width;
    });
    const end = openGap(icons.length);
    icons.at(-1)?.style.setProperty("margin-right", `${end.toFixed(2)}px`);
    width += EDGE;

    const pane = isScrolling ? Math.min(width, room) : width;
    const left = middle - pane / 2;
    const start = left - (isScrolling ? Math.min(scrolled, width - pane) : 0);
    const shown: DockShown = {
      bottom: box.bottom,
      bounds: [middle - room / 2, middle + room / 2],
      gaps: shownGaps.map((x) => start + x),
      left,
      middle: isScrolling ? start + getMossDockWidth(count) / 2 : middle,
      peak,
      top: box.top,
    };
    return { isMoving, shown };
  };

  return {
    getScale,
    layOut,
    setScale: (icon: HTMLElement, scale: number) => scales.set(icon, scale),
  };
};

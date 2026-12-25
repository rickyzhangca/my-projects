import {
  type DockShown,
  getDockPlace,
  type Point,
  type Spring,
  stepSpring,
} from "@/lib/moss/moss-dock-drag";
import { MOSS_DOCK_ICON, MOSS_DOCK_PAD } from "@/lib/moss/moss-screen-layout";

/** Icons make room unhurriedly, in about 0.4s; one put down lands in 0.25s. */
const PART_RATE = 13;
const LAND_RATE = 20;
const NEAR_PX = 0.3;
const NEAR_OPEN = 0.005;

/** Room for the icon in the hand: how far it has opened, and how large. */
export interface DockGap {
  open: Spring;
  scale: number;
}

interface DockGrip {
  button: HTMLElement;
  /** Where the pointer holds the icon, in icon sizes from its centre. */
  grab: Point;
  /** The icon's magnification, which it keeps in the hand. */
  scale: number;
}

interface Carry extends DockGrip {
  held: boolean;
  origin: number;
  /** The gap it would land in; null while it is clear of the dock. */
  place: number | null;
  pointer: Point;
  size: Spring;
  x: Spring;
  y: Spring;
}

const CARRIED = ["position", "left", "top", "z-index", "transform"];

const still = (value: number): Spring => ({ value, velocity: 0 });

/**
 * An icon in the hand, as macOS's dock carries one: it stays under the
 * pointer where it was picked up, as large as it was, while the dock goes on
 * magnifying around a gap that follows it. Let go, it slides into
 * that gap. Pulled clear, the gap closes behind it, and it goes back where it
 * came from.
 */
export const createDockCarry = () => {
  let carry: Carry | null = null;
  let gaps: DockGap[] = [];

  /** Puts the icon back among the others, where its gap was. */
  const settle = () => {
    if (!carry) {
      return;
    }
    for (const name of CARRIED) {
      carry.button.style.removeProperty(name);
    }
    delete carry.button.dataset.carried;
    carry = null;
    gaps = [];
  };

  const lift = (grip: DockGrip, pointer: Point, origin: number, n: number) => {
    // Its gap starts as the slot it leaves, so nothing jumps.
    gaps = Array.from({ length: n }, (_, index) => ({
      open: still(index === origin ? 1 : 0),
      scale: grip.scale,
    }));
    carry = {
      ...grip,
      held: true,
      origin,
      place: origin,
      pointer,
      size: still(MOSS_DOCK_ICON * grip.scale),
      x: still(pointer.x),
      y: still(pointer.y),
    };
    grip.button.dataset.carried = "";
  };

  /** Lets go, and says which place the icon leaves and which it takes. */
  const drop = (isCancelled: boolean) => {
    if (!carry?.held) {
      return null;
    }
    const { origin } = carry;
    const to = isCancelled ? origin : (carry.place ?? origin);
    carry.held = false;
    carry.place = to;
    return { from: origin, to };
  };

  /** Opens the gap the icon is over and closes the rest. */
  const part = (dt: number) => {
    let isMoving = false;
    gaps.forEach((gap, index) => {
      const target = index === carry?.place ? 1 : 0;
      gap.open = stepSpring(gap.open, target, PART_RATE, dt);
      if (Math.abs(gap.open.value - target) < NEAR_OPEN) {
        gap.open = still(target);
      } else {
        isMoving = true;
      }
    });
    return isMoving;
  };

  const land = (icon: Carry, shown: DockShown, dt: number) => {
    const scale = gaps[icon.place ?? 0]?.scale ?? 1;
    const size = MOSS_DOCK_ICON * scale;
    const x = shown.gaps[icon.place ?? 0];
    const y = shown.bottom - MOSS_DOCK_PAD - size / 2;
    icon.x = stepSpring(icon.x, x, LAND_RATE, dt);
    icon.y = stepSpring(icon.y, y, LAND_RATE, dt);
    icon.size = stepSpring(icon.size, size, LAND_RATE, dt);
    const away = Math.hypot(icon.x.value - x, icon.y.value - y);
    return away < NEAR_PX && Math.abs(icon.size.value - size) < NEAR_PX
      ? { button: icon.button, scale }
      : null;
  };

  /** Moves the icon, over a dock just laid out. */
  const follow = (
    shown: DockShown,
    pointerX: number | null,
    dt: number,
    isParting: boolean
  ) => {
    if (!carry) {
      return { isMoving: false, landed: null };
    }
    const { button, grab, held, place, pointer } = carry;
    if (held) {
      carry.x = still(pointer.x - grab.x * carry.size.value);
      carry.y = still(pointer.y - grab.y * carry.size.value);
      const center = { x: carry.x.value, y: carry.y.value };
      carry.place = getDockPlace(center, shown, {
        count: gaps.length,
        current: place,
        pointerX,
      });
    } else {
      const landed = land(carry, shown, dt);
      if (landed && !isParting) {
        settle();
        return { isMoving: false, landed };
      }
    }
    const size = carry.size.value;
    const x = carry.x.value - shown.left - size / 2;
    const y = carry.y.value - shown.top - size / 2;
    Object.assign(button.style, {
      height: `${size.toFixed(2)}px`,
      left: "0",
      margin: "0",
      paddingInline: "0",
      position: "absolute",
      top: "0",
      transform: `translate(${x.toFixed(2)}px, ${y.toFixed(2)}px)`,
      width: `${size.toFixed(2)}px`,
      zIndex: "10",
    });
    return { isMoving: !held || carry.place !== place, landed: null };
  };

  return {
    drop,
    follow,
    /** The icon in the air, which is not laid out with the rest. */
    getButton: () => carry?.button ?? null,
    getGaps: () => gaps,
    /** Where it is held over the dock, or null. */
    getHeldX: () =>
      carry?.held && carry.place !== null ? carry.pointer.x : null,
    /** Held too far off for the dock to answer to it. */
    isClear: () => carry?.held === true && carry.place === null,
    isHeld: () => carry?.held ?? false,
    lift,
    move: (pointer: Point) => {
      if (carry?.held) {
        carry.pointer = pointer;
      }
    },
    part,
    settle,
  };
};

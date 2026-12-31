import { ease } from "../space.ts";
import {
  getLens,
  getPlaneTransform,
  type Lens,
} from "../time-machine/time-machine-projection.ts";
import type { Point, Size } from "../time-machine/time-machine.ts";

/**
 * The camera over the desk leaning in on the toy car as it charges: a little
 * closer, and just starting to tilt up the way it will go. A click carries on
 * from there (the time machine's journey), so the move never comes from
 * nowhere; letting go eases it back.
 */
const PITCH = 0.085;
const ZOOM = 0.07;
/** How far it moves over to the car; more would show past the desk's edge. */
const SHIFT = 0.5;

let charge = 0;
let car: Point = { x: 0, y: 0 };
let content: HTMLElement | null = null;
/** The time machine has taken the desk over, lean and all. */
let isHeld = false;

export const getLeanLens = (
  viewport: Size,
  { x, y }: Point,
  charged: number
): Lens => {
  const lean = ease(0, 1, charged);
  const zoom = 1 + ZOOM * lean;
  const shift = (1 - 1 / zoom) * SHIFT;
  const middle = { x: viewport.width / 2, y: viewport.height / 2 };
  return getLens(viewport, {
    pitch: -PITCH * lean,
    scale: zoom,
    x: middle.x + (x - middle.x) * shift,
    y: middle.y + (y - middle.y) * shift,
    yaw: 0,
  });
};

const write = () => {
  if (!content) {
    return;
  }
  if (charge <= 0) {
    content.style.transform = "";
    content.style.transformOrigin = "";
    content = null;
    return;
  }
  const viewport = {
    height: content.clientHeight,
    width: content.clientWidth,
  };
  content.style.transformOrigin = "0 0";
  content.style.transform = getPlaneTransform(
    viewport,
    getLeanLens(viewport, car, charge),
    { x: 0, y: 0 }
  );
};

/** Leans in as far as the car in `button` is charged, 0 to 1. */
export const leanDesk = (button: HTMLElement | null, charged: number) => {
  if (isHeld || charged === charge) {
    return;
  }
  if (!content && button) {
    content = button.closest<HTMLElement>(".react-transform-wrapper");
    const box = button.getBoundingClientRect();
    car = { x: box.x + box.width / 2, y: box.y + box.height / 2 };
  }
  charge = charged;
  write();
};

/** The desk as it leans on the page now, if it does, and how it is seen. */
export const getDeskLean = () => {
  if (!content || charge <= 0) {
    return null;
  }
  const viewport = {
    height: content.clientHeight,
    width: content.clientWidth,
  };
  return { content, lens: getLeanLens(viewport, car, charge), viewport };
};

/** Hands the lean over: the desk itself lies flat until it is let go. */
export const holdDeskLean = () => {
  isHeld = true;
  const held = charge;
  charge = 0;
  write();
  charge = held;
};

/** The camera has taken it from there. */
export const dropDeskLean = () => {
  charge = 0;
};

export const releaseDeskLean = () => {
  charge = 0;
  isHeld = false;
};

/** How far the desk held for the time machine still leans, if it does. */
export const getHeldLean = (viewport: Size) =>
  isHeld && charge > 0
    ? { charge, lens: getLeanLens(viewport, car, charge) }
    : null;

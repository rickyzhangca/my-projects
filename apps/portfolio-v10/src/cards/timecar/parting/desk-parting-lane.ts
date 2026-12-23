import { ARRIVE_PX, LEAVE_PX } from "@/components/time-machine/journey/track";
import type { LaneWay } from "@/lib/desk/desk-lane";

/** A box on the desk, px from the corner of the car's own. */
export interface LaneBox {
  bottom: number;
  left: number;
  right: number;
  top: number;
}

/** Room left on either side of the car. */
const GAP = 14;
/** What only just reaches the car's own box, its nose or tail, is clear. */
const TOUCH = 10;
const TURN = { max: 5, min: 1.6 };
const FULL_TURN = Math.PI / 180;

/**
 * Where a box must go for the car to drive off to the left as far as its
 * slice, or to come home from the right into its spot, or null if it is not
 * in the way: across the lane by the shorter way, turning a little about
 * where it was pushed.
 */
export const getPartingMove = (
  box: LaneBox,
  width: number,
  height: number,
  way: LaneWay
) => {
  const [front, back] =
    way === "out"
      ? [width / 2 - LEAVE_PX, width - TOUCH]
      : [TOUCH, width / 2 + ARRIVE_PX];
  const isInWay =
    box.left < back &&
    box.right > front &&
    box.top < height + GAP / 2 &&
    box.bottom > -GAP / 2;
  if (!isInWay) {
    return null;
  }
  const halfWidth = (box.right - box.left) / 2;
  const up = box.bottom + GAP;
  const down = height + GAP - box.top;
  const side = up <= down ? -1 : 1;
  // Pushed off centre, it turns: the nearer end of it goes further.
  const offCentre = (width / 2 - (box.left + box.right) / 2) / width;
  const lean = Math.min(1, Math.max(-1, offCentre * 1.4)) || 0;
  const angle =
    side *
    (Math.sign(lean) || 1) *
    (TURN.min + (TURN.max - TURN.min) * Math.abs(lean));
  const corner = Math.sin(Math.abs(angle) * FULL_TURN) * halfWidth;
  return {
    isOnCar: box.left < width && box.right > 0,
    turn: angle,
    y: side * ((side < 0 ? up : down) + corner),
  };
};

import { wakeLamp } from "@/components/lighting/lamp/desk-lamp";
import { getLanePose, type LaneItem } from "@/lib/desk/desk-lane";
import { poseDeskItem } from "@/lib/desk/desk-pose";
import { mix } from "@/lib/math";
import { getRumble } from "@/lib/rumble";

interface Pose {
  turn: number;
  y: number;
}

/** One item in the car's way, on its way out of it or back. */
export interface PartedItem extends Pick<
  LaneItem,
  "left" | "origin" | "right" | "root"
> {
  from: Pose;
  isOnCar: boolean;
  /** How long it has been on its way back, 0 to 1, and what is left of it. */
  since: number;
  still: number;
  to: Pose;
}

/** Sliding back it stops as anything let go on a desk does. */
const BACK_POWER = 2.4;

export const setSince = (item: PartedItem, since: number) => {
  item.since = Math.min(1, since);
  item.still = (1 - item.since) ** BACK_POWER;
};

/** Leaves it `still` of its way from home, and on from there. */
export const setStill = (item: PartedItem, still: number) => {
  item.still = still;
  item.since = 1 - still ** (1 / BACK_POWER);
};

/** Where it is, thrown `out` (0 to 1) and with that much of its way left. */
export const getPose = (
  { from, still, to }: PartedItem,
  out: number
): Pose => ({
  turn: mix(from.turn, to.turn, out) * still,
  y: mix(from.y, to.y, out) * still,
});

export const writeItems = (
  items: readonly PartedItem[],
  out: number,
  now: number,
  strength: number
) => {
  for (const [index, item] of items.entries()) {
    const { turn, y } = getPose(item, out);
    // It rattles before it goes, each in its own time.
    const rattle = getRumble(
      now + index * 613,
      strength * (1 - out * item.still) * 1.5
    );
    poseDeskItem(
      item.root,
      getLanePose(item.origin, turn + rattle.turn, {
        x: rattle.x,
        y: y + rattle.y,
      })
    );
  }
  wakeLamp();
};

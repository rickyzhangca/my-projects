import type { Point } from "../time-machine/time-machine";
import type { DeskPose } from "./desk-pose";

/** Leaving, the car drives off ahead; coming home, it comes from behind. */
export type LaneWay = "home" | "out";

/** An item lying where the toy car drives, and how it stands aside. */
export interface LaneItem {
  /** Its ends along the lane, photo px from the front of the car's box. */
  left: number;
  right: number;
  /** What it turns about, px from its own corner. */
  origin: Point;
  /** How far aside it is, 0 to 1. */
  out: number;
  root: HTMLElement;
  /** Fully aside it has turned this much, degrees, and moved so far, px. */
  turn: number;
  y: number;
}

/**
 * What is in the car's way, lent to the time machine while its 3D car drives
 * there: that knows when the car has passed, and can run it all back.
 */
interface DeskLane {
  /** Lends the items on this way; until `release` only `out` moves them. */
  hold: (way: LaneWay) => readonly LaneItem[];
  /** Takes them back as they are, to bring home what is still aside. */
  release: () => void;
}

let lane: DeskLane | null = null;

export const offerDeskLane = (next: DeskLane) => {
  lane = next;
  return () => {
    if (lane === next) {
      lane = null;
    }
  };
};

export const getDeskLane = () => lane;

export const getLanePose = (
  origin: Point,
  turn: number,
  { x, y }: Point
): DeskPose => ({
  origin: `${origin.x}px ${origin.y}px`,
  transform: `translate(${x.toFixed(2)}px, ${y.toFixed(2)}px) rotate(${turn.toFixed(3)}deg)`,
});

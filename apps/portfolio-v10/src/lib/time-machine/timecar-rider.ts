import type { Rect } from "./time-machine";

/**
 * The toy car on the desk, as the time machine needs it to take it along:
 * the card offers it before it opens the time machine, whose 3D car then
 * takes over from the photo, and hands it back where it stood.
 */
export interface TimecarRider {
  /** Its photo's box now, client px. */
  getBox: () => Rect;
  /** The 3D car has moved off with the photo's picture: the card is empty. */
  onBoarded: () => void;
  /** The 3D car has stopped in its spot: the desk paints its ice from here. */
  onParked: () => void;
  /** It never left: the journey was run back to its start. */
  onRewound: () => void;
  /**
   * How much of the desk's own car shows, 0 to 1: it lies under the 3D one,
   * which wears its picture, until the camera tilts and the two part.
   */
  setShown: (share: number) => void;
}

let rider: TimecarRider | null = null;

export const offerTimecar = (next: TimecarRider | null) => {
  rider = next;
};

export const getTimecar = () => rider;

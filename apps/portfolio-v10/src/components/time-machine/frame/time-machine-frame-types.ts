import type { Point, Rect, Size } from "@/lib/time-machine/time-machine";
import type {
  Lens,
  TurnedCamera,
} from "@/lib/time-machine/time-machine-projection";

import type { useTimeMachineState } from "../time-machine-state";

export type FrameEnv = Pick<
  ReturnType<typeof useTimeMachineState>,
  | "buttonsRef"
  | "camera"
  | "closeButtonRef"
  | "closeIconRef"
  | "closeRef"
  | "depthLeftRef"
  | "depthRightRef"
  | "geometry"
  | "glassScene"
  | "journeyRef"
  | "labelsRef"
  | "lifts"
  | "newerRef"
  | "olderRef"
  | "pushFrom"
  | "reducedMotion"
  | "rimsRef"
  | "shadowsRef"
  | "veilsRef"
  | "viewport"
  | "windowsRef"
> & { canvas: HTMLElement | null };

interface WindowLift {
  grow: number;
  light: number;
  place: (point: Point) => Point;
}

export interface FrameValues {
  /** Labels and buttons: 1 once the camera faces the row. */
  chrome: number;
  crop: number;
  from: number;
  /** How far a window has sunk into the dark: 0 when squarely faced. */
  getFade: (index: number, rect: Rect) => number;
  /** Whether the camera is over the desk, in another world than the row. */
  isOverDesk: boolean;
  lens: Lens;
  getLift: (index: number, origin: Point, size: Size) => WindowLift;
  motionShare: number;
  opened: number;
  /**
   * An element's transform: `origin` is its corner in the world, `flat`
   * where the lift has put that corner on screen, and `grow` the lift's.
   */
  place: (origin: Point, flat: Point, grow: number) => string;
  push: number;
  radius: number;
  scale: number;
  timelineLight: number;
  view: TurnedCamera;
}

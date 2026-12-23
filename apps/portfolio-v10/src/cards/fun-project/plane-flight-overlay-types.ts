import type { RefObject } from "react";

import type { PaperPlaneVariant } from "@/lib/origami/origami-plane";
import type {
  FlightFramePose,
  LocalPlanePose,
  ScreenPoint,
} from "@/lib/plane/plane-flight";

export type PlaneFlightMode = "takeoff" | "landing";

/** One frame of a flight. */
export interface FlightStep {
  /** The desk plane's centre on the screen. */
  anchor: ScreenPoint;
  /** 1 on the desk, under its lamp and its cards' shadows; 0 in the air. */
  deskBlend: number;
  done: boolean;
  /** Bound for the desk, or on it, rather than gone into the sky. */
  landed: boolean;
  pose: FlightFramePose;
  /** 1 in Moss World's sky light, 0 in the desk's. */
  skyLight: number;
}

export interface PlaneFlightOverlayProps {
  /** Initial resting/hover pose snapshot when takeoff begins. */
  initialPose?: LocalPlanePose;
  mode: PlaneFlightMode;
  /** Called right after the overlay paints its first frame so the desk card can hide cleanly. */
  onAttached?: () => void;
  /** `landed` once the plane is back on the desk. */
  onComplete: (landed: boolean) => void;
  /** Desk plane element (`[data-paper-plane]`) used to measure exact resting center. */
  originRef: RefObject<HTMLElement | null>;
  /** Optional handle to the portal root for synchronous same-frame handoff hiding. */
  overlayRootRef?: RefObject<HTMLDivElement | null>;
  /** How hard the plane was thrown, 0 to 1. */
  power?: number;
  /** Canvas scale at takeoff/landing so the flying plane matches the desk 1:1. */
  scale: number;
  /** Initial screen center captured right before takeoff begins. */
  startPoint: ScreenPoint;
  /** True when WebGPU desk lighting is active (uses the shared 3D GPU mesh). */
  useGpu: boolean;
  /** Active origami variant (`arrowhead` or `basic-dart`). */
  variant: PaperPlaneVariant;
}

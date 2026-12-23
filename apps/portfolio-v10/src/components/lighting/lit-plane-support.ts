import type { RefObject } from "react";

import type { PaperPlaneVariant } from "@/lib/origami-plane";
import { type LocalPlanePose, REST_ROLL_RAD } from "@/lib/plane-flight";

export interface PlaneInteractionState {
  /** True from the instant takeoff starts until landing finishes back on the desk. */
  away: boolean;
  /** Optional head start (seconds) so nudged blockers part before the plane rises. */
  hoverDelaySec?: number;
  /** Seconds the plane has been held down, drawing back for the throw. */
  chargeSec?: number;
  hovered: boolean;
  /** Snapshot of the live eased pose read on click so flight starts seamlessly. */
  livePose: LocalPlanePose;
  pressedPose: LocalPlanePose | null;
  /** Freeze the desk surface until the flight overlay has painted its first frame. */
  takeoffPose: LocalPlanePose | null;
}

export interface LitPaperPlaneProps {
  interactionRef: RefObject<PlaneInteractionState>;
  /** Fired whenever the unfold -> flat sheet -> refold morph starts or settles. */
  onMorphChange?: (morphing: boolean) => void;
  onReady: () => void;
  /** Fired right after a visible (`!away`) desk frame is submitted to WebGPU. */
  onSettledOnDesk?: () => void;
  /** Target origami model selected in the Playground's Variants tab. */
  variant: PaperPlaneVariant;
  /** Bumped whenever interactionRef changes so the lamp loop wakes immediately. */
  wakeSignal: number;
}

/** Room around the plane for its 3D shadow and elevated hover lift, in local px. */
export const PLANE_SHADOW_MARGIN = 264;
/** Room around the plane for the paper itself, open flat or hovering. */
export const PLANE_BODY_MARGIN = 72;
/** The shadow's backing pixels per local px: it is one soft 192 px tile. */
export const PLANE_SHADOW_SCALE = 0.5;
export const PLANE_PERSPECTIVE = 1000;
/** Subtle south-of-zenith eye offset so resting contact stays tight with zero gap. */
export const PLANE_EYE_OFFSET_Y = 38;

/**
 * Real-time unfold -> brief flat-sheet beat -> refold timings (seconds). The
 * Arrowhead has twice the folds: in the dart's time its nose turned over within
 * three frames and seemed to pop out of the paper.
 */
export const UNFOLD_DURATION_S: Record<PaperPlaneVariant, number> = {
  arrowhead: 1.6,
  "basic-dart": 1.05,
};
export const FLAT_HOLD_S = 0.08;
export const REFOLD_DURATION_S: Record<PaperPlaneVariant, number> = {
  arrowhead: 1.7,
  "basic-dart": 1.15,
};

export const clamp01 = (v: number): number => Math.min(1, Math.max(0, v));
export const smoothstep01 = (t: number): number => {
  const x = clamp01(t);
  return x * x * (3 - 2 * x);
};

/** How the sheet lies while it is folded or unfolded, 0 flat to 1 finished. */
export const foldingPose = (foldProgress: number): LocalPlanePose => {
  // Flat steps (0..0.50) happen level on the desk; as the fuselage folds
  // in half (0.50..1.00), lean naturally onto its side (like real hands
  // creasing the body against the desk) so it never turns razor edge-on!
  const sideLeanMix = smoothstep01((foldProgress - 0.46) / 0.4);
  const settleMix = smoothstep01((foldProgress - 0.82) / 0.18);
  return {
    glide: 0,
    lift: (1 - settleMix) * 8,
    opacity: 1,
    pitch: 0.06 * Math.sin(foldProgress * Math.PI),
    roll: REST_ROLL_RAD * (1.18 * sideLeanMix - 0.18 * settleMix),
    shadowOpacity: 0.94 + 0.06 * settleMix,
  };
};

export const prefersReducedMotion = (): boolean =>
  typeof window !== "undefined" &&
  typeof window.matchMedia === "function" &&
  window.matchMedia("(prefers-reduced-motion: reduce)").matches;

export const posesDiffer = (a: LocalPlanePose, b: LocalPlanePose): boolean =>
  a.lift !== b.lift ||
  a.glide !== b.glide ||
  a.pitch !== b.pitch ||
  a.roll !== b.roll ||
  a.opacity !== b.opacity ||
  a.shadowOpacity !== b.shadowOpacity;

/** A canvas `margin` larger than the card on every side, and its pixels. */
export const viewAround = (
  { height, width }: { height: number; width: number },
  margin: number,
  pixelScale: number
) => ({
  pixelHeight: Math.round((height + margin * 2) * pixelScale),
  pixelWidth: Math.round((width + margin * 2) * pixelScale),
  viewport: {
    height: height + margin * 2,
    width: width + margin * 2,
    x: -margin,
    y: -margin,
  },
});

const canvasStyle = (margin: number) => ({
  height: `calc(100% + ${margin * 2}px)`,
  left: -margin,
  top: -margin,
  width: `calc(100% + ${margin * 2}px)`,
});
export const BODY_STYLE = canvasStyle(PLANE_BODY_MARGIN);
export const SHADOW_STYLE = canvasStyle(PLANE_SHADOW_MARGIN);

import type { MutableRefObject, RefObject } from "react";

import { clamp01 } from "@/lib/math";
import type { PaperPlaneVariant } from "@/lib/origami/origami-plane";
import {
  getChargedPose,
  getChargePower,
  type LocalPlanePose,
  REST_LOCAL_POSE,
  sampleHoverChargePose,
  stepLocalPlanePose,
} from "@/lib/plane/plane-flight";

import { wakeLamp } from "../lamp/desk-lamp";
import {
  FLAT_HOLD_S,
  foldingPose,
  type PlaneInteractionState,
  posesDiffer,
  prefersReducedMotion,
  REFOLD_DURATION_S,
  UNFOLD_DURATION_S,
} from "./lit-plane-support";

/**
 * The plane's live pose and its unfold -> refold state machine. Its fields
 * are read every frame by the surface's draw and receiver height.
 */
export const createPlaneMotion = (
  interactionRef: RefObject<PlaneInteractionState>,
  targetVariantRef: MutableRefObject<PaperPlaneVariant>,
  onMorphChange?: (morphing: boolean) => void
) => {
  let pose: LocalPlanePose = REST_LOCAL_POSE;
  let hoverAgeSec = 0;
  let wasHovered = false;
  let wasMorphing = false;

  // Live unfold -> refold state machine.
  let activeVariant: PaperPlaneVariant = targetVariantRef.current;
  let foldProgress = 1;
  let morphPhase: "idle" | "unfolding" | "flat-hold" | "refolding" = "idle";
  let flatHoldElapsed = 0;

  const notifyMorph = () => {
    const morphing = morphPhase !== "idle";
    if (morphing !== wasMorphing) {
      wasMorphing = morphing;
      onMorphChange?.(morphing);
    }
  };

  const step = (elapsed: number) => {
    const dt = Math.min(Math.max(elapsed, 0), 0.05);
    const state = interactionRef.current;
    const desired = targetVariantRef.current;

    if (state.away) {
      hoverAgeSec = 0;
      wasHovered = false;
      activeVariant = desired;
      foldProgress = 1;
      morphPhase = "idle";
      notifyMorph();
      pose = REST_LOCAL_POSE;
      state.livePose = pose;
      return [0, 0, 0, 0, 0, 0, 1, activeVariant === "arrowhead" ? 1 : 0, 1];
    }

    // Detect variant change -> initiate real-time unfold -> flat sheet -> refold!
    if (desired !== activeVariant) {
      if (prefersReducedMotion()) {
        activeVariant = desired;
        foldProgress = 1;
        morphPhase = "idle";
      } else if (morphPhase === "idle" || morphPhase === "refolding") {
        morphPhase = "unfolding";
      }
    }

    if (morphPhase !== "idle") {
      hoverAgeSec = 0;
      wasHovered = false;
      if (morphPhase === "unfolding") {
        foldProgress = clamp01(
          foldProgress - dt / UNFOLD_DURATION_S[activeVariant]
        );
        if (foldProgress <= 0) {
          foldProgress = 0;
          activeVariant = desired;
          flatHoldElapsed = 0;
          morphPhase = "flat-hold";
        }
      } else if (morphPhase === "flat-hold") {
        activeVariant = desired;
        flatHoldElapsed += dt;
        if (flatHoldElapsed >= FLAT_HOLD_S) {
          morphPhase = "refolding";
        }
      } else if (morphPhase === "refolding") {
        if (desired === activeVariant) {
          foldProgress = clamp01(
            foldProgress + dt / REFOLD_DURATION_S[activeVariant]
          );
          if (foldProgress >= 1) {
            foldProgress = 1;
            morphPhase = "idle";
          }
        } else {
          morphPhase = "unfolding";
        }
      }

      notifyMorph();

      pose = stepLocalPlanePose(pose, foldingPose(foldProgress), dt, 14);
      state.livePose = pose;
      wakeLamp();

      return [
        pose.lift,
        pose.glide,
        pose.pitch,
        pose.roll,
        pose.opacity,
        pose.shadowOpacity,
        0,
        activeVariant === "arrowhead" ? 1 : 0,
        foldProgress,
      ];
    }

    notifyMorph();

    let target = REST_LOCAL_POSE;
    let easeRate = 12;
    if (state.takeoffPose) {
      target = state.takeoffPose;
    } else if (state.pressedPose) {
      state.chargeSec = (state.chargeSec ?? 0) + dt;
      target = getChargedPose(state.pressedPose, state.chargeSec);
      easeRate = 18;
      if (getChargePower(state.chargeSec) < 1) {
        wakeLamp();
      }
    } else if (state.hovered) {
      if (!wasHovered) {
        wasHovered = true;
        hoverAgeSec = -(state.hoverDelaySec ?? 0);
      }
      hoverAgeSec += dt;
      target = sampleHoverChargePose(Math.max(0, hoverAgeSec));
      easeRate = 11;
      wakeLamp();
    } else {
      wasHovered = false;
      hoverAgeSec = 0;
      easeRate = 9.5;
    }

    pose = stepLocalPlanePose(pose, target, elapsed, easeRate);
    state.livePose = pose;
    if (posesDiffer(pose, target)) {
      wakeLamp();
    }

    return [
      pose.lift,
      pose.glide,
      pose.pitch,
      pose.roll,
      pose.opacity,
      pose.shadowOpacity,
      0,
      activeVariant === "arrowhead" ? 1 : 0,
      foldProgress,
    ];
  };

  return {
    get activeVariant() {
      return activeVariant;
    },
    get foldProgress() {
      return foldProgress;
    },
    get pose() {
      return pose;
    },
    step,
  };
};

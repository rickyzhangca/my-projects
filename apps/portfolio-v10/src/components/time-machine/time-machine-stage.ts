import { animate } from "motion/react";
import { useEffect, useLayoutEffect } from "react";

import { clampScroll } from "@/lib/time-machine/time-machine";

import { useTimeMachineFrameWriter } from "./frame/time-machine-frame-writer";
import {
  type CameraMove,
  getShot,
  playShot,
  springTo,
} from "./time-machine-camera-shot";
import {
  APPROACH_SCALE,
  CAMERA_KEYS,
  CAMERA_SPRING,
  LANDING_SCALE,
  ROOM_FADE_MS,
} from "./time-machine-constants";
import { getPose } from "./time-machine-helpers";
import type { useTimeMachineState } from "./time-machine-state";
import { startTravel } from "./time-machine-travel";
import type { TimeMachineProps } from "./time-machine-types";
import { useCanvasWindow } from "./use-canvas-window";

type Env = TimeMachineProps & ReturnType<typeof useTimeMachineState>;

export const useTimeMachineStage = (env: Env) => {
  const {
    camera,
    canvasWindow,
    closeProgressRef,
    deskColor,
    endShotRef,
    geometry,
    glideRef,
    journeyRef,
    onApproachingRef,
    onClosedRef,
    onLandingRef,
    openIndex,
    phase,
    pushFrom,
    reducedMotion,
    roomRef,
    scrollRef,
  } = env;
  useCanvasWindow(canvasWindow, deskColor);

  // Writes every element's place from the camera, once per frame.
  useTimeMachineFrameWriter(env);

  // The room deepens from flat cool charcoal into its vignette.
  useLayoutEffect(() => {
    roomRef.current?.animate([{ opacity: 0 }, { opacity: 1 }], {
      duration: reducedMotion ? 0 : ROOM_FADE_MS,
      easing: "ease-out",
    });
  }, [reducedMotion, roomRef]);

  // Flies the camera to the phase's pose.
  useEffect(() => {
    // Takes over from a glide along the row.
    glideRef.current = null;
    // The timeline keeps the last window pushed from, as its push eases out.
    let pushTarget = pushFrom.get();
    if (phase === "open") {
      pushTarget = openIndex;
    } else if (phase === "closing") {
      pushTarget = 0;
    }
    // Nothing is pushed yet: the windows can take the new side at once.
    let pushFromAnimation: ReturnType<typeof animate> | undefined;
    if (reducedMotion || camera.push.get() < 1e-3) {
      pushFrom.jump(pushTarget);
    } else {
      pushFromAnimation = animate(pushFrom, pushTarget, CAMERA_SPRING);
    }
    const pose = getPose(
      geometry,
      phase,
      openIndex,
      clampScroll(scrollRef.current, geometry.maxScroll)
    );
    const advanceClose = (scale: number) => {
      if (scale >= APPROACH_SCALE && closeProgressRef.current === null) {
        closeProgressRef.current = "approaching";
        onApproachingRef.current();
      }
      if (scale >= LANDING_SCALE && closeProgressRef.current !== "landed") {
        closeProgressRef.current = "landed";
        onLandingRef.current();
      }
    };
    if (reducedMotion) {
      for (const key of CAMERA_KEYS) {
        camera[key].jump(pose[key]);
      }
      if (phase === "closing") {
        advanceClose(pose.scale);
        onClosedRef.current();
      }
      return;
    }
    const travel = startTravel({
      camera,
      canvasWindow,
      geometry,
      journeyRef,
      onLanding: () => {
        closeProgressRef.current = "landed";
        onLandingRef.current();
      },
      phase,
      pose,
    });
    const shot = travel ? null : getShot(camera, phase);
    let move: CameraMove =
      travel ??
      (shot
        ? playShot(camera, shot, pose, geometry.step)
        : springTo(camera, pose));
    if (travel) {
      endShotRef.current = travel.hurry;
    } else if (shot && phase === "timeline") {
      endShotRef.current = (keepsScroll) => {
        endShotRef.current = null;
        move.stop();
        move = springTo(camera, pose, keepsScroll);
      };
      void move.finished.then(() => {
        endShotRef.current = null;
      });
    }
    let stopCloseProgress: (() => void) | undefined;
    let cancelled = false;
    if (travel && phase === "closing") {
      void travel.finished.then(() => {
        if (!cancelled) {
          onClosedRef.current();
        }
      });
    } else if (phase === "closing") {
      advanceClose(camera.scale.get());
      stopCloseProgress = camera.scale.on("change", advanceClose);
      void move.finished.then(() => {
        if (!cancelled) {
          advanceClose(pose.scale);
          onClosedRef.current();
        }
      });
    }
    return () => {
      cancelled = true;
      stopCloseProgress?.();
      pushFromAnimation?.stop();
      endShotRef.current = null;
      move.stop();
    };
  }, [
    camera,
    canvasWindow,
    closeProgressRef,
    endShotRef,
    geometry,
    glideRef,
    journeyRef,
    onApproachingRef,
    onClosedRef,
    onLandingRef,
    openIndex,
    phase,
    pushFrom,
    reducedMotion,
    scrollRef,
  ]);
};

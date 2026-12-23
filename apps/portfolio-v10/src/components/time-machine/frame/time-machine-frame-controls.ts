import { smoothstep } from "@/lib/math";
import { getWindowRect } from "@/lib/time-machine/time-machine";
import { toScreen } from "@/lib/time-machine/time-machine-camera";

import {
  CLOSE_PILL_HX,
  STEP_BUTTON_PX,
  TIMELINE_CONTROLS_GAP_PX,
} from "../time-machine-constants";
import { toTransform } from "../time-machine-helpers";
import type { FrameEnv, FrameValues } from "./time-machine-frame-types";

export const writeFrameControls = (env: FrameEnv, fv: FrameValues) => {
  const {
    closeButtonRef,
    closeIconRef,
    closeRef,
    geometry,
    glassScene,
    newerRef,
    olderRef,
    viewport,
  } = env;
  const { chrome, crop, opened, scale, view } = fv;
  // The controls hang from the bottom edge of the window in the middle
  // of the screen (the one centred on the timeline, the open one zoomed
  // in), so they move with the camera and nothing fades in from
  // nowhere. They do not travel in from the screen's edge: as the camera
  // comes to rest they gather where they belong, first as a bend in the light
  // (the glass's own strength), then with the icon coming into focus.
  const restingRect = getWindowRect(geometry, 0);
  const bottom = toScreen(viewport, view, {
    x: 0,
    y: restingRect.y + restingRect.height + (1 - crop) * geometry.bottomPadding,
  }).y;
  // Centred in the room below an open window.
  const roomGap = (geometry.bottomPadding - STEP_BUTTON_PX) / 2;
  // Level with the labels on the timeline, below the window's corners;
  // they spread to the screen's corners as it opens.
  const stepTop =
    bottom +
    TIMELINE_CONTROLS_GAP_PX +
    (roomGap - TIMELINE_CONTROLS_GAP_PX) * opened;
  const isGathered = chrome > 1e-3;
  const glass = smoothstep(0, 0.7, chrome);
  const icon = smoothstep(0.35, 1, chrome);
  const left =
    (viewport.width -
      (geometry.window.width + (1 - crop) * geometry.padding * 2) * scale) /
    2;
  const olderLeft = viewport.width - left - STEP_BUTTON_PX;
  const closeLeft = (viewport.width - STEP_BUTTON_PX) / 2;
  // Close shares the centre slot with the date label: it morphs in from
  // a fading horizontal glass pill into the 56px circle as the version
  // opens, and stretches back out while fading away to leave clean text.
  const closeFade = smoothstep(0.06, 0.48, opened);
  const closeIconT = smoothstep(0.32, 0.78, opened);
  for (const [ref, x] of [
    [newerRef, left],
    [olderRef, olderLeft],
  ] as const) {
    if (ref.current) {
      const { style } = ref.current;
      style.transform = toTransform(x, stepTop, 1);
      style.opacity = String(glass);
      style.visibility = isGathered ? "" : "hidden";
      style.setProperty("--icon", String(icon));
      style.setProperty("--icon-blur", `${((1 - icon) * 5).toFixed(2)}px`);
    }
  }
  if (closeRef.current) {
    closeRef.current.style.transform = toTransform(closeLeft, stepTop, 1);
    closeRef.current.style.opacity = String(closeFade * glass);
  }
  if (closeButtonRef.current) {
    if (opened < 0.92) {
      closeButtonRef.current.dataset.morphing = "";
    } else {
      delete closeButtonRef.current.dataset.morphing;
    }
  }
  if (closeIconRef.current) {
    closeIconRef.current.style.opacity = String(closeIconT);
    const activeIcon = closeIconT > 1e-3 && closeIconT < 0.999;
    closeIconRef.current.style.filter = activeIcon
      ? `blur(${((1 - closeIconT) * 4).toFixed(2)}px)`
      : "";
    closeIconRef.current.style.transform = activeIcon
      ? `scale(${(0.74 + 0.26 * closeIconT).toFixed(4)})`
      : "";
  }

  const stepsOnScreen = isGathered && stepTop < viewport.height;
  glassScene.gathered = glass;
  glassScene.buttons.newer.x = left;
  glassScene.buttons.newer.y = stepTop;
  glassScene.buttons.newer.visible = stepsOnScreen;
  glassScene.buttons.older.x = olderLeft;
  glassScene.buttons.older.y = stepTop;
  glassScene.buttons.older.visible = stepsOnScreen;
  glassScene.buttons.close.x = closeLeft;
  glassScene.buttons.close.y = stepTop;
  glassScene.buttons.close.hx =
    CLOSE_PILL_HX + (STEP_BUTTON_PX / 2 - CLOSE_PILL_HX) * opened;
  glassScene.buttons.close.visible = closeFade > 1e-3 && stepsOnScreen;
  glassScene.notify();
};

import { LAMP_FOLLOW_RATE } from "@/lib/lamp/lamp-config";

import { hasListeners, runListeners } from "./desk-lamp-listeners";
import { writeNightVariable } from "./desk-lamp-night";
import { updateLampLight, updateStudioRig } from "./desk-lamp-rig";
import {
  NOCTURNE_EPSILON,
  POSITION_EPSILON,
  restingPosition,
  lampState as state,
  targetNightMix,
} from "./desk-lamp-state";

/** Hold shadows at rest during the compositor-driven entrance wave. */
export const holdLampShadows = (held: boolean) => {
  if (state.shadowsHeld === held) {
    return;
  }
  state.shadowsHeld = held;
  if (held) {
    // By night the scene does not rise: light finds it lying there
    // (night-light.css), with its shadows.
    state.entranceStartedAt = targetNightMix() < 1 ? performance.now() : null;
  }
  state.wake();
};

export const areLampShadowsHeld = () => state.shadowsHeld;
export const getLampEntranceStart = () => state.entranceStartedAt;

/** Hidden entrance shadows land without easing. */
export const hideLampScene = (hidden: boolean) => {
  if (state.sceneHidden === hidden) {
    return;
  }
  state.sceneHidden = hidden;
  if (hidden) {
    state.entranceStartedAt = null;
  }
  state.wake();
};

export const isLampSceneHidden = () => state.sceneHidden;
/** Paused at all, or for `reason` (`pauseLamp`). */
export const isLampPaused = (reason?: string) =>
  reason === undefined ? state.pauses.size > 0 : state.pauses.has(reason);
export const getLampResumeGeneration = () => state.resumeGeneration;
export const isLampCatchingUp = () =>
  state.catchingUp ||
  Math.abs(targetNightMix() - state.nocturneMix) >= NOCTURNE_EPSILON;

/**
 * Pre-render the paused desk behind an opaque transition, then glide from
 * this position when the pause ends.
 */
export const syncPausedLampNow = (isFirstSync = false) => {
  if (!hasListeners() || document.hidden) {
    return;
  }
  const now = performance.now();
  const goal = state.target ?? restingPosition();
  const elapsed =
    isFirstSync || !state.lastTime
      ? 1 / 60
      : Math.max(0, Math.min((now - state.lastTime) / 1000, 0.1));
  state.lastTime = now;
  state.nocturneMix = targetNightMix();
  if (isFirstSync || state.nocturneMix >= 1) {
    Object.assign(state.lamp, goal);
    state.resumeGeneration += 1;
  } else {
    const follow = 1 - Math.exp(-elapsed * LAMP_FOLLOW_RATE);
    state.lamp.x += (goal.x - state.lamp.x) * follow;
    state.lamp.y += (goal.y - state.lamp.y) * follow;
    if (
      Math.hypot(goal.x - state.lamp.x, goal.y - state.lamp.y) <
      POSITION_EPSILON
    ) {
      Object.assign(state.lamp, goal);
    }
  }
  updateLampLight();
  state.catchingUp = true;
  state.catchUpSince = now;
  state.smoothNextResume = true;
  runListeners(state.lit, now, elapsed);
  writeNightVariable(state.nocturneMix);
};

/** Takes the desk to its mode's light in one step, everything drawn at once. */
export const settleNight = () => {
  const now = performance.now();
  state.nocturneMix = targetNightMix();
  Object.assign(state.lamp, state.target ?? restingPosition());
  updateLampLight();
  runListeners(state.lit, now, 1 / 60);
  writeNightVariable(state.nocturneMix);
  state.wake();
};

/** Named pauses compose; the last release resumes at the current pointer. */
export const pauseLamp = (isPaused: boolean, reason = "time-machine") => {
  const wasPaused = state.pauses.size > 0;
  if (isPaused) {
    state.firstMove = null;
    state.pauses.add(reason);
  } else {
    state.pauses.delete(reason);
  }
  if (state.pauses.size > 0) {
    state.cancel();
  } else if (wasPaused) {
    state.resumeGeneration += 1;
    if (!state.smoothNextResume) {
      Object.assign(state.lamp, state.target ?? restingPosition());
    }
    state.smoothNextResume = false;
    updateStudioRig();
    state.catchingUp = true;
    state.catchUpSince = 0;
    state.lastTime = performance.now();
    state.wake();
  }
};

import { flushSync } from "react-dom";

import type { LightingMode } from "@/lib/lamp/lamp-config";

import { withWholeDraw } from "../surface/lit-surface-whole";
import {
  getLightingMode,
  isLampPaused,
  isLampSceneHidden,
  settleNight,
} from "./desk-lamp";

/** How much faster a turn ends once a press or another turn cuts it short. */
const HURRY = 5;

/** An element that turns alone; TypeScript knows only the document's own. */
type Scene = HTMLElement & Pick<Document, "startViewTransition">;
interface Turn {
  /** Asked for meanwhile, for once this one is over. */
  pending?: () => void;
  scene: HTMLElement;
}
let running: Turn | null = null;

const hurry = () => {
  for (const animation of document.getAnimations()) {
    if (
      animation instanceof CSSAnimation &&
      animation.animationName === "light-turn"
    ) {
      animation.updatePlaybackRate(HURRY);
    }
  }
};

/** The desk with all that lies on it, where the browser can turn it alone. */
const turnableScene = (next: LightingMode) => {
  const mode = getLightingMode();
  if (
    mode === "off" ||
    next === "off" ||
    mode === next ||
    document.hidden ||
    isLampPaused() ||
    isLampSceneHidden() ||
    // A picture of the scene falling would hang over it as it lands, and a
    // reader over the desk turns with the lamp's own glide.
    document.querySelector('[data-entrance], [aria-modal="true"]')
  ) {
    return null;
  }
  const scene = document.querySelector<Scene>("[data-desk-scene]");
  return typeof scene?.startViewTransition === "function" ? scene : null;
};

/** Presses and lets go of what lies at a point, as a tap would. */
const tapAt = (clientX: number, clientY: number) => {
  const under = document.elementFromPoint(clientX, clientY);
  const init = {
    bubbles: true,
    cancelable: true,
    clientX,
    clientY,
    view: window,
  };
  const pointer = { ...init, isPrimary: true, pointerId: 1 };
  under?.dispatchEvent(
    new PointerEvent("pointerdown", { ...pointer, buttons: 1 })
  );
  under?.dispatchEvent(new PointerEvent("pointerup", pointer));
  under?.dispatchEvent(new MouseEvent("click", init));
};

/**
 * While it turns, the scene takes no presses: the browser hands them to the
 * scene itself. A press hurries the turn, and a tap then goes to what lies
 * under it.
 */
const passPresses = (turn: Turn, signal: AbortSignal) => {
  const options = { capture: true, passive: true };
  window.addEventListener("wheel", hurry, { ...options, signal });
  const handleClick = ({ clientX, clientY, target }: MouseEvent) => {
    if (target !== turn.scene) {
      return;
    }
    if (running === turn) {
      turn.pending ??= () => tapAt(clientX, clientY);
    } else {
      tapAt(clientX, clientY);
    }
  };
  const handlePress = ({ target }: PointerEvent) => {
    if (target === turn.scene) {
      hurry();
      window.addEventListener("click", handleClick, { ...options, once: true });
    }
  };
  window.addEventListener("pointerdown", handlePress, { ...options, signal });
};

/**
 * Turns the desk between day and night: one light goes down where it stands
 * as the other comes up. Relit frame by frame, every surface on the desk had
 * to be redrawn for most of a second, more than a GPU fits in a frame: they
 * took turns, so papers trailed the desk, and one frame in ten came late.
 * Instead the browser keeps a picture of the old light, the new one is drawn
 * once, whole, and the picture fades from it (light-turn.css). Only the desk
 * is in it: a turn of the whole page left the toolbar dead till it was over.
 *
 * `change` must set the new mode; it runs inside `flushSync`. Where the desk
 * cannot be turned alone, the lamp glides between the two as before.
 */
export const turnLight = (next: LightingMode, change: () => void) => {
  if (running) {
    // Cut short, the light would jump: hurry it along, then turn from there.
    // The last one asked for wins, even if it is where this one ends.
    running.pending = () => turnLight(next, change);
    hurry();
    return;
  }
  const scene = turnableScene(next);
  if (!scene) {
    change();
    return;
  }
  const turn: Turn = { scene };
  running = turn;
  scene.dataset.lightTurn = next === "nocturne" ? "dusk" : "dawn";
  const transition = scene.startViewTransition(async () => {
    flushSync(change);
    withWholeDraw(settleNight);
    // The surfaces queue their draws and flush them in a microtask.
    await Promise.resolve();
  });
  const controls = new AbortController();
  passPresses(turn, controls.signal);
  const finish = () => {
    controls.abort();
    delete scene.dataset.lightTurn;
    running = null;
    turn.pending?.();
  };
  // Skipped (a hidden tab, a resize), only the picture goes: `change` has run.
  transition.ready.then(
    () => turn.pending && hurry(),
    () => undefined
  );
  transition.finished.then(finish, finish);
};

import { holdNight, isLampPaused } from "./desk-lamp-lifecycle";

/** Past `night-lamp-off`, should its end go unheard. */
const LAMP_OFF_TIMEOUT_MS = 400;
/** For the desk redrawn in the dark to reach the screen. */
const REDRAW_MS = 90;
/** Past the end of `night-light`. */
const LIGHT_MS = 1150;

const canNightFall = (desk: Element | null) =>
  desk !== null &&
  !desk.hasAttribute("data-entrance") &&
  // A reader or a dialog over the desk would change under no veil.
  desk.closest("[inert]") === null &&
  !isLampPaused() &&
  !document.hidden &&
  !window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

/**
 * Day to night as light: the lamp goes off, the desk changes to night in one
 * redraw while nobody can see it, and the tube comes on (night-light.css).
 * Returns what ends it early, or nothing when the blend should ease instead.
 */
export const fallToNight = (): (() => void) | undefined => {
  const root = document.documentElement;
  if (!canNightFall(document.querySelector("[data-desk-frame]"))) {
    return;
  }
  let timer = 0;
  let isDark = false;
  const settle = () => {
    window.clearTimeout(timer);
    root.removeEventListener("animationend", onLampOff);
    holdNight(false);
    delete root.dataset.nightFalls;
  };
  const light = () => {
    root.dataset.nightFalls = "light";
    timer = window.setTimeout(settle, LIGHT_MS);
  };
  const darken = () => {
    if (isDark) {
      return;
    }
    isDark = true;
    window.clearTimeout(timer);
    holdNight(false, true);
    // After the frame that redraws the desk, however long it takes.
    requestAnimationFrame(() => {
      if (root.dataset.nightFalls === "dark") {
        timer = window.setTimeout(light, REDRAW_MS);
      }
    });
  };
  function onLampOff(event: AnimationEvent) {
    if (event.animationName === "night-lamp-off") {
      darken();
    }
  }
  holdNight(true);
  root.dataset.nightFalls = "dark";
  root.addEventListener("animationend", onLampOff);
  timer = window.setTimeout(darken, LAMP_OFF_TIMEOUT_MS);
  return settle;
};

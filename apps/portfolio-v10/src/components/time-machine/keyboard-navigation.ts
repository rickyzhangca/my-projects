/** The keys that move about a page; Escape is as much a pointer user's. */
const NAVIGATION_KEYS = new Set([
  "ArrowLeft",
  "ArrowRight",
  "Enter",
  "Tab",
  " ",
]);

let isKeyboard = false;

if (typeof window !== "undefined") {
  const options = { capture: true, passive: true };
  window.addEventListener(
    "keydown",
    ({ key }) => {
      isKeyboard ||= NAVIGATION_KEYS.has(key);
    },
    options
  );
  window.addEventListener(
    "pointerdown",
    () => {
      isKeyboard = false;
    },
    options
  );
}

/**
 * Whether the user got here by the keyboard. The browser's own
 * `:focus-visible` also matches a button the stage focuses after a click,
 * because the click's own button has lost its focus by then: its date came
 * up black on white in the dark room.
 */
export const isNavigatingByKeyboard = () => isKeyboard;

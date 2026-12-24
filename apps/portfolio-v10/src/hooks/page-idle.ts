/** Gives up waiting for idle time once this long has passed after load. */
const IDLE_TIMEOUT_MS = 2000;

let pageIdle: Promise<void> | null = null;
let held: Promise<void> | null = null;

/**
 * Keeps idle work off the page until the returned function is called. The
 * desk holds it for its entrance, which waits for an idle moment itself and
 * otherwise came after all of this work, asked for earlier.
 */
export const holdPageIdle = () => {
  let release: (() => void) | undefined;
  const hold = new Promise<void>((resolve) => {
    release = resolve;
  });
  held = hold;
  return () => {
    if (held === hold) {
      held = null;
    }
    release?.();
  };
};

/**
 * Resolves after the window load event and the desk's entrance, once the
 * browser is idle, so optional chunks never compete with the images and
 * scripts of the first view.
 */
export const whenPageIdle = () => {
  pageIdle ??= new Promise<void>((resolve) => {
    const settle = () => {
      if (held) {
        void held.then(scheduleIdle);
      } else {
        resolve();
      }
    };
    const scheduleIdle = () => {
      if ("requestIdleCallback" in window) {
        window.requestIdleCallback(settle, { timeout: IDLE_TIMEOUT_MS });
      } else {
        setTimeout(settle, 200);
      }
    };
    if (document.readyState === "complete") {
      scheduleIdle();
    } else {
      window.addEventListener("load", scheduleIdle, { once: true });
    }
  });
  return pageIdle;
};

/** How long what is left of the fall takes once the visitor acts. */
export const HURRY_MS = 180;

const INPUTS = ["pointerdown", "keydown", "wheel"] as const;

/** The fall's own animations; by night, or on touch, nothing falls. */
const readFalls = (root: HTMLElement) =>
  root
    .getAnimations({ subtree: true })
    .filter(
      (animation) =>
        animation instanceof CSSAnimation &&
        animation.animationName.startsWith("canvas-item-fall")
    );

/**
 * Brings the falling scene down at once when the visitor acts on it. Its
 * shadows wait where it will land, and are not measured until it has: a
 * folder opened halfway moved the camera and left them all behind.
 */
export const hurryEntranceOnInput = (
  root: HTMLElement,
  onHurry: () => void
) => {
  const abort = new AbortController();
  const hurry = () => {
    const falls = readFalls(root);
    if (falls.length === 0) {
      return;
    }
    abort.abort();
    for (const fall of falls) {
      const end = Number(fall.effect?.getComputedTiming().endTime ?? 0);
      const left = end - Number(fall.currentTime ?? 0);
      if (left > HURRY_MS) {
        fall.updatePlaybackRate(left / HURRY_MS);
      }
    }
    onHurry();
  };
  for (const type of INPUTS) {
    window.addEventListener(type, hurry, {
      capture: true,
      passive: true,
      signal: abort.signal,
    });
  }
  return () => abort.abort();
};

// CSS transitions and animations keep the browser's time, not the clock's. While the clock is
// slowed or paused, each is paused where it is and moved on by hand with the clock.

const held = new Set<Animation>();

/** Whether what was already running when the clock slowed has been taken over. */
let entered = false;

const lengthOf = (animation: Animation) => {
  const end = animation.effect?.getComputedTiming().endTime;
  return typeof end === "number" ? end : Infinity;
};

/** Moves every running transition and animation on by this many ms of the clock. */
export const moveAnimations = (ms: number) => {
  for (const animation of document.getAnimations()) {
    if (!held.has(animation)) {
      held.add(animation);
      animation.pause();
      // One that began since the last frame begins now: how long ago it did is the real clock's.
      if (entered) {
        animation.currentTime = 0;
      }
    }
    const next = Number(animation.currentTime ?? 0) + ms;
    if (next >= lengthOf(animation)) {
      held.delete(animation);
      animation.finish();
    } else {
      animation.currentTime = next;
    }
  }
  entered = true;
};

/** Gives them back to the browser, at full speed. */
export const releaseAnimations = () => {
  for (const animation of held) {
    if (animation.playState === "paused") {
      animation.play();
    }
  }
  held.clear();
  entered = false;
};

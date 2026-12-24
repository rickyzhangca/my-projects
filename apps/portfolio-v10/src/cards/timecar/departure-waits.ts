import { loadTimeMachine } from "@/components/time-machine/load-time-machine";
import {
  getPictureScale,
  recordTimecar,
} from "@/lib/time-machine/timecar-picture";

/** A click this early waits for the effect: opening at once skipped it all. */
export const EFFECT_WAIT_MS = 4000;
/** A first click charges the car this long at most while its 3D self loads. */
export const LAYER_WAIT_MS = 2500;
/** And this long for it to clear its way and fill up enough to go. */
export const STAGE_WAIT_MS = 1100;

export const loadLayer = async () => {
  const module = await loadTimeMachine();
  return await module.loadJourneyLayer();
};

const nextFrame = () =>
  new Promise((resolve) => {
    requestAnimationFrame(resolve);
  });

/** The 3D car starts out wearing what the desk shows; the lamp redraws it. */
export const takePicture = async (button: HTMLButtonElement) => {
  recordTimecar(getPictureScale(button.getBoundingClientRect().width));
  await nextFrame();
  await nextFrame();
};

/** What it comes to, or null: too late, or not at all. */
export const within = <T>(work: Promise<T>, waitMs: number) =>
  Promise.race([
    work.catch(() => null),
    new Promise<null>((resolve) => {
      setTimeout(() => resolve(null), waitMs);
    }),
  ]);

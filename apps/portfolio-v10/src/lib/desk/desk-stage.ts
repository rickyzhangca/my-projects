/**
 * How the charging toy car has set the desk for its way out, for the time
 * machine to take over at the click: the desk stays as dim as it was, part of
 * what the camera sees, and brightens as the road's own dark comes down.
 */
interface DeskStage {
  /** How much of its dimming is left, 0 to 1; at 0 the car has it back. */
  fade: (share: number) => void;
  /** Keeps the dimming as it is, whatever the car does. */
  hold: () => void;
  /** The way is clear, and the car charged enough to go. */
  isReady: () => boolean;
}

let stage: DeskStage | null = null;

export const offerDeskStage = (next: DeskStage) => {
  stage = next;
  return () => {
    if (stage === next) {
      stage = null;
    }
  };
};

export const holdDeskStage = () => stage?.hold();

export const fadeDeskStage = (share: number) => stage?.fade(share);

/**
 * Resolves once the car can go, or after `timeoutMs` all the same. Its effect
 * may only just have loaded, and offer the stage a moment later.
 */
export const waitForDeskStage = (timeoutMs: number) =>
  new Promise<void>((resolve) => {
    const start = performance.now();
    const look = () => {
      if (stage?.isReady() || performance.now() - start > timeoutMs) {
        resolve();
      } else {
        requestAnimationFrame(look);
      }
    };
    look();
  });

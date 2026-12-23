const nextFrame = () =>
  new Promise<void>((resolve) => {
    requestAnimationFrame(() => resolve());
  });

let last: Promise<void> = Promise.resolve();

/**
 * Gives a piece of work a frame of its own. What is made ready ahead arrives
 * all at once (six screenshots decoded together), and put on the GPU in the
 * one task it held a page being panned still for 100ms, most of all in Safari.
 */
export const takeTurn = (work: () => void) => {
  const turn = (async () => {
    await last;
    await nextFrame();
    work();
  })();
  // One that fails tells its own caller, and holds nobody else up.
  last = turn.catch(() => undefined);
  return turn;
};

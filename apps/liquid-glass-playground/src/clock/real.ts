// The browser's own clock, taken before clock.ts puts its own in its place.
export const realNow = performance.now.bind(performance);
export const realFrame = window.requestAnimationFrame.bind(window);
export const realTimeout = window.setTimeout.bind(window);
export const realClearTimeout = window.clearTimeout.bind(window);

/** Once the browser has laid out, observed and painted, and React has rendered what it was told. */
export const painted = async (): Promise<void> => {
  // oxlint-disable-next-line promise/avoid-new -- a frame is only given to a callback
  await new Promise<void>((resolve) => {
    realFrame(() => {
      realTimeout(resolve, 0);
    });
  });
};

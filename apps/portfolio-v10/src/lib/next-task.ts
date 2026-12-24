/**
 * Lets the browser draw and take input before a long start-up goes on. Without
 * it, awaited steps that are already done run back to back as one stall.
 */
export const nextTask = () =>
  new Promise<void>((resolve) => {
    setTimeout(resolve, 0);
  });

/**
 * For work nobody waits for, such as warming a chunk: a failure is reported
 * in the console instead of surfacing as an unhandled rejection.
 */
export const detach = (label: string, work: Promise<unknown>) => {
  work.catch((error: unknown) => console.warn(`${label} unavailable`, error));
};

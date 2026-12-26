const AT_ONCE = 8;

/** Runs `work` on each of `list`, a few at a time; the results are in its order. */
export const atOnce = async (list, work) => {
  const done = [];
  let next = 0;
  const run = async () => {
    while (next < list.length) {
      const i = next++;
      done[i] = await work(list[i]);
    }
  };
  await Promise.all(Array.from({ length: AT_ONCE }, run));
  return done;
};

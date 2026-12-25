/** A fetch that must succeed: retried twice (flaky mobile networks), after 1 s and 3 s. */
export const fetchOk = async (
  url: string,
  init?: RequestInit
): Promise<Response> => {
  const once = async () => {
    const r = await fetch(url, init);
    if (!r.ok) {
      throw new Error(`${r.status} ${url}`);
    }
    return r;
  };
  for (const wait of [1000, 3000]) {
    try {
      // oxlint-disable-next-line eslint/no-await-in-loop -- retries happen one after another
      return await once();
    } catch {
      // oxlint-disable-next-line eslint/no-await-in-loop, promise/avoid-new -- waiting on a timer between retries
      await new Promise((resolve) => {
        setTimeout(resolve, wait);
      });
    }
  }
  return await once();
};

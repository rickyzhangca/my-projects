// Runs the edge functions, unchanged, in one Deno process: each on a port of
// its own, in the order of FUNCTIONS. What they fetch from other sites goes to
// the test backend instead, so no test reaches Bunny or FactorioBin.
/* global Deno */
const [firstPort, backend, ...functions] = Deno.args;

const realFetch = globalThis.fetch;
const STAND_INS =
  /(^|\.)(storage\.bunnycdn\.com|factoriobin\.com|factorio\.school)$/u;
globalThis.fetch = async (input, init) => {
  const url = new URL(input instanceof Request ? input.url : input);
  if (!STAND_INS.test(url.hostname)) {
    return await realFetch(input, init);
  }
  return await realFetch(
    `${backend}/outside/${url.hostname}${url.pathname}`,
    init
  );
};

const realListen = Deno.listen;
let port = Number(firstPort);
Deno.listen = (options) =>
  realListen({ ...options, hostname: "127.0.0.1", port });

for (const name of functions) {
  // In turn: each one takes the port set for it as it loads.
  // oxlint-disable-next-line no-await-in-loop -- see above
  await import(
    new URL(`../../supabase/functions/${name}/index.ts`, import.meta.url)
  );
  port += 1;
}
console.log("functions ready");

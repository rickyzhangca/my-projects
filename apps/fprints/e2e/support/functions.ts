// Runs the edge functions, unchanged, in one Node process: each on a port of
// its own, in the order of FUNCTIONS. They are written for Deno, so the little
// they use of it is stood in for here. What they fetch from other sites goes to
// the test backend instead, so no test reaches Bunny or FactorioBin.
import { registerHooks } from "node:module";

import { listen } from "./server.ts";
import type { Handler } from "./server.ts";

const [firstPort, backend, ...functions] = process.argv.slice(2);

const source = (code: string) =>
  `data:text/javascript,${encodeURIComponent(code)}`;

// Where the functions' imports by address lead on Node.
const IMPORTS: Record<string, string> = {
  "https://deno.land/std@0.168.0/http/server.ts": source(
    "export const serve = (handler) => globalThis.serveFunction(handler);"
  ),
  "https://esm.sh/@supabase/supabase-js@2": import.meta
    .resolve("@supabase/supabase-js"),
  "jsr:@supabase/supabase-js@2": import.meta.resolve("@supabase/supabase-js"),
  // Types only.
  "jsr:@supabase/functions-js/edge-runtime.d.ts": source(""),
};
registerHooks({
  resolve: (specifier, context, nextResolve) =>
    nextResolve(IMPORTS[specifier] ?? specifier, context),
});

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

let port = Number(firstPort);
Object.assign(globalThis, {
  Deno: { env: { get: (name: string) => process.env[name] } },
  serveFunction: (handler: Handler) => {
    listen(port, handler);
  },
});

for (const name of functions) {
  // In turn: each one takes the port set for it as it loads.
  // oxlint-disable-next-line no-await-in-loop -- see above
  await import(
    new URL(`../../supabase/functions/${name}/index.ts`, import.meta.url).href
  );
  port += 1;
}
console.log("functions ready");

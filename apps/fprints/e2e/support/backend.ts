// The test backend: what the app and the edge functions expect of Supabase, of
// Bunny's storage and of the sites blueprints are imported from.
import { spawn } from "node:child_process";
import { createServer } from "node:http";
import { buffer } from "node:stream/consumers";

import {
  BACKEND_PORT,
  BACKEND_URL,
  FUNCTIONS_PORT,
  PUBLISHABLE_KEY,
  SECRET_KEY,
} from "./accounts.ts";
import { auth, callerOf } from "./auth.ts";
import { openDatabase } from "./database.ts";
import { outside } from "./fixtures.ts";
import { rest } from "./rest.ts";

const FUNCTIONS = [
  "fprints-api",
  "fprints-bunny",
  "fprints-delete-image",
  "fprints-get-image",
  "fprints-proxy-factorio-bin-api",
  "fprints-proxy-factorio-school-api",
];
// Set for the live functions too: they answer without a token.
const PUBLIC_FUNCTIONS = new Set(["fprints-api"]);
const BUNNY = "test.storage.bunnycdn.com/test-zone/uploads/";

const db = await openDatabase();
const images = new Map<string, Uint8Array<ArrayBuffer>>();

const deno = spawn(
  "deno",
  [
    "run",
    "--allow-env",
    "--allow-net",
    "--allow-read",
    "--node-modules-dir=none",
    "--no-lock",
    "--no-config",
    new URL("functions.js", import.meta.url).pathname,
    String(FUNCTIONS_PORT),
    BACKEND_URL,
    ...FUNCTIONS,
  ],
  {
    stdio: "inherit",
    env: {
      PATH: process.env.PATH,
      HOME: process.env.HOME,
      SUPABASE_URL: BACKEND_URL,
      SUPABASE_PUBLISHABLE_KEYS: JSON.stringify({ default: PUBLISHABLE_KEY }),
      SUPABASE_SECRET_KEYS: JSON.stringify({ default: SECRET_KEY }),
      BUNNY_API_KEY: "test-bunny-key",
      BUNNY_STORAGE_ZONE: "test-zone",
      BUNNY_STORAGE_REGION: "test",
      BUNNY_STORAGE_FOLDER: "uploads",
    },
  }
);
process.on("exit", () => deno.kill());
for (const signal of ["SIGINT", "SIGTERM"]) {
  process.on(signal, () => process.exit());
}

const callFunction = async (request: Request, name: string) => {
  if (!PUBLIC_FUNCTIONS.has(name) && callerOf(request).role === "anon") {
    return Response.json({ message: "Invalid JWT" }, { status: 401 });
  }
  const headers = new Headers(request.headers);
  // The functions answer only the live site and the usual dev port.
  headers.set("origin", "http://localhost:5173");
  const { search } = new URL(request.url);
  return await fetch(
    `http://127.0.0.1:${FUNCTIONS_PORT + FUNCTIONS.indexOf(name)}/${search}`,
    {
      method: request.method,
      headers,
      body: request.body ? await request.arrayBuffer() : undefined,
    }
  );
};

const callOutside = async (request: Request, address: string) => {
  if (!address.startsWith(BUNNY)) {
    return outside[address]?.() ?? new Response("Not found", { status: 404 });
  }
  const name = address.slice(BUNNY.length);
  if (request.method === "PUT") {
    images.set(name, new Uint8Array(await request.arrayBuffer()));
    return new Response(null, { status: 201 });
  }
  if (request.method === "DELETE") {
    return new Response(null, { status: images.delete(name) ? 200 : 404 });
  }
  const image = images.get(name);
  return image ? new Response(image) : new Response(null, { status: 404 });
};

const route = async (request: Request): Promise<Response> => {
  const { pathname } = new URL(request.url);
  if (request.method === "OPTIONS") {
    return new Response(null, { status: 204 });
  }
  if (pathname.startsWith("/auth/v1/")) {
    return await auth(request);
  }
  if (pathname.startsWith("/rest/v1/")) {
    return await rest(db, callerOf(request), request);
  }
  if (pathname.startsWith("/functions/v1/")) {
    return await callFunction(request, pathname.split("/")[3] ?? "");
  }
  if (pathname.startsWith("/outside/")) {
    return await callOutside(request, pathname.slice("/outside/".length));
  }
  // Ready once the last function answers.
  const last = FUNCTIONS_PORT + FUNCTIONS.length - 1;
  return await fetch(`http://127.0.0.1:${last}`, { method: "OPTIONS" });
};

createServer(async (incoming, outgoing) => {
  const body = await buffer(incoming);
  const request = new Request(`${BACKEND_URL}${incoming.url}`, {
    method: incoming.method,
    headers: incoming.headers as Record<string, string>,
    body: body.length > 0 ? new Uint8Array(body) : undefined,
  });
  const response = await route(request).catch(
    (error: unknown) => new Response(String(error), { status: 502 })
  );
  const headers = Object.fromEntries(response.headers);
  // fetch has already unpacked the body these describe.
  delete headers["content-encoding"];
  delete headers["content-length"];
  outgoing.writeHead(response.status, {
    ...headers,
    "access-control-allow-origin": "*",
    "access-control-allow-headers":
      incoming.headers["access-control-request-headers"] ?? "*",
    "access-control-allow-methods": "*",
    "access-control-expose-headers": "Content-Range, X-Image-Type",
  });
  outgoing.end(Buffer.from(await response.arrayBuffer()));
}).listen(BACKEND_PORT, "127.0.0.1");

import { createServer } from "node:http";
import { buffer } from "node:stream/consumers";

export type Handler = (request: Request) => Promise<Response> | Response;

/** Answers on a local port with a handler that takes and gives web types. */
export const listen = (port: number, handler: Handler) => {
  createServer(async (incoming, outgoing) => {
    const body = await buffer(incoming);
    const request = new Request(`http://127.0.0.1:${port}${incoming.url}`, {
      method: incoming.method,
      headers: incoming.headers as Record<string, string>,
      body: body.length > 0 ? new Uint8Array(body) : undefined,
    });
    let response: Response;
    try {
      response = await handler(request);
    } catch (error) {
      response = new Response(String(error), { status: 502 });
    }
    const headers = Object.fromEntries(response.headers);
    // fetch has already unpacked the body these describe.
    delete headers["content-encoding"];
    delete headers["content-length"];
    outgoing.writeHead(response.status, headers);
    outgoing.end(Buffer.from(await response.arrayBuffer()));
  }).listen(port, "127.0.0.1");
};

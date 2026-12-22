import { createReadStream, existsSync, statSync } from "node:fs";
import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import path from "node:path";

const TYPES: Record<string, string> = {
  ".html": "text/html",
  ".js": "text/javascript",
  ".css": "text/css",
};

/** Serves a build on a port of its own. */
export const serve = async (folder: string) => {
  const server = createServer((request, response) => {
    const { pathname } = new URL(request.url ?? "/", "http://localhost");
    const asked = path.join(folder, path.normalize(pathname));
    const file =
      existsSync(asked) && statSync(asked).isFile()
        ? asked
        : path.join(folder, "index.html");
    response.writeHead(200, { "content-type": TYPES[path.extname(file)] });
    createReadStream(file).pipe(response);
  });
  // oxlint-disable-next-line promise/avoid-new -- a server tells it listens by an event
  await new Promise<void>((resolve) => {
    server.listen(0, "127.0.0.1", resolve);
  });
  // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- what a TCP server has
  const { port } = server.address() as AddressInfo;
  return { url: `http://127.0.0.1:${port}/`, stop: () => server.close() };
};

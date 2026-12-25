import { createReadStream, statSync } from "node:fs";
import path from "node:path";

import type { Connect, Plugin } from "vite-plus";

import { OUT_ROOT, REGISTRY_FILE, SITE } from "./config-paths.ts";
import { devSources } from "./dev-sources.ts";

type Response = Parameters<Connect.NextHandleFunction>[1];

const TYPES: Record<string, string> = {
  ".webp": "image/webp",
  ".bin": "application/octet-stream",
  ".json": "application/json",
  ".png": "image/png",
};
const DATA_URL = /^\/(?:tiles|basemap|transit|boundaries)\//u;
const SITE_URL = /^\/__dev\/sites\/(?<name>[\w.-]+)(?<file>\/.*)$/u;

const pathOf = (req: Connect.IncomingMessage) => {
  const [url = ""] = (req.url ?? "").split("?");
  return url;
};

/** Sends `url` from the folder `root`; false if it isn't map data that's there. */
const sendFrom = (res: Response, root: string, url: string) => {
  const file = path.join(root, path.normalize(url));
  if (
    !DATA_URL.test(url) ||
    !file.startsWith(root + path.sep) ||
    statSync(file, { throwIfNoEntry: false })?.isFile() !== true
  ) {
    return false;
  }
  res.setHeader(
    "Content-Type",
    TYPES[path.extname(file)] ?? "application/octet-stream"
  );
  if (url.endsWith("/index.json")) {
    res.setHeader("Cache-Control", "no-cache");
  }
  createReadStream(file).pipe(res);
  return true;
};

const serveSite: Connect.NextHandleFunction = (req, res, next) => {
  if (sendFrom(res, SITE, pathOf(req))) {
    return;
  }
  next();
};

/** What only the developer toolbar asks for: the list of builds, the other builds and the tile registry. */
const serveDev: Connect.NextHandleFunction = (req, res, next) => {
  const url = pathOf(req);
  if (url === "/__dev/sources.json") {
    res.setHeader("Content-Type", "application/json");
    res.setHeader("Cache-Control", "no-cache");
    res.end(JSON.stringify({ defaultBase: "/", sources: devSources() }));
    return;
  }
  if (
    url === "/__dev/registry.json" &&
    statSync(REGISTRY_FILE, { throwIfNoEntry: false })
  ) {
    res.setHeader("Content-Type", "application/json");
    res.setHeader("Cache-Control", "no-cache");
    createReadStream(REGISTRY_FILE).pipe(res);
    return;
  }
  const { name = "", file = "" } = SITE_URL.exec(url)?.groups ?? {};
  const root = path.resolve(OUT_ROOT, name, "site");
  if (
    name !== "" &&
    root.startsWith(OUT_ROOT + path.sep) &&
    sendFrom(res, root, file)
  ) {
    return;
  }
  next();
};

/** Serves a built map under / in dev and preview, and preconnects to the data's host in a build. */
export const mapData = (dataBase: string): Plugin => ({
  name: "toronto:map-data",
  transformIndexHtml: () =>
    URL.canParse(dataBase)
      ? [
          {
            tag: "link",
            attrs: {
              rel: "preconnect",
              href: new URL(dataBase).origin,
              crossorigin: "",
            },
            injectTo: "head-prepend",
          },
        ]
      : [],
  configureServer: (server) => {
    server.middlewares.use(serveDev);
    server.middlewares.use(serveSite);
  },
  configurePreviewServer: (server) => {
    server.middlewares.use(serveSite);
  },
});

import {
  readdirSync,
  readFileSync,
  renameSync,
  rmdirSync,
  writeFileSync,
} from "node:fs";
import path from "node:path";

import { getCanvasPreloads } from "./canvas-preloads.ts";

// Both Cloudflare Pages and Vite preview resolve /writing/... from .html.
// Keep Router's rendered HTML/data intact; only normalize its file layout.
const directory = path.resolve("dist/client");
function flattenHtml(folder: string) {
  for (const entry of readdirSync(folder, { withFileTypes: true })) {
    if (entry.isDirectory() && entry.name !== "assets") {
      flattenHtml(path.join(folder, entry.name));
    }
    if (entry.isFile() && entry.name === "index.html" && folder !== directory) {
      renameSync(path.join(folder, entry.name), `${folder}.html`);
    }
  }
  if (folder !== directory && readdirSync(folder).length === 0) {
    rmdirSync(folder);
  }
}
flattenHtml(directory);

// Links preload what both layouts need. The desktop's own chunks would then
// download on a phone too, so a script asks for those, and only where
// FIRST_PAINT found a desktop whose lamp will come on; the lamp's, which are
// of no use without a GPU, once there is an adapter. Found one import at a
// time, they arrived in three rounds and held the entrance.
function preloadCanvasApp() {
  const manifest = JSON.parse(
    readFileSync(path.join(directory, ".vite/manifest.json"), "utf-8")
  );
  const { desktop, lamp, shared } = getCanvasPreloads(manifest);
  const homePath = path.join(directory, "index.html");
  const html = readFileSync(homePath, "utf-8");
  const links = shared
    .filter((file) => !html.includes(`href="/${file}"`))
    .map((file) => `<link rel="modulepreload" href="/${file}"/>`)
    .join("");
  const script = `<script>(() => {
  if (!globalThis.deskAdapter) return;
  const preload = (files) => {
    for (const file of files) {
      const link = document.createElement("link");
      link.rel = "modulepreload";
      link.href = "/" + file;
      document.head.append(link);
    }
  };
  preload(${JSON.stringify(desktop)});
  deskAdapter.then((adapter) => adapter && preload(${JSON.stringify(lamp)}));
})()</script>`;
  const anchor = html.indexOf('<link rel="stylesheet"');
  if (anchor === -1) {
    throw new Error("Home HTML has no stylesheet link to preload before");
  }
  const firstPaint = html.indexOf("globalThis.deskAdapter");
  if (firstPaint === -1 || firstPaint > anchor) {
    throw new Error("The first-paint script must come before the preloads");
  }
  writeFileSync(
    homePath,
    html.slice(0, anchor) + links + script + html.slice(anchor)
  );
}
preloadCanvasApp();

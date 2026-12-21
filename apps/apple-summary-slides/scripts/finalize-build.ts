// Cloudflare Pages serves /events/x from events/x.html without a redirect
// (events/x/index.html would answer at /events/x/ instead), and answers unknown
// addresses with /404.html. Router writes every page as a folder's index.html.
import { readdirSync, renameSync, rmdirSync, rmSync } from "node:fs";
import path from "node:path";

const root = path.resolve("dist/client");

const flatten = (folder: string) => {
  for (const entry of readdirSync(folder, { withFileTypes: true })) {
    if (entry.isDirectory() && entry.name !== "assets") {
      flatten(path.join(folder, entry.name));
    }
  }
  const index = path.join(folder, "index.html");
  if (folder !== root && readdirSync(folder).includes("index.html")) {
    renameSync(index, `${folder}.html`);
    if (readdirSync(folder).length === 0) {
      rmdirSync(folder);
    }
  }
};

flatten(root);
// Prerendering the sitemap also writes the data file a client navigation would read.
rmSync(path.join(root, "sitemap.xml.data"), { force: true });

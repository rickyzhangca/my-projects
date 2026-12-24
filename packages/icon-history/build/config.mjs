// The site being built: the folder the build runs in, and its icon-history.config.mjs, which exports
//   site    what the pages say of it, as the app has it (src/site.ts)
//   pages   what only the prerendered pages need (prerender.mjs)
//   data    the archive's own rules (data.mjs)
import path from "node:path";
import { pathToFileURL } from "node:url";

export const web = process.cwd();
export const { site, pages, data } = await import(
  pathToFileURL(path.join(web, "icon-history.config.mjs")).href
);

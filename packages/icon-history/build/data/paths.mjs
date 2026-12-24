// Where the data is read from and written to.
import path from "node:path";

import { web } from "../config.mjs";

export const iconsDir = path.resolve(web, "../icons");
export const pub = path.join(web, "public");
/** Every release's pictures at the site's sizes, <thumbs|mini>/<key>/<file>: a cache. */
export const imagesDir = path.resolve(web, "../work/images");

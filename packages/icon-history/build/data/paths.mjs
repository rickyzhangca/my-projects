// Where the data is read from and written to.
import path from "node:path";

import { web } from "../config.mjs";

export const iconsDir = path.resolve(web, "../icons");
export const pub = path.join(web, "public");
/** The originals' pictures at the site's sizes, <thumbs|mini>/<hash>.webp: a cache (pictures.mjs). */
export const picturesDir = path.resolve(web, "../work/pictures");

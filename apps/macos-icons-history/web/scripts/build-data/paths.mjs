// Where the data is read from and written to.
import path from "node:path";
import { fileURLToPath } from "node:url";

export const web = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "../.."
);
export const iconsDir = path.resolve(web, "../icons");
export const pub = path.join(web, "public");

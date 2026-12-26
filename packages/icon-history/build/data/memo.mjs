// What the last build worked out from the archive's files, so that only new or changed ones are read
// again: a file is taken to be as it was while its size and time are. In ../work/pictures/memo.json;
// anything the build no longer asks for is dropped from it.
import { mkdir, readFile, rename, stat, writeFile } from "node:fs/promises";
import path from "node:path";

import { picturesDir } from "./paths.mjs";

const FILE = path.join(picturesDir, "memo.json");
const known = JSON.parse(await readFile(FILE, "utf8").catch(() => "{}"));
const asked = {};

/** What `make` gives for `files`; `what` names the question, and how it is answered. */
export const remember = async (what, files, make) => {
  const stamps = await Promise.all(
    files.map(async (f) => {
      const { mtimeMs, size } = await stat(f);
      return `${path.basename(f)}:${size}:${mtimeMs}`;
    })
  );
  const stamp = stamps.join("|");
  const [was, value] = known[what] ?? [];
  asked[what] = [stamp, was === stamp ? value : await make()];
  return asked[what][1];
};

export const saveMemo = async () => {
  await mkdir(picturesDir, { recursive: true });
  await writeFile(`${FILE}.part`, JSON.stringify(asked));
  await rename(`${FILE}.part`, FILE);
};

// Lists the extracted releases in ../icons/versions.json, for the data build.
import { readdir, readFile, writeFile } from "node:fs/promises";

import { releasesIn } from "./rules/releases.ts";

const icons = new URL("../../icons/", import.meta.url);
const firmware = new URL("../../tools/firmware.tsv", import.meta.url);

const otherModels = new URL("../../tools/other-models.tsv", import.meta.url);

const releases = releasesIn(
  await readdir(icons),
  await readFile(firmware, "utf-8"),
  await readFile(otherModels, "utf-8")
);
await writeFile(
  new URL("versions.json", icons),
  `${JSON.stringify(releases, null, 2)}\n`
);

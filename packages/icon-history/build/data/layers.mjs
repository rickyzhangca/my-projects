// Puts the layers of the Icon Composer icons on the site (../icons/<key>/layers, written by
// tools/extract-layers): a look's layers side by side in one picture, back to front, in
// public/layers, named after what is in it. Which icon has which is in public/data/layers.json, by
// the address of the icon's own picture:
//   { "<name in public/thumbs>": { light: ["<name in public/layers>", <how many layers>], dark, ... } }
// The site fetches that file only when a card opens.
import { createHash } from "node:crypto";
import { mkdir, readdir, readFile, rm, writeFile } from "node:fs/promises";
import path from "node:path";

import sharp from "sharp";

import { atOnce } from "./at-once.mjs";
import { remember } from "./memo.mjs";
import { iconsDir, pub } from "./paths.mjs";

const PX = 384; // a layer's side: twice what it is shown at
const WEBP = { quality: 84, alphaQuality: 90 };
const VISIBLE = 10; // of 255: a layer never more opaque than this shows nothing on its own

/** Where each icon's layers are, newest release first; takes the icons' `original` off them. */
export const layerSources = (apps, versions) => {
  const sources = versions.toReversed().flatMap(({ key }) =>
    apps
      .filter((a) => a.icons[key]?.source === "iconservices")
      .map((a) => {
        const { dir, name } = path.parse(a.icons[key].original);
        return {
          icon: a.icons[key],
          name: `${a.name}, ${key}`,
          dir: path.join(iconsDir, dir, "layers", name),
        };
      })
  );
  for (const a of apps)
    for (const icon of Object.values(a.icons)) {
      delete icon.original;
      delete icon.untagged;
    }
  return sources;
};

const FOLDER = path.join(pub, "layers");

/** Draws a look's layers side by side; returns how many show. */
const draw = async (pictures, to) => {
  const seen = await Promise.all(
    pictures.map(async (p) => {
      const { channels } = await sharp(p).stats();
      return !channels[3] || channels[3].max >= VISIBLE;
    })
  );
  const layers = await Promise.all(
    pictures
      .filter((_, i) => seen[i])
      .map(async (p, i) => ({
        input: await sharp(p).resize(PX, PX).png().toBuffer(),
        left: i * PX,
        top: 0,
      }))
  );
  const width = layers.length * PX;
  await sharp({
    create: { width, height: PX, channels: 4, background: "#0000" },
  })
    .composite(layers)
    .webp(WEBP)
    .toFile(to);
  return layers.length;
};

const present = new Set();
const used = new Map(); // a picture's name -> how many layers are in it, or will be
const nameOf = async (files) => {
  const hash = createHash("sha256").update(JSON.stringify([PX, WEBP]));
  for (const f of files) hash.update(await readFile(f));
  return hash.digest("hex").slice(0, 10);
};
const publish = async (what, files) => {
  const name = await remember(`layers ${what}`, files, () => nameOf(files));
  const to = path.join(FOLDER, `${name}.webp`);
  if (!used.has(name))
    used.set(
      name,
      present.has(`${name}.webp`)
        ? sharp(to)
            .metadata()
            .then((m) => m.width / PX)
        : draw(files, to)
    );
  return [name, await used.get(name)];
};

const byNumber = (a, b) => a.localeCompare(b, "en", { numeric: true });

/** An icon's looks (the files are `<look>-<n>.<ext>`), each published. */
const publishLooks = async (dir, files) => {
  const looks = Map.groupBy(files, (f) => f.replace(/-\d+\.\w+$/, ""));
  const done = {};
  for (const [look, own] of looks)
    done[look] = await publish(
      path.relative(iconsDir, path.join(dir, look)),
      own.toSorted(byNumber).map((f) => path.join(dir, f))
    );
  return done;
};

export const publishLayers = async (sources) => {
  await mkdir(FOLDER, { recursive: true });
  for (const f of await readdir(FOLDER)) present.add(f);

  // Icons with the same picture have the same layers: the newest release's stand for all.
  const byPicture = new Map();
  for (const s of sources)
    if (!byPicture.has(s.icon.thumb)) byPicture.set(s.icon.thumb, s);
  const layers = {};
  const missing = [];
  await atOnce([...byPicture.values()], async (s) => {
    const files = await readdir(s.dir).catch(() => []);
    if (files.length)
      layers[path.basename(s.icon.thumb, ".webp")] = await publishLooks(
        s.dir,
        files
      );
    else missing.push(s.name);
  });
  // Those without any are shown whole.
  for (const { icon } of sources)
    if (!layers[path.basename(icon.thumb, ".webp")]) icon.whole = true;
  if (missing.length && Object.keys(layers).length)
    console.warn(`no layers (run tools/extract-layers): ${missing.join("; ")}`);
  for (const old of present)
    if (!used.has(path.basename(old, ".webp")))
      await rm(path.join(FOLDER, old), { force: true });
  await writeFile(
    path.join(pub, "data", "layers.json"),
    JSON.stringify(
      Object.fromEntries(
        Object.entries(layers).toSorted(([a], [b]) => (a < b ? -1 : 1))
      )
    )
  );
  console.log(
    `${used.size} pictures of layers for ${Object.keys(layers).length} icons`
  );
};

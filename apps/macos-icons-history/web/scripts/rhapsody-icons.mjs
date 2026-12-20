import { execFileSync } from "node:child_process";
// Exports the app icons of a Rhapsody-era release (Mac OS X Server 1.x), whose apps are NeXT-style
// bundles: Foo.app/Resources/Info-nextstep.plist names the icon (NSIcon), a TIFF in Resources.
//
// usage: node scripts/rhapsody-icons.mjs <root> <key>
//   root  the release's files: skeletons/<key>/root (Info-nextstep.plists and TIFFs of its apps,
//         unpacked from its packages after tools/ufs-read.py copied them off the disc's UFS)
//
// Writes ../icons/<key>/<id>.webp (lossless, native size) and manifest.jsonl. Apps get the bundle
// identifier their Mac OS X successor uses when one exists (matched by name against the other
// releases' manifests), so both land on the same row; others get com.apple.rhapsody.<name>.
// Apps by other companies (the Omni Group's) are left out.
import {
  readFile,
  writeFile,
  readdir,
  stat,
  mkdir,
  rm,
} from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

import sharp from "sharp";

const [root, key] = process.argv.slice(2);
const web = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const iconsDir = path.resolve(web, "../icons");
const out = path.join(iconsDir, key);
const THIRD_PARTY = /^(Omni|NewsWatcher$|Fetch$)/; // not Apple's (some carry no copyright string)
// An app whose own copyright names someone else (Fetch: Dartmouth; NewsWatcher: Northwestern).
const foreign = (info) => {
  const c = `${info.NSHumanReadableCopyright ?? ""} ${info.CFBundleGetInfoString ?? ""} ${info.NSAppVersion ?? ""}`;
  return /copyright/i.test(c) && !/Apple|NeXT/.test(c);
};

// Successors' bundle identifiers by normalized name ("Process Viewer" = "ProcessViewer").
const norm = (s) => s.toLowerCase().replace(/[^a-z0-9]/g, "");
const ALIASES = {
  quicktimeplayer: "quicktimeplayer",
  helpviewer: "helpviewer",
  workspace: "finder",
};
const successor = new Map();
const versions = JSON.parse(
  await readFile(path.join(iconsDir, "versions.json"), "utf8")
);
for (const v of [...versions].reverse()) {
  // the oldest release's id wins
  let text;
  try {
    text = await readFile(path.join(iconsDir, v.key, "manifest.jsonl"), "utf8");
  } catch {
    continue;
  }
  for (const r of text
    .split("\n")
    .filter(Boolean)
    .map((l) => JSON.parse(l)))
    if (r.icon && !r.special && r.bundleId.startsWith("com.apple."))
      successor.set(norm(r.name), r.bundleId);
}

async function* apps(dir) {
  for (const e of await readdir(dir, { withFileTypes: true })) {
    if (!e.isDirectory()) continue;
    const p = path.join(dir, e.name);
    if (e.name.endsWith(".app")) yield p;
    yield* apps(p);
  }
}

const plist = (p) =>
  JSON.parse(
    execFileSync("plutil", ["-convert", "json", "-o", "-", p], {
      stdio: ["ignore", "pipe", "ignore"],
    }).toString()
  );

// The best image of a (possibly multi-image) NeXT TIFF, via ImageIO (tools/tiff2png).
const tiff2png = path.resolve(web, "../tools/tiff2png");
const toPng = (file, png) =>
  Number(execFileSync(tiff2png, [file, png]).toString().trim());

await rm(out, { recursive: true, force: true });
await mkdir(out, { recursive: true });
const records = [];
const seen = new Set();
for await (const app of apps(root)) {
  const name = path.basename(app, ".app");
  const res = path.join(app, "Resources");
  if (THIRD_PARTY.test(name)) continue;
  const rel = "/" + path.relative(root, app);
  // NeXT-style bundles keep Resources/Info-nextstep.plist (Rhapsody, Server 1.x) or
  // Resources/Info-macos.plist (DP1–2); a few have the later Contents layout.
  let info = {};
  for (const f of [
    path.join(res, "Info-nextstep.plist"),
    path.join(res, "Info-macos.plist"),
    path.join(app, "Support Files/Info-macosx.plist"), // DP2's interim layout
    path.join(app, "Contents/Info-macos.plist"),
    path.join(app, "Contents/Info.plist"),
  ]) {
    try {
      info = plist(f);
      break;
    } catch {}
  }
  if (foreign(info)) continue;
  const iconName =
    typeof info.NSIcon === "string"
      ? info.NSIcon
      : typeof info.CFBundleIconFile === "string"
        ? info.CFBundleIconFile
        : null;
  const record = { bundleId: "", name, path: rel, version: "", icon: null };
  let iconFile = null;
  if (iconName)
    for (const c of [
      iconName,
      iconName + ".tiff",
      iconName + ".tif",
      iconName + ".icns",
    ])
      for (const base of [
        res,
        path.join(res, "English.lproj"),
        path.join(app, "Contents/Resources"),
        path.join(app, "Support Files/Resources"),
        path.join(app, "Support Files/Resources/English.lproj"),
        path.join(app, "Support Files/Resources/Non-localized Resources"),
      ])
        try {
          const st = await stat(path.join(base, c));
          if (st.isFile() && st.size > 0) iconFile ??= path.join(base, c);
        } catch {} // EOModeler's EOapp.icns ships empty in DP2–3
  // No plist: the icon tools/next-root.sh took from the executable's __ICON segment.
  if (!iconFile)
    try {
      if ((await stat(path.join(res, "__ICON_app.tiff"))).size > 0)
        iconFile = path.join(res, "__ICON_app.tiff");
    } catch {}
  const alias = ALIASES[norm(name)];
  record.bundleId =
    successor.get(alias ?? norm(name)) ?? `com.apple.rhapsody.${name}`;
  if (seen.has(record.bundleId)) record.bundleId = `com.apple.rhapsody.${name}`; // e.g. a demo with a later namesake
  seen.add(record.bundleId);
  if (iconFile) {
    const png = path.join(out, ".tmp.png");
    const width = toPng(iconFile, png);
    const file = record.bundleId + ".webp";
    await sharp(png)
      .webp({ lossless: true, exact: true })
      .toFile(path.join(out, file));
    await rm(png);
    const source = iconFile.endsWith(".icns") ? "icns" : "tiff";
    Object.assign(record, {
      icon: file,
      px: width,
      source,
      iconFile: path.relative(app, iconFile),
    });
  }
  records.push(record);
}
await writeFile(
  path.join(out, "manifest.jsonl"),
  records.map((r) => JSON.stringify(r)).join("\n") + "\n"
);
console.log(
  `${key}: ${records.filter((r) => r.icon).length} icons from ${records.length} apps`
);
for (const r of records)
  console.log(
    `  ${r.icon ? r.px + "px" : "  -  "}  ${r.bundleId.padEnd(40)} ${r.path}`
  );

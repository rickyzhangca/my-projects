// Brings a newer upstream release into this fork, as a three-way merge of each file: the commit it
// was last taken from (package.json, "upstream") as the base, ours, and the new one.
//
//   pnpm --filter @my-projects/liquid-glass upstream --diff    what we changed from upstream
//   pnpm --filter @my-projects/liquid-glass upstream [ref]     merge a commit, tag or branch (main)
//
// The files already here are followed, and those they now import from upstream are added. A file of
// ours alone keeps its place: one of the same name upstream stops the merge, rename ours first.
// Conflicts are left marked in them, to settle by hand.
import { spawnSync } from "node:child_process";
import {
  mkdir,
  mkdtemp,
  readdir,
  readFile,
  rm,
  writeFile,
} from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("..", import.meta.url));
const manifest = path.join(root, "package.json");
const pkg = JSON.parse(await readFile(manifest, "utf-8"));
const { repository, directory, commit: base } = pkg.upstream;
const ref = process.argv[2] ?? "main";

const get = async (url) => {
  const res = await fetch(url);
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`${res.status} ${url}`);
  return res.text();
};
const fileAt = (sha, name) =>
  get(
    `https://raw.githubusercontent.com/${repository}/${sha}/${directory}/${name}`
  );
const shaOf = async (name) => {
  const found = await get(
    `https://api.github.com/repos/${repository}/commits/${encodeURIComponent(name)}`
  );
  if (!found) throw new Error(`No ${name} in ${repository}`);
  return JSON.parse(found).sha;
};
const git = (args) => {
  const run = spawnSync("git", args, { encoding: "utf-8" });
  // Both report differences or conflicts as a small positive status; more is a failure.
  if (run.status === null || run.status > 127) throw new Error(run.stderr);
  return run;
};

const files = (await readdir(path.join(root, "src"), { recursive: true }))
  .map((name) => name.split(path.sep).join("/"))
  .filter((name) => /\.tsx?$/u.test(name));
const temp = await mkdtemp(path.join(tmpdir(), "liquid-glass-"));
const put = async (name, text) => {
  const file = path.join(temp, name);
  await mkdir(path.dirname(file), { recursive: true });
  await writeFile(file, text);
  return file;
};

const showDiff = async () => {
  for (const name of files) {
    const text = await fileAt(base, name);
    if (text === null) {
      console.log(`${name}: ours alone`);
      continue;
    }
    const old = await put(name, text);
    const ours = path.join(root, "src", name);
    process.stdout.write(git(["diff", "--no-index", old, ours]).stdout);
  }
};

// What upstream's files import that is not here yet, and what that imports in turn.
const addImported = async (sha, texts) => {
  const known = new Set(files);
  const queue = texts.filter(({ now }) => now !== null);
  for (const { name, now } of queue) {
    for (const [, from] of now.matchAll(/from '(\.[^']+)'/gu)) {
      const stem = path.posix.join(path.posix.dirname(name), from);
      if (known.has(`${stem}.ts`) || known.has(`${stem}.tsx`)) continue;
      for (const added of [`${stem}.ts`, `${stem}.tsx`]) {
        // One after the other: most are found at the first.
        // oxlint-disable-next-line no-await-in-loop -- a file may add more to the queue
        const text = await fileAt(sha, added);
        if (text === null) continue;
        known.add(added);
        queue.push({ name: added, now: text });
        // oxlint-disable-next-line no-await-in-loop -- as above
        await writeFile(path.join(root, "src", added), text);
        console.log(`${added}: new, add it to "exports" if an app needs it`);
      }
    }
  }
};

const merge = async () => {
  const next = await shaOf(ref);
  if (next === base) {
    console.log(`Already at ${base.slice(0, 7)}.`);
    return;
  }
  // Everything is fetched before anything is written.
  const texts = await Promise.all(
    files.map(async (name) => ({
      name,
      was: await fileAt(base, name),
      now: await fileAt(next, name),
    }))
  );
  const taken = texts.filter(({ was, now }) => was === null && now !== null);
  if (taken.length > 0) {
    const names = taken.map(({ name }) => name).join(", ");
    throw new Error(`Upstream now has files named as ours: ${names}`);
  }
  await addImported(next, texts);
  for (const { name, was, now } of texts) {
    if (was === null) continue;
    if (now === null) {
      console.log(`${name}: gone upstream, kept here`);
      continue;
    }
    if (was === now) continue;
    const ours = path.join(root, "src", name);
    const { status } = git([
      "merge-file",
      "-L",
      "ours",
      "-L",
      "base",
      "-L",
      "upstream",
      ours,
      await put(`base/${name}`, was),
      await put(`next/${name}`, now),
    ]);
    console.log(`${name}: ${status ? `${status} conflicts` : "merged"}`);
  }
  pkg.upstream.commit = next;
  await writeFile(manifest, `${JSON.stringify(pkg, null, 2)}\n`);
  console.log(`${base.slice(0, 7)} -> ${next.slice(0, 7)}`);
};

try {
  await (ref === "--diff" ? showDiff() : merge());
} finally {
  await rm(temp, { recursive: true });
}

import { existsSync, globSync, readFileSync } from "node:fs";
import { basename, dirname, join } from "node:path";

import { describe, expect, it } from "vite-plus/test";

import { readSourceGraph } from "./source-graph.ts";

const root = join(import.meta.dirname, "..");
const graph = readSourceGraph(root);

/** Files directly in one folder; past this, group them by subject. */
const MAX_FOLDER_FILES = 45;

const DOCS = ["AGENTS.md", "src/cards/README.md", "docs/*.md"].flatMap(
  (pattern) => globSync(pattern, { cwd: root })
);
const FOLDERS = "src|tools|scripts|e2e|perf|docs|edge|agents|public";
/** Written by a command, so absent from a fresh checkout. */
const GENERATED =
  /^(?:src\/content\/generated|perf\/results|public\/apple-touch)/u;

const isTest = (path: string) => /\.test\.tsx?$|test-helpers/u.test(path);

/** Every name the app's modules import, by the module it comes from. */
const readUsedNames = () => {
  const used = new Map<string, Set<string>>();
  for (const { names, target, takesAll } of graph.flatMap(
    ({ imports }) => imports
  )) {
    const seen = used.get(target) ?? new Set<string>();
    for (const name of takesAll ? ["*"] : names) {
      seen.add(name);
    }
    used.set(target, seen);
  }
  return used;
};

/** Pairs of a document and what `pattern`'s first group finds in it. */
const findInDocs = (pattern: RegExp) =>
  DOCS.flatMap((doc) =>
    [...readFileSync(join(root, doc), "utf-8").matchAll(pattern)].map(
      ([, found]) => [doc, found]
    )
  );

describe("source structure", () => {
  it("keeps folders small enough to read at a glance", () => {
    const counts = new Map<string, number>();
    for (const path of globSync("src/**/*.{ts,tsx,wgsl,glsl}", { cwd: root })) {
      const folder = dirname(path);
      counts.set(folder, (counts.get(folder) ?? 0) + 1);
    }
    const crowded = [...counts].filter(([, count]) => count > MAX_FOLDER_FILES);

    expect(crowded, "group these folders by subject").toStrictEqual([]);
  });

  it("keeps lib below every other layer", () => {
    const upward = graph
      .filter(({ path }) => path.startsWith("src/lib/") && !isTest(path))
      .flatMap(({ imports, path }) =>
        imports
          .filter(({ target }) => !GENERATED.test(target))
          .filter(({ target }) => !/^src\/(?:lib|types|assets)\//u.test(target))
          .map(({ target }) => `${path} imports ${target}`)
      );

    expect(upward, "move the shared part down into lib or types").toStrictEqual(
      []
    );
  });

  it("exports only what another file imports", () => {
    const used = readUsedNames();
    const unused = graph
      .filter(({ path }) => path.startsWith("src/"))
      // React Router reads a route module's exports by name.
      .filter(({ path }) => !path.startsWith("src/router/"))
      .filter(({ path }) => !used.get(path)?.has("*"))
      .flatMap(({ exports, path }) =>
        exports
          .filter((name) => !used.get(path)?.has(name))
          .map((name) => `${path}: ${name}`)
      );

    expect(unused, "delete these, or drop their `export`").toStrictEqual([]);
  });

  it("leaves no module that nothing imports", () => {
    const used = readUsedNames();
    const orphans = graph
      .map(({ path }) => path)
      .filter((path) => /^src\/[^/]+\//u.test(path) && !isTest(path))
      .filter((path) => !path.startsWith("src/router/") && !used.has(path))
      .filter((path) => path !== "src/test-utils/vitest.setup.ts");

    expect(orphans, "delete these").toStrictEqual([]);
  });

  it("names only files that exist in the docs", () => {
    const paths = findInDocs(
      new RegExp(`(?<![\\w./-])((?:${FOLDERS})/[\\w./*{},-]*\\w/?)`, "gu")
    ).filter(([, path]) => !/[*{]/u.test(path));
    const missing = paths.filter(
      ([, path]) => !(existsSync(join(root, path)) || GENERATED.test(path))
    );

    expect(missing, "update the docs").toStrictEqual([]);

    const files = new Set(
      [
        `{${FOLDERS.replaceAll("|", ",")}}/**/*.*`,
        "../../packages/**/*.*",
        "*.*",
      ]
        .flatMap((pattern) =>
          globSync(pattern, { cwd: root, exclude: ["**/node_modules"] })
        )
        .map((path) => basename(path))
    );
    const unknown = findInDocs(
      /`(?!src\/content\/generated)(?:[\w./@-]*\/)?(\w[\w.-]*\.(?:tsx?|wgsl|glsl|mjs|py|css))`/gu
    ).filter(([, name]) => !files.has(name));

    expect(unknown, "update the docs").toStrictEqual([]);
  });
});

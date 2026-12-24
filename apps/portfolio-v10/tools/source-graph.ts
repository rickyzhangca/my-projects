import { existsSync, globSync, readFileSync, statSync } from "node:fs";
import { dirname, join, relative } from "node:path";

/** What one module takes from another: names, or everything at once. */
interface SourceImport {
  /** Empty when the module only runs the other one, or takes all of it. */
  names: string[];
  takesAll: boolean;
  target: string;
}

export interface SourceFile {
  exports: string[];
  imports: SourceImport[];
  path: string;
}

const SOURCES = ["src", "tools", "e2e", "perf"].map(
  (folder) => `${folder}/**/*.{ts,tsx}`
);
const SUFFIXES = ["", ".ts", ".tsx", "/index.ts", "/index.tsx"];
const COMMENT = /\/\*[\s\S]*?\*\/|(?<=^|\s)\/\/.*$/gmu;
const STATIC =
  /\b(?:import|export)\s+(?:type\s+)?([^"';()=]*?)\s*from\s*["']([^"']+)["']/gu;
const DYNAMIC =
  /(?:import(?:Actual|Original)?(?:<[^>]*>)?\(\s*|\bimport\s+|\bmock\(\s*)["']([^"']+)["']/gu;
/** A worker's file, which a URL names relative to the module. */
const BESIDE =
  /new URL\(\s*["'](?:\.\/)?([^"']+\.tsx?)["'],\s*import\.meta\.url/gu;
const DECLARED =
  /^export\s+(?:declare\s+)?(?:async\s+)?(?:const|let|function\*?|class|interface|type|enum)\s+([\w$]+)/gmu;
const LISTED = /^export\s+(?:type\s+)?\{([^}]*)\}/gmu;

const isFile = (path: string) => existsSync(path) && statSync(path).isFile();

/** The names of a `{ a, type B, c as d }` list, on the side asked for. */
const readNames = (list: string, side: "local" | "outer") =>
  list
    .split(",")
    .map((entry) => entry.trim().replace(/^type\s+/u, ""))
    .filter(Boolean)
    .map((entry) => {
      const [local, outer = local] = entry.split(/\s+as\s+/u);
      return side === "local" ? local : outer;
    });

const resolveSource = (root: string, from: string, specifier: string) => {
  const [path] = specifier.split("?");
  let base: string;
  if (path.startsWith("@/")) {
    base = join(root, "src", path.slice(2));
  } else if (path.startsWith(".")) {
    base = join(root, dirname(from), path);
  } else {
    return null;
  }
  const found = SUFFIXES.map((suffix) => base + suffix).find(isFile);
  return found ? relative(root, found) : null;
};

const readSource = (root: string, path: string): SourceFile => {
  const text = readFileSync(join(root, path), "utf-8").replaceAll(COMMENT, "");
  const imports: SourceImport[] = [];
  const add = (specifier: string, names: string[], takesAll: boolean) => {
    const target = resolveSource(root, path, specifier);
    if (target) {
      imports.push({ names, takesAll, target });
    }
  };
  for (const [, clause, specifier] of text.matchAll(STATIC)) {
    const list = /\{([^}]*)\}/u.exec(clause)?.[1];
    const names = list ? readNames(list, "local") : [];
    if (/^[\w$]+/u.test(clause)) {
      names.push("default");
    }
    add(specifier, names, clause.includes("*"));
  }
  for (const [, specifier] of text.matchAll(DYNAMIC)) {
    add(specifier, [], true);
  }
  for (const [, file] of text.matchAll(BESIDE)) {
    add(`./${file}`, [], true);
  }
  const exports = [...text.matchAll(DECLARED)].map(([, name]) => name);
  for (const [, list] of text.matchAll(LISTED)) {
    exports.push(...readNames(list, "outer"));
  }
  return { exports, imports, path };
};

/** Every TypeScript module of the app, with what it exports and imports. */
export const readSourceGraph = (root: string): SourceFile[] =>
  globSync(SOURCES, { cwd: root })
    .filter((path) => !/\/generated\/|__snapshots__|\.d\.ts$/u.test(path))
    .toSorted()
    .map((path) => readSource(root, path));

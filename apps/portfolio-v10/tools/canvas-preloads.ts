/** What the lamp's first view imports once the desk is up, beside its room. */
const LAMP_ENTRIES = [
  "src/components/lighting/lamp/lamp-desk.ts",
  "src/components/lighting/folder/folder-renderer.ts",
  "src/components/lighting/paper/paper-renderer.ts",
  "src/components/lighting/map/map-renderer.ts",
  "src/components/lighting/surface/lit-sprite.ts",
  "src/cards/streetmap/streetmap-sheet.tsx",
  "src/cards/swag-cover/swag-bag-controller.ts",
];

/**
 * The worker those renderers wait for. Browsers fetch a worker's script after
 * every image, which held the entrance until the last of them.
 */
const LAMP_WORKER = /\/desk\.worker-[^/]+\.js$/u;

interface ManifestChunk {
  file: string;
  imports?: string[];
}

export function getCanvasPreloads(manifest: Record<string, ManifestChunk>) {
  const collectFiles = (entry: string) => {
    const files = new Set<string>();
    const collect = (key: string) => {
      const chunk = manifest[key];
      if (!chunk) {
        throw new Error(`Missing chunk in manifest: ${key}`);
      }
      if (files.has(chunk.file)) {
        return;
      }
      files.add(chunk.file);
      for (const dependency of chunk.imports ?? []) {
        collect(dependency);
      }
    };
    collect(entry);
    return files;
  };
  const compact = collectFiles("src/app-compact.tsx");
  const desktop = collectFiles("src/app-desktop.tsx");
  const shell = collectFiles(
    "src/router/root.tsx?__react-router-build-client-route"
  );
  const lamp = new Set(
    LAMP_ENTRIES.flatMap((entry) => [...collectFiles(entry)])
  );
  const worker = Object.values(manifest).find(({ file }) =>
    LAMP_WORKER.test(file)
  );
  if (!worker) {
    throw new Error("Missing the desk's worker in the manifest");
  }
  lamp.add(worker.file);
  return {
    /** What only the desktop layout runs, and what its lamp adds to that. */
    desktop: [...desktop].filter(
      (file) => !(compact.has(file) || shell.has(file))
    ),
    lamp: [...lamp].filter((file) => !(desktop.has(file) || shell.has(file))),
    shared: [...compact].filter((file) => desktop.has(file)),
    viewportOnly: [
      ...[...compact].filter((file) => !desktop.has(file)),
      ...[...desktop].filter((file) => !compact.has(file)),
    ].filter((file) => !shell.has(file)),
  };
}

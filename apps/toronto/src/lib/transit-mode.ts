import { loadChunk } from "./transit-data";
import type { Chunk, ModeIndex } from "./transit-data";
import type { TransitGL, View } from "./transit-gl";
import type { Segments, Stops } from "./transit-passes";
import { MAX_GROUPS } from "./transit-shaders";
import type { Box } from "./worker-tiles";

// One mode's data: the chunks loaded near the view and what of them is on the GPU.

// Chunks load this far around the view (times its size), so panning finds them there.
const AHEAD = 0.5;

export interface ModeData {
  index: ModeIndex;
  requested: Set<string>;
  chunks: Map<string, Chunk>;
  dirty: boolean;
  lines?: Segments;
  links?: Segments;
  stops?: Stops;
  colours: Float32Array;
  dashed: Float32Array;
}

export const createModeData = (index: ModeIndex): ModeData => ({
  index,
  requested: new Set(),
  chunks: new Map(),
  dirty: true,
  colours: new Float32Array(MAX_GROUPS * 4),
  dashed: new Float32Array(MAX_GROUPS),
});

const fetchChunk = async (
  base: string,
  file: string,
  d: ModeData,
  onLoaded: () => void,
  onFailed: () => void
) => {
  let chunk: Chunk;
  try {
    chunk = await loadChunk(base, file, d.index);
  } catch {
    d.requested.delete(file);
    onFailed();
    return;
  }
  d.chunks.set(file, chunk);
  d.dirty = true;
  onLoaded();
};

/** Asks for the mode's chunks near the view. */
export const fetchNear = (
  base: string,
  d: ModeData,
  view: View,
  onLoaded: () => void,
  onFailed: () => void
) => {
  const [w, h] = [view.size[0] / view.k, view.size[1] / view.k];
  const near: Box = [
    view.origin[0] - w * AHEAD,
    view.origin[1] - h * AHEAD,
    view.origin[0] + w * (1 + AHEAD),
    view.origin[1] + h * (1 + AHEAD),
  ];
  for (const { box, file } of d.index.chunks) {
    if (d.requested.has(file)) {
      continue;
    }
    if (
      box[0] > near[2] ||
      box[2] < near[0] ||
      box[1] > near[3] ||
      box[3] < near[1]
    ) {
      continue;
    }
    d.requested.add(file);
    void fetchChunk(base, file, d, onLoaded, onFailed);
  }
};

const join = (parts: Float32Array[]) => {
  const out = new Float32Array(parts.reduce((n, p) => n + p.length, 0));
  let at = 0;
  for (const p of parts) {
    out.set(p, at);
    at += p.length;
  }
  return out;
};

/** The mode's loaded chunks onto the GPU. */
export const upload = (gl: TransitGL, d: ModeData) => {
  const chunks = [...d.chunks.values()];
  // Group by group, whichever chunk each line is in, so a group is over the ones before it everywhere.
  d.lines = gl.segments(
    join(d.index.lines.flatMap((_, g) => chunks.map((c) => c.segments[g]))),
    d.lines
  );
  d.links = gl.segments(join(chunks.map((c) => c.links)), d.links);
  d.stops = gl.stops(
    d.index.stops.map((_, g) => join(chunks.map((c) => c.stops[g]))),
    d.stops
  );
  d.dirty = false;
};

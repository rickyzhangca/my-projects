import { load } from "./worker-tiles";
import type { Box } from "./worker-tiles";

// The transit data from scripts/transit.py: per mode, its line and stop groups and its chunks (binary, by area; the
// format is in that script's docstring), read into what the GPU draws (transit-gl.ts).

export type Mode = "subway" | "streetcar" | "regional";
export type State = "open" | "building";
export type Kind = "station" | "interchange" | "stop";

export interface LineGroup {
  /** Subway lines have their own; the rest use their mode's colour. */
  colour?: string;
  state: State;
}

export interface StopGroup {
  state: State;
  kind: Kind;
}

export interface ModeIndex {
  lines: LineGroup[];
  stops: StopGroup[];
  chunks: { box: Box; file: string }[];
}

export interface TransitIndex {
  version: 2;
  /** (Data from before a mode was added doesn't have it.) */
  modes: Partial<Record<Mode, ModeIndex>>;
}

/** Floats per segment: x0, y0, x1, y1, distance along the line at x0, y0 (map px), and its group. */
export const SEGMENT = 6;

/** One chunk, ready for the GPU. */
export interface Chunk {
  /** Per line group: its segments, SEGMENT floats each (drawn group by group, bottom to top). */
  segments: Float32Array[];
  /** Interchange links, as segments (group 0). */
  links: Float32Array;
  /** Per stop group: x, y (map px) of each stop. */
  stops: Float32Array[];
}

export const loadIndex = async (base: string): Promise<TransitIndex> => {
  const r = await load(`${base}transit/index.json`, { cache: "no-cache" });
  // oxlint-disable-next-line typescript/no-unsafe-assignment -- our own generated file; its version is checked below
  const index: TransitIndex = await r.json();
  if (index.version !== 2) {
    throw new Error(`transit index version ${String(index.version)}`);
  }
  return index;
};

export const loadChunk = async (
  base: string,
  file: string,
  index: ModeIndex
): Promise<Chunk> => {
  const r = await load(`${base}transit/${file}.bin`);
  return parse(await r.arrayBuffer(), index.lines.length, index.stops.length);
};

const parse = (
  buf: ArrayBuffer,
  lineGroups: number,
  stopGroups: number
): Chunk => {
  const head = new DataView(buf, 0, 32);
  const u32 = (i: number) => head.getUint32(i * 4, true);
  if (u32(0) !== 2) {
    throw new Error(`transit chunk version ${u32(0)}`);
  }
  const [nLines, nPoints, nStops, nLinks] = [u32(1), u32(2), u32(3), u32(4)];
  const ox = head.getFloat32(20, true);
  const oy = head.getFloat32(24, true);
  const q = head.getFloat32(28, true);
  // (Little-endian, like every device that runs WebGL.)
  const lines = new Uint16Array(buf, 32, nLines * 2);
  const points = new Uint16Array(buf, 32 + nLines * 4, nPoints * 2);
  // Skip the reserved, 4-byte-aligned space in v2.
  const at = 32 + (nLines + nPoints) * 4 + Math.ceil(nPoints / 4) * 4;
  const stops = new Uint16Array(buf, at, nStops * 4);
  const links = new Uint16Array(buf, at + nStops * 8, nLinks * 4);

  const segments: number[][] = Array.from({ length: lineGroups }, () => []);
  let p = 0;
  for (let l = 0; l < nLines; l += 1) {
    const group = lines[l * 2];
    const n = lines[l * 2 + 1];
    let along = 0;
    for (let i = 0; i < n - 1; i += 1, p += 1) {
      const x0 = ox + points[p * 2] * q;
      const y0 = oy + points[p * 2 + 1] * q;
      const x1 = ox + points[p * 2 + 2] * q;
      const y1 = oy + points[p * 2 + 3] * q;
      segments[group]?.push(x0, y0, x1, y1, along, group);
      along += Math.hypot(x1 - x0, y1 - y0);
    }
    p += 1;
  }

  const byGroup: number[][] = Array.from({ length: stopGroups }, () => []);
  for (let i = 0; i < nStops; i += 1) {
    byGroup[stops[i * 4 + 2]]?.push(
      ox + stops[i * 4] * q,
      oy + stops[i * 4 + 1] * q
    );
  }

  const linkSegments = new Float32Array(nLinks * SEGMENT);
  for (let i = 0; i < nLinks; i += 1) {
    const [x0, y0, x1, y1] = links.subarray(i * 4, i * 4 + 4);
    linkSegments.set(
      [ox + x0 * q, oy + y0 * q, ox + x1 * q, oy + y1 * q, 0, 0],
      i * SEGMENT
    );
  }
  return {
    segments: segments.map((g) => new Float32Array(g)),
    links: linkSegments,
    stops: byGroup.map((g) => new Float32Array(g)),
  };
};

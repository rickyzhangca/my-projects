import { classifyBatch } from "./dev-methods";
import type { MethodGroup } from "./dev-methods";
import { tileId } from "./tile-id";

export interface DevSource {
  id: string;
  label: string;
  detail: string;
  kind: "local" | "r2";
  base: string;
}

export interface DevSourcesResponse {
  defaultBase: string;
  sources: DevSource[];
}

export interface RegistryBatch {
  source: string;
  model?: string;
  prompt?: string;
  host?: string;
  note?: string;
}

export interface RegistryTile {
  batch: string;
  created: string;
  sha1: string;
  cost_usd?: number;
  note?: string;
}

export interface RegistrySeam {
  batch: string;
  c: number;
  r: number;
  dc: number;
  dr: number;
  box: [number, number, number, number];
  created: string;
  sha1: string;
}

export interface DevRegistry {
  version: number;
  batches: Record<string, RegistryBatch>;
  tiles: Record<string, RegistryTile>;
  seams: Record<string, RegistrySeam>;
}

export interface ParsedRegistry {
  raw: DevRegistry;
  grid: Map<string, { tile: RegistryTile; group: MethodGroup; seams: number }>;
  counts: Record<MethodGroup, number>;
  seamCount: number;
}

let sourcesPromise: Promise<DevSourcesResponse> | null = null;
let registryPromise: Promise<ParsedRegistry | null> | null = null;

const fetchSources = async (): Promise<DevSourcesResponse> => {
  const res = await fetch("/__dev/sources.json", { cache: "no-cache" });
  if (!res.ok) {
    throw new Error(`Failed to load dev sources (${res.status})`);
  }
  // oxlint-disable-next-line typescript/no-unsafe-assignment -- served by our own dev server
  const sources: DevSourcesResponse = await res.json();
  return sources;
};

export const loadDevSources = async (): Promise<DevSourcesResponse> => {
  sourcesPromise ??= fetchSources();
  return await sourcesPromise;
};

const parseRegistry = (raw: DevRegistry): ParsedRegistry => {
  const seamCounts = new Map<string, number>();
  for (const sm of Object.values(raw.seams ?? {})) {
    const k1 = tileId(sm.c, sm.r);
    const k2 = tileId(sm.c + sm.dc, sm.r + sm.dr);
    seamCounts.set(k1, (seamCounts.get(k1) ?? 0) + 1);
    seamCounts.set(k2, (seamCounts.get(k2) ?? 0) + 1);
  }
  const grid: ParsedRegistry["grid"] = new Map();
  const counts: Record<MethodGroup, number> = {
    sunburst: 0,
    "2511-v1": 0,
    "2511-v2": 0,
    procedural: 0,
    other: 0,
  };
  for (const [id, tile] of Object.entries(raw.tiles ?? {})) {
    const group = classifyBatch(tile.batch, raw.batches[tile.batch]?.source);
    counts[group] += 1;
    grid.set(id, { tile, group, seams: seamCounts.get(id) ?? 0 });
  }
  return {
    raw,
    grid,
    counts,
    seamCount: Object.keys(raw.seams ?? {}).length,
  };
};

const fetchRegistry = async (): Promise<ParsedRegistry | null> => {
  try {
    const res = await fetch("/__dev/registry.json", { cache: "no-cache" });
    if (!res.ok) {
      return null;
    }
    // oxlint-disable-next-line typescript/no-unsafe-assignment -- the project's own registry, served by our dev server
    const raw: DevRegistry = await res.json();
    return parseRegistry(raw);
  } catch {
    return null;
  }
};

export const loadDevRegistry = async (): Promise<ParsedRegistry | null> => {
  registryPromise ??= fetchRegistry();
  return await registryPromise;
};

const pad = (n: number) => String(n).padStart(2, "0");

export const formatCreated = (iso: string): string => {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) {
    return iso.slice(0, 16).replace("T", " ");
  }
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
};

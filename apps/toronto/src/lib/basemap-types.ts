export type Lod = "lo" | "hi";
export type Kind = "water" | "river" | "motorway" | "primary" | "secondary";

export interface LodFile {
  q: number;
  /** Everything fades out towards the data's edges: per edge, a gradient from [x0, y0] (clear) to [x1, y1] (opaque), map px. */
  fade: [number, number, number, number][];
  kinds: Partial<Record<Kind, number[][][]>>;
}

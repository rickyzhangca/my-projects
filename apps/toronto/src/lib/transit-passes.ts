import type { RGBA } from "./transit-gl";

// What TransitGL (transit-gl.ts) holds on the GPU and takes to draw it.

/** Segments on the GPU (a mode's lines, or its interchange links). */
export interface Segments {
  vao: WebGLVertexArrayObject;
  buffer: WebGLBuffer;
  count: number;
}

/** Stops on the GPU: one buffer, a range per group. */
export interface Stops {
  vao: WebGLVertexArrayObject;
  buffer: WebGLBuffer;
  ranges: { first: number; count: number }[];
}

export interface LinePass {
  /** Half the line's width, CSS px. */
  half: number;
  /** Per group, its colour and whether it's dashed (ignored with `colour`). */
  colours?: Float32Array;
  dashed?: Float32Array;
  /** One colour for every segment. */
  colour?: RGBA;
  dash: boolean;
}

export interface StopPass {
  r: number;
  lw: number;
  fill: RGBA;
  stroke: RGBA;
  opacity: number;
}

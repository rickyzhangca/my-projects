import meshUrl from "@/assets/timecar/delorean-mesh.bin?url";

import { PHOTO } from "../track";

/** The car's length in its photo's scale, metres: the mesh has its own unit. */
const CAR_LENGTH = 4.216;
const POSITION_STEPS = 16_383;
export const ATLAS_STEPS = 8191;
const HEADER_BYTES = 16;
/** The kind of a window's vertices. */
const GLASS = 16;

/** Bytes of each vertex's surface, and where its kind is in them. */
export const SURFACE = { bytes: 8, kind: 6 };

export interface CarMesh {
  /** Per vertex: its place on the baked atlas, over ATLAS_STEPS, y up. */
  atlas: Uint16Array;
  /** Where in the index its windows start: they come last. */
  glassFrom: number;
  index: Uint32Array;
  /**
   * How far the photo's middle lies from the line the car stands on, metres
   * towards its left: it is seen from an angle, so its roof leans over.
   */
  middle: number;
  /** Per vertex: x ahead, y to its left, z up, metres. */
  positions: Float32Array;
  /** Per vertex: normal and occlusion, metal, rough and kind. */
  surfaces: Uint8Array;
}

/** Undoes tools/bake-timecar-mesh.py's packing: delta-coded streams. */
export const readCarMesh = (buffer: ArrayBuffer): CarMesh => {
  const bytes = new Uint8Array(buffer);
  const header = new DataView(buffer, 0, HEADER_BYTES);
  const count = header.getUint32(4, true);
  const indexCount = header.getUint32(8, true);
  let at = HEADER_BYTES;
  /** Each step between neighbours fits 16 bits; the values need not. */
  const readWide = (length: number, write: (i: number, v: number) => void) => {
    let value = 0;
    for (let i = 0; i < length; i += 1) {
      const step = bytes[at + i] + bytes[at + length + i] * 256;
      value += step > 0x7f_ff ? step - 0x1_00_00 : step;
      write(i, value);
    }
    at += length * 2;
  };
  const readBytes = (write: (i: number, v: number) => void) => {
    let value = 0;
    for (let i = 0; i < count; i += 1) {
      value = (value + bytes[at + i]) & 0xff;
      write(i, value);
    }
    at += count;
  };
  const positions = new Float32Array(count * 3);
  for (let axis = 0; axis < 3; axis += 1) {
    readWide(count, (i, value) => {
      positions[i * 3 + axis] = value / POSITION_STEPS;
    });
  }
  const surfaces = new Uint8Array(count * SURFACE.bytes);
  // Normal, occlusion, metal and rough, in the order they are packed.
  for (const offset of [0, 1, 2, 3, 4, 5]) {
    readBytes((i, value) => {
      surfaces[i * SURFACE.bytes + offset] = value;
    });
  }
  const atlas = new Uint16Array(count * 2);
  for (const axis of [0, 1]) {
    readWide(count, (i, value) => {
      atlas[i * 2 + axis] = value;
    });
  }
  for (let i = 0; i < count; i += 1) {
    surfaces[i * SURFACE.bytes + SURFACE.kind] = bytes[at + i];
    // Shares four signed bytes with the normal.
    surfaces[i * SURFACE.bytes + 3] -= 128;
  }
  at += count;
  const index = new Uint32Array(indexCount);
  readWide(indexCount, (i, value) => {
    index[i] = value;
  });

  const glassFrom = index.findIndex(
    (vertex) => surfaces[vertex * SURFACE.bytes + SURFACE.kind] >= GLASS
  );
  let ahead = 0;
  for (let i = 0; i < count; i += 1) {
    ahead = Math.max(ahead, positions[i * 3]);
  }
  const metres = CAR_LENGTH / 2 / ahead;
  let low = Number.POSITIVE_INFINITY;
  let high = Number.NEGATIVE_INFINITY;
  for (let i = 0; i < positions.length; i += 1) {
    positions[i] *= metres;
  }
  for (let i = 0; i < count; i += 1) {
    const seen =
      positions[i * 3 + 1] * Math.cos(PHOTO.tilt) -
      positions[i * 3 + 2] * Math.sin(PHOTO.tilt);
    low = Math.min(low, seen);
    high = Math.max(high, seen);
  }
  return {
    atlas,
    glassFrom,
    index,
    middle: (low + high) / 2,
    positions,
    surfaces,
  };
};

export const loadCarMesh = async () => {
  const response = await fetch(meshUrl);
  if (!(response.ok && response.body)) {
    throw new Error("The car's mesh did not load");
  }
  const stream = response.body.pipeThrough(new DecompressionStream("gzip"));
  return readCarMesh(await new Response(stream).arrayBuffer());
};

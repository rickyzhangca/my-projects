export interface LevelGrid {
  tx0: number;
  ty0: number;
  w: number;
  h: number;
  hashes: Uint8Array;
}

export const HASH_BYTES = 6;
// "TTL1", little-endian
const MAGIC = 0x31_4c_54_54;
export const HEX = Array.from({ length: 256 }, (_, i) =>
  i.toString(16).padStart(2, "0")
);

export const parseLevel = (buf: ArrayBuffer): LevelGrid => {
  const view = new DataView(buf);
  if (view.getUint32(0, true) !== MAGIC) {
    throw new Error("bad tile index level");
  }
  return {
    tx0: view.getInt32(4, true),
    ty0: view.getInt32(8, true),
    w: view.getUint32(12, true),
    h: view.getUint32(16, true),
    hashes: new Uint8Array(buf, 20),
  };
};

export const base64 = (s: string): Uint8Array<ArrayBuffer> =>
  Uint8Array.from(atob(s), (c) => c.codePointAt(0) ?? 0);

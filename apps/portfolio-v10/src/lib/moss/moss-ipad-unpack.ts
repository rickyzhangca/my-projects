/** The iPad's mesh as `pack` in tools/blender/ipad-pro-bake.py writes it. */

const HEADER_BYTES = 8;
/** x, y, z, material and occlusion, normal u, v. */
const COLUMNS = 6;
export const IPAD_VERTEX_BYTES = COLUMNS * 2;

/** Undoes the differences: low bytes, then high bytes, zigzag. */
const readColumn = (
  bytes: Uint8Array,
  start: number,
  count: number,
  write: (index: number, value: number) => void
) => {
  let value = 0;
  for (let i = 0; i < count; i += 1) {
    const zigzag = bytes[start + i] + bytes[start + count + i] * 256;
    value += zigzag % 2 === 0 ? zigzag / 2 : -(zigzag + 1) / 2;
    write(i, value);
  }
  return start + count * 2;
};

export const unpackIpadMesh = (buffer: ArrayBuffer) => {
  const header = new DataView(buffer);
  const vertexCount = header.getUint32(0, true);
  const indexCount = header.getUint32(4, true);
  const bytes = new Uint8Array(buffer);
  const vertices = new Int16Array(vertexCount * COLUMNS);
  const indices = new Uint16Array(indexCount);
  let at = HEADER_BYTES;
  for (let column = 0; column < COLUMNS; column += 1) {
    at = readColumn(bytes, at, vertexCount, (i, value) => {
      vertices[i * COLUMNS + column] = value;
    });
  }
  at = readColumn(bytes, at, indexCount, (i, value) => {
    indices[i] = value;
  });
  if (at !== bytes.length) {
    throw new Error("The iPad mesh is cut short");
  }
  return { indices, vertices };
};

import meshUrl from "@/assets/moss-world/ipad-pro.mesh?url";
import { unpackIpadMesh } from "@/lib/moss/moss-ipad-unpack";

const BUF_VERTEX_COPY = 0x28;
const BUF_INDEX_COPY = 0x18;

export interface IpadMesh {
  indexCount: number;
  indices: GPUBuffer;
  vertices: GPUBuffer;
}

export const fetchIpadMesh = async () => {
  const response = await fetch(meshUrl);
  if (!(response.ok && response.body)) {
    throw new Error(`iPad mesh request failed (${response.status})`);
  }
  const unzipped = response.body.pipeThrough(new DecompressionStream("gzip"));
  return unpackIpadMesh(await new Response(unzipped).arrayBuffer());
};

export const uploadIpadMesh = (
  device: GPUDevice,
  { indices, vertices }: ReturnType<typeof unpackIpadMesh>
): IpadMesh => {
  const upload = (
    label: string,
    data: Int16Array<ArrayBuffer> | Uint16Array<ArrayBuffer>,
    usage: number
  ) => {
    const buffer = device.createBuffer({
      label,
      size: Math.ceil(data.byteLength / 4) * 4,
      usage,
    });
    // Three 16-bit indices to a triangle can leave half a word over.
    const whole = data.length - (data.length % 2);
    device.queue.writeBuffer(buffer, 0, data, 0, whole);
    if (whole < data.length) {
      device.queue.writeBuffer(
        buffer,
        whole * 2,
        new Uint16Array([data[whole], 0])
      );
    }
    return buffer;
  };
  return {
    indexCount: indices.length,
    indices: upload("Moss iPad indices", indices, BUF_INDEX_COPY),
    vertices: upload("Moss iPad vertices", vertices, BUF_VERTEX_COPY),
  };
};

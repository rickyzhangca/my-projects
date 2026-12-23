import { takeTurn } from "../take-turn";
import { type CarMesh, SURFACE } from "./car/car-mesh";
import { createBurnMap, FLAMES } from "./fire";
import { MAX_SPARKS, SPARK_FLOATS } from "./sparks";
import { UNITS } from "./units";

export interface Sheets {
  burst: ImageBitmap;
  fire: ImageBitmap;
}

const bind = (
  gl: WebGL2RenderingContext,
  target: number,
  data: BufferSource
) => {
  gl.bindBuffer(target, gl.createBuffer());
  gl.bufferData(target, data, gl.STATIC_DRAW);
};

const createCar = (gl: WebGL2RenderingContext, mesh: CarMesh) => {
  const array = gl.createVertexArray();
  gl.bindVertexArray(array);
  bind(gl, gl.ARRAY_BUFFER, mesh.positions as BufferSource);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0);
  bind(gl, gl.ARRAY_BUFFER, mesh.surfaces as BufferSource);
  // Normal with occlusion; metal, rough and kind: 4 bytes each.
  for (const [slot, type] of [
    [1, gl.BYTE],
    [2, gl.UNSIGNED_BYTE],
  ] as const) {
    gl.enableVertexAttribArray(slot);
    gl.vertexAttribPointer(slot, 4, type, true, SURFACE.bytes, (slot - 1) * 4);
  }
  bind(gl, gl.ARRAY_BUFFER, mesh.atlas as BufferSource);
  gl.enableVertexAttribArray(3);
  gl.vertexAttribPointer(3, 2, gl.UNSIGNED_SHORT, false, 0, 0);
  bind(gl, gl.ELEMENT_ARRAY_BUFFER, mesh.index as BufferSource);
  return array;
};

const createTexture = (gl: WebGL2RenderingContext, unit: number) => {
  gl.activeTexture(gl.TEXTURE0 + unit);
  gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
  for (const [name, value] of [
    [gl.TEXTURE_MIN_FILTER, gl.LINEAR],
    [gl.TEXTURE_MAG_FILTER, gl.LINEAR],
    [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE],
    [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE],
  ] as const) {
    gl.texParameteri(gl.TEXTURE_2D, name, value);
  }
};

const createSheet = (
  gl: WebGL2RenderingContext,
  unit: number,
  sheet: ImageBitmap
) => {
  createTexture(gl, unit);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, gl.RED, gl.UNSIGNED_BYTE, sheet);
  gl.activeTexture(gl.TEXTURE0);
};

/** How the ground burns (fire.ts), taken in anew each frame. */
const createBurn = (gl: WebGL2RenderingContext) => {
  const map = createBurnMap();
  const size = [FLAMES, 2] as const;
  const format = [gl.RGBA, gl.UNSIGNED_BYTE] as const;
  createTexture(gl, UNITS.burn);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, ...size, 0, ...format, map);
  gl.activeTexture(gl.TEXTURE0);
  return {
    map,
    upload: () => {
      gl.activeTexture(gl.TEXTURE0 + UNITS.burn);
      gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, ...size, ...format, map);
      gl.activeTexture(gl.TEXTURE0);
    },
  };
};

export const createLayerBuffers = (
  gl: WebGL2RenderingContext,
  mesh: CarMesh,
  sheets: Sheets
) => {
  const empty = gl.createVertexArray();
  const car = createCar(gl, mesh);
  const burn = createBurn(gl);
  const sparks = new Float32Array(MAX_SPARKS * SPARK_FLOATS);
  const spark = gl.createVertexArray();
  gl.bindVertexArray(spark);
  const sparkBuffer = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, sparkBuffer);
  gl.bufferData(gl.ARRAY_BUFFER, sparks.byteLength, gl.DYNAMIC_DRAW);
  for (const slot of [0, 1]) {
    gl.enableVertexAttribArray(slot);
    gl.vertexAttribPointer(slot, 4, gl.FLOAT, false, 32, slot * 16);
    gl.vertexAttribDivisor(slot, 1);
  }
  gl.bindVertexArray(null);
  /** Each takes a frame of its own (take-turn.ts). */
  const fillSheets = async () => {
    await takeTurn(() => createSheet(gl, UNITS.fire, sheets.fire));
    await takeTurn(() => createSheet(gl, UNITS.burst, sheets.burst));
  };
  return { burn, car, empty, fillSheets, spark, sparkBuffer, sparks };
};

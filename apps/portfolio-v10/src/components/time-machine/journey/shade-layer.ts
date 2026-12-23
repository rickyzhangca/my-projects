import { type DeskItem, getRaisedItems } from "../desk/desk-items";

/** Its middle and half its size; its turn, corners and thickness; its base. */
export const SHADE_FLOATS = 9;
const MOST = 64;

/** Fills in a card for each item that throws a shadow; how many there are. */
export const writeShades = (data: Float32Array, items: readonly DeskItem[]) => {
  let count = 0;
  for (const { base, hasSides, outline, top } of items) {
    if (hasSides && count < MOST) {
      const { cosA, cx, cy, halfH, halfW, radius, sinA } = outline;
      const corner = Math.min(radius, halfW, halfH);
      data.set(
        [cx, cy, halfW, halfH, cosA, sinA, corner, top - base, base],
        count * SHADE_FLOATS
      );
      count += 1;
    }
  }
  return count;
};

/** The shadows the desk's items throw on it, a card of ground to each. */
export const createShadeLayer = (gl: WebGL2RenderingContext) => {
  const array = gl.createVertexArray();
  const buffer = gl.createBuffer();
  const data = new Float32Array(MOST * SHADE_FLOATS);
  gl.bindVertexArray(array);
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
  gl.bufferData(gl.ARRAY_BUFFER, data.byteLength, gl.DYNAMIC_DRAW);
  for (const [slot, size] of [4, 4, 1].entries()) {
    gl.enableVertexAttribArray(slot);
    gl.vertexAttribPointer(
      slot,
      size,
      gl.FLOAT,
      false,
      SHADE_FLOATS * 4,
      slot * 16
    );
    gl.vertexAttribDivisor(slot, 1);
  }
  gl.bindVertexArray(null);
  let built: readonly DeskItem[] | undefined;
  let count = 0;
  return {
    array,
    /** Over the ground, and behind the items, whose depth is there already. */
    draw: () => {
      const { items } = getRaisedItems();
      if (items !== built) {
        built = items;
        count = writeShades(data, items);
        gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
        gl.bufferSubData(gl.ARRAY_BUFFER, 0, data, 0, count * SHADE_FLOATS);
      }
      gl.bindVertexArray(array);
      gl.enable(gl.DEPTH_TEST);
      gl.depthMask(false);
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, count);
      gl.depthMask(true);
      gl.disable(gl.DEPTH_TEST);
    },
  };
};

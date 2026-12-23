import { type DeskItem, getRaisedItems } from "../desk/desk-items";
import { buildItemSolids, ITEM_FLOATS } from "./item-solids";

/** The desk's items in the journey's layer: sides to see, tops to hide by. */
export const createItemsLayer = (gl: WebGL2RenderingContext) => {
  const array = gl.createVertexArray();
  const buffer = gl.createBuffer();
  gl.bindVertexArray(array);
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
  for (const [slot, size] of [4, 4, 3].entries()) {
    gl.enableVertexAttribArray(slot);
    gl.vertexAttribPointer(
      slot,
      size,
      gl.FLOAT,
      false,
      ITEM_FLOATS * 4,
      slot * 16
    );
  }
  // Room for one triangle, for warm-passes.ts.
  gl.bufferData(gl.ARRAY_BUFFER, ITEM_FLOATS * 4 * 3, gl.DYNAMIC_DRAW);
  gl.bindVertexArray(null);
  let built: readonly DeskItem[] | undefined;
  let sides = 0;
  let tops = 0;

  const drawTops = () => {
    // The page itself is what is seen of them.
    gl.colorMask(false, false, false, false);
    gl.drawArrays(gl.TRIANGLES, sides, tops);
    gl.colorMask(true, true, true, true);
  };
  const start = () => {
    const { items } = getRaisedItems();
    if (items !== built) {
      built = items;
      const solids = buildItemSolids(items);
      ({ sides, tops } = solids);
      gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
      gl.bufferData(gl.ARRAY_BUFFER, solids.data, gl.DYNAMIC_DRAW);
    }
    gl.bindVertexArray(array);
    gl.enable(gl.DEPTH_TEST);
  };
  return {
    array,
    draw: () => {
      start();
      drawTops();
      gl.drawArrays(gl.TRIANGLES, 0, sides);
      gl.disable(gl.DEPTH_TEST);
    },
    /** Only what they hide, for what is drawn after the depth was cleared. */
    drawDepth: () => {
      start();
      drawTops();
    },
  };
};

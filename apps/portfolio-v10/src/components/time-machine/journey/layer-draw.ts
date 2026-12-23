import type { Size } from "@/lib/time-machine";

import { getRaisedItems } from "../desk-items";
import { fitCanvas, getWindowSize } from "../fit-canvas";
import type { Rgb } from "../read-color";
import { drawCar } from "./car-layer";
import type { CarMesh } from "./car-mesh";
import { drawFlames } from "./flames-layer";
import { createGlowLayer } from "./glow-layer";
import { createItemsLayer } from "./items-layer";
import { createLayerBuffers, type Sheets } from "./layer-buffers";
import { getLayerQuality, settleLayerQuality } from "./layer-quality";
import {
  getFrameRide,
  type LayerFrame,
  setLayerUniforms,
} from "./layer-uniforms";
import type { Pass, Passes } from "./passes";
import { createPictureLayer } from "./picture-layer";
import { SPARK_FLOATS, writeSparks } from "./sparks";
import { drawTubes } from "./tubes-layer";
import { warmPasses } from "./warm-passes";

interface LayerParts {
  canvas: HTMLCanvasElement;
  gl: WebGL2RenderingContext;
  mesh: CarMesh;
  passes: Passes;
  sheets: Sheets;
}

/** As sharp as the desk, whose picture the car starts out wearing. */
const MAX_DENSITY = 2;
/** On the largest screens it is drawn a little coarser to keep its pace. */
const MAX_PIXELS = 9e6;
/** How strong the fire's glow is round it, and mirrored in the floor. */
const GLOW = { air: 0.12, floor: 0.42 };

const getDensity = ({ height, width }: Size) =>
  getLayerQuality() *
  Math.min(
    MAX_DENSITY,
    window.devicePixelRatio || 1,
    Math.sqrt(MAX_PIXELS / (width * height))
  );

export const createLayerDraw = ({
  canvas,
  gl,
  mesh,
  passes,
  sheets,
}: LayerParts) => {
  const buffers = createLayerBuffers(gl, mesh, sheets);
  const picture = createPictureLayer(gl, passes.reach, buffers.car, mesh);
  const items = createItemsLayer(gl);
  const glow = createGlowLayer(gl, passes.glow, buffers.empty);
  let isClear = true;
  let deskColor: Rgb = [1, 1, 1];

  const clear = () => {
    if (!isClear) {
      isClear = true;
      settleLayerQuality();
      const size = getWindowSize();
      fitCanvas(canvas, size, getDensity(size));
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
    }
  };

  const draw = (frame: LayerFrame) => {
    const { moment, ms, room, script, track } = frame;
    isClear = false;
    const { viewport } = room;
    const { slice } = moment;
    const density = getDensity(viewport);
    const { height, width } = fitCanvas(canvas, viewport, density);
    const { count, heat } = writeSparks(
      buffers.sparks,
      buffers.burn.map,
      script,
      track,
      moment,
      ms,
      getFrameRide(frame)
    );
    if (heat > 0) {
      buffers.burn.upload();
    }
    const hasPicture = moment.picture > 0 && picture.update();
    const begin = (pass: Pass) =>
      setLayerUniforms(gl, pass, {
        density,
        deskColor,
        fire: heat,
        frame,
        hasPicture,
      });
    const drawScreen = (pass: Pass) => {
      begin(pass);
      gl.bindVertexArray(buffers.empty);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    };

    const drawFire = (isMirrored: boolean) => {
      begin(passes.flames);
      gl.bindVertexArray(buffers.empty);
      drawFlames(gl, passes.flames, isMirrored);
    };

    gl.clearColor(0, 0, 0, 0);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    if (heat > 0) {
      glow.prepare("floor", width, height, () => drawFire(true));
      glow.prepare("air", width, height, () => drawFire(false));
    }
    gl.viewport(0, 0, width, height);
    gl.depthMask(true);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.disable(gl.DEPTH_TEST);
    const hasItems = moment.side === "desk" && getRaisedItems().share > 0;
    if (hasItems) {
      begin(passes.items);
      items.draw();
    }
    drawScreen(passes.ground);
    if (slice > 0) {
      drawScreen(passes.slice);
    }
    if (heat > 0) {
      drawScreen(passes.tracks);
      glow.show("floor", width, height, GLOW.floor);
    }
    if (moment.carShare > 0) {
      drawCar(gl, {
        array: buffers.car,
        begin,
        drawItemsDepth: hasItems
          ? () => {
              begin(passes.items);
              items.drawDepth();
            }
          : null,
        // Leaving, it is gone before it is over the floor.
        hasReflection: !track.roomAhead,
        mesh,
        passes,
        picture,
      });
    }
    if (moment.carShare > 0 && moment.charge > 0) {
      begin(passes.tubes);
      gl.enable(gl.DEPTH_TEST);
      gl.depthMask(false);
      gl.bindVertexArray(buffers.empty);
      drawTubes(gl, passes.tubes, frame, mesh.middle);
    }
    if (heat > 0) {
      drawFire(false);
      glow.show("air", width, height, GLOW.air);
    }
    if (count > 0) {
      begin(passes.spark);
      picture.setPose(passes.spark);
      gl.enable(gl.DEPTH_TEST);
      gl.depthMask(false);
      gl.bindVertexArray(buffers.spark);
      gl.bindBuffer(gl.ARRAY_BUFFER, buffers.sparkBuffer);
      gl.bufferSubData(
        gl.ARRAY_BUFFER,
        0,
        buffers.sparks,
        0,
        count * SPARK_FLOATS
      );
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, count);
      gl.disable(gl.DEPTH_TEST);
    }
    gl.depthMask(true);
  };
  const warm = () => {
    const ahead = getWindowSize();
    const size = fitCanvas(canvas, ahead, getDensity(ahead));
    const arrays = { ...buffers, items: items.array };
    return warmPasses(gl, passes, arrays, glow, size);
  };
  return {
    clear,
    draw,
    warm,
    setDeskColor: (color: Rgb) => {
      deskColor = color;
    },
  };
};

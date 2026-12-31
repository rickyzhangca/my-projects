import { ASCII_CELL_H, ASCII_CELL_W } from "@/lib/moss/ascii-meadow";
import {
  hitTestMossIpadScreen,
  MOSS_FLOOR,
  viewportToWorld,
} from "@/lib/moss/moss-floor";
import {
  isMossScreenFacing,
  unturnMossPoint,
} from "@/lib/moss/moss-ipad-plane";

import { createMossBlurTargets } from "./moss-renderer-blur";
import type {
  BlurTargets,
  CloudTargets,
  SceneTarget,
  SharedMossGpu,
} from "./moss-renderer-gpu-types";
import { createCloudTargets } from "./moss-renderer-targets";
import type { MossRenderFrameState } from "./moss-renderer-types";
import { createSceneTarget } from "./moss-scene-target";

const MAX_RENDER_DPR = 2;
/**
 * The side of a cloud texel in CSS px, at rest and in flight. Each 5x7 glyph
 * takes one colour from the cloud, so more texels change nothing to be seen.
 */
const CLOUD_TEXEL_PX = 4;
const MAX_CLOUD_TEX_W = 680;

export const createMossViewport = (
  canvas: HTMLCanvasElement,
  shared: SharedMossGpu,
  frameBuffer: GPUBuffer,
  planeView: GPUTextureView,
  onTargetsChanged: () => void
) => {
  let cloud: CloudTargets | null = null;
  let scene: SceneTarget | null = null;
  let blur: BlurTargets | null = null;
  let cssWidth = Math.max(1, canvas.clientWidth || window.innerWidth);
  let cssHeight = Math.max(1, canvas.clientHeight || window.innerHeight);
  let dpr = 1;
  const destroyScene = () => {
    blur?.destroy();
    blur = null;
    scene?.destroy();
    scene = null;
  };
  const ensureScene = () => {
    const width = Math.max(1, canvas.width);
    const height = Math.max(1, canvas.height);
    if (scene?.sceneTex.width !== width || scene.sceneTex.height !== height) {
      destroyScene();
      scene = createSceneTarget(shared, frameBuffer, width, height);
    }
    return scene;
  };
  const ensureCloud = (quality: number) => {
    const nominalWidth = Math.min(MAX_CLOUD_TEX_W, cssWidth / CLOUD_TEXEL_PX);
    const cloudWidth = Math.max(1, Math.round(nominalWidth * quality));
    // The march takes its texels to be square.
    const cloudHeight = Math.max(
      1,
      Math.round((cloudWidth * cssHeight) / cssWidth)
    );
    const cellCols = Math.max(1, Math.ceil(cssWidth / ASCII_CELL_W));
    const cellRows = Math.max(1, Math.ceil(cssHeight / ASCII_CELL_H));
    if (
      cloud?.cloudWidth === cloudWidth &&
      cloud.cloudHeight === cloudHeight &&
      cloud.cellCols === cellCols &&
      cloud.cellRows === cellRows
    ) {
      return cloud;
    }
    cloud?.destroy();
    cloud = createCloudTargets(
      shared,
      frameBuffer,
      { cellCols, cellRows, cloudHeight, cloudWidth },
      planeView
    );
    onTargetsChanged();
    return cloud;
  };
  const resize = (widthCss: number, heightCss: number, nextDpr: number) => {
    const density = Math.min(MAX_RENDER_DPR, Math.max(1, nextDpr));
    // The ray scale and glyph sampling can change even when the rounded
    // cloud and cell texture dimensions stay the same.
    if (cssWidth !== widthCss || cssHeight !== heightCss || dpr !== density) {
      onTargetsChanged();
    }
    if (dpr !== density) {
      // Its texels are CSS px, and a zoom can keep the canvas's own size.
      blur?.destroy();
      blur = null;
    }
    cssWidth = Math.max(1, widthCss);
    cssHeight = Math.max(1, heightCss);
    dpr = density;
    const width = Math.max(1, Math.round(cssWidth * dpr));
    const height = Math.max(1, Math.round(cssHeight * dpr));
    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width;
      canvas.height = height;
    }
  };
  return {
    clear(context: GPUCanvasContext) {
      const encoder = shared.device.createCommandEncoder();
      const pass = encoder.beginRenderPass({
        colorAttachments: [
          {
            clearValue: { a: 0, b: 0, g: 0, r: 0 },
            loadOp: "clear",
            storeOp: "store",
            view: context.getCurrentTexture().createView(),
          },
        ],
      });
      pass.end();
      shared.device.queue.submit([encoder.finish()]);
    },
    blur(active: boolean) {
      if (active) {
        const { sceneTex, sceneView } = ensureScene();
        blur ??= createMossBlurTargets(
          shared,
          frameBuffer,
          sceneTex,
          sceneView,
          dpr
        );
      } else {
        blur?.destroy();
        blur = null;
      }
      return blur;
    },
    destroy() {
      cloud?.destroy();
      destroyScene();
    },
    ensureCloud,
    ensureScene,
    get cssHeight() {
      return cssHeight;
    },
    get cssWidth() {
      return cssWidth;
    },
    get dpr() {
      return dpr;
    },
    hitTestScreen: (
      xNorm: number,
      yNorm: number,
      state: MossRenderFrameState
    ) => {
      const world = viewportToWorld(
        xNorm * cssWidth,
        yNorm * cssHeight,
        state.camera,
        cssWidth,
        cssHeight,
        MOSS_FLOOR
      );
      if (state.turn && !isMossScreenFacing(state.turn)) {
        return null;
      }
      const { x, y } = state.turn ? unturnMossPoint(world, state.turn) : world;
      return hitTestMossIpadScreen(x, y, MOSS_FLOOR);
    },
    resize,
  };
};

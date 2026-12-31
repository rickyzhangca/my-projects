import type { MossFrostBounds } from "@/lib/moss/moss-frost";

import { drawMossIpad } from "./moss-ipad-pipelines";
import type { CloudPresentation } from "./moss-renderer-cloud-pass";
import type {
  BlurPipelines,
  BlurTargets,
  CloudTargets,
  SceneTarget,
  SharedMossGpu,
} from "./moss-renderer-gpu-types";
import { getFrostBoxes } from "./moss-renderer-lens";
import type { MossRenderFrameState } from "./moss-renderer-types";
import { FRAME } from "./moss-shaders";

interface ScenePassOptions {
  context: GPUCanvasContext;
  dpr: number;
  frame: Float32Array;
  frost: { pipelines: BlurPipelines; targets: BlurTargets } | null;
  ipadBindGroup: GPUBindGroup;
  presentation: CloudPresentation;
  refreshCloud: boolean;
  scene: SceneTarget;
  shared: SharedMossGpu;
  state: MossRenderFrameState;
  targets: CloudTargets;
}

export const renderScenePasses = ({
  context,
  dpr,
  frost,
  ipadBindGroup,
  frame,
  presentation,
  refreshCloud,
  scene,
  shared,
  state,
  targets,
}: ScenePassOptions) => {
  const { device } = shared;
  const encoder = device.createCommandEncoder();
  const drawPass = (
    view: GPUTextureView,
    pipeline: GPURenderPipeline,
    bindGroup: GPUBindGroup,
    bounds?: MossFrostBounds
  ) => {
    const pass = encoder.beginRenderPass({
      colorAttachments: [{ loadOp: "clear", storeOp: "store", view }],
    });
    pass.setPipeline(pipeline);
    pass.setBindGroup(0, bindGroup);
    if (bounds) {
      const { x0, x1, y0, y1 } = bounds;
      pass.setScissorRect(x0, y0, x1 - x0, y1 - y0);
    }
    pass.draw(3);
    pass.end();
  };
  if (presentation.ascii && refreshCloud) {
    drawPass(
      presentation.ascii.cellView,
      shared.asciiReducePipeline,
      presentation.ascii.asciiReduceBindGroup
    );
  }
  const scenePass = encoder.beginRenderPass({
    colorAttachments: [
      {
        clearValue: { a: 0, b: 0, g: 0, r: 0 },
        loadOp: "clear",
        resolveTarget: scene.sceneView,
        storeOp: "discard",
        view: scene.samplesView,
      },
    ],
    depthStencilAttachment: {
      depthClearValue: 1,
      depthLoadOp: "clear",
      depthStoreOp: "discard",
      view: scene.depthView,
    },
  });
  if (presentation.volume) {
    scenePass.setPipeline(presentation.volume.present);
    scenePass.setBindGroup(0, targets.cloudPresentBindGroup);
  } else {
    scenePass.setPipeline(shared.asciiDrawPipeline);
    scenePass.setBindGroup(0, presentation.ascii.asciiDrawBindGroup);
  }
  scenePass.draw(3);
  if (frame[FRAME.ipadTilt + 3] > 0.002) {
    drawMossIpad(scenePass, shared, ipadBindGroup, frame);
  }
  scenePass.end();
  const clip = frost?.targets.scissors(dpr, getFrostBoxes(state));
  let composite = scene.compositeBindGroup;
  if (frost && clip) {
    const blur = frost.targets;
    const { downsample, horizontal, vertical } = frost.pipelines;
    drawPass(blur.halfView, downsample, blur.down1BindGroup, clip.down1);
    drawPass(blur.softViewA, downsample, blur.down2BindGroup, clip.down2);
    drawPass(blur.softViewB, horizontal, blur.blurHBindGroup, clip.horizontal);
    drawPass(blur.softViewA, vertical, blur.blurVBindGroup, clip.vertical);
    composite = blur.compositeBindGroup;
  }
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
  pass.setPipeline(shared.compositePipeline);
  pass.setBindGroup(0, composite);
  pass.draw(3);
  pass.end();
  device.queue.submit([encoder.finish()]);
};

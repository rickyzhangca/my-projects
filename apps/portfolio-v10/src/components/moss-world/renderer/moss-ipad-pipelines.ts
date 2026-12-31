import { compileShader } from "@/components/lighting/gpu/gpu";
import { IPAD_VERTEX_BYTES } from "@/lib/moss/moss-ipad-unpack";

import IPAD_PRO_WGSL from "../shaders/ipad-pro.wgsl?shader";
import type { SharedMossGpu } from "./moss-renderer-gpu-types";
import { SCENE_DEPTH, SCENE_SAMPLES } from "./moss-renderer-pipelines";
import { FRAME } from "./moss-shaders";

const OPAQUE = 0.999;
const BLEND = {
  dstFactor: "one-minus-src-alpha",
  srcFactor: "one",
} satisfies GPUBlendComponent;

/** `lit` draws the iPad; `depth` only finds its nearest faces, for a fade. */
export const createIpadPipelines = async (
  device: GPUDevice,
  group: GPUBindGroupLayout
) => {
  const module = await compileShader(device, IPAD_PRO_WGSL);
  const pipeline = (fragment?: GPUFragmentState) =>
    device.createRenderPipelineAsync({
      depthStencil: {
        depthCompare: "less-equal",
        depthWriteEnabled: true,
        format: SCENE_DEPTH,
      },
      fragment: fragment ?? {
        entryPoint: "fs_depth",
        module,
        targets: [{ format: "rgba8unorm", writeMask: 0 }],
      },
      layout: device.createPipelineLayout({ bindGroupLayouts: [group] }),
      multisample: { count: SCENE_SAMPLES },
      primitive: {
        cullMode: "back",
        frontFace: "cw",
        topology: "triangle-list",
      },
      vertex: {
        buffers: [
          {
            arrayStride: IPAD_VERTEX_BYTES,
            attributes: [
              { format: "sint16x4", offset: 0, shaderLocation: 0 },
              { format: "sint16x2", offset: 8, shaderLocation: 1 },
            ],
          },
        ],
        entryPoint: "vs_main",
        module,
      },
    });
  const [depth, lit] = await Promise.all([
    pipeline(),
    pipeline({
      entryPoint: "fs_main",
      module,
      targets: [
        { blend: { alpha: BLEND, color: BLEND }, format: "rgba8unorm" },
      ],
    }),
  ]);
  return { depth, lit };
};

export const drawMossIpad = (
  pass: GPURenderPassEncoder,
  shared: SharedMossGpu,
  bindGroup: GPUBindGroup,
  frame: Float32Array
) => {
  const { indexCount, indices, vertices } = shared.ipadMesh;
  pass.setBindGroup(0, bindGroup);
  pass.setVertexBuffer(0, vertices);
  pass.setIndexBuffer(indices, "uint16");
  // See-through, the faces behind the nearest ones must not show in them.
  if (frame[FRAME.ipadTilt + 3] < OPAQUE) {
    pass.setPipeline(shared.ipadDepthPipeline);
    pass.drawIndexed(indexCount);
  }
  pass.setPipeline(shared.ipadProPipeline);
  pass.drawIndexed(indexCount);
};

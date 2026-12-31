import { MOSS_COARSE_CEILING } from "@/lib/moss/moss-cloud-quality";

import type { MossCloudSample } from "./moss-cloud-timer";
import { drawAround, getIpadCover } from "./moss-ipad-cover";
import type {
  AsciiTargets,
  CloudTargets,
  SharedMossGpu,
  VolumePipelines,
} from "./moss-renderer-gpu-types";
import { FRAME, WAKE_GRID_H, WAKE_GRID_W } from "./moss-shaders";

export type CloudPresentation =
  | { ascii: AsciiTargets; volume?: never }
  | { ascii?: never; volume: VolumePipelines };

interface CloudPassOptions {
  /** Missing where the march keeps its full precision. */
  bakeLight?: (pass: GPUComputePassEncoder) => void;
  cloudBindGroup: GPUBindGroup;
  frame: Float32Array;
  presentation: CloudPresentation;
  sample: MossCloudSample;
  shared: SharedMossGpu;
  targets: CloudTargets;
  wakeBindGroup: GPUBindGroup;
}

export const renderCloudPass = ({
  bakeLight,
  cloudBindGroup,
  frame,
  presentation,
  sample,
  shared,
  targets,
  wakeBindGroup,
}: CloudPassOptions) => {
  const { device } = shared;
  const encoder = device.createCommandEncoder();
  const computePass = encoder.beginComputePass({
    timestampWrites: sample?.beginWrites,
  });
  computePass.setPipeline(shared.wakePipeline);
  computePass.setBindGroup(0, wakeBindGroup);
  computePass.dispatchWorkgroups(
    Math.ceil(WAKE_GRID_W / 8),
    Math.ceil(WAKE_GRID_H / 8)
  );
  bakeLight?.(computePass);
  computePass.end();
  const colorAttachments: GPURenderPassColorAttachment[] = [
    { loadOp: "clear", storeOp: "store", view: targets.cloudColView },
  ];
  if (presentation.ascii) {
    colorAttachments.push({
      loadOp: "clear",
      storeOp: "store",
      view: presentation.ascii.cloudFlowView,
    });
  }
  const cloudPass = encoder.beginRenderPass({
    colorAttachments,
    timestampWrites: sample?.endWrites,
  });
  cloudPass.setPipeline(
    presentation.volume?.raymarch ??
      (bakeLight && frame[FRAME.transition] < MOSS_COARSE_CEILING
        ? shared.cloudFlightPipeline
        : shared.cloudRaymarchPipeline)
  );
  cloudPass.setBindGroup(0, cloudBindGroup);
  const cover = presentation.ascii && bakeLight ? getIpadCover(frame) : null;
  if (cover) {
    const { bottom, left, right, top } = cover;
    drawAround(cloudPass, cover, () => cloudPass.draw(3));
    cloudPass.setPipeline(shared.cloudCoveredPipeline);
    cloudPass.setScissorRect(left, top, right - left, bottom - top);
  }
  cloudPass.draw(3);
  cloudPass.end();
  // The iPad mirrors softer copies of the clouds the rougher it is.
  const mirrors = frame[FRAME.ipadTilt + 3] > 0 ? targets.cloudMips : [];
  for (const { bindGroup, view } of mirrors) {
    const pass = encoder.beginRenderPass({
      colorAttachments: [{ loadOp: "clear", storeOp: "store", view }],
    });
    pass.setPipeline(shared.cloudMipPipeline);
    pass.setBindGroup(0, bindGroup);
    pass.draw(3);
    pass.end();
  }
  sample?.resolve(encoder);
  device.queue.submit([encoder.finish()]);
  sample?.read();
};

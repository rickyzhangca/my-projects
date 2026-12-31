import type { Gpu } from "../gpu/gpu";
import {
  RENDER_ATTACHMENT_USAGE,
  SAMPLED_TARGET_USAGE,
} from "./plane-renderer-bindings";
import {
  fitRegion,
  isWorthKeeping,
  type PlaneBounds,
  type PlaneRegion,
} from "./plane-renderer-bounds";
import { MSAA_SAMPLES } from "./plane-renderer-pipelines";
import type { PlaneView } from "./plane-renderer-types";

const createTargets = (
  { device, format }: Gpu,
  layout: GPUBindGroupLayout,
  { height, width }: PlaneRegion
) => {
  const size = [width, height];
  const color = device.createTexture({
    format,
    label: "Plane samples",
    sampleCount: MSAA_SAMPLES,
    size,
    usage: RENDER_ATTACHMENT_USAGE,
  });
  const depth = device.createTexture({
    format: "depth24plus",
    label: "Plane depth",
    sampleCount: MSAA_SAMPLES,
    size,
    usage: RENDER_ATTACHMENT_USAGE,
  });
  const resolved = device.createTexture({
    format,
    label: "Plane",
    size,
    usage: SAMPLED_TARGET_USAGE,
  });
  const resolvedView = resolved.createView();
  return {
    bindGroup: device.createBindGroup({
      entries: [{ binding: 0, resource: resolvedView }],
      layout,
    }),
    colorView: color.createView(),
    depthView: depth.createView(),
    destroy: () => {
      color.destroy();
      depth.destroy();
      resolved.destroy();
    },
    height,
    resolvedView,
    width,
  };
};

export type BodyTargets = ReturnType<typeof createTargets>;

/**
 * The paper's multisampled targets, only as large as the paper seen. Made for
 * the whole canvas, shadow margin and all, they held half of the desk's GPU
 * memory for a sheet over an eighth of it.
 */
export const createPlaneBody = (gpu: Gpu, layout: GPUBindGroupLayout) => {
  let targets: BodyTargets | null = null;
  let madeFor = "";
  const release = () => {
    targets?.destroy();
    targets = null;
  };
  return {
    destroy: release,
    fit: (bounds: PlaneBounds, view: PlaneView) => {
      const canvas = `${view.pixelWidth}x${view.pixelHeight}`;
      if (canvas !== madeFor) {
        if (targets && !isWorthKeeping(bounds, view, targets)) {
          release();
        }
        madeFor = canvas;
      }
      const region = fitRegion(
        bounds,
        view,
        targets ?? { height: 0, width: 0 }
      );
      if (targets?.width !== region.width || targets.height !== region.height) {
        release();
        targets = createTargets(gpu, layout, region);
      }
      return { region, targets };
    },
  };
};

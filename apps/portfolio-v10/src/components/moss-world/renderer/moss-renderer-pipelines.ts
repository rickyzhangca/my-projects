import { compileShader } from "@/components/lighting/gpu/gpu";

import ASCII_DRAW_WGSL from "../shaders/ascii-draw.wgsl?shader";
import ASCII_REDUCE_WGSL from "../shaders/ascii-reduce.wgsl?shader";
import BLUR_WGSL from "../shaders/blur.wgsl?shader";
import CLOUD_DETAIL_3D_WGSL from "../shaders/cloud-detail-3d.wgsl?shader";
import CLOUD_NOISE_3D_WGSL from "../shaders/cloud-noise-3d.wgsl?shader";
import CLOUD_PRESENT_WGSL from "../shaders/cloud-present.wgsl?shader";
import CLOUD_RAYMARCH_WGSL from "../shaders/cloud-raymarch.wgsl?shader";
import COMPOSITE_WGSL from "../shaders/composite.wgsl?shader";
import DOWNSAMPLE_WGSL from "../shaders/downsample.wgsl?shader";
import MIPMAP_WGSL from "../shaders/mipmap.wgsl?shader";
import WAKE_COMPUTE_WGSL from "../shaders/wake-compute.wgsl?shader";
import { createIpadPipelines } from "./moss-ipad-pipelines";
import type { createMossLayouts } from "./moss-renderer-layouts";

type MossLayouts = ReturnType<typeof createMossLayouts>;

export const requestOnDemand = <T>(
  load: () => Promise<T>,
  warn: string,
  ready: () => void
) => {
  let value: T | null = null;
  let requested = false;
  return (needed: boolean) => {
    if (needed && !requested) {
      requested = true;
      load()
        .then((result) => {
          value = result;
          ready();
        })
        .catch((error: unknown) => console.warn(warn, error));
    }
    return needed ? value : null;
  };
};

/** The scene is drawn with four samples a pixel, for the iPad's edges. */
export const SCENE_SAMPLES = 4;
export const SCENE_DEPTH = "depth24plus";

/** Drawn beneath the iPad, in its pass. */
const beneath = {
  depthStencil: {
    depthCompare: "always",
    depthWriteEnabled: false,
    format: SCENE_DEPTH,
  },
  multisample: { count: SCENE_SAMPLES },
} satisfies Partial<GPURenderPipelineDescriptor>;

const rgba8 = { format: "rgba8unorm" } satisfies GPUColorTargetState;
const rgba16 = { format: "rgba16float" } satisfies GPUColorTargetState;

const layout = (device: GPUDevice, group: GPUBindGroupLayout) =>
  device.createPipelineLayout({ bindGroupLayouts: [group] });

const render = async (
  device: GPUDevice,
  shader: string | Promise<GPUShaderModule>,
  pipelineLayout: GPUPipelineLayout,
  targets: GPUColorTargetState[],
  entryPoint = "fs_main",
  constants?: Record<string, number>,
  state?: Partial<GPURenderPipelineDescriptor>
) => {
  const module = await (typeof shader === "string"
    ? compileShader(device, shader)
    : shader);
  return await device.createRenderPipelineAsync({
    fragment: { constants, entryPoint, module, targets },
    layout: pipelineLayout,
    primitive: { topology: "triangle-list" },
    vertex: { entryPoint: "vs_main", module },
    ...state,
  });
};

const compute = async (
  device: GPUDevice,
  shader: string | Promise<GPUShaderModule>,
  pipelineLayout: GPUPipelineLayout | "auto"
) => {
  const module = await (typeof shader === "string"
    ? compileShader(device, shader)
    : shader);
  return await device.createComputePipelineAsync({
    compute: { entryPoint: "cs_main", module },
    layout: pipelineLayout,
  });
};

export const createMossPipelines = (
  device: GPUDevice,
  format: GPUTextureFormat,
  layouts: MossLayouts
) => {
  const ipad = createIpadPipelines(device, layouts.ipadProLayout);
  const clouds = compileShader(device, CLOUD_RAYMARCH_WGSL);
  const sky = (constants?: Record<string, number>) =>
    render(
      device,
      clouds,
      layout(device, layouts.cloudRaymarchLayout),
      [rgba16, rgba16],
      "fs_main",
      constants
    );
  return {
    frames: Promise.all([
      compute(
        device,
        WAKE_COMPUTE_WGSL,
        layout(device, layouts.wakeComputeLayout)
      ),
      sky(),
      render(device, ASCII_REDUCE_WGSL, layouts.twoTexFramePipelineLayout, [
        rgba16,
      ]),
      render(
        device,
        ASCII_DRAW_WGSL,
        layout(device, layouts.asciiDrawLayout),
        [rgba8],
        "fs_main",
        undefined,
        beneath
      ),
      ipad.then(({ lit }) => lit),
      render(device, COMPOSITE_WGSL, layouts.twoTexFramePipelineLayout, [
        { format },
      ]),
      compute(device, clouds, "auto"),
      // In flight nothing stays put long enough to show the finest steps.
      sky({ FINE_STEP: 0.55 }),
      sky({ COVERED: 1, FINE_STEP: 1 }),
      ipad.then(({ depth }) => depth),
      render(device, MIPMAP_WGSL, layout(device, layouts.singleTexLayout), [
        rgba16,
      ]),
    ]),
    mip: render(device, MIPMAP_WGSL, layout(device, layouts.singleTexLayout), [
      rgba8,
    ]),
    noise: Promise.all([
      compute(device, CLOUD_NOISE_3D_WGSL, layouts.cloudNoisePipelineLayout),
      compute(device, CLOUD_DETAIL_3D_WGSL, layouts.cloudNoisePipelineLayout),
    ]),
    volume: () => createMossVolumePipelines(device, layouts, clouds),
  };
};

export const createMossVolumePipelines = async (
  device: GPUDevice,
  layouts: MossLayouts,
  clouds: Promise<GPUShaderModule>
) => {
  const [raymarch, present] = await Promise.all([
    render(
      device,
      clouds,
      layout(device, layouts.cloudRaymarchLayout),
      [rgba16],
      "fs_volume"
    ),
    render(
      device,
      CLOUD_PRESENT_WGSL,
      layouts.oneTexFramePipelineLayout,
      [rgba8],
      "fs_main",
      undefined,
      beneath
    ),
  ]);
  return { present, raymarch };
};

export const createMossBlurPipelines = async (
  device: GPUDevice,
  layouts: MossLayouts
) => {
  const singleTex = layout(device, layouts.singleTexLayout);
  const blur = compileShader(device, BLUR_WGSL);
  const [downsample, horizontal, vertical] = await Promise.all([
    render(device, DOWNSAMPLE_WGSL, singleTex, [rgba8]),
    render(device, blur, singleTex, [rgba8], "horizontal"),
    render(device, blur, singleTex, [rgba8], "vertical"),
  ]);
  return { downsample, horizontal, vertical };
};

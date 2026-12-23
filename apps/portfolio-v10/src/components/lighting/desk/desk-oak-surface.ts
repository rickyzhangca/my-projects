import { type Gpu, getFrameEncoder, TEXTURE_USAGE } from "../gpu/gpu";
import { buildLiquidPipeline, createLiquidSurface } from "./desk-liquid-gpu";
import { loadOakMaps } from "./desk-oak-map";
import { MAX_PLANE_DIM, PLANE_SCALE } from "./desk-shadow-plane-entrance";

// Soft shadows need only the laminate's resolution, even on a Retina desk.
export const createOakSurface = async (
  gpu: Gpu,
  module: GPUShaderModule,
  buffer: GPUBuffer,
  sampler: GPUSampler,
  signal: AbortSignal,
  laminate: GPUTexture
) => {
  const { device } = gpu;
  const build = (entryPoint: string, format: GPUTextureFormat) =>
    device.createRenderPipelineAsync({
      fragment: {
        entryPoint,
        module,
        targets: [{ format }],
      },
      layout: "auto",
      primitive: { topology: "triangle-strip" },
      vertex: { entryPoint: "vs", module },
    });
  const [textures, pipelines] = await Promise.allSettled([
    loadOakMaps(device, signal),
    Promise.all([
      build("fsVisibility", "rgba16float"),
      build("fsOak", gpu.format),
      build("fsOakFlight", gpu.format),
      buildLiquidPipeline(device),
    ]),
  ]);
  if (textures.status === "rejected") {
    throw textures.reason;
  }
  const maps = textures.value;
  if (pipelines.status === "rejected" || signal.aborted) {
    maps.destroy();
    throw pipelines.status === "rejected" ? pipelines.reason : signal.reason;
  }
  const [visibility, pipeline, flight, advance] = pipelines.value;
  const uniforms = { binding: 0, resource: { buffer } };
  const liquid = createLiquidSurface(device, advance);
  const entries = [
    uniforms,
    { binding: 1, resource: maps.stock.createView() },
    { binding: 2, resource: sampler },
    { binding: 3, resource: maps.fibres.createView() },
    { binding: 5, resource: maps.room.createView() },
  ];
  const backdrop = {
    bindGroup: device.createBindGroup({
      entries,
      layout: flight.getBindGroupLayout(0),
    }),
    pipeline: flight,
  };
  const casters = device.createBindGroup({
    layout: visibility.getBindGroupLayout(0),
    entries: [uniforms],
  });
  let target:
    | { texture: GPUTexture; view: GPUTextureView; groups: GPUBindGroup[] }
    | undefined;
  const extent = (size: number) =>
    Math.max(1, Math.min(MAX_PLANE_DIM, Math.round(size * PLANE_SCALE)));
  const prepare = (data: Float32Array) => {
    const width = extent(window.innerWidth);
    const height = extent(window.innerHeight);
    if (
      !target ||
      target.texture.width !== width ||
      target.texture.height !== height
    ) {
      target?.texture.destroy();
      const texture = device.createTexture({
        format: "rgba16float",
        size: { width, height },
        usage: TEXTURE_USAGE,
      });
      const view = texture.createView();
      const groups = liquid.views.map((field) =>
        device.createBindGroup({
          layout: pipeline.getBindGroupLayout(0),
          entries: [
            ...entries,
            { binding: 4, resource: view },
            { binding: 6, resource: laminate.createView() },
            { binding: 7, resource: field },
          ],
        })
      );
      target = { texture, view, groups };
    }
    const shared = getFrameEncoder(device);
    const encoder = shared ?? device.createCommandEncoder();
    const frame = liquid.advance(encoder, data);
    const pass = encoder.beginRenderPass({
      colorAttachments: [
        {
          view: target.view,
          loadOp: "clear",
          storeOp: "store",
          clearValue: [0, 0, 0, 0],
        },
      ],
    });
    pass.setPipeline(visibility);
    pass.setBindGroup(0, casters);
    pass.draw(4);
    pass.end();
    if (!shared) {
      device.queue.submit([encoder.finish()]);
    }
    return { pipeline, bindGroup: target.groups[frame] };
  };
  return {
    backdrop,
    oak: true,
    pour: liquid.pour,
    prepare,
    destroy: () => {
      target?.texture.destroy();
      liquid.destroy();
      maps.destroy();
    },
  };
};

const FOLD_MAP_FORMAT = "depth16unorm";
const FOLD_MAP_SIZE = 1024;
/** Half the fold map's span, in the plane's own px: the sheet's half diagonal. */
export const FOLD_MAP_REACH = 300;
/** GPUShaderStage.FRAGMENT. */
const STAGE_FRAGMENT = 0x2;
/** GPUTextureUsage.RENDER_ATTACHMENT (0x10) + TEXTURE_BINDING (0x04). */
const MAP_USAGE = 0x14;

/** On its way between the flat sheet and the finished plane. */
export const isFolding = (foldProgress: number) =>
  foldProgress > 0 && foldProgress < 1;

export const createFoldLayout = (device: GPUDevice) =>
  device.createBindGroupLayout({
    entries: [
      {
        binding: 1,
        texture: { sampleType: "depth" },
        visibility: STAGE_FRAGMENT,
      },
      {
        binding: 2,
        sampler: { type: "comparison" },
        visibility: STAGE_FRAGMENT,
      },
      {
        binding: 3,
        texture: { sampleType: "depth" },
        visibility: STAGE_FRAGMENT,
      },
    ],
  });

/** What draws the two maps: from the lamp, and from straight above. */
export const createFoldPipelines = (
  device: GPUDevice,
  module: GPUShaderModule,
  layout: GPUPipelineLayout,
  vertexBuffer: GPUVertexBufferLayout
) =>
  Promise.all(
    ["vsFoldMap", "vsLayerMap"].map((entryPoint) =>
      device.createRenderPipelineAsync({
        depthStencil: {
          depthCompare: "less",
          depthWriteEnabled: true,
          format: FOLD_MAP_FORMAT,
        },
        layout,
        primitive: { cullMode: "none", topology: "triangle-list" },
        vertex: { buffers: [vertexBuffer], entryPoint, module },
      })
    )
  );

/**
 * The paper nearest the lamp, from which the folding sheet reads the shadow
 * its own flaps lay on it, and the paper nearest the eye, from which it reads
 * where one layer's edge lies on another. A finished plane has both in its
 * bake, so the maps are made as the sheet folds and let go once it has.
 */
export const createFoldMap = (
  device: GPUDevice,
  layout: GPUBindGroupLayout
) => {
  const sampler = device.createSampler({
    compare: "less",
    magFilter: "linear",
    minFilter: "linear",
  });
  const make = (size: number) => {
    const textures = ["Plane folds", "Plane layers"].map((label) =>
      device.createTexture({
        format: FOLD_MAP_FORMAT,
        label,
        size: [size, size],
        usage: MAP_USAGE,
      })
    );
    const views = textures.map((texture) => texture.createView());
    return {
      bindGroup: device.createBindGroup({
        entries: [
          { binding: 1, resource: views[0] },
          { binding: 2, resource: sampler },
          { binding: 3, resource: views[1] },
        ],
        layout,
      }),
      destroy: () => {
        for (const texture of textures) {
          texture.destroy();
        }
      },
      views,
    };
  };
  const empty = make(1);
  let map: ReturnType<typeof make> | null = null;

  return {
    destroy: () => {
      map?.destroy();
      empty.destroy();
    },
    /** Draws the maps if the sheet is folding; returns what the mesh binds. */
    draw: (
      encoder: GPUCommandEncoder,
      pipelines: readonly GPURenderPipeline[],
      uniforms: GPUBindGroup,
      vertexBuffer: GPUBuffer,
      vertexCount: number,
      foldProgress: number
    ) => {
      if (!isFolding(foldProgress)) {
        map?.destroy();
        map = null;
        return empty.bindGroup;
      }
      map ??= make(FOLD_MAP_SIZE);
      for (const [index, view] of map.views.entries()) {
        const pass = encoder.beginRenderPass({
          colorAttachments: [],
          depthStencilAttachment: {
            depthClearValue: 1,
            depthLoadOp: "clear",
            depthStoreOp: "store",
            view,
          },
        });
        pass.setPipeline(pipelines[index]);
        pass.setBindGroup(0, uniforms);
        pass.setVertexBuffer(0, vertexBuffer);
        pass.draw(vertexCount);
        pass.end();
      }
      return map.bindGroup;
    },
  };
};

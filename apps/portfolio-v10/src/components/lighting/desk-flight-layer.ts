import { deskFlights } from "./desk-flight";
import { getNocturneMix } from "./desk-lamp";
import { configureCanvas, drawQuad, type Gpu } from "./gpu";

/** What draws the desk past the page: fsOakFlight or fsFlight. */
export interface DeskBackdrop {
  bindGroup: GPUBindGroup;
  pipeline: GPURenderPipeline;
}

/** The night laminate past the page, compiled once the desk itself is drawn. */
const createNight = async (
  { device, format }: Gpu,
  module: GPUShaderModule,
  entries: GPUBindGroupEntry[]
): Promise<DeskBackdrop> => {
  const pipeline = await device.createRenderPipelineAsync({
    fragment: { entryPoint: "fsFlight", module, targets: [{ format }] },
    layout: "auto",
    primitive: { topology: "triangle-strip" },
    vertex: { entryPoint: "vs", module },
  });
  const layout = pipeline.getBindGroupLayout(0);
  return { bindGroup: device.createBindGroup({ entries, layout }), pipeline };
};

/** Offers the desk under `canvas` a backdrop: oak's own, or the night's. */
export const offerDeskFlight = (
  gpu: Gpu,
  canvas: HTMLCanvasElement,
  module: GPUShaderModule,
  entries: GPUBindGroupEntry[],
  getOak: () => DeskBackdrop | undefined
) => {
  let night: DeskBackdrop | undefined;
  createNight(gpu, module, entries)
    .then((backdrop) => {
      night = backdrop;
    })
    .catch(() => {
      // The night desk ends where the page does.
    });
  const getBackdrop = () => {
    if (document.documentElement.dataset.renderPass === "clay") {
      return;
    }
    if (canvas.dataset.deskBackground === "white-oak") {
      return getOak();
    }
    // By day the laminate is the page's own even white.
    return getNocturneMix() > 0.5 ? night : undefined;
  };
  const host = canvas.parentElement;
  let extension:
    | { layer: HTMLCanvasElement; context: GPUCanvasContext }
    | undefined;
  const show = (visible: boolean) => {
    if (!visible) {
      extension?.context.unconfigure();
      extension?.layer.remove();
      extension = undefined;
      return;
    }
    const backdrop = extension ? undefined : getBackdrop();
    if (!(host && backdrop)) {
      return;
    }
    const layer = document.createElement("canvas");
    layer.dataset.deskFlight = "";
    layer.setAttribute("data-glass-skip", "");
    layer.className =
      "pointer-events-none absolute top-[-200%] left-[-200%] h-[500%] w-[500%] max-w-none";
    const context = configureCanvas(layer, gpu);
    drawQuad(gpu, layer, context, backdrop.pipeline, backdrop.bindGroup, {
      height: Math.min(2048, window.innerHeight * 2),
      width: Math.min(3072, window.innerWidth * 2),
    });
    host.insertBefore(layer, canvas);
    extension = { context, layer };
  };
  if (host) {
    deskFlights.set(host, show);
  }
  return () => {
    show(false);
    if (host && deskFlights.get(host) === show) {
      deskFlights.delete(host);
    }
  };
};

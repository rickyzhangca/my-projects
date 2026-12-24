import type { createStore } from "jotai";

import { deskBackgroundAtom } from "@/context/atoms";
import { RENDER_PASS_INDEX } from "@/lib/render-pass";

import {
  cachePerDevice,
  compileShader,
  configureCanvas,
  createQuadPipeline,
  UNIFORM_USAGE,
} from "../gpu/gpu";
import { subscribeLamp, wakeLamp } from "../lamp/desk-lamp";
import { setOakDesk } from "../lamp/desk-lamp-rig";
import { cancelGpuDraw } from "../surface/lit-surface";
import { runDeskJob } from "../worker/desk-worker";
import { offerDeskFlight } from "./desk-flight-layer";
import { createLaminateTexture } from "./desk-laminate-texture";
import { createMaterialWave } from "./desk-material-wave";
import { createOakSurface } from "./desk-oak-surface";
import { setDeskShadowPlaneReady } from "./desk-proxies";
import { TOTAL_FLOATS } from "./desk-shadow-plane-entrance";
import { createShadowPlaneUpdate } from "./desk-shadow-plane-update";
import shaderSource from "./desk-shadow-shader.wgsl?shader";

const getPipeline = cachePerDevice(async (gpu) => {
  const module = await compileShader(gpu.device, shaderSource);
  return { module, pipeline: await createQuadPipeline(gpu, module) };
});

/**
 * Runs the unified z = 0 bare-desk WebGPU shadow plane behind all cards.
 * Subscribes in the "late" phase so it reads the exact frame's finalized
 * `DeskProxy[]` snapshot and batches into the shared GPU submit.
 */
export const runDeskShadowPlane = (
  canvas: HTMLCanvasElement,
  store: ReturnType<typeof createStore>,
  getCameraScale: () => number,
  getCameraOrigin: () => { left: number; top: number } = () => ({
    left: 0,
    top: 0,
  }),
  onSettled?: () => void
) => {
  const abort = new AbortController();
  const owner = {};
  let unsubscribe: (() => void) | null = null;
  let cleanupGpu: (() => void) | null = null;

  const start = async () => {
    const [
      {
        gpu,
        value: { pipeline, module },
      },
      levels,
    ] = await Promise.all([getPipeline(), runDeskJob("laminate", null)]);
    if (abort.signal.aborted) {
      return;
    }
    const laminate = createLaminateTexture(gpu.device, levels);
    const buffer = gpu.device.createBuffer({
      size: TOTAL_FLOATS * 4,
      usage: UNIFORM_USAGE,
    });
    const sampler = gpu.device.createSampler({
      addressModeU: "repeat",
      addressModeV: "repeat",
      magFilter: "linear",
      minFilter: "linear",
      mipmapFilter: "linear",
    });
    const entries = [
      { binding: 0, resource: { buffer } },
      { binding: 1, resource: laminate.createView() },
      { binding: 3, resource: laminate.createView() },
      { binding: 2, resource: sampler },
    ];
    const bindGroup = gpu.device.createBindGroup({
      entries,
      layout: pipeline.getBindGroupLayout(0),
    });
    const baseline = { prepare: () => ({ bindGroup, pipeline }), oak: false };
    const data = new Float32Array(TOTAL_FLOATS);
    const wave = createMaterialWave(canvas, data);
    let oak: Awaited<ReturnType<typeof createOakSurface>> | undefined;
    let surface: typeof baseline | NonNullable<typeof oak> = baseline;
    let loading = false;
    const select = () => {
      const requested = store.get(deskBackgroundAtom) === "white-oak";
      if (requested && !oak) {
        if (!loading) {
          loading = true;
          createOakSurface(gpu, module, buffer, sampler, abort.signal, laminate)
            .then((texture) => {
              if (abort.signal.aborted) {
                texture.destroy();
                return;
              }
              oak = texture;
              select();
            })
            .catch((error: unknown) => {
              loading = false;
              if (!abort.signal.aborted) {
                console.warn("White Oak unavailable", error);
                store.set(deskBackgroundAtom, "laminate");
              }
            });
        }
        return;
      }
      surface = requested && oak ? oak : baseline;
      setOakDesk(surface.oak);
      wave.select(surface.oak);
      wakeLamp();
    };
    const stopWatching = store.sub(deskBackgroundAtom, select);
    select();
    const stopFlight = offerDeskFlight(
      gpu,
      canvas,
      module,
      entries,
      () => oak?.backdrop
    );
    const context = configureCanvas(canvas, gpu);
    const reducedMotion =
      window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;
    const mountAt = performance.now();

    cleanupGpu = () => {
      stopWatching();
      stopFlight();
      setOakDesk(false);
      oak?.destroy();
      setDeskShadowPlaneReady(false);
      context.unconfigure();
      buffer.destroy();
      laminate.destroy();
    };

    setDeskShadowPlaneReady(true);
    onSettled?.();

    unsubscribe = subscribeLamp(
      createShadowPlaneUpdate({
        abort,
        getSurface: (pass) => {
          if (oak && wave.active(pass, oak.pour)) {
            return oak;
          }
          return pass === RENDER_PASS_INDEX.clay ? baseline : surface;
        },
        buffer,
        canvas,
        context,
        data,
        getCameraOrigin,
        getCameraScale,
        gpu,
        mountAt,
        owner,
        reducedMotion,
      }),
      "late"
    );

    wakeLamp();
  };

  start().catch((error: unknown) => {
    if (!abort.signal.aborted) {
      console.warn("Desk shadow plane unavailable", error);
      setDeskShadowPlaneReady(false);
      onSettled?.();
    }
  });

  return () => {
    abort.abort();
    cancelGpuDraw(owner);
    unsubscribe?.();
    cleanupGpu?.();
  };
};

import type { LampConfig } from "@/lib/lamp/lamp-config";
import { getRoomFalloff } from "@/lib/lamp/room-falloff";

import {
  cachePerDevice,
  compileShader,
  configureCanvas,
  createQuadPipeline,
  drawQuad,
  UNIFORM_USAGE,
} from "../gpu/gpu";
import { getNocturneMix, subscribeLamp, wakeLamp } from "./desk-lamp";
import shaderSource from "./room-light.wgsl?shader";

type RoomConfig = Pick<LampConfig, "kelvin" | "poolRadiusPx" | "roomDim">;

const getPipeline = cachePerDevice(
  async (gpu) =>
    await createQuadPipeline(gpu, await compileShader(gpu.device, shaderSource))
);

/**
 * Draws the lamp's pool over the viewport, one pixel to each of the page's
 * (its grain would be too fine to see on a sharper canvas). Calls `onReady`
 * with its first frame drawn; without WebGPU it never does.
 */
export const runRoomLight = (
  canvas: HTMLCanvasElement,
  config: RoomConfig,
  onReady: () => void
) => {
  let isStopped = false;
  let stop: (() => void) | undefined;

  const start = async () => {
    const { gpu, value: pipeline } = await getPipeline();
    if (isStopped) {
      return;
    }
    const falloff = getRoomFalloff(config).flat();
    const data = new Float32Array(4 + falloff.length);
    data.set(falloff, 4);
    const buffer = gpu.device.createBuffer({
      size: data.byteLength,
      usage: UNIFORM_USAGE,
    });
    const bindGroup = gpu.device.createBindGroup({
      entries: [{ binding: 0, resource: { buffer } }],
      layout: pipeline.getBindGroupLayout(0),
    });
    const context = configureCanvas(canvas, gpu);
    let drawn = "";
    const unsubscribe = subscribeLamp((lamp) => {
      const share = Math.max(0, 1 - getNocturneMix());
      const size = { height: window.innerHeight, width: window.innerWidth };
      const next = `${lamp.x.toFixed(1)} ${lamp.y.toFixed(1)} ${share.toFixed(3)} ${size.width} ${size.height}`;
      // At night the room's element is hidden (desk-lamp-room-position.ts).
      if (next === drawn || (share <= 0 && drawn)) {
        return;
      }
      drawn = next;
      data.set([lamp.x, lamp.y, 1 / config.poolRadiusPx, share]);
      return () => {
        gpu.device.queue.writeBuffer(buffer, 0, data);
        drawQuad(gpu, canvas, context, pipeline, bindGroup, size);
        onReady();
      };
    });
    window.addEventListener("resize", wakeLamp, { passive: true });
    stop = () => {
      window.removeEventListener("resize", wakeLamp);
      unsubscribe();
      context.unconfigure();
      buffer.destroy();
    };
  };

  start().catch(() => {
    // The scaled-up canvas stays (desk-lamp-room-gradient.ts).
  });
  return () => {
    isStopped = true;
    stop?.();
  };
};

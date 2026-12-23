import type { LampConfig } from "@/lib/lamp/lamp-config";
import { FALLOFF_STEPS, getRoomFalloff } from "@/lib/lamp/room-falloff";

/** Fixed backing store for the compositor-translated room radial gradient. */
export const ROOM_CANVAS_SIZE = 512;
/** Over this much of its size it fades out at each edge (ground.glsl). */
const COVER_FADE = 0.04;

const toCss = ([red, green, blue, alpha]: readonly number[]) => {
  const [r, g, b] = [red, green, blue].map((channel) =>
    alpha > 0 ? Math.round((channel / alpha) * 255) : 0
  );
  return `rgba(${r}, ${g}, ${b}, ${alpha.toFixed(4)})`;
};

/**
 * Draws the room's radial dimming gradient into a fixed 512x512 backing store
 * sized large enough to cover the viewport from any lamp position, so pointer
 * motion translates the canvas on the GPU compositor with zero re-rasterization.
 * It shows as stripes on the bare desk, so on the flat page room-light.ts
 * draws the same light at full size: this one is for the time machine, which
 * sees the desk from the side and past its edges, and for its picture of it.
 */
export const drawRoomCanvas = (
  canvas: HTMLCanvasElement,
  config: Pick<LampConfig, "kelvin" | "poolRadiusPx" | "roomDim">
) => {
  const size = Math.ceil(
    Math.max(window.innerWidth, window.innerHeight) * 2 +
      config.poolRadiusPx * 2
  );
  const half = size / 2;
  canvas.style.width = `${size}px`;
  canvas.style.height = `${size}px`;
  canvas.style.left = `${-half}px`;
  canvas.style.top = `${-half}px`;

  const context = canvas.getContext("2d");
  if (!context) {
    return;
  }
  const falloff = getRoomFalloff(config);
  const center = ROOM_CANVAS_SIZE / 2;
  const radius = Math.max(0, (config.poolRadiusPx / size) * ROOM_CANVAS_SIZE);
  context.clearRect(0, 0, ROOM_CANVAS_SIZE, ROOM_CANVAS_SIZE);
  if (radius > 0) {
    const gradient = context.createRadialGradient(
      center,
      center,
      0,
      center,
      center,
      radius
    );
    for (const [step, tone] of falloff.entries()) {
      gradient.addColorStop(step / FALLOFF_STEPS, toCss(tone));
    }
    context.fillStyle = gradient;
  } else {
    context.fillStyle = toCss(falloff[FALLOFF_STEPS]);
  }
  context.fillRect(0, 0, ROOM_CANVAS_SIZE, ROOM_CANVAS_SIZE);
  // Far off the page it fades out: the time machine sees the desk from the
  // side and goes on from there (desk-covers.ts).
  context.globalCompositeOperation = "destination-in";
  for (const [x, y] of [
    [ROOM_CANVAS_SIZE, 0],
    [0, ROOM_CANVAS_SIZE],
  ]) {
    const fade = context.createLinearGradient(0, 0, x, y);
    fade.addColorStop(0, "transparent");
    fade.addColorStop(COVER_FADE, "black");
    fade.addColorStop(1 - COVER_FADE, "black");
    fade.addColorStop(1, "transparent");
    context.fillStyle = fade;
    context.fillRect(0, 0, ROOM_CANVAS_SIZE, ROOM_CANVAS_SIZE);
  }
  context.globalCompositeOperation = "source-over";
};

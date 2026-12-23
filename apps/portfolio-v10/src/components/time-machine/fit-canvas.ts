import type { Size } from "@/lib/time-machine/time-machine";

/**
 * Gives a WebGL canvas the viewport's size at `density`. That waits for all
 * the GPU still has to do, so do it ahead of the first frame that matters.
 */
export const fitCanvas = (
  canvas: HTMLCanvasElement,
  viewport: Size,
  density: number
) => {
  const width = Math.round(viewport.width * density);
  const height = Math.round(viewport.height * density);
  if (canvas.width !== width || canvas.height !== height) {
    canvas.width = width;
    canvas.height = height;
  }
  return { height, width };
};

export const getWindowSize = (): Size => ({
  height: window.innerHeight,
  width: window.innerWidth,
});

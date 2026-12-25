import { screenView } from "./map-coords";
import type { ScreenView, Viewer } from "./map-coords";

/**
 * A 2D canvas over the map, drawn by `draw` every frame the map draws (in map px: `view` says where they are on
 * screen). Returns a function that removes it.
 */
export const addCanvasLayer = (
  viewer: Viewer,
  world: number,
  name: string,
  draw: (ctx: CanvasRenderingContext2D, view: ScreenView) => void
): (() => void) => {
  const canvas = document.createElement("canvas");
  canvas.dataset.mapLayer = name;
  canvas.style.cssText =
    "position:absolute;inset:0;width:100%;height:100%;pointer-events:none";
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    return () => {
      // Nothing was added.
    };
  }
  const render = () => {
    const view = screenView(viewer, world);
    const pw = Math.round(view.w * view.dpr);
    const ph = Math.round(view.h * view.dpr);
    if (canvas.width !== pw || canvas.height !== ph) {
      canvas.width = pw;
      canvas.height = ph;
    }
    ctx.resetTransform();
    ctx.clearRect(0, 0, pw, ph);
    if (view.w < 2 || view.h < 2) {
      return;
    }
    draw(ctx, view);
  };
  viewer.getCanvas().after(canvas);
  render();
  viewer.on("render", render);
  return () => {
    viewer.off("render", render);
    canvas.remove();
  };
};

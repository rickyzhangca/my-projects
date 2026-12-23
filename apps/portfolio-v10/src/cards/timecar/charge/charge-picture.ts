import {
  isTimecarRecorded,
  putTimecarLayer,
} from "@/lib/time-machine/timecar-picture";

/** Hands what the charge has just painted over to the car's 3D self. */
export const putChargePicture = (
  canvas: HTMLCanvasElement,
  shaderCanvas: HTMLCanvasElement,
  glowCanvas: HTMLCanvasElement,
  offset: number
) => {
  if (!isTimecarRecorded()) {
    return;
  }
  for (const [name, source, shift] of [
    ["effects", shaderCanvas, 0],
    ["glow", glowCanvas, offset],
    ["charge", canvas, offset],
  ] as const) {
    const { height, left, top, width } = source.style;
    putTimecarLayer(name, source, {
      height: Number.parseFloat(height),
      left: Number.parseFloat(left) + shift,
      top: Number.parseFloat(top),
      width: Number.parseFloat(width),
    });
  }
};

import {
  isTimecarRecorded,
  onTimecarPictureWanted,
  putTimecarLayer,
} from "@/lib/time-machine/timecar-picture";

import { afterGpuFrame } from "../gpu/gpu-frame";
import { wakeLamp } from "../lamp/desk-lamp";

/**
 * Hands the lamp-lit car over to its 3D self while that wears the desk's
 * picture. A WebGPU canvas can be read only in the frame it was drawn in, so
 * a picture asked for has the car drawn once more.
 */
export const createLitCarPicture = (
  canvas: HTMLCanvasElement,
  margin: number
) => {
  let asked = 0;
  const stop = onTimecarPictureWanted(() => {
    asked += 1;
    wakeLamp();
  });
  return {
    /** Changes when it must be drawn again. */
    getAsked: () => asked,
    put: (width: number, height: number) => {
      if (isTimecarRecorded()) {
        afterGpuFrame(() =>
          putTimecarLayer("body", canvas, {
            height,
            left: -margin,
            top: -margin,
            width,
          })
        );
      }
    },
    stop,
  };
};

import { useCallback } from "react";

import { getWindowAt } from "@/lib/time-machine/time-machine-camera";

import {
  LABEL_HIT_PAD_X,
  LABEL_HIT_PAD_Y,
  WINDOW_COUNT,
} from "./time-machine-constants";
import { isCameraTurned } from "./time-machine-helpers";
import type { useTimeMachineState } from "./time-machine-state";
import type { TimeMachineProps } from "./time-machine-types";

type Env = Pick<
  ReturnType<typeof useTimeMachineState> & TimeMachineProps,
  "camera" | "geometry" | "labelsRef"
>;

/**
 * The window under a pointer on the scroller, which covers them all. A
 * window's date label counts as part of its hit target so hovering or
 * clicking the date behaves identically to hovering or clicking the window.
 */
export const usePointerWindow = ({ camera, geometry, labelsRef }: Env) =>
  useCallback(
    (clientX: number, clientY: number) => {
      // Still turned, the windows are not where the flat camera has them.
      if (isCameraTurned(camera)) {
        return null;
      }
      const windowIndex = getWindowAt(
        geometry,
        { scale: camera.scale.get(), x: camera.x.get(), y: camera.y.get() },
        { x: clientX, y: clientY },
        WINDOW_COUNT
      );
      if (windowIndex !== null) {
        return windowIndex;
      }
      for (let index = 0; index < WINDOW_COUNT; index += 1) {
        const span = labelsRef.current[index]?.firstElementChild;
        if (!span) {
          continue;
        }
        const box = span.getBoundingClientRect();
        if (
          box.width > 0 &&
          box.height > 0 &&
          clientX >= box.left - LABEL_HIT_PAD_X &&
          clientX <= box.right + LABEL_HIT_PAD_X &&
          clientY >= box.top - LABEL_HIT_PAD_Y &&
          clientY <= box.bottom + LABEL_HIT_PAD_Y
        ) {
          return index;
        }
      }
      return null;
    },
    [camera, geometry, labelsRef]
  );

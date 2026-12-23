import { useEffect } from "react";

import { MOSS_STATION_COUNT } from "@/lib/moss/moss-project";

import { getMossOrder } from "./dock/moss-order";
import type { MossWorldRefs } from "./moss-world-refs";

/** Digit keys 1 to 9 jump to the first nine icons in the dock. */
const DIGIT_STATIONS = Math.min(9, MOSS_STATION_COUNT);

interface KeyboardOptions {
  handleStepProject: (delta: number) => void;
  refs: MossWorldRefs;
  requestClose: () => void;
  resetCamera: () => void;
  selectProject: (index: number) => void;
  wakeLoop: () => void;
  zoomInPlace: (zoom: number) => void;
}

const KEYBOARD_ZOOM_FACTOR = 1.18;

export const useMossKeyboard = ({
  handleStepProject,
  refs,
  requestClose,
  resetCamera,
  selectProject,
  wakeLoop,
  zoomInPlace,
}: KeyboardOptions) => {
  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.metaKey || event.ctrlKey || event.altKey) {
        return;
      }
      if (event.key === "Escape") {
        event.preventDefault();
        requestClose();
        return;
      }
      if (event.key === "ArrowRight" || event.key === "ArrowDown") {
        event.preventDefault();
        handleStepProject(1);
        return;
      }
      if (event.key === "ArrowLeft" || event.key === "ArrowUp") {
        event.preventDefault();
        handleStepProject(-1);
        return;
      }
      const digit = Number(event.key);
      if (Number.isInteger(digit) && digit >= 1 && digit <= DIGIT_STATIONS) {
        event.preventDefault();
        selectProject(getMossOrder()[digit - 1]);
        return;
      }
      if (event.key === "+" || event.key === "=") {
        event.preventDefault();
        zoomInPlace(refs.targetCameraRef.current.zoom * KEYBOARD_ZOOM_FACTOR);
        return;
      }
      if (event.key === "-" || event.key === "_") {
        event.preventDefault();
        zoomInPlace(refs.targetCameraRef.current.zoom / KEYBOARD_ZOOM_FACTOR);
        return;
      }
      if (event.key === "0") {
        event.preventDefault();
        resetCamera();
        return;
      }
      if (event.key === "m" || event.key === "M") {
        event.preventDefault();
        refs.renderModeRef.current =
          refs.renderModeRef.current === "ascii" ? "flow" : "ascii";
        wakeLoop();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [
    handleStepProject,
    refs,
    requestClose,
    resetCamera,
    selectProject,
    wakeLoop,
    zoomInPlace,
  ]);
};

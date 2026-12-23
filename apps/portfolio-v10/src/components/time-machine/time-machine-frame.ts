import { writeFrameControls } from "./time-machine-frame-controls";
import { writeFrameDepth } from "./time-machine-frame-depth";
import { writeFramePresent } from "./time-machine-frame-present";
import { writeFrameRoom } from "./time-machine-frame-room";
import type { FrameEnv } from "./time-machine-frame-types";
import { computeFrameValues } from "./time-machine-frame-values";
import { writeFrameWindows } from "./time-machine-frame-windows";

export const writeTimeMachineFrame = (env: FrameEnv): void => {
  const fv = computeFrameValues(env);
  const presentLift = writeFramePresent(env, fv);
  writeFrameWindows(env, fv, presentLift);
  writeFrameDepth(env, fv);
  writeFrameControls(env, fv);
  writeFrameRoom(env, fv);
};

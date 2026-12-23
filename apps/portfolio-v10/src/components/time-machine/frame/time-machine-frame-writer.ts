import { cancelFrame, frame } from "motion/react";
import { useLayoutEffect } from "react";

import { CAMERA_KEYS } from "../time-machine-constants";
import type { useTimeMachineState } from "../time-machine-state";
import type { TimeMachineProps } from "../time-machine-types";
import { writeTimeMachineFrame } from "./time-machine-frame";
import { mountRoomSpace } from "./time-machine-frame-room";
import type { FrameEnv } from "./time-machine-frame-types";

type WriterEnv = Omit<FrameEnv, "canvas"> &
  Pick<TimeMachineProps, "canvasWindow"> &
  Pick<ReturnType<typeof useTimeMachineState>, "deskColor" | "roomRef">;

export const useTimeMachineFrameWriter = ({
  buttonsRef,
  camera,
  canvasWindow,
  closeButtonRef,
  closeIconRef,
  closeRef,
  depthLeftRef,
  depthRightRef,
  deskColor,
  geometry,
  glassScene,
  journeyRef,
  labelsRef,
  lifts,
  newerRef,
  olderRef,
  pushFrom,
  reducedMotion,
  rimsRef,
  roomRef,
  shadowsRef,
  veilsRef,
  viewport,
  windowsRef,
}: WriterEnv) => {
  useLayoutEffect(() => {
    const frameEnv: FrameEnv = {
      buttonsRef,
      camera,
      canvas: canvasWindow.current,
      closeButtonRef,
      closeIconRef,
      closeRef,
      depthLeftRef,
      depthRightRef,
      geometry,
      glassScene,
      journeyRef,
      labelsRef,
      lifts,
      newerRef,
      olderRef,
      pushFrom,
      reducedMotion,
      rimsRef,
      shadowsRef,
      veilsRef,
      viewport,
      windowsRef,
    };
    const write = () => writeTimeMachineFrame(frameEnv);
    const schedule = () => frame.render(write);
    const unmountRoom = mountRoomSpace(roomRef, deskColor, schedule);
    write();
    const unsubscribe = [
      ...CAMERA_KEYS.map((key) => camera[key].on("change", schedule)),
      ...lifts.map((lift) => lift.on("change", schedule)),
      pushFrom.on("change", schedule),
      camera.clock.on("change", schedule),
    ];
    return () => {
      unmountRoom();
      for (const stop of unsubscribe) {
        stop();
      }
      cancelFrame(write);
    };
  }, [
    buttonsRef,
    camera,
    canvasWindow,
    closeButtonRef,
    closeIconRef,
    closeRef,
    depthLeftRef,
    depthRightRef,
    deskColor,
    geometry,
    glassScene,
    journeyRef,
    labelsRef,
    lifts,
    newerRef,
    olderRef,
    pushFrom,
    reducedMotion,
    rimsRef,
    roomRef,
    shadowsRef,
    veilsRef,
    viewport,
    windowsRef,
  ]);
};

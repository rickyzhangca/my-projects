import { vi } from "vite-plus/test";

import { createTransformCache } from "../lamp/lamp-transforms";

export const lamp = {
  listeners: new Set<
    (
      position: { x: number; y: number },
      time: number
    ) => (() => void) | undefined
  >(),
  wake: vi.fn(),
};

export const deskLampMock = {
  getFrameTransformCache: () => createTransformCache(),
  subscribeLamp: (
    listener: (
      position: { x: number; y: number },
      time: number
    ) => (() => void) | undefined
  ) => {
    lamp.listeners.add(listener);
    return () => lamp.listeners.delete(listener);
  },
  wakeLamp: lamp.wake,
};

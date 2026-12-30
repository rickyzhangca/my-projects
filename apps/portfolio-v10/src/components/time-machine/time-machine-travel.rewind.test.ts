import { expect, it, vi } from "vite-plus/test";

import type { Journey } from "./journey/journey";
import { startTravel } from "./time-machine-travel";

const { created, relit } = vi.hoisted(() => ({
  created: {} as { onStep?: (journey: Journey) => void },
  relit: vi.fn<(desk: HTMLElement, isFirst: boolean) => void>(),
}));

vi.mock("./desk/desk-picture", () => ({ takeDeskPicture: () => null }));
vi.mock("./sync-desk-light", () => ({ syncDeskLight: relit }));
vi.mock("./journey/journey", () => ({
  createJourney: (options: typeof created) => Object.assign(created, options),
}));
vi.mock("./journey/layer", () => ({ getJourneyLayer: () => null }));
vi.mock("./journey/play", () => ({
  dropJourney: vi.fn<() => void>(),
  playJourney: () => ({ finished: Promise.resolve() }),
}));
vi.mock("./room/room-space", () => ({ loadRoomSpace: () => null }));
vi.mock("./time-machine-camera-shot", async () => {
  const { OPENING_SHOT } = await import("./time-machine-shots");
  return { getShot: () => OPENING_SHOT };
});
vi.mock("./time-machine-constants", () => ({ CAMERA_KEYS: [] }));
vi.mock("./time-machine-helpers", () => ({ readPose: () => ({}) }));

// Lit once in the room and never again, a folder that stood aside once more
// as the way in ran back left its shadow where it had been.
it("keeps the shadows with the items as the way in runs back", () => {
  startTravel({
    camera: {},
    canvasWindow: { current: document.createElement("div") },
    geometry: {},
    journeyRef: { current: null },
    onLanding: () => undefined,
    phase: "timeline",
    pose: {},
  } as unknown as Parameters<typeof startTravel>[0]);
  const step = (side: "desk" | "room", hasMoved: boolean) => {
    relit.mockClear();
    created.onStep?.({
      lane: { hasMoved },
      moment: { deskCar: 0, dimming: 0, side },
      ms: 1000,
      script: {},
    } as unknown as Journey);
    return relit.mock.calls.map(([, isFirst]) => isFirst);
  };

  expect(step("desk", true)).toEqual([false]);
  expect(step("desk", false)).toEqual([]);
  expect(step("room", true)).toEqual([true]);
  expect(step("room", true)).toEqual([]);
  // Escape: back over the desk, moving or not, then with every move.
  expect(step("desk", false)).toEqual([false]);
  expect(step("desk", true)).toEqual([false]);
});

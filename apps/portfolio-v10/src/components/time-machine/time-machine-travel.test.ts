import { beforeEach, expect, it, vi } from "vite-plus/test";

import { startTravel } from "./time-machine-travel";

const { done } = vi.hoisted(() => ({ done: [] as string[] }));

vi.mock("./desk/desk-picture", () => ({
  takeDeskPicture: () => {
    done.push("picture");
    return null;
  },
}));
vi.mock("./sync-desk-light", () => ({
  syncDeskLight: () => done.push("light"),
}));
vi.mock("./journey/journey", () => ({ createJourney: () => null }));
vi.mock("./journey/layer", () => ({ getJourneyLayer: () => null }));
vi.mock("./room/room-space", () => ({ loadRoomSpace: () => null }));
vi.mock("./time-machine-camera-shot", async () => {
  const { OPENING_SHOT } = await import("./time-machine-shots");
  return { getShot: () => OPENING_SHOT };
});
vi.mock("./time-machine-helpers", () => ({ readPose: () => ({}) }));

beforeEach(() => {
  done.length = 0;
});

// The picture is lit with every item back in its place. Left like that, a
// folder the charge had thrown aside kept a shadow where it had been.
it("lights the desk as it is once its picture is taken", () => {
  startTravel({
    camera: {},
    canvasWindow: { current: document.createElement("div") },
    geometry: {},
    journeyRef: { current: null },
    onLanding: () => undefined,
    phase: "timeline",
    pose: {},
  } as unknown as Parameters<typeof startTravel>[0]);

  expect(done).toEqual(["picture", "light"]);
});

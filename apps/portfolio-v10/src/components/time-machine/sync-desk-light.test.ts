import { beforeEach, describe, expect, it, vi } from "vite-plus/test";

import { syncDeskLight } from "./sync-desk-light";

const { sync } = vi.hoisted(() => ({ sync: vi.fn() }));

vi.mock("@/components/lighting/lamp/desk-lamp", () => ({
  syncPausedLampNow: sync,
}));

describe("relighting the desk on the way home", () => {
  beforeEach(() => {
    sync.mockReset();
  });

  it("measures it flat and whole, and leaves it where the camera has it", () => {
    const desk = document.createElement("div");
    desk.style.transform = "scale(0.5)";
    desk.style.clipPath = "inset(10px)";
    const measured: string[] = [];
    sync.mockImplementation(() => {
      measured.push(desk.style.transform, desk.style.clipPath);
    });
    syncDeskLight(desk, true);

    expect(measured).toEqual(["none", ""]);
    expect(sync).toHaveBeenCalledWith(true);
    expect(desk.style.transform).toBe("scale(0.5)");
    expect(desk.style.clipPath).toBe("inset(10px)");
  });
});

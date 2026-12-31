import { beforeEach, describe, expect, it, vi } from "vite-plus/test";

import { writeFlare } from "./charge-flare";

const lamp = vi.hoisted(() => ({
  pauses: new Set<string>(),
  setLampFlare: vi.fn<(flare: unknown) => void>(),
}));

vi.mock("@/components/lighting/lamp/desk-lamp", () => ({
  isLampPaused: (reason?: string) =>
    reason === undefined ? lamp.pauses.size > 0 : lamp.pauses.has(reason),
  setLampFlare: lamp.setLampFlare,
}));

const write = () => {
  const body = document.createElement("div");
  const parent = document.createElement("div");
  parent.append(body);
  vi.spyOn(parent, "getBoundingClientRect").mockReturnValue(
    new DOMRect(100, 200, 248, 117)
  );
  writeFlare({ current: body }, { energy: 0.4, x: 0 }, 1, true, 248, 117);
};

describe(writeFlare, () => {
  beforeEach(() => {
    lamp.pauses.clear();
    lamp.setLampFlare.mockClear();
  });

  it("lights the desk from the car", () => {
    write();

    expect(lamp.setLampFlare).toHaveBeenCalledWith(
      expect.objectContaining({ x: 100 })
    );
  });

  it("goes out while something else covers the desk", () => {
    lamp.pauses.add("canvas");
    write();

    expect(lamp.setLampFlare).toHaveBeenCalledWith(null);
  });

  it("leaves the light as it is once the time machine has the desk", () => {
    lamp.pauses.add("time-machine");
    write();

    expect(lamp.setLampFlare).not.toHaveBeenCalled();
  });
});

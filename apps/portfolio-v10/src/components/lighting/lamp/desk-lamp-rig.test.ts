import { describe, expect, it } from "vite-plus/test";

import {
  cleanups,
  frames,
  lamp,
  settle,
  setupLampTests,
  step,
} from "./desk-lamp-test-helpers";

describe("lamp rig and entrance", () => {
  setupLampTests();

  it("leaves the lamp still during touch pans but follows a mouse", () => {
    lamp.setLightingMode("lamp");
    cleanups.push(lamp.subscribeLamp(() => undefined));
    settle();
    const move = (pointerType: string) =>
      window.dispatchEvent(
        new PointerEvent("pointermove", {
          clientX: 900,
          clientY: 600,
          pointerType,
        })
      );
    move("touch");

    expect(frames.size).toBe(0);

    move("mouse");

    expect(frames.size).toBe(1);
  });

  it("eases into stationary Nocturne mode and ignores idle pointer moves once settled", () => {
    const observed: { x: number; y: number }[] = [];
    cleanups.push(
      lamp.subscribeLamp((pos) => {
        observed.push({ ...pos });
      })
    );
    settle();

    expect(lamp.getNocturneMix()).toBe(0);
    expect(lamp.getEffectiveLampHeight()).toBe(280);

    lamp.setLightingMode("nocturne");

    expect(frames.size).toBe(1);

    step();

    expect(lamp.getNocturneMix()).toBeGreaterThan(0);
    expect(lamp.getNocturneMix()).toBeLessThan(1);
    expect(lamp.isLampCatchingUp()).toBe(true);

    settle();

    expect(lamp.getNocturneMix()).toBe(1);
    expect(lamp.getEffectiveLampHeight()).toBe(66);
    expect(lamp.isLampCatchingUp()).toBe(false);

    const countBeforeMove = observed.length;
    window.dispatchEvent(
      new PointerEvent("pointermove", { clientX: 1100, clientY: 120 })
    );

    expect(frames.size).toBe(0);
    expect(observed).toHaveLength(countBeforeMove);

    lamp.setLampConfig({
      ...lamp.getLampConfig(),
      nocturneAngleDeg: 200,
    });

    expect(frames.size).toBe(1);

    settle();

    expect(observed.length).toBeGreaterThan(countBeforeMove);

    lamp.setLightingMode("lamp");
    settle();

    expect(lamp.getNocturneMix()).toBe(0);
    expect(lamp.getEffectiveLampHeight()).toBe(280);
  });

  it("publishes the day-to-night glide as --night variables", () => {
    const root = document.documentElement;
    lamp.setLightingMode("lamp");
    cleanups.push(lamp.subscribeLamp(() => undefined));
    step();

    expect(root.style.getPropertyValue("--night")).toBe("0");

    lamp.setLightingMode("nocturne");
    step();
    const midway = Number(root.style.getPropertyValue("--night"));

    expect(midway).toBeGreaterThan(0);
    expect(midway).toBeLessThan(1);
    expect(Number(root.style.getPropertyValue("--night-ink"))).toBeLessThan(
      Number(root.style.getPropertyValue("--night-surface")) + 1e-6
    );

    settle();

    expect(root.style.getPropertyValue("--night")).toBe("1");
    expect(root.style.getPropertyValue("--night-ink")).toBe("1.000");

    lamp.setLightingMode("off");

    expect(root.style.getPropertyValue("--night")).toBe("");
  });

  it("snaps directly into Nocturne when enabled before subscribers attach", () => {
    lamp.setLightingMode("nocturne");

    expect(lamp.getNocturneMix()).toBe(1);
    expect(lamp.getEffectiveLampHeight()).toBe(66);

    cleanups.push(lamp.subscribeLamp(() => undefined));
    step();

    expect(lamp.getNocturneMix()).toBe(1);
    expect(frames.size).toBe(0);
  });
});

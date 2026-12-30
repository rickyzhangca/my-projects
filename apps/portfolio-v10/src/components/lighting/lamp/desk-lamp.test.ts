import { describe, expect, it, vi } from "vite-plus/test";

import {
  advanceClock,
  cleanups,
  frames,
  lamp,
  settle,
  setupLampTests,
  step,
} from "./desk-lamp-test-helpers";

describe("demand-driven lamp", () => {
  setupLampTests();

  it("runs all reads before writes, then sleeps without another frame", () => {
    const order: string[] = [];
    cleanups.push(
      lamp.subscribeLamp(() => {
        order.push("read first");
        return () => order.push("write first");
      }),
      lamp.subscribeLamp(() => {
        order.push("read second");
        return () => order.push("write second");
      })
    );

    expect(frames.size).toBe(1);

    step();

    expect(order).toEqual([
      "read first",
      "read second",
      "write first",
      "write second",
    ]);
    expect(frames.size).toBe(0);
  });

  it("runs early, normal, and late phases in deterministic order regardless of registration order", () => {
    const order: string[] = [];
    cleanups.push(
      lamp.subscribeLamp(() => {
        order.push("late");
      }, "late"),
      lamp.subscribeLamp(() => {
        order.push("normal");
      }),
      lamp.subscribeLamp(() => {
        order.push("early");
      }, "early")
    );
    step();

    expect(order).toEqual(["early", "normal", "late"]);
  });

  it("follows the pointer to convergence and sleeps again", () => {
    const read = vi.fn();
    cleanups.push(lamp.subscribeLamp(read));
    settle();
    advanceClock(10_000);
    const before = { ...lamp.getLampPointer() };
    window.dispatchEvent(
      new PointerEvent("pointermove", { clientX: 800, clientY: 500 })
    );
    step();

    expect(read.mock.calls.at(-1)?.[2]).toBeCloseTo(1 / 60);
    expect(lamp.getLampPointer().x).toBeGreaterThan(before.x);
    expect(lamp.getLampPointer().x).toBeLessThan(800);

    settle();

    expect(lamp.getLampPointer()).toEqual({ x: 800, y: 500 });
  });

  it("glides from rest only once and tracks the latest position during takeover", () => {
    cleanups.push(lamp.subscribeLamp(() => undefined));
    settle();
    const start = lamp.getLampPointer().x;
    const move = (clientX: number) =>
      window.dispatchEvent(new PointerEvent("pointermove", { clientX }));
    move(start + 800);
    advanceClock(80);
    step();

    expect(lamp.getLampPointer().x - start).toBeLessThan(100);

    move(start + 400);
    advanceClock(135);
    step();

    expect(lamp.getLampPointer().x - start).toBeCloseTo(200, -1);

    settle();
    move(start + 800);
    step();

    expect(lamp.getLampPointer().x - start).toBeGreaterThan(550);

    settle();
  });

  it("starts at a pointer position known before the lamp mounted", () => {
    window.dispatchEvent(new PointerEvent("pointermove", { clientX: 880 }));
    cleanups.push(lamp.subscribeLamp(() => undefined));
    step();

    expect(lamp.getLampPointer().x).toBe(880);
    expect(frames.size).toBe(0);
  });

  it.each([
    "wheel",
    "keydown",
    "keyup",
    "pointerout",
    "resize",
    "click",
    "focusin",
  ])("wakes for %s and stops once idle", (event) => {
    cleanups.push(lamp.subscribeLamp(() => undefined));
    settle();
    window.dispatchEvent(new Event(event));

    expect(frames.size).toBe(1);

    settle();
  });
});

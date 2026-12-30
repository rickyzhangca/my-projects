import { afterEach, beforeEach, expect, it, vi } from "vite-plus/test";

import { takeTurn } from "./take-turn";

let frames: FrameRequestCallback[] = [];

const passFrame = async () => {
  await vi.waitFor(() => expect(frames.length).toBeGreaterThan(0));
  frames.shift()?.(0);
  await Promise.resolve();
  await Promise.resolve();
};

beforeEach(() => {
  frames = [];
  vi.stubGlobal("requestAnimationFrame", (run: FrameRequestCallback) =>
    frames.push(run)
  );
});

afterEach(() => {
  vi.unstubAllGlobals();
});

it("does one piece of work a frame, in order", async () => {
  const done: string[] = [];
  const turns = ["a", "b", "c"].map((name) =>
    takeTurn(() => {
      done.push(name);
    })
  );
  await passFrame();

  expect(done).toEqual(["a"]);

  await passFrame();

  expect(done).toEqual(["a", "b"]);

  await passFrame();
  await Promise.all(turns);

  expect(done).toEqual(["a", "b", "c"]);
});

it("goes on after one that fails, and tells who asked for it", async () => {
  const failing = takeTurn(() => {
    throw new Error("no picture");
  });
  const failed = failing.catch(String);
  const work = vi.fn<() => void>();
  const next = takeTurn(work);
  await passFrame();

  await expect(failed).resolves.toContain("no picture");

  await passFrame();
  await next;

  expect(work).toHaveBeenCalledOnce();
});

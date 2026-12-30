import { afterEach, beforeEach, expect, it, vi } from "vite-plus/test";

import type { DeskJobReply, DeskJobRequest } from "./desk-jobs";

const film = vi.hoisted(() => vi.fn<() => Promise<Float32Array>>());
vi.mock("./desk-jobs", () => ({ deskJobs: { film } }));

const INPUT = { aspects: [1], open: false };
const workers: { terminate: () => void }[] = [];

/** A worker that starts with `first`, then answers every job with `reply`. */
const stubWorker = (first: () => Event, reply?: DeskJobReply<"film">) => {
  vi.stubGlobal(
    "Worker",
    class extends EventTarget {
      terminate = vi.fn<() => void>();
      constructor() {
        super();
        workers.push(this);
        queueMicrotask(() => this.dispatchEvent(first()));
      }
      // oxlint-disable-next-line class-methods-use-this -- the Worker's own method
      postMessage(_: DeskJobRequest<"film">, [port]: MessagePort[]) {
        port.postMessage(reply);
      }
    }
  );
};
const ready = () => new MessageEvent("message", { data: "ready" });

beforeEach(() => {
  vi.resetModules();
  workers.length = 0;
  film.mockReset().mockResolvedValue(new Float32Array([1]));
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

it("takes the result from the worker, one worker for every job", async () => {
  stubWorker(ready, { result: new Float32Array([2]) });
  const { runDeskJob } = await import("./desk-worker");
  const results = await Promise.all([
    runDeskJob("film", INPUT),
    runDeskJob("film", INPUT),
  ]);

  expect(results.map(([value]) => value)).toStrictEqual([2, 2]);
  expect(workers).toHaveLength(1);
  expect(film).not.toHaveBeenCalled();
});

it("does the work on the page when the worker cannot start", async () => {
  stubWorker(() => new Event("error", { cancelable: true }));
  const { runDeskJob } = await import("./desk-worker");
  const [value] = await runDeskJob("film", INPUT);

  expect(value).toBe(1);
  expect(film).toHaveBeenCalledExactlyOnceWith(INPUT);
});

it("fails a job the worker could not do", async () => {
  stubWorker(ready, { error: "No context" });
  const { runDeskJob } = await import("./desk-worker");

  await expect(runDeskJob("film", INPUT)).rejects.toThrow("No context");
});

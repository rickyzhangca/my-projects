import { afterEach, beforeEach, expect, it, vi } from "vite-plus/test";

const drawGrainTile = vi.hoisted(() => vi.fn<() => Promise<Blob>>());
vi.mock("./paper-fibres", () => ({ drawGrainTile }));

const grain = () =>
  document.documentElement.style.getPropertyValue("--paper-grain");

const stubWorker = (event: () => Event) => {
  vi.stubGlobal(
    "Worker",
    class extends EventTarget {
      terminate = vi.fn<() => void>();
      constructor() {
        super();
        queueMicrotask(() => this.dispatchEvent(event()));
      }
    }
  );
};

beforeEach(() => {
  vi.resetModules();
  drawGrainTile.mockReset().mockResolvedValue(new Blob(["page"]));
  document.documentElement.style.removeProperty("--paper-grain");
  URL.createObjectURL = () => "blob:grain";
});

afterEach(() => {
  vi.unstubAllGlobals();
});

it("takes the grain from the worker, without drawing on the page", async () => {
  stubWorker(() => new MessageEvent("message", { data: new Blob(["worker"]) }));
  const { loadPaperGrain } = await import("./paper-grain");
  loadPaperGrain();
  await vi.waitFor(() => expect(grain()).toBe("url(blob:grain)"));

  expect(drawGrainTile).not.toHaveBeenCalled();
});

it("draws the grain on the page when the worker fails", async () => {
  stubWorker(() => new Event("error", { cancelable: true }));
  const { loadPaperGrain } = await import("./paper-grain");
  loadPaperGrain();
  await vi.waitFor(() => expect(grain()).toBe("url(blob:grain)"));

  expect(drawGrainTile).toHaveBeenCalledOnce();
});

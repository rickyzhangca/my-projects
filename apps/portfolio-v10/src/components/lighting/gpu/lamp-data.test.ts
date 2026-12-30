import { afterEach, beforeEach, expect, it, vi } from "vite-plus/test";

const request = vi.fn<(src: string) => Promise<Response>>();
const OK = { blob: () => Promise.resolve(new Blob(["x"])), ok: true };

const load = async () => {
  vi.resetModules();
  return await import("./lamp-data");
};

beforeEach(() => {
  request.mockReset().mockResolvedValue(OK as Response);
  vi.stubGlobal("fetch", request);
  vi.stubGlobal("createImageBitmap", (blob: Blob) => Promise.resolve(blob));
});

afterEach(() => {
  vi.unstubAllGlobals();
});

it("loads a texture from the download its preload started", async () => {
  const { loadLampData, preloadLampData } = await load();
  preloadLampData("/prt.webp");
  preloadLampData("/prt.webp");
  await loadLampData("/prt.webp");
  preloadLampData("/prt.webp");

  expect(request).toHaveBeenCalledOnce();
});

it("downloads again for a second device, keeping nothing", async () => {
  const { loadLampData } = await load();
  await loadLampData("/prt.webp");
  await loadLampData("/prt.webp");

  expect(request).toHaveBeenCalledTimes(2);
});

it("reports a missing texture where it is loaded", async () => {
  request.mockResolvedValue(new Response("", { status: 404 }));
  const { loadLampData, preloadLampData } = await load();
  preloadLampData("/prt.webp");

  await expect(loadLampData("/prt.webp")).rejects.toThrow("/prt.webp");
});

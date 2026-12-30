import { afterEach, expect, it, vi } from "vite-plus/test";

import { loadPageImage } from "./page-image";

const PAGE = { height: 640, width: 1024 };

const stubImage = (width: number, height: number) => {
  class LoadedImage extends EventTarget {
    naturalHeight = height;
    naturalWidth = width;
    src = "";
    constructor() {
      super();
      queueMicrotask(() => this.dispatchEvent(new Event("load")));
    }
  }
  vi.stubGlobal("Image", LoadedImage);
  vi.stubGlobal("fetch", () => Promise.resolve(new Response("picture")));
  const create = vi.fn<(...args: unknown[]) => Promise<string>>(() =>
    Promise.resolve("bitmap")
  );
  vi.stubGlobal("createImageBitmap", create);
  return create;
};

afterEach(() => {
  vi.unstubAllGlobals();
});

it("crops a tall page to its window from the top, at the page's size", async () => {
  const create = stubImage(2000, 5000);
  await loadPageImage("/page.webp", { height: 500, width: 1000 }, PAGE);

  expect(create.mock.calls[0].slice(1)).toEqual([
    0,
    0,
    2000,
    1000,
    { resizeHeight: 640, resizeQuality: "high", resizeWidth: 1024 },
  ]);
});

it("crops a wide page to its window from the left", async () => {
  const create = stubImage(4000, 1000);
  await loadPageImage("/page.webp", { height: 500, width: 1000 }, PAGE);

  expect(create.mock.calls[0].slice(1, 5)).toEqual([0, 0, 2000, 1000]);
});

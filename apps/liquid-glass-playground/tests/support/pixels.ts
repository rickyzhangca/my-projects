import type { Page } from "@playwright/test";

/** What a page can do with screenshots; put into it once, since it has a decoder and we do not. */
const install = () => {
  // oxlint-disable-next-line unicorn/consistent-function-scoping -- it all goes into the page
  window.decodeShot = async (shot) => {
    const response = await fetch(`data:image/png;base64,${shot}`);
    const bitmap = await createImageBitmap(await response.blob());
    const canvas = new OffscreenCanvas(bitmap.width, bitmap.height);
    const context = canvas.getContext("2d");
    context?.drawImage(bitmap, 0, 0);
    const image = context?.getImageData(0, 0, bitmap.width, bitmap.height);
    return image?.data ?? new Uint8ClampedArray();
  };
};

declare global {
  interface Window {
    decodeShot: (shot: string) => Promise<Uint8ClampedArray>;
  }
}

export interface Difference {
  /** Pixels that differ by more than `over` (of 255) in some channel, and the most any does. */
  pixels: number;
  worst: number;
}

/** How two screenshots of one size differ. */
export const difference = async (
  page: Page,
  a: Buffer,
  b: Buffer,
  over = 3
): Promise<Difference> => {
  await page.evaluate(install);
  return await page.evaluate(
    async ([first, second, least]) => {
      const [x, y] = await Promise.all([
        window.decodeShot(first),
        window.decodeShot(second),
      ]);
      if (x.length !== y.length) {
        throw new Error("The screenshots are not of one size");
      }
      let pixels = 0;
      let worst = 0;
      for (let i = 0; i < x.length; i += 4) {
        const off = Math.max(
          Math.abs((x[i] ?? 0) - (y[i] ?? 0)),
          Math.abs((x[i + 1] ?? 0) - (y[i + 1] ?? 0)),
          Math.abs((x[i + 2] ?? 0) - (y[i + 2] ?? 0))
        );
        pixels += off > least ? 1 : 0;
        worst = Math.max(worst, off);
      }
      return { pixels, worst };
    },
    [a.toString("base64"), b.toString("base64"), over] as const
  );
};

/** The mean brightness (0 to 255) of each screenshot. */
export const brightness = async (
  page: Page,
  shots: Buffer[]
): Promise<number[]> => {
  await page.evaluate(install);
  return await page.evaluate(
    async (all) =>
      await Promise.all(
        all.map(async (shot) => {
          const data = await window.decodeShot(shot);
          let sum = 0;
          for (let i = 0; i < data.length; i += 4) {
            sum +=
              0.2126 * (data[i] ?? 0) +
              0.7152 * (data[i + 1] ?? 0) +
              0.0722 * (data[i + 2] ?? 0);
          }
          return sum / (data.length / 4);
        })
      ),
    shots.map((shot) => shot.toString("base64"))
  );
};

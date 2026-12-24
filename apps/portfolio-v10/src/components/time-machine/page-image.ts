import type { Size } from "@/lib/time-machine/time-machine";

const readSize = async (url: string): Promise<Size> => {
  const image = new Image();
  await new Promise((resolve, reject) => {
    image.addEventListener("load", resolve);
    image.addEventListener("error", reject);
    image.src = url;
  });
  return { height: image.naturalHeight, width: image.naturalWidth };
};

/**
 * A screenshot cropped as its window crops it (covering, from the top left)
 * and brought down to `page`, ready for the GPU. The browser decodes and
 * shrinks a file off the main thread, but not an image element or a canvas:
 * those held the page up for up to 9ms each, a dozen times over.
 */
export const loadPageImage = async (url: string, window: Size, page: Size) => {
  const [size, response] = await Promise.all([readSize(url), fetch(url)]);
  const cover = Math.max(
    window.width / size.width,
    window.height / size.height
  );
  return await createImageBitmap(
    await response.blob(),
    0,
    0,
    Math.max(1, Math.round(window.width / cover)),
    Math.max(1, Math.round(window.height / cover)),
    {
      resizeHeight: page.height,
      resizeQuality: "high",
      resizeWidth: page.width,
    }
  );
};

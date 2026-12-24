/** Downloads under way for a texture; null once it has taken its own. */
const early = new Map<string, Promise<Blob> | null>();

const download = async (src: string) => {
  const response = await fetch(src);
  if (!response.ok) {
    throw new Error(`Could not load ${src}`);
  }
  return await response.blob();
};

/**
 * Starts a texture's download before the code that draws it is here. Not a
 * `<link rel="preload" as="fetch">`: about one load in ten, the body Chrome
 * handed from it to `fetch` never ended, and the desk waited out its timeout.
 */
export const preloadLampData = (src: string) => {
  if (early.has(src)) {
    return;
  }
  const data = download(src);
  // Reported where it is loaded.
  data.catch(() => undefined);
  early.set(src, data);
};

/**
 * For a texture no DOM card shows. Downloaded as data, it decodes off the
 * page's thread, which decodes an `<img>` a second time for its bitmap, and it
 * comes ahead of the page's pictures.
 */
export const loadLampData = async (
  src: string,
  options?: ImageBitmapOptions
) => {
  const data = early.get(src) ?? download(src);
  early.set(src, null);
  return await createImageBitmap(await data, options);
};

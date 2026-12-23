import { attachBadge } from "./badge-renderer";
import type { LitBadgeProps } from "./lit-badge-config";

/**
 * Attaches the badge renderer and has the requested photo ready before the
 * first draw; the photo preparer is shared with the DOM badge meanwhile.
 */
export const attachBadgeWithPhoto = async (
  canvas: HTMLCanvasElement,
  {
    indexRef,
    photos,
    preparePhotoRef,
    requestedPhotoRef,
  }: Pick<
    LitBadgeProps,
    "indexRef" | "photos" | "preparePhotoRef" | "requestedPhotoRef"
  >,
  signal: AbortSignal
) => {
  const surface = await attachBadge(canvas, photos, indexRef.current, signal);
  try {
    signal.throwIfAborted();
    preparePhotoRef.current = surface.preparePhoto;
    await surface.preparePhoto(requestedPhotoRef.current);
    return surface;
  } catch (error) {
    if (!signal.aborted) {
      preparePhotoRef.current = null;
    }
    surface.destroy();
    throw error;
  }
};

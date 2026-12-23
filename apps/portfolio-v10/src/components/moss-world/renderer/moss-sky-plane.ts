import { MOSS_WORLD_SPAN_RATE } from "@/lib/moss/moss-flight";
import { mossTrip, skyPlane } from "@/lib/moss/moss-trip";

import { MOSS_TARGET_USAGE } from "./moss-renderer-targets";
import type { MossRenderFrameState } from "./moss-renderer-types";
import { FRAME } from "./moss-shaders";

/** Room for the plane's box in the sky at twice the density. */
const PLANE_TEXTURE_PX = 1024;

/** The paper plane over the cloud, from where it is drawn on the screen. */
export const writeSkyPlane = (
  f: Float32Array,
  { centerX, centerY }: MossRenderFrameState["camera"],
  scale: number,
  width: number,
  height: number,
  cloud: number
) => {
  const { heading, image, length, shade, x, y } = skyPlane;
  const span = Math.exp(-MOSS_WORLD_SPAN_RATE * (1 - cloud)) / scale;
  // Below the crowns there is no cloud under the plane to shade.
  const above = Math.min(1, Math.max(0, (cloud - 0.7) / 0.22));
  f[FRAME.plane] = centerX + (x - width / 2) * span;
  f[FRAME.plane + 1] = centerY + (y - height / 2) * span;
  f[FRAME.plane + 2] = Math.cos(heading);
  f[FRAME.plane + 3] = Math.sin(heading);
  f[FRAME.planeShape] = length * span;
  f[FRAME.planeShape + 1] = length > 0 ? shade * above : 0;
  f[FRAME.planeShape + 2] = mossTrip.type;
  f[FRAME.planeImage] = image?.x ?? 0;
  f[FRAME.planeImage + 1] = image?.y ?? 0;
  f[FRAME.planeImage + 2] = image ? image.density / PLANE_TEXTURE_PX : 0;
  f[FRAME.planeImage + 3] = image
    ? Math.min(1, (image.size * image.density) / PLANE_TEXTURE_PX)
    : 0;
};

/** Lends the plane a texture to be drawn in, which the sky's shader reads. */
export const createPlaneTexture = (
  device: GPUDevice,
  format: GPUTextureFormat
) => {
  const texture = device.createTexture({
    format,
    label: "Moss plane",
    size: [PLANE_TEXTURE_PX, PLANE_TEXTURE_PX],
    usage: MOSS_TARGET_USAGE,
  });
  skyPlane.target = texture;
  return {
    destroy: () => {
      if (skyPlane.target === texture) {
        skyPlane.target = null;
      }
      texture.destroy();
    },
    view: texture.createView(),
  };
};

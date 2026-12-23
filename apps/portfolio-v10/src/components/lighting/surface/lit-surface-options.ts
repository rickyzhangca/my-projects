import { readBlurShare } from "../desk/desk-blur";
import type { LitSurfaceOptions } from "./lit-surface-types";

type Options = LitSurfaceOptions<{ destroy: () => void }>;

/** How much of the surface shows this frame: its own share, less any blur. */
export const readShown = ({
  element,
  prominence,
}: Pick<Options, "element" | "prominence">) =>
  (prominence?.() ?? 1) * readBlurShare(element);

export const readReceiverHeight = (height: Options["receiverHeight"]) =>
  typeof height === "function" ? height() : height;

import {
  LABEL_RADIUS,
  POINTER_HEIGHT,
  POINTER_WIDTH,
} from "../dock/moss-dock-label-shape";
import type {
  MossGlassLens,
  MossLabelGlass,
  MossRenderFrameState,
} from "./moss-renderer-types";
import { FRAME } from "./moss-shaders";

export const writeLens = (
  f: Float32Array,
  rectOffset: number,
  styleOffset: number,
  lens: MossGlassLens | null | undefined,
  defaultBevel: number,
  defaultRefract: number
) => {
  if (!lens || lens.width <= 1 || lens.height <= 1) {
    f[rectOffset] = 0;
    f[rectOffset + 1] = 0;
    f[rectOffset + 2] = 0;
    f[rectOffset + 3] = 0;
    f[styleOffset] = 0;
    f[styleOffset + 1] = 0;
    f[styleOffset + 2] = 0;
    f[styleOffset + 3] = 0;
    return;
  }
  f[rectOffset] = lens.x;
  f[rectOffset + 1] = lens.y;
  f[rectOffset + 2] = lens.width;
  f[rectOffset + 3] = lens.height;
  f[styleOffset] = lens.cornerRadius;
  f[styleOffset + 1] = lens.bevelWidth ?? defaultBevel;
  f[styleOffset + 2] = lens.refractStrength ?? defaultRefract;
  f[styleOffset + 3] = 1 + Math.min(1, Math.max(0, lens.glow ?? 0));
};

/** What the frost blur has to cover: the lenses and, within itself, the label. */
export const getFrostBoxes = ({
  glassLenses = [null, null],
  label,
}: Pick<MossRenderFrameState, "glassLenses" | "label">) =>
  label ? [...glassLenses, { ...label, refractStrength: 0 }] : glassLenses;

export const writeLabel = (
  f: Float32Array,
  label: MossLabelGlass | null | undefined
) => {
  f[FRAME.labelRect] = label?.x ?? 0;
  f[FRAME.labelRect + 1] = label?.y ?? 0;
  f[FRAME.labelRect + 2] = label?.width ?? 0;
  f[FRAME.labelRect + 3] = label?.height ?? 0;
  f[FRAME.labelStyle] = label?.opacity ?? 0;
  f[FRAME.labelStyle + 1] = LABEL_RADIUS;
  f[FRAME.labelStyle + 2] = POINTER_WIDTH / 2;
  f[FRAME.labelStyle + 3] = POINTER_HEIGHT;
};

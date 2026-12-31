import { MOSS_FLOOR } from "@/lib/moss/moss-floor";
import { fromVector, LEVEL, multiply, toAxes } from "@/lib/moss/moss-rotation";

import type { MossRenderFrameState } from "./moss-renderer-types";
import { FRAME } from "./moss-shaders";

/** The iPad's box, its place and how it is turned. */
export const writeIpad = (
  f: Float32Array,
  state: MossRenderFrameState,
  reduced: boolean
) => {
  const { ipad } = MOSS_FLOOR;
  const rad = (ipad.rotationDeg * Math.PI) / 180;
  const tr = state.transition;
  f[FRAME.ipadTransform] = ipad.x;
  f[FRAME.ipadTransform + 1] = ipad.y;
  f[FRAME.ipadTransform + 2] = Math.cos(rad);
  f[FRAME.ipadTransform + 3] = Math.sin(rad);
  f.set([...ipad.screenHalf, ...ipad.glassHalf], FRAME.ipadHalf);
  f.set(ipad.bodyHalf, FRAME.ipadBody);
  f[FRAME.ipadBody + 2] = ipad.screenCornerPx;
  f[FRAME.ipadBody + 3] = ipad.glassCornerPx;
  f[FRAME.ipadSprite + 2] = reduced ? 0 : (tr?.ipadOffsetX ?? 0);
  f[FRAME.ipadSprite + 3] = 0;
  f[FRAME.ipadTilt + 2] = tr ? tr.ipadScale : 1;
  f[FRAME.ipadTilt + 3] = tr ? tr.ipadOpacity : 1;
  const pitch = reduced ? 0 : (tr?.ipadExtraPitch ?? 0);
  const axes = toAxes(
    multiply(
      fromVector(pitch, 0, 0),
      multiply(state.turn ?? LEVEL, fromVector(0, 0, rad))
    )
  );
  f.set(axes[0], FRAME.ipadAxisX);
  f.set(axes[1], FRAME.ipadAxisY);
  f.set(axes[2], FRAME.ipadAxisZ);
};

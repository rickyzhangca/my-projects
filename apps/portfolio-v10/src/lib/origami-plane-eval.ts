import {
  rotatePointAroundAxis,
  rotateVecAroundAxis,
  normalize3,
  smoothstep,
} from "./origami-plane-math";
import type { OrigamiPanelDef, Vec3 } from "./origami-plane-types";
import { STACK_RANK_THICKNESS_PX } from "./origami-plane-types";

export const evalPanelPointRaw = (
  panel: OrigamiPanelDef,
  s: number,
  t: number,
  sheetLength: number,
  foldProgress: number
): { normal: Vec3; pos: Vec3 } => {
  let pos: Vec3 = [sheetLength - t, s, 0];
  let normal: Vec3 = [0, 0, 1];
  let stackZ = 0;

  for (const st of panel.steps) {
    const u = smoothstep(st.window[0], st.window[1], foldProgress);
    if (u <= 0) {
      continue;
    }
    const ang = st.angleRad * u;
    pos = rotatePointAroundAxis(pos, st.origin, st.axis, ang);
    normal = rotateVecAroundAxis(normal, st.axis, ang);
    if (!st.is3D) {
      // The layers of a flap turn over with it, which keeps them in order, and
      // take their place in the stack only past upright. Moved there evenly
      // from the start, they passed through each other on the way.
      const targetZ = -st.postRank * STACK_RANK_THICKNESS_PX;
      const settled = Math.max(0, -Math.cos(ang));
      pos = [pos[0], pos[1], pos[2] + settled * (targetZ + stackZ)];
      stackZ = targetZ;
    }
  }
  return { normal: normalize3(normal), pos };
};

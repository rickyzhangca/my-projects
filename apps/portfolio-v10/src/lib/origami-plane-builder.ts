import { cutPolyByPlane } from "./origami-plane-builder-cut";
import type { BuilderPoly } from "./origami-plane-builder-types";
import { finalizeSheetModel } from "./origami-plane-finalize";
import {
  cross3,
  dot3,
  normalize3,
  rotatePointAroundAxis,
  sub3,
} from "./origami-plane-math";
import type {
  OrigamiModel,
  PaperPlaneVariant,
  Vec2,
  Vec3,
} from "./origami-plane-types";

export const createSheetBuilder = (width: number, length: number) => {
  const h = width / 2;
  const L = length;
  // Subtle 2.0px hand-cut / softened sheet corners so 90° corners never look razor-CG,
  // while remaining one single connected, watertight 8-gon at foldProgress = 0!
  const c = 2.0;
  const initialUv: Vec2[] = [
    [-h + c, 0],
    [h - c, 0],
    [h, c],
    [h, L - c],
    [h - c, L],
    [-h + c, L],
    [-h, L - c],
    [-h, c],
  ];
  let polys: BuilderPoly[] = [
    {
      cur: initialUv.map(([s, t]): Vec3 => [L - t, s, 0]),
      steps: [],
      uv: initialUv,
      zOrder: 0,
    },
  ];
  let maxTop = 0;
  let minBot = 0;

  const splitAndFold = (options: {
    /** For the folds that shape the body; a flat one turns over by itself. */
    angleRad?: number;
    axisDir: Vec3;
    filter?: (poly: BuilderPoly) => boolean;
    name: string;
    planeNormal: Vec3;
    planeOrigin: Vec3;
    /** A flat fold: whether the flap ends on top of the sheet or under it. */
    onTop?: boolean;
    window: readonly [number, number];
  }) => {
    const { axisDir, filter, name, onTop, planeNormal, planeOrigin, window } =
      options;
    const ax = normalize3(axisDir);
    const nrm = normalize3(planeNormal);
    const is3D = onTop === undefined;
    // A flap that ends under the sheet swings down on its way there, and one
    // that ends on top swings up. Half a turn ends the same either way round,
    // so with the wrong sign a flap went over the sheet, sank through it and
    // was gone, or came up out of it as a sudden triangle.
    const swingsUp = cross3(ax, nrm)[2] > 0;
    const angleRad =
      options.angleRad ?? (swingsUp === onTop ? Math.PI : -Math.PI);
    const next: BuilderPoly[] = [];
    const EPS = 1e-4;
    const prevMax = maxTop;
    const prevMin = minBot;

    const computeNextZ = (oldZ: number): number => {
      if (is3D) {
        return oldZ;
      }
      if (onTop) {
        const z = prevMin - (oldZ - prevMin) - 1;
        minBot = Math.min(minBot, z);
        return z;
      }
      const z = prevMax + (prevMax - oldZ) + 1;
      maxTop = Math.max(maxTop, z);
      return z;
    };

    for (const p of polys) {
      if (filter && !filter(p)) {
        next.push(p);
        continue;
      }
      const dists = p.cur.map((v) => dot3(sub3(v, planeOrigin), nrm));
      const maxD = Math.max(...dists);
      const minD = Math.min(...dists);
      if (maxD <= EPS) {
        next.push(p);
        continue;
      }
      if (minD >= -EPS) {
        const newZ = computeNextZ(p.zOrder);
        next.push({
          cur: p.cur.map((v) =>
            rotatePointAroundAxis(v, planeOrigin, ax, angleRad)
          ),
          steps: [
            ...p.steps,
            {
              angleRad,
              axis: ax,
              is3D,
              name,
              origin: planeOrigin,
              rawZOrder: newZ,
              window,
            },
          ],
          uv: p.uv,
          zOrder: newZ,
        });
        continue;
      }

      const { negCur, negUv, posCur, posUv } = cutPolyByPlane(p, dists, EPS);

      if (negCur.length >= 3) {
        next.push({
          ...p,
          cur: negCur,
          uv: negUv,
        });
      }
      if (posCur.length >= 3) {
        const newZ = computeNextZ(p.zOrder);
        next.push({
          cur: posCur.map((v) =>
            rotatePointAroundAxis(v, planeOrigin, ax, angleRad)
          ),
          steps: [
            ...p.steps,
            {
              angleRad,
              axis: ax,
              is3D,
              name,
              origin: planeOrigin,
              rawZOrder: newZ,
              window,
            },
          ],
          uv: posUv,
          zOrder: newZ,
        });
      }
    }
    polys = next;
  };

  const finalize = (
    id: PaperPlaneVariant,
    name: string,
    isExposedFn: (poly: BuilderPoly, minZOrderOnWing: number) => boolean
  ): OrigamiModel =>
    finalizeSheetModel(polys, width, length, id, name, isExposedFn);

  return { finalize, splitAndFold };
};

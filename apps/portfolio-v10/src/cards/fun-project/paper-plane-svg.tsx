"use no memo";

import { motion } from "motion/react";

import { SPRING_PRESETS } from "@/lib/animation/animation";
import {
  type PaperPlaneVariant,
  PLANE_HEIGHT,
  PLANE_WIDTH,
} from "@/lib/origami/origami-plane";
import { tw } from "@/lib/utils";

import { PaperPlaneArtworkContents } from "./paper-plane-artwork";
import {
  DOM_REST_SHADOW_BLUR,
  type getDomBodyAnimate,
  type getDomShadowAnimate,
} from "./paper-plane-dom-pose";
import { getPlaneSilhouette } from "./paper-plane-outline";

export const PaperPlaneShadowContents = ({
  blur,
  id,
  variant,
}: {
  blur: number;
  id: string;
  variant: PaperPlaneVariant;
}) => (
  <>
    <defs>
      <filter height="190%" id={id} width="190%" x="-45%" y="-45%">
        <feGaussianBlur stdDeviation={blur} />
      </filter>
    </defs>
    <polygon
      fill="#1b2236"
      filter={`url(#${id})`}
      points={getPlaneSilhouette(variant)}
    />
  </>
);

export const PaperPlaneShadow = ({
  animate,
  elevated,
  hidden,
  shadowBlurId,
  variant,
}: {
  animate: ReturnType<typeof getDomShadowAnimate>;
  elevated: boolean;
  hidden: boolean;
  shadowBlurId: string;
  variant: PaperPlaneVariant;
}) => (
  <motion.svg
    animate={animate}
    aria-hidden="true"
    className="pointer-events-none absolute inset-0 overflow-visible"
    data-paper-plane-shadow=""
    height={PLANE_HEIGHT}
    initial={false}
    style={{ visibility: hidden ? "hidden" : undefined }}
    transition={SPRING_PRESETS.quick}
    viewBox={`0 0 ${PLANE_WIDTH} ${PLANE_HEIGHT}`}
    width={PLANE_WIDTH}
  >
    <PaperPlaneShadowContents
      blur={elevated ? 7.5 : DOM_REST_SHADOW_BLUR}
      id={shadowBlurId}
      variant={variant}
    />
  </motion.svg>
);

export const PaperPlaneBody = ({
  animate,
  hidden,
  idPrefix,
  isLit,
  variant,
}: {
  animate: ReturnType<typeof getDomBodyAnimate>;
  hidden: boolean;
  idPrefix: string;
  /** The desk's GPU draws the plane: this stays only as its pose. */
  isLit: boolean;
  variant: PaperPlaneVariant;
}) => (
  <motion.svg
    animate={animate}
    aria-hidden="true"
    className={tw(
      "relative block overflow-visible",
      hidden && "pointer-events-none"
    )}
    data-paper-plane-body=""
    height={PLANE_HEIGHT}
    initial={false}
    style={{ visibility: hidden ? "hidden" : undefined }}
    transition={SPRING_PRESETS.quick}
    viewBox={`0 0 ${PLANE_WIDTH} ${PLANE_HEIGHT}`}
    width={PLANE_WIDTH}
  >
    {/* Its 600 nodes would be styled anew on every step of a day turning to
      night, a quarter of what the whole page costs, and never be seen. */}
    {isLit ? null : (
      <PaperPlaneArtworkContents idPrefix={idPrefix} variant={variant} />
    )}
  </motion.svg>
);

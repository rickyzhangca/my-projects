import {
  animate,
  cancelFrame,
  frame,
  interpolate,
  useIsPresent,
  useMotionValue,
} from "motion/react";
import { type RefObject, useLayoutEffect, useRef } from "react";

import { SPRING_PRESETS } from "@/lib/animation/animation";

/**
 * The halo's strength by how far an opening paper has grown. In the first third
 * the paper still lets its card through, a little greyer than itself, so the
 * halo thins with it: at full strength it was the lighter of the two, and drew
 * the edge the other way round.
 */
const openingStrength = interpolate([0, 0.06, 0.3], [0, 0.55, 1]);

/**
 * A closing paper keeps its halo only while the desk is still faded, and is
 * back to a plain sheet well before it lands: the spring slows down towards the
 * card, where a halo as strong as the opening one lingered as a glow.
 */
const closingStrength = interpolate([0.12, 0.7], [0, 1]);

/**
 * Light of the paper's own colour round a paper in flight: solid along its
 * edge, gone about two hundred px out. The paper's straight edge crossed
 * folders that had not faded out yet, and showed as a line; now they melt
 * into the halo before they reach it.
 *
 * It copies the paper's transform rather than ride inside the paper, which
 * turns transparent half way home as it hands over to its card. It starts a
 * little inside the edge, to cover a card that lies at a slight angle there.
 */
export function ReaderPaperHalo({
  surfaceRef,
}: {
  surfaceRef: RefObject<HTMLDivElement | null>;
}) {
  const isPresent = useIsPresent();
  const haloRef = useRef<HTMLDivElement>(null);
  const growth = useMotionValue(0);
  useLayoutEffect(() => {
    const target = isPresent ? 1 : 0;
    // From where the last flight left off, when this one cuts it short.
    const startGrowth = growth.get();
    const startStrength = Number(haloRef.current?.style.opacity ?? 0);
    // Place and strength are written together: apart, the first frame showed
    // the halo at the size of the page, before it had met the paper.
    const follow = () => {
      const surface = surfaceRef.current;
      const halo = haloRef.current;
      if (!(surface && halo)) {
        return;
      }
      const grown = growth.get();
      const strength = isPresent
        ? startStrength +
          (1 - startStrength) *
            openingStrength((grown - startGrowth) / (1 - startGrowth || 1))
        : startStrength * closingStrength(grown / (startGrowth || 1));
      halo.style.transform = surface.style.transform;
      halo.style.transformOrigin = surface.style.transformOrigin;
      halo.style.opacity = String(strength);
      // The desk is covered by then, in the same colour.
      halo.style.visibility = grown === 1 ? "hidden" : "visible";
      if (grown === target) {
        cancelFrame(follow);
      }
    };
    const controls = animate(growth, target, SPRING_PRESETS.smooth);
    frame.postRender(follow, true);
    return () => {
      controls.stop();
      cancelFrame(follow);
    };
  }, [growth, isPresent, surfaceRef]);
  return (
    <div
      aria-hidden
      className="pointer-events-none absolute inset-0 opacity-0 will-change-transform"
      data-paper-halo
      ref={haloRef}
    >
      <div className="absolute inset-4 shadow-[0_0_110px_116px_#fff] dark:shadow-[0_0_110px_116px_#161616]" />
    </div>
  );
}

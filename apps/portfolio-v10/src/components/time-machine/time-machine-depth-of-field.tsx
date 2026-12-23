import type { RefObject } from "react";

import type { TimelineGeometry } from "@/lib/time-machine/time-machine";

import { DEPTH_LAYERS } from "./time-machine-constants";

interface DepthOfFieldProps {
  geometry: TimelineGeometry;
  leftRef: RefObject<HTMLDivElement | null>;
  rightRef: RefObject<HTMLDivElement | null>;
}

/** Zoomed out, the sides are this much wider than at rest, by their width. */
const SPARE = 0.6;

/**
 * The timeline's soft sides, from the edges of the window in focus out past
 * the screen's; the stage moves them and opens their blur
 * (time-machine-frame-depth.ts).
 */
export const DepthOfField = ({
  geometry,
  leftRef,
  rightRef,
}: DepthOfFieldProps) => {
  const { timelineScale, viewport } = geometry;
  const width = (viewport.width - geometry.window.width * timelineScale) / 2;
  const spare = Math.round(width * SPARE);
  return (
    <>
      {(["left", "right"] as const).map((side) => (
        <div
          aria-hidden
          className="pointer-events-none fixed z-[6]"
          data-time-machine-depth={side}
          key={side}
          ref={side === "left" ? leftRef : rightRef}
          style={{
            [side]: -spare,
            visibility: "hidden",
            width: width + spare,
          }}
        >
          {DEPTH_LAYERS.map(({ blur, fade, reach }) => {
            // Clear at the window in focus, easing in towards the edge.
            const from = (1 - reach) * width;
            const mask = `linear-gradient(to ${side}, transparent ${from}px, rgb(0 0 0 / 0.16) ${from + 0.25 * fade * width}px, rgb(0 0 0 / 0.84) ${from + 0.75 * fade * width}px, black ${from + fade * width}px)`;
            // Each layer composites on its own: Chrome squashed the
            // overlapping masked backdrops into one layer and drew none.
            return (
              <div
                className="absolute inset-0 will-change-transform"
                key={blur}
                style={{ maskImage: mask, WebkitMaskImage: mask }}
              />
            );
          })}
        </div>
      ))}
    </>
  );
};

import { tw } from "@/lib/utils";

import {
  LABEL_FADE_IN,
  type PaperCardProjectionProps,
} from "./paper-card-projection-config";

interface PaperNightEdgeProps {
  /** Hidden while the paper flies to or from the reader. */
  hidden: boolean;
  /** Hides or shows at once rather than fading back in. */
  instant: boolean;
  shadow: NonNullable<PaperCardProjectionProps["shadow"]>;
}

/**
 * Night-only paper edges: the wrapper follows the day/night blend frame by
 * frame, the inner fade belongs to the opening motion.
 */
export const PaperNightEdge = ({
  hidden,
  instant,
  shadow,
}: PaperNightEdgeProps) => (
  <div
    aria-hidden="true"
    className="pointer-events-none absolute inset-0 opacity-(--night)"
  >
    <div
      className={tw(
        "absolute inset-0 rounded-[3px]",
        shadow === "soft"
          ? "shadow-[0_4px_12px_rgba(0,0,0,0.4)]"
          : "shadow-[0_6px_16px_rgba(0,0,0,0.32)]"
      )}
      style={{
        opacity: hidden ? 0 : 1,
        transition: instant ? "none" : LABEL_FADE_IN,
      }}
    />
  </div>
);

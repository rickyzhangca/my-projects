import type { Ref } from "react";

import { tw } from "@/lib/utils";

import { POINTER_HEIGHT, useLabelClip } from "./moss-dock-label-shape";

interface MossDockLabelProps {
  labelRef: Ref<HTMLDivElement>;
  shown: boolean;
  title: string | undefined;
}

/**
 * macOS's dock label: the hovered or focused icon's name in a glass bubble
 * with a pointer at the icon. `useDockMagnify` places it each frame. Nothing
 * above it may carry a filter or opacity below 1 at rest: either would cut
 * its backdrop blur off from the scene.
 *
 * The bubble and pointer are one glass layer clipped to one outline. Two
 * layers would each blur only the backdrop inside their own box, so they came
 * out different shades with a seam between them.
 */
export const MossDockLabel = ({
  labelRef,
  shown,
  title,
}: MossDockLabelProps) => {
  const glassRef = useLabelClip();
  return (
    <div
      aria-hidden="true"
      className={tw(
        "pointer-events-none absolute top-0 left-0 z-10 transition-opacity duration-100",
        !shown && "opacity-0"
      )}
      data-moss-dock-label=""
      ref={labelRef}
      style={{ paddingBottom: POINTER_HEIGHT }}
    >
      <div
        className="absolute inset-0 bg-white/35 backdrop-blur-[14px] backdrop-saturate-[1.8] dark:bg-neutral-900/40"
        ref={glassRef}
      />
      <div className="relative rounded-[10px] px-3 py-1 text-[13px] font-medium whitespace-nowrap text-neutral-900 shadow-[inset_0_0.5px_0_rgba(255,255,255,0.7)] dark:text-white dark:shadow-[inset_0_0.5px_0_rgba(255,255,255,0.22)]">
        {title}
      </div>
    </div>
  );
};

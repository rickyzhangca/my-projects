import type { Ref } from "react";

import { tw } from "@/lib/utils";

import { POINTER_HEIGHT, useLabelClip } from "./moss-dock-label-shape";

interface MossDockLabelProps {
  /** Without WebGPU the glass is CSS rather than the renderer's. */
  isFallback: boolean;
  labelRef: Ref<HTMLDivElement>;
  title: string | undefined;
}

/**
 * macOS's dock label: the hovered or focused icon's name in a glass bubble
 * with a pointer at the icon. `createDockLoop` places and fades it. The veil
 * and the name are here; the sky behind them is softened by the renderer
 * (`applyLabel` in `composite.wgsl`). A CSS backdrop blur over the sky made
 * the browser wait for the whole canvas on every frame the label was up; only
 * over the page's own text, which the renderer cannot soften, is it still CSS
 * (`data-over-text`, set by `measureLabel`).
 *
 * The bubble and pointer are one layer clipped to one outline, or the CSS
 * glass of each would come out a different shade with a seam between them.
 */
export const MossDockLabel = ({
  isFallback,
  labelRef,
  title,
}: MossDockLabelProps) => {
  const glassRef = useLabelClip();
  return (
    <div
      aria-hidden="true"
      className="group/label pointer-events-none absolute top-0 left-0 z-10 opacity-0"
      data-moss-dock-label=""
      ref={labelRef}
      style={{ paddingBottom: POINTER_HEIGHT }}
    >
      <div
        className={tw(
          "absolute inset-0 bg-white/35 group-data-over-text/label:backdrop-blur-[14px] group-data-over-text/label:backdrop-saturate-[1.8] dark:bg-neutral-900/40",
          isFallback && "backdrop-blur-[14px] backdrop-saturate-[1.8]"
        )}
        ref={glassRef}
      />
      <div className="relative rounded-[10px] px-3 py-1 text-[13px] font-medium whitespace-nowrap text-neutral-900 shadow-[inset_0_0.5px_0_rgba(255,255,255,0.7)] dark:text-white dark:shadow-[inset_0_0.5px_0_rgba(255,255,255,0.22)]">
        {title}
      </div>
    </div>
  );
};

import type { ButtonHTMLAttributes, CSSProperties } from "react";

import { tw } from "@/lib/utils";
import type { SwagItem } from "@/types/canvas";

export const SWAG_TRIGGER_CLASS =
  "relative cursor-default border-0 bg-transparent p-0";

export const SwagImage = ({ swag }: { swag: SwagItem }) => (
  <img
    alt={swag.label}
    className="aspect-3/2 w-full object-contain brightness-[calc(1_-_0.16*var(--night))] contrast-[calc(1_+_0.02*var(--night))]"
    decoding="async"
    height={120}
    loading="lazy"
    src={swag.src}
    width={180}
  />
);

/** The night tube's light on a sticker, cut to its shape: styles/swag-night.css. */
const SwagNightLight = ({ far, src }: { far: number; src: string }) => (
  <span
    aria-hidden="true"
    className="swag-night"
    style={
      { "--swag-art": `url("${src}")`, "--swag-far": far } as CSSProperties
    }
  />
);

export interface SwagImageButtonProps extends Omit<
  ButtonHTMLAttributes<HTMLButtonElement>,
  "children" | "type"
> {
  /** How far from the night tube it lies, 0 to 1. */
  far?: number;
  labelReady?: boolean;
  swag: SwagItem;
}

/**
 * Lightweight sticker trigger button that drives a single shared tooltip
 * instead of mounting a Base UI Tooltip instance per sticker.
 */
export const SwagImageButton = ({
  className,
  far = 0.5,
  labelReady = false,
  swag,
  ...props
}: SwagImageButtonProps) => (
  <button
    className={
      className ? tw(SWAG_TRIGGER_CLASS, className) : SWAG_TRIGGER_CLASS
    }
    data-slot={labelReady ? "tooltip-trigger" : undefined}
    type="button"
    {...props}
  >
    <SwagImage swag={swag} />
    <SwagNightLight far={far} src={swag.src} />
  </button>
);

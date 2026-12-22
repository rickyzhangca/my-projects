import { roundness } from "@my-projects/liquid-glass/glass-corner";
import type { CSSProperties } from "react";

import { group } from "@/lab/controls";
import type { Field } from "@/lab/controls";

export interface Corner {
  radius: number;
  curve: number;
}

/** The curve of the icons site's `rounded-smooth-*`. */
export const SMOOTH = 1.72;

export const cornerFields = (
  radius: number,
  curve = 1
): Record<keyof Corner, Field> => ({
  radius: { kind: "number", min: 0, max: 120, step: 1, usual: radius },
  curve: {
    kind: "number",
    min: 1,
    max: 3,
    step: 0.01,
    usual: curve,
    hint: "The k of corner-shape: superellipse(k). 1 is a circle, 1.72 the icons site's.",
  },
});

export const cornerGroup = (radius: number, curve = 1) =>
  group<Corner>("Corners", "corner", cornerFields(radius, curve));

/** The style of a `rounded-lab` element. */
export const cornerStyle = ({ radius, curve }: Corner) => {
  const style: CSSProperties & Record<`--${string}`, string> = {
    "--corner": `${radius}px`,
    "--corner-drawn": `${(radius / roundness(1, curve)).toFixed(3)}px`,
    "--corner-curve": curve.toString(),
  };
  return style;
};

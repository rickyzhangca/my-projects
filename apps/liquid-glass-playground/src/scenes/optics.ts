import { BEZEL } from "@my-projects/liquid-glass/glass-bezel";
import type { GlassOptics } from "@my-projects/liquid-glass/glass-layer";

import { group } from "@/lab/controls";
import type { Field } from "@/lab/controls";

const times = (max = 3, usual = 1): Field => ({
  kind: "number",
  min: 0,
  max,
  step: 0.05,
  usual,
});

/** Every number of GlassOptics, by what it does to the glass. */
export const opticsGroups = (
  own: { shadow?: number; tint?: string; bezel?: typeof BEZEL } = {}
) => [
  group<GlassOptics>("Bend", "optics", {
    bendMode: {
      kind: "select",
      options: ["bezel", "edge", "radial"],
      usual: "bezel",
    },
    refraction: {
      kind: "number",
      min: -4,
      max: 6,
      step: 0.1,
      usual: own.bezel?.refraction ?? BEZEL.refraction,
      hint: "1 with the other bends.",
    },
    bendDepth: { ...times(2, 0.6), hint: "1 with the edge bend." },
    bendCurve: {
      kind: "number",
      min: 0.5,
      max: 16,
      step: 0.1,
      usual: 1.6,
      hint: "Not with the bezel bend.",
    },
    dispersion: times(1.5, own.bezel?.dispersion ?? BEZEL.dispersion),
    magnify: { ...times(1, 0), hint: "Not with the bezel bend." },
    zoom: {
      kind: "number",
      min: 0.5,
      max: 3,
      step: 0.05,
      usual: 1,
      hint: "With the bezel bend.",
    },
    rimShine: {
      ...times(1, own.bezel?.rimShine ?? BEZEL.rimShine),
      hint: "With the bezel bend.",
    },
  }),
  group<GlassOptics>("Colour and frost", "optics", {
    tintColor: { kind: "color", usual: own.tint ?? "#ffffff" },
    saturation: times(3),
    frostMix: times(1),
    frostEdge: times(3),
    clearBlur: { ...times(4, 0.35), hint: "Without frost." },
    clearBlurEdge: { ...times(4, 2.2), hint: "Without frost." },
  }),
  group<GlassOptics>("Light", "optics", {
    light: times(2),
    rim: times(3),
    rimWidth: times(3),
    bevel: times(3),
    fresnel: times(3),
    inner: times(3),
    reflection: times(3),
    caustic: times(3),
    mirror: times(3),
    cursorLight: { kind: "switch", usual: true },
  }),
  group<GlassOptics>("Edge lines", "optics", {
    borderColor: { kind: "color", usual: "#ffffff" },
    borderAlpha: times(1, 0),
    borderWidth: times(4),
    outlineColor: { kind: "color", usual: "#000000" },
    outlineAlpha: times(1, 0),
    outlineWidth: times(4),
  }),
  group<GlassOptics>("Shadow", "optics", {
    shadowAdapt: {
      ...times(1, 0),
      hint: "Follows what is under the glass.",
    },
    shadow: times(4, own.shadow ?? 1),
    shadowSoftness: times(6),
    shadowOffset: times(4),
    shadowFlush: { kind: "switch", usual: false },
  }),
];

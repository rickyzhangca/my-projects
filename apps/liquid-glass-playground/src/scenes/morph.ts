import { BEZEL, SURFACE_BEZEL } from "@my-projects/liquid-glass/glass-bezel";
import type {
  GlassMorphTune,
  GlassPopupFrom,
  GlassPopupOpening,
} from "@my-projects/liquid-glass/glass-popup";
import type { GlassSurface } from "@my-projects/liquid-glass/glass-surface";

import { group, pick } from "@/lab/controls";
import type { Field, Values } from "@/lab/controls";

export interface Popup {
  opening: GlassPopupOpening;
  from: GlassPopupFrom;
  tempo: "default" | "quick";
  surface: GlassSurface;
}

type Pace = NonNullable<GlassMorphTune["pace"]>;
type Card = NonNullable<GlassMorphTune["card"]>;
/** `on`: false is `bezel: false`, upstream's bend. */
type Bezel = Partial<typeof BEZEL> & { on?: boolean };
type Rim = Bezel & { depth?: number };

const number = (
  min: number,
  max: number,
  usual: number,
  step = 0.05
): Field => ({ kind: "number", min, max, step, usual });

/** The numbers of a popup's own motion and glass (GlassMorphTune). */
export const morphGroups = [
  group<GlassMorphTune>("Surface", "morph", {
    shadowAdapt: number(0, 1, 0),
    frost: { kind: "switch", usual: false },
    contentLight: number(0, 2, 1),
    controlShadow: number(0, 2, 1),
    controlTint: number(0, 1, 0.6),
    fillSurface: { kind: "switch", usual: true },
    keyMotion: { kind: "switch", usual: false },
  }),
  group<Card>("Surface glass", "morph.card", {
    tint: number(0, 1, 0.6),
    blur: number(0, 30, 10.25),
    frostMix: number(0, 1, 0.89),
    frame: {
      kind: "switch",
      usual: false,
      hint: "The rim and line of a frosted card. On by itself with a surface other than liquid.",
    },
  }),
  group<Bezel>("Surface bezel", "morph.card.bezel", {
    on: { kind: "switch", usual: true },
    refraction: number(-4, 6, SURFACE_BEZEL.refraction),
    dispersion: number(0, 1.5, SURFACE_BEZEL.dispersion),
    rimShine: number(0, 1, SURFACE_BEZEL.rimShine),
  }),
  group<Rim>("Control bezel", "morph.controlOptics.bezel", {
    on: { kind: "switch", usual: true },
    depth: number(0, 1, 0.6),
    refraction: number(-4, 6, BEZEL.refraction),
    dispersion: number(0, 1.5, BEZEL.dispersion),
    rimShine: number(0, 1, BEZEL.rimShine),
  }),
  group<Pace>("Pace (quick tempo)", "morph.pace", {
    open: number(0.2, 5, 2.12),
    close: number(0.2, 5, 1.12),
  }),
];

export const openingGroup = group<GlassMorphTune>(
  "Morph motion (opening: morph)",
  "morph",
  {
    openSpeed: number(4, 60, 30, 0.5),
    openDamping: number(0.2, 1.5, 1),
    crossSpeed: number(4, 60, 16, 0.5),
    crossDamping: number(0.2, 1.5, 0.58),
    openDelay: number(0, 0.5, 0.1, 0.01),
    kick: number(0, 20, 8, 0.5),
    drop: number(-100, 100, 60, 1),
    dropDelay: number(0, 0.5, 0.2, 0.01),
    contentBlur: number(0, 20, 5.5, 0.5),
    contentFade: number(0, 1, 0.75),
    zoom: number(0, 1, 1),
    closeSpeed: number(4, 40, 14, 0.5),
    closeFade: number(0, 0.5, 0.12, 0.01),
    cornerStart: number(0, 48, 22, 1),
    edgeFade: number(0, 1, 0, 0.01),
    landAt: number(0.001, 0.05, 0.004, 0.001),
  }
);

const isSet = (some: object) => Object.keys(some).length > 0;

const bezelOf = <T extends Bezel>({ on, ...numbers }: T) =>
  on === false ? false : numbers;

/** The tune as the popup takes it, or none where nothing of it is set. */
export const tuneOf = (values: Values): GlassMorphTune | undefined => {
  const pace = pick<Pace>(values, "morph.pace");
  const card = pick<Card>(values, "morph.card");
  const bezel = pick<Bezel>(values, "morph.card.bezel");
  const rim = pick<Rim>(values, "morph.controlOptics.bezel");
  const tune: GlassMorphTune = {
    ...pick<GlassMorphTune>(values, "morph"),
    ...(isSet(pace) && { pace: { open: 2.12, close: 1.12, ...pace } }),
    ...(isSet(rim) && { controlOptics: { bezel: bezelOf(rim) } }),
    ...((isSet(card) || isSet(bezel)) && {
      card: { ...card, bezel: bezelOf(bezel) },
    }),
  };
  return isSet(tune) ? tune : undefined;
};

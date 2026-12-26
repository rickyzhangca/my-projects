import { SURFACE_BEZEL } from "@my-projects/liquid-glass/glass-bezel";
import { GlassCard } from "@my-projects/liquid-glass/glass-card";
import type { GlassCardProps } from "@my-projects/liquid-glass/glass-card";
import type { GlassOptics } from "@my-projects/liquid-glass/glass-layer";

import { group, pick } from "@/lab/controls";
import type { Values } from "@/lab/controls";
import { cornerGroup, cornerStyle, SMOOTH } from "@/scenes/corner";
import type { Corner } from "@/scenes/corner";
import { opticsGroups } from "@/scenes/optics";
import { surfaceField } from "@/scenes/surface";
import type { Scene } from "@/scenes/types";

interface Box {
  width: number;
  height: number;
}

const CardScene = ({ values }: { values: Values }) => {
  const box = { width: 300, height: 180, ...pick<Box>(values, "box") };
  const corner = { radius: 28, curve: 1, ...pick<Corner>(values, "corner") };
  return (
    <GlassCard
      {...pick<GlassCardProps>(values, "")}
      optics={pick<GlassOptics>(values, "optics")}
      className="rounded-lab relative p-5"
      style={{ ...box, ...cornerStyle(corner) }}
    >
      <h2 className="text-base font-semibold">Glass card</h2>
      <p className="mt-1 text-[13px]/[18px] opacity-70">
        Scroll the page to pass other things under it.
      </p>
    </GlassCard>
  );
};

export const card: Scene = {
  id: "card",
  title: "Card",
  about:
    "GlassCard: a frosted surface whose shadow is CSS. With shadowAdapt it follows what lies under the card.",
  backdrop: "halves",
  groups: [
    group<GlassCardProps>("Surface", "", {
      surface: surfaceField("clear"),
      tintAmount: {
        kind: "number",
        min: 0,
        max: 1,
        step: 0.05,
        usual: 0.5,
        hint: "Frosted: from clear to tinted.",
      },
      tintColor: {
        kind: "color",
        usual: "#ffffff",
        hint: "Frosted and clear: coloured glass.",
      },
      adaptive: {
        kind: "switch",
        usual: true,
        hint: "Frosted and clear: answers what is behind it.",
      },
    }),
    group<GlassCardProps>("Glass", "", {
      tint: { kind: "number", min: 0, max: 1, step: 0.01, usual: 0.85 },
      blur: { kind: "number", min: 0, max: 30, step: 0.5, usual: 3 },
      live: { kind: "switch", usual: false },
    }),
    group<Box>("Box", "box", {
      width: { kind: "number", min: 80, max: 600, step: 1, usual: 300 },
      height: { kind: "number", min: 60, max: 500, step: 1, usual: 180 },
    }),
    cornerGroup(28),
    ...opticsGroups({ shadow: 0, bezel: SURFACE_BEZEL }),
  ],
  presets: [
    {
      name: "Icons site, submenu",
      values: {
        tint: 0.7,
        blur: 10,
        "corner.radius": 16,
        "corner.curve": SMOOTH,
        "optics.shadowAdapt": 1,
      },
    },
    { name: "Shadow follows", values: { "optics.shadowAdapt": 1 } },
  ],
  Component: CardScene,
};

import { LENS_BEZEL } from "@my-projects/liquid-glass/glass-bezel";
import type {
  GlassLensBezel,
  GlassLensProps,
} from "@my-projects/liquid-glass/glass-lens";
import { GlassTabs } from "@my-projects/liquid-glass/glass-tabs";
import type { GlassTabsProps } from "@my-projects/liquid-glass/glass-tabs";
import { useState } from "react";

import { pictureAt } from "@/backdrops/pictures";
import { group, pick } from "@/lab/controls";
import type { Values } from "@/lab/controls";
import { surfaceField } from "@/scenes/surface";
import type { Scene } from "@/scenes/types";

interface Options {
  count: number;
  pictures: boolean;
  dark: boolean;
}

const NAMES = ["Clear", "Tinted", "Frosted", "Smoked", "Mirror"];
const PICTURED =
  "rounded-smooth-14 [&_[data-glass-highlight]]:!rounded-smooth-12 [&_[role=radio]]:!rounded-smooth-12 !gap-0 !p-0.5 [&_[role=radio]]:!h-10 [&_[role=radio]]:!px-1";

const TabsScene = ({ values }: { values: Values }) => {
  const [chosen, setChosen] = useState<string | null>("0");
  const { count, pictures, dark } = {
    count: 4,
    pictures: false,
    dark: false,
    ...pick<Options>(values, "options"),
  };
  const bezel = pick<GlassLensBezel & { on: boolean }>(values, "lens.bezel");
  return (
    <GlassTabs
      size="lg"
      {...pick<Omit<GlassTabsProps<string>, "options">>(values, "")}
      aria-label="Glass"
      value={chosen}
      onValueChange={setChosen}
      lens={{
        ...pick<GlassLensProps>(values, "lens"),
        bezel: bezel.on !== false && { ...LENS_BEZEL, ...bezel },
      }}
      options={NAMES.slice(0, count).map((name, i) => ({
        value: `${i}`,
        label: pictures ? null : name,
        "aria-label": name,
        icon: pictures ? (
          <img src={pictureAt(i * 3)} alt="" className="size-8" />
        ) : undefined,
      }))}
      highlightClassName={dark ? "bg-neutral-600" : undefined}
      className={`${pictures ? PICTURED : ""} ${dark ? "!bg-neutral-800" : ""}`}
    />
  );
};

export const tabs: Scene = {
  id: "tabs",
  title: "Tabs and lens",
  about:
    "GlassTabs with its GlassLens. Drag the chosen one along, hold it, click another, or use the arrow keys.",
  backdrop: "blank",
  groups: [
    group<GlassLensProps>("Lens", "lens", {
      even: {
        kind: "switch",
        usual: false,
        hint: "Swells as much across as up and down.",
      },
      light: { kind: "switch", usual: true },
      stretch: { kind: "number", min: 0, max: 2, step: 0.05, usual: 0 },
    }),
    group<GlassLensBezel & { on: boolean }>("Lens bezel", "lens.bezel", {
      on: { kind: "switch", usual: true },
      depth: {
        kind: "number",
        min: 0,
        max: 1,
        step: 0.05,
        usual: LENS_BEZEL.depth,
      },
      most: {
        kind: "number",
        min: 0,
        max: 40,
        step: 1,
        usual: LENS_BEZEL.most,
      },
      pull: {
        kind: "number",
        min: -2,
        max: 2,
        step: 0.05,
        usual: LENS_BEZEL.pull,
      },
      split: {
        kind: "number",
        min: 0,
        max: 1,
        step: 0.05,
        usual: LENS_BEZEL.split,
      },
      shine: {
        kind: "number",
        min: 0,
        max: 1,
        step: 0.05,
        usual: LENS_BEZEL.shine,
      },
    }),
    group<GlassTabsProps<string>>("Tabs", "", {
      surface: surfaceField(),
      coverText: {
        kind: "switch",
        usual: false,
        hint: "Liquid: covers more over text of the page.",
      },
      size: { kind: "select", options: ["sm", "md", "lg"], usual: "lg" },
      orientation: {
        kind: "select",
        options: ["horizontal", "vertical"],
        usual: "horizontal",
      },
    }),
    group<Options>("Options", "options", {
      count: { kind: "number", min: 2, max: 5, step: 1, usual: 4 },
      pictures: { kind: "switch", usual: false },
      dark: { kind: "switch", usual: false },
    }),
  ],
  presets: [
    {
      name: "Icons site, style tabs",
      values: {
        "options.pictures": true,
        "lens.even": true,
        "lens.light": false,
        "lens.stretch": 1,
      },
    },
    {
      name: "Icons site, dark row",
      values: {
        "options.pictures": true,
        "options.dark": true,
        "lens.even": true,
        "lens.light": false,
        "lens.stretch": 1,
      },
    },
  ],
  Component: TabsScene,
};

import { GlassLayer } from "@my-projects/liquid-glass/glass-layer";
import type {
  GlassLayerProps,
  GlassOptics,
} from "@my-projects/liquid-glass/glass-layer";

import { group, pick } from "@/lab/controls";
import type { Values } from "@/lab/controls";
import { cornerGroup, cornerStyle } from "@/scenes/corner";
import type { Corner } from "@/scenes/corner";
import { opticsGroups } from "@/scenes/optics";
import { surfaceField } from "@/scenes/surface";
import type { Scene } from "@/scenes/types";

interface Box {
  width: number;
  height: number;
  count: number;
  gap: number;
}

const BOX: Box = { width: 160, height: 64, count: 1, gap: 12 };

const LayerScene = ({ values }: { values: Values }) => {
  const box = { ...BOX, ...pick<Box>(values, "box") };
  const corner = { radius: 32, curve: 1, ...pick<Corner>(values, "corner") };
  const props = pick<GlassLayerProps>(values, "");
  return (
    <div className="flex" style={{ gap: box.gap }}>
      {["One", "Two", "Three"].slice(0, box.count).map((label) => (
        <button
          key={label}
          type="button"
          data-glass-host=""
          className={`rounded-lab relative shrink-0 cursor-pointer text-[15px] font-semibold text-neutral-900 outline-none focus-visible:ring-2 focus-visible:ring-blue-500 dark:text-white ${props.material === "tinted" ? "bg-blue-500 text-white" : "border border-black/10 bg-white/60 dark:bg-black/40"}`}
          style={{
            width: box.width,
            height: box.height,
            ...cornerStyle(corner),
          }}
        >
          <GlassLayer {...props} optics={pick<GlassOptics>(values, "optics")} />
          <span className="relative">{label}</span>
        </button>
      ))}
    </div>
  );
};

export const layer: Scene = {
  id: "layer",
  title: "Glass layer",
  about:
    "GlassLayer in a button. Press, hold and pull it; more than one, close together, melt into each other.",
  backdrop: "pictures",
  groups: [
    group<GlassLayerProps>("Glass", "", {
      material: {
        kind: "select",
        options: ["clear", "tinted"],
        usual: "clear",
      },
      surface: surfaceField("clear"),
      tint: { kind: "number", min: 0, max: 1, step: 0.01, usual: 0.6 },
      blur: { kind: "number", min: 0, max: 30, step: 0.5, usual: 0 },
      live: {
        kind: "switch",
        usual: false,
        hint: "Draws every frame: for the moving backdrop.",
      },
      coverText: {
        kind: "switch",
        usual: false,
        hint: "Covers more over text, while tint and blur are not set.",
      },
      swell: { kind: "switch", usual: true },
      pull: { kind: "switch", usual: true },
      disabled: { kind: "switch", usual: false },
    }),
    group<Box>("Box", "box", {
      width: { kind: "number", min: 24, max: 400, step: 1, usual: BOX.width },
      height: { kind: "number", min: 24, max: 300, step: 1, usual: BOX.height },
      count: { kind: "number", min: 1, max: 3, step: 1, usual: BOX.count },
      gap: { kind: "number", min: -10, max: 40, step: 1, usual: BOX.gap },
    }),
    cornerGroup(32),
    ...opticsGroups(),
  ],
  presets: [
    {
      name: "Icons site, floating button",
      values: {
        tint: 0.5,
        blur: 2,
        "box.width": 40,
        "box.height": 40,
        "corner.radius": 20,
        "optics.rimShine": 0.6,
        "optics.saturation": 1.5,
        "optics.inner": 0.25,
        "optics.reflection": 0.25,
        "optics.caustic": 0.25,
        "optics.rim": 0.75,
        "optics.mirror": 0.25,
        "optics.outlineAlpha": 0.1,
        "optics.outlineWidth": 0.85,
        "optics.shadowAdapt": 1,
      },
    },
    {
      name: "Magnifier",
      values: {
        tint: 0,
        "box.width": 160,
        "box.height": 160,
        "corner.radius": 80,
        "optics.bendDepth": 1,
        "optics.refraction": 2,
        "optics.dispersion": 0.6,
        "optics.zoom": 1.6,
        "optics.clearBlur": 0,
        "optics.clearBlurEdge": 0,
      },
    },
  ],
  Component: LayerScene,
};

import {
  GlassPopupAnchor,
  GlassPopupSurface,
  useGlassPopup,
} from "@my-projects/liquid-glass/glass-popup";
import { Popover, PopoverContent, PopoverTrigger } from "@ui-sdk/react/popover";
import { useState } from "react";

import { pictureAt } from "@/backdrops/pictures";
import { group, pick } from "@/lab/controls";
import type { Values } from "@/lab/controls";
import { cornerGroup, cornerStyle, SMOOTH } from "@/scenes/corner";
import type { Corner } from "@/scenes/corner";
import { morphGroups, openingGroup, tuneOf } from "@/scenes/morph";
import type { Popup as Opening } from "@/scenes/morph";
import { place } from "@/scenes/place";
import { surfaceField } from "@/scenes/surface";
import type { Scene } from "@/scenes/types";

interface Control {
  icon: boolean;
  filled: boolean;
}

const LINES = ["Bends at the rim", "Frosted in the middle", "Follows the page"];

const PopupDemo = ({ values }: { values: Values }) => {
  // (Made once: PopupScene mounts another when a value changes.)
  // oxlint-disable-next-line react/hook-use-state -- never set
  const [morph] = useState(() => tuneOf(values));
  const { opening, from, tempo, surface } = pick<Opening>(values, "popup");
  const popup = useGlassPopup({ opening, from, tempo, morph, surface });
  const { icon = false, filled = false } = pick<Control>(values, "control");
  const corner = { radius: 26, curve: 1, ...pick<Corner>(values, "corner") };
  const height = icon ? 96 : 40;
  return (
    <Popover>
      <PopoverTrigger
        data-glass-host=""
        data-glass-fill={filled ? "" : undefined}
        aria-label="Open"
        className={`relative mb-80 cursor-pointer text-sm font-semibold outline-none select-none focus-visible:ring-2 focus-visible:ring-blue-500 ${icon ? "size-24 rounded-[22px] [&>canvas]:invisible" : "h-10 rounded-full px-5"} ${filled ? "bg-blue-500 text-white" : "border border-black/10 bg-white/70 dark:bg-black/40"} ${icon ? "!border-0 !bg-transparent" : ""}`}
      >
        <GlassPopupAnchor popup={popup} />
        {icon ? (
          <img src={pictureAt(6)} alt="" className="relative size-24" />
        ) : (
          <span className="relative">Open</span>
        )}
      </PopoverTrigger>
      <PopoverContent
        data-glass-popup=""
        data-glass-skip=""
        side="bottom"
        sideOffset={opening === "morph" ? -height : 10}
        className="rounded-lab z-30 w-72 p-4 text-sm text-neutral-900 outline-none data-[glass-tone=dark]:text-white"
        style={cornerStyle(corner)}
      >
        <GlassPopupSurface popup={popup} />
        <div data-glass-list="" className="flex flex-col gap-2">
          {icon && (
            <img
              data-glass-hero=""
              src={pictureAt(6)}
              alt=""
              className="mx-auto size-40"
            />
          )}
          {LINES.map((line, i) => (
            <p
              key={line}
              data-glass-item=""
              style={place(i)}
              className="rounded-lg px-2 py-1"
            >
              {line}
            </p>
          ))}
        </div>
      </PopoverContent>
    </Popover>
  );
};

const PopupScene = ({ values }: { values: Values }) => (
  <PopupDemo key={JSON.stringify(values)} values={values} />
);

export const popup: Scene = {
  id: "popup",
  title: "Popover",
  about:
    "useGlassPopup in its three openings: stretch, morph and grow. Close it half way, open it again, use Escape and the keyboard.",
  backdrop: "pictures",
  groups: [
    group<Opening>("Opening", "popup", {
      surface: surfaceField(),
      opening: {
        kind: "select",
        options: ["stretch", "morph", "grow"],
        usual: "stretch",
      },
      from: { kind: "select", options: ["top", "bottom"], usual: "top" },
      tempo: {
        kind: "select",
        options: ["default", "quick"],
        usual: "default",
      },
    }),
    group<Control>("Control", "control", {
      icon: {
        kind: "switch",
        usual: false,
        hint: "A picture that grows into the surface (data-glass-hero).",
      },
      filled: { kind: "switch", usual: false },
    }),
    cornerGroup(26),
    ...morphGroups,
    openingGroup,
  ],
  presets: [
    { name: "Morph", values: { "popup.opening": "morph" } },
    { name: "Grow", values: { "popup.opening": "grow" } },
    {
      name: "Icons site, release card",
      values: {
        "popup.opening": "morph",
        "popup.tempo": "quick",
        "control.icon": true,
        "corner.curve": SMOOTH,
        "morph.card.tint": 0.7,
        "morph.card.blur": 10,
        "morph.card.frostMix": 1,
        "morph.shadowAdapt": 1,
        "morph.cornerStart": 22,
        "morph.openSpeed": 20,
        "morph.crossSpeed": 17,
        "morph.crossDamping": 0.8,
        "morph.pace.open": 2.2,
        "morph.pace.close": 2.08,
        "morph.kick": 0,
        "morph.contentFade": 0.12,
        "morph.contentLight": 0.3,
        "morph.contentBlur": 0,
        "morph.drop": 10,
        "morph.openDelay": 0,
        "morph.dropDelay": 0.04,
        "morph.closeFade": 0.2,
        "morph.landAt": 0.015,
        "morph.edgeFade": 0.22,
        "morph.keyMotion": true,
      },
    },
  ],
  Component: PopupScene,
};

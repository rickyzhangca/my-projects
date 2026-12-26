import {
  GlassPopupAnchor,
  GlassPopupSurface,
  useGlassPopup,
} from "@my-projects/liquid-glass/glass-popup";
import { GlassSurfaceProvider } from "@my-projects/liquid-glass/glass-surface";
import { Menu, MenuContent, MenuTrigger } from "@ui-sdk/react/menu";
import { useState } from "react";

import { group, pick } from "@/lab/controls";
import type { Values } from "@/lab/controls";
import { cornerGroup, cornerStyle, SMOOTH } from "@/scenes/corner";
import type { Corner } from "@/scenes/corner";
import { MenuRows } from "@/scenes/menu-rows";
import { morphGroups, tuneOf } from "@/scenes/morph";
import type { Popup } from "@/scenes/morph";
import { place } from "@/scenes/place";
import { surfaceField } from "@/scenes/surface";
import type { Scene } from "@/scenes/types";

const MenuDemo = ({ values }: { values: Values }) => {
  // (Made once: MenuScene mounts another when a value changes.)
  // oxlint-disable-next-line react/hook-use-state -- never set
  const [morph] = useState(() => tuneOf(values));
  const { tempo, surface = "liquid" } = pick<Popup>(values, "popup");
  const popup = useGlassPopup({ tempo, morph, surface });
  const corner = { radius: 16, curve: 1, ...pick<Corner>(values, "corner") };
  return (
    <Menu>
      <MenuTrigger
        data-glass-host=""
        aria-label="Menu"
        className="relative mb-80 grid size-10 cursor-pointer place-items-center rounded-full border border-black/10 bg-white/70 outline-none select-none focus-visible:ring-2 focus-visible:ring-blue-500 dark:bg-black/40"
      >
        <GlassPopupAnchor popup={popup} />
        <svg
          viewBox="0 0 20 20"
          className="relative size-5"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinecap="round"
        >
          <path d="M4 6h12M6 10h8M8 14h4" />
        </svg>
      </MenuTrigger>
      <MenuContent
        data-glass-popup=""
        data-glass-skip=""
        side="bottom"
        align="center"
        sideOffset={10}
        className="rounded-lab z-30 w-56 p-1.5 text-[13px] text-neutral-900 outline-none data-[glass-tone=dark]:text-white"
        style={cornerStyle(corner)}
      >
        <GlassPopupSurface popup={popup} />
        <div data-glass-list="">
          <GlassSurfaceProvider surface={surface}>
            <MenuRows
              place={place}
              corner={corner}
              frame={morph?.card?.frame}
            />
          </GlassSurfaceProvider>
        </div>
      </MenuContent>
    </Menu>
  );
};

const MenuScene = ({ values }: { values: Values }) => (
  <MenuDemo key={JSON.stringify(values)} values={values} />
);

export const menu: Scene = {
  id: "menu",
  title: "Menu and submenu",
  about:
    "A menu that swells out of its button on a neck, with a submenu beside it on a GlassCard of the same glass.",
  backdrop: "pictures",
  groups: [
    group<Popup>("Opening", "popup", {
      surface: surfaceField(),
      tempo: {
        kind: "select",
        options: ["default", "quick"],
        usual: "default",
      },
    }),
    cornerGroup(16),
    ...morphGroups,
  ],
  presets: [
    {
      name: "Icons site, release filter",
      values: {
        "popup.tempo": "quick",
        "corner.curve": SMOOTH,
        "morph.controlShadow": 0,
        "morph.controlTint": 0.74,
        "morph.fillSurface": false,
        "morph.shadowAdapt": 1,
        "morph.card.tint": 0.7,
        "morph.card.blur": 10,
        "morph.card.frostMix": 1,
        "morph.pace.open": 2.8,
        "morph.pace.close": 1.5,
      },
    },
  ],
  Component: MenuScene,
};

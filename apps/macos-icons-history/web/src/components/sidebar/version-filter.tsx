import {
  type GlassMorphTune,
  GlassPopupAnchor,
  GlassPopupSurface,
  useGlassPopup,
} from "@my-projects/liquid-glass/glass-popup";
import { IconFilter2 } from "@tabler/icons-react";
import { Menu, MenuContent, MenuTrigger } from "@ui-sdk/react/menu";
import { useRef } from "react";

import {
  ALL,
  versionLabel,
  VersionOptions,
} from "@/components/sidebar/version-options";
import { ScrollArea } from "@/components/ui/scroll-area";
import type { Version } from "@/lib/catalog";
import { GLASS } from "@/lib/glass";
import { BETA_ONLY } from "@/lib/releases";

// The sidebar's release filter: GlassSelect's list, swelling out of a round filter button beside
// the search field on a neck that thins and snaps (GlassSelect itself only comes with a labelled,
// full-width button). Tuned (GlassMorphTune) so the button is the search field's material (its
// tint, no drop shadow of its own), filled with blue while a release is chosen, and the list keeps
// the page's frosted glass whatever the button's colour. "all" lists every app; a release lists the
// apps that shipped in it. A menu and not a select, for the submenus the betas are in.

const TUNE: GlassMorphTune = {
  controlShadow: 0,
  controlTint: 0.74, // GlassInput's
  // GlassInput's OPTICS, frost and edge line, so the button is the search field's material (the
  // line is what shows its edge on the white sidebar).
  controlOptics: {
    inner: 0.25,
    reflection: 0.25,
    caustic: 0.25,
    rim: 0.75,
    mirror: 0.25,
    saturation: 2,
    blur: 3.5,
    outline: { alpha: 0.13, width: 0.85 },
  },
  fillSurface: false,
  // Frosted as the page's popovers are, as glass: `frost` would paint a CSS card in its place,
  // which follows the surface but not the neck it swells out on.
  card: GLASS,
  shadowAdapt: 1,
  pace: { open: 2.8, close: 1.5 }, // quick's stretch is 2.12 and 1.12
};

// The list scrolls inside the glass's list (`data-glass-list`), which the popup zooms and clips as
// one; the rows' box inside is left as it is, or it would be zoomed and clipped twice.
const UNMOVED =
  "![clip-path:none] ![filter:none] ![scale:none] ![translate:none] !opacity-100";

/** The list opens on the chosen release: in its middle, and with the focus on it. */
const showChosen = (box: HTMLDivElement | null) => {
  const row = box?.querySelector<HTMLElement>("[data-checked],[data-chosen]");
  if (!box || !row) return;
  const show = () => {
    const { top } = box.getBoundingClientRect();
    const at = row.getBoundingClientRect().top - top;
    box.scrollTop += at - (box.clientHeight - row.offsetHeight) / 2;
  };
  show();
  // Again once the menu has put the focus on its first row.
  const frame = requestAnimationFrame(() => {
    row.focus({ preventScroll: true });
    show();
  });
  return () => cancelAnimationFrame(frame);
};

export function VersionFilter({
  versions,
  value,
  narrow,
  onChange,
}: {
  versions: Version[];
  value: string;
  narrow: boolean; // the sidebar is a drawer: no room beside the list
  onChange: (value: string) => void;
}) {
  const popup = useGlassPopup({ tempo: "quick", morph: TUNE });
  const changed = useRef(false); // since the list opened
  const version = versions.find((v) => v.key === value);
  const chosen = value !== ALL;
  let label = "Filter by release";
  if (version) label = `Release: ${versionLabel(version)}, ${version.year}`;
  else if (chosen) label = `Release: ${BETA_ONLY.title}`;
  return (
    <Menu
      onOpenChange={(open, { reason }) => {
        if (open) changed.current = false;
        // The release already chosen, picked again: no change of value, but its page is asked for.
        else if (reason === "item-press" && !changed.current) onChange(value);
      }}
    >
      <MenuTrigger
        data-glass-host=""
        data-glass-fill={chosen ? "" : undefined}
        aria-label={label}
        className={`relative grid size-10 shrink-0 cursor-pointer place-items-center rounded-full outline-none select-none focus-visible:ring-2 focus-visible:ring-blue-500 ${chosen ? "bg-blue-500 text-white" : "border border-black/10 bg-white/70 text-neutral-600"}`}
      >
        <GlassPopupAnchor popup={popup} />
        <IconFilter2 className="relative size-[18px]" />
      </MenuTrigger>
      <MenuContent
        data-glass-popup=""
        data-glass-skip=""
        side="bottom"
        align="start" // out over the page, clear of the sidebar's list
        sideOffset={10}
        className="rounded-smooth-16 w-64 p-1.5 text-[13px] text-neutral-900 outline-none"
      >
        <GlassPopupSurface popup={popup} />
        <div data-glass-list="" className="rounded-[10px]">
          <ScrollArea
            viewportRef={showChosen}
            viewportClassName="max-h-80"
            scrollbarClassName="my-0.5 -me-1 data-[orientation=vertical]:h-auto"
          >
            <VersionOptions
              versions={versions}
              value={value}
              onPick={(v) => {
                changed.current = true;
                onChange(v);
              }}
              inline={narrow}
              className={`outline-none ${UNMOVED}`}
            />
          </ScrollArea>
        </div>
      </MenuContent>
    </Menu>
  );
}

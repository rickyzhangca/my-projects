import { IconFilter2 } from "@tabler/icons-react";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectList,
  SelectTrigger,
} from "@ui-sdk/react/select";
import { type CSSProperties, useRef } from "react";

import {
  type GlassMorphTune,
  GlassPopupAnchor,
  GlassPopupSurface,
  useGlassPopup,
} from "@/components/icon-popover/glass-popup";
import { ScrollArea } from "@/components/ui/scroll-area";
import type { Version } from "@/lib/catalog";
import { releaseTitle } from "@/lib/names";

// The sidebar's release filter: GlassSelect's list, swelling out of a round filter button beside
// the search field on a neck that thins and snaps (GlassSelect itself only comes with a labelled,
// full-width button). On the icon popover's fork of the popup, for its FORK options: the button is
// the search field's material (its tint, no drop shadow of its own), filled with blue while a
// release is chosen, and the list keeps the page's frosted glass whatever the button's colour.
// "all" lists every app; a release lists the apps that shipped in it, the newest first.
export const ALL = "all";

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
  card: { tint: 0.74, blur: 24, frostMix: 1 },
  pace: { open: 2.8, close: 1.5 }, // quick's stretch is 2.12 and 1.12
};

// The list scrolls inside the glass's list (`data-glass-list`), which the popup zooms and clips as
// one; the listbox inside is left as it is, or it would be zoomed and clipped twice.
const UNMOVED =
  "![clip-path:none] ![filter:none] ![scale:none] ![translate:none] !opacity-100";

export function VersionFilter({
  versions,
  value,
  onChange,
}: {
  versions: Version[];
  value: string;
  onChange: (value: string) => void;
}) {
  const popup = useGlassPopup({ tempo: "quick", morph: TUNE });
  const changed = useRef(false); // since the list opened
  const options = [
    { value: ALL, label: "All", year: undefined },
    ...[...versions].reverse().map((v) => ({
      value: v.key,
      label: v.name ? `${releaseTitle(v)}, ${v.name}` : releaseTitle(v),
      year: v.year,
    })),
  ];
  const chosen = options.find((o) => o.value === value);
  const on = value !== ALL;
  return (
    <Select
      value={value}
      onValueChange={(v: unknown) => {
        changed.current = true;
        onChange((v as string | null) ?? ALL);
      }}
      onOpenChange={(open, { reason }) => {
        if (open) changed.current = false;
        // The release already chosen, picked again: no change of value, but its page is asked for.
        else if (reason === "item-press" && !changed.current) onChange(value);
      }}
    >
      <SelectTrigger
        data-glass-host=""
        data-glass-fill={on ? "" : undefined}
        aria-label={
          on
            ? `Release: ${chosen?.label}, ${chosen?.year}`
            : "Filter by release"
        }
        className={`relative grid size-10 shrink-0 cursor-pointer place-items-center rounded-full outline-none select-none focus-visible:ring-2 focus-visible:ring-blue-500 ${on ? "bg-blue-500 text-white" : "border border-black/10 bg-white/70 text-neutral-600"}`}
      >
        <GlassPopupAnchor popup={popup} />
        <IconFilter2 className="relative size-[18px]" />
      </SelectTrigger>
      <SelectContent
        data-glass-popup=""
        data-glass-skip=""
        side="bottom"
        align="end"
        sideOffset={10}
        className="w-64 rounded-2xl p-1.5 text-[13px] text-neutral-900 outline-none"
      >
        <GlassPopupSurface popup={popup} />
        <div data-glass-list="" className="rounded-[10px]">
          <ScrollArea
            viewportClassName="max-h-80"
            scrollbarClassName="my-0.5 -me-1 data-[orientation=vertical]:h-auto"
          >
            <SelectList className={`outline-none ${UNMOVED}`}>
              {options.map((o, i) => (
                <SelectItem
                  key={o.value}
                  value={o.value}
                  style={{ "--glass-i": i } as CSSProperties}
                  className="relative flex h-8 cursor-pointer items-center justify-between gap-3 rounded-[10px] px-2.5 outline-none select-none active:bg-black/[0.1] data-[highlighted]:bg-black/[0.04] data-[selected]:bg-black/[0.08]"
                >
                  <span className="truncate">{o.label}</span>
                  {o.year && (
                    <span className="shrink-0 text-neutral-500 tabular-nums">
                      {o.year}
                    </span>
                  )}
                </SelectItem>
              ))}
            </SelectList>
          </ScrollArea>
        </div>
      </SelectContent>
    </Select>
  );
}

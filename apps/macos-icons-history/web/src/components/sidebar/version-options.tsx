import { IconChevronRight } from "@tabler/icons-react";
import {
  MenuItem,
  MenuRadioGroup,
  MenuRadioItem,
  MenuSub,
  MenuSubContent,
  MenuSubTrigger,
} from "@ui-sdk/react/menu";
import { type CSSProperties, useState } from "react";

import { SURFACE_CARD } from "@/components/icon-popover/glass-popup";
import { GlassCard } from "@/components/liquid-glass/glass-card";
import type { Version } from "@/lib/catalog";
import { releaseTitle } from "@/lib/names";

// The release filter's rows, the newest release first. A release with betas is one row that opens
// a submenu of itself and them, beside the menu; where there is no room beside it (`inline`, on a
// phone) they unfold in the list, under the row, rather than cover it.
export const ALL = "all";

/** The glass of the list, and of a submenu beside it: its rim bends the page as a rounded bezel does. */
export const GLASS = {
  tint: 0.7,
  blur: 10,
  frostMix: 1,
  bezel: { refraction: 2.6, dispersion: 0.6, rimShine: 0.7 },
};

// (`data-chosen` on a row that holds the chosen release out of sight.)
const ROW =
  "relative flex h-8 shrink-0 cursor-pointer items-center justify-between gap-3 rounded-[10px] px-2.5 outline-none select-none active:bg-black/[0.1] data-[highlighted]:bg-black/[0.04] data-[open]:bg-black/[0.04] data-[checked]:bg-black/[0.08] data-chosen:bg-black/[0.08]";
const SUBMENU =
  "w-56 origin-(--transform-origin) overflow-visible! rounded-2xl p-1.5 text-[13px] text-neutral-900 outline-none transition-[opacity,scale] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] data-[ending-style]:scale-[0.97] data-[ending-style]:opacity-0 data-[ending-style]:duration-100 data-[starting-style]:scale-[0.97] data-[starting-style]:opacity-0 motion-reduce:transition-none";

export const versionLabel = (v: Version) =>
  v.name ? `${releaseTitle(v)}, ${v.name}` : releaseTitle(v);

const place = (i: number) => ({ "--glass-i": i }) as CSSProperties;

function Option({
  version,
  i,
  className = "",
}: {
  version?: Version; // none: every release
  i: number; // its place in the queue the rows arrive in
  className?: string;
}) {
  return (
    <MenuRadioItem
      data-glass-item=""
      value={version?.key ?? ALL}
      closeOnSelect
      style={place(i)}
      className={`${ROW} ${className}`}
    >
      <span className="truncate">
        {version ? versionLabel(version) : "All"}
      </span>
      {version && (
        <span className="shrink-0 text-neutral-600 tabular-nums">
          {version.year}
        </span>
      )}
    </MenuRadioItem>
  );
}

export function VersionOptions({
  versions,
  value,
  onPick,
  inline,
  className,
}: {
  versions: Version[];
  value: string;
  onPick: (value: string) => void;
  inline: boolean;
  className: string;
}) {
  const newest = [...versions].reverse();
  const chosen = versions.find((v) => v.key === value);
  const [unfolded, setUnfolded] = useState(chosen?.of); // (`inline`)
  return (
    <MenuRadioGroup value={value} onValueChange={onPick} className={className}>
      <Option i={0} />
      {newest
        .filter((v) => v.of === undefined)
        .map((v, n) => {
          const i = n + 1;
          const betas = newest.filter((b) => b.of === v.key);
          if (betas.length === 0)
            return <Option key={v.key} version={v} i={i} />;
          const holds = value === v.key || chosen?.of === v.key;
          const open = inline && unfolded === v.key;
          const row = {
            "data-glass-item": "",
            "data-chosen": holds && !open ? "" : undefined,
            style: place(i),
            className: ROW,
          };
          const name = <span className="truncate">{versionLabel(v)}</span>;
          const options = (indent = "") =>
            [v, ...betas].map((b) => (
              <Option key={b.key} version={b} i={i} className={indent} />
            ));
          if (inline)
            return (
              <div key={v.key} className="contents">
                <MenuItem
                  {...row}
                  closeOnSelect={false}
                  aria-expanded={open}
                  onSelect={() => setUnfolded(open ? undefined : v.key)}
                >
                  {name}
                  <IconChevronRight
                    className={`size-3.5 shrink-0 text-neutral-500 transition-transform duration-150 ${open ? "rotate-90" : ""}`}
                  />
                </MenuItem>
                {open && options("ps-6")}
              </div>
            );
          return (
            <MenuSub key={v.key}>
              <MenuSubTrigger {...row}>
                {name}
                <IconChevronRight className="size-3.5 shrink-0 text-neutral-500" />
              </MenuSubTrigger>
              {/* From the row, 6 px inside its menu: 8 px clear of the menu, their first rows level. */}
              <MenuSubContent
                data-glass-skip=""
                sideOffset={14}
                alignOffset={-6}
                render={
                  <GlassCard
                    tint={GLASS.tint}
                    blur={GLASS.blur}
                    optics={{
                      ...SURFACE_CARD.optics,
                      ...GLASS.bezel,
                      bendMode: "bezel",
                      bendDepth: undefined, // as wide as the list's
                      frostMix: GLASS.frostMix,
                    }}
                    className={SUBMENU}
                  />
                }
              >
                <MenuRadioGroup
                  value={value}
                  onValueChange={onPick}
                  className="flex flex-col"
                >
                  {options()}
                </MenuRadioGroup>
              </MenuSubContent>
            </MenuSub>
          );
        })}
    </MenuRadioGroup>
  );
}

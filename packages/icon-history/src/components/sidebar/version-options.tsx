import { GlassCard } from "@my-projects/liquid-glass/glass-card";
import { SURFACE_CARD } from "@my-projects/liquid-glass/glass-popup";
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

import type { Version } from "../../lib/catalog.ts";
import { GLASS } from "../../lib/glass.ts";
import { releaseTitle } from "../../lib/names.ts";
import { BETA_ONLY, betasTitle, updatesTitle } from "../../lib/releases.ts";
import { useSubmenu } from "./use-submenu.ts";

// The release filter's rows: every app, the icons only betas had, then the releases, the newest
// first, each a row of its own. A release's betas are
// under it, and its updates above it, each in one row ("macOS 27 betas") that opens a submenu of them beside the menu; where there
// is no room beside it (`inline`, on a phone) they unfold in the list, under the row, rather than
// cover it.
export const ALL = "all";

// (`data-chosen` on a row that holds the chosen beta out of sight.)
const ROW =
  "relative flex h-8 shrink-0 cursor-pointer items-center justify-between gap-3 rounded-[10px] px-2.5 outline-none select-none active:bg-black/[0.1] data-[highlighted]:bg-black/[0.04] data-[open]:bg-black/[0.04] data-[checked]:bg-black/[0.08] data-chosen:bg-black/[0.08]";
const SUBMENU =
  "w-56 origin-(--transform-origin) overflow-visible! rounded-smooth-16 p-1.5 text-[13px] text-neutral-900 outline-none transition-[opacity,scale] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] data-[ending-style]:scale-[0.97] data-[ending-style]:opacity-0 data-[ending-style]:duration-100 data-[starting-style]:scale-[0.97] data-[starting-style]:opacity-0 motion-reduce:transition-none";

export const versionLabel = (v: Version) =>
  v.name ? `${releaseTitle(v)}, ${v.name}` : releaseTitle(v);

const place = (i: number) => ({ "--glass-i": i }) as CSSProperties;

const EVERY = { slug: ALL, title: "All" };
function Option({
  version,
  other = EVERY,
  i,
  className = "",
}: {
  version?: Version; // none: every release, or `other`
  other?: { slug: string; title: string }; // a page of its own (BETA_ONLY)
  i: number; // its place in the queue the rows arrive in
  className?: string;
}) {
  return (
    <MenuRadioItem
      data-glass-item=""
      value={version?.key ?? other.slug}
      closeOnSelect
      style={place(i)}
      className={`${ROW} ${className}`}
    >
      <span className="truncate">
        {version ? versionLabel(version) : other.title}
      </span>
      {version && (
        <span className="shrink-0 text-neutral-600 tabular-nums">
          {version.year}
        </span>
      )}
    </MenuRadioItem>
  );
}

/** A release; or, with a `title`, the `group` of its updates or betas. */
type Row = { v: Version; title?: string; group?: Version[] };

const under = (title: string, v: Version, group: Version[]): Row[] =>
  group.length ? [{ v, title, group }] : [];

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
  // The rows: a release, between its updates' and its betas' if it has any.
  const rows = newest.flatMap((v): Row[] =>
    v.of !== undefined || v.updates !== undefined
      ? []
      : [
          ...under(
            updatesTitle(v),
            v,
            newest.filter((u) => u.updates === v.key)
          ),
          { v },
          ...under(
            betasTitle(v),
            v,
            newest.filter((b) => b.of === v.key)
          ),
        ]
  );
  const chosen = versions.find((v) => v.key === value);
  const [unfolded, setUnfolded] = useState(
    () => rows.find((r) => chosen && r.group?.includes(chosen))?.title
  ); // (`inline`)
  const { submenu, onOpenChange, list } = useSubmenu();
  return (
    <MenuRadioGroup
      ref={list}
      value={value}
      onValueChange={onPick}
      className={className}
    >
      <Option i={0} />
      {versions.some((v) => v.of !== undefined) && (
        <Option other={BETA_ONLY} i={1} />
      )}
      {rows.map(({ v, title, group }, n) => {
        const i = n + 2;
        if (!group) return <Option key={v.key} version={v} i={i} />;
        const holds = !!chosen && group.includes(chosen);
        const open = inline && unfolded === title;
        const row = {
          "data-glass-item": "",
          "data-chosen": holds && !open ? "" : undefined,
          style: place(i),
          className: ROW,
        };
        const name = <span className="truncate">{title}</span>;
        const options = (indent = "") =>
          group.map((b) => (
            <Option key={b.key} version={b} i={i} className={indent} />
          ));
        if (inline)
          return (
            <div key={title} className="contents">
              <MenuItem
                {...row}
                closeOnSelect={false}
                aria-expanded={open}
                onSelect={() => setUnfolded(open ? undefined : title)}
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
          <MenuSub
            key={title}
            open={submenu === title}
            onOpenChange={(o) => onOpenChange(title ?? "", o)}
          >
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
                    frostMix: GLASS.frostMix,
                    shadowAdapt: 1,
                  }}
                  // Scrolled away from: gone at once, not carried along as it fades.
                  className={`${SUBMENU} ${submenu === null ? "transition-none!" : ""}`}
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

import { IconChevronDown } from "@tabler/icons-react";
import { memo } from "react";

import { AppRow } from "@/components/sidebar/app-row";
import { Fold } from "@/components/sidebar/fold";
import {
  LEVEL2,
  LEVEL3,
  BRANCH2,
  BRANCH3,
} from "@/components/sidebar/tree-lines";
import type { Version, App } from "@/lib/catalog";
import { brandOf, short } from "@/lib/names";
import type { Section } from "@/lib/tree";

export const SidebarGroup = memo(function SidebarGroup({
  g,
  open,
  selected,
  versions,
  onToggle,
  onChoose,
  at,
}: {
  g: Section;
  open: boolean;
  selected: string | null; // the chosen app, when it is in this section
  versions: Version[];
  onToggle: (name: string) => void;
  onChoose: (a: App) => void;
  /** The release filter's release: its icons, and names alone, with no span of releases under them. */
  at?: string;
}) {
  const current = g.name.startsWith("Current");
  const sub = !at && !current;
  const rows = g.nodes.map(({ app: a, kids }) => (
    <li key={a.id} role="none" className={BRANCH2}>
      <AppRow
        a={a}
        on={a.id === selected}
        big
        sub={sub}
        at={at}
        versions={versions}
        onChoose={onChoose}
      />
      {kids.length > 0 && (
        <ul
          role="group"
          aria-label={`${a.name} and related`}
          className={LEVEL3}
        >
          {kids.map((k) => (
            <li key={k.id} role="none" className={BRANCH3}>
              <AppRow
                a={k}
                on={k.id === selected}
                sub={sub}
                at={at}
                versions={versions}
                onChoose={onChoose}
              />
            </li>
          ))}
        </ul>
      )}
    </li>
  ));
  return (
    <li role="presentation">
      {/* Sticky, so it needs a fill to hide the rows scrolling under it: the sidebar card's own. */}
      <button
        onClick={() => onToggle(g.name)}
        aria-expanded={open}
        className="sticky top-0 z-10 flex w-full cursor-pointer items-center gap-1 bg-white pt-3 pr-2 pb-1 pl-1 text-left font-semibold text-neutral-500 outline-none focus-visible:text-blue-600"
      >
        <Chevron open={open} />
        {!current
          ? g.name
          : `${g.name === "Current apps" ? "Apps" : "Others"} in ${brandOf(versions.at(-1)!)} ${short(versions.at(-1)!)}`}{" "}
        <span className="ml-auto font-normal">
          {g.nodes.reduce((n, x) => n + 1 + x.kids.length, 0)}
        </span>
      </button>
      <Fold open={open} label={g.name} className={LEVEL2}>
        {rows}
      </Fold>
    </li>
  );
});

function Chevron({ open }: { open: boolean }) {
  return (
    <IconChevronDown
      className={`size-3.5 shrink-0 transition-transform duration-200 ease-[cubic-bezier(0.23,1,0.32,1)] ${open ? "" : "-rotate-90"}`}
      aria-hidden
    />
  );
}

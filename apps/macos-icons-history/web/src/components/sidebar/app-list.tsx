import type { RefObject } from "react";

import { PinnedHeading } from "@/components/sidebar/pinned-heading";
import { SidebarGroup } from "@/components/sidebar/sidebar-group";
import { useHeadingFade } from "@/components/sidebar/use-heading-fade";
import { ALL } from "@/components/sidebar/version-options";
import { ScrollArea } from "@/components/ui/scroll-area";
import type { App, Version } from "@/lib/catalog";
import type { Section } from "@/lib/tree";

interface AppListProps {
  activeId: string;
  groups: Section[];
  isOpen: (name: string) => boolean;
  listRef: RefObject<HTMLDivElement | null>;
  narrow: boolean;
  onChoose: (a: App) => void;
  onMove: (step: number) => void;
  onToggle: (name: string) => void;
  query: string;
  release: string;
  versions: Version[];
}

/** The sidebar's list: its sections, each under a heading that sticks to the top. */
export function AppList({
  activeId,
  groups,
  isOpen,
  listRef,
  narrow,
  onChoose,
  onMove,
  onToggle,
  query,
  release,
  versions,
}: AppListProps) {
  useHeadingFade(listRef, narrow, groups);
  // The list fades where it runs on, below the sticky heading: in the drawer it is gone under it.
  let fade = "scroll-fade [--fade-from:34px]";
  if (narrow)
    fade = `scroll-fade-under ${groups.length > 0 ? "[--fade-from:35px]" : ""}`;
  return (
    <div className="group/list relative min-h-0 flex-1">
      {/* The bar sits 4 px in from the card's edge and its rows stop short of it. */}
      <ScrollArea
        viewportRef={listRef}
        className="h-full"
        viewportClassName={`[overflow-anchor:none] ${fade}`} // Fold places the list itself
        scrollbarClassName="my-1 me-1 data-[orientation=vertical]:h-auto"
      >
        <ul
          role="listbox"
          aria-label="Apps"
          tabIndex={0}
          onKeyDown={(e) => {
            if (e.key === "ArrowDown" || e.key === "ArrowUp") {
              e.preventDefault();
              onMove(e.key === "ArrowDown" ? 1 : -1);
            }
          }}
          className="ps-2 pe-4 pb-3 outline-none"
        >
          {/* One component per section, memoised: a fold or a choice re-renders only the sections it touches. */}
          {groups.map((g) => (
            <SidebarGroup
              key={g.name}
              g={g}
              open={isOpen(g.name)}
              selected={
                g.nodes.some(
                  (n) =>
                    n.app.id === activeId ||
                    n.kids.some((k) => k.id === activeId)
                )
                  ? activeId
                  : null
              }
              versions={versions}
              at={release === ALL ? undefined : release}
              onToggle={onToggle}
              onChoose={onChoose}
            />
          ))}
          {groups.length === 0 && (
            <li className="px-2 py-8 text-center text-neutral-500">
              {query.trim()
                ? `No apps match “${query}”.`
                : "No apps in this release."}
            </li>
          )}
        </ul>
      </ScrollArea>
      {narrow && (
        <PinnedHeading
          groups={groups}
          isOpen={isOpen}
          listRef={listRef}
          versions={versions}
        />
      )}
    </div>
  );
}

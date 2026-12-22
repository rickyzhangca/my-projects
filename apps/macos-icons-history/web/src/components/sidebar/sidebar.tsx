import type { RefObject } from "react";

import { GlassInput } from "@/components/liquid-glass/glass-input";
import { SidebarGroup } from "@/components/sidebar/sidebar-group";
import { VersionFilter } from "@/components/sidebar/version-filter";
import { ALL } from "@/components/sidebar/version-options";
import { ScrollArea } from "@/components/ui/scroll-area";
import type { App, Version } from "@/lib/catalog";
import { followLink } from "@/lib/navigation";
import type { Section } from "@/lib/tree";

// The search field's glass without its drop shadow.
const NO_SHADOW = { shadow: 0 };

interface SidebarProps {
  activeId: string;
  drawer: boolean;
  groups: Section[];
  isOpen: (name: string) => boolean;
  listRef: RefObject<HTMLDivElement | null>;
  narrow: boolean;
  onChoose: (a: App) => void;
  onClose: () => void;
  onHome: () => void;
  onMove: (step: number) => void;
  onQuery: (query: string) => void;
  onRelease: (release: string) => void;
  onToggle: (name: string) => void;
  query: string;
  release: string;
  versions: Version[];
}

/** The apps: a search field over the sections, a drawer on a narrow screen. */
export function Sidebar({
  activeId,
  drawer,
  groups,
  isOpen,
  listRef,
  narrow,
  onChoose,
  onClose,
  onHome,
  onMove,
  onQuery,
  onRelease,
  onToggle,
  query,
  release,
  versions,
}: SidebarProps) {
  return (
    <>
      {/* Floating: a card inset from the window's edges, its rows clipped to its corners. */}
      {narrow && drawer && (
        <div
          aria-hidden
          onClick={onClose}
          className="fixed inset-0 z-30 bg-black/20"
        />
      )}
      <aside
        inert={narrow && !drawer}
        aria-label="Apps"
        onKeyDown={(e) => e.key === "Escape" && onClose()}
        className={`relative z-10 m-2 mr-0 flex w-72 shrink-0 flex-col overflow-hidden rounded-2xl bg-white text-[13px] shadow-[0_1px_2px_rgb(0_0_0/0.04),0_8px_24px_rgb(0_0_0/0.06)] max-md:fixed max-md:inset-y-0 max-md:left-0 max-md:z-40 max-md:w-[min(20rem,calc(100vw-3rem))] max-md:transition-transform max-md:duration-200 ${drawer ? "" : "max-md:-translate-x-[calc(100%+1rem)]"}`}
      >
        {/* Above the list: the search field's and the filter's glass swell past this box. */}
        <div className="relative z-20 px-3 pt-4 pb-1">
          <h1 className="mb-4 px-1.5 text-[15px] font-semibold">
            <a
              href="/"
              onClick={(e) => {
                followLink(e);
                // Not when it opens in a new tab: this page stays as it is.
                if (e.defaultPrevented) onHome();
              }}
              className="rounded-sm outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
            >
              macOS Icon History
            </a>
          </h1>
          <div className="flex items-center gap-2">
            <GlassInput
              optics={NO_SHADOW}
              aria-label="Search apps"
              placeholder="Search apps"
              value={query}
              onValueChange={(v) => onQuery(String(v))}
              className="min-w-0 flex-1"
              inputClassName="text-[13px]"
            />
            <VersionFilter
              versions={versions}
              value={release}
              narrow={narrow}
              onChange={onRelease}
            />
          </div>
        </div>
        {/* The bar sits 4 px in from the card's edge and its rows stop short of it; the list fades
          where it runs on, below the sticky heading. */}
        <ScrollArea
          viewportRef={listRef}
          className="min-h-0 flex-1"
          viewportClassName="scroll-fade [--fade-from:34px]"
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
      </aside>
    </>
  );
}

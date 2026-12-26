import { GlassInput } from "@my-projects/liquid-glass/glass-input";
import { IconX } from "@tabler/icons-react";
import type { RefObject } from "react";

import type { App, Version } from "../../lib/catalog.ts";
import { followLink } from "../../lib/navigation.ts";
import type { Section } from "../../lib/tree.ts";
import { useSite } from "../../lib/use-site.ts";
import { RoundButton } from "../round-button.tsx";
import { AppList } from "./app-list.tsx";
import { SiblingLink } from "./sibling-link.tsx";
import { useDrawerMotion } from "./use-drawer-motion.ts";
import { VersionFilter } from "./version-filter.tsx";

// What stays still in the drawer that fills the screen while the drawer grows over it.
const SCREEN =
  "max-[28rem]:h-dvh max-[28rem]:w-dvw max-[28rem]:will-change-[transform,opacity]";

// The search field's glass without its drop shadow.
const NO_SHADOW = { shadow: 0 };

// Where the drawer lies: inset from the window, over the button in its corner. On a phone held
// upright, too narrow to leave room beside it to press, it fills the screen and has a close button.
// (Plain round corners there: a browser cuts those on the GPU, and paints a mask for any others.)
const DRAWER =
  "fixed top-2 left-2 z-40 h-[calc(100dvh-1rem)] w-80 rounded-smooth-26 max-[28rem]:top-0 max-[28rem]:left-0 max-[28rem]:h-dvh max-[28rem]:w-full max-[28rem]:rounded-none max-[28rem]:[corner-shape:round]";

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
  const site = useSite();
  const { column, panel, plate, scrim } = useDrawerMotion(narrow, drawer);
  return (
    <>
      {/* As a drawer it is frosted glass that grows out of its button (useDrawerMotion): the scrim
          and the plate are its own, and the column over them is clipped to the plate's shape. Where
          it fills the screen the plate is plain white: a blur that size, made anew on every frame
          as it grows, stalls a phone. */}
      {narrow && (
        <>
          <div
            ref={scrim}
            data-drawer=""
            aria-hidden
            onClick={onClose}
            className={`invisible fixed inset-0 z-30 bg-black/10 will-change-[opacity] ${drawer ? "" : "pointer-events-none"}`}
          />
          <div
            ref={plate}
            data-drawer=""
            aria-hidden
            className={`${DRAWER} invisible bg-white/88 shadow-[inset_0_0_0_0.5px_rgb(0_0_0/0.08),inset_0_0.5px_0_rgb(255_255_255/0.9),0_16px_48px_rgb(0_0_0/0.16)] backdrop-blur-[40px] backdrop-saturate-150 max-[28rem]:overflow-hidden max-[28rem]:bg-transparent max-[28rem]:shadow-none max-[28rem]:backdrop-filter-none`}
          >
            <div className={`${SCREEN} hidden bg-white max-[28rem]:block`} />
          </div>
        </>
      )}
      {/* Floating: a card inset from the window's edges, its rows clipped to its corners. */}
      <aside
        ref={panel}
        data-drawer=""
        inert={narrow && !drawer}
        aria-label="Apps"
        // (An Escape the filter's menu has taken shuts only the menu.)
        onKeyDown={(e) =>
          e.key === "Escape" && !e.defaultPrevented && onClose()
        }
        className={
          narrow
            ? `${DRAWER} invisible overflow-hidden text-[13px]`
            : "rounded-smooth-16 relative z-10 m-2 mr-0 w-72 shrink-0 overflow-hidden bg-white text-[13px] shadow-[0_1px_2px_rgb(0_0_0/0.04),0_8px_24px_rgb(0_0_0/0.06)]"
        }
      >
        <div
          ref={column}
          className={`flex h-full flex-col ${narrow ? SCREEN : ""}`}
        >
          {/* Above the list: the search field's and the filter's glass swell past this box. */}
          <div className="relative z-20 px-3 pt-4 pb-1">
            {narrow && (
              <RoundButton
                label="Close"
                flush
                onClick={onClose}
                className="top-4 right-3 hidden max-[28rem]:grid"
              >
                <IconX />
              </RoundButton>
            )}
            <h1 className="mb-4 px-1.5 text-[15px] font-semibold max-[28rem]:flex max-[28rem]:h-10 max-[28rem]:items-center">
              <a
                href="/"
                onClick={(e) => {
                  followLink(e);
                  // Not when it opens in a new tab: this page stays as it is.
                  if (e.defaultPrevented) onHome();
                }}
                className="rounded-sm outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
              >
                {site.name}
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
          <AppList
            activeId={activeId}
            groups={groups}
            isOpen={isOpen}
            listRef={listRef}
            narrow={narrow}
            onChoose={onChoose}
            onMove={onMove}
            onToggle={onToggle}
            query={query}
            release={release}
            versions={versions}
          />
          <SiblingLink />
        </div>
      </aside>
    </>
  );
}

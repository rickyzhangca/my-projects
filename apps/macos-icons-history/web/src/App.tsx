import { IconLayoutSidebar } from "@tabler/icons-react";
import {
  useCallback,
  useEffect,
  useEffectEvent,
  useMemo,
  useRef,
  useState,
} from "react";

import { Heading } from "@/components/heading";
import { ReleaseApps } from "@/components/release/release-apps";
import { History } from "@/components/release/release-grid";
import { Sidebar } from "@/components/sidebar/sidebar";
import { ALL } from "@/components/sidebar/version-options";
import { ScrollArea } from "@/components/ui/scroll-area";
import type { App } from "@/lib/catalog";
import { appFor, go, scrollToOption } from "@/lib/navigation";
import { headingFor } from "@/lib/page-heading";
import { releaseFor, releaseSlug } from "@/lib/releases";
import { buildTree, filterTree, releaseTree } from "@/lib/tree";
import { useArchive } from "@/lib/use-archive";
import { useCollapsed } from "@/lib/use-collapsed";
import { useNarrow } from "@/lib/use-narrow";
import { usePageTitle } from "@/lib/use-page-title";

export default function App() {
  const { appId, data, failed, reveal, setAppId } = useArchive();
  const [query, setQuery] = useState("");
  const [release, setRelease] = useState(ALL); // the sidebar's release filter
  const listRef = useRef<HTMLDivElement>(null); // the sidebar's scrolling viewport
  const mainRef = useRef<HTMLElement>(null);
  // A release's page (/macos-26/), opened from an app's history or a link; the sidebar is left as
  // it was, to go to any app from there.
  const page = data ? releaseFor(data.versions, appId) : undefined;

  // The sidebar's tree: sections, apps, and under an app the ones named after it (iCloud Drive,
  // iCloud+ under iCloud), always shown. Built once; a search only filters it.
  const tree = useMemo(() => (data ? buildTree(data) : []), [data]);
  // A release filter lists that release's apps, by kind (as its page does); a search filters either.
  const groups = useMemo(() => {
    const base = data && release !== ALL ? releaseTree(data, release) : tree;
    return filterTree(base, query);
  }, [data, tree, query, release]);
  const sections = useMemo(
    () => (data && page ? releaseTree(data, page.key) : []),
    [data, page]
  );

  const { collapsed, toggle } = useCollapsed();
  // On a narrow screen the sidebar is a drawer over the page, shut until asked for.
  const narrow = useNarrow();
  const [drawer, setDrawer] = useState(false);
  // Replaced, not pushed: stepping through the list with the arrow keys would fill the history.
  const choose = useCallback(
    (a: App) => {
      // From a release's page, a step of its own in the history, as the page was one.
      history[page ? "pushState" : "replaceState"](null, "", `/${a.slug}/`);
      setAppId(a.slug);
      setDrawer(false);
    },
    [setAppId, page]
  );
  // Filtering by a release opens its page too, and "All" the home page.
  const filterBy = (key: string) => {
    setRelease(key);
    const v = data?.versions.find((r) => r.key === key);
    const path = v ? `/${releaseSlug(v)}/` : "/";
    if (location.pathname !== path) go(path);
    setDrawer(false);
  };
  // The home page starts afresh: every app listed, nothing searched for.
  const reset = () => {
    setQuery("");
    setRelease(ALL);
    setDrawer(false);
  };
  // Into or out of a release's page, the column starts at its top.
  useEffect(() => {
    mainRef.current
      ?.querySelector("[data-slot=scroll-area-viewport]")
      ?.scrollTo({ top: 0 });
  }, [page?.key]);
  // A search or a release filter opens every section, so nothing it finds is hidden in a fold.
  const searching = query.trim() !== "" || release !== ALL;
  const isOpen = (name: string) => searching || !collapsed.has(name);
  // The rows the sidebar shows, in order: what the arrow keys step through.
  const apps = useMemo(
    () =>
      groups.flatMap((g) =>
        searching || !collapsed.has(g.name)
          ? g.nodes.flatMap((n) => [n.app, ...n.kids])
          : []
      ),
    [groups, collapsed, searching]
  );

  // Bring the chosen app into view in the sidebar on load and when the hash changes. The app is
  // read when that happens, not watched: a click in the sidebar leaves the list where it is.
  const revealChosen = useEffectEvent(() => {
    if (data && !page)
      scrollToOption(listRef.current, appFor(data, appId).app.id, "center");
  });
  useEffect(() => {
    if (!data) return;
    const f = requestAnimationFrame(revealChosen);
    return () => cancelAnimationFrame(f);
  }, [data, reveal]);

  usePageTitle(data, appId, page);

  if (!data)
    return (
      <div
        className="grid min-h-dvh place-items-center text-neutral-500"
        role="status"
      >
        {failed
          ? "The archive could not be loaded. Try reloading the page."
          : "Loading…"}
      </div>
    );

  const versions = data.versions;
  const { app } = appFor(data, appId);
  const at = page ? versions.indexOf(page) : -1;
  const heading = headingFor(data, app, page, sections);
  const move = (step: number) => {
    const i = apps.findIndex((a) => a.id === app.id);
    const next =
      apps[Math.min(apps.length - 1, Math.max(0, (i < 0 ? -1 : i) + step))];
    if (next) {
      choose(next);
      scrollToOption(listRef.current, next.id, "nearest");
    }
  };

  return (
    <div className="flex h-dvh flex-col text-neutral-900">
      <div className="flex min-h-0 flex-1">
        <Sidebar
          activeId={page ? "" : app.id}
          drawer={drawer}
          groups={groups}
          isOpen={isOpen}
          listRef={listRef}
          narrow={narrow}
          onChoose={choose}
          onClose={() => setDrawer(false)}
          onMove={move}
          onQuery={setQuery}
          onHome={reset}
          onRelease={filterBy}
          onToggle={toggle}
          query={query}
          release={release}
          versions={versions}
        />

        {/* The app's heading lies over the scrolling column, not in it, so it stays still when the
            column is pulled past its ends; the column is hidden under it and fades in below it. */}
        <div className="relative min-w-0 flex-1">
          <ScrollArea
            render={<main ref={mainRef} />}
            className="h-full"
            viewportClassName="scroll-fade-under [--fade:32px]"
          >
            <div className="px-4 pb-8 md:px-8">
              <div aria-hidden className="h-[160px] max-md:h-[180px]" />
              {page ? (
                <ReleaseApps sections={sections} versions={versions} at={at} />
              ) : (
                <History app={app} versions={versions} />
              )}
              <footer className="w-full pt-8 text-center text-xs text-neutral-500">
                Unofficial fan archive. Icons solely remain © Apple Inc.
              </footer>
            </div>
          </ScrollArea>
          <Heading {...heading} narrow={narrow} />
          {narrow && (
            <button
              type="button"
              onClick={() => setDrawer(true)}
              aria-label="Show apps"
              aria-expanded={drawer}
              className="absolute top-3 left-3 z-30 grid size-10 place-items-center rounded-full bg-white text-neutral-600 shadow-[0_1px_2px_rgb(0_0_0/0.06),0_4px_12px_rgb(0_0_0/0.08)]"
            >
              <IconLayoutSidebar className="size-5" />
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

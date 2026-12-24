import { IconLayoutSidebar } from "@tabler/icons-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import { Heading } from "./components/heading.tsx";
import { BetaOnly } from "./components/release/beta-only.tsx";
import { ReleaseApps } from "./components/release/release-apps.tsx";
import { History } from "./components/release/release-grid.tsx";
import { RoundButton } from "./components/round-button.tsx";
import { Sidebar } from "./components/sidebar/sidebar.tsx";
import { ALL } from "./components/sidebar/version-options.tsx";
import { ScrollArea } from "./components/ui/scroll-area.tsx";
import { Unloaded } from "./components/unloaded.tsx";
import type { App } from "./lib/catalog.ts";
import { appFor, go, scrollToOption } from "./lib/navigation.ts";
import { betaOnlyHeading, headingFor } from "./lib/page-heading.ts";
import { BETA_ONLY, releaseFor, releaseSlug } from "./lib/releases.ts";
import { buildTree, filterTree, releaseTree, treeUnder } from "./lib/tree.ts";
import { useArchive } from "./lib/use-archive.ts";
import { useCollapsed } from "./lib/use-collapsed.ts";
import { drawerFills, useNarrow } from "./lib/use-narrow.ts";
import { usePageTitle } from "./lib/use-page-title.ts";
import { useReveal } from "./lib/use-reveal.ts";
import { useSite } from "./lib/use-site.ts";

export default function App() {
  const site = useSite();
  const { appId, data, failed, reveal, setAppId } = useArchive();
  const [query, setQuery] = useState("");
  const [release, setRelease] = useState(ALL); // the sidebar's release filter
  const listRef = useRef<HTMLDivElement>(null); // the sidebar's scrolling viewport
  const mainRef = useRef<HTMLElement>(null);
  // A release's page (/macos-26/), opened from an app's history or a link; the sidebar is left as
  // it was, to go to any app from there.
  const page = data ? releaseFor(data.versions, appId) : undefined;
  const betaOnly = appId === BETA_ONLY.slug; // the page of icons only betas had

  // The sidebar's tree: sections, apps, and under an app the ones named after it (iCloud Drive,
  // iCloud+ under iCloud), always shown. Built once; a search only filters it.
  const tree = useMemo(() => (data ? buildTree(data) : []), [data]);
  // A release filter lists that release's apps, by kind (as its page does); a search filters either.
  const groups = useMemo(() => {
    const base = data ? treeUnder(data, tree, release) : tree;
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
      history[page || betaOnly ? "pushState" : "replaceState"](
        null,
        "",
        `/${a.slug}/`
      );
      setAppId(a.slug);
      setDrawer(false);
    },
    [setAppId, page, betaOnly]
  );
  // Filtering by a release opens its page too, and "All" the home page.
  const filterBy = (key: string) => {
    setRelease(key);
    const v = data?.versions.find((r) => r.key === key);
    const slug = v ? releaseSlug(v) : key; // (BETA_ONLY's is its address)
    const path = key === ALL ? "/" : `/${slug}/`;
    if (location.pathname !== path) go(path);
    if (!drawerFills()) setDrawer(false); // else its list, now filtered, is what one sees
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
  }, [page?.key, betaOnly]);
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

  useReveal({
    app:
      data && !page && !betaOnly
        ? appFor(data, appId, site.homeApp).app.id
        : "",
    listRef,
    ready: Boolean(data),
    release,
    reveal,
  });
  usePageTitle(data, appId, page);

  if (!data) return <Unloaded failed={failed} />;

  const versions = data.versions;
  const { app } = appFor(data, appId, site.homeApp);
  const at = page ? versions.indexOf(page) : -1;
  const heading = betaOnly
    ? betaOnlyHeading(data)
    : headingFor(data, app, page, sections, site);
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
          activeId={page || betaOnly ? "" : app.id}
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
        <div
          // Under the open drawer, out of the glass's picture (it knows no CSS blur, so shows it sharp).
          data-glass-skip={narrow && drawer ? "" : undefined}
          className="relative min-w-0 flex-1"
        >
          <ScrollArea
            render={<main ref={mainRef} />}
            className="h-full"
            viewportClassName="scroll-fade-under [--fade:32px]"
          >
            <div className="px-4 pb-8 md:px-8">
              <div aria-hidden className="h-[160px] max-md:h-[180px]" />
              {betaOnly && <BetaOnly data={data} />}
              {page && (
                <ReleaseApps sections={sections} versions={versions} at={at} />
              )}
              {!page && !betaOnly && <History app={app} versions={versions} />}
              <footer className="w-full pt-8 text-center text-xs text-neutral-500">
                Unofficial fan archive. Icons solely remain © Apple Inc.
              </footer>
            </div>
          </ScrollArea>
          <Heading {...heading} narrow={narrow} />
          {narrow && (
            <RoundButton
              label="Show apps"
              expanded={drawer}
              onClick={() => setDrawer(true)}
              className="top-3 left-3 z-30 grid"
            >
              <IconLayoutSidebar />
            </RoundButton>
          )}
        </div>
      </div>
    </div>
  );
}

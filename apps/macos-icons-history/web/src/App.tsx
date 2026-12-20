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
import { History } from "@/components/release/release-grid";
import { Sidebar } from "@/components/sidebar/sidebar";
import { ScrollArea } from "@/components/ui/scroll-area";
import type { App } from "@/lib/catalog";
import { appTitle, homeTitle } from "@/lib/names";
import { scrollToOption, appFor } from "@/lib/navigation";
import { buildTree, filterTree } from "@/lib/tree";
import { useArchive } from "@/lib/use-archive";
import { useCollapsed } from "@/lib/use-collapsed";
import { useNarrow } from "@/lib/use-narrow";

export default function App() {
  const { appId, data, failed, reveal, setAppId } = useArchive();
  const [query, setQuery] = useState("");
  const listRef = useRef<HTMLDivElement>(null); // the sidebar's scrolling viewport

  // The sidebar's tree: sections, apps, and under an app the ones named after it (iCloud Drive,
  // iCloud+ under iCloud), always shown. Built once; a search only filters it.
  const tree = useMemo(() => (data ? buildTree(data) : []), [data]);
  const groups = useMemo(() => filterTree(tree, query), [tree, query]);

  const { collapsed, toggle } = useCollapsed();
  // On a narrow screen the sidebar is a drawer over the page, shut until asked for.
  const narrow = useNarrow();
  const [drawer, setDrawer] = useState(false);
  // Replaced, not pushed: stepping through the list with the arrow keys would fill the history.
  const choose = useCallback(
    (a: App) => {
      history.replaceState(null, "", `/${a.slug}/`);
      setAppId(a.slug);
      setDrawer(false);
    },
    [setAppId]
  );
  const searching = query.trim() !== "";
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
    if (data)
      scrollToOption(listRef.current, appFor(data, appId).app.id, "center");
  });
  useEffect(() => {
    if (!data) return;
    const f = requestAnimationFrame(revealChosen);
    return () => cancelAnimationFrame(f);
  }, [data, reveal]);

  // The tab's title follows the app, and an old hash link or an unknown address is rewritten to
  // the page it shows (the home page stays at /).
  useEffect(() => {
    if (!data) return;
    const { app, named } = appFor(data, appId);
    const years = data.versions
      .filter((v) => app.icons[v.key])
      .map((v) => v.year);
    document.title = named
      ? appTitle(app.name, years[0], years.at(-1)!)
      : homeTitle(data.versions[0].year);
    const want = named ? `/${app.slug}/` : "/";
    if (location.pathname !== want || location.hash)
      history.replaceState(null, "", want);
  }, [data, appId]);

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
          activeId={app.id}
          drawer={drawer}
          groups={groups}
          isOpen={isOpen}
          listRef={listRef}
          narrow={narrow}
          onChoose={choose}
          onClose={() => setDrawer(false)}
          onMove={move}
          onQuery={setQuery}
          onToggle={toggle}
          query={query}
          versions={versions}
        />

        {/* The app's heading lies over the scrolling column, not in it, so it stays still when the
            column is pulled past its ends; the column is hidden under it and fades in below it. */}
        <div className="relative min-w-0 flex-1">
          <ScrollArea
            render={<main />}
            className="h-full"
            viewportClassName="scroll-fade-under [--fade:32px]"
          >
            <div className="px-4 pb-8 md:px-8">
              <div aria-hidden className="h-[160px] max-md:h-[180px]" />
              <History app={app} versions={versions} />
              <footer className="w-full pt-8 text-center text-xs text-neutral-500">
                Unofficial fan archive. Icons solely remain © Apple Inc.
              </footer>
            </div>
          </ScrollArea>
          <Heading app={app} narrow={narrow} versions={versions} />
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

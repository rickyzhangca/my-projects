import type { Data } from "./catalog.ts";

// Scroll the sidebar list (and nothing around it) to an app's row: centred, or by the least amount
// that shows it, clear of the sticky group heading above it.
export function scrollToOption(
  list: HTMLElement | null,
  id: string,
  mode: "center" | "nearest"
) {
  const row = document.getElementById(`app-${id}`);
  if (!list || !row) return;
  const box = list.getBoundingClientRect(),
    r = row.getBoundingClientRect();
  const heading =
    row
      .closest("[role=presentation]")
      ?.firstElementChild?.getBoundingClientRect().height ?? 0;
  const top = r.top - box.top + list.scrollTop; // the row's offset within the list's content
  if (mode === "center")
    list.scrollTop = top - (list.clientHeight - r.height) / 2;
  else if (r.top < box.top + heading) list.scrollTop = top - heading;
  else if (r.bottom > box.bottom)
    list.scrollTop = top + r.height - list.clientHeight;
}

// Flip one name in a remembered set (and remember it).
export const flip =
  (set: (f: (c: Set<string>) => Set<string>) => void, key: string) =>
  (name: string, to?: boolean) =>
    set((c) => {
      const next = new Set(c);
      if (to ?? !next.has(name)) next.add(name);
      else next.delete(name);
      localStorage.setItem(key, JSON.stringify([...next]));
      return next;
    });

// The app an address names; the home page (and an address naming none) shows the site's
// (`homeApp`).
export const appFor = (data: Data, route: string, homeApp: string) => {
  const named =
    data.apps.find((a) => a.slug === route) ??
    data.apps.find((a) => a.id === route) ??
    data.apps.find((a) => a.bundleId === route);
  const app =
    named ?? data.apps.find((a) => a.bundleId === homeApp) ?? data.apps[0];
  return { app, named };
};

// What the address names: the path's slug, or an old link's bundle ID in the hash.
export const routeFromLocation = () =>
  location.hash.length > 1
    ? decodeURIComponent(location.hash.slice(1))
    : decodeURIComponent(location.pathname.split("/").filter(Boolean)[0] ?? "");

// Open a page of the site in place, as a link would (useArchive hears it as it hears Back).
// `state` stays with that step of the history: the release an app's history was opened from.
type From = { release: string };
export const go = (path: string, state: From | null = null) => {
  history.pushState(state, "", path);
  dispatchEvent(new PopStateEvent("popstate"));
};
// A plain click on a link to a page of the site opens it in place; a modified one (a new tab) is
// left to the browser.
export const followLink = (
  e: {
    metaKey: boolean;
    ctrlKey: boolean;
    shiftKey: boolean;
    altKey: boolean;
    preventDefault: () => void;
    currentTarget: { getAttribute: (n: string) => string | null };
  },
  state?: From
) => {
  if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
  e.preventDefault();
  go(e.currentTarget.getAttribute("href") ?? "/", state);
};
/** The release this page was opened from, if it was (see `go`). */
export const cameFrom = () => (history.state as From | null)?.release;

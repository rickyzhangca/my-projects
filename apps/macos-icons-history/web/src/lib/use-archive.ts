import { useEffect, useState } from "react";

import type { Data } from "@/lib/catalog";
import { routeFromLocation } from "@/lib/navigation";

/** The archive's data, once loaded, and the app the address names. */
export const useArchive = () => {
  const [data, setData] = useState<Data | null>(null);
  const [failed, setFailed] = useState(false);
  // The chosen app lives in the URL, as /<slug>/ (each has its own page, for search engines and
  // links). Old links name it in the hash by bundle ID (#com.apple.finder); those still open it.
  const [appId, setAppId] = useState(routeFromLocation);
  // Bumped when the app changes from outside the sidebar (page load, a link, back/forward): only
  // then is the sidebar scrolled to it. A click there leaves the list where it is.
  const [reveal, setReveal] = useState(0);

  useEffect(() => {
    // The page preloads it (index.html); the host has it revalidated (public/_headers).
    fetch(`${import.meta.env.BASE_URL}data/icons.json`)
      .then((r) => {
        if (!r.ok) throw new Error(`${r.status}`);
        return r.json() as Promise<Data>;
      })
      .then(setData, () => setFailed(true));
    const onRoute = () => {
      setAppId(routeFromLocation());
      setReveal((n) => n + 1);
    };
    addEventListener("popstate", onRoute);
    addEventListener("hashchange", onRoute);
    return () => {
      removeEventListener("popstate", onRoute);
      removeEventListener("hashchange", onRoute);
    };
  }, []);
  return { appId, data, failed, reveal, setAppId };
};

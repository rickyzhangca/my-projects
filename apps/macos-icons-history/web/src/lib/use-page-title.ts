import { useEffect } from "react";

import type { Data, Version } from "@/lib/catalog";
import { appTitle, homeTitle } from "@/lib/names";
import { appFor } from "@/lib/navigation";
import {
  BETA_ONLY,
  columnsOf,
  releasePageTitle,
  releaseSlug,
} from "@/lib/releases";

// The tab's title follows the page (an app's, or a release's: `release`), and an old hash link or
// an unknown address is rewritten to the page it shows (the home page stays at /).
export function usePageTitle(
  data: Data | null,
  route: string,
  release: Version | undefined
) {
  useEffect(() => {
    if (!data) return;
    let want = "/";
    if (route === BETA_ONLY.slug) {
      document.title = BETA_ONLY.pageTitle;
      want = `/${BETA_ONLY.slug}/`;
    } else if (release) {
      document.title = releasePageTitle(release);
      want = `/${releaseSlug(release)}/`;
    } else {
      const { app, named } = appFor(data, route);
      const years = columnsOf(app, data.versions) // as the static page counts them
        .filter((v) => app.icons[v.key])
        .map((v) => v.year);
      document.title = named
        ? appTitle(app.name, years[0], years.at(-1)!)
        : homeTitle(data.versions[0].year);
      if (named) want = `/${app.slug}/`;
    }
    if (location.pathname !== want || location.hash)
      history.replaceState(null, "", want);
  }, [data, route, release]);
}

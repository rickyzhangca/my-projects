import { useEffect } from "react";

import type { Data, Version } from "./catalog.ts";
import { appTitle, homeTitle } from "./names.ts";
import { appFor } from "./navigation.ts";
import {
  BETA_ONLY,
  columnsOf,
  releasePageTitle,
  releaseSlug,
} from "./releases.ts";
import { useSite } from "./use-site.ts";

// The tab's title follows the page (an app's, or a release's: `release`), and an old hash link or
// an unknown address is rewritten to the page it shows (the home page stays at /).
export function usePageTitle(
  data: Data | null,
  route: string,
  release: Version | undefined
) {
  const site = useSite();
  useEffect(() => {
    if (!data) return;
    let want = "/";
    if (route === BETA_ONLY.slug) {
      document.title = site.betaOnlyTitle ?? BETA_ONLY.title;
      want = `/${BETA_ONLY.slug}/`;
    } else if (release) {
      document.title = releasePageTitle(release);
      want = `/${releaseSlug(release)}/`;
    } else {
      const { app, named } = appFor(data, route, site.homeApp);
      const years = columnsOf(app, data.versions) // as the static page counts them
        .filter((v) => app.icons[v.key])
        .map((v) => v.year);
      document.title = named
        ? appTitle(app.name, years[0], years.at(-1)!)
        : homeTitle(site.name, data.versions[0].year);
      if (named) want = `/${app.slug}/`;
    }
    if (location.pathname !== want || location.hash)
      history.replaceState(null, "", want);
  }, [data, route, release, site]);
}

import type { App, Data, Version } from "@/lib/catalog";
import { KIND_NOTE } from "@/lib/catalog";
import { releaseNote, releaseTitle } from "@/lib/names";
import { appFor } from "@/lib/navigation";
import {
  BETA_ONLY,
  betaOnlyIcons,
  changeIn,
  releaseSummary,
} from "@/lib/releases";
import { latestIcon, type Section } from "@/lib/tree";

/** The heading of the page of icons only betas had. */
export const betaOnlyHeading = ({ apps, versions }: Data) => {
  const icons = betaOnlyIcons(apps, versions).flatMap((g) => g.icons);
  return {
    icon: undefined,
    title: BETA_ONLY.title,
    label: `${icons.length} icons that no release ever had`,
  };
};

/**
 * What the page's heading shows: for an app, its newest icon, name and bundle IDs; for a release's
 * page (`page`, its apps in `sections`), its Finder icon, name, codename and what changed in it.
 */
export function headingFor(
  data: Data,
  app: App,
  page: Version | undefined,
  sections: Section[]
) {
  const { versions } = data;
  if (!page)
    return {
      icon: latestIcon(app, versions),
      title: app.name,
      label: app.kind
        ? KIND_NOTE[app.kind]
        : [app.bundleId, ...(app.aliases ?? [])].join(", "),
      mono: !app.kind,
    };
  const at = versions.indexOf(page);
  const apps = sections.flatMap((g) =>
    g.nodes.flatMap((n) => [n.app, ...n.kids])
  );
  const count = (c: string) =>
    apps.filter((a) => changeIn(a, versions, at) === c).length;
  return {
    icon: appFor(data, "com.apple.finder").app.icons[page.key],
    title: releaseTitle(page),
    label: `${releaseNote(page)}, ${releaseSummary(apps.length, count("new"), count("updated"))}`,
  };
}

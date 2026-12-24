// The sidebar's sections: the apps on the home screen, then those only the system opens.
export const GROUPS = [
  "Current apps",
  "Current others",
  "Apps",
  "System",
] as const;
export type Group = (typeof GROUPS)[number];

interface Found {
  /** "home" where a person sees it on the home screen (records.ts). */
  place?: string;
}
interface Where {
  /** The newest release's key. */
  latest: string;
  /** The newest icon the app has. */
  newest?: Found;
  /** The release to place it in, else the whole archive. */
  release?: string;
}

export const groupOf = (
  app: { icons: Partial<Record<string, Found>> },
  { latest, newest, release }: Where
): Group => {
  const icon = release === undefined ? newest : app.icons[release];
  const opened = icon?.place === "home";
  if (release === undefined && app.icons[latest]) {
    return opened ? "Current apps" : "Current others";
  }
  return opened ? "Apps" : "System";
};

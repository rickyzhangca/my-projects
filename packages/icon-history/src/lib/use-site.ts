import { createContext, use } from "react";

import type { Site } from "../site.ts";

export const SiteContext = createContext<Site | null>(null);

/** The site this archive is shown on. */
export const useSite = () => {
  const site = use(SiteContext);
  if (!site) throw new Error("useSite: outside IconHistory");
  return site;
};

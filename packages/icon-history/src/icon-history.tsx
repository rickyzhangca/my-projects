import App from "./app.tsx";
import { SiteContext } from "./lib/use-site.ts";
import type { Site } from "./site.ts";

/** An archive's whole site; its data and pictures are read from the host's public folder. */
export const IconHistory = ({ site }: { site: Site }) => (
  <SiteContext value={site}>
    <App />
  </SiteContext>
);

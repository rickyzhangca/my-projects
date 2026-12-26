import { refuseGlassEngine } from "@my-projects/liquid-glass/engine";

import App from "./app.tsx";
import { SiteContext } from "./lib/use-site.ts";
import { isAndroidWebView } from "./lib/web-view.ts";
import type { Site } from "./site.ts";

// An app's own browser on Android stalls on the glass: there the page is plain CSS from the start.
if (isAndroidWebView(navigator.userAgent)) refuseGlassEngine();

/** An archive's whole site; its data and pictures are read from the host's public folder. */
export const IconHistory = ({ site }: { site: Site }) => (
  <SiteContext value={site}>
    <App />
  </SiteContext>
);

import { HOME_QUERY, homePage } from "../edge/home-page.ts";
import type { HomeBlueprint } from "../edge/home-page.ts";
import { readRows } from "../edge/supabase.ts";
import type { Env } from "../edge/supabase.ts";

const newestBlueprints = async (env: Omit<Env, "ASSETS">) => {
  try {
    return await readRows<HomeBlueprint>(env, HOME_QUERY);
  } catch (error) {
    // The app lists them itself: never fail the build over it.
    console.warn("! The home page's HTML lists no blueprints:", error);
    return [];
  }
};

/**
 * The build's one page, as three files:
 * - index.html, the home page, with its content in the HTML for crawlers;
 * - app.html, the plain app, which the app's other addresses answer with
 *   (public/_redirects, edge/shell.ts);
 * - 404.html, the plain app again, which makes Cloudflare answer 404 for an
 *   address that names nothing; the app then opens the home page.
 */
export const pages = (env: Omit<Env, "ASSETS">) => ({
  name: "pages",
  apply: "build" as const,
  enforce: "post" as const,
  async generateBundle(
    this: {
      emitFile: (file: {
        type: "asset";
        fileName: string;
        source: string;
      }) => void;
    },
    _options: unknown,
    bundle: Record<string, { type: string; source?: string | Uint8Array }>
  ) {
    const page = bundle["index.html"];
    if (page?.source === undefined) {
      throw new Error("The build has no index.html");
    }
    const app = page.source.toString();
    this.emitFile({ type: "asset", fileName: "app.html", source: app });
    this.emitFile({ type: "asset", fileName: "404.html", source: app });
    page.source = homePage(app, await newestBlueprints(env));
  },
});

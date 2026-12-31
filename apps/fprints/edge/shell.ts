// These answer with the plain app (vite/pages.ts), filled in for the page.
import { offscreen } from "./html.ts";
import type { Env } from "./supabase.ts";

interface PageElement {
  remove: () => void;
  append: (content: string, options: { html: boolean }) => void;
}

declare const HTMLRewriter: new () => {
  on: (
    selector: string,
    handlers: { element: (element: PageElement) => void }
  ) => InstanceType<typeof HTMLRewriter>;
  transform: (response: Response) => Response;
};

/** The plain app. A 404 still runs it: it may be the owner's private blueprint. */
export const shell = async (env: Env, request: Request, status = 200) => {
  const page = await env.ASSETS.fetch(new URL("/app", request.url));
  const headers = new Headers(page.headers);
  // It names the plain page, not what is made of it here.
  headers.delete("etag");
  return new Response(page.body, { status, headers });
};

export const filledShell = async (
  env: Env,
  request: Request,
  { head, body }: { head: string; body: string }
) => {
  const removed = {
    element: (element: PageElement) => {
      element.remove();
    },
  };
  const appended = (html: string) => ({
    element: (element: PageElement) => {
      element.append(html, { html: true });
    },
  });

  return new HTMLRewriter()
    .on("head > title", removed)
    .on('head > meta[name="description"]', removed)
    .on('head > meta[property="og:title"]', removed)
    .on('head > meta[property="og:description"]', removed)
    .on('head > meta[property="og:site_name"]', removed)
    .on('head > meta[property="og:type"]', removed)
    .on('head > meta[name^="twitter:"]', removed)
    .on(
      'head > meta[property="og:image"]',
      head.includes('property="og:image"') ? removed : { element: () => {} }
    )
    .on("head", appended(head))
    .on("#root", appended(offscreen(body)))
    .transform(await shell(env, request));
};

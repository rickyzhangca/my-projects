// Cloudflare Pages Function: the SPA ships one index.html, so crawlers and link
// unfurlers (discord, reddit, google's first pass) see the same title everywhere.
// This swaps in per-blueprint head tags before the html leaves the edge.

interface Env {
  VITE_SUPABASE_URL?: string;
  VITE_SUPABASE_KEY?: string;
}

interface Context {
  request: Request;
  params: { blueprintId: string };
  env: Env;
  next: () => Promise<Response>;
}

interface Blueprint {
  id: string;
  title: string | null;
  description: string | null;
  image_url: string | null;
  user_handle: string | null;
  created_at: string | null;
  updated_at: string | null;
}

interface HeadElement {
  remove: () => void;
  append: (content: string, options: { html: boolean }) => void;
}

declare const HTMLRewriter: new () => {
  on: (
    selector: string,
    handlers: { element: (element: HeadElement) => void }
  ) => InstanceType<typeof HTMLRewriter>;
  transform: (response: Response) => Response;
};

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const escapeHtml = (value: string) =>
  value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");

// descriptions are markdown; keep a short plain-text summary
const summarize = (markdown: string, max = 160) => {
  const text = markdown
    .replaceAll(/!\[[^\]]*\]\([^)]*\)/g, "")
    .replaceAll(/\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replaceAll(/[#>*_`~|-]+/g, " ")
    .replaceAll(/\s+/g, " ")
    .trim();
  return text.length > max ? `${text.slice(0, max - 1).trimEnd()}…` : text;
};

const fetchBlueprint = async (env: Env, id: string) => {
  const res = await fetch(
    `${env.VITE_SUPABASE_URL}/rest/v1/blueprint_details?id=eq.${id}&is_public=eq.true&select=id,title,description,image_url,user_handle,created_at,updated_at`,
    {
      headers: {
        apikey: env.VITE_SUPABASE_KEY!,
        Authorization: `Bearer ${env.VITE_SUPABASE_KEY}`,
      },
      signal: AbortSignal.timeout(3000),
    }
  );
  if (!res.ok) {
    return null;
  }
  const rows: Blueprint[] = await res.json();
  return rows[0] ?? null;
};

const renderHead = (blueprint: Blueprint) => {
  const url = `https://fprints.xyz/blueprint/${blueprint.id}`;
  const title = `${blueprint.title} | Fprints`;
  const by = blueprint.user_handle ? ` by ${blueprint.user_handle}` : "";
  const description =
    summarize(blueprint.description ?? "") ||
    `Factorio blueprint: ${blueprint.title}${by}`;
  const structuredData = {
    "@context": "https://schema.org",
    "@type": "CreativeWork",
    name: blueprint.title,
    description,
    image: blueprint.image_url,
    url,
    dateCreated: blueprint.created_at,
    dateModified: blueprint.updated_at,
    author: { "@type": "Person", name: blueprint.user_handle },
  };

  const meta = (attribute: string, key: string, content: string) =>
    `<meta data-rh="true" ${attribute}="${key}" content="${escapeHtml(content)}" />`;

  return [
    `<title>${escapeHtml(title)}</title>`,
    meta("name", "description", description),
    meta("property", "og:title", title),
    meta("property", "og:description", description),
    meta("property", "og:image", blueprint.image_url ?? ""),
    meta("property", "og:url", url),
    meta("property", "og:site_name", "Fprints"),
    meta("property", "og:type", "article"),
    meta("name", "twitter:card", "summary_large_image"),
    `<link data-rh="true" rel="canonical" href="${url}" />`,
    `<script data-rh="true" type="application/ld+json">${JSON.stringify(structuredData).replaceAll("<", "\\u003c")}</script>`,
  ].join("\n");
};

export const onRequestGet = async ({ params, env, next }: Context) => {
  const response = await next();
  const { blueprintId } = params;

  if (
    !UUID.test(blueprintId) ||
    !env.VITE_SUPABASE_URL ||
    !env.VITE_SUPABASE_KEY ||
    !response.headers.get("content-type")?.includes("text/html")
  ) {
    return response;
  }

  let blueprint: Blueprint | null = null;
  try {
    blueprint = await fetchBlueprint(env, blueprintId);
  } catch {
    // supabase down or slow: fall back to the plain spa shell
  }
  if (!blueprint?.title) {
    return response;
  }

  const head = renderHead(blueprint);
  const removeElement = {
    element: (element: HeadElement) => {
      element.remove();
    },
  };

  return new HTMLRewriter()
    .on("head > title", removeElement)
    .on('head > meta[name="description"]', removeElement)
    .on('head > meta[property^="og:"]', removeElement)
    .on('head > meta[name^="twitter:"]', removeElement)
    .on('head > link[rel="canonical"]', removeElement)
    .on("head", {
      element: (element) => {
        element.append(head, { html: true });
      },
    })
    .transform(response);
};

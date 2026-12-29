import fs from "node:fs";
import path from "node:path";

const SITE_URL = "https://fprints.xyz";
const PAGE_SIZE = 1000;

interface SitemapEntry {
  loc: string;
  lastmod: string;
}

// tsx doesn't load .env on its own; on Cloudflare Pages the vars come from the build env
try {
  process.loadEnvFile(".env");
} catch {
  // no local .env
}

const fetchPublicBlueprints = async (): Promise<SitemapEntry[]> => {
  const url = process.env.VITE_SUPABASE_URL;
  const key = process.env.VITE_SUPABASE_KEY;
  if (!url || !key) {
    console.warn("! VITE_SUPABASE_URL/KEY missing, sitemap has no blueprints");
    return [];
  }

  const entries: SitemapEntry[] = [];
  for (let from = 0; ; from += PAGE_SIZE) {
    const res = await fetch(
      `${url}/rest/v1/blueprints?select=id,updated_at&is_public=eq.true&order=created_at.desc`,
      {
        headers: {
          apikey: key,
          Authorization: `Bearer ${key}`,
          Range: `${from}-${from + PAGE_SIZE - 1}`,
        },
      }
    );
    if (!res.ok) {
      throw new Error(`${res.status} ${await res.text()}`);
    }
    const rows: { id: string; updated_at: string }[] = await res.json();
    entries.push(
      ...rows.map((row) => ({
        loc: `${SITE_URL}/blueprint/${row.id}`,
        lastmod: new Date(row.updated_at).toISOString(),
      }))
    );
    if (rows.length < PAGE_SIZE) {
      return entries;
    }
  }
};

async function generateSitemap() {
  let blueprints: SitemapEntry[] = [];
  try {
    blueprints = await fetchPublicBlueprints();
  } catch (error) {
    // never fail the build over the sitemap
    console.warn("! Failed to fetch blueprints for sitemap:", error);
  }

  const entries: SitemapEntry[] = [
    {
      loc: `${SITE_URL}/`,
      lastmod: blueprints[0]?.lastmod ?? new Date().toISOString(),
    },
    ...blueprints,
  ];

  const sitemap = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${entries
  .map(
    (entry) => `  <url>
    <loc>${entry.loc}</loc>
    <lastmod>${entry.lastmod}</lastmod>
  </url>`
  )
  .join("\n")}
</urlset>
`;

  const publicDir = path.join(process.cwd(), "public");
  if (!fs.existsSync(publicDir)) {
    fs.mkdirSync(publicDir, { recursive: true });
  }

  fs.writeFileSync(path.join(publicDir, "sitemap.xml"), sitemap);
  console.log(`✓ Generated sitemap.xml with ${entries.length} urls`);
}

generateSitemap();

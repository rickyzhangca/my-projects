// The import functions fetch pages for the browser. Each may reach only the
// sites it was made for, or anyone could use it as an open proxy.

const FACTORIO_BIN_POST = /^\/post\/[\w-]+(\/[\w-]+)*$/;
const FACTORIO_SCHOOL_ID = /^[\w-]+$/;
const MAX_REDIRECTS = 3;

function parseHttps(value: unknown): URL | null {
  if (typeof value !== "string" || !URL.canParse(value)) return null;
  const url = new URL(value);
  const plain = !url.username && !url.password && !url.port;
  return url.protocol === "https:" && plain ? url : null;
}

/** A page of factoriobin.com or of one of its subdomains, else null. */
export function factorioBinUrl(value: unknown): URL | null {
  const url = parseHttps(value);
  if (!url) return null;
  const { hostname } = url;
  const allowed =
    hostname === "factoriobin.com" || hostname.endsWith(".factoriobin.com");
  return allowed ? url : null;
}

/** The address of a FactorioBin post, without query or trailing slash. */
export function factorioBinPost(value: unknown): string | null {
  const url = factorioBinUrl(value);
  if (url?.hostname !== "factoriobin.com") return null;
  const path = url.pathname.replace(/\/$/, "");
  return FACTORIO_BIN_POST.test(path) ? `${url.origin}${path}` : null;
}

export function isFactorioSchoolId(value: unknown): value is string {
  return typeof value === "string" && FACTORIO_SCHOOL_ID.test(value);
}

/** Fetches from FactorioBin, checking the address again at every redirect. */
export async function fetchFactorioBin(start: string): Promise<Response> {
  let url = factorioBinUrl(start);
  for (let hop = 0; url && hop <= MAX_REDIRECTS; hop += 1) {
    const response = await fetch(url, { redirect: "manual" });
    const location = response.headers.get("location");
    if (response.status < 300 || response.status >= 400 || !location) {
      return response;
    }
    await response.body?.cancel();
    url = URL.canParse(location, url)
      ? factorioBinUrl(new URL(location, url).href)
      : null;
  }
  throw new Error("URL not allowed");
}

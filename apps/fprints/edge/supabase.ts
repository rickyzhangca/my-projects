export interface Env {
  ASSETS: { fetch: (request: Request | URL) => Promise<Response> };
  VITE_SUPABASE_URL?: string;
  VITE_SUPABASE_KEY?: string;
}

export interface Context {
  request: Request;
  params: Record<string, string>;
  env: Env;
  next: () => Promise<Response>;
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/iu;
export const isId = (value: string) => UUID.test(value);

/** Public rows of a table or view; throws when Supabase is down, slow or not set up. */
export const readRows = async <Row>(
  env: Omit<Env, "ASSETS">,
  query: string
) => {
  const { VITE_SUPABASE_URL: url, VITE_SUPABASE_KEY: key } = env;
  if (url === undefined || key === undefined) {
    throw new Error("VITE_SUPABASE_URL or VITE_SUPABASE_KEY is missing");
  }
  const response = await fetch(`${url}/rest/v1/${query}`, {
    headers: { apikey: key, Authorization: `Bearer ${key}` },
    signal: AbortSignal.timeout(3000),
  });
  if (!response.ok) {
    throw new Error(`Supabase answered ${response.status}`);
  }
  return (await response.json()) as Row[];
};

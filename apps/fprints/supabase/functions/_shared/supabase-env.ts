function keyFromJsonEnv(
  envName: string,
  preferredName = 'default'
): string | undefined {
  const raw = Deno.env.get(envName)
  if (!raw) return undefined
  try {
    const keys = JSON.parse(raw) as Record<string, string>
    return keys[preferredName] ?? Object.values(keys)[0]
  } catch {
    return undefined
  }
}

/** Publishable (or legacy anon JWT) for user-scoped Supabase clients in Edge Functions. */
export function getPublishableKey(): string {
  return (
    keyFromJsonEnv('SUPABASE_PUBLISHABLE_KEYS') ??
    Deno.env.get('SUPABASE_ANON_KEY') ??
    ''
  )
}

/** Secret (or legacy service_role JWT) for admin Supabase clients in Edge Functions. */
export function getSecretKey(): string {
  return (
    keyFromJsonEnv('SUPABASE_SECRET_KEYS') ??
    Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ??
    ''
  )
}

// Deletes one of the caller's blueprints and, when no other blueprint shows it,
// the image it had. The image is taken from the deleted row, never from the
// request, so nobody can delete another user's image.
import { serve } from 'https://deno.land/std@0.168.0/http/server.ts'
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'
import 'jsr:@supabase/functions-js/edge-runtime.d.ts'
import { corsHeaders, handleCors } from '../_shared/cors.ts'
import { getPublishableKey, getSecretKey } from '../_shared/supabase-env.ts'
import { uploadedImageName } from '../_shared/uploaded-image.ts'

const SUPABASE_URL = Deno.env.get('SUPABASE_URL') ?? ''
const BUNNY_API_KEY = Deno.env.get('BUNNY_API_KEY') ?? ''
const BUNNY_STORAGE_ZONE = Deno.env.get('BUNNY_STORAGE_ZONE') ?? ''
const BUNNY_STORAGE_REGION = Deno.env.get('BUNNY_STORAGE_REGION') ?? ''
const BUNNY_STORAGE_FOLDER = Deno.env.get('BUNNY_STORAGE_FOLDER') ?? ''

const noSession = { auth: { autoRefreshToken: false, persistSession: false } }

const reply = (status: number, body: Record<string, unknown>) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json', ...corsHeaders },
  })

/** Deletes the image unless a blueprint, anyone's, still uses it. */
async function deleteUnusedImage(imageUrl: string): Promise<boolean> {
  const name = uploadedImageName(imageUrl, BUNNY_STORAGE_ZONE, BUNNY_STORAGE_FOLDER)
  if (!name) return false

  // The secret key sees private blueprints too.
  const admin = createClient(SUPABASE_URL, getSecretKey(), noSession)
  const { count, error } = await admin
    .from('blueprints')
    .select('id', { count: 'exact', head: true })
    .eq('image_url', imageUrl)
  if (error || count !== 0) return false

  const response = await fetch(
    `https://${BUNNY_STORAGE_REGION}.storage.bunnycdn.com/${BUNNY_STORAGE_ZONE}/${BUNNY_STORAGE_FOLDER}/${name}`,
    { method: 'DELETE', headers: { AccessKey: BUNNY_API_KEY } }
  )
  return response.ok
}

serve(async (req: Request) => {
  const corsResponse = handleCors(req)
  if (corsResponse) return corsResponse

  try {
    const authorization = req.headers.get('Authorization') ?? ''
    const client = createClient(SUPABASE_URL, getPublishableKey(), {
      ...noSession,
      global: { headers: { Authorization: authorization } },
    })
    const { data: { user }, error: authError } = await client.auth.getUser(
      authorization.replace('Bearer ', '')
    )
    if (authError || !user) {
      return reply(401, { success: false, error: 'Unauthorized' })
    }

    const { blueprintId } = await req.json()
    if (typeof blueprintId !== 'string') {
      return reply(400, { success: false, error: 'Blueprint ID is required' })
    }

    const { data: deleted, error } = await client
      .from('blueprints')
      .delete()
      .eq('id', blueprintId)
      .eq('user_id', user.id)
      .select('image_url')
    if (error) throw error
    if (!deleted?.length) {
      return reply(404, { success: false, error: 'Blueprint not found' })
    }

    // The blueprint is gone either way: a leftover image is only logged.
    const imageDeleted = await deleteUnusedImage(deleted[0].image_url).catch(
      (imageError: unknown) => {
        console.error('Failed to delete image:', imageError)
        return false
      }
    )
    return reply(200, { success: true, imageDeleted })
  } catch (error) {
    console.error(error)
    return reply(500, { success: false, error: 'Failed to delete blueprint' })
  }
})

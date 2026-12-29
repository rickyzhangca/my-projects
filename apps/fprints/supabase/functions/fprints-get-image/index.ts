// Fetches a FactorioBin render for the browser, which can't read it across origins.
import { serve } from 'https://deno.land/std@0.168.0/http/server.ts'
import { fetchFactorioBin } from '../_shared/allowed-url.ts'
import { corsHeaders, handleCors } from '../_shared/cors.ts'

const IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp']

serve(async (req: Request) => {
  const corsResponse = handleCors(req)
  if (corsResponse) return corsResponse

  try {
    const { url } = await req.json()
    const image = await fetchFactorioBin(url)
    const type = image.headers.get('content-type')?.split(';')[0] ?? ''
    if (!image.ok || !IMAGE_TYPES.includes(type)) {
      throw new Error('Failed to fetch image')
    }

    // supabase-js reads only application/octet-stream as binary, so the
    // image's own type goes in a header of its own.
    return new Response(image.body, {
      headers: {
        ...corsHeaders,
        'Content-Type': 'application/octet-stream',
        'X-Image-Type': type,
        'Access-Control-Expose-Headers': 'X-Image-Type',
        'Cache-Control': 'public, max-age=31536000',
      },
    })
  } catch (error) {
    return new Response(
      JSON.stringify({ success: false, error: error.message }),
      {
        status: 400,
        headers: { 'Content-Type': 'application/json', ...corsHeaders },
      }
    )
  }
})

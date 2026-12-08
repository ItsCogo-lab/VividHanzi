// Supabase Edge Function (Deno). Fills Vietnamese meanings through an
// OpenAI-compatible provider chosen by an admin. Keys live in function secrets.
import { createClient } from 'npm:@supabase/supabase-js@2'
import { isAllowedKeySecret, parseAiFillRequest } from './request.ts'
import { buildChatRequest, parseChatReply } from './provider.ts'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}

const respond = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, 'Content-Type': 'application/json' } })

Deno.serve(async (request: Request) => {
  if (request.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders })
  if (request.method !== 'POST') return respond(405, { error: 'method_not_allowed' })

  const authorization = request.headers.get('Authorization') ?? ''
  const url = Deno.env.get('SUPABASE_URL') ?? ''
  const caller = createClient(url, Deno.env.get('SUPABASE_ANON_KEY') ?? '', {
    global: { headers: { Authorization: authorization } },
    auth: { persistSession: false },
  })

  const { data: allowed, error: roleError } = await caller.rpc('is_teacher_or_admin')
  if (roleError || allowed !== true) return respond(403, { error: 'forbidden' })
  const { data: userData } = await caller.auth.getUser()
  const userId = userData.user?.id // only the verified token decides who is billed
  if (!userId) return respond(403, { error: 'forbidden' })

  let body: unknown = null
  try {
    body = await request.json()
  } catch {
    // leave null: rejected as bad_request below
  }
  const parsed = parseAiFillRequest(body)
  if (!parsed.ok) return respond(parsed.status, { error: parsed.error })

  const admin = createClient(url, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '', {
    auth: { persistSession: false },
  })

  const configured = Number(Deno.env.get('AI_DAILY_LIMIT') ?? 50)
  const limit = Number.isFinite(configured) && configured >= 0 ? configured : 50 // fail closed on bad values
  const { data: used, error: usedError } = await admin.rpc('ai_calls_today', { p_user: userId })
  if (usedError) return respond(500, { error: 'server_error' })
  if (Number(used) >= limit) return respond(429, { error: 'daily_limit' })

  const { data: provider, error: providerError } = await admin
    .from('ai_providers')
    .select('base_url, model, key_secret')
    .eq('is_active', true)
    .maybeSingle()
  if (providerError) return respond(500, { error: 'server_error' })
  if (!provider) return respond(409, { error: 'no_provider' })

  const key = isAllowedKeySecret(provider.key_secret) ? Deno.env.get(provider.key_secret) : undefined
  if (!key) return respond(500, { error: 'missing_key' })

  let reply: unknown
  try {
    const res = await fetch(`${String(provider.base_url).replace(/\/$/, '')}/chat/completions`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${key}` },
      body: JSON.stringify(buildChatRequest(parsed.kind, parsed.items, provider.model)),
      signal: AbortSignal.timeout(60000),
    })
    if (!res.ok) return respond(502, { error: 'provider_error' })
    reply = await res.json()
  } catch {
    return respond(502, { error: 'provider_error' })
  }

  const items = parseChatReply(reply, new Set(parsed.items.map((i) => i.id)))
  if (!items) return respond(502, { error: 'provider_error' })

  const { error: recordError } = await admin.rpc('record_ai_call', { p_user: userId })
  if (recordError) console.error('record_ai_call failed', recordError.code)
  return respond(200, { items })
})

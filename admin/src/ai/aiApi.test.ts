import { describe, expect, it } from 'vitest'
import { createFakeSupabase } from '../test/fakeSupabase.ts'
import { AiFillError, callAiFill, deleteAiProvider, saveAiProvider, setActiveAiProvider } from './aiApi.ts'

const items = [{ id: 'a', zh: '我' }]

function failing(response: Response | null) {
  const fake = createFakeSupabase()
  const error = Object.assign(new Error('x'), response ? { context: response } : { name: 'FunctionsFetchError' })
  fake.functions.invoke = (async () => ({ data: null, error })) as typeof fake.functions.invoke
  return fake
}

describe('callAiFill', () => {
  it('sends kind and items and returns the results', async () => {
    const fake = createFakeSupabase({ functions: { 'ai-fill': () => ({ data: { items: [{ id: 'a', vi: 'tôi' }] } }) } })
    expect(await callAiFill(fake, 'reading', items)).toEqual([{ id: 'a', vi: 'tôi' }])
    expect(fake.calls).toEqual([{ type: 'invoke', name: 'ai-fill', args: { kind: 'reading', items } }])
  })

  it.each([['daily_limit', 429], ['no_provider', 409], ['missing_key', 500], ['provider_error', 502], ['server_error', 500]])(
    'maps the %s body to an AiFillError',
    async (code, status) => {
      const fake = failing(new Response(JSON.stringify({ error: code }), { status }))
      await expect(callAiFill(fake, 'reading', items)).rejects.toMatchObject({ name: 'AiFillError', code })
    },
  )

  it('reports a failed fetch as network', async () => {
    await expect(callAiFill(failing(null), 'topic_set', items)).rejects.toBeInstanceOf(AiFillError)
    await expect(callAiFill(failing(null), 'topic_set', items)).rejects.toMatchObject({ code: 'network' })
  })
})

describe('provider writes', () => {
  it('inserts without id, updates with id, deletes and activates', async () => {
    const log: string[] = []
    const table = {
      insert: async (v: unknown) => (log.push(`insert ${JSON.stringify(v)}`), { error: null }),
      update: (v: unknown) => ({ eq: async (c: string, id: string) => (log.push(`update ${JSON.stringify(v)} ${c}=${id}`), { error: null }) }),
      delete: () => ({ eq: async (c: string, id: string) => (log.push(`delete ${c}=${id}`), { error: null }) }),
    }
    const fake = createFakeSupabase({ rpc: { set_active_ai_provider: () => ({ data: null }) } })
    fake.from = (() => table) as unknown as typeof fake.from
    const f = { name: 'n', base_url: 'u', model: 'm', key_secret: 'AI_KEY_X' }
    await saveAiProvider(fake, f)
    await saveAiProvider(fake, { ...f, id: '1' })
    await deleteAiProvider(fake, '1')
    await setActiveAiProvider(fake, '1')
    expect(log).toEqual([`insert ${JSON.stringify(f)}`, `update ${JSON.stringify(f)} id=1`, 'delete id=1'])
    expect(fake.calls).toEqual([{ type: 'rpc', name: 'set_active_ai_provider', args: { p_id: '1' } }])
  })
})

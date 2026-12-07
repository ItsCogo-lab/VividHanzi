import { renderHook, waitFor } from '@testing-library/react'
import type { ReactNode } from 'react'
import { describe, expect, it, vi } from 'vitest'
import type { DictionaryCache } from '../../../../src/features/dictionary/runtime/dictionaryCache.ts'
import { RuntimeSourcesProvider } from '../../../../src/features/dictionary/runtime/RuntimeSourcesProvider.tsx'
import { useTatoebaExamples } from './useTatoebaExamples.ts'

const exampleSet = {
  source: 'Tatoeba',
  license: 'CC BY 2.0 FR',
  exportDate: '2026-09-26',
  sentences: [
    { tatoebaId: 1, zh: '我吃了。', author: 'tom', en: 'I ate.', translationTatoebaId: 2, words: [] },
    { tatoebaId: 3, zh: '你好。', author: 'ann', en: 'Hello.', translationTatoebaId: 4, words: [] },
  ],
}
const emptySet = { ...exampleSet, sentences: [] }

function wrapperFor(fetchFn: typeof fetch) {
  const cache = {} as DictionaryCache
  return ({ children }: { children: ReactNode }) => (
    <RuntimeSourcesProvider cache={cache} fetchFn={fetchFn}>
      {children}
    </RuntimeSourcesProvider>
  )
}

const jsonFetch = (handler: (url: string) => unknown | null) =>
  vi.fn(async (input: RequestInfo | URL) => {
    const body = handler(String(input))
    return body === null ? new Response('no', { status: 404 }) : Response.json(body)
  }) as unknown as typeof fetch

describe('useTatoebaExamples', () => {
  it('is idle without words and does not fetch', () => {
    const fetchFn = jsonFetch(() => emptySet)
    const { result } = renderHook(() => useTatoebaExamples([]), { wrapper: wrapperFor(fetchFn) })
    expect(result.current).toEqual({ status: 'idle', candidates: [] })
    expect(fetchFn).not.toHaveBeenCalled()
  })

  it('loads the sets and returns candidates for the word', async () => {
    const fetchFn = jsonFetch((url) => (url.endsWith('examples/hsk1.json') ? exampleSet : emptySet))
    const { result } = renderHook(() => useTatoebaExamples(['了']), { wrapper: wrapperFor(fetchFn) })
    expect(result.current.status).toBe('loading')
    await waitFor(() => expect(result.current.status).toBe('ready'))
    expect(result.current.candidates).toEqual([{ tatoebaId: 1, zh: '我吃了。', en: 'I ate.', author: 'tom' }])
    expect(fetchFn).toHaveBeenCalledTimes(4)
  })

  it('reports an error when a set cannot be loaded', async () => {
    const fetchFn = jsonFetch((url) => (url.endsWith('hsk3.json') ? null : emptySet))
    const { result } = renderHook(() => useTatoebaExamples(['了']), { wrapper: wrapperFor(fetchFn) })
    await waitFor(() => expect(result.current.status).toBe('error'))
  })
})

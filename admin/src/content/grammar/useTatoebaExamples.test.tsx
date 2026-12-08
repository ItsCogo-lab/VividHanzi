import { act, renderHook, waitFor } from '@testing-library/react'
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
    expect(result.current).toMatchObject({ status: 'idle', candidates: [], missingLevels: [] })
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

  it('keeps the sets that loaded and names the levels that did not', async () => {
    const fetchFn = jsonFetch((url) => (url.endsWith('hsk1.json') ? exampleSet : url.endsWith('hsk3.json') ? null : emptySet))
    const { result } = renderHook(() => useTatoebaExamples(['了']), { wrapper: wrapperFor(fetchFn) })
    await waitFor(() => expect(result.current.status).toBe('ready'))
    expect(result.current.candidates.map((c) => c.tatoebaId)).toEqual([1])
    expect(result.current.missingLevels).toEqual([3])
  })

  it('reports an error when no set can be loaded', async () => {
    const fetchFn = jsonFetch(() => null)
    const { result } = renderHook(() => useTatoebaExamples(['了']), { wrapper: wrapperFor(fetchFn) })
    await waitFor(() => expect(result.current.status).toBe('error'))
    expect(result.current.missingLevels).toEqual([1, 2, 3, 4])
  })

  it('retries only the levels that failed', async () => {
    let hsk3Fails = true
    const fetchFn = jsonFetch((url) => {
      if (url.endsWith('hsk3.json')) return hsk3Fails ? null : exampleSet
      return emptySet
    })
    const { result } = renderHook(() => useTatoebaExamples(['了']), { wrapper: wrapperFor(fetchFn) })
    await waitFor(() => expect(result.current.missingLevels).toEqual([3]))
    expect(result.current.candidates).toEqual([])

    hsk3Fails = false
    act(() => result.current.retry())
    await waitFor(() => expect(result.current.status).toBe('ready'))
    expect(result.current.missingLevels).toEqual([])
    expect(result.current.candidates.map((c) => c.tatoebaId)).toEqual([1])
    expect(fetchFn).toHaveBeenCalledTimes(5)
  })
})

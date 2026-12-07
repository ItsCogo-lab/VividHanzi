import { render, screen, waitFor } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { RuntimeSourcesProvider } from '../dictionary/runtime/RuntimeSourcesProvider.tsx'
import { createMemoryCache } from '../dictionary/runtime/dictionaryCache.ts'
import { createFakeFetch, jsonResponse } from '../../test/fakeFetch.ts'
import { ContentProvider } from './ContentProvider.tsx'
import { usePublishedContent } from './contentContext.ts'
import type { PublishedContent } from './types.ts'

const config = { url: 'https://x.supabase.co', publishableKey: 'pk' }

function Probe() {
  const { items, status } = usePublishedContent()
  return (
    <p>
      {status}:{items.map((i) => i.slug).join(',')}
    </p>
  )
}

const cached: PublishedContent = {
  contentId: 'a',
  kind: 'topic_set',
  slug: 'cached',
  version: 1,
  data: {},
  retired: false,
}

describe('ContentProvider', () => {
  it('with config null shows nothing and never calls fetch', async () => {
    const fetchFn = vi.fn() as unknown as typeof fetch
    render(
      <RuntimeSourcesProvider cache={createMemoryCache()} fetchFn={fetchFn}>
        <ContentProvider config={null}>
          <Probe />
        </ContentProvider>
      </RuntimeSourcesProvider>,
    )
    expect(await screen.findByText('ready:')).toBeInTheDocument()
    expect(fetchFn).not.toHaveBeenCalled()
  })

  it('downloads published content', async () => {
    const fake = createFakeFetch([
      [/select=content_id,kind/, jsonResponse([{ content_id: 'a', kind: 'topic_set', slug: 'food', version: 1 }])],
      [/select=content_id,data/, jsonResponse([{ content_id: 'a', data: { x: 1 } }])],
    ])
    render(
      <RuntimeSourcesProvider cache={createMemoryCache()} fetchFn={fake.fetch}>
        <ContentProvider config={config}>
          <Probe />
        </ContentProvider>
      </RuntimeSourcesProvider>,
    )
    expect(await screen.findByText('ready:food')).toBeInTheDocument()
  })

  it('keeps cached content when the fetch fails', async () => {
    const cache = createMemoryCache()
    await cache.set({
      key: 'content:manifest',
      data: [cached],
      fetchedAt: 1,
      source: 'vividhanzi-content-v1',
    })
    render(
      <RuntimeSourcesProvider cache={cache} fetchFn={createFakeFetch().fetch}>
        <ContentProvider config={config}>
          <Probe />
        </ContentProvider>
      </RuntimeSourcesProvider>,
    )
    await waitFor(() => expect(screen.getByText('ready:cached')).toBeInTheDocument())
  })
})

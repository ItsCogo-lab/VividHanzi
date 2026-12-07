import { screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { AppRoutes } from '../../../app/AppRoutes.tsx'
import { createFakeFetch, jsonResponse } from '../../../test/fakeFetch.ts'
import { renderWithProviders } from '../../../test/renderWithProviders.tsx'

const config = { url: 'https://x.supabase.co', publishableKey: 'k' }

function publishedFetch(slug: string, content: unknown) {
  return createFakeFetch([
    [/select=content_id,kind/, jsonResponse([{ content_id: 'c1', kind: 'grammar', slug, version: 1 }])],
    [/select=content_id,data/, jsonResponse([{ content_id: 'c1', data: content }])],
  ]).fetch
}

const note = (extra: Record<string, unknown> = {}) => ({
  word: '的',
  pinyin: 'de',
  title: { vi: 'Sở hữu với 的' },
  pattern: 'Danh từ + 的 + Danh từ',
  explanation: { vi: 'Giải thích tiếng Việt' },
  examples: [{ zh: '这是老师写的。', translation: { vi: 'Đây là do thầy viết.' } }],
  reference: null,
  ...extra,
})

describe('GrammarNotes with published content', () => {
  it('shows the published note instead of the bundled one with the same id', async () => {
    renderWithProviders(<AppRoutes />, {
      path: '/characters/的',
      contentConfig: config,
      fetchFn: publishedFetch('de-possession', note()),
    })
    expect(await screen.findByRole('heading', { name: 'Sở hữu với 的' })).toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: 'Possession with 的' })).not.toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Describing nouns with 的' })).toBeInTheDocument()
  })

  it('an own example has its translation and no Tatoeba link; no reference means no Learn more', async () => {
    renderWithProviders(<AppRoutes />, {
      path: '/characters/的',
      contentConfig: config,
      fetchFn: publishedFetch('new-de', note()),
    })
    const heading = await screen.findByRole('heading', { name: 'Sở hữu với 的' })
    const card = heading.closest('article') as HTMLElement
    expect(card).toHaveTextContent('Đây là do thầy viết.')
    expect(card.querySelector('a[href*="tatoeba.org"]')).toBeNull()
    expect(card).not.toHaveTextContent('Learn more')
    // Bundled notes still show their credits and links.
    const bundledCard = screen.getByRole('heading', { name: 'Describing nouns with 的' }).closest('article')
    expect(bundledCard).toHaveTextContent('Learn more')
    expect(bundledCard?.querySelector('a[href*="tatoeba.org"]')).not.toBeNull()
  })

  it('names the Grammar Wiki only for its own links', async () => {
    renderWithProviders(<AppRoutes />, {
      path: '/characters/的',
      contentConfig: config,
      fetchFn: publishedFetch(
        'other-ref',
        note({ reference: { title: 'Somewhere', url: 'https://example.com/de' } }),
      ),
    })
    const card = (await screen.findByRole('heading', { name: 'Sở hữu với 的' })).closest('article') as HTMLElement
    expect(card).toHaveTextContent('Learn more: Somewhere')
    expect(card).not.toHaveTextContent('Chinese Grammar Wiki')
    const bundled = screen.getByRole('heading', { name: 'Describing nouns with 的' }).closest('article')
    expect(bundled).toHaveTextContent('Chinese Grammar Wiki')
  })

  it('without Supabase the bundled notes still show', () => {
    renderWithProviders(<AppRoutes />, { path: '/characters/的' })
    expect(screen.getByRole('heading', { name: 'Possession with 的' })).toBeInTheDocument()
  })
})

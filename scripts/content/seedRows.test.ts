import { describe, expect, it } from 'vitest'
import { topicDefinitions } from '../../src/data/topics.ts'
import { buildTopicSeedRows } from './seedRows.ts'

describe('buildTopicSeedRows', () => {
  const rows = buildTopicSeedRows(topicDefinitions, 'admin-1')
  const first = rows[0]!
  const firstTopic = topicDefinitions[0]!

  it('builds one row per topic', () => {
    expect(rows).toHaveLength(topicDefinitions.length)
    expect(rows).toHaveLength(17)
  })

  it('uses the topic id as slug and marks the content published', () => {
    expect(first.content).toMatchObject({
      kind: 'topic_set',
      slug: firstTopic.id,
      status: 'published',
      source: 'VividHanzi (bộ có sẵn)',
      source_confirmed: true,
      author_id: 'admin-1',
      updated_by: 'admin-1',
    })
  })

  it('prefixes item ids and keeps the English text with an empty vi', () => {
    const draft = first.content.draft
    expect(draft.itemIds).toEqual(firstTopic.words.map((w) => `word:${w}`))
    expect(draft.name).toEqual({ vi: '', en: firstTopic.name })
    expect(draft.description).toEqual({ vi: '', en: firstTopic.description })
    expect(draft.icon).toBe(firstTopic.icon)
    expect(draft.meanings).toEqual({})
  })

  it('publishes version 1 with the draft as data', () => {
    expect(first.published).toMatchObject({ kind: 'topic_set', slug: firstTopic.id, version: 1, data: first.content.draft })
    expect(first.revision).toMatchObject({ version: 1, data: first.content.draft, published_by: 'admin-1' })
  })
})

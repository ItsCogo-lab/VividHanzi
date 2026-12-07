import { describe, expect, it } from 'vitest'
import { grammarPoints } from '../../src/data/grammar.ts'
import { parseGrammarContent } from '../../src/features/content/grammar.ts'
import { topicDefinitions } from '../../src/data/topics.ts'
import { buildGrammarSeedRows, buildTopicSeedRows, planSeedAction, SEED_SOURCE } from './seedRows.ts'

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

describe('planSeedAction', () => {
  const seeded = { source: SEED_SOURCE, hasPublished: true, hasRevision: true }
  it('adds when nothing exists', () => expect(planSeedAction(null)).toBe('add'))
  it('skips a fully seeded set', () => expect(planSeedAction(seeded)).toBe('skip'))
  it('repairs a seed row missing its published or revision row', () => {
    expect(planSeedAction({ ...seeded, hasPublished: false })).toBe('repair')
    expect(planSeedAction({ ...seeded, hasRevision: false })).toBe('repair')
  })
  it('never touches rows that are not from the seed', () => {
    expect(planSeedAction({ source: 'someone', hasPublished: false, hasRevision: false })).toBe('skip')
  })
})

describe('buildGrammarSeedRows', () => {
  const rows = buildGrammarSeedRows(grammarPoints, 'admin-1')
  const first = rows[0]!
  const point = grammarPoints[0]!

  it('builds one published row per grammar point', () => {
    expect(rows).toHaveLength(grammarPoints.length)
    expect(rows).toHaveLength(31)
    expect(first.content).toMatchObject({
      kind: 'grammar',
      slug: point.id,
      status: 'published',
      source: SEED_SOURCE,
      source_confirmed: true,
      author_id: 'admin-1',
      updated_by: 'admin-1',
    })
    expect(first.published).toMatchObject({ kind: 'grammar', slug: point.id, version: 1, data: first.content.draft })
    expect(first.revision).toMatchObject({ version: 1, data: first.content.draft, published_by: 'admin-1' })
  })

  it('keeps English text with an empty vi', () => {
    const draft = first.content.draft
    expect(draft.title).toEqual({ vi: '', en: point.title })
    expect(draft.explanation).toEqual({ vi: '', en: point.explanation })
    expect(draft.pattern).toBe(point.pattern)
    expect(draft.reference).toEqual(point.reference)
  })

  it('keeps the Tatoeba id and author on every example', () => {
    rows.forEach((row, i) => {
      const examples = row.content.draft.examples
      expect(examples).toHaveLength(grammarPoints[i]!.examples.length)
      examples.forEach((example, j) => {
        const source = grammarPoints[i]!.examples[j]!
        expect(example).toEqual({
          tatoebaId: source.tatoebaId,
          zh: source.zh,
          author: source.author,
          translation: { vi: '', en: source.en },
        })
      })
    })
  })

  it('produces content that parses', () => {
    for (const row of rows) expect(parseGrammarContent(row.content.draft)).not.toBeNull()
  })
})

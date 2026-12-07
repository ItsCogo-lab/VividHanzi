import type { GrammarPoint } from '../../src/features/grammar/types.ts'
import type { GrammarContent } from '../../src/features/content/grammar.ts'
import type { TopicDefinition } from '../../src/data/topics.ts'
import type { TopicSetContent } from '../../src/features/content/topicSet.ts'

export const SEED_SOURCE = 'VividHanzi (bộ có sẵn)'

export interface SeedRows<K extends string, D> {
  content: {
    kind: K
    slug: string
    draft: D
    status: 'published'
    source: string
    source_confirmed: true
    author_id: string
    updated_by: string
  }
  published: { kind: K; slug: string; data: D; version: 1 }
  revision: { version: 1; data: D; published_by: string }
}

export type TopicSeedRows = SeedRows<'topic_set', TopicSetContent>
export type GrammarSeedRows = SeedRows<'grammar', GrammarContent>

function seedRows<K extends string, D>(kind: K, slug: string, draft: D, authorId: string): SeedRows<K, D> {
  return {
    content: {
      kind,
      slug,
      draft,
      status: 'published',
      source: SEED_SOURCE,
      source_confirmed: true,
      author_id: authorId,
      updated_by: authorId,
    },
    published: { kind, slug, data: draft, version: 1 },
    revision: { version: 1, data: draft, published_by: authorId },
  }
}

/**
 * The rows to insert for each built-in topic. `content_id` and `published_at`
 * are added by the seed script (the id comes back from the `content` insert).
 * `vi` is left empty: a translator fills it in from the admin area; until then
 * the learner app falls back to the English text.
 */
export function buildTopicSeedRows(topics: readonly TopicDefinition[], authorId: string): TopicSeedRows[] {
  return topics.map((topic) => {
    const draft: TopicSetContent = {
      name: { vi: '', en: topic.name },
      description: { vi: '', en: topic.description },
      icon: topic.icon,
      itemIds: topic.words.map((word) => `word:${word}` as const),
      meanings: {},
    }
    return seedRows('topic_set', topic.id, draft, authorId)
  })
}

/** The rows for each built-in grammar note. Tatoeba examples keep their id, author and English text; `vi` starts empty. */
export function buildGrammarSeedRows(points: readonly GrammarPoint[], authorId: string): GrammarSeedRows[] {
  return points.map((point) => {
    const draft: GrammarContent = {
      word: point.word,
      pinyin: point.pinyin,
      alsoShownOn: [...(point.alsoShownOn ?? [])],
      title: { vi: '', en: point.title },
      pattern: point.pattern,
      explanation: { vi: '', en: point.explanation },
      examples: point.examples.map((example) => ({
        tatoebaId: example.tatoebaId,
        zh: example.zh,
        author: example.author,
        translation: { vi: '', en: example.en },
      })),
      reference: point.reference,
    }
    return seedRows('grammar', point.id, draft, authorId)
  })
}

/**
 * What to do for a slug. A content row from this seed that lacks its
 * published or version-1 revision row is a half-finished seed: complete it.
 * Anything else that exists (admin-created, edited, archived) is left alone.
 */
export function planSeedAction(
  existing: { source: string; hasPublished: boolean; hasRevision: boolean } | null,
): 'add' | 'repair' | 'skip' {
  if (!existing) return 'add'
  if (existing.source === SEED_SOURCE && (!existing.hasPublished || !existing.hasRevision)) return 'repair'
  return 'skip'
}

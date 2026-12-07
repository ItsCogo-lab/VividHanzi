import type { TopicDefinition } from '../../src/data/topics.ts'
import type { TopicSetContent } from '../../src/features/content/topicSet.ts'

export const SEED_SOURCE = 'VividHanzi (bộ có sẵn)'

export interface TopicSeedRows {
  content: {
    kind: 'topic_set'
    slug: string
    draft: TopicSetContent
    status: 'published'
    source: string
    source_confirmed: true
    author_id: string
    updated_by: string
  }
  published: { kind: 'topic_set'; slug: string; data: TopicSetContent; version: 1 }
  revision: { version: 1; data: TopicSetContent; published_by: string }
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
    return {
      content: {
        kind: 'topic_set',
        slug: topic.id,
        draft,
        status: 'published',
        source: SEED_SOURCE,
        source_confirmed: true,
        author_id: authorId,
        updated_by: authorId,
      },
      published: { kind: 'topic_set', slug: topic.id, data: draft, version: 1 },
      revision: { version: 1, data: draft, published_by: authorId },
    }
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

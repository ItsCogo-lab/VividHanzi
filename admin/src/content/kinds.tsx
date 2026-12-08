import type { ComponentType } from 'react'
import {
  emptyGrammar,
  parseGrammarContent,
  validateGrammar,
  type GrammarContent,
} from '../../../src/features/content/grammar.ts'
import {
  emptyReading,
  parseReadingContent,
  validateReading,
  type ReadingContent,
} from '../../../src/features/content/reading.ts'
import {
  emptyTopicSet,
  parseTopicSetContent,
  validateTopicSet,
  type TopicSetContent,
} from '../../../src/features/content/topicSet.ts'
import type { ContentKind } from '../../../src/features/content/types.ts'
import type { StudyItemId } from '../../../src/features/dictionary/studyItem.ts'
import { diffGrammar } from './grammar/grammarDiff.ts'
import { GrammarPreview } from './grammar/GrammarPreview.tsx'
import { diffReading } from './reading/readingDiff.ts'
import { ReadingPreview } from './reading/ReadingPreview.tsx'
import { diffTopicSet } from './topicSet/topicSetDiff.ts'
import { TopicSetPreview } from './topicSet/TopicSetPreview.tsx'

/** What the shared admin screens (review, routing) need to know about one kind of content. */
export interface ContentKindAdapter<T> {
  kind: ContentKind
  /** Structure only; `null` if the data is not this kind's shape. */
  parse(data: unknown): T | null
  empty(): T
  /** Dictionary items the content uses: loaded before it is validated. */
  itemIds(content: T): StudyItemId[]
  validate(content: T, hasItem: (id: StudyItemId) => boolean): { errors: string[]; warnings: string[] }
  /** Short Vietnamese labels of what the draft changes; `published` null = never published. */
  diff(published: T | null, draft: T): string[]
  Preview: ComponentType<{ slug: string; content: T }>
}

export const topicSetKind: ContentKindAdapter<TopicSetContent> = {
  kind: 'topic_set',
  parse: parseTopicSetContent,
  empty: emptyTopicSet,
  itemIds: (content) => content.itemIds,
  validate: validateTopicSet,
  diff: diffTopicSet,
  Preview: TopicSetPreview,
}

export const grammarKind: ContentKindAdapter<GrammarContent> = {
  kind: 'grammar',
  parse: parseGrammarContent,
  empty: emptyGrammar,
  itemIds: () => [],
  // Grammar notes reference no dictionary items
  validate: (content) => validateGrammar(content),
  diff: diffGrammar,
  Preview: GrammarPreview,
}

export const readingKind: ContentKindAdapter<ReadingContent> = {
  kind: 'reading',
  parse: parseReadingContent,
  empty: emptyReading,
  itemIds: () => [],
  // Readings reference no dictionary items
  validate: (content) => validateReading(content),
  diff: diffReading,
  Preview: ReadingPreview,
}

/**
 * The adapter for `kind`, or `null` if the admin can't handle it.
 *
 * The cast forgets `T`: every value an adapter's functions receive comes from
 * its own `parse`/`empty`, so they never see another kind's content.
 */
export function getKindAdapter(kind: ContentKind): ContentKindAdapter<unknown> | null {
  switch (kind) {
    case 'topic_set':
      return topicSetKind as ContentKindAdapter<unknown>
    case 'grammar':
      return grammarKind as ContentKindAdapter<unknown>
    case 'reading':
      return readingKind as ContentKindAdapter<unknown>
    case 'course':
      return null
  }
}

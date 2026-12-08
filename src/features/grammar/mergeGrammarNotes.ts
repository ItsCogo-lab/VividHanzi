import { parseGrammarContent, toGrammarNote } from '../content/grammar.ts'
import type { ContentLanguage, PublishedContent } from '../content/types.ts'
import type { GrammarNote } from './types.ts'

/**
 * Published notes replace bundled ones with the same id, in place; new ids go at the end.
 * A retired note (unpublished) never replaces a bundled one, and is not shown if it has none.
 */
export function mergeGrammarNotes(bundled: readonly GrammarNote[], published: readonly PublishedContent[],
  language: ContentLanguage,
): GrammarNote[] {
  const live = new Map<string, GrammarNote>()
  for (const item of published) {
    if (item.kind !== 'grammar' || item.retired) continue
    const content = parseGrammarContent(item.data)
    if (content) live.set(item.slug, toGrammarNote(item.slug, content, language))
  }
  if (live.size === 0) return [...bundled]
  const existing = new Set(bundled.map((note) => note.id))
  const merged = bundled.map((note) => live.get(note.id) ?? note)
  for (const [id, note] of live) if (!existing.has(id)) merged.push(note)
  return merged
}

import type { ExampleSet } from '../../../../src/features/dictionary/types.ts'

/** A Tatoeba sentence a teacher can pick as a grammar example (attribution fields kept as-is). */
export interface TatoebaCandidate {
  tatoebaId: number
  zh: string
  en: string
  author: string
}

/**
 * Sentences whose Chinese text contains at least one of `words`, without
 * duplicate ids, shortest first then by id, at most `limit`.
 */
export function findTatoebaExamples(
  sets: readonly ExampleSet[],
  words: readonly string[],
  limit: number,
): TatoebaCandidate[] {
  const needles = words.filter((word) => word !== '')
  if (needles.length === 0) return []
  const found = new Map<number, TatoebaCandidate>()
  for (const set of sets) {
    for (const { tatoebaId, zh, en, author } of set.sentences) {
      if (!found.has(tatoebaId) && needles.some((word) => zh.includes(word))) {
        found.set(tatoebaId, { tatoebaId, zh, en, author })
      }
    }
  }
  return [...found.values()]
    .sort((a, b) => a.zh.length - b.zh.length || a.tatoebaId - b.tatoebaId)
    .slice(0, limit)
}

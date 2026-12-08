import { pickLocalizedWithLanguage } from '../content/localized.ts'
import type { ContentLanguage } from '../content/types.ts'
import { getMeanings } from '../dictionary/dictionary.ts'
import { getStudyItemId, type StudyItem, type StudyItemId } from '../dictionary/studyItem.ts'
import type { SetMeaning, StudySet } from '../studySets/types.ts'

export interface ResolvedMeaning {
  text: string
  /** `set`: written for a set (teacher or learner); `dictionary`: CC-CEDICT. */
  source: 'set' | 'dictionary'
  /** The language of the text: `note` for a learner's own note (any language); the dictionary is English. */
  lang: 'vi' | 'en' | 'note'
}

export interface MeaningIndex {
  /** Every set by id, retired ones included (so the set itself can be studied). */
  sets: ReadonlyMap<string, StudySet>
  /** Sets consulted in a mixed session: non-retired topic sets, then custom sets. */
  order: readonly StudySet[]
}

export type MeaningContext = { language: ContentLanguage; setId: string | null }

export type MeaningResolver = (item: StudyItem) => ResolvedMeaning

export function buildMeaningIndex(studySets: readonly StudySet[]): MeaningIndex {
  const topics = studySets.filter((set) => set.type === 'topic' && !set.retired)
  const customs = studySets.filter((set) => set.type === 'custom')
  return {
    sets: new Map(studySets.map((set) => [set.id, set])),
    order: [...topics, ...customs],
  }
}

function fromSet(
  set: StudySet | undefined,
  id: StudyItemId,
  language: ContentLanguage,
): { text: string; lang: ResolvedMeaning['lang'] } | null {
  if (!set || set.type === 'hsk') return null
  const meaning: SetMeaning | undefined = set.meanings?.[id]
  if (!meaning) return null
  if (meaning.kind === 'note') return meaning.text.trim() === '' ? null : { text: meaning.text, lang: 'note' }
  const picked = pickLocalizedWithLanguage(meaning.text, language)
  return picked ? { text: picked.text, lang: picked.language } : null
}

export const dictionaryMeanings: MeaningResolver = (item) => ({
  text: getMeanings(item.entry.meanings).join('; '),
  source: 'dictionary',
  lang: 'en',
})

export function resolveMeaning(item: StudyItem, context: MeaningContext, index: MeaningIndex): ResolvedMeaning {
  const id = getStudyItemId(item)
  const { language, setId } = context

  const own = setId === null ? null : fromSet(index.sets.get(setId), id, language)
  if (own) return { ...own, source: 'set' }

  for (const set of index.order) {
    const found = fromSet(set, id, language)
    if (found) return { ...found, source: 'set' }
  }
  return dictionaryMeanings(item)
}

/** The text written for a set, or undefined when the item shows its dictionary meaning (lists keep their own short form then). */
export function setMeaningOf(item: StudyItem, meanings: MeaningResolver): string | undefined {
  const resolved = meanings(item)
  return resolved.source === 'set' ? resolved.text : undefined
}

/** A resolver that remembers its answers per item. */
export function createMeaningResolver(context: MeaningContext, index: MeaningIndex): MeaningResolver {
  const cache = new Map<StudyItemId, ResolvedMeaning>()
  return (item) => {
    const id = getStudyItemId(item)
    const cached = cache.get(id)
    if (cached) return cached
    const resolved = resolveMeaning(item, context, index)
    cache.set(id, resolved)
    return resolved
  }
}

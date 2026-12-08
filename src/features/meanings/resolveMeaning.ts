import { pickLocalized } from '../content/localized.ts'
import type { ContentLanguage } from '../content/types.ts'
import { getMeanings } from '../dictionary/dictionary.ts'
import { getStudyItemId, type StudyItem, type StudyItemId } from '../dictionary/studyItem.ts'
import type { SetMeaning, StudySet } from '../studySets/types.ts'

export interface ResolvedMeaning {
  text: string
  /** `set`: written for a set (teacher or learner); `dictionary`: CC-CEDICT. */
  source: 'set' | 'dictionary'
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

function setMeaningText(meaning: SetMeaning | undefined, language: ContentLanguage): string {
  if (!meaning) return ''
  const text = meaning.kind === 'localized' ? pickLocalized(meaning.text, language) : meaning.text
  return text.trim() === '' ? '' : text
}

function fromSet(set: StudySet | undefined, id: StudyItemId, language: ContentLanguage): string {
  if (!set || set.type === 'hsk') return ''
  return setMeaningText(set.meanings?.[id], language)
}

export const dictionaryMeanings: MeaningResolver = (item) => ({
  text: getMeanings(item.entry.meanings).join('; '),
  source: 'dictionary',
})

export function resolveMeaning(item: StudyItem, context: MeaningContext, index: MeaningIndex): ResolvedMeaning {
  const id = getStudyItemId(item)
  const { language, setId } = context

  const own = setId === null ? '' : fromSet(index.sets.get(setId), id, language)
  if (own !== '') return { text: own, source: 'set' }

  for (const set of index.order) {
    const text = fromSet(set, id, language)
    if (text !== '') return { text, source: 'set' }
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

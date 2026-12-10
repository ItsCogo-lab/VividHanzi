import { describe, expect, it } from 'vitest'
import type { StudyItem, StudyItemId } from '../dictionary/studyItem.ts'
import type { SetMeaning, StudySet } from '../studySets/types.ts'
import { buildMeaningIndex, createMeaningResolver, dictionaryMeanings, resolveMeaning } from './resolveMeaning.ts'

const apple: StudyItem = {
  kind: 'word',
  entry: { id: '苹果', hanzi: '苹果', pinyin: 'píng guǒ', meanings: { en: ['apple', 'fruit'] } },
}
const id: StudyItemId = 'word:苹果'
const appleVi: StudyItem = { ...apple, entry: { ...apple.entry, meanings: { en: ['apple', 'fruit'], vi: ['quả táo', 'trái cây'] } } } as StudyItem

const loc = (vi: string, en?: string): SetMeaning => ({
  kind: 'localized',
  text: en === undefined ? { vi } : { vi, en },
})

function makeSet(setId: string, type: StudySet['type'], meaning?: SetMeaning, extra: Partial<StudySet> = {}): StudySet {
  return {
    id: setId,
    type,
    name: setId,
    description: '',
    itemIds: [id],
    ...(meaning ? { meanings: { [id]: meaning } } : {}),
    ...extra,
  }
}

describe('resolveMeaning', () => {
  const a = makeSet('topic-a', 'topic', loc('táo A'))
  const b = makeSet('topic-b', 'topic', loc('táo B'))

  it("uses the studied set's own meaning", () => {
    const index = buildMeaningIndex([a, b])
    expect(resolveMeaning(apple, { language: 'vi', setId: 'topic-b' }, index)).toEqual({ text: 'táo B', source: 'set', lang: 'vi' })
  })

  it('mixed session uses the first topic set', () => {
    const index = buildMeaningIndex([a, b])
    expect(resolveMeaning(apple, { language: 'vi', setId: null }, index).text).toBe('táo A')
  })

  it('skips retired sets in a mixed session but not when studying them', () => {
    const retired = makeSet('topic-a', 'topic', loc('táo A'), { retired: true })
    const index = buildMeaningIndex([retired, b])
    expect(resolveMeaning(apple, { language: 'vi', setId: null }, index).text).toBe('táo B')
    expect(resolveMeaning(apple, { language: 'vi', setId: 'topic-a' }, index).text).toBe('táo A')
  })

  it('reports the language actually used, a note, and the dictionary as English', () => {
    const viOnly = makeSet('topic-vi', 'topic', { kind: 'localized', text: { vi: 'táo' } })
    const custom = makeSet('custom-1', 'custom', { kind: 'note', text: 'Book words' })
    const index = buildMeaningIndex([viOnly, custom])
    expect(resolveMeaning(apple, { language: 'en', setId: 'topic-vi' }, index).lang).toBe('vi')
    expect(resolveMeaning(apple, { language: 'vi', setId: 'custom-1' }, index).lang).toBe('note')
    expect(resolveMeaning(apple, { language: 'en', setId: null }, buildMeaningIndex([])).lang).toBe('en')
  })

  it('falls back to the other language', () => {
    const index = buildMeaningIndex([a])
    expect(resolveMeaning(apple, { language: 'en', setId: null }, index).text).toBe('táo A')
  })

  it('uses custom notes for both languages, after topic sets', () => {
    const custom = makeSet('custom-1', 'custom', { kind: 'note', text: 'ghi chú' })
    const index = buildMeaningIndex([custom, a])
    expect(resolveMeaning(apple, { language: 'en', setId: null }, index).text).toBe('táo A')
    const onlyCustom = buildMeaningIndex([custom])
    expect(resolveMeaning(apple, { language: 'en', setId: null }, onlyCustom).text).toBe('ghi chú')
    expect(resolveMeaning(apple, { language: 'vi', setId: null }, onlyCustom).text).toBe('ghi chú')
  })

  it('falls through when the studied set has no meaning for the item', () => {
    const empty = makeSet('topic-empty', 'topic')
    const index = buildMeaningIndex([empty, b])
    expect(resolveMeaning(apple, { language: 'vi', setId: 'topic-empty' }, index).text).toBe('táo B')
  })

  it('treats blank meanings as absent', () => {
    const blank = makeSet('topic-blank', 'topic', { kind: 'localized', text: { vi: '  ', en: '' } })
    const note = makeSet('custom-1', 'custom', { kind: 'note', text: '   ' })
    const index = buildMeaningIndex([blank, note, b])
    expect(resolveMeaning(apple, { language: 'vi', setId: 'topic-blank' }, index).text).toBe('táo B')
  })

  it('falls back to the dictionary', () => {
    const index = buildMeaningIndex([makeSet('topic-empty', 'topic')])
    expect(resolveMeaning(apple, { language: 'vi', setId: null }, index)).toEqual({
      text: 'apple; fruit',
      source: 'dictionary',
      lang: 'en',
    })
  })

  it('falls back to the dictionary in Vietnamese when the entry has it', () => {
    const index = buildMeaningIndex([])
    expect(resolveMeaning(appleVi, { language: 'vi', setId: null }, index)).toEqual({ text: 'quả táo; trái cây', source: 'dictionary', lang: 'vi' })
    expect(resolveMeaning(appleVi, { language: 'en', setId: null }, index)).toEqual({ text: 'apple; fruit', source: 'dictionary', lang: 'en' })
  })

  it('a set meaning still wins over the Vietnamese dictionary', () => {
    const index = buildMeaningIndex([makeSet('topic-a', 'topic', loc('táo A'))])
    expect(resolveMeaning(appleVi, { language: 'vi', setId: null }, index)).toMatchObject({ text: 'táo A', source: 'set' })
  })

  it('never takes meanings from HSK sets', () => {
    const hsk = makeSet('hsk-1', 'hsk', loc('táo HSK'))
    const index = buildMeaningIndex([hsk])
    expect(resolveMeaning(apple, { language: 'vi', setId: null }, index).source).toBe('dictionary')
  })
})

describe('createMeaningResolver', () => {
  it('resolves items and remembers results', () => {
    const index = buildMeaningIndex([makeSet('topic-a', 'topic', loc('táo A'))])
    const resolve = createMeaningResolver({ language: 'vi', setId: null }, index)
    expect(resolve(apple)).toBe(resolve(apple))
    expect(resolve(apple).text).toBe('táo A')
  })
})

describe('dictionaryMeanings', () => {
  it('always returns the dictionary meaning', () => {
    expect(dictionaryMeanings(apple)).toEqual({ text: 'apple; fruit', source: 'dictionary', lang: 'en' })
  })
})

describe('dictionaryMeanings in Vietnamese', () => {
  it('gives Vietnamese when asked and the entry has it, else English', () => {
    expect(dictionaryMeanings(appleVi, 'vi')).toEqual({ text: 'quả táo; trái cây', source: 'dictionary', lang: 'vi' })
    expect(dictionaryMeanings(apple, 'vi')).toEqual({ text: 'apple; fruit', source: 'dictionary', lang: 'en' })
    expect(dictionaryMeanings(appleVi)).toEqual({ text: 'apple; fruit', source: 'dictionary', lang: 'en' })
  })
})

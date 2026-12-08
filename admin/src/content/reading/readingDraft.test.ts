import { describe, expect, it } from 'vitest'
import { listWords } from '../../../../src/features/dictionary/dictionary.ts'
import { hskDictionary } from '../../../../src/features/dictionary/hskDictionary.ts'
import { createDictionaryStore } from '../../../../src/features/dictionary/dictionaryStore.ts'
import { annotateSentence } from '../../../../src/features/customSets/pinyinEngine.ts'
import { getDatasetReadings } from '../../../../src/features/customSets/sentenceProcessing.ts'
import { createChunkLoader } from '../../../../src/test/dictionaryChunks.ts'
import { draftReading, draftSentence, pinyinChoices, splitText } from './readingDraft.ts'

const index = createDictionaryStore(hskDictionary, createChunkLoader()).wordIndex
const annotate = (chinese: string) => annotateSentence(chinese, getDatasetReadings)

describe('splitText', () => {
  it('splits paragraphs, speakers and sentences', () => {
    expect(splitText('小王：你好！你去哪儿？\n\n我去银行。')).toEqual([
      { speaker: '小王', sentences: ['你好！', '你去哪儿？'] },
      { sentences: ['我去银行。'] },
    ])
  })

  it('keeps closing quotes with the sentence before them', () => {
    expect(splitText('他说：“走吧。”然后走了')).toEqual([
      { speaker: '他说', sentences: ['“走吧。”', '然后走了'] },
    ])
  })
})

describe('draftSentence', () => {
  it('splits into dictionary words with pinyin', () => {
    expect(draftSentence('我去银行。', index, annotate).words).toEqual([
      { text: '我', pinyin: 'wǒ' },
      { text: '去', pinyin: 'qù' },
      { text: '银行', pinyin: 'yín háng' },
      { text: '。' },
    ])
  })

  it('makes words of characters outside the dictionary, apart from punctuation', () => {
    expect(draftSentence('赟来了。', index, annotate).words[0]).toEqual({ text: '赟', pinyin: 'yūn' })
    expect(draftSentence('赟，', index, annotate).words).toEqual([{ text: '赟', pinyin: 'yūn' }, { text: '，' }])
  })

  it('leaves out the pinyin of an uncertain character', () => {
    const words = draftSentence('这个长。', index, annotate).words
    expect(words.find((word) => word.text === '长')).toEqual({ text: '长' })
    expect(pinyinChoices('长', annotate)).toEqual(['cháng', 'zhǎng'])
    expect(pinyinChoices('我去银行', annotate)).toEqual([])
    expect(annotate('行')[0]).toMatchObject({ pinyin: 'xíng' })
    expect(pinyinChoices('行', annotate)).toEqual([])
    expect(pinyinChoices('长长', annotate)).toEqual([])
  })

  it('leaves a lone 儿 without pinyin for the teacher to choose, and starts with an empty translation', () => {
    const sentence = draftSentence('你去哪儿？', index, annotate)
    expect(sentence.translation).toEqual({ vi: '' })
    expect(sentence.words.find((word) => word.text === '儿')).toEqual({ text: '儿' })
    expect(pinyinChoices('儿', annotate)).toEqual(['r', 'ér'])
  })
})

describe('erhua', () => {
  it('keeps ér in a dictionary word like 女儿', () => {
    const word = draftSentence('女儿', index, annotate).words.find((w) => w.text === '女儿')
    expect(word?.pinyin).toMatch(/ér$/)
  })

  it('finds an HSK word whose pinyin ends in r', () => {
    const entry = listWords(hskDictionary).find((w) => /\sr$|[a-zü]r$/.test(w.pinyin) && w.hanzi.endsWith('儿'))
    if (!entry) throw new Error('none')
    const word = draftSentence(entry.hanzi, index, annotate).words.find((w) => w.text === entry.hanzi)
    expect(word?.pinyin?.split(' ').at(-1)).toBe('r')
  })
})

describe('draftReading', () => {
  it('turns the speaker into a sentence', () => {
    const draft = draftReading({ title: '学习', body: '小王：你好！' }, index, annotate)
    expect(draft.title.words).toEqual([{ text: '学习', pinyin: 'xué xí' }])
    expect(draft.paragraphs[0]?.speaker?.words[0]?.text).toBe('小')
    expect(draft.paragraphs[0]?.sentences).toHaveLength(1)
  })
})

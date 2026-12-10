import { describe, expect, it } from 'vitest'
import { hskDictionary } from '../../../../../src/features/dictionary/hskDictionary.ts'
import { createDictionaryStore } from '../../../../../src/features/dictionary/dictionaryStore.ts'
import { annotateSentence } from '../../../../../src/features/customSets/pinyinEngine.ts'
import { getDatasetReadings } from '../../../../../src/features/customSets/sentenceProcessing.ts'
import { createChunkLoader, eCharacter, qiCharacter } from '../../../../../src/test/dictionaryChunks.ts'
import type { ImportLesson } from '../../../../../supabase/functions/ai-fill/courseImport.ts'
import { validateCourse } from '../../../../../src/features/content/course.ts'
import { assembleLesson, grammarCatalog, lessonText, LESSON_TEXT_LIMIT } from './buildLesson.ts'

// Not in HSK 1-4, and the pinyin engine has no reading for it
const enCharacter = { ...qiCharacter, id: '嗯', hanzi: '嗯', pinyin: ['ńg', 'ňg', 'ǹg'], meanings: { en: ['(interjection) yes'] }, traditional: undefined }
const store = createDictionaryStore(hskDictionary, createChunkLoader([qiCharacter, eCharacter, enCharacter]))
const annotate = (chinese: string) => annotateSentence(chinese, getDatasetReadings)

const reply = (patch: Partial<ImportLesson> = {}): ImportLesson => ({
  title: { vi: 'Bài 1', en: 'Lesson 1' },
  dialogueTitle: '',
  vocabulary: [],
  dialogue: [],
  sentences: [],
  grammar: [],
  grammarUnmatched: [],
  questions: [],
  problems: [],
  ...patch,
})
const build = (patch?: Partial<ImportLesson>) => assembleLesson(reply(patch), { id: 'abc', store, annotate })

describe('assembleLesson', () => {
  it('looks words up in the dictionary, preferring words, once each, and reports the missing', async () => {
    const { lesson, review } = await build({
      vocabulary: [
        { zh: '我', vi: 'tôi' },
        { zh: '是', vi: 'là' },
        { zh: '学生', vi: 'học sinh' },
        { zh: '我', vi: 'tôi' },
        { zh: '龘龘', vi: 'x' },
      ],
    })
    expect(lesson.id).toBe('abc')
    expect(lesson.title).toEqual({ vi: 'Bài 1', en: 'Lesson 1' })
    expect(lesson.words).toEqual(['word:我', 'word:是', 'word:学生'])
    expect(lesson.meanings?.['word:学生']).toEqual({ vi: 'học sinh' })
    expect(review).toEqual([{ lessonId: 'abc', kind: 'missing_word', detail: '龘龘' }])
  })

  it('makes one paragraph per turn, fills a guessed pinyin and lists the word once to check', async () => {
    const { lesson, review } = await build({
      dialogueTitle: '你好',
      dialogue: [
        { speaker: '小王', zh: '你好！你去哪儿？', vi: 'Chào! Bạn đi đâu?' },
        { speaker: '小李', zh: '这个长。', vi: 'Cái này dài.' },
      ],
      sentences: [{ zh: '我是学生。', vi: 'Tôi là học sinh.' }],
      questions: [{ prompt: 'Ai?', options: ['A', 'B'], answer: 1 }],
    })
    expect(lesson.dialogue?.paragraphs).toHaveLength(2)
    expect(lesson.dialogue?.paragraphs[0]?.sentences).toHaveLength(1)
    expect(lesson.dialogue?.paragraphs[0]?.speaker?.words[0]?.text).toBe('小')
    expect(lesson.dialogue?.paragraphs[0]?.sentences[0]?.translation.vi).toBe('Chào! Bạn đi đâu?')
    expect(lesson.sentences[0]?.translation.vi).toBe('Tôi là học sinh.')
    expect(lesson.questions).toEqual([{ prompt: { vi: 'Ai?' }, options: [{ vi: 'A' }, { vi: 'B' }], answer: 1 }])
    const long = lesson.dialogue?.paragraphs[1]?.sentences[0]?.words.find((w) => w.text === '长')
    expect(long?.pinyin).toBe(annotate('这个长。').find((t) => t.text.includes('长'))?.pinyin)
    expect(review.filter((r) => r.kind === 'uncertain_pinyin').map((r) => r.detail)).toEqual(expect.arrayContaining(['长']))
    expect(review.filter((r) => r.detail === '长')).toHaveLength(1)
  })

  it('splits a phrase missing from the dictionary into its words, without meanings or a review item', async () => {
    const { lesson, review } = await build({
      vocabulary: [
        { zh: '你', vi: 'bạn' },
        { zh: '很高兴认识你', vi: 'rất vui được biết bạn' },
      ],
    })
    expect(lesson.words).toEqual(['word:你', 'word:很', 'word:高兴', 'word:认识'])
    expect(lesson.meanings?.['word:高兴']).toBeUndefined()
    expect(review).toEqual([])
  })

  it('fills pinyin the engine cannot guess from the dictionary, and a lone 儿 after a hanzi as r, each to check', async () => {
    const { lesson, review } = await build({ sentences: [{ zh: '嗯，你喝点儿什么？', vi: 'Ừ, bạn uống gì?' }, { zh: '我要一点儿水。', vi: 'Tôi muốn ít nước.' }] })
    for (const s of lesson.sentences) expect(s.words.filter((w) => /\p{Script=Han}/u.test(w.text) && w.pinyin === undefined)).toEqual([])
    const words = lesson.sentences.flatMap((s) => s.words)
    expect(words.find((w) => w.text === '嗯')?.pinyin).toBe('ńg')
    for (const w of words.filter((w) => w.text.endsWith('儿'))) expect(w.pinyin?.split(' ').at(-1)).toBe('r')
    expect(review.map((r) => r.kind)).not.toContain('missing_word')
    expect(review.filter((r) => r.kind === 'uncertain_pinyin').map((r) => r.detail)).toEqual(expect.arrayContaining(['嗯']))
  })

  it('builds a lesson that passes course validation, titling the dialogue after the lesson', async () => {
    const { lesson } = await build({
      dialogueTitle: '你好',
      vocabulary: [{ zh: '我', vi: 'tôi' }, { zh: '是', vi: 'là' }],
      dialogue: [
        { speaker: '学生', zh: '我是学生。', vi: 'Tôi là học sinh.' },
        { speaker: '老师', zh: '你是学生。', vi: 'Bạn là học sinh.' },
      ],
      sentences: [{ zh: '我是学生。', vi: 'Tôi là học sinh.' }],
      questions: [{ prompt: 'Ai?', options: ['A', 'B'], answer: 0 }],
    })
    expect(lesson.dialogue?.title.translation.vi).toBe('Bài 1')
    const course = { title: { vi: 'K' }, description: { vi: '' }, level: null, chapters: [{ id: 'c1', title: { vi: 'C' }, lessons: [lesson] }] }
    expect(validateCourse(course).errors).toEqual([])
  })

  it('titles a dialogue 对话 when the reply gives no Chinese title', async () => {
    const { lesson } = await build({ dialogueTitle: '', dialogue: [{ speaker: '小王', zh: '我是学生。', vi: 'x' }] })
    expect(lesson.dialogue?.title.words.map((w) => w.text).join('')).toBe('对话')
  })

  it('flags a speaker with uncertain pinyin once, however many turns', async () => {
    const { review } = await build({
      dialogue: [
        { speaker: '长', zh: '我是学生。', vi: 'a' },
        { speaker: '长', zh: '我是学生。', vi: 'b' },
      ],
    })
    expect(review.filter((r) => r.detail === '长')).toEqual([{ lessonId: 'abc', kind: 'uncertain_pinyin', detail: '长' }])
  })

  it('flags a turn or sentence with an empty translation and keeps the row', async () => {
    const { lesson, review } = await build({
      dialogue: [{ speaker: '小王', zh: '你好。', vi: '' }],
      sentences: [{ zh: '我是学生。', vi: '' }],
    })
    expect(lesson.dialogue?.paragraphs).toHaveLength(1)
    expect(lesson.sentences).toHaveLength(1)
    expect(review.filter((r) => r.kind === 'ai_problem').map((r) => r.detail)).toEqual(['Thiếu bản dịch: 你好。', 'Thiếu bản dịch: 我是学生。'])
  })

  it('has no dialogue and no questions when there is no dialogue turn', async () => {
    const { lesson } = await build({ questions: [{ prompt: 'Ai?', options: ['A', 'B'], answer: 0 }] })
    expect(lesson.dialogue).toBeNull()
    expect(lesson.questions).toEqual([])
  })

  it('keeps grammar once and turns unmatched grammar and problems into review items', async () => {
    const { lesson, review } = await build({
      grammar: ['de-possession', 'de-possession'],
      grammarUnmatched: ['Câu 把'],
      problems: ['Thiếu bảng từ'],
    })
    expect(lesson.grammar).toEqual(['de-possession'])
    expect(review).toEqual([
      { lessonId: 'abc', kind: 'unmatched_grammar', detail: 'Câu 把' },
      { lessonId: 'abc', kind: 'ai_problem', detail: 'Thiếu bảng từ' },
    ])
  })
})

describe('lessonText', () => {
  it('joins the pages from..to, each opened by its number', () => {
    const pages = [['a'], ['b', 'c'], ['d'], ['e'], ['f']]
    expect(lessonText(pages, 2, 3)).toEqual({ text: '[p2]\nb\nc\n\n[p3]\nd', truncated: false })
  })

  it('cuts at the limit', () => {
    const { text, truncated } = lessonText([['x'.repeat(40000)]], 1, 1)
    expect(truncated).toBe(true)
    expect(text.length).toBeLessThanOrEqual(LESSON_TEXT_LIMIT)
  })
})

describe('grammarCatalog', () => {
  it('lists the built-in notes plus the extra ones, without repeated slugs', () => {
    const catalog = grammarCatalog([{ slug: 'de-possession', title: 'x' }, { slug: 'moi', title: 'Mới' }])
    expect(catalog).toHaveLength(32)
    expect(new Set(catalog.map((g) => g.slug)).size).toBe(32)
    expect(catalog.find((g) => g.slug === 'moi')?.title).toBe('Mới')
  })
})

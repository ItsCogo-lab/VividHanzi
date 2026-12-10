import { grammarPoints } from '../../../../../src/data/grammar.ts'
import { emptyReading } from '../../../../../src/features/content/reading.ts'
import type { LessonContent } from '../../../../../src/features/content/course.ts'
import type { DictionaryStore } from '../../../../../src/features/dictionary/dictionaryStore.ts'
import { getStudyItemId, type StudyItemId } from '../../../../../src/features/dictionary/studyItem.ts'
import type { GrammarChoice, ImportLesson } from '../../../../../supabase/functions/ai-fill/courseImport.ts'
import { draftSentence, type Annotate } from '../../reading/readingDraft.ts'

export type ReviewItem = {
  lessonId: string
  kind: 'missing_word' | 'unmatched_grammar' | 'uncertain_pinyin' | 'ai_problem' | 'truncated'
  detail: string
}

export const LESSON_TEXT_LIMIT = 36000
const HAN = /\p{Script=Han}/u

/** The cleaned lines of pages from..to (1-based), each page opened by [pN]. */
export function lessonText(pages: string[][], from: number, to: number): { text: string; truncated: boolean } {
  const parts: string[] = []
  for (let n = from; n <= to; n++) parts.push(`[p${n}]\n${(pages[n - 1] ?? []).join('\n')}`)
  const text = parts.join('\n\n')
  return text.length > LESSON_TEXT_LIMIT ? { text: text.slice(0, LESSON_TEXT_LIMIT), truncated: true } : { text, truncated: false }
}

export function grammarCatalog(extra: GrammarChoice[]): GrammarChoice[] {
  const all = [...grammarPoints.map((g) => ({ slug: g.id, title: `${g.title} — ${g.pattern}` })), ...extra]
  const seen = new Set<string>()
  return all.filter((g) => !seen.has(g.slug) && seen.add(g.slug))
}

export async function assembleLesson(
  reply: ImportLesson,
  deps: { id: string; store: Pick<DictionaryStore, 'loadText' | 'wordIndex'>; annotate: Annotate },
): Promise<{ lesson: LessonContent; review: ReviewItem[] }> {
  const { id, store, annotate } = deps
  const review: ReviewItem[] = []
  const flag = (kind: ReviewItem['kind'], detail: string) => review.push({ lessonId: id, kind, detail })
  const index = store.wordIndex
  const lacksPinyin = (s: { words: { text: string; pinyin?: string }[] }) => s.words.some((w) => HAN.test(w.text) && w.pinyin === undefined)
  const flagged = new Set<string>()
  // Words whose pinyin the engine only guessed: filled anyway, and listed once each for the teacher to check
  const guessed = new Set<string>()
  const draft = (zh: string) => {
    const s = draftSentence(zh, index, annotate)
    const guesses = annotate(zh).flatMap((token) => Array.from(token.text, () => (HAN.test(token.text) ? token.pinyin : undefined)))
    let offset = 0
    const words = s.words.map((w) => {
      const chars = Array.from(w.text)
      const at = offset
      offset += chars.length
      // A lone 儿 (erhua "r" or syllable "ér") stays for the teacher to choose
      if (w.pinyin !== undefined || !HAN.test(w.text) || w.text === '儿') return w
      const readings = chars.map((_, i) => guesses[at + i])
      if (readings.some((r) => !r)) return w
      guessed.add(w.text)
      return { ...w, pinyin: readings.join(' ') }
    })
    return { ...s, words }
  }
  // Speakers and the title repeat, so each distinct text is flagged once
  const label = (zh: string) => {
    const s = draft(zh)
    if (lacksPinyin(s) && !flagged.has(zh)) {
      flagged.add(zh)
      flag('uncertain_pinyin', zh)
    }
    return s
  }
  const sentence = (zh: string, vi: string) => {
    const s = draft(zh)
    if (lacksPinyin(s)) flag('uncertain_pinyin', zh)
    if (!vi) flag('ai_problem', `Thiếu bản dịch: ${zh}`)
    return { ...s, translation: { vi } }
  }

  await store.loadText([reply.vocabulary.map((v) => v.zh), reply.dialogue.map((d) => d.speaker + d.zh), reply.sentences.map((s) => s.zh), reply.dialogueTitle, reply.title.vi].flat().join('\n'))

  const words: StudyItemId[] = []
  const meanings: LessonContent['meanings'] = {}
  for (const { zh, vi } of reply.vocabulary) {
    const found = index.find(zh)
    const item = found.find((i) => i.kind === 'word') ?? found[0]
    if (!item) {
      flag('missing_word', zh)
      continue
    }
    const wordId = getStudyItemId(item)
    if (words.includes(wordId)) continue
    words.push(wordId)
    if (vi) meanings[wordId] = { vi }
  }

  const dialogue = reply.dialogue.length
    ? {
        ...emptyReading(),
        title: { ...label(HAN.test(reply.dialogueTitle) ? reply.dialogueTitle : '对话'), translation: { vi: reply.title.vi } },
        paragraphs: reply.dialogue.map((turn) => ({
          speaker: label(turn.speaker),
          sentences: [sentence(turn.zh, turn.vi)],
        })),
      }
    : null

  const sentences = reply.sentences.map((s) => sentence(s.zh, s.vi))
  guessed.forEach((word) => flag('uncertain_pinyin', word))
  reply.grammarUnmatched.forEach((g) => flag('unmatched_grammar', g))
  reply.problems.forEach((p) => flag('ai_problem', p))

  return {
    lesson: {
      id,
      title: reply.title,
      words,
      meanings,
      grammar: [...new Set(reply.grammar)],
      sentences,
      dialogue,
      questions: dialogue
        ? reply.questions.map((q) => ({ prompt: { vi: q.prompt }, options: q.options.map((vi) => ({ vi })), answer: q.answer }))
        : [],
    },
    review,
  }
}

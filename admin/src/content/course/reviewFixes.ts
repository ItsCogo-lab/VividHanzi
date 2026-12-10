import { LIMITS } from '../../../../supabase/functions/ai-fill/request.ts'
import type { GrammarNoteReply, GrammarNoteRequest, PinyinItem } from '../../../../supabase/functions/ai-fill/reviewFixes.ts'
import type { CourseContent, LessonContent } from '../../../../src/features/content/course.ts'
import { normalizePinyin, type GrammarContent } from '../../../../src/features/content/grammar.ts'
import type { ReadingContentSentence } from '../../../../src/features/content/reading.ts'
import { sentenceKeys } from '../../ai/aiFill.ts'
import { getSentence, setWord, updateSentence, type SentenceKey } from '../reading/readingEdits.ts'
import type { ReviewItem } from './pdfImport/buildLesson.ts'
import { reviewKey } from './pdfImport/importRecord.ts'

const HAN = /\p{Script=Han}/u
const textOf = (s: ReadingContentSentence) => s.words.map((w) => w.text).join('')

/** Every sentence of a lesson with its place: `s<i>` for the examples, else a SentenceKey of the dialogue. */
function places(lesson: LessonContent): { place: string; sentence: ReadingContentSentence }[] {
  const out = lesson.sentences.map((sentence, i) => ({ place: `s${i}`, sentence }))
  if (lesson.dialogue) {
    for (const key of sentenceKeys(lesson.dialogue).filter((k) => !k.startsWith('q'))) {
      const sentence = getSentence(lesson.dialogue, key)
      if (sentence) out.push({ place: key, sentence })
    }
  }
  return out
}

/**
 * A word detail asks for every word with that text in the lesson; a sentence or speaker detail asks for the words
 * of that text that lack pinyin.
 */
export function pinyinTargets(course: CourseContent, items: ReviewItem[]): { asks: PinyinItem[]; byItem: Map<string, string[]> } {
  const lessons = new Map(course.chapters.flatMap((c) => c.lessons).map((l) => [l.id, l]))
  const asks = new Map<string, PinyinItem>()
  const byItem = new Map<string, string[]>()
  for (const item of items) {
    const lesson = lessons.get(item.lessonId)
    if (!lesson) continue
    const ids: string[] = []
    for (const { place, sentence } of places(lesson)) {
      const whole = textOf(sentence) === item.detail
      sentence.words.forEach((word, i) => {
        if (word.text.length > LIMITS.zh || !HAN.test(word.text)) return
        if (word.text !== item.detail && !(whole && word.pinyin === undefined)) return
        const id = `${lesson.id}|${place}|${i}`
        ids.push(id)
        asks.set(id, { id, zh: word.text, context: textOf(sentence).slice(0, LIMITS.context) })
      })
    }
    if (ids.length > 0) byItem.set(reviewKey(item), ids)
  }
  return { asks: [...asks.values()], byItem }
}

/** Sets the pinyin only where the word still is the one that was asked about; returns the ids applied. */
export function applyPinyin(
  course: CourseContent,
  results: { id: string; pinyin: string }[],
  asked: Map<string, string>,
): { course: CourseContent; done: Set<string> } {
  const done = new Set<string>()
  let next = course
  for (const { id, pinyin } of results) {
    const [lessonId, place, index] = id.split('|')
    const zh = asked.get(id)
    if (zh === undefined || done.has(id) || !lessonId || !place || index === undefined) continue
    const at = Number(index)
    const patch = (sentence: ReadingContentSentence) => (sentence.words[at]?.text === zh ? setWord(sentence, at, { pinyin }) : sentence)
    let changed = false
    const edit = (lesson: LessonContent): LessonContent => {
      let result = lesson
      if (/^s\d+$/.test(place)) {
        const n = Number(place.slice(1))
        const target = lesson.sentences[n]
        const updated = target && patch(target)
        if (updated && updated !== target) result = { ...lesson, sentences: lesson.sentences.map((s, i) => (i === n ? updated : s)) }
      } else if (lesson.dialogue) {
        const current = getSentence(lesson.dialogue, place as SentenceKey)
        if (current && patch(current) !== current) result = { ...lesson, dialogue: updateSentence(lesson.dialogue, place as SentenceKey, patch) }
      }
      changed = result !== lesson
      return result
    }
    const chapters = next.chapters.map((c) => ({ ...c, lessons: c.lessons.map((l) => (l.id === lessonId ? edit(l) : l)) }))
    if (changed) {
      next = { ...next, chapters }
      done.add(id)
    }
  }
  return { course: next, done }
}

const EXAMPLES = 6

/** The point, the course level and up to 6 example sentences (with a Vietnamese translation) from the items' lessons. */
export function grammarNoteRequest(course: CourseContent, items: ReviewItem[]): GrammarNoteRequest {
  const ids = new Set(items.map((i) => i.lessonId))
  const point = items[0]?.detail ?? ''
  // The hanzi the point names ("Cách dùng 贵姓 và 请问" → 贵姓, 请问): sentences using them go first
  const keys = point.match(/\p{Script=Han}+/gu) ?? []
  const usable = course.chapters
    .flatMap((c) => c.lessons)
    .filter((l) => ids.has(l.id))
    .flatMap((l) => [...l.sentences, ...(l.dialogue?.paragraphs.flatMap((p) => p.sentences) ?? [])])
    .map((s) => ({ zh: textOf(s), vi: s.translation.vi }))
    // The server refuses longer ones for the whole request
    .filter((e) => e.vi.trim() !== '' && e.zh.length <= LIMITS.zh && e.vi.length <= LIMITS.context)
  const uses = (e: { zh: string }) => keys.some((k) => e.zh.includes(k))
  const examples = [...usable.filter(uses), ...usable.filter((e) => !uses(e))].slice(0, EXAMPLES)
  return { point, level: course.level, examples }
}

export function grammarDraft(reply: GrammarNoteReply): GrammarContent {
  return {
    word: reply.word,
    pinyin: normalizePinyin(reply.pinyin),
    alsoShownOn: [],
    title: { vi: reply.title },
    pattern: reply.pattern,
    explanation: { vi: reply.explanation },
    examples: reply.examples.map((e) => ({ zh: e.zh, translation: { vi: e.vi } })),
    reference: null,
  }
}

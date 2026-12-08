import type { ReadingContent, ReadingContentSentence, ReadingContentWord } from '../../../../src/features/content/reading.ts'
import type { LocalizedText } from '../../../../src/features/content/types.ts'

const sameText = (a: LocalizedText | undefined, b: LocalizedText | undefined) =>
  (a?.vi ?? '') === (b?.vi ?? '') && (a?.en ?? '') === (b?.en ?? '')

const sameWords = (a: ReadingContentWord[], b: ReadingContentWord[]) =>
  a.length === b.length &&
  a.every((word, i) => {
    const other = b[i]!
    return word.text === other.text && (word.pinyin ?? '') === (other.pinyin ?? '') && sameText(word.meaning, other.meaning)
  })

const sameSentence = (a: ReadingContentSentence, b: ReadingContentSentence) =>
  sameWords(a.words, b.words) && sameText(a.translation, b.translation)

/** The sentences of the paragraphs, a speaker counting as the first sentence of its paragraph. */
const paragraphSentences = (content: ReadingContent) =>
  content.paragraphs.map((paragraph) => [...(paragraph.speaker ? [paragraph.speaker] : []), ...paragraph.sentences])

/**
 * What a draft changes in the published reading, as short Vietnamese labels
 * for the review page. Sentences are compared by position (paragraph,
 * sentence): one that differs in words, pinyin, meaning or translation is
 * "Sửa"; "Thêm" and "Bỏ" are the difference in the number of sentences.
 */
export function diffReading(published: ReadingContent | null, draft: ReadingContent): string[] {
  if (published === null) return ['Bài đọc mới']
  const changes: string[] = []
  if (!sameWords(published.title.words, draft.title.words)) changes.push('Tiêu đề')
  if (!sameText(published.title.translation, draft.title.translation)) changes.push('Bản dịch tiêu đề')
  if (published.level !== draft.level) changes.push('Cấp HSK')
  if (published.tags.join('\n') !== draft.tags.join('\n')) changes.push('Tag')
  if (published.book !== draft.book || published.unit !== draft.unit || published.position !== draft.position) {
    changes.push('Sách / bài')
  }

  const before = paragraphSentences(published)
  const after = paragraphSentences(draft)
  const count = (paragraphs: unknown[][]) => paragraphs.reduce((sum, paragraph) => sum + paragraph.length, 0)
  const added = Math.max(0, count(after) - count(before))
  const removed = Math.max(0, count(before) - count(after))
  if (added > 0) changes.push(`Thêm ${added} câu`)
  if (removed > 0) changes.push(`Bỏ ${removed} câu`)
  let edited = 0
  after.forEach((sentences, p) =>
    sentences.forEach((sentence, s) => {
      const old = before[p]?.[s]
      if (old !== undefined && !sameSentence(old, sentence)) edited += 1
    }),
  )
  if (edited > 0) changes.push(`Sửa ${edited} câu`)

  const sameSentences = (a: ReadingContentSentence[], b: ReadingContentSentence[]) =>
    a.length === b.length && a.every((sentence, i) => sameSentence(sentence, b[i]!))
  if (!sameSentences(published.questions, draft.questions)) changes.push('Câu hỏi')
  if (!sameWords(published.vocabulary, draft.vocabulary)) changes.push('Từ mới')
  return changes
}

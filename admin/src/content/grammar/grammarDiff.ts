import type { GrammarContent, GrammarContentExample } from '../../../../src/features/content/grammar.ts'
import type { LocalizedText } from '../../../../src/features/content/types.ts'

const sameText = (a: LocalizedText, b: LocalizedText, language: 'vi' | 'en') => (a[language] ?? '') === (b[language] ?? '')

/** Tatoeba sentences are the same example while their id is; the teacher's own, while the sentence is. */
const exampleKey = (example: GrammarContentExample) =>
  'tatoebaId' in example ? `tatoeba:${example.tatoebaId}` : `zh:${example.zh}`

const sameExample = (a: GrammarContentExample, b: GrammarContentExample) =>
  a.zh === b.zh &&
  sameText(a.translation, b.translation, 'vi') &&
  sameText(a.translation, b.translation, 'en') &&
  ('tatoebaId' in a ? a.author : null) === ('tatoebaId' in b ? b.author : null)

/**
 * What a draft changes in the published grammar note, as short Vietnamese
 * labels for the review page. A missing English text counts as empty.
 */
export function diffGrammar(published: GrammarContent | null, draft: GrammarContent): string[] {
  if (published === null) return ['Ghi chú mới']
  const changes: string[] = []
  if (published.word !== draft.word) changes.push('Từ')
  if (published.pinyin !== draft.pinyin) changes.push('Pinyin')
  if (published.alsoShownOn.join('\n') !== draft.alsoShownOn.join('\n')) changes.push('Từ liên quan')
  if (!sameText(published.title, draft.title, 'vi')) changes.push('Tiêu đề (vi)')
  if (!sameText(published.title, draft.title, 'en')) changes.push('Tiêu đề (en)')
  if (published.pattern !== draft.pattern) changes.push('Mẫu câu')
  if (!sameText(published.explanation, draft.explanation, 'vi')) changes.push('Giải thích (vi)')
  if (!sameText(published.explanation, draft.explanation, 'en')) changes.push('Giải thích (en)')

  const before = new Map(published.examples.map((example) => [exampleKey(example), example]))
  const after = new Map(draft.examples.map((example) => [exampleKey(example), example]))
  const added = [...after.keys()].filter((key) => !before.has(key)).length
  const removed = [...before.keys()].filter((key) => !after.has(key)).length
  if (added > 0) changes.push(`Thêm ${added} ví dụ`)
  if (removed > 0) changes.push(`Bỏ ${removed} ví dụ`)
  // The examples kept, in each version's order
  const keptBefore = published.examples.map(exampleKey).filter((key) => after.has(key))
  const keptAfter = draft.examples.map(exampleKey).filter((key) => before.has(key))
  if (keptBefore.join('\n') !== keptAfter.join('\n')) changes.push('Đổi thứ tự ví dụ')
  const edited = [...after].some(([key, example]) => {
    const old = before.get(key)
    return old !== undefined && !sameExample(old, example)
  })
  if (edited) changes.push('Sửa ví dụ')

  const reference = (content: GrammarContent) => (content.reference ? `${content.reference.title}\n${content.reference.url}` : '')
  if (reference(published) !== reference(draft)) changes.push('Liên kết tham khảo')
  return changes
}

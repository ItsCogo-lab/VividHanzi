import { useId, useState } from 'react'
import { Button } from '../../../../src/components/ui/Button.tsx'
import type { TopicSetContent } from '../../../../src/features/content/topicSet.ts'
import type { LocalizedText } from '../../../../src/features/content/types.ts'
import { formatPinyin, getMeanings } from '../../../../src/features/dictionary/dictionary.ts'
import { useDictionary, useLoadItems } from '../../../../src/features/dictionary/dictionaryContext.ts'
import { getStudyItem, getStudyItemId, type StudyItem, type StudyItemId } from '../../../../src/features/dictionary/studyItem.ts'
import { useDictionarySearch } from '../../../../src/features/dictionary/useDictionarySearch.ts'
import { text } from '../../text.ts'

/** Maximum number of search results shown; to see others, the search is refined. */
const RESULT_LIMIT = 20

type TopicSetItemsProps = {
  content: TopicSetContent
  onChange: (content: TopicSetContent) => void
}

/** The set's words: a dictionary search to add them, and the ordered list with their meanings. */
export function TopicSetItems({ content, onChange }: TopicSetItemsProps) {
  const add = (id: StudyItemId) => onChange({ ...content, itemIds: [...content.itemIds, id] })

  const move = (index: number, offset: -1 | 1) => {
    const itemIds = [...content.itemIds]
    const other = index + offset
    if (other < 0 || other >= itemIds.length) return
    ;[itemIds[index], itemIds[other]] = [itemIds[other]!, itemIds[index]!]
    onChange({ ...content, itemIds })
  }

  const remove = (index: number) => {
    const id = content.itemIds[index]
    const itemIds = content.itemIds.filter((_, i) => i !== index)
    const meanings = { ...content.meanings }
    if (id !== undefined && !itemIds.includes(id)) delete meanings[id]
    onChange({ ...content, itemIds, meanings })
  }

  const setMeaning = (id: StudyItemId, language: 'vi' | 'en', value: string) => {
    const current = content.meanings[id] ?? { vi: '' }
    const next: LocalizedText = { ...current, [language]: value }
    if (next.en === '') delete next.en
    const meanings = { ...content.meanings }
    if (next.vi === '' && next.en === undefined) delete meanings[id]
    else meanings[id] = next
    onChange({ ...content, meanings })
  }

  return (
    <div className="flex flex-col gap-6">
      <ItemSearch itemIds={content.itemIds} onAdd={add} />
      <ItemList content={content} onMove={move} onRemove={remove} onMeaningChange={setMeaning} />
    </div>
  )
}

function ItemSearch({ itemIds, onAdd }: { itemIds: readonly StudyItemId[]; onAdd: (id: StudyItemId) => void }) {
  const [query, setQuery] = useState('')
  const inputId = useId()
  const search = useDictionarySearch(query, { limit: RESULT_LIMIT })
  const { status, dictionary } = search
  // Sets and lessons teach words: a character that is also a word (我) is offered as the word only
  const words = new Set(search.results.flatMap((item) => (item.kind === 'word' ? [item.entry.hanzi] : [])))
  const results = search.results.filter((item) => item.kind === 'word' || !words.has(item.entry.hanzi))

  return (
    <div className="flex flex-col gap-2">
      <label htmlFor={inputId} className="font-medium">
        {text.topicSet.search}
      </label>
      <input
        id={inputId}
        type="search"
        value={query}
        onChange={(event) => setQuery(event.target.value)}
        placeholder={text.topicSet.searchPlaceholder}
        autoComplete="off"
        className="w-full rounded-xl border border-line bg-surface px-3 py-2"
      />
      {status === 'too-short' && <p className="text-sm text-ink-muted">{text.topicSet.queryTooShort}</p>}
      {status !== 'idle' && dictionary !== 'complete' && (
        <p role="status" className="text-sm text-ink-muted">
          {dictionary === 'loading' ? text.topicSet.dictionaryLoading : text.topicSet.dictionaryUnavailable}
        </p>
      )}
      {status === 'ready' && results.length === 0 && <p className="text-sm text-ink-muted">{text.topicSet.noResults}</p>}
      {results.length > 0 && (
        <ul aria-label={text.topicSet.searchResults} className="divide-y divide-line rounded-2xl border border-line bg-surface">
          {results.map((item) => {
            const id = getStudyItemId(item)
            return (
              <li key={id} className="flex items-center justify-between gap-3 px-4 py-2">
                <ItemLabel item={item} />
                {itemIds.includes(id) ? (
                  <span className="shrink-0 text-sm text-ink-muted">{text.topicSet.inSet}</span>
                ) : (
                  <Button
                    variant="secondary"
                    className="shrink-0 px-3 py-1.5 text-sm"
                    aria-label={`${text.topicSet.add} ${item.entry.hanzi} (${formatPinyin(item.entry)})`}
                    onClick={() => onAdd(id)}
                  >
                    {text.topicSet.add}
                  </Button>
                )}
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}

type ItemListProps = {
  content: TopicSetContent
  onMove: (index: number, offset: -1 | 1) => void
  onRemove: (index: number) => void
  onMeaningChange: (id: StudyItemId, language: 'vi' | 'en', value: string) => void
}

function ItemList({ content, onMove, onRemove, onMeaningChange }: ItemListProps) {
  const titleId = useId()
  // Entries outside HSK 1-4 are fetched; until then the item shows its id
  const status = useLoadItems(content.itemIds)
  const dictionary = useDictionary()
  const { itemIds } = content

  return (
    <section aria-labelledby={titleId} className="flex flex-col gap-2">
      <h2 id={titleId} className="text-lg font-semibold">
        {text.topicSet.items}
      </h2>
      {status === 'error' && (
        <p role="alert" className="text-danger">
          {text.topicSet.entriesUnavailable}
        </p>
      )}
      {itemIds.length === 0 ? (
        <p className="text-ink-muted">{text.topicSet.noItems}</p>
      ) : (
        <ol aria-label={text.topicSet.items} className="divide-y divide-line rounded-2xl border border-line bg-surface">
          {itemIds.map((id, index) => {
            const key = itemKey(itemIds, index)
            const item = getStudyItem(dictionary, id)
            const name = item ? item.entry.hanzi : id
            const meaning = content.meanings[id]
            return (
              <li key={key} data-item-id={id} className="flex flex-col gap-2 px-4 py-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  {item ? <ItemLabel item={item} /> : <span className="font-mono">{id}</span>}
                  <div className="flex gap-1">
                    <Button
                      variant="secondary"
                      className="px-2 py-1 text-sm"
                      aria-label={`${text.topicSet.moveUp} ${name}`}
                      disabled={index === 0}
                      onClick={() => onMove(index, -1)}
                    >
                      {text.topicSet.moveUp}
                    </Button>
                    <Button
                      variant="secondary"
                      className="px-2 py-1 text-sm"
                      aria-label={`${text.topicSet.moveDown} ${name}`}
                      disabled={index === itemIds.length - 1}
                      onClick={() => onMove(index, 1)}
                    >
                      {text.topicSet.moveDown}
                    </Button>
                    <Button
                      variant="danger-quiet"
                      className="px-2 py-1 text-sm"
                      aria-label={`${text.topicSet.remove} ${name}`}
                      onClick={() => onRemove(index)}
                    >
                      {text.topicSet.remove}
                    </Button>
                  </div>
                </div>
                <div className="grid gap-2 sm:grid-cols-2">
                  <input
                    aria-label={`${text.topicSet.meaningVi}: ${name}`}
                    placeholder="vi"
                    value={meaning?.vi ?? ''}
                    onChange={(event) => onMeaningChange(id, 'vi', event.target.value)}
                    className="rounded-xl border border-line bg-surface px-3 py-1.5"
                  />
                  <input
                    aria-label={`${text.topicSet.meaningEn}: ${name}`}
                    placeholder="en"
                    value={meaning?.en ?? ''}
                    onChange={(event) => onMeaningChange(id, 'en', event.target.value)}
                    className="rounded-xl border border-line bg-surface px-3 py-1.5"
                  />
                </div>
              </li>
            )
          })}
        </ol>
      )}
    </section>
  )
}

/**
 * A list key that follows the item when it moves, so the focused button stays
 * focused: the id, plus which repeat of it this is (validation reports repeats).
 */
function itemKey(itemIds: readonly StudyItemId[], index: number): string {
  const id = itemIds[index]
  let repeat = 0
  for (let i = 0; i < index; i++) if (itemIds[i] === id) repeat++
  return `${id}#${repeat}`
}

/**
 * Hanzi, pinyin and first meaning. The learner app's EntryLabel follows the
 * learner's display settings, which the admin app doesn't have.
 */
function ItemLabel({ item }: { item: StudyItem }) {
  return (
    <span className="inline-flex flex-wrap items-baseline gap-x-2">
      <span lang="zh" className="font-hanzi text-xl">
        {item.entry.hanzi}
      </span>{' '}
      <span className="text-accent-strong">{formatPinyin(item.entry)}</span>{' '}
      <span className="text-ink-muted">{getMeanings(item.entry.meanings)[0]}</span>
    </span>
  )
}

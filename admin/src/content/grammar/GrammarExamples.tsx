import { useId } from 'react'
import { Button } from '../../../../src/components/ui/Button.tsx'
import type { GrammarContentExample } from '../../../../src/features/content/grammar.ts'
import { text } from '../../text.ts'
import type { TatoebaCandidate } from './tatoebaExamples.ts'
import { useTatoebaExamples } from './useTatoebaExamples.ts'

/** An example with a key that stays the same while it moves (its index doesn't). */
export type KeyedExample = { key: string; example: GrammarContentExample }

const inputClasses = 'w-full rounded-xl border border-line bg-surface px-3 py-1.5'
const smallButton = 'px-2 py-1 text-sm'

type GrammarExamplesProps = {
  examples: KeyedExample[]
  /** The note's word and related words: Tatoeba sentences containing one of them are offered. */
  words: readonly string[]
  onChange: (examples: KeyedExample[]) => void
  /** A key not used by any example yet. */
  newKey: () => string
}

/** The note's ordered examples, with Tatoeba sentences to pick from and a button for the teacher's own. */
export function GrammarExamples({ examples, words, onChange, newKey }: GrammarExamplesProps) {
  const titleId = useId()

  const add = (example: GrammarContentExample) => onChange([...examples, { key: newKey(), example }])

  const move = (index: number, offset: -1 | 1) => {
    const next = [...examples]
    const other = index + offset
    if (other < 0 || other >= next.length) return
    ;[next[index], next[other]] = [next[other]!, next[index]!]
    onChange(next)
  }

  const update = (index: number, example: GrammarContentExample) =>
    onChange(examples.map((current, i) => (i === index ? { ...current, example } : current)))

  const tatoebaIds = new Set(examples.flatMap(({ example }) => ('tatoebaId' in example ? [example.tatoebaId] : [])))

  return (
    <div className="flex flex-col gap-6">
      <section aria-labelledby={titleId} className="flex flex-col gap-2">
        <h2 id={titleId} className="text-lg font-semibold">
          {text.grammar.examples}
        </h2>
        {examples.length === 0 ? (
          <p className="text-ink-muted">{text.grammar.noExamples}</p>
        ) : (
          <ol aria-labelledby={titleId} className="divide-y divide-line rounded-2xl border border-line bg-surface">
            {examples.map(({ key, example }, index) => (
              <ExampleRow
                key={key}
                example={example}
                name={text.grammar.exampleN(index + 1)}
                first={index === 0}
                last={index === examples.length - 1}
                onMove={(offset) => move(index, offset)}
                onRemove={() => onChange(examples.filter((_, i) => i !== index))}
                onChange={(next) => update(index, next)}
              />
            ))}
          </ol>
        )}
        <div>
          <Button variant="secondary" onClick={() => add({ zh: '', translation: { vi: '' } })}>
            {text.grammar.addOwn}
          </Button>
        </div>
      </section>
      <TatoebaPicker
        words={words}
        added={tatoebaIds}
        onAdd={(candidate) =>
          add({
            tatoebaId: candidate.tatoebaId,
            zh: candidate.zh,
            author: candidate.author,
            translation: { vi: '', en: candidate.en },
          })
        }
      />
    </div>
  )
}

type ExampleRowProps = {
  example: GrammarContentExample
  /** `Ví dụ {n}`, for the buttons' accessible names. */
  name: string
  first: boolean
  last: boolean
  onMove: (offset: -1 | 1) => void
  onRemove: () => void
  onChange: (example: GrammarContentExample) => void
}

function ExampleRow({ example, name, first, last, onMove, onRemove, onChange }: ExampleRowProps) {
  const id = useId()

  const setTranslation = (language: 'vi' | 'en', value: string) => {
    const translation = { ...example.translation, [language]: value }
    if (language === 'en' && value === '') delete translation.en
    onChange({ ...example, translation })
  }

  const field = (key: string, label: string, value: string, onValue: (value: string) => void, lang?: string) => (
    <div className="flex flex-col gap-1">
      <label htmlFor={`${id}-${key}`} className="text-sm font-medium">
        {label}
      </label>
      <input
        id={`${id}-${key}`}
        lang={lang}
        value={value}
        onChange={(event) => onValue(event.target.value)}
        className={inputClasses}
      />
    </div>
  )

  return (
    <li className="flex flex-col gap-2 px-4 py-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="font-medium">{name}</span>
        <div className="flex gap-1">
          <Button
            variant="secondary"
            className={smallButton}
            aria-label={`${text.topicSet.moveUp} ${name}`}
            disabled={first}
            onClick={() => onMove(-1)}
          >
            {text.topicSet.moveUp}
          </Button>
          <Button
            variant="secondary"
            className={smallButton}
            aria-label={`${text.topicSet.moveDown} ${name}`}
            disabled={last}
            onClick={() => onMove(1)}
          >
            {text.topicSet.moveDown}
          </Button>
          <Button variant="danger-quiet" className={smallButton} aria-label={`${text.topicSet.remove} ${name}`} onClick={onRemove}>
            {text.topicSet.remove}
          </Button>
        </div>
      </div>
      {'tatoebaId' in example ? (
        <>
          {/* Tatoeba's sentence, English translation and author are kept as published (CC BY 2.0 FR) */}
          <p lang="zh" className="font-hanzi text-lg">
            {example.zh}
          </p>
          <p lang="en" className="text-ink-muted">
            {example.translation.en}
          </p>
          <p className="text-sm text-ink-muted">{text.grammar.tatoeba(example.tatoebaId, example.author)}</p>
          {field('vi', text.grammar.translationVi, example.translation.vi, (value) => setTranslation('vi', value))}
        </>
      ) : (
        <div className="grid gap-2 sm:grid-cols-3">
          {field('zh', text.grammar.zh, example.zh, (zh) => onChange({ ...example, zh }), 'zh')}
          {field('vi', text.grammar.translationVi, example.translation.vi, (value) => setTranslation('vi', value))}
          {field('en', text.grammar.translationEn, example.translation.en ?? '', (value) => setTranslation('en', value))}
        </div>
      )}
    </li>
  )
}

type TatoebaPickerProps = {
  words: readonly string[]
  /** Ids of the Tatoeba sentences already in the note. */
  added: ReadonlySet<number>
  onAdd: (candidate: TatoebaCandidate) => void
}

function TatoebaPicker({ words, added, onAdd }: TatoebaPickerProps) {
  const titleId = useId()
  const { status, candidates, missingLevels, retry } = useTatoebaExamples(words)

  return (
    <section aria-labelledby={titleId} className="flex flex-col gap-2">
      <h2 id={titleId} className="text-lg font-semibold">
        {text.grammar.addTatoeba}
      </h2>
      {status === 'idle' && <p className="text-sm text-ink-muted">{text.grammar.tatoebaIdle}</p>}
      {status === 'loading' && (
        <p role="status" className="text-sm text-ink-muted">
          {text.grammar.tatoebaLoading}
        </p>
      )}
      {(status === 'error' || (status === 'ready' && missingLevels.length > 0)) && (
        <div className="flex flex-wrap items-center gap-3">
          <p role="alert" className="text-sm text-danger">
            {status === 'error' ? text.grammar.tatoebaError : text.grammar.tatoebaMissing(missingLevels)}
          </p>
          <Button variant="secondary" className="px-3 py-1.5 text-sm" onClick={retry}>
            {text.retry}
          </Button>
        </div>
      )}
      {status === 'ready' && candidates.length === 0 && <p className="text-sm text-ink-muted">{text.grammar.tatoebaNone}</p>}
      {candidates.length > 0 && (
        <ul className="divide-y divide-line rounded-2xl border border-line bg-surface">
          {candidates.map((candidate) => (
            <li key={candidate.tatoebaId} className="flex items-center justify-between gap-3 px-4 py-2">
              <span className="flex flex-col">
                <span lang="zh" className="font-hanzi text-lg">
                  {candidate.zh}
                </span>
                <span lang="en" className="text-sm text-ink-muted">
                  {candidate.en}
                </span>
                <span className="text-xs text-ink-muted">{text.grammar.tatoeba(candidate.tatoebaId, candidate.author)}</span>
              </span>
              {added.has(candidate.tatoebaId) ? (
                <span className="shrink-0 text-sm text-ink-muted">{text.topicSet.inSet}</span>
              ) : (
                <Button
                  variant="secondary"
                  className="shrink-0 px-3 py-1.5 text-sm"
                  aria-label={`${text.topicSet.add} ${candidate.zh}`}
                  onClick={() => onAdd(candidate)}
                >
                  {text.topicSet.add}
                </Button>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}

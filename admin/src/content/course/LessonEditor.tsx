import { useEffect, useId, useMemo, useRef, useState } from 'react'
import type { SupabaseClient } from '@supabase/supabase-js'
import { Button } from '../../../../src/components/ui/Button.tsx'
import { isValidSlug } from '../../../../src/features/content/localized.ts'
import { emptyReading, type ReadingContentWord } from '../../../../src/features/content/reading.ts'
import type { LessonContent } from '../../../../src/features/content/course.ts'
import type { TopicSetContent } from '../../../../src/features/content/topicSet.ts'
import { grammarPoints } from '../../../../src/data/grammar.ts'
import { text } from '../../text.ts'
import { listContent } from '../contentApi.ts'
import { useAnnotate } from '../reading/pinyinEngine.ts'
import { ReadingParagraphs } from '../reading/ReadingParagraphs.tsx'
import { ReadingTextInput } from '../reading/ReadingTextInput.tsx'
import { TopicSetItems } from '../topicSet/TopicSetItems.tsx'
import { Tabs } from '../../components/Tabs.tsx'
import { LessonQuestions } from './LessonQuestions.tsx'
import { LessonSentences } from './LessonSentences.tsx'

const inputClasses = 'w-full rounded-xl border border-line bg-surface px-3 py-2'
const bundledSlugs = grammarPoints.map((point) => point.id)

/** Rebuilt in the parser's key order: the course diff compares lessons as JSON. */
export function ordered(l: LessonContent): LessonContent {
  const { id, title, words, meanings, grammar, sentences, dialogue, questions } = l
  return {
    id,
    title,
    words,
    ...(meanings && Object.keys(meanings).length > 0 && { meanings }),
    grammar,
    sentences,
    dialogue,
    questions,
  }
}

type Props = {
  lesson: LessonContent
  /** Gets a function of the lesson as it is when applied: the editor's handlers can run after an await. */
  onChange: (update: (lesson: LessonContent) => LessonContent) => void
  client: SupabaseClient
  /** Text a review item points at (a word or a sentence): shown and focused when `n` changes. */
  focus?: { text: string; n: number }
  /** Given only while the course can be edited and no import runs: shows the "rebuild from PDF" button. */
  onRebuild?: () => void
}

const textOf = (el: Element) => Array.from(el.querySelectorAll('[role="group"] button'), (b) => b.textContent ?? '').join('')

/** The word button to focus for `target`: in the first sentence holding it, the word itself or one with a pinyin problem. */
function findTarget(root: HTMLElement, target: string): HTMLElement | null {
  const fieldset = Array.from(root.querySelectorAll('fieldset')).find((f) => textOf(f).includes(target))
  if (!fieldset) return null
  const words = Array.from(fieldset.querySelectorAll<HTMLElement>('[role="group"] button'))
  return words.find((b) => b.textContent === target) ?? words.find((b) => b.getAttribute('aria-invalid') === 'true') ?? words[0] ?? null
}

/** Everything of one lesson: title, words, grammar, example sentences, dialogue and questions. */
export function LessonEditor({ lesson, onChange, client, focus, onRebuild }: Props) {
  const id = useId()
  const root = useRef<HTMLElement>(null)
  const pending = useRef<string | null>(null)
  const { annotate, failed: engineFailed } = useAnnotate()
  const [grammarText, setGrammarText] = useState(lesson.grammar.join(', '))
  const [extraSlugs, setExtraSlugs] = useState<string[]>([])
  const [adding, setAdding] = useState(false)
  const [titleZh, setTitleZh] = useState('')
  const [body, setBody] = useState('')
  const [tab, setTab] = useState('words')
  const known = useMemo(() => new Set([...bundledSlugs, ...extraSlugs]), [extraSlugs])

  useEffect(() => {
    let cancelled = false
    // A failed list leaves the bundled notes as the only suggestions
    listContent(client, { kind: 'grammar' }).then(
      (rows) => !cancelled && setExtraSlugs(rows.map((row) => row.slug)),
      () => {},
    )
    return () => {
      cancelled = true
    }
  }, [client])

  // A review item was picked: open the tab holding its text, then (once shown) focus it
  useEffect(() => {
    if (!focus || !root.current) return
    // "Thiếu bản dịch: 你好" points at 你好
    const target = focus.text.slice(focus.text.lastIndexOf(': ') + 1).trim()
    const found = findTarget(root.current, target)
    const panel = found?.closest('[role="tabpanel"]')?.id.split('-panel-')[1]
    setTab(panel ?? 'words')
    pending.current = found ? target : null
  }, [focus?.n]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (pending.current === null || !root.current) return
    const found = findTarget(root.current, pending.current)
    pending.current = null
    found?.scrollIntoView?.({ block: 'center' })
    found?.focus()
  })

  const patch = (changes: Partial<LessonContent> | ((current: LessonContent) => Partial<LessonContent>)) =>
    onChange((current) => ordered({ ...current, ...(typeof changes === 'function' ? changes(current) : changes) }))
  const setTitle = (language: 'vi' | 'en', value: string) =>
    patch((current) => {
      const title = { ...current.title, [language]: value }
      if (title.en === '') delete title.en
      return { title }
    })

  const wordSet: TopicSetContent = {
    name: lesson.title,
    description: { vi: '' },
    icon: '',
    itemIds: lesson.words,
    meanings: lesson.meanings ?? {},
  }
  const invalid = lesson.grammar.filter((slug) => !isValidSlug(slug))
  const unknown = lesson.grammar.filter((slug) => isValidSlug(slug) && !known.has(slug))
  const { dialogue } = lesson
  const showInput = adding || dialogue !== null

  const sameWord = (a: ReadingContentWord, b: ReadingContentWord) => a.text === b.text && a.pinyin === b.pinyin
  const addToVocabulary = (word: ReadingContentWord) => {
    patch((current) => {
      const d = current.dialogue
      return d && !d.vocabulary.some((v) => sameWord(v, word)) ? { dialogue: { ...d, vocabulary: [...d.vocabulary, word] } } : {}
    })
  }

  return (
    <section ref={root} aria-label={text.course.lessonEditor} className="flex flex-col gap-6 rounded-xl border border-line bg-surface p-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="flex flex-col gap-1">
          <label htmlFor={`${id}-vi`} className="font-medium">
            {text.course.lessonTitleVi}
          </label>
          <input
            id={`${id}-vi`}
            value={lesson.title.vi}
            onChange={(event) => setTitle('vi', event.target.value)}
            className={inputClasses}
          />
        </div>
        <div className="flex flex-col gap-1">
          <label htmlFor={`${id}-en`} className="font-medium">
            {text.course.lessonTitleEn}
          </label>
          <input
            id={`${id}-en`}
            value={lesson.title.en ?? ''}
            onChange={(event) => setTitle('en', event.target.value)}
            className={inputClasses}
          />
        </div>
      </div>
      {onRebuild && (
        <div>
          <Button variant="secondary" onClick={onRebuild}>{text.rebuildLesson.open}</Button>
        </div>
      )}
      {engineFailed && (
        <p role="alert" className="text-danger">
          {text.reading.engineError}
        </p>
      )}

      <Tabs
        label={text.course.lessonEditor}
        selected={tab}
        onSelect={setTab}
        tabs={[
          { id: 'words', label: `${text.course.lesson.words} (${lesson.words.length})`, panel: (
            <>
      <section aria-label={text.course.lesson.words} className="flex flex-col gap-3">
        <h3 className="text-lg font-semibold">{text.course.lesson.words}</h3>
        <TopicSetItems content={wordSet} onChange={(next) => patch({ words: next.itemIds, meanings: next.meanings })} />
      </section>
            </>
          ) },
          { id: 'sentences', label: `${text.course.lesson.sentences} (${lesson.sentences.length})`, panel: (
            <>
      <LessonSentences sentences={lesson.sentences} onChange={(sentences) => patch({ sentences })} annotate={annotate} />
            </>
          ) },
          { id: 'dialogue', label: dialogue ? `${text.course.lesson.dialogue} ✓` : text.course.lesson.dialogue, panel: (
            <>
      <section aria-label={text.course.lesson.dialogue} className="flex flex-col gap-3">
        <h3 className="text-lg font-semibold">{text.course.lesson.dialogue}</h3>
        {showInput ? (
          <>
            <ReadingTextInput
              title={titleZh}
              body={body}
              onTitle={setTitleZh}
              onBody={setBody}
              paragraphCount={dialogue?.paragraphs.length ?? 0}
              onDraft={(draft) => {
                // Applied to the lesson as it is now: the draft arrives after the engine has loaded
                patch((current) => {
                  const base = current.dialogue ?? emptyReading()
                  return {
                    dialogue: {
                      ...base,
                      title: { ...draft.title, translation: base.title.translation },
                      ...(draft.paragraphs && { paragraphs: draft.paragraphs }),
                    },
                  }
                })
              }}
            />
            {dialogue && (
              <ReadingParagraphs
                paragraphs={dialogue.paragraphs}
                onChange={(paragraphs) => patch((current) => (current.dialogue ? { dialogue: { ...current.dialogue, paragraphs } } : {}))}
                annotate={annotate}
                onAddToVocabulary={addToVocabulary}
                isInVocabulary={(word) => dialogue.vocabulary.some((v) => sameWord(v, word))}
              />
            )}
            {dialogue && (
              <div>
                <Button
                  variant="danger-quiet"
                  onClick={() => {
                    setAdding(false)
                    patch({ dialogue: null })
                  }}
                >
                  {text.course.lesson.removeDialogue}
                </Button>
              </div>
            )}
          </>
        ) : (
          <div>
            <Button variant="secondary" onClick={() => setAdding(true)}>
              {text.course.lesson.addDialogue}
            </Button>
          </div>
        )}
      </section>
            </>
          ) },
          { id: 'questions', label: `${text.course.lesson.questionsTab} (${lesson.questions.length})`, panel: (
            <>
      <LessonQuestions questions={lesson.questions} dialogue={lesson.dialogue} onChange={(questions) => patch({ questions })} />
            </>
          ) },
          { id: 'grammar', label: `${text.course.lesson.grammar} (${lesson.grammar.length})`, panel: (
            <>
      <section aria-label={text.course.lesson.grammar} className="flex flex-col gap-1">
        <h3 className="text-lg font-semibold">{text.course.lesson.grammar}</h3>
        <label htmlFor={`${id}-grammar`} className="font-medium">
          {text.course.lesson.grammarSlugs}
        </label>
        <input
          id={`${id}-grammar`}
          list={`${id}-slugs`}
          value={grammarText}
          autoComplete="off"
          onChange={(event) => {
            setGrammarText(event.target.value)
            patch({
              grammar: [
                ...new Set(
                  event.target.value
                    .split(',')
                    .map((s) => s.trim())
                    .filter(Boolean),
                ),
              ],
            })
          }}
          className={inputClasses}
        />
        <datalist id={`${id}-slugs`}>
          {[...known].map((slug) => (
            <option key={slug} value={slug} />
          ))}
        </datalist>
        {invalid.length > 0 && (
          <p role="alert" className="text-sm text-danger">
            {text.course.lesson.grammarInvalid(invalid.join(', '))}
          </p>
        )}
        {unknown.length > 0 && <p className="text-sm text-ink-muted">{text.course.lesson.grammarUnknown(unknown.join(', '))}</p>}
      </section>
            </>
          ) },
        ]}
      />
    </section>
  )
}

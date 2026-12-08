import { useEffect, useId, useMemo, useState } from 'react'
import type { SupabaseClient } from '@supabase/supabase-js'
import { Button } from '../../../../src/components/ui/Button.tsx'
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
  onChange: (lesson: LessonContent) => void
  client: SupabaseClient
}

/** Everything of one lesson: title, words, grammar, example sentences, dialogue and questions. */
export function LessonEditor({ lesson, onChange, client }: Props) {
  const id = useId()
  const { annotate, failed: engineFailed } = useAnnotate()
  const [grammarText, setGrammarText] = useState(lesson.grammar.join(', '))
  const [extraSlugs, setExtraSlugs] = useState<string[]>([])
  const [adding, setAdding] = useState(false)
  const [titleZh, setTitleZh] = useState('')
  const [body, setBody] = useState('')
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

  const patch = (changes: Partial<LessonContent>) => onChange(ordered({ ...lesson, ...changes }))
  const setTitle = (language: 'vi' | 'en', value: string) => {
    const title = { ...lesson.title, [language]: value }
    if (title.en === '') delete title.en
    patch({ title })
  }

  const wordSet: TopicSetContent = {
    name: lesson.title,
    description: { vi: '' },
    icon: '',
    itemIds: lesson.words,
    meanings: lesson.meanings ?? {},
  }
  const unknown = lesson.grammar.filter((slug) => !known.has(slug))
  const { dialogue } = lesson
  const showInput = adding || dialogue !== null

  const sameWord = (a: ReadingContentWord, b: ReadingContentWord) => a.text === b.text && a.pinyin === b.pinyin
  const addToVocabulary = (word: ReadingContentWord) => {
    if (dialogue && !dialogue.vocabulary.some((v) => sameWord(v, word)))
      patch({
        dialogue: { ...dialogue, vocabulary: [...dialogue.vocabulary, word] },
      })
  }

  return (
    <section aria-label={text.course.lessonEditor} className="flex flex-col gap-6 rounded-xl border border-line p-4">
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
      {engineFailed && (
        <p role="alert" className="text-danger">
          {text.reading.engineError}
        </p>
      )}

      <section aria-label={text.course.lesson.words} className="flex flex-col gap-3">
        <h3 className="text-lg font-semibold">{text.course.lesson.words}</h3>
        <TopicSetItems content={wordSet} onChange={(next) => patch({ words: next.itemIds, meanings: next.meanings })} />
      </section>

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
        {unknown.length > 0 && <p className="text-sm text-ink-muted">{text.course.lesson.grammarUnknown(unknown.join(', '))}</p>}
      </section>

      <LessonSentences sentences={lesson.sentences} onChange={(sentences) => patch({ sentences })} annotate={annotate} />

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
                const base = dialogue ?? emptyReading()
                patch({
                  dialogue: {
                    ...base,
                    title: {
                      ...draft.title,
                      translation: base.title.translation,
                    },
                    ...(draft.paragraphs && { paragraphs: draft.paragraphs }),
                  },
                })
              }}
            />
            {dialogue && (
              <ReadingParagraphs
                paragraphs={dialogue.paragraphs}
                onChange={(paragraphs) => patch({ dialogue: { ...dialogue, paragraphs } })}
                annotate={annotate}
                onAddToVocabulary={addToVocabulary}
                isInVocabulary={(word) => dialogue.vocabulary.some((v) => sameWord(v, word))}
              />
            )}
            {dialogue && (
              <div>
                <Button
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
            <Button onClick={() => setAdding(true)}>{text.course.lesson.addDialogue}</Button>
          </div>
        )}
      </section>

      <LessonQuestions questions={lesson.questions} onChange={(questions) => patch({ questions })} />
    </section>
  )
}

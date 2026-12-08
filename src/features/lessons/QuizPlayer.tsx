import { useEffect, useRef, useState } from 'react'
import { Button } from '../../components/ui/Button.tsx'
import { seededRandom } from '../../lib/random.ts'
import { t } from '../../i18n/index.ts'
import type { LessonContent } from '../content/course.ts'
import { LoadEntries } from '../dictionary/components/LoadEntries.tsx'
import { useDictionary } from '../dictionary/dictionaryContext.ts'
import { getStudyItem, listStudyItems } from '../dictionary/studyItem.ts'
import { useGrammarNotes } from '../grammar/useGrammarNotes.ts'
import { MeaningResolverContext } from '../meanings/meaningContext.ts'
import type { MeaningResolver } from '../meanings/resolveMeaning.ts'
import { canSpeak } from '../speech/speech.ts'
import { LessonStepView } from './components/LessonStepView.tsx'
import { WaitForVoices } from './LessonPlayer.tsx'
import { MIN_QUIZ_QUESTIONS, quizSteps, type LessonStep } from './steps.ts'
import { useLessonMeanings } from './useLessonMeanings.ts'

type QuizResult = { correct: number; graded: number }
type Chunk = { lesson: LessonContent; count: number }

type QuizPlayerProps = {
  chunks: Chunk[]
  /** Called after each chunk; true ends the quiz early. */
  stopAfter?: (result: QuizResult) => boolean
  onDone: (results: QuizResult[]) => void
  onExit: () => void
}

/** Questions only, one answer each, no retries; never writes progress. */
export function QuizPlayer(props: QuizPlayerProps) {
  // shortcut: the merged lesson is only a meaning source, built from the first render's chunks
  const [merged] = useState<LessonContent>(() => ({
    ...props.chunks[0]!.lesson,
    id: 'quiz',
    words: props.chunks.flatMap((c) => c.lesson.words),
    meanings: Object.assign({}, ...props.chunks.map((c) => c.lesson.meanings)),
  }))
  const meanings = useLessonMeanings(merged)
  return (
    <LoadEntries itemIds={merged.words}>
      <WaitForVoices>
        <QuizSession {...props} meanings={meanings} />
      </WaitForVoices>
    </LoadEntries>
  )
}

function QuizSession(props: QuizPlayerProps & { meanings: MeaningResolver }) {
  const [meanings] = useState(() => props.meanings)
  return (
    <MeaningResolverContext value={meanings}>
      <QuizBody {...props} meanings={meanings} />
    </MeaningResolverContext>
  )
}

function QuizBody({ chunks, stopAfter, onDone, onExit, meanings }: QuizPlayerProps & { meanings: MeaningResolver }) {
  const dictionary = useDictionary()
  const grammarNotes = useGrammarNotes()
  const [parts] = useState<LessonStep[][]>(() => {
    const pool = listStudyItems(dictionary)
    const random = seededRandom(Math.floor(Math.random() * 2 ** 31))
    // A chunk with no questions drops out (it would stall the quiz)
    return chunks.map(({ lesson, count }) =>
      quizSteps(
        lesson,
        { items: (id) => getStudyItem(dictionary, id), grammar: (slug) => grammarNotes.find((n) => n.id === slug), pool, canSpeak: canSpeak(), random, meanings },
        count,
      ),
    ).filter((part) => part.length > 0)
  })
  const total = parts.reduce((sum, part) => sum + part.length, 0)
  const [pos, setPos] = useState({ chunk: 0, index: 0, correct: 0 })
  const [results, setResults] = useState<QuizResult[]>([])
  const [done, setDone] = useState(false)
  // A double tap must not answer the next question too
  const handled = useRef('')

  const doneOnce = useRef(false)
  useEffect(() => {
    if (!done || doneOnce.current) return
    doneOnce.current = true
    onDone(results)
  }, [done, results, onDone])

  if (total < MIN_QUIZ_QUESTIONS) {
    return (
      <div className="flex flex-col gap-4">
        <p>{t('quiz.tooFew')}</p>
        <Button variant="secondary" className="self-start" onClick={onExit}>
          {t('quiz.back')}
        </Button>
      </div>
    )
  }
  if (done) return null

  const part = parts[pos.chunk]!
  const step = part[pos.index]!
  const key = `${pos.chunk}:${pos.index}`
  const answer = (correct: boolean, record?: () => void) => {
    if (handled.current === key) return
    handled.current = key
    record?.()
    const next = { ...pos, correct: pos.correct + (correct ? 1 : 0) }
    if (pos.index + 1 < part.length) return setPos({ ...next, index: pos.index + 1 })
    const result = { correct: next.correct, graded: part.length }
    setResults([...results, result])
    if (pos.chunk + 1 >= parts.length || stopAfter?.(result)) setDone(true)
    else setPos({ chunk: pos.chunk + 1, index: 0, correct: 0 })
  }
  const before = parts.slice(0, pos.chunk).reduce((sum, p) => sum + p.length, 0) + pos.index
  return (
    <LessonStepView
      key={key}
      step={step}
      progressText={t('quiz.progress', { current: before + 1, total })}
      value={before}
      max={total}
      onAnswer={answer}
      onContinue={() => answer(false)}
      onExit={onExit}
    />
  )
}

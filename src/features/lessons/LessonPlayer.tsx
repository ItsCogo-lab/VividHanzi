import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Button } from '../../components/ui/Button.tsx'
import { seededRandom } from '../../lib/random.ts'
import { t } from '../../i18n/index.ts'
import type { LessonContent } from '../content/course.ts'
import { useCourseProgress } from '../courses/courseProgressContext.ts'
import { LoadEntries } from '../dictionary/components/LoadEntries.tsx'
import { useDictionary } from '../dictionary/dictionaryContext.ts'
import { getStudyItem, listStudyItems } from '../dictionary/studyItem.ts'
import { useGrammarNotes } from '../grammar/useGrammarNotes.ts'
import { MeaningResolverContext } from '../meanings/meaningContext.ts'
import type { MeaningResolver } from '../meanings/resolveMeaning.ts'
import { ExerciseView } from '../practice/components/ExerciseView.tsx'
import { SessionFrame } from '../practice/components/SessionFrame.tsx'
import { createExerciseResult } from '../practice/session.ts'
import type { Exercise } from '../practice/types.ts'
import { useProgress } from '../progress/progressContext.ts'
import { canSpeak } from '../speech/speech.ts'
import { ComprehensionQuestion } from './components/ComprehensionQuestion.tsx'
import { DialogueStep } from './components/DialogueStep.tsx'
import { FillBlankQuestion } from './components/FillBlankQuestion.tsx'
import { GrammarStep } from './components/GrammarStep.tsx'
import { IntroStep } from './components/IntroStep.tsx'
import { ListenChoiceQuestion } from './components/ListenChoiceQuestion.tsx'
import { SentenceOrderQuestion } from './components/SentenceOrderQuestion.tsx'
import { LessonSummary, PASS_SCORE } from './LessonSummary.tsx'
import { answerStep, continueStep, isFinished, lessonFingerprint, lessonScore, startLessonSession, type LessonSessionState } from './session.ts'
import { buildLessonSteps } from './steps.ts'
import { useLessonMeanings } from './useLessonMeanings.ts'

/** The longest the player waits for the browser's voices (Chrome lists none at first). */
export const VOICES_WAIT_MS = 1000

type LessonPlayerProps = {
  lesson: LessonContent
  /** Needed to save progress. */
  courseSlug?: string
  /** false (admin preview): never writes course progress or SRS. */
  persist: boolean
  onExit: () => void
  onFinished?: (score: number) => void
  /** "Next lesson" button of the summary; hidden without it. */
  onNext?: () => void
}

export function LessonPlayer(props: LessonPlayerProps) {
  const { lesson } = props
  const meanings = useLessonMeanings(lesson)
  const [attempt, setAttempt] = useState(0)
  return (
    <LoadEntries itemIds={lesson.words}>
      <WaitForVoices>
        <LessonSession key={attempt} {...props} meanings={meanings} onRetry={() => setAttempt((n) => n + 1)} />
      </WaitForVoices>
    </LoadEntries>
  )
}

/** One resolver per session: the steps are built from it once, so later changes (content sync) must not reach the screen. */
function LessonSession(props: LessonPlayerProps & { meanings: MeaningResolver; onRetry: () => void }) {
  const [meanings] = useState(() => props.meanings)
  return (
    <MeaningResolverContext value={meanings}>
      <LessonSessionBody {...props} meanings={meanings} />
    </MeaningResolverContext>
  )
}

const voicesSettled = () => canSpeak() || !('speechSynthesis' in globalThis)

/** Steps depend on whether the device can speak, so wait (briefly) until that is known. */
function WaitForVoices({ children }: { children: ReactNode }) {
  const [ready, setReady] = useState(voicesSettled)
  useEffect(() => {
    if (ready) return
    const synth = globalThis.speechSynthesis
    const done = () => setReady(true)
    synth.addEventListener('voiceschanged', done, { once: true })
    const timer = window.setTimeout(done, VOICES_WAIT_MS)
    return () => {
      synth.removeEventListener('voiceschanged', done)
      window.clearTimeout(timer)
    }
  }, [ready])
  if (!ready) {
    return (
      <p role="status" className="text-ink-muted">
        {t('lesson.loading')}
      </p>
    )
  }
  return children
}

function LessonSessionBody({
  lesson,
  courseSlug,
  persist,
  onExit,
  onFinished,
  onNext,
  meanings,
  onRetry,
}: LessonPlayerProps & { meanings: MeaningResolver; onRetry: () => void }) {
  const dictionary = useDictionary()
  const grammarNotes = useGrammarNotes()
  const { progress: courseProgress, setCurrent, markLessonDone, clearCurrent } = useCourseProgress()
  const { recordResult, introduceItem } = useProgress()
  const course = persist ? courseSlug : undefined

  // Built once: resumes the saved position when the lesson comes out the same, else starts over
  const [setup] = useState(() => {
    const speaks = canSpeak()
    const pool = listStudyItems(dictionary)
    const build = (seed: number) => {
      const steps = buildLessonSteps(lesson, {
        items: (id) => getStudyItem(dictionary, id),
        grammar: (slug) => grammarNotes.find((note) => note.id === slug),
        pool,
        canSpeak: speaks,
        random: seededRandom(seed),
        meanings,
      })
      return { steps, seed, fingerprint: lessonFingerprint(steps, speaks) }
    }
    const saved = course === undefined ? undefined : courseProgress[course]?.current
    if (saved?.lessonId === lesson.id) {
      const resumed = build(saved.seed)
      if (resumed.fingerprint === saved.fingerprint && Number.isInteger(saved.step) && saved.step >= 0 && saved.step <= resumed.steps.length) {
        return { ...resumed, startAt: saved.step, firstTry: saved.firstTry }
      }
    }
    return { ...build(Math.floor(Math.random() * 2 ** 31)), startAt: 0, firstTry: undefined }
  })
  const [state, setState] = useState(() => startLessonSession(setup.steps, setup.startAt, setup.firstTry))
  const originalCount = setup.steps.length - setup.startAt
  // A double tap on "Continue" must not skip the next step too
  const handled = useRef(-1)
  const once = (action: () => void) => {
    if (handled.current === state.index) return
    handled.current = state.index
    action()
  }
  const advance = (next: LessonSessionState) => {
    setState(next)
    if (course === undefined || isFinished(next)) return
    // Leaving during the retry part saves step = steps.length: the score is kept (firstTry), the retries are skipped on resume
    const step = next.index < originalCount ? next.queue[next.index]!.origin : setup.steps.length
    setCurrent(course, {
      lessonId: lesson.id,
      step,
      seed: setup.seed,
      fingerprint: setup.fingerprint,
      firstTry: next.firstTry,
      updatedAt: new Date().toISOString(),
    })
  }

  const finished = isFinished(state)
  const finishedOnce = useRef(false)
  useEffect(() => {
    if (!finished || finishedOnce.current) return
    finishedOnce.current = true
    const score = lessonScore(state)
    if (course !== undefined) {
      if (score >= PASS_SCORE) {
        markLessonDone(course, lesson.id, score)
        lesson.words.forEach(introduceItem)
      } else {
        clearCurrent(course)
      }
    }
    onFinished?.(score)
  }, [finished, state, course, lesson, markLessonDone, clearCurrent, introduceItem, onFinished])

  if (finished) {
    return (
      <LessonSummary
        score={lessonScore(state)}
        newWords={lesson.words.length}
        missed={state.missed}
        onRetry={onRetry}
        onExit={onExit}
        onNext={onNext}
      />
    )
  }

  const step = state.queue[state.index]!
  const next = () => once(() => advance(continueStep(state)))
  const answer = (correct: boolean, record?: () => void) =>
    once(() => {
      record?.()
      advance(answerStep(state, correct))
    })
  const progressText = t('lesson.progress', { current: state.index + setup.startAt + 1, total: state.queue.length + setup.startAt })

  const renderStep = (lookUp: Parameters<Parameters<typeof SessionFrame>[0]['children']>[0]) => {
    const practice = (exercise: Exercise) => (
      <ExerciseView
        exercise={exercise}
        dictionary={dictionary}
        onAnswer={(correct, skills) =>
          answer(correct, course !== undefined ? () => recordResult(createExerciseResult(exercise, correct, skills)) : undefined)
        }
        onSkip={next}
        onLookUp={lookUp}
      />
    )
    switch (step.kind) {
      case 'intro':
        return <IntroStep item={step.item} onContinue={next} />
      case 'grammar':
        return <GrammarStep note={step.note} onContinue={next} />
      case 'dialogue':
        return <DialogueStep content={step.reading} onContinue={next} />
      case 'practice':
        return practice(step.exercise)
      case 'writing':
        return practice({ type: 'writing', item: step.item })
      case 'lesson': {
        const { exercise } = step
        switch (exercise.type) {
          case 'listen-choice':
            return <ListenChoiceQuestion exercise={exercise} onAnswer={answer} />
          case 'sentence-order':
            return <SentenceOrderQuestion exercise={exercise} onAnswer={answer} />
          case 'fill-blank':
            return <FillBlankQuestion exercise={exercise} onAnswer={answer} />
          case 'comprehension':
            return <ComprehensionQuestion exercise={exercise} onAnswer={answer} />
        }
      }
    }
  }

  return (
    <SessionFrame progressText={progressText} value={state.index + setup.startAt} max={state.queue.length + setup.startAt}>
      {(lookUp) => (
        <>
          <Button variant="secondary" className="self-start px-3 py-1.5 text-sm" onClick={onExit}>
            {t('lesson.exit')}
          </Button>
          {/* key: each step starts from scratch */}
          <div key={state.index}>{renderStep(lookUp)}</div>
        </>
      )}
    </SessionFrame>
  )
}

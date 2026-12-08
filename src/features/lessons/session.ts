import type { StudyItem } from '../dictionary/studyItem.ts'
import type { LessonStep } from './steps.ts'

/** A step in the queue; retries keep the `origin` (index in the lesson's steps) of the step they copy. */
export type QueuedStep = LessonStep & { origin: number }

export interface LessonSessionState {
  queue: QueuedStep[]
  index: number
  /** Retries queued so far, by origin. */
  attempts: Record<number, number>
  /** Only the first attempt of each graded step counts. */
  firstTry: { correct: number; graded: number }
  missed: StudyItem[]
}

const MAX_RETRIES = 2

export const isGraded = (step: LessonStep): boolean => step.kind === 'practice' || step.kind === 'lesson' || step.kind === 'writing'

export function startLessonSession(
  steps: LessonStep[],
  startAt = 0,
  firstTry: LessonSessionState['firstTry'] = { correct: 0, graded: 0 },
): LessonSessionState {
  const queue = steps.map((step, origin): QueuedStep => ({ ...step, origin })).slice(startAt)
  return { queue, index: 0, attempts: {}, firstTry: { ...firstTry }, missed: [] }
}

export const isFinished = (state: LessonSessionState): boolean => state.index >= state.queue.length

export const continueStep = (state: LessonSessionState): LessonSessionState => ({ ...state, index: state.index + 1 })

/**
 * The words a wrong answer is about: the item of practice, writing and listen-choice steps.
 * Sentence-order, fill-blank and comprehension are about sentences, not StudyItems: none.
 */
function stepItem(step: LessonStep): StudyItem | undefined {
  if (step.kind === 'practice' || step.kind === 'writing') return step.kind === 'practice' ? step.exercise.item : step.item
  if (step.kind === 'lesson' && step.exercise.type === 'listen-choice') return step.exercise.item
  return undefined
}

export function answerStep(state: LessonSessionState, correct: boolean): LessonSessionState {
  const step = state.queue[state.index]
  if (!step || !isGraded(step)) return continueStep(state)
  const retries = state.attempts[step.origin] ?? 0
  const next: LessonSessionState = { ...state, index: state.index + 1 }
  if (retries === 0) {
    next.firstTry = { correct: state.firstTry.correct + (correct ? 1 : 0), graded: state.firstTry.graded + 1 }
  }
  if (correct) return next
  const item = stepItem(step)
  if (item && !state.missed.some((m) => m.entry.id === item.entry.id)) next.missed = [...state.missed, item]
  if (retries < MAX_RETRIES) {
    next.queue = [...state.queue, step]
    next.attempts = { ...state.attempts, [step.origin]: retries + 1 }
  }
  return next
}

export const lessonScore = ({ firstTry }: LessonSessionState): number => (firstTry.graded ? firstTry.correct / firstTry.graded : 1)

/** Changes when the lesson would be built differently: step kinds, exercise types or speech. */
export function lessonFingerprint(steps: LessonStep[], canSpeak: boolean): string {
  const kinds = steps.map((s) => (s.kind === 'practice' || s.kind === 'lesson' ? `${s.kind}:${s.exercise.type}` : s.kind))
  return `${canSpeak ? 's' : 'm'}|${kinds.join(',')}`
}

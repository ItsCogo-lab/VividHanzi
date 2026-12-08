import type { RandomFn } from '../../lib/random.ts'
import type { LessonContent } from '../content/course.ts'
import type { ReadingContent } from '../content/reading.ts'
import type { StudyItem, StudyItemId } from '../dictionary/studyItem.ts'
import type { GrammarNote } from '../grammar/types.ts'
import type { MeaningResolver } from '../meanings/resolveMeaning.ts'
import { meaningChoiceDefinition } from '../practice/choiceExercises.ts'
import { matchMeaningDefinition } from '../practice/matchExercises.ts'
import type { Exercise } from '../practice/types.ts'
import { buildFillBlank, buildListenChoice, buildSentenceOrder } from './exercises.ts'
import type { LessonExercise } from './types.ts'

export type LessonStep =
  | { kind: 'intro'; item: StudyItem }
  | { kind: 'grammar'; note: GrammarNote }
  | { kind: 'practice'; exercise: Exercise }
  | { kind: 'lesson'; exercise: LessonExercise }
  | { kind: 'writing'; item: StudyItem }
  | { kind: 'dialogue'; reading: ReadingContent }

export interface LessonStepDeps {
  items: (id: StudyItemId) => StudyItem | undefined
  grammar: (slug: string) => GrammarNote | undefined
  pool: readonly StudyItem[]
  canSpeak: boolean
  random: RandomFn
  meanings: MeaningResolver
}

const MAX_STEPS = 15
const MATCH_EVERY = 3
const MAX_LISTEN_ORDERS = 2
const HAN = /\p{Script=Han}/u

/** Intros are never dropped, then the dialogue, then grammar; exercises go last-first. */
const PRIORITY: Record<LessonStep['kind'], number> = { intro: 0, dialogue: 1, grammar: 2, writing: 3, practice: 4, lesson: 4 }

export function buildLessonSteps(lesson: LessonContent, deps: LessonStepDeps): LessonStep[] {
  const { pool, canSpeak, random, meanings } = deps
  const words = lesson.words.flatMap((id) => deps.items(id) ?? [])
  const hanzi = words.map((item) => item.entry.hanzi)
  const steps: LessonStep[] = []
  const lessonStep = (exercise: LessonExercise | null) => {
    if (exercise) steps.push({ kind: 'lesson', exercise })
  }

  words.forEach((item, index) => {
    steps.push({ kind: 'intro', item })
    const practice = (): LessonStep | null =>
      meaningChoiceDefinition.canBuild(item, pool)
        ? { kind: 'practice', exercise: meaningChoiceDefinition.build(item, pool, random, meanings) }
        : null
    const listen = (): LessonStep | null => {
      const exercise = canSpeak ? buildListenChoice(item, pool, random) : null
      return exercise && { kind: 'lesson', exercise }
    }
    // Alternate meaning and listening; the other one is the fallback.
    const [first, second] = canSpeak && index % 2 === 1 ? [listen, practice] : [practice, listen]
    const step = first() ?? second()
    if (step) steps.push(step)
    if ((index + 1) % MATCH_EVERY === 0 && matchMeaningDefinition.canBuild(item, pool)) {
      steps.push({ kind: 'practice', exercise: matchMeaningDefinition.build(item, pool, random, meanings) })
    }
  })

  const usedBlank = new Set<number>()
  for (const slug of lesson.grammar) {
    const note = deps.grammar(slug)
    if (!note) continue
    steps.push({ kind: 'grammar', note })
    for (const [i, sentence] of lesson.sentences.entries()) {
      if (sentence.blank === undefined || usedBlank.has(i)) continue
      const exercise = buildFillBlank(sentence, hanzi, random)
      if (!exercise) continue
      usedBlank.add(i)
      lessonStep(exercise)
      break
    }
  }

  lesson.sentences.forEach((sentence, i) => {
    lessonStep(buildSentenceOrder(sentence, hanzi, random, false))
    if (canSpeak && i < MAX_LISTEN_ORDERS) lessonStep(buildSentenceOrder(sentence, hanzi, random, true))
  })

  const writing = words.find((item) => HAN.test(item.entry.hanzi))
  if (writing) steps.push({ kind: 'writing', item: writing })
  if (lesson.dialogue) steps.push({ kind: 'dialogue', reading: lesson.dialogue })
  for (const question of lesson.questions) lessonStep({ type: 'comprehension', question })

  // Keep by priority (stable, so later exercises go first), then show in generated order.
  const keep = new Set<number>()
  steps
    .map((step, index) => ({ index, priority: PRIORITY[step.kind] }))
    .sort((a, b) => a.priority - b.priority || a.index - b.index)
    .forEach(({ index, priority }) => {
      if (priority === 0 || keep.size < MAX_STEPS) keep.add(index)
    })
  return steps.filter((_, index) => keep.has(index))
}

import { useMemo } from 'react'
import type { LessonContent } from '../content/course.ts'
import { buildMeaningIndex, createMeaningResolver, type MeaningResolver } from '../meanings/resolveMeaning.ts'
import { useSettings } from '../settings/settingsContext.ts'
import { useStudySets } from '../studySets/useStudySets.ts'
import type { SetMeaning, StudySet } from '../studySets/types.ts'

/** The lesson as a topic set (first in line), so its teacher-written meanings beat the dictionary's. */
export function useLessonMeanings(lesson: LessonContent): MeaningResolver {
  const studySets = useStudySets()
  const { meaningLanguage } = useSettings().settings
  return useMemo(() => {
    const meanings: StudySet['meanings'] = {}
    for (const [id, text] of Object.entries(lesson.meanings ?? {})) {
      if (text) meanings[id as keyof typeof meanings] = { kind: 'localized', text } satisfies SetMeaning
    }
    const set: StudySet = { id: `lesson-${lesson.id}`, type: 'topic', name: '', description: '', itemIds: lesson.words, meanings }
    return createMeaningResolver({ language: meaningLanguage, setId: set.id }, buildMeaningIndex([set, ...studySets]))
  }, [lesson, studySets, meaningLanguage])
}

import { useMemo, useRef, useState, type ReactNode } from 'react'
import type { KeyValueStorage } from '../../lib/storage.ts'
import { CourseProgressContext, type CourseProgressContextValue } from './courseProgressContext.ts'
import {
  clearCurrent,
  loadCourseProgress,
  markLessonDone,
  markLessonsDone,
  saveCourseProgress,
  setCurrent,
  startCourse,
  type CourseProgress,
} from './progress.ts'

type CourseProgressProviderProps = {
  children: ReactNode
  storage?: KeyValueStorage
}

/** Loads at startup; every change is saved at once through the provider's storage (the sync observer sees it). */
export function CourseProgressProvider({ children, storage }: CourseProgressProviderProps) {
  const [progress, setProgress] = useState(() => loadCourseProgress(storage))
  // Latest value, so two updates in the same tick build on each other
  const latest = useRef(progress)

  const value = useMemo<CourseProgressContextValue>(() => {
    const update = (change: (current: CourseProgress) => CourseProgress) => {
      const next = change(latest.current)
      latest.current = next
      setProgress(next)
      saveCourseProgress(next, storage)
    }
    return {
      progress,
      markLessonDone: (course, lessonId, score) =>
        update((current) => markLessonDone(current, course, lessonId, score, new Date())),
      markLessonsDone: (course, lessonIds, score) =>
        update((current) => markLessonsDone(current, course, lessonIds, score, new Date())),
      startCourse: (course) => update((current) => startCourse(current, course)),
      setCurrent: (course, current) => update((p) => setCurrent(p, course, current)),
      clearCurrent: (course) => update((p) => clearCurrent(p, course)),
    }
  }, [progress, storage])

  return <CourseProgressContext value={value}>{children}</CourseProgressContext>
}

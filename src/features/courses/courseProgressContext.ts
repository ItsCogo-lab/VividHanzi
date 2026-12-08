import { createContext, use } from 'react'
import type { CourseProgress, CurrentLesson } from './progress.ts'

export interface CourseProgressContextValue {
  progress: CourseProgress
  markLessonDone: (course: string, lessonId: string, score: number) => void
  markLessonsDone: (course: string, lessonIds: string[], score: number) => void
  startCourse: (course: string) => void
  setCurrent: (course: string, current: CurrentLesson) => void
  clearCurrent: (course: string) => void
}

export const CourseProgressContext = createContext<CourseProgressContextValue | null>(null)

/** The user's course progress. Requires a <CourseProgressProvider> above. */
export function useCourseProgress(): CourseProgressContextValue {
  const value = use(CourseProgressContext)
  if (!value) throw new Error('useCourseProgress must be used within <CourseProgressProvider>')
  return value
}

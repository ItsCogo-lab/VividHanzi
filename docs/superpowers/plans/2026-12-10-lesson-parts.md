# Lesson Parts Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** In the learner app, published lessons with more than 8 words play as parts of at most 8 words each.

**Architecture:** A pure `splitCourse` in `src/features/courses/lessonParts.ts` replaces each long lesson with its parts. `usePublishedCourses` applies it, so every course page sees parts as ordinary lessons. Course data and admin are unchanged.

**Tech Stack:** React 19, TypeScript, Vitest.

**Spec:** `docs/superpowers/specs/2026-12-10-lesson-parts-design.md`

## Global Constraints

- A lesson with 8 words or fewer is returned unchanged, with the same id and the same object.
- Number of parts: `n = ceil(words / 8)`. Words are spread evenly in book order: sizes differ by at most 1, and larger parts come first (23 → 8, 8, 7).
- Part id is `<lesson id>~<k>`, with k counted from 1.
- Part title: `vi: '<vi> · Phần k/n'`. `en: '<en> · Part k/n'` only when the lesson has `en`.
- Code style: single quotes, no semicolons.

## Review Focus

- A sentence that uses words from part 1 and part 3 goes to part 3. A sentence with no lesson word goes to the last part.
- A sentence with `blank` goes to the last part, whatever its words.
- If the dialogue is `null`, the parts are still valid, and every part has no questions.
- A course with no long lessons is returned unchanged (same object), so the memo does not churn.
- Word ids: `char:很` / `word:高兴`. The hanzi is the part after the first `:`.

---

### Task 1: Split long lessons into parts

**Files:**
- Create: `src/features/courses/lessonParts.ts`
- Create: `src/features/courses/lessonParts.test.ts`
- Modify: `src/features/courses/usePublishedCourses.ts` (wrap `parseCourseContent(item.data)` result with `splitCourse`)

**Interfaces:**
- Produces: `export const PART_SIZE = 8`, `export function splitLesson(lesson: LessonContent): LessonContent[]`, `export function splitCourse(course: CourseContent): CourseContent`

- [ ] **Step 1: Write the failing tests** in `lessonParts.test.ts`:
  - `keeps a lesson of 8 words as it is`: `splitLesson(l8)` is `[l8]` (toBe on element).
  - `splits 23 words into 8, 8, 7 with ids and titles`: the ids are `['L~1','L~2','L~3']`. The word counts are `[8,8,7]`. The title is `{ vi: 'Chào · Phần 2/3', en: 'Hi · Part 2/3' }`. Without `en`, the title has no `en` key.
  - `puts a plain sentence in the part where its last lesson word is introduced`.
  - `puts a sentence without lesson words in the last part`.
  - `puts blank sentences, grammar, dialogue and questions in the last part only`: earlier parts have `grammar: []`, `dialogue: null`, `questions: []`.
  - `copies meanings into every part`.
  - `splitCourse returns the same course when nothing is long`. It also replaces a long lesson with its parts inside its chapter.
- [ ] **Step 2:** Run `npx vitest run src/features/courses/lessonParts.test.ts`. Expected: FAIL, because the module is missing.
- [ ] **Step 3:** Implement `lessonParts.ts`, then apply it in `usePublishedCourses`.
- [ ] **Step 4:** Run the full suite, `npx tsc -b` and `npm run lint` (7 warning lines). Expected: all pass.
- [ ] **Step 5:** Commit with the message "Lessons: long lessons play as parts of at most 8 words".

# Courses 4: Course List, Path, Today Card, Navigation, Placement — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A learner can open "Khoá học", see published courses by level, follow a course's chapters and lessons with lock/open/done status, continue with one tap from Home, test out of a lesson, and on day one start from zero or take a placement test.

**Architecture:** Pure path logic (`src/features/courses/path.ts`) decides lesson status, "continue", placement chunks and results; course progress gains two writes (`markLessonsDone`, `startCourse`). A `QuizPlayer` (graded steps only, no retries, no saving) serves both test-out and placement; it shares the step screen with `LessonPlayer` through an extracted `LessonStepView`. New pages under `src/pages/courses/`, a `CourseToday` block in the Home "Today" card, and the 5-item navigation.

**Tech Stack:** React 19, TypeScript strict (noUncheckedIndexedAccess), React Router, Tailwind v4, Vitest + Testing Library.

**Spec:** `docs/superpowers/specs/2026-12-08-courses-design.md` (§5.4, §5.5, §5.7). Plan 3 carried items: end of `docs/superpowers/plans/2026-12-08-courses-3-lesson-player.md`.

## Global Constraints

- Learner UI strings go in both `src/i18n/en.ts` and `src/i18n/vi.ts` (same keys; `i18n.test.ts` checks). Vietnamese uses old-style tone marks (Khoá, Xoá, Huỷ).
- `src/` never imports `admin/`. Logic is pure TS with tests; components follow existing patterns (`Card`, `ButtonLink`, `PageHeader`, `t()`).
- Learners see only published courses (`usePublishedContent()`, `kind === 'course'`, parsed with `parseCourseContent`). A retired course still opens by URL (as `LessonPage` does today).
- Unlock (§5.7): a lesson is **open** when it is the first lesson of the course, or the lesson right before it (current order, across chapters) is done, or any later lesson is done. Unknown ids in progress are ignored.
- Pass mark is `PASS_SCORE` (0.8) from `src/features/lessons/LessonSummary.tsx` for lessons, test-out and placement chapters.
- Test-out: 10 questions from that lesson, ≥ 80% → lesson done. Shown only when the lesson can yield ≥ 5 questions.
- Placement: 15 questions from the first lesson of each chapter, stop at the first chapter with ≥ 40% wrong; lessons of chapters before it are marked done; their words are **not** put into SRS.
- Navigation on phones has 5 items: Trang chủ · Khoá học · Ôn tập · Từ điển · Tôi. Readings move into Ôn tập as a "Bài đọc" tab; `/readings` URLs stay.
- Daily goal choice on day one: 5 / 10 / 15 phút.
- Machine is loaded: run the suite with `npx vitest run --maxWorkers=4`.

## Review Focus

1. A merge brings back a `current` for a lesson already done (plan 3 carried item) → "Học tiếp" must skip it and go to the next not-done lesson.
2. A course whose lessons are all done → Home and the course page say the course is finished instead of a broken "continue" link.
3. Content still syncing (`status !== 'ready'`) with no cached course → pages show loading, not "not found" and not an empty list.
4. A lesson with too few questions for a quiz (dictionary missing words, no voice) → the test-out page says so and offers to go back; it never shows an empty quiz or marks the lesson done.
5. Placement where every tested chapter passes → all lessons of the tested chapters are done and "Học tiếp" points to the first lesson after them (or the course is finished).

Each line has its test in the owning task (Tasks 1, 1, 3, 2, 1+3).

---

### Task 1: Course path logic and new progress writes

**Files:**
- Create: `src/features/courses/path.ts`, `src/features/courses/path.test.ts`
- Modify: `src/features/courses/progress.ts`, `progress.test.ts`, `courseProgressContext.ts`, `CourseProgressProvider.tsx`

**Interfaces:**
- Consumes: `CourseContent`, `LessonContent` from `src/features/content/course.ts`; `CourseState`, `CourseProgress` from `progress.ts`.
- Produces:
  - `type LessonStatus = 'done' | 'open' | 'locked'`
  - `courseLessons(course: CourseContent): LessonContent[]` — all lessons in order across chapters.
  - `lessonStatus(course: CourseContent, state: CourseState | undefined, lessonId: string): LessonStatus`
  - `continueLesson(course: CourseContent, state: CourseState | undefined): LessonContent | undefined` — `state.current.lessonId` if that lesson exists in the course and is not done; else the first open, not-done lesson; `undefined` when all are done.
  - `lessonAfter(course: CourseContent, lessonId: string): LessonContent | undefined`
  - `sortCourses<T extends { course: CourseContent }>(courses: T[]): T[]` — by `level` ascending, `null` last; ties keep input order.
  - `activeCourseSlug(progress: CourseProgress, slugs: string[]): string | undefined` — among `slugs`, the one with the latest activity (max of `current.updatedAt` and every `lessons[*].at`; a state with neither counts as oldest but still beats "no state"); `undefined` when none of `slugs` has state.
  - `PLACEMENT_QUESTIONS = 15`, `PLACEMENT_MIN_PER_CHAPTER = 3`, `PLACEMENT_MAX_WRONG = 0.4`
  - `placementChunks(course: CourseContent): { chapterIndex: number; lesson: LessonContent; count: number }[]` — first lesson of each chapter that has lessons, in order; `count = max(PLACEMENT_MIN_PER_CHAPTER, floor(15 / chaptersWithLessons))`; chunks are taken while the running total stays ≤ 15 (the first chunk is always taken).
  - `placementPassedChapters(results: { correct: number; graded: number }[]): number` — number of leading chunks whose wrong share `(graded - correct) / graded` is `< PLACEMENT_MAX_WRONG`; a chunk with `graded === 0` stops the count.
  - progress.ts: `markLessonsDone(progress, course, lessonIds: string[], score: number, now: Date): CourseProgress` (each like `markLessonDone`, but does **not** clear `current` unless it points at one of these ids) and `startCourse(progress, course): CourseProgress` (adds `{ lessons: {} }` if the course has no state; else unchanged).
  - Context/provider gain `markLessonsDone(course, lessonIds, score)` and `startCourse(course)`.

- [ ] **Step 1: Write failing tests in `path.test.ts`** with a 2-chapter fixture (c1: l1, l2; c2: l3, l4):
  - `lessonStatus`: no state → l1 open, l2..l4 locked; l1 done → l2 open, l3 locked; only l3 done → l1 open, l2 open (later done), l3 done, l4 open; unknown done id `zz` changes nothing.
  - `continueLesson`: no state → l1; `current` = l2 while l2 not done → l2; `current` = l1 while l1 is done (Review Focus 1) → l2; `current` = unknown id → first open not-done; all done (Review Focus 2) → `undefined`.
  - `lessonAfter(course, 'l2')` → l3; `lessonAfter(course, 'l4')` → `undefined`.
  - `sortCourses` puts levels `[2, null, 1]` as `[1, 2, null]`.
  - `activeCourseSlug`: picks the slug with the latest `current.updatedAt` or `at`; ignores slugs not in the list; `{}` → `undefined`.
  - `placementChunks`: 2 chapters → counts `[7, 7]`; 6 chapters → 5 chunks of 3; a chapter with no lessons is skipped.
  - `placementPassedChapters([{correct:7,graded:7},{correct:4,graded:7}])` → 1 (3/7 ≈ 43% wrong); `[{5,7},{7,7}]` → 2 (2/7 ≈ 29%); `[]` → 0.
- [ ] **Step 2:** Add tests in `progress.test.ts`: `markLessonsDone` marks several ids with the given score, keeps the higher existing score, keeps an unrelated `current`, clears a `current` pointing at a marked id; `startCourse` adds an empty state once and never overwrites an existing one.
- [ ] **Step 3:** Run `npx vitest run src/features/courses` — FAIL (missing exports).
- [ ] **Step 4:** Implement `path.ts`, the two progress functions, and expose them through the context type and provider (same `update` pattern).
- [ ] **Step 5:** Run `npx vitest run src/features/courses` — PASS; `npx tsc -b` clean.
- [ ] **Step 6:** Commit: `Course path: status, continue, placement chunks`.

---

### Task 2: Shared step view and QuizPlayer

**Files:**
- Create: `src/features/lessons/components/LessonStepView.tsx`, `src/features/lessons/QuizPlayer.tsx`, `src/features/lessons/QuizPlayer.test.tsx`
- Modify: `src/features/lessons/LessonPlayer.tsx` (use `LessonStepView`; export `WaitForVoices`), `src/features/lessons/steps.ts` (+ test), `src/i18n/en.ts`, `src/i18n/vi.ts`

**Interfaces:**
- Consumes: `buildLessonSteps`, `LessonStep`, `LessonStepDeps`, `isGraded` (plan 3); `shuffle` from `src/lib/random.ts`; `useLessonMeanings`.
- Produces:
  - `LessonStepView` — the per-step rendering currently inside `LessonSessionBody` (`renderStep` + the `SessionFrame` around it), props `{ step: LessonStep; progressText: string; onAnswer: (correct: boolean, record?: () => void) => void; onContinue: () => void; onExit: () => void }`. Pure move: `LessonPlayer` keeps its behaviour and all its existing tests pass unchanged.
  - `quizSteps(lesson: LessonContent, deps: LessonStepDeps, count: number): LessonStep[]` in `steps.ts` — `buildLessonSteps(lesson, deps)` filtered to `kind === 'practice' || kind === 'lesson'` (no intro, grammar, dialogue, writing), shuffled with `deps.random`, first `count`.
  - `TEST_OUT_QUESTIONS = 10`, `MIN_QUIZ_QUESTIONS = 5` (in `steps.ts`).
  - `canTestOut(lesson: LessonContent): boolean` — `lesson.words.length + lesson.sentences.length + lesson.questions.length >= MIN_QUIZ_QUESTIONS` (a cheap estimate for showing the button; the quiz page still checks the real count).
  - `QuizPlayer` props `{ chunks: { lesson: LessonContent; count: number }[]; stopAfter?: (result: { correct: number; graded: number }) => boolean; onDone: (results: { correct: number; graded: number }[]) => void; onExit: () => void }`. Plays chunks in order, one answer per step, **no retries**, feedback then Continue as in the lesson; after each chunk, if `stopAfter?.(result)` is true it ends early. Builds all steps once (seeded random, like `LessonPlayer`), inside `LoadEntries` (all chunk words) and `WaitForVoices`, with one meaning resolver from the chunks' lessons merged (`words` concatenated, `meanings` merged). It never calls `recordResult`, `introduceItem` or any course-progress write. If the total built steps are `< MIN_QUIZ_QUESTIONS` it renders `quiz.tooFew` and a back button (`onExit`) instead of a quiz. `onDone` is called once.
  - i18n: `quiz.progress` ("Câu {current}/{total}" / "Question {current}/{total}"), `quiz.tooFew` ("Bài này chưa đủ câu hỏi để kiểm tra." / "This lesson doesn't have enough questions for a test."), `quiz.back` ("Quay lại" / "Back").

- [ ] **Step 1: Failing tests** — `steps.test.ts`: `quizSteps` returns only `practice`/`lesson` steps, at most `count`, same result for the same seed. `QuizPlayer.test.tsx` (same fixture style as `src/pages/courses/LessonPage.test.tsx`):
  - answering all right calls `onDone([{correct: n, graded: n}])` once and writes nothing to SRS (`loadProgress().items` is `{}`) or course progress;
  - a wrong answer is not asked again (the step count does not grow);
  - two chunks with `stopAfter` returning true after the first → `onDone` gets one result;
  - a lesson with 1 word and nothing else (Review Focus 4) → shows "This lesson doesn't have enough questions for a test." and Back calls `onExit`; `onDone` not called.
- [ ] **Step 2:** Run `npx vitest run src/features/lessons` — FAIL.
- [ ] **Step 3:** Extract `LessonStepView` from `LessonPlayer.tsx` (move, don't rewrite); export `WaitForVoices`; add `quizSteps`, constants, `canTestOut`; write `QuizPlayer`; add i18n keys to both files.
- [ ] **Step 4:** Run `npx vitest run src/features/lessons src/pages/courses src/i18n` — PASS (old `LessonPage` tests unchanged); `npx tsc -b` clean.
- [ ] **Step 5:** Commit: `QuizPlayer for test-out and placement; shared step view`.

---

### Task 3: Course pages, test-out, placement, lesson navigation

**Files:**
- Create: `src/features/courses/usePublishedCourses.ts`, `src/pages/courses/CoursesPage.tsx`, `CoursePage.tsx`, `TestOutPage.tsx`, `PlacementPage.tsx`, `CoursePages.test.tsx`
- Modify: `src/pages/courses/LessonPage.tsx` (+ its test), `src/app/AppRoutes.tsx`, `src/i18n/en.ts`, `src/i18n/vi.ts`

**Interfaces:**
- Consumes: Task 1 (`courseLessons`, `lessonStatus`, `continueLesson`, `lessonAfter`, `sortCourses`, `placementChunks`, `placementPassedChapters`, `markLessonsDone`, `markLessonDone`, `startCourse`), Task 2 (`QuizPlayer`, `canTestOut`, `TEST_OUT_QUESTIONS`), `PASS_SCORE`.
- Produces:
  - `usePublishedCourses(): { courses: { slug: string; course: CourseContent }[]; status: PublishedContentState['status'] }` — parsed published courses, invalid ones dropped, sorted with `sortCourses`. `LessonPage` switches to it.
  - Routes: `courses` → `CoursesPage`; `courses/:courseSlug` → `CoursePage`; `courses/:courseSlug/placement` → `PlacementPage`; `courses/:courseSlug/lessons/:lessonId/test` → `TestOutPage` (existing lesson route stays).
  - Paths used by Task 4: `/courses`, `/courses/<slug>`, `/courses/<slug>/lessons/<id>`, `/courses/<slug>/placement`.

Behaviour:
- Every page: course missing and `status !== 'ready'` → `lesson.loading`-style status text (Review Focus 3); missing when ready → `NotFoundPage`.
- **CoursesPage:** `PageHeader` "Khoá học"; one `Card` per course: title (vi via the existing localized-text helper used by readings), `HSK {level}` when level is set, description, lessons done / total, a link to the course page. Empty and ready → `courses.empty`.
- **CoursePage:** title, level, description; a primary **Học tiếp** `ButtonLink` to `continueLesson`'s lesson (or `courses.finished` text when `undefined`); a **Kiểm tra xếp lớp** link to placement only when the course has no done lessons; chapters as headings, each lesson a row with status: done ✓ (link), open (link), locked 🔒 (no lesson link, `aria-disabled` text). Every not-done lesson with `canTestOut(lesson)` gets a secondary link **Kiểm tra vượt bài** to its test route.
- **TestOutPage:** `QuizPlayer` with one chunk `{ lesson, count: TEST_OUT_QUESTIONS }`. On done: score = correct / graded; ≥ `PASS_SCORE` → `markLessonDone(slug, lessonId, score)` (no `introduceItem`), else nothing. Result screen: passed/failed text with percent, button back to the course page. Exit → course page.
- **PlacementPage:** `QuizPlayer` with `placementChunks(course)` and `stopAfter = (r) => (r.graded - r.correct) / r.graded >= PLACEMENT_MAX_WRONG`. On done: `n = placementPassedChapters(results)`; mark every lesson of chapters `0 … lastPassedChapterIndex` done with `markLessonsDone(slug, ids, PASS_SCORE)` (chapter indexes from the chunks, so a skipped empty chapter counts as passed if the chunks around it passed) — no SRS writes — and `startCourse(slug)`. Result screen: "Bạn bắt đầu từ: <lesson title>" (from `continueLesson`) or `courses.finished`, button "Bắt đầu học" to that lesson / the course page.
- **LessonPage:** `onExit` → `/courses/<slug>` (was `/`); `onNext` → `lessonAfter`'s lesson path when there is one (omit the prop otherwise).
- i18n (en / vi): `nav.courses` (Courses / Khoá học), `courses.description`, `courses.empty`, `courses.level` ("HSK {level}"), `courses.lessonsDone` ("{done}/{total} lessons" / "{done}/{total} bài"), `courses.continue` (Continue / Học tiếp), `courses.finished` ("You've finished this course." / "Bạn đã học xong khoá này."), `courses.placement` (Placement test / Kiểm tra xếp lớp), `courses.testOut` (Test out / Kiểm tra vượt bài), `courses.locked` (Locked / Chưa mở), `courses.done` (Done / Đã xong), `courses.testOutPassed`, `courses.testOutFailed` (with `{percent}`), `courses.placementStart` ("You'll start at: {lesson}" / "Bạn bắt đầu từ: {lesson}"), `courses.startLearning` (Start learning / Bắt đầu học), `courses.backToCourse` (Back to the course / Về khoá học).

- [ ] **Step 1: Failing tests in `CoursePages.test.tsx`** (fetch fixture as in `LessonPage.test.tsx`, with a 2-chapter course of 2 lessons each, each lesson having ≥ 5 words from `hskStudyItems` plus meanings):
  - `/courses` lists the course with "HSK 1" and "0/4 lessons"; with a fetch that never resolves and empty cache it shows the loading status (Review Focus 3).
  - `/courses/hsk1`: l1 is a link, l2 shows "Locked" and no lesson link; "Continue" goes to l1; "Placement test" is shown; with progress l1..l4 done → "You've finished this course." and no "Continue" (Review Focus 2).
  - Test-out on l2 answered all right → course progress has l2 done; SRS `items` stays `{}`; course page now shows l1 open, l2 done.
  - Placement answered all right (Review Focus 5) → l1..l4 done, SRS `items` `{}`, result says the course is finished; answering the first chunk all wrong → nothing done, result "You'll start at: <l1 title>", `startCourse` state exists.
  - `LessonPage`: finishing l1 shows "Next lesson" leading to l2; "Tomorrow" goes to `/courses/hsk1`.
- [ ] **Step 2:** Run `npx vitest run src/pages/courses` — FAIL.
- [ ] **Step 3:** Implement the hook, four pages, routes, `LessonPage` changes, i18n keys.
- [ ] **Step 4:** Run `npx vitest run src/pages/courses src/app src/i18n` — PASS; `npx tsc -b` clean.
- [ ] **Step 5:** Commit: `Course list, course path, test-out and placement pages`.

---

### Task 4: Navigation, Readings tab, Home "Today" with day one

**Files:**
- Create: `src/features/courses/components/CourseToday.tsx`, `CourseToday.test.tsx`
- Modify: `src/app/navigation.ts`, `src/app/layout/MainNavigation.tsx`, `src/pages/study/StudyLayout.tsx`, `src/pages/DashboardPage.tsx` (+ tests that assert the nav or the Today card: `src/app/App.test.tsx`, `AppRoutes.test.tsx`, `DashboardPage.test.tsx` as needed), `src/i18n/en.ts`, `src/i18n/vi.ts`

**Interfaces:**
- Consumes: `usePublishedCourses`, `activeCourseSlug`, `continueLesson`, `startCourse`, `useCourseProgress`, `useSettings().updateSettings`, `summarizeItems` (already on Dashboard).
- Produces:
  - `NAVIGATION_ITEMS`: `/` 首 Trang chủ · `/courses` 课 `nav.courses` · `/study` 学 Ôn tập · `/dictionary` 典 · `/profile` 我. `NavigationItem` gains optional `activePrefixes?: readonly string[]`; the `/study` item has `['/readings']`, and `MainNavigation` marks an item active when NavLink says so **or** the location path starts with one of its prefixes.
  - `STUDY_TABS` gains `{ path: '/readings', labelKey: 'nav.readings' }` last (the route itself stays outside `StudyLayout`).
  - `GOAL_MINUTES = [{ minutes: 5, dailyGoal: 10 }, { minutes: 10, dailyGoal: 20 }, { minutes: 15, dailyGoal: 30 }] as const` in `CourseToday.tsx` (answers per day already used by `DailyGoal`; ~30 s per answer).
  - `CourseToday` props `{ dueCount: number }`, rendered inside the Home "Today" card above `DailyGoal`:
    - no published courses (and ready) → renders nothing; still syncing → nothing.
    - **Day one** (no course progress for any published slug): heading `today.start` ("Start learning Chinese" / "Bắt đầu học tiếng Trung"); button `today.beginner` ("I'm a beginner" / "Mới bắt đầu") → `startCourse(lowest)` and navigate to `continueLesson` of the lowest-level course; link `courses.placement` → `/courses/<lowest>/placement`; goal chooser: three buttons "{minutes} phút" / "{minutes} min" (`today.goalMinutes`), the one whose `dailyGoal` equals the current setting is pressed (`aria-pressed`), clicking sets `updateSettings({ dailyGoal })`.
    - **Otherwise**: course = `activeCourseSlug`; `continueLesson` → `today.continue` ("Continue: {lesson}" / "Học tiếp: {lesson}") `ButtonLink` to the lesson; `undefined` → `courses.finished` with a link to `/courses`.
    - When `dueCount > 0`: link `today.review` ("Review today: {count} words" / "Ôn hôm nay: {count} từ") to `/study/practice`.
  - Dashboard passes `summary.due`.

- [ ] **Step 1: Failing tests** — `CourseToday.test.tsx`: day one shows "I'm a beginner", clicking it lands on lesson 1 of the level-1 course (fixture with level 2 and level 1 courses) and course progress has that course; "Placement test" links to `/courses/<level-1 slug>/placement`; "10 min" sets `dailyGoal` 20 and is pressed; with l1 done → "Continue: <l2 title>"; with all done → "You've finished this course."; `dueCount` 3 → "Review today: 3 words". Navigation test: the nav has exactly 5 links in order Home, Courses, Study, Dictionary, Me (use the en labels the test file already uses), and on `/readings` the Study item is active (`aria-current="page"`). Study tabs include "Readings".
- [ ] **Step 2:** Run the new and touched tests — FAIL.
- [ ] **Step 3:** Implement; update existing nav/dashboard test expectations that relied on the old 5 items (Readings → Courses).
- [ ] **Step 4:** Run `npx vitest run --maxWorkers=4` (whole suite) — PASS; `npx tsc -b` clean; `npm run build` ok.
- [ ] **Step 5:** Commit: `Courses tab, Readings under Study, Today card with day one`.

## Kết quả và việc chuyển sang sau

Final whole-branch review (7c299de..294a029) found one Important issue: quiz questions were limited by the lesson's 15-step cap. Fixed in bace386 (`buildLessonSteps(…, maxSteps)`, quizzes use `Infinity`). Suite: 154 files / 1339 tests; tsc and build clean.

Decisions taken during execution:
- Test-out and placement never write SRS (no `recordResult`, no `introduceItem`).
- Day-one goal: 5 / 10 / 15 phút map to `dailyGoal` 10 / 20 / 30 answers.
- The test-out button uses an estimate (words + sentences + questions ≥ 5); the quiz page re-checks the real count.
- Placement is per course. Day one uses the lowest-level non-retired course that has lessons.
- A chunk with no questions yields `{0,0}` and stops placement there.
- A retired course is hidden from the list but still opens by URL and can still be continued.

Carried / accepted:
- With 3–4 chapters placement asks 9–12 questions, not 15 (plan formula `max(3, floor(15/N))`).
- `activeCourseSlug` treats a course with only `startCourse` state as oldest: after a failed placement in course B, Home keeps showing course A until a step in B is answered.
- `continueLesson` can return a saved `current` that is locked (URL or reorder); LessonPage does no lock check.
- `/readings` has no Study tab strip (the route lives outside StudyLayout).
- Summary-after-sync-remount from plan 3 still open (rare).
- For plan 5 (admin): there is no word limit per lesson; quizzes now cope, but the lesson itself shows at most 15 steps.

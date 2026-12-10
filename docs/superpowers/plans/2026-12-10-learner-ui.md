# Learner UI Refresh Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Restyle the learner app's course page, home, lesson feedback and summary, word page, practice start and install banner, as in the approved mockups.

**Architecture:** Changes stay inside the existing React pages and components of `src/`. Small pure helpers carry the logic and get unit tests: grouping parts into lessons, the course progress count, and the "next part". Pages and components get Testing Library tests.

**Tech Stack:** React 19, TypeScript, Tailwind v4, Vitest + Testing Library.

**Spec:** `docs/superpowers/specs/2026-12-10-learner-ui-design.md` (mockups: https://claude.ai/artifact/MCt61uBrX4r2SKaDqb5Qtd)

## Global Constraints

- Tokens only, from `src/index.css`. No raw hex values in components. Light and dark themes both work.
- Touch targets ≥44 px. Real `<a>`/`<button>`. Lists keep list semantics.
- Every user-facing string goes in both `src/i18n/vi.ts` and `src/i18n/en.ts`.
- Do not change progress storage, unlocking (`lessonStatus`), resume, test-out or placement behaviour.
- Lesson parts have ids `<lessonId>~<k>` (see `src/features/courses/lessonParts.ts`). A course from `usePublishedCourses` already contains the parts.
- Tests run from the repo root: `npx vitest run --maxWorkers=2 --testTimeout=20000 <files>`. `npx tsc -b` must be clean. `npm run lint` must stay at 7 warning lines. `npm run build` must succeed.

## Review Focus

- A course with no parts (short lessons): every node is a plain lesson, with no part bars.
- A course with no progress: the first lesson is current, placement is shown, and home shows onboarding, not a "Học tiếp" card.
- A finished course: there is no current lesson, every node is done, and home offers no stale card.
- Dark theme: the feedback panel's full background and the node colours stay readable.
- No Chinese voice: the word page's "Nghe" button is hidden, and nothing else breaks.

---

### Task 1: Install banner waits for the first finished session

**Files:**
- `src/features/install/components/InstallBanner.tsx` and its test

**Produces:** the banner renders only when the learner has at least one recorded result (a finished lesson or practice session, from the progress context) and the path is not a lesson or practice page.

- [ ] Write the tests: hidden with no progress; shown after one result; hidden on `/courses/x/lessons/y` and on `/study/practice`.
- [ ] Implement.
- [ ] Commit: "Install banner waits for the first finished session".

### Task 2: Course page as a path

**Files:**
- Create: `src/features/courses/coursePath.ts` and its test
- Modify: `src/pages/courses/CoursePage.tsx`, `CoursePages.test.tsx`, i18n

**Produces:**
- `groupParts(chapter: CourseChapter): { id: string; title: LocalizedText; parts: LessonContent[] }[]`. It groups the parts `<id>~k` back under `<id>`. A lesson without `~` is a group of one. Use the first part's title with the " · Phần k/n" / " · Part k/n" suffix removed.
- `courseProgress(course, state): { done: number; total: number }`. It counts groups whose parts are all done.

UI:
- Header with the progress bar and streak.
- One band per chapter.
- Each group is a node: done, current (the group holding `continueLesson`), locked, or open.
- The current node's card shows its title, "Phần k/n · m từ" and a "Học tiếp" link to the current part.
- Test-out is shown only for the current group's current part.
- Placement shows while there is no progress.

- [ ] Write unit tests for `groupParts` and `courseProgress`: parts, plain lessons, mixed.
- [ ] Write page tests: node states, the current card link, test-out only on the current node, placement only without progress.
- [ ] Implement.
- [ ] Commit: "Course page as a path of lessons".

### Task 3: Home "Học tiếp" card and streak

**Files:**
- `src/features/courses/components/CourseToday.tsx` and/or `src/pages/DashboardPage.tsx`, their tests, i18n

**Consumes:** `groupParts` and `courseProgress` from Task 2.

**Produces:**
- With a course in progress (`activeCourseSlug`), the first card is "Học tiếp": course name, lesson title, "Phần k/n", a progress bar, and a link to the current part.
- The streak is shown beside the title.
- Beginner and placement onboarding show only when no course has progress.

- [ ] Write the tests.
- [ ] Implement.
- [ ] Commit: "Home leads with Học tiếp".

### Task 4: Lesson feedback, choice cards and summary

**Files:**
- `src/features/lessons/components/LessonFeedback.tsx`, `AnswerOption.tsx` (and the lesson question components using it), `src/features/lessons/LessonSummary.tsx`, their tests, i18n

**Produces:**
- The feedback panel gets a full success or danger background (soft tint in dark mode), an icon, the answer, and a continue button in the matching colour.
- Options become larger cards.
- The summary shows tiles (accuracy %, new words, streak), the hard words, and a primary "Học phần tiếp" via the existing `onNext` when given, otherwise "Về lộ trình khoá".

- [ ] Write the tests: correct and wrong feedback variants; the summary with and without `onNext`.
- [ ] Implement.
- [ ] Commit: "Lesson feedback and summary restyled".

### Task 5: Word page listen + add to review; practice one-tap start

**Files:**
- `src/pages/EntryDetailPage.tsx` and/or `src/features/dictionary/components/EntryDetails.tsx`
- `src/pages/PracticePage.tsx` (and `SessionStart.tsx` if that is where the form lives)
- Their tests, i18n

**Produces:**
- The word page gets a "Nghe" button (only when `canSpeak()`) and "Thêm vào ôn tập". It calls the progress context's `introduceItem`, then turns into "Đã có trong ôn tập".
- The back link is compact.
- Practice gets a primary "Bắt đầu ôn" that starts with the saved exercise types. The type checkboxes fold into `<details>` "Chọn dạng bài tập".

- [ ] Write the tests.
- [ ] Implement.
- [ ] Commit: "Word page can be heard and added; practice starts in one tap".

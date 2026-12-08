# Courses 5: Admin Course Editor and Preview — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Teachers create and edit courses (chapters → lessons → words, grammar, example sentences, dialogue, questions) in the admin, fill Vietnamese with AI, preview a lesson with the learner's own lesson player, and send the course through the existing draft → review → publish flow.

**Architecture:** A `courseKind` adapter joins the shared admin screens (list, review, routing). A `CourseEditorPage` follows the grammar/reading editor pattern (load row, local state, save/submit, conflict reload) with a chapter/lesson tree and a `LessonEditor` built from existing admin pieces (`TopicSetItems`, `SentenceEditor`, `draftSentence`, `ReadingTextInput`/`ReadingParagraphs`). Preview runs `LessonPlayer persist={false}` inside learner providers backed by in-memory storage. AI fill reuses `ai-fill` with `kind: 'reading'` (the server uses the kind only as prompt text), so no edge-function deploy.

**Tech Stack:** React 19, TypeScript strict, Vite, Tailwind v4, Supabase JS, Vitest + Testing Library.

**Spec:** `docs/superpowers/specs/2026-12-08-courses-design.md` (§5.1, §5.6, §5.7). Carried items: end of plans 2, 3 and 4 in `docs/superpowers/plans/2026-12-08-courses-*.md`.

## Global Constraints

- Admin UI text is Vietnamese only, in `admin/src/text.ts` (old-style tone marks: Khoá, Xoá, Huỷ).
- `src/` never imports `admin/`; admin may import `src/`.
- Content model and checks already exist in `src/features/content/course.ts`: `CourseContent`, `LessonContent`, `parseCourseContent`, `validateCourse`, `emptyCourse`, `newLessonId`. Reuse them; ids of chapters and lessons come from `newLessonId(existing)`.
- A lesson id never changes after the first publish. A lesson that exists in the published version cannot be deleted in the editor (reordering is allowed). Unpublished lessons and empty unpublished chapters can be deleted.
- Never open a malformed draft as empty (saving would overwrite it): show `unreadableDraft`, as the grammar editor does.
- Preview never writes the learner's storage, SRS or course progress (`persist={false}` and in-memory storage).
- The dialogue's own reading questions are not used in a lesson: the editor keeps `dialogue.questions` empty (plan 2 carry).
- AI fill only fills blanks; never overwrites typed text.
- Machine is loaded: run the suite with `npx vitest run --maxWorkers=4`.

## Review Focus

1. Editing a course whose published version has lessons → the delete button of those lessons is disabled; reorder still works; `diffCourse` names moved/added lessons.
2. Two admins editing → save with a stale `updatedAt` shows the existing conflict message and "reload" (same `saveContent` path).
3. A lesson word that is not in the dictionary → validation error naming it; the preview still opens (missing words are skipped by the player).
4. Pasting a sentence before the pinyin engine has loaded → the paste button waits (disabled) instead of producing words without pinyin.
5. A course draft with no chapters or an empty lesson → the preview area shows a hint, not a crash.

Each line has its test in the owning task (Tasks 3, 2, 1, 3, 4).

---

### Task 1: Course kind adapter, diff, outline preview, list and route wiring

**Files:**
- Create: `admin/src/content/course/courseDiff.ts`, `courseDiff.test.ts`, `admin/src/content/course/CoursePreview.tsx`
- Modify: `admin/src/content/kinds.tsx`, `admin/src/content/contentApi.ts` (`contentTitle`), `admin/src/content/ContentListPage.tsx`, `admin/src/content/ContentEditorRoute.tsx`, `admin/src/text.ts`, related tests (`ContentListPage.test.tsx`, `ContentEditorRoute.test.tsx`, `contentApi.test.ts`)

**Interfaces:**
- Produces:
  - `diffCourse(published: CourseContent | null, draft: CourseContent): string[]` — Vietnamese labels: title/description/level changed; per chapter added / removed / renamed; per lesson (by id) added, removed, renamed, moved (different chapter or position), content changed (words, grammar, sentences, dialogue, questions — one label "Bài «…» đổi nội dung"). `null` published → `['Khoá học mới']`.
  - `courseKind: ContentKindAdapter<CourseContent>`: `parse: parseCourseContent`, `empty: emptyCourse`, `itemIds`: all lesson words (deduped), `validate(content, hasItem)`: `validateCourse(content)` plus an error `Bài «<vi title>»: từ "<id>" không có trong từ điển` for each word `hasItem` rejects, `diff: diffCourse`, `Preview: CoursePreview`.
  - `CoursePreview({ slug, content })` — outline: course title, level, chapters with lesson titles and word counts, then `ValidationList`. (The lesson player preview is Task 4, inside the editor.)
  - `getKindAdapter('course')` returns `courseKind`. `contentTitle('course', draft)` returns the course's vi title when not blank.
  - List page: link "Khoá học mới" → `/content/new?kind=course`. `ContentEditorRoute`: `kind=course` → `NewCoursePage`; existing course row → `CourseEditorPage` (both from Task 2; until then the task adds the route cases pointing at Task 2's file — create `admin/src/content/course/CourseEditorPage.tsx` exporting both as placeholders that Task 2 fills).

- [ ] **Step 1: Failing tests** — `courseDiff.test.ts`: new course; renamed course; lesson added; lesson removed; lesson moved to another chapter; lesson words changed → one "đổi nội dung" label; no change → `[]`. Adapter test (in `courseDiff.test.ts` or a `kinds.test.ts`): `courseKind.validate` with `hasItem` rejecting `word:龘` gives the dictionary error (Review Focus 3); `itemIds` dedupes. `contentApi.test.ts`: `contentTitle('course', …)`. `ContentListPage.test.tsx`: the "Khoá học mới" link. `ContentEditorRoute.test.tsx`: `/content/new?kind=course` renders the new-course page heading.
- [ ] **Step 2:** Run `npx vitest run admin/src/content` — FAIL.
- [ ] **Step 3:** Implement.
- [ ] **Step 4:** Run `npx vitest run admin/src/content` — PASS; `npx tsc -b` clean.
- [ ] **Step 5:** Commit: `Admin: course kind adapter, diff and outline preview`.

---

### Task 2: Course editor page with chapter/lesson tree

**Files:**
- Modify/Create: `admin/src/content/course/CourseEditorPage.tsx`, `admin/src/content/course/CourseTree.tsx`, `admin/src/content/course/courseEdits.ts`, `courseEdits.test.ts`, `CourseEditorPage.test.tsx`, `admin/src/text.ts`

**Interfaces:**
- Consumes: Task 1 adapter; `createContent`, `getContent` (returns `{ row, published }`), `saveContent`, `submitContent` from `contentApi.ts`; `SourceFields`, `StatusBadge`, `ValidationList`; `newLessonId`, `emptyCourse`.
- Produces (pure, in `courseEdits.ts`, each returns a new `CourseContent`):
  - `addChapter(course)`, `renameChapter(course, chapterId, language: 'vi' | 'en', value)`, `moveChapter(course, chapterId, offset: -1 | 1)`, `removeChapter(course, chapterId)` (only when it has no lessons),
  - `addLesson(course, chapterId)` (empty lesson: title `{ vi: '' }`, all lists empty, `dialogue: null`), `moveLesson(course, lessonId, offset: -1 | 1)` (crosses into the neighbouring chapter at its edge), `removeLesson(course, lessonId)`, `updateLesson(course, lesson: LessonContent)`.
  - `publishedLessonIds(published: CourseContent | null): Set<string>`.
- `NewCoursePage`: slug form, like `NewGrammarPage`, creating `emptyCourse()`.
- `CourseEditorPage`: same load/loaded/missing/error/unreadable pattern as `GrammarEditorPage` (parse with `parseCourseContent`; `null` → `text.course.unreadableDraft`). Editor: header (status, slug, review link, back), conflict and failure messages, general fields (title vi/en, description vi/en, level select "—", 1…6), `CourseTree` (chapters with rename inputs, ↑ ↓, delete; lessons as selectable rows with ↑ ↓ and delete disabled when in `publishedLessonIds`, "Thêm bài", "Thêm chương"), the selected lesson's editor area (Task 3 fills it; here a placeholder showing the lesson title input), `SourceFields`, Save / Submit (submit needs no errors from `courseKind.validate`, source confirmed, as other editors), and `CoursePreview` aside.

- [ ] **Step 1: Failing tests** — `courseEdits.test.ts`: add/rename/move/remove chapters; add lesson gets a unique id; move lesson down from a chapter's last position goes to the next chapter's first; `removeChapter` refuses a chapter with lessons (returns the course unchanged). `CourseEditorPage.test.tsx` (pattern of `GrammarEditorPage.test.tsx`): create → editor; add chapter + lesson, type titles, save calls `saveContent` with the expected draft; a published lesson's delete button is disabled (Review Focus 1); a save conflict shows the conflict message and reload (Review Focus 2); a malformed draft shows the unreadable message.
- [ ] **Step 2:** Run `npx vitest run admin/src/content/course` — FAIL.
- [ ] **Step 3:** Implement.
- [ ] **Step 4:** Run `npx vitest run admin/src/content` — PASS; `npx tsc -b` clean.
- [ ] **Step 5:** Commit: `Admin: course editor with chapter and lesson tree`.

---

### Task 3: Lesson editor (words, grammar, sentences, dialogue, questions)

**Files:**
- Create: `admin/src/content/course/LessonEditor.tsx`, `LessonSentences.tsx`, `LessonQuestions.tsx`, `LessonEditor.test.tsx`
- Modify: `admin/src/content/course/CourseEditorPage.tsx` (render `LessonEditor` for the selected lesson), `admin/src/text.ts`

**Interfaces:**
- Consumes: `updateLesson` (Task 2); `TopicSetItems` (`admin/src/content/topicSet/TopicSetItems.tsx`) adapted through a `TopicSetContent` view: `{ name: lesson.title, description: { vi: '' }, icon: '', itemIds: lesson.words, meanings: lesson.meanings ?? {} }` → back to `words` / `meanings`; `SentenceEditor`, `draftSentence`, `useAnnotate` (`admin/src/content/reading/`); `ReadingTextInput` + `draftReading` + `ReadingParagraphs` for the dialogue; bundled grammar notes plus `listContent(client, { kind: 'grammar' })` slugs for grammar suggestions.
- Produces: `LessonEditor({ lesson, onChange, client })` with sections:
  - Title vi/en.
  - **Từ mới** — `TopicSetItems` via the view above.
  - **Ngữ pháp** — comma-separated slugs input with a `<datalist>` of known slugs; unknown slugs are listed as a warning under the field (not an error).
  - **Câu mẫu** — a textarea + "Thêm câu" that runs `draftSentence(text, wordIndex, annotate)` per line; disabled until `annotate` is loaded (Review Focus 4). Each sentence: `SentenceEditor` (translation vi/en) + a select "Ô trống" listing the sentence's Han words (`blank` index or none) + delete.
  - **Hội thoại** — "Thêm hội thoại" opens `ReadingTextInput`; drafting builds the dialogue with `draftReading` and **`questions: []`**; edits through `ReadingParagraphs`; "Xoá hội thoại" sets `dialogue: null`.
  - **Câu hỏi đọc hiểu** — list of `{ prompt vi/en, options vi/en (2–4), answer radio }`, add/remove.

- [ ] **Step 1: Failing tests** in `LessonEditor.test.tsx` (render with the admin test helpers used by `ReadingEditorPage.test.tsx`, which already stub the pinyin engine): adding a word through the search puts its id in `lesson.words`; typing a meaning lands in `lesson.meanings`; pasting "我喝水。" and clicking "Thêm câu" adds a sentence with pinyin; choosing "水" as blank sets `blank` to its index; with the annotate engine not loaded the button is disabled; a dialogue drafted from text has `questions: []`; adding a question with two options and choosing the second sets `answer: 1`; an unknown grammar slug shows the warning.
- [ ] **Step 2:** Run `npx vitest run admin/src/content/course` — FAIL.
- [ ] **Step 3:** Implement.
- [ ] **Step 4:** Run `npx vitest run admin/src/content` — PASS; `npx tsc -b` clean.
- [ ] **Step 5:** Commit: `Admin: lesson editor`.

---

### Task 4: Lesson preview with the learner player, and AI fill for courses

**Files:**
- Create: `admin/src/content/course/LessonPreview.tsx`, `LessonPreview.test.tsx`
- Modify: `admin/src/ai/aiFill.ts` (+ test), `admin/src/content/course/CourseEditorPage.tsx`, `admin/src/text.ts`

**Interfaces:**
- Consumes: `LessonPlayer` (`src/features/lessons/LessonPlayer.tsx`, props `{ lesson, persist, onExit, onFinished? }`); the learner providers it needs (see `src/app/AppProviders.tsx` and `src/test/renderWithProviders.tsx` for the list — settings, progress, course progress, published content, meanings) each given an in-memory `KeyValueStorage` (`src/test/memoryStorage.ts` pattern, or a small copy in admin) and no content config; `AiFillButton`, `callAiFill`.
- Produces:
  - `LessonPreview({ lesson })` — button "Xem thử bài học"; opens the player full-width in the editor (Esc / "Thoát" closes). Shows `text.course.previewEmpty` instead when the lesson has no words (Review Focus 5). Each opening is a fresh session (key).
  - `courseBlanks(course: CourseContent): AiFillItem[]` and `applyCourseFill(course, results): { content: CourseContent; filled: number }` — blanks: lesson word meanings (`id` `L<lessonId>:w:<studyItemId>`, zh from the dictionary entry text passed in via a `hanziOf(id)` argument), sentence translations (`L<id>:s<i>`), dialogue sentences and words (reuse `readingBlanks` on the dialogue, ids prefixed `L<id>:d:`), question prompts/options are Vietnamese-authored (not filled). `CourseEditorPage` header gets `<AiFillButton kind="reading" …>` (ruling: the edge function uses `kind` only as prompt text).

- [ ] **Step 1: Failing tests** — `aiFill.test.ts`: `courseBlanks` lists a blank meaning and a blank translation and skips filled ones; `applyCourseFill` fills them and never overwrites typed text; dialogue blanks round-trip. `LessonPreview.test.tsx`: opening the preview shows the first lesson step; finishing or exiting leaves `localStorage` untouched (spy on `window.localStorage.setItem` or compare keys before/after); a lesson with no words shows the empty hint.
- [ ] **Step 2:** Run `npx vitest run admin/src/ai admin/src/content/course` — FAIL.
- [ ] **Step 3:** Implement.
- [ ] **Step 4:** Run `npx vitest run --maxWorkers=4` (whole suite) — PASS; `npx tsc -b` clean; `npm run build` and the admin build (`npm run build:admin` or the script in `package.json` that writes `dist-admin`) succeed.
- [ ] **Step 5:** Commit: `Admin: lesson preview and AI fill for courses`.

## Kết quả và việc chuyển sang sau

The final whole-branch review (78fd1f6..8d08d77) found one Important issue: `parseQuestion` dropped questions with duplicate or empty options. That lost draft content and silently dropped questions for learners.
- Fixed in 4b44329: the parser keeps such questions, `validateCourse` reports duplicate options, and `buildLessonSteps` skips them.
- The same commit made four smaller fixes:
  - invalid grammar slugs show as a field error;
  - the editor shows the full `courseKind.validate` errors, plus a message when the dictionary fails to load;
  - lesson updates are functional;
  - a hint explains that the blank exercise appears only when the lesson has a grammar note.
- Suite: 1381/1382. The one failure is a choiceExercises timeout under load and passes alone. tsc, `build` and `build:admin` are clean.

Decisions taken during execution:
- AI fill for courses is sent with `kind: 'reading'`. The edge function uses the kind only in the prompt text, so no deploy was needed.
- Grammar slugs are a comma-separated input with suggestions. Unknown valid slugs are a warning; invalid slugs are an error.
- Question prompts and options are written by the teacher; AI does not fill them.
- The preview uses the default `ContentProvider` config, so published grammar notes appear as learners will see them. Everything else lives in in-memory storage.
- The admin sets the learner UI locale to Vietnamese once at startup (`admin/src/main.tsx`).

Carried / accepted:
- AI fill ids are positional (`L<id>:s<i>`). If a sentence is deleted during a fill, a result can land on the next sentence when that sentence's translation is blank.
- `diffCourse` does not report a chapter reorder. Reordering inside a chapter can label several lessons as moved, and removing and re-adding a word reports "đổi nội dung".
- The preview builds its steps once, so edits show only after reopening.
- If the published data cannot be parsed, every lesson becomes deletable (fails open). This is unlikely, because published data is validated.
- `canTestOut` also counts questions with duplicate options; it is an estimate, and the page re-checks.
- No test covers the "dictionary failed to load" message or the dialogue-draft race.

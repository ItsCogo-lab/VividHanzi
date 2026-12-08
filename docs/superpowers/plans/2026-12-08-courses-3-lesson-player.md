# Khoá học — Kế hoạch 3: Màn học bài trên điện thoại Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Người học mở một bài của khoá học đã xuất bản (`/courses/:courseSlug/lessons/:lessonId`), học hết chuỗi bước kiểu Duolingo trên điện thoại (nghe, xếp câu, điền chỗ trống, đọc hiểu, viết chữ…), câu sai được hỏi lại, thoát giữa chừng thì học tiếp đúng chỗ, xong thì thấy màn tổng kết; tiến độ bài và từ đã học được lưu và đồng bộ.

**Architecture:** Tiến độ khoá học là khoá localStorage mới `hanzivocab.courses` trong `SYNCED_KEYS` (provider + gộp khi đồng bộ). Phiên học bài là reducer thuần trên `LessonStep[]` (kế hoạch 2). Màn `LessonPlayerPage` dựng bước (chờ giọng đọc ≤ 1 s), dùng lại `ExerciseView` cho bước `practice` và các component mới cho bước bài học, ghi kết quả vào SRS như phiên ôn tập. Kế hoạch 4 thêm trang khoá học, lộ trình, thẻ "Hôm nay"; kế hoạch 5 dùng lại `LessonPlayer` để xem trước trong admin.

**Tech Stack:** React 19, TS strict, React Router, Tailwind v4, Vitest + Testing Library.

**Spec:** `docs/superpowers/specs/2026-12-08-courses-design.md` §5.3, §5.4, §5.5, §5.7. Kế hoạch trước: `docs/superpowers/plans/2026-12-08-courses-2-lesson-model.md` (mục cuối — **ràng buộc cho kế hoạch 3**).

## Global Constraints

- Mọi quy tắc trước (TS strict, `npm run check` xanh, không dependency mới, chuỗi giao diện qua `src/i18n/en.ts` + `vi.ts` — dấu kiểu cũ Khoá/Xoá/Huỷ).
- Ràng buộc từ kế hoạch 2 (bắt buộc): (a) học tiếp = `{ lessonId, step, seed, fingerprint }`, `fingerprint` = có giọng đọc hay không + danh sách `kind`/`type` các bước nối lại; dựng lại không khớp → bắt đầu lại bài; (b) chờ giọng đọc tối đa 1 giây (`voiceschanged`) trước khi dựng bước; (c) nghĩa trong bài lấy từ `lesson.meanings` (coi bài như một bộ) rồi các quy tắc `resolveMeaning` sẵn có.
- Hoàn thành bài: hết mọi bước; điểm = số câu đúng ở **lần trả lời đầu** / số câu có chấm điểm đã hỏi; ≥ 80% → `done`. Câu sai đưa lại cuối hàng, mỗi câu tối đa 2 lần làm lại.
- Mọi bài tập dùng được một tay: nút trả lời ở nửa dưới, vùng bấm ≥ 44 px; phản hồi ngay (đúng/sai, đáp án đúng, nghe lại), rung nhẹ `navigator.vibrate?.(…)` nếu có.
- Tiến độ SRS: bước `practice` ghi `recordResult` như phiên ôn; bài xong → mọi từ mới của bài `introduceItem`; viết chữ ghi như bài viết sẵn có.
- Gộp tiến độ khoá học khi đồng bộ: `done` thắng; cùng bài → `at` mới hơn thắng; `current` → bản có `updatedAt` mới hơn thắng.

## Review Focus

1. **Thoát giữa bài rồi mở lại trên máy không có giọng đọc** (khác lần trước) → bắt đầu lại bài, không nhảy sai bước. Test ở Task 4.
2. **Sai một câu hai lần** → hỏi lại tối đa 2 lần rồi đi tiếp, không lặp vô hạn. Test ở Task 2.
3. **Hai thiết bị học cùng khoá** → đồng bộ không làm mất bài đã xong. Test ở Task 1.
4. **Khoá học bị gỡ xuất bản / bài không tồn tại** → trang báo "không tìm thấy", không lỗi trắng; đang đồng bộ thì hiện đang tải. Test ở Task 4.
5. **Máy không có giọng tiếng Trung** → không có bước nghe, nút 🔊 ẩn. Test ở Task 3/4.

---

### Task 1: Tiến độ khoá học (lưu, đồng bộ)

**Files:** Create `src/features/courses/progress.ts` (+ test), `src/features/courses/CourseProgressProvider.tsx`, `src/features/courses/courseProgressContext.ts`; Modify `src/features/sync/snapshot.ts` (`SYNCED_KEYS`, `mergeSnapshots`, `normalizeSnapshot`), `src/app/AppProviders.tsx` (provider với `userStorage`, như các provider khác), `src/test/renderWithProviders.tsx` nếu cần.

**Interfaces (Produces):**
- `COURSES_STORAGE_KEY = 'hanzivocab.courses'`; `type CourseProgress = Record<string /*courseSlug*/, { lessons: Record<string, { status: 'done'; at: string; score: number }>; current?: { lessonId: string; step: number; seed: number; fingerprint: string; updatedAt: string } }>`.
- `loadCourseProgress(storage?)` (sai dạng → bỏ phần sai, như `loadProgress`), `saveCourseProgress(value, storage?)`, `mergeCourseProgress(a, b)` (luật ở Global Constraints), `markLessonDone(p, course, lessonId, score, now)` (giữ `at` cũ nếu đã `done`, cập nhật `score` cao hơn; xoá `current` nếu trỏ tới bài này), `setCurrent(p, course, current)`, `clearCurrent(p, course)`.
- Context `useCourseProgress(): { progress; markLessonDone(course, lessonId, score); setCurrent(course, current); clearCurrent(course) }` — lưu đồng bộ qua storage của provider (như `updateSettings`).

- [ ] Step 1: Test thuần: load/save/round-trip; merge (done thắng, at mới hơn, current mới hơn; Review Focus 3); markLessonDone giữ at cũ và điểm cao nhất; snapshot: khoá mới đi qua `mergeSnapshots`/`normalizeSnapshot`.
- [ ] Step 2: FAIL → Step 3: code → Step 4: PASS, `npm run check` xanh.
- [ ] Step 5: Commit `git commit -m "Course progress, saved and synced"`

### Task 2: Phiên học một bài (thuần)

**Files:** Create `src/features/lessons/session.ts` (+ test).

**Interfaces (Produces):**
- `type LessonSessionState = { queue: LessonStep[]; index: number; attempts: Record<number, number>; firstTry: { correct: number; graded: number }; missed: StudyItem[] }` (khoá `attempts` theo chỉ số bước gốc; mỗi phần tử hàng đợi mang `origin: number`).
- `startLessonSession(steps: LessonStep[], startAt = 0): LessonSessionState`; `answerStep(state, correct: boolean): LessonSessionState` (bước có chấm điểm: lần đầu cộng vào `firstTry`; sai và chưa quá 2 lần làm lại → chép bước xuống cuối hàng; thêm từ liên quan vào `missed`, không trùng); `continueStep(state)` (bước không chấm điểm: intro/grammar/dialogue); `isFinished(state)`; `lessonScore(state): number` (0..1; không có câu chấm điểm → 1); `isGraded(step): boolean` (`practice`, `lesson`, `writing`).
- `lessonFingerprint(steps, canSpeak): string`.

- [ ] Step 1: Test: đi hết bài đúng hết → score 1; sai một câu → câu đó xuất hiện lại cuối, score tính lần đầu; sai 3 lần cùng một câu → chỉ lặp 2 lần (Review Focus 2); bước intro không ảnh hưởng điểm; fingerprint khác khi canSpeak khác.
- [ ] Step 2: FAIL → Step 3: code → Step 4: PASS, `npm run check` xanh.
- [ ] Step 5: Commit `git commit -m "Lesson session: retries, first-try score, fingerprint"`

### Task 3: Các màn bước bài học

**Files:** Create in `src/features/lessons/components/`: `SpeakButtons.tsx` (🔊 nghe, 🐢 nghe chậm; ẩn khi `!canSpeak()`), `IntroStep.tsx` (chữ to + pinyin + nghĩa đã chọn + thứ tự nét nếu có component sẵn + tự đọc một lần khi hiện, theo cài đặt), `GrammarStep.tsx` (tiêu đề, mẫu câu, giải thích, 1–2 ví dụ từ `GrammarNote`), `DialogueStep.tsx` (dùng `ReadingView` sẵn có với `toReading(content, language)`, nút nghe từng câu), `ListenChoiceQuestion.tsx`, `SentenceOrderQuestion.tsx` (ô chữ bấm để đưa lên dòng trả lời, bấm lại để bỏ; nút "Kiểm tra"), `FillBlankQuestion.tsx`, `ComprehensionQuestion.tsx`, `LessonFeedback.tsx` (đúng/sai, đáp án đúng, dịch câu, nghe lại, "Tiếp tục"; rung); Modify `src/i18n/en.ts` + `vi.ts`.
- Test: một file test cho mỗi câu hỏi (`*.test.tsx`), giả `speechSynthesis` khi cần.

**Interfaces:** mỗi câu hỏi nhận `{ exercise, onAnswer(correct: boolean) }` và tự hiện `LessonFeedback` trước khi gọi `onAnswer` (giống `ChoiceQuestion`); bước không chấm điểm nhận `{ …, onContinue() }`. Nghĩa/bản dịch hiển thị qua `useMeaning()` (context sẵn có) và `pickLocalized(…, meaningLanguage)`.

- [ ] Step 1: Test: xếp câu đúng → phản hồi đúng; hoán đổi hai ô cùng chữ vẫn đúng; ô nhiễu → sai và hiện câu đúng; điền chỗ trống chọn sai → hiện đáp án; đọc hiểu; nghe-và-chọn gọi `speak` với chữ đáp án; không có giọng → không có nút 🔊 (Review Focus 5).
- [ ] Step 2: FAIL → Step 3: code → Step 4: PASS, `npm run check` xanh.
- [ ] Step 5: Commit `git commit -m "Lesson step screens and new question types"`

### Task 4: Màn học bài và tổng kết

**Files:** Create `src/features/lessons/LessonPlayer.tsx` (dùng lại được cho xem trước admin: nhận `lesson`, `courseSlug?`, `onFinished`, `persist: boolean`), `src/pages/courses/LessonPage.tsx`, `src/features/lessons/LessonSummary.tsx`, `src/features/lessons/useLessonMeanings.ts`; Modify `src/app/AppRoutes.tsx` (route `courses/:courseSlug/lessons/:lessonId`), i18n.

**Interfaces / hành vi:**
- `LessonPage`: lấy khoá học từ `usePublishedContent()` (kind `course`, slug; kể cả `retired`), parse; không thấy và đang đồng bộ → "đang tải"; không thấy khi xong → trang không tìm thấy (Review Focus 4).
- `LessonPlayer`: chờ giọng đọc (≤ 1 s), dựng bước bằng `buildLessonSteps` với `seed` (lấy từ `current` nếu cùng bài và `fingerprint` khớp, không thì seed mới và bắt đầu từ 0; Review Focus 1); `useLessonMeanings(lesson)` = resolver với bài như một bộ (`StudySet` tạm `{ id: 'lesson-<id>', type: 'topic', meanings: localized }` đưa vào `buildMeaningIndex` trước các bộ khác, `setId` = bộ đó); hiện bước trong `SessionFrame` (thanh tiến độ "Bước x/y", nút thoát); bước `practice` → `ExerciseView` sẵn có; ghi `recordResult` cho `practice`; lưu `current` sau mỗi bước (khi `persist`).
- Xong → `LessonSummary`: số từ mới, % đúng lần đầu, các từ còn khó, nút "Học bài tiếp" (kế hoạch 4 nối) / "Để mai" (về trang khoá học hoặc trang chủ); khi `persist` và điểm ≥ 80% → `markLessonDone`, mọi từ mới `introduceItem`; < 80% → nút "Học lại bài" và `clearCurrent`.

- [ ] Step 1: Test trang (dùng `renderWithProviders` + `contentConfig` + `fetchFn` giả phục vụ một khoá học đã xuất bản, `speechSynthesis` giả): mở bài → đi hết các bước (trả lời đúng) → tổng kết, bài `done` trong tiến độ, từ mới đã `introduceItem`; thoát giữa chừng rồi mở lại → tiếp đúng bước; mở lại khi không còn giọng đọc → bắt đầu lại (Review Focus 1); slug không tồn tại → không tìm thấy; đồng bộ treo → đang tải (Review Focus 4); dưới 80% → không `done`, có "Học lại bài".
- [ ] Step 2: FAIL → Step 3: code → Step 4: PASS, `npm run check` xanh, `npm run build` thành công.
- [ ] Step 5: Commit `git commit -m "Lesson player page with resume and summary"`

---

## Ghi chú phạm vi

- Không làm: trang danh sách khoá học, mở khoá theo thứ tự, kiểm tra vượt bài, xếp lớp, thẻ "Hôm nay", tab "Khoá học" trên thanh điều hướng (kế hoạch 4); trình soạn và xem trước trong admin (kế hoạch 5).
- Cài đặt "tự đọc khi giới thiệu từ" (spec §5.3): thêm vào Settings trong task 3 nếu nhỏ, không thì để kế hoạch 4 — ghi rõ trong báo cáo.

## Kết quả và việc chuyển sang sau

Final whole-branch review (0130511..4078692): ready to merge, no Critical/Important. Suite 150 files / 1287 tests, tsc and build clean.

Carried to plan 4:
- "Học tiếp" must ignore a `current` whose lesson is already done: a merge can bring back a cleared `current` (`progress.ts` mergeCurrent prefers any `current` over none).
- Decide what `done.at` means before displaying it (first local completion vs. later one after merge).
- A sync remount (`key={dataVersion}`) during a lesson loses `missed` and the retry queue; on the summary screen it restarts the lesson. Option: store `missed` in `current`; show the summary for a done lesson with no `current`.
- Wire `onNext` and send "Để mai" to the course page.

Known, accepted:
- A failed lesson (< 80%) still creates SRS records for practised words through `recordResult` (same as a review session).
- A device whose voices take > 1 s to load builds steps without listening steps; the fingerprint then restarts a resumed lesson.
- iOS Safari may block the auto-play of the first listening question; 🔊 still works.
- Option lists are not bottom-anchored; feedback has no `aria-live` (Continue is focused and described by the feedback).

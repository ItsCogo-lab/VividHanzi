# Khoá học — Kế hoạch 2: Mô hình khoá học, sinh bài tập, âm thanh Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Nền móng thuần (không giao diện) cho bài học: mô hình nội dung `course` (TS + SQL), module đọc thành tiếng, 5 dạng bài tập mới, và hàm sinh chuỗi bước của một bài.

**Architecture:** `src/features/content/course.ts` (parse/validate như `reading.ts`, `grammar.ts`); migration thêm `kind = 'course'` và nhánh `course` cho `content_missing_vi`; `src/features/speech/` bọc `speechSynthesis`; `src/features/lessons/` chứa kiểu bước/bài tập của bài học (tách khỏi `practice` để không động vào phiên ôn tập) và `buildLessonSteps`. Kế hoạch 3 dựng màn học bài trên các hàm này.

**Tech Stack:** TS strict, Vitest, Supabase SQL + pgTAP.

**Spec:** `docs/superpowers/specs/2026-12-08-courses-design.md` §5.1, §5.2, §5.3, §5.7.

## Global Constraints

- Mọi quy tắc trước vẫn áp dụng (TS strict + `noUncheckedIndexedAccess`, `npm run check` xanh, không thêm dependency, `src/` không import `admin/`).
- Hợp đồng `vi` của `course` (TS ≥ SQL, `trim()`): `title.vi` của khoá, mọi chương, mọi bài; `translation.vi` mọi câu mẫu; `prompt.vi` và mọi `options[*].vi` của câu hỏi; hội thoại như `reading` (`title.translation.vi` và mọi câu trong đoạn). Nghĩa từng từ: chỉ cảnh báo.
- Bài tập **không bao giờ có hai đáp án đúng**: xếp câu chấm theo chuỗi chữ ghép lại; điền chỗ trống loại phương án cùng chữ với đáp án; thiếu dữ liệu → không sinh dạng đó.
- Sinh bước **xác định** theo `random` tiêm vào (`seededRandom(seed)` trong `src/lib/random.ts`).
- Không có giọng `zh` → không sinh bước nghe.
- Migration mới, không sửa migration đã áp dụng (project thật đã chạy tới `20261210000001`).

## Review Focus

1. **Câu xếp có hai ô cùng chữ (我…我)**: hoán đổi hai ô đó vẫn được chấm đúng. Test ở Task 4.
2. **Bài chỉ có từ mới, không câu mẫu/hội thoại/ngữ pháp**: vẫn sinh ≥ 1 bước hợp lệ, không lỗi. Test ở Task 5.
3. **Máy không có giọng tiếng Trung**: không có bước nghe nào. Test ở Task 5.
4. **Dữ liệu `course` hỏng một phần** (bài thiếu `id`, câu hỏi `answer` ngoài phạm vi): bị bỏ khi parse, phần còn lại dùng được. Test ở Task 1.
5. **Xuất bản khoá học thiếu `vi` của một phương án câu hỏi**: SQL chặn. Test ở Task 2.

---

### Task 1: Mô hình `CourseContent`

**Files:** Create `src/features/content/course.ts`, `src/features/content/course.test.ts`; Modify `src/features/content/types.ts` (`ContentKind` thêm `'course'` — sửa các `switch` vét cạn trong `src/` và `admin/` cho tới khi `npx tsc -b` sạch; ở admin, `getKindAdapter('course')` tạm trả `null` như `reading` từng làm).

**Interfaces (Produces):**
- Kiểu đúng như spec §5.1: `CourseContent`, `CourseChapter { id; title; lessons }`, `LessonContent`, `LessonSentence`, `LessonQuestion { prompt: LocalizedText; options: LocalizedText[]; answer: number }`. `dialogue` dùng `ReadingContent` (`src/features/content/reading.ts`).
- `emptyCourse(): CourseContent`; `newLessonId(existing: ReadonlySet<string>): string` (8 ký tự `[a-z0-9]`, không trùng; dùng cho chương lẫn bài).
- `parseCourseContent(data: unknown): CourseContent | null` — chỉ cấu trúc; `null` khi `title` hỏng hoặc `chapters` không phải mảng; chương/bài thiếu `id` chuỗi hoặc trùng `id` → bỏ; câu hỏi có `answer` không phải số nguyên trong `[0, options.length)` hoặc < 2 phương án → bỏ; `blank` ngoài phạm vi `words` → bỏ `blank`; `words` chỉ giữ `StudyItemId` hợp lệ (`word:`/`char:`); `grammar` chỉ giữ chuỗi slug hợp lệ (`isValidSlug`); `dialogue` qua `parseReadingContent` (hỏng → `null`).
- `validateCourse(content): { errors: string[]; warnings: string[] }` — lỗi (đúng chuỗi, `c`/`l`/`s`/`q` đếm từ 1): `Thiếu tên khoá học tiếng Việt`, `Cần ít nhất một chương`, `Chương {c} thiếu tên tiếng Việt`, `Chương {c} chưa có bài nào`, `Chương {c} bài {l} thiếu tên tiếng Việt`, `Chương {c} bài {l} chưa có từ mới nào`, `Chương {c} bài {l} câu mẫu {s} thiếu bản dịch tiếng Việt`, `Chương {c} bài {l} câu mẫu {s}: <lỗi pinyin theo wordPinyinProblem>`, `Chương {c} bài {l} câu hỏi {q} thiếu nội dung tiếng Việt` (prompt hoặc bất kỳ phương án nào thiếu `vi`), và lỗi của `validateReading` cho hội thoại có tiền tố `Chương {c} bài {l} hội thoại: `. Cảnh báo: `{n} từ chưa có nghĩa tiếng Việt` (từ trong `words` thiếu `meanings[id].vi`, gộp cả khoá).

- [ ] Step 1: Test parse (bản đủ giữ nguyên; các trường hợp bỏ ở Review Focus 4; `vi` thiếu vẫn parse) và từng lỗi/cảnh báo của `validateCourse` với dữ liệu tối thiểu; `newLessonId` không trùng.
- [ ] Step 2: `npx vitest run src/features/content/course.test.ts` → FAIL.
- [ ] Step 3: Viết code (dùng lại `parseLocalizedText`, `parseReadingContent`, `validateReading`, `wordPinyinProblem`, `isValidSlug`).
- [ ] Step 4: PASS; `npm run check` → xanh.
- [ ] Step 5: Commit `git commit -m "Add course content"`

### Task 2: SQL cho `course`

**Files:** Create `supabase/migrations/20261211000001_course_content.sql`, `supabase/tests/course_content.test.sql`.

**Interfaces:** đổi check `kind` của `public.content` (constraint mặc định `content_kind_check` — kiểm tên thật trong DB local trước khi viết) thành `('reading','topic_set','grammar','course')`; `create or replace function public.content_missing_vi` thêm nhánh `'course'` theo hợp đồng `vi` ở Global Constraints (dùng `public.content_vi_ok`, duyệt `chapters[*].lessons[*]` với `jsonb_array_elements` an toàn kiểu như nhánh `reading`; hội thoại `dialogue` không null → cùng điều kiện như `reading`). Các nhánh cũ giữ nguyên từng chữ. Nếu hàm SQL nào khác (vd. `create_content`) giới hạn `kind`, mở rộng tương ứng.

- [ ] Step 1: Test pgTAP: tạo nội dung `course` được; `content_missing_vi('course', …)` true khi thiếu từng phần bắt buộc (tên khoá, tên chương, tên bài, bản dịch câu mẫu, prompt, một phương án, câu hội thoại), false với bản đủ; các kind cũ vẫn như trước (một ca mỗi kind).
- [ ] Step 2: `npm run db:reset && npm run db:test` (local) → FAIL.
- [ ] Step 3: Viết migration.
- [ ] Step 4: PASS; `npm run check` → xanh.
- [ ] Step 5: Commit `git commit -m "Allow course content and require its Vietnamese texts"`

### Task 3: Đọc thành tiếng

**Files:** Create `src/features/speech/speech.ts`, `src/features/speech/speech.test.ts`.

**Interfaces (Produces):** `canSpeak(): boolean` (có `speechSynthesis` và ít nhất một giọng `lang` bắt đầu bằng `zh`; danh sách giọng có thể về muộn — lắng nghe `voiceschanged`); `speak(text: string, options?: { rate?: number }): void` (huỷ câu đang đọc rồi đọc `text` với giọng tốt nhất: ưu tiên `zh-CN`, rồi `zh-*`; `lang = 'zh-CN'`; không có giọng → không làm gì); `SLOW_RATE = 0.6`; `pickChineseVoice(voices: readonly SpeechSynthesisVoice[]): SpeechSynthesisVoice | undefined` (thuần, có test).

- [ ] Step 1: Test `pickChineseVoice` (ưu tiên `zh-CN`, rồi `zh-TW`/`zh-HK`, không có → `undefined`) và `speak`/`canSpeak` với `speechSynthesis` giả (gán vào `globalThis` trong test, dọn sau).
- [ ] Step 2: FAIL → Step 3: code → Step 4: PASS, `npm run check` xanh.
- [ ] Step 5: Commit `git commit -m "Speak Chinese with the device's voice"`

### Task 4: Các dạng bài tập mới (thuần)

**Files:** Create `src/features/lessons/types.ts`, `src/features/lessons/exercises.ts`, `src/features/lessons/exercises.test.ts`.

**Interfaces (Produces):**
- `type LessonExercise =`
  - `{ type: 'listen-choice'; item: StudyItem; options: StudyItem[] }` — nghe chữ, chọn chữ (4 phương án, nhiễu như `hanzi-choice`).
  - `{ type: 'sentence-order'; sentence: LessonSentence; tiles: string[]; listen: boolean }` — `listen: false` hiện bản dịch `vi` (pickLocalized theo ngôn ngữ giải nghĩa ở kế hoạch 3), `true` đọc câu.
  - `{ type: 'fill-blank'; sentence: LessonSentence; options: string[]; answer: string }`.
  - `{ type: 'comprehension'; question: LessonQuestion }`.
- `buildSentenceOrder(sentence, extraTiles: readonly string[], random, listen): LessonExercise | null` — ô = các từ có chữ Hán của câu (bỏ dấu câu); thêm ≤ 2 ô nhiễu từ `extraTiles` không trùng chữ với ô nào; trộn; câu > 12 ô hoặc < 2 ô → `null`.
- `isSentenceOrderCorrect(exercise, picked: readonly string[]): boolean` — đúng khi `picked.join('')` bằng chữ ghép của các ô câu (theo thứ tự câu), bất kể ô nào trong các ô cùng chữ.
- `buildFillBlank(sentence, candidateWords: readonly string[], random): LessonExercise | null` — cần `blank`; đáp án = `words[blank].text`; 3 nhiễu từ `candidateWords` khác chữ đáp án và khác nhau; thiếu nhiễu → `null`.
- `isChoiceCorrect` cho `listen-choice`/`fill-blank`/`comprehension` (so id/chữ/chỉ số).

- [ ] Step 1: Test mỗi hàm, gồm Review Focus 1 (hai ô 我), câu chỉ dấu câu → `null`, ô nhiễu không trùng chữ, fill-blank không có phương án trùng đáp án, thiếu nhiễu → `null`.
- [ ] Step 2: FAIL → Step 3: code → Step 4: PASS, `npm run check` xanh.
- [ ] Step 5: Commit `git commit -m "Lesson exercises: listen and choose, sentence order, fill the blank, comprehension"`

### Task 5: Sinh chuỗi bước của một bài

**Files:** Create `src/features/lessons/steps.ts`, `src/features/lessons/steps.test.ts`.

**Interfaces:**
- Consumes: Task 1, Task 4; `StudyItem` lookup (`getStudyItem(dictionary, id)`), dạng bài sẵn có (`meaningChoiceDefinition`, `matchMeaningDefinition` với `dictionaryMeanings` hoặc resolver tiêm vào), `GrammarNote` (`src/features/grammar/types.ts`).
- Produces:
  - `type LessonStep = { kind: 'intro'; item: StudyItem } | { kind: 'grammar'; note: GrammarNote } | { kind: 'practice'; exercise: Exercise } | { kind: 'lesson'; exercise: LessonExercise } | { kind: 'writing'; item: StudyItem } | { kind: 'dialogue'; reading: ReadingContent }`.
  - `buildLessonSteps(lesson: LessonContent, deps: { items: (id: StudyItemId) => StudyItem | undefined; grammar: (slug: string) => GrammarNote | undefined; pool: readonly StudyItem[]; canSpeak: boolean; random: RandomFn; meanings: MeaningResolver }): LessonStep[]` — theo spec §5.2: với mỗi từ (theo thứ tự): `intro`, rồi 1 bài `practice` (chọn nghĩa) hoặc `lesson` `listen-choice` (khi `canSpeak`) xen kẽ; sau mỗi 3–4 từ một `match-meaning` (≤ 4 cặp); mỗi điểm ngữ pháp tồn tại: `grammar` rồi `fill-blank` từ câu mẫu đầu tiên có `blank` chưa dùng; mỗi câu mẫu: `sentence-order` (`listen: false`), và nếu `canSpeak` thì thêm `sentence-order` (`listen: true`) cho tối đa 2 câu; 1 `writing` cho từ đầu tiên có chữ Hán; `dialogue` nếu có; mỗi câu hỏi: `comprehension`. Cắt còn tối đa 15 bước theo thứ tự ưu tiên: giữ mọi `intro`, rồi `dialogue`, `grammar`, rồi bài tập. Không bao giờ rỗng nếu bài có ≥ 1 từ tìm được trong từ điển.
- Câu sai được hỏi lại là việc của màn học bài (kế hoạch 3), không phải hàm này.

- [ ] Step 1: Test: cùng `seed` → cùng kết quả; bài đủ thành phần → có đủ loại bước, ≤ 15 bước, mọi `intro` còn; `canSpeak: false` → không bước nghe (Review Focus 3); chỉ có từ → ≥ 1 bước, không lỗi (Review Focus 2); slug ngữ pháp không tồn tại → bỏ; từ không có trong từ điển → bỏ.
- [ ] Step 2: FAIL → Step 3: code → Step 4: PASS, `npm run check` xanh.
- [ ] Step 5: Commit `git commit -m "Build the steps of a lesson"`

---

## Ghi chú phạm vi

- Không có giao diện trong kế hoạch này (màn học bài: kế hoạch 3; trang khoá học/lộ trình: kế hoạch 4; trình soạn admin: kế hoạch 5).
- Sau khi merge, chủ dự án chạy `npx supabase db push --remote` để project thật nhận migration `20261211000001`.

---

## Kết quả và việc chuyển sang kế hoạch sau

Đã làm xong 5 task + sửa sau review: nghe-và-chọn loại chữ đồng âm (他/她); xếp câu loại ô nhiễu chồng lên câu, bản nghe không có ô nhiễu; câu hỏi có hai phương án trùng bị bỏ; từ mới trùng bị gộp; điền chỗ trống chỉ với từ toàn chữ Hán; giọng đọc ưu tiên phổ thông (zh-CN > zh-TW/cmn > zh-* > zh-HK/yue). Thứ tự giữ khi cắt còn 15 bước: giới thiệu từ → hội thoại + đọc hiểu → ngữ pháp + bài điền của nó → viết chữ + bài xếp câu đầu → các bài xếp câu khác → luyện từ.

**Ràng buộc cho kế hoạch 3 (màn học bài):**
- Học tiếp: lưu `{ lessonId, step, seed }` **kèm dấu vân tay** (có giọng đọc hay không + số bước theo loại); dựng lại không khớp → bắt đầu lại bài.
- Chờ giọng đọc tối đa ~1 giây (`voiceschanged`) trước khi dựng bước — Chrome trả danh sách rỗng ở lần gọi đầu.
- `lesson.meanings` phải vào bộ chọn nghĩa (coi bài như một bộ) qua một adapter; nếu không, chọn nghĩa hiện nghĩa từ điển thay vì nghĩa giáo viên.
- Bài > 15 từ mới vẫn vượt 15 bước (giữ mọi bước giới thiệu từ); bài ≥ ~11 từ có thể mất bước viết.

**Cho kế hoạch 5 (trình soạn):** ẩn phần câu hỏi riêng của hội thoại — nguồn câu hỏi là `lesson.questions`.

**Sau khi merge:** `npx supabase db push --remote` để project thật nhận migration `20261211000001`.

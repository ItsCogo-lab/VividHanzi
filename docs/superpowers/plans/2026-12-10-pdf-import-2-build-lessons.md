# Nhập PDF 2: dựng bài từ dàn ý — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Từ dàn ý đã duyệt (kế hoạch 1), giáo viên bấm "Dựng n bài đã chọn". AI đọc chữ của từng bài và trả nội dung bài. App tự tra từ điển, tách pinyin, khớp ngữ pháp, thêm bài vào khoá nháp và lưu ngay sau mỗi bài. Nếu dừng giữa chừng, lần sau mở lại cùng file PDF thì dựng tiếp phần còn lại.

**Architecture:**
- **Server:** `ai-fill` thêm loại `course_lesson`, đi chung đường kiểm tra quyền, giới hạn lượt và hoàn lượt như `course_outline`.
- **Client, hàm thuần:** biến câu trả lời của AI thành `LessonContent`. Từ mới lấy theo từ điển, pinyin lấy bằng `draftSentence`, AI chỉ được chọn ngữ pháp trong danh sách đưa cho nó. Hàm này đồng thời ghi lại những chỗ giáo viên cần xem.
- **Hồ sơ nhập:** một bản ghi trong `localStorage` theo id khoá học, gồm dấu vân tay file, dàn ý, các bài đã dựng và chương tương ứng. Bản ghi này giúp dựng tiếp được, và giữ lại dàn ý đã tốn lượt AI.
- **Ghép và lưu:** `CourseEditor` nhận từng bài vừa dựng, gắn vào chương mới ở cuối khoá, rồi gọi `saveContent` có `updated_at` để chặn ghi đè.

**Tech Stack:** React 19, TypeScript, Vitest + Testing Library, Supabase Edge Functions (Deno; phần thuần kiểm bằng vitest).

**Spec:** `docs/superpowers/specs/2026-12-09-pdf-course-import-design.md`. Kế hoạch này làm mục 5 bước 4, mục 6, mục 7b, và các quyết định của mục 9 về "chia bài dài" và "nơi lưu dàn ý". Danh sách cần xem chỉ được **thu thập và lưu** ở đây; việc **hiện trong trình soạn** và cập nhật `docs/ADMIN.md` để cho kế hoạch 3.

## Global Constraints

- **Không chép pinyin hay nghĩa của sách làm dữ liệu chuẩn.**
  - Từ mới là mục từ điển của app. Ưu tiên mục `word` hơn mục `char` khi cả hai cùng tồn tại, theo cùng quy tắc với ô tìm từ (`admin/src/content/topicSet/TopicSetItems.tsx:63-64`).
  - Pinyin của câu chỉ lấy bằng `draftSentence` (`admin/src/content/reading/readingDraft.ts`). AI không gửi pinyin.
- **Không tự xuất bản.** Kết quả luôn là bản nháp, lưu bằng `saveContent` (`admin/src/content/contentApi.ts`), có `p_expected_updated_at`.
- **Không ghi đè nội dung đã soạn:** chỉ thêm chương ở cuối khoá. Gặp xung đột lưu (người khác vừa sửa) thì dừng dựng và báo, không thử lại.
- **Không bịa hội thoại, từ mới hay câu mẫu.** Prompt yêu cầu chỉ lấy những gì có trong chữ của trang. Riêng câu hỏi đọc hiểu là AI soạn mới, và chỉ giữ khi bài có hội thoại.
- **Ngữ pháp:** chỉ dùng slug có trong danh sách ghi chú gửi kèm, gồm 31 ghi chú có sẵn (`src/data/grammar.ts`) và các ghi chú trong `listContent(client, { kind: 'grammar' })`. Server bỏ mọi slug ngoài danh sách đó.
- **`course_lesson`** giữ nguyên mọi bảo vệ của `ai-fill`:
  - kiểm tra `is_teacher_or_admin`
  - `record_ai_call` trước khi gọi
  - `refund_ai_call` khi lỗi, trừ hết giờ và trả lời không đọc được
  - `max_tokens: 4000`, hết giờ sau 60 giây
  - đầu vào tối đa 40.000 ký tự, tính cả danh sách ngữ pháp

  Mỗi bài tốn đúng một lượt gọi.
- **Chữ của một bài** là chữ đã lọc (`cleanPages`) của các trang `from…to`, mỗi trang mở đầu bằng `[pN]`, cắt ở 36.000 ký tự. Bị cắt thì ghi một mục cần xem.
- **Hồ sơ nhập** chỉ nằm trong `localStorage` của admin, không đưa vào dữ liệu khoá học. `parseCourseContent` và bản xuất bản không đổi.
- **Nút:** trong hộp thoại, "Dựng n bài đã chọn" là nút chính duy nhất. "Dừng" là `secondary`. Chữ giao diện mới đặt dưới `text.pdfImport`.
- **Không deploy Edge Function.** Chủ dự án tự chạy `npx supabase functions deploy ai-fill`.
- **Cổng test:** `npx vitest run --maxWorkers=2 --testTimeout=20000 <files>` từ thư mục gốc repo.

## Review Focus

- AI trả từ mới không có trong từ điển, trùng nhau, hoặc là chữ phồn thể → từ đó không được thêm và có một mục cần xem; các từ khác vẫn vào bài. Test ở Task 2.
- AI trả slug ngữ pháp không có trong danh sách, câu hỏi có lựa chọn trùng nhau, `answer` ngoài khoảng, hoặc câu hỏi khi bài không có hội thoại → các phần đó bị bỏ, phần còn lại vẫn dùng được. Test ở Task 1 và Task 2.
- Hết lượt AI (429) ở bài thứ 5/14 → dừng. Bốn bài đã dựng vẫn ở trong khoá và đã lưu. Mở lại với cùng file thì thấy "Đã dựng" ở 4 bài đó, không tốn lượt đề xuất dàn ý, và bấm dựng thì làm tiếp 10 bài còn lại. Test ở Task 3 và Task 4.
- Xung đột lưu (`updated_at` cũ) giữa chừng → dừng, báo lỗi xung đột sẵn có, không lưu đè. Test ở Task 4.
- Một bài AI trả không đọc được (`provider_error`) → bài đó không được thêm và vẫn được chọn để dựng lại. Các bài sau vẫn được dựng. Test ở Task 4.

---

### Task 1: `ai-fill` nhận yêu cầu `course_lesson`; client `callCourseLesson`

**Files:**
- Modify: `supabase/functions/ai-fill/courseImport.ts`, `supabase/functions/ai-fill/courseImport.test.ts`, `supabase/functions/ai-fill/index.ts`, `admin/src/ai/aiApi.ts`, `admin/src/ai/aiApi.test.ts`

**Interfaces:**
- Produces (`courseImport.ts`):
  ```ts
  export type GrammarChoice = { slug: string; title: string }
  export type ImportLesson = {
    title: { vi: string; en?: string }
    dialogueTitle: string                       // chữ Hán; '' nếu không có hội thoại
    vocabulary: { zh: string; vi: string }[]
    dialogue: { speaker: string; zh: string; vi: string }[]
    sentences: { zh: string; vi: string }[]
    grammar: string[]                           // chỉ các slug có trong danh sách gửi lên
    grammarUnmatched: string[]
    questions: { prompt: string; options: string[]; answer: number }[]
    problems: string[]                          // điều AI báo không làm được
  }
  export const LESSON_LIMITS = { text: 40000, title: 200, grammar: 200, vocabulary: 80, dialogue: 120, sentences: 8, questions: 6, zh: 300, vi: 500 }
  export type CourseLessonRequest =
    | { ok: true; kind: 'course_lesson'; text: string; title: string; grammar: GrammarChoice[] }
    | { ok: false; status: 400; error: 'bad_request' }
  export function parseCourseLessonRequest(body: unknown): CourseLessonRequest
  export function buildLessonRequest(req: { text: string; title: string; grammar: GrammarChoice[] }, model: string, opts?: { jsonMode?: boolean }): ChatRequest
  export function parseLessonReply(body: unknown, allowedSlugs: ReadonlySet<string>): ImportLesson | null
  ```
- Body yêu cầu: `{ kind: 'course_lesson', text, title, grammar }`. Tổng độ dài `text` cộng mọi `slug` và `title` của ngữ pháp không quá 40.000 ký tự. Trả lời 200: `{ lesson: ImportLesson }`.
- `aiApi.ts`:
  ```ts
  export function callCourseLesson(client: SupabaseClient, text: string, title: string, grammar: GrammarChoice[]): Promise<ImportLesson>
  ```
  Dùng `invokeAiFill` sẵn có. Trả lời không có `lesson` là object thì ném `AiFillError('provider_error')`.
- Prompt, viết bằng tiếng Việt, yêu cầu:
  - Chỉ lấy hội thoại, từ mới và câu mẫu có trong chữ của trang, bằng chữ giản thể. Bảng phồn thể lặp lại thì bỏ.
  - Từ mới là đúng các từ trong bảng từ vựng của sách, kèm nghĩa tiếng Việt ngắn.
  - Hội thoại giữ đúng thứ tự, mỗi lượt có người nói như trong sách và bản dịch tiếng Việt tự nhiên.
  - 3–6 câu mẫu lấy từ hội thoại hoặc ví dụ trong sách.
  - Ngữ pháp: chỉ chọn slug trong danh sách được cho, điểm nào không khớp thì ghi vào `grammarUnmatched`.
  - 2–4 câu hỏi đọc hiểu bằng tiếng Việt về hội thoại, mỗi câu 2–4 lựa chọn, `answer` là chỉ số bắt đầu từ 0.
  - Không gửi pinyin.
  - Không tìm thấy phần nào thì để mảng rỗng và ghi lý do vào `problems`.
  - Chỉ trả JSON đúng dạng trên.
- `parseLessonReply`:
  - Cắt khoảng trắng mọi chuỗi; cắt độ dài theo `LESSON_LIMITS.zh` và `LESSON_LIMITS.vi`.
  - Bỏ mục từ, lượt thoại hoặc câu có `zh` không chứa chữ Hán.
  - Bỏ slug ngoài `allowedSlugs`.
  - Bỏ câu hỏi nếu: số lựa chọn ngoài khoảng 2–4, có lựa chọn trùng nhau (so sau khi cắt khoảng trắng), hoặc `answer` không phải số nguyên trong khoảng.
  - Cắt số mục theo `LESSON_LIMITS`.
  - `title.vi` trống và không có hội thoại, từ mới hay câu nào → `null`.
- Trong `index.ts`: thêm nhánh `course_lesson` theo đúng khuôn của `course_outline` (một lần gọi, cùng `callWithRetry` và `failWith`). `allowedSlugs` lấy từ `grammar` của yêu cầu.

- [ ] **Step 1: Test** (`courseImport.test.ts`):
  - Request: hợp lệ thì chấp nhận. Từ chối khi: `text` rỗng; `text` cộng danh sách ngữ pháp vượt 40.000 ký tự; `grammar` không phải mảng `{slug,title}`; có slug không hợp lệ (`/^[a-z0-9-]+$/`).
  - `buildLessonRequest`: `max_tokens` là 4000; tin nhắn user chứa `text`, `title` và mọi slug.
  - `parseLessonReply`:
    - Trả lời đầy đủ → đúng các trường.
    - Slug lạ bị bỏ.
    - Câu hỏi có lựa chọn trùng nhau, có 1 lựa chọn, hoặc `answer: 5` → bị bỏ.
    - Từ `zh: 'hello'` → bị bỏ.
    - 100 từ vựng → còn 80.
    - Không có gì dùng được → `null`.
    - Bọc trong ```json``` vẫn đọc được.
- [ ] **Step 2: Test** (`aiApi.test.ts`): `callCourseLesson` gửi đúng body và trả `lesson`; `{}` → `provider_error`; 429 → `daily_limit`.
- [ ] **Step 3:** FAIL.
- [ ] **Step 4:** Viết code cho Task 1.
- [ ] **Step 5:** `supabase/functions/ai-fill`, `admin/src/ai` → PASS; `npx tsc -b` sạch.
- [ ] **Step 6:** Commit: `AI: course lesson requests in ai-fill`.

### Task 2: Dựng `LessonContent` từ trả lời của AI

**Files:**
- Create: `admin/src/content/course/pdfImport/buildLesson.ts`, `admin/src/content/course/pdfImport/buildLesson.test.ts`

**Interfaces:**
- Consumes: `ImportLesson`, `GrammarChoice` (Task 1); `draftSentence`, `Annotate` (`readingDraft.ts`); `emptyReading` (`src/features/content/reading.ts`); `DictionaryStore` (`src/features/dictionary/dictionaryStore.ts`: `loadText`, `wordIndex.find`); `getStudyItemId` (`studyItem.ts`); `newLessonId`, `LessonContent` (`src/features/content/course.ts`); `grammarPoints` (`src/data/grammar.ts`).
- Produces:
  ```ts
  export type ReviewItem = {
    lessonId: string
    kind: 'missing_word' | 'unmatched_grammar' | 'uncertain_pinyin' | 'ai_problem' | 'truncated'
    detail: string
  }
  export const LESSON_TEXT_LIMIT = 36000
  export function lessonText(pages: string[][], from: number, to: number): { text: string; truncated: boolean }
  export function grammarCatalog(extra: { slug: string; title: string }[]): GrammarChoice[]  // 31 ghi chú sẵn có (slug = id, title = `${title} — ${pattern}`) + extra, bỏ slug trùng
  export async function assembleLesson(
    reply: ImportLesson,
    deps: { id: string; store: Pick<DictionaryStore, 'loadText' | 'wordIndex'>; annotate: Annotate },
  ): Promise<{ lesson: LessonContent; review: ReviewItem[] }>
  ```
- Quy tắc của `assembleLesson`:
  - **`title`:** lấy `reply.title` (giữ `en` nếu có).
  - **`words` và `meanings`:** với mỗi `vocabulary.zh`:
    - `await store.loadText(zh)`, rồi `store.wordIndex.find(zh)`.
    - Chọn mục `kind === 'word'` đầu tiên; không có thì mục đầu tiên.
    - Không có mục nào → `missing_word` với `detail = zh`.
    - Bỏ id trùng.
    - `meanings[id] = { vi }` khi `vi` không trống.
  - **`dialogue`:** có ít nhất một lượt thoại thì là `{ ...emptyReading(), title: draftSentence(dialogueTitle || title.vi, …), paragraphs }`. Mỗi lượt thoại thành một đoạn `{ speaker: draftSentence(speaker), sentences: [draftSentence(zh) với translation.vi = vi] }`. Lượt thoại không được chia nhỏ thành nhiều câu. Không có lượt thoại nào thì `dialogue: null` và `questions: []`.
  - **`sentences`:** `draftSentence(zh)` với `translation.vi`.
  - **`questions`:** `{ prompt: { vi }, options: options.map(vi => ({ vi })), answer }`.
  - **`grammar`:** `reply.grammar`. Mỗi mục `grammarUnmatched` thành một `unmatched_grammar`.
  - **`uncertain_pinyin`:** một mục cho mỗi câu (hội thoại hoặc câu mẫu) có ít nhất một từ chứa chữ Hán mà `pinyin` là `undefined`; `detail` là chữ của câu.
  - **`ai_problem`:** mỗi mục `problems` thành một mục loại này.
  - **`id`:** lấy từ `deps.id`.
- `lessonText`: nối các trang `from…to` (đánh số từ 1) thành `[p{n}]\n{các dòng}`. Vượt `LESSON_TEXT_LIMIT` thì cắt và trả `truncated: true`.

- [ ] **Step 1: Test** (`buildLesson.test.ts`). Dùng `createDictionaryStore(hskDictionary, createChunkLoader())` và `annotate` giả như `readingDraft.test.ts`.
  - Từ `我`, `是`, `学生` → ra id dạng `word:`, không phải `char:`. Có `meanings` tiếng Việt. Từ `龘龘` → một mục `missing_word`. Từ trùng chỉ được thêm một lần.
  - Hội thoại 2 lượt → `dialogue.paragraphs` có 2 đoạn, đoạn 1 có `speaker` và đúng bản dịch. Câu có chữ mà `annotate` trả `uncertain` → một mục `uncertain_pinyin`.
  - Không có hội thoại → `dialogue: null`, `questions: []` dù AI có gửi câu hỏi.
  - Có `grammarUnmatched` và `problems` → có các mục cần xem tương ứng.
  - `lessonText`: trang 2–3 của sách 5 trang → bắt đầu bằng `[p2]`. Sách có 40.000 ký tự → `truncated: true`, độ dài ≤ 36.000.
  - `grammarCatalog([{slug:'de-possession', title:'x'}, {slug:'moi', title:'Mới'}])` → 32 mục, không trùng slug.
- [ ] **Step 2:** FAIL.
- [ ] **Step 3:** Viết `buildLesson.ts`.
- [ ] **Step 4:** PASS.
- [ ] **Step 5:** Commit: `Admin: turn an AI lesson reply into lesson content`.

### Task 3: Hồ sơ nhập và ghép bài vào khoá

**Files:**
- Create: `admin/src/content/course/pdfImport/importRecord.ts`, `admin/src/content/course/pdfImport/importRecord.test.ts`

**Interfaces:**
- Consumes: `DraftOutline` (`outlineEdits.ts`), `ReviewItem` (Task 2), `CourseContent`, `LessonContent`, `newLessonId` (`course.ts`).
- Produces:
  ```ts
  export type ImportRecord = {
    fingerprint: string                         // `${fileName}:${fileSize}:${pageCount}`
    outline: DraftOutline
    built: Record<string, string>               // key bài trong dàn ý → id bài trong khoá
    chapters: Record<string, string>            // key chương trong dàn ý → id chương trong khoá
    review: ReviewItem[]
  }
  export function fingerprintOf(file: { name: string; size: number }, pageCount: number): string
  export function loadRecord(contentId: string): ImportRecord | null       // khoá localStorage `vividhanzi-admin:pdf-import:${contentId}`; JSON hỏng → null
  export function saveRecord(contentId: string, record: ImportRecord): void // lỗi quota → bỏ qua, không ném
  export function appendImported(
    course: CourseContent,
    record: ImportRecord,
    chapter: { key: string; title: string },
    lesson: LessonContent,
    outlineLessonKey: string,
    review: ReviewItem[],
  ): { course: CourseContent; record: ImportRecord }
  ```
- `appendImported`:
  - Chương đích là `record.chapters[chapter.key]` nếu chương đó còn trong khoá.
  - Nếu không, tạo chương mới `{ id: newLessonId(mọi id chương và bài), title: { vi: chapter.title }, lessons: [] }` ở cuối khoá và ghi vào `record.chapters`.
  - Bài được thêm vào cuối chương đích.
  - Ghi `record.built[outlineLessonKey] = lesson.id` và nối thêm `review`.
  - Không sửa chương hay bài có sẵn.

- [ ] **Step 1: Test** (`importRecord.test.ts`):
  - `saveRecord` rồi `loadRecord` → bằng nhau. JSON hỏng → `null`. `localStorage.setItem` ném lỗi → `saveRecord` không ném.
  - `appendImported` trên khoá có 1 chương sẵn:
    - Bài đầu tiên của chương A tạo chương mới ở cuối.
    - Bài thứ hai của A vào cùng chương đó.
    - Bài của B tạo thêm một chương mới.
    - Chương sẵn có không đổi.
    - `built` và `review` được cập nhật.
  - Chương đã ghi trong `record.chapters` mà bị xoá khỏi khoá → bài vào một chương mới.
- [ ] **Step 2:** FAIL.
- [ ] **Step 3:** Viết `importRecord.ts`.
- [ ] **Step 4:** PASS.
- [ ] **Step 5:** Commit: `Admin: remember a PDF import and append built lessons to the course`.

### Task 4: Dựng các bài trong hộp thoại và lưu vào khoá

**Files:**
- Modify: `admin/src/content/course/pdfImport/PdfImportDialog.tsx`, `admin/src/content/course/pdfImport/PdfImportDialog.test.tsx`, `admin/src/content/course/CourseEditorPage.tsx`, `admin/src/content/course/CourseEditorPage.test.tsx`, `admin/src/text.ts`

**Interfaces:**
- Consumes: `callCourseLesson` (Task 1); `lessonText`, `grammarCatalog`, `assembleLesson`, `ReviewItem` (Task 2); `ImportRecord`, `fingerprintOf`, `loadRecord`, `saveRecord`, `appendImported` (Task 3); `useDictionaryStore` (`src/features/dictionary/dictionaryContext.ts`); `useAnnotate` (`admin/src/content/reading/pinyinEngine.ts`); `listContent`; `ProgressBar` (`src/components/ui/ProgressBar.tsx`).
- `PdfImportDialog` đổi props. Bỏ `onBuild`, thay bằng:
  ```ts
  props: {
    client: SupabaseClient
    contentId: string
    open: boolean
    onClose: () => void
    onSourceSuggestion: (source: string) => void
    onLessonBuilt: (append: (course: CourseContent) => CourseContent) => Promise<void>  // ném khi lưu thất bại
  }
  ```
  - Nút "Dựng n bài đã chọn" giờ luôn hiện ở bước dàn ý. Test cũ `'shows the build button only with onBuild'` đổi thành: `primaryButtons()` trong dialog chỉ là nút "Dựng…".
  - `onLessonBuilt` nhận một hàm thuần để `CourseEditor` áp lên nội dung mới nhất rồi lưu. Hàm do hộp thoại tạo bằng `appendImported`. Hộp thoại giữ `record` trong state và ghi bằng `saveRecord` sau mỗi bài lưu thành công.
- Hành vi:
  1. **Sau khi đọc PDF:**
     - `loadRecord(contentId)` có `fingerprint` trùng với file vừa đọc → dùng lại `record.outline`, không gọi AI đề xuất dàn ý.
     - Ngược lại → gọi AI như kế hoạch 1, rồi `saveRecord` với `{ fingerprint, outline, built: {}, chapters: {}, review: [] }`.
     - Mỗi lần sửa dàn ý cũng `saveRecord`.
  2. **Bài đã dựng** (có trong `record.built`): hiện nhãn `text.pdfImport.built = 'Đã dựng'` thay cho ô chọn, và không được dựng lại. Số trong nút "Dựng n bài đã chọn" chỉ đếm bài chưa dựng.
  3. **Bấm "Dựng":**
     - Nếu đây là lần dựng đầu (`record.built` rỗng), gọi `onSourceSuggestion` với `title` của PDF (không có thì tên file), cộng `' — ' + author` nếu có author.
     - Nạp danh sách ngữ pháp: `grammarCatalog` với các dòng `listContent(client, { kind: 'grammar' })` (`slug` và tiêu đề bằng `contentTitle`). Nạp lỗi thì chỉ dùng 31 ghi chú sẵn có.
     - Lần lượt từng bài đã chọn mà chưa dựng:
       - `lessonText(cleanPages(book.pages), from, to)`
       - `callCourseLesson`
       - `assembleLesson` với `id` mới từ `newLessonId`
       - Thêm mục `truncated` khi cần.
       - `await onLessonBuilt(...)`
       - Cập nhật và lưu `record`.
     - Mỗi lúc chỉ dựng một bài.
     - Trong lúc dựng, hiện `role="status"` với `text.pdfImport.building(i, n, title) = \`Đang dựng bài ${i}/${n}: ${title}\``, kèm `ProgressBar`. Ô dàn ý và nút "Dựng" bị khoá. Nút "Dừng" (`text.pdfImport.stop = 'Dừng'`, `secondary`) dừng sau bài đang làm.
     - Không có `annotate` (bộ pinyin lỗi) → không dựng, báo `text.pdfImport.noPinyin = 'Chưa tải được bộ pinyin, thử lại sau.'`.
  4. **Lỗi:**
     - `AiFillError` mã `daily_limit`, `no_provider` hoặc `missing_key` → dừng và hiện câu tương ứng trong `text.ai.errors`.
     - Mã khác (lỗi riêng một bài) → bài đó không được thêm, vẫn được chọn. Ghi tên bài vào danh sách lỗi, rồi dựng bài tiếp theo.
     - `onLessonBuilt` ném lỗi → dừng và hiện `text.pdfImport.saveFailed = 'Không lưu được khoá học. Đóng hộp này và tải lại trang trước khi dựng tiếp.'`.
  5. **Xong:** hiện `text.pdfImport.done(built, failed) = \`Đã dựng ${built} bài${failed ? \`, ${failed} bài lỗi (bấm Dựng để thử lại)\` : ''}.\``.
  - Nút "Đóng" luôn bấm được. Đóng khi đang dựng thì dừng sau bài đang làm; bài đó vẫn được lưu nếu đã tới bước `onLessonBuilt`.
- `CourseEditor`:
  - Truyền `contentId={row.id}`.
  - `onSourceSuggestion`: chỉ đặt `source` khi `source` đang trống.
  - `onLessonBuilt`:
    - `next = append(latest.current)`; `setContent(next)`.
    - `saved = await saveContent(client, rowRef.current, next, sourceRef.current, sourceConfirmedRef.current)`.
    - `setRow(saved)`; cập nhật `rowRef`.
    - Lỗi thì `setFailure(toFailure(error))` (xung đột hiện như hiện nay) rồi ném lại.
    - Dùng ref cho `row`, `source` và `sourceConfirmed`, vì nhiều bài được lưu nối nhau trong cùng một lần render.

- [ ] **Step 1: Test** (`PdfImportDialog.test.tsx`). Mock `callCourseLesson` và `readPdf`. `onLessonBuilt` giả áp hàm lên một khoá trong bộ nhớ.
  - `'builds the selected lessons one by one and saves after each'`: 2 bài → `callCourseLesson` gọi 2 lần theo thứ tự trang. `onLessonBuilt` gọi 2 lần. Khoá cuối có 1 chương mới với 2 bài. Thấy `Đã dựng 2 bài.`.
  - `'stops on the daily limit and resumes later without a new outline call'`:
    - Bài 2 ném `daily_limit` → thấy `Đã hết lượt AI hôm nay.`, chỉ bài 1 đã dựng.
    - Đóng rồi mở lại với cùng file → `callCourseOutline` không được gọi thêm. Bài 1 có nhãn `Đã dựng`. Nút là `Dựng 1 bài đã chọn`.
    - Dựng → chỉ bài 2 được gửi đi.
  - `'skips a lesson the AI could not read and goes on'`: bài 1 ném `provider_error`, bài 2 thành công → thấy `Đã dựng 1 bài, 1 bài lỗi (bấm Dựng để thử lại).`, và bài 1 vẫn được chọn.
  - `'stops when saving fails'`: `onLessonBuilt` ném lỗi → thấy câu `saveFailed`, `callCourseLesson` không được gọi cho bài tiếp theo.
  - `'suggests the source from the PDF metadata once'`: `title: 'Elementary Chinese I'`, `author: 'Wenying Zhou'` → `onSourceSuggestion('Elementary Chinese I — Wenying Zhou')`.
- [ ] **Step 2: Test** (`CourseEditorPage.test.tsx`):
  - `'saves each imported lesson with the latest updated_at'`: hai lần `onLessonBuilt` liên tiếp → `save_content` được gọi hai lần, lần hai với `p_expected_updated_at` lấy từ kết quả lần một.
  - `'shows the conflict and stops on a stale save'`: rpc trả lỗi xung đột → thấy thông báo xung đột sẵn có.
  - Mở hộp thoại qua nút "Nhập từ PDF" như kế hoạch 1 (mock `PdfImportDialog` nếu cần để gọi `onLessonBuilt` trực tiếp).
- [ ] **Step 3:** FAIL.
- [ ] **Step 4:** Viết code cho Task 4 và thêm chữ vào `text.ts`.
- [ ] **Step 5:** `admin/src/content/course`, `admin/src/ai` → PASS.
- [ ] **Step 6:** Commit: `Admin: build course lessons from a PDF outline and save each one`.

### Task 5: Kiểm tra toàn bộ

- [ ] **Step 1:** Toàn bộ bộ test, `npx tsc -b`, `npm run lint`, `npm run build:admin`, `npm run build` → đạt.
- [ ] **Step 2:** Chạy `npx supabase functions serve ai-fill` trên Supabase local. POST `course_lesson` không có phiên đăng nhập → 403, để chứng minh module chạy được trên Deno. Dừng process đã mở.
- [ ] **Step 3:** Chạy pipeline thật trên PDF mẫu `/Users/luanpv/Desktop/Elementary-Chinese-I-1730921526.pdf` bằng script Node tạm trong scratchpad (không gọi AI). Ghi vào báo cáo:
  - độ dài `lessonText` của bài "Lesson 1 Dialogue 1" (trang 25–37 theo dàn ý thật) và có bị cắt không
  - độ dài toàn bộ yêu cầu khi gửi kèm `grammarCatalog([])`, để chắc là dưới 40.000 ký tự
- [ ] **Step 4:** Không có AI thật trên máy, nên việc thử dựng bài với AI thật làm sau khi chủ dự án deploy `ai-fill`. Ghi rõ điều này trong báo cáo.

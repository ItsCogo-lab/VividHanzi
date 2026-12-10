# Nhập PDF 1: tách chữ và dàn ý — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Trong trình soạn khoá học, giáo viên bấm "Nhập từ PDF", chọn file. Trình duyệt tách chữ từng trang, AI đề xuất dàn ý (chương → bài → khoảng trang), và giáo viên sửa dàn ý. Việc dựng bài thuộc kế hoạch 2.

**Architecture:**
- Phía trình duyệt: pdf.js (`pdfjs-dist`, tải động, chỉ vào bản admin) tách chữ thành các dòng theo trang. Các hàm thuần lọc tiêu đề và số trang lặp lại, rồi dựng một "bản tóm tắt sách" vừa giới hạn 40.000 ký tự.
- Phía server: Edge Function `ai-fill` thêm loại yêu cầu `course_outline`. Loại này dùng chung kiểm tra quyền, `AI_DAILY_LIMIT`, `ai_usage`, nhà cung cấp và cách hoàn lượt khi lỗi. Phần prompt và đọc kết quả nằm trong file TypeScript thuần để vitest kiểm được.
- Giao diện: một `Dialog` (kế hoạch admin UI 3) chứa các bước chọn file → tách chữ → dàn ý. Dàn ý chỉ giữ trong bộ nhớ trang.

**Tech Stack:** React 19, TypeScript, Tailwind v4, Vitest + Testing Library, `pdfjs-dist` 5.x, Supabase Edge Functions (Deno).

**Spec:** `docs/superpowers/specs/2026-12-09-pdf-course-import-design.md` (đã duyệt 2026-12-10). Kế hoạch này làm mục 2 (nút, dàn ý), 3, 5 bước 1–3, 8, và các quyết định "dàn ý đọc sách dài", "lọc tiêu đề lặp", "nơi lưu dàn ý" của mục 9. Kế hoạch 2: dựng bài, xử lý kết quả, lưu (mục 5 bước 4, 6, 7b). Kế hoạch 3: danh sách cần xem, `docs/ADMIN.md` (mục 7, 8).

## Global Constraints

- Không gửi file PDF lên server; chỉ gửi chữ đã tách, qua Edge Function `ai-fill`.
- `pdfjs-dist` chỉ được import trong `admin/` và chỉ bằng `import()` động (bản admin không nặng thêm khi chưa mở hộp nhập). App người học không đổi.
- Chỉ PDF có lớp chữ. Gần như không có chữ (≥ 90% trang không có chữ) thì dừng với `PDF này không có lớp chữ (có thể là bản scan).` và không gọi AI. Từ 20% trang không có chữ thì cảnh báo nhưng vẫn tiếp tục.
- `course_outline` giữ nguyên các bảo vệ của `ai-fill`: `is_teacher_or_admin`, `record_ai_call` trước khi gọi, `refund_ai_call` khi lỗi phía mình hoặc phía nhà cung cấp (trừ hết giờ và trả lời không đọc được), khoá API chỉ ở server, `max_tokens: 4000`, hết giờ sau 60 giây, đầu vào tối đa 40.000 ký tự. Mỗi lần đề xuất dàn ý tính đúng một lần gọi.
- Các yêu cầu `ai-fill` cũ (`reading`, `topic_set`, `grammar`) không đổi hành vi. Các test hiện có của `request.test.ts`, `provider.test.ts`, `aiApi.test.ts` vẫn đạt mà không phải sửa.
- Nút "Nhập từ PDF" chỉ hiện khi khoá ở trạng thái `draft` hoặc `changes_requested`, và là `secondary` (nút chính vẫn là "Gửi duyệt"). Trong hộp thoại, nút chính là bước tiếp theo đang làm được.
- Chữ giao diện mới đặt trong `admin/src/text.ts`, dưới `text.pdfImport`.
- Không deploy Edge Function. Deploy là việc của chủ dự án (`npx supabase functions deploy ai-fill`); kiểm tra trên máy dùng Supabase local.
- Cổng test: `npx vitest run --maxWorkers=2 --testTimeout=20000 <files>` từ thư mục gốc repo.

## Review Focus

- AI trả khoảng trang ngoài 1…số trang, `from > to`, tên trống, hoặc chương không có bài → các mục hỏng bị bỏ, phần còn lại vẫn dùng được; không còn chương nào thì báo "AI không đề xuất được dàn ý", và giáo viên bấm thử lại được. Test ở Task 1.
- Sách dài (300 trang, mỗi trang nhiều dòng) → bản tóm tắt vẫn ≤ 38.000 ký tự và trang nào cũng có mặt. Test ở Task 2.
- PDF bản scan → dừng trước khi gọi AI, không tốn lượt. Test ở Task 4.
- Hết lượt AI (429) hoặc chưa cấu hình AI → hiện đúng câu lỗi sẵn có trong `text.ai.errors`, dàn ý chưa có, nút thử lại. Test ở Task 4.
- Đóng hộp thoại khi đang tách chữ → không gọi AI sau đó, không cảnh báo React về cập nhật state sau khi unmount. Test ở Task 4.

---

### Task 1: `ai-fill` nhận yêu cầu `course_outline`

**Files:**
- Create: `supabase/functions/ai-fill/courseImport.ts`, `supabase/functions/ai-fill/courseImport.test.ts`
- Modify: `supabase/functions/ai-fill/index.ts`

**Interfaces:**
- Produces (trong `courseImport.ts`, TypeScript thuần):
  ```ts
  export type OutlineLesson = { title: string; from: number; to: number }
  export type OutlineChapter = { title: string; lessons: OutlineLesson[] }
  export type ImportOutline = { chapters: OutlineChapter[]; skipped: OutlineLesson[] }
  export type CourseOutlineRequest = { ok: true; kind: 'course_outline'; digest: string; pageCount: number } | { ok: false; status: 400; error: 'bad_request' }
  export const OUTLINE_LIMITS = { digest: 40000, pages: 2000, title: 200 }
  export function parseCourseOutlineRequest(body: unknown): CourseOutlineRequest
  export function buildOutlineRequest(digest: string, pageCount: number, model: string, opts?: { jsonMode?: boolean }): ChatRequest
  export function parseOutlineReply(body: unknown, pageCount: number): ImportOutline | null
  ```
  `ChatRequest` là kiểu trả về của `buildChatRequest` sẵn có (export nó từ `provider.ts` nếu chưa có). `extractJson` trong `provider.ts` được export để dùng lại; không chép.
- Phần thân (body) yêu cầu: `{ kind: 'course_outline', digest: string, pageCount: number }`. Trả lời 200: `{ outline: ImportOutline }`. Lỗi giữ nguyên mã của `ai-fill`.

- [ ] **Step 1: Test** (`courseImport.test.ts`):
  - `parseCourseOutlineRequest`: chấp nhận `{kind:'course_outline', digest:'…', pageCount:146}`. Từ chối (400) khi: digest rỗng, digest dài hơn 40.000 ký tự, `pageCount` không phải số nguyên, `pageCount` < 1 hoặc > 2000.
  - `buildOutlineRequest`: `max_tokens` là 4000, có `response_format` json khi mặc định và không có khi `jsonMode: false`, tin nhắn user chứa digest và số trang.
  - `parseOutlineReply` với `pageCount = 146`:
    - Trả lời hợp lệ → đúng các chương, bài và trang. Tên được cắt khoảng trắng và tối đa 200 ký tự.
    - Bài có `from` 0, `to` 200, `from > to`, trang không phải số nguyên, hoặc tên trống → bị bỏ. Chương không còn bài nào → bị bỏ. Không còn chương nào → `null`.
    - Thiếu `skipped` → `[]`. Trả lời bọc trong ```json … ``` vẫn đọc được. Nội dung không phải JSON → `null`.
- [ ] **Step 2:** Chạy `supabase/functions/ai-fill/courseImport.test.ts` → FAIL (chưa có module).
- [ ] **Step 3:** Viết `courseImport.ts`. Prompt hệ thống viết bằng tiếng Việt, yêu cầu:
  - Tên chương và tên bài bằng tiếng Việt.
  - Mỗi bài là một đơn vị học có hội thoại hoặc bài khoá; một bài sách có hai hội thoại thì thành hai bài trong cùng chương.
  - Phần không phải bài học (lời nói đầu, mục lục, phụ lục, nhập môn phát âm) đưa vào `skipped`.
  - Chỉ trả JSON `{"chapters":[{"title":"…","lessons":[{"title":"…","from":n,"to":n}]}],"skipped":[{"title":"…","from":n,"to":n}]}`.
  - Số trang là số trong dấu `[pN]` của bản tóm tắt.

  Trong `index.ts`: đọc body một lần. `kind === 'course_outline'` đi theo nhánh mới, các loại khác đi theo `parseAiFillRequest` như cũ. Đưa phần gọi nhà cung cấp (fetch, 60 giây, thử lại không `response_format` khi gặp 400) thành một hàm nhận sẵn chat request, rồi dùng cho cả hai nhánh. Nhánh mới gọi đúng một lần (không chia lô). Trả lời không đọc được (`null`) thì giữ lượt và trả 502 `provider_error`, cùng quy tắc "hết giờ / không đọc được" sẵn có.
- [ ] **Step 4:** Chạy `supabase/functions/ai-fill` (cả test cũ) → PASS. Chạy `npx tsc -b` → sạch.
- [ ] **Step 5:** Commit: `AI: course outline requests in ai-fill`.

### Task 2: Lọc trang và bản tóm tắt sách

**Files:**
- Create: `admin/src/content/course/pdfImport/pdfPages.ts`, `admin/src/content/course/pdfImport/pdfPages.test.ts`

**Interfaces:**
- Produces:
  ```ts
  export type PdfBook = { fileName: string; title: string; author: string; pages: string[][]; bookmarks: { title: string; page: number }[] }
  export type TextItem = { str: string; x: number; y: number; hasEOL: boolean }
  export function linesFromItems(items: TextItem[]): string[]
  export function cleanPages(pages: string[][]): string[][]
  export function textlessShare(pages: string[][]): number
  export function buildDigest(book: PdfBook, pages: string[][], limit?: number): string
  export const DIGEST_LIMIT = 38000
  ```
  `pages[i]` là các dòng của trang `i + 1`.
- Quy tắc:
  - `linesFromItems`: gom các mảnh chữ có cùng `y` (lệch ≤ 2) thành một dòng, xếp dòng từ trên xuống (`y` giảm dần), trong dòng xếp theo `x`. Bỏ dòng chỉ có khoảng trắng.
  - `cleanPages`:
    - Bỏ dòng chỉ có số trang (`/^\s*\d{1,4}\s*$/`, hoặc dạng `Page 12`, `- 12 -`).
    - Chuẩn hoá dòng bằng cách thay mọi chữ số bằng `#` và gộp khoảng trắng. Bỏ dòng mà dạng chuẩn hoá xuất hiện ở đầu hoặc cuối (2 dòng đầu, 2 dòng cuối) của ít nhất 30% số trang, khi sách có từ 5 trang.
  - `textlessShare`: tỉ lệ trang có dưới 20 ký tự là chữ (Hán hoặc Latin) sau khi lọc.
  - `buildDigest`:
    - Nếu có bookmark, mở đầu bằng `Mục lục PDF:` và mỗi dòng `p{page}: {title}`.
    - Sau đó mỗi trang một dòng `[p{n}] dòng1 | dòng2 | …`.
    - Bắt đầu với tối đa 4 dòng mỗi trang, mỗi dòng tối đa 80 ký tự. Còn vượt `limit` thì giảm dần (3, 2, 1 dòng; rồi 40 ký tự mỗi dòng) cho tới khi vừa.
    - Trang trống vẫn có dòng `[p{n}]`, để AI đếm trang đúng.

- [ ] **Step 1: Test** (`pdfPages.test.ts`):
  - `linesFromItems`: hai mảnh cùng `y` thành một dòng theo thứ tự `x`; mảnh `y` cao hơn đứng trước.
  - `cleanPages`: sách 10 trang, mỗi trang có dòng đầu `Elementary Chinese I` và dòng cuối là số trang → cả hai bị bỏ. Dòng `Lesson 3` chỉ ở một trang thì được giữ. Sách 3 trang thì không bỏ dòng lặp.
  - `textlessShare`: 10 trang, 9 trang rỗng → `0.9`.
  - `buildDigest`: sách 300 trang, mỗi trang 30 dòng 120 ký tự → kết quả ≤ 38.000 ký tự và chứa đủ `[p1]` … `[p300]`. Có bookmark → bắt đầu bằng `Mục lục PDF:`. Sách 2 trang ngắn → giữ đủ 4 dòng mỗi trang.
- [ ] **Step 2:** FAIL.
- [ ] **Step 3:** Viết `pdfPages.ts` theo quy tắc trên.
- [ ] **Step 4:** PASS.
- [ ] **Step 5:** Commit: `Admin: clean PDF pages and build a book digest`.

### Task 3: Đọc PDF bằng pdf.js và gọi dàn ý

**Files:**
- Create: `admin/src/content/course/pdfImport/readPdf.ts`
- Modify: `package.json` (thêm `pdfjs-dist` vào `dependencies`), `admin/src/ai/aiApi.ts`, `admin/src/ai/aiApi.test.ts`

**Interfaces:**
- Consumes: `PdfBook`, `linesFromItems` (Task 2); `ImportOutline` (Task 1, import kiểu từ `supabase/functions/ai-fill/courseImport.ts` giống cách `aiApi.ts` đang import `request.ts`).
- Produces:
  ```ts
  // readPdf.ts
  export async function readPdf(file: File): Promise<PdfBook>
  // aiApi.ts
  export async function callCourseOutline(client: SupabaseClient, digest: string, pageCount: number): Promise<ImportOutline>
  ```
- `readPdf`:
  - Nạp pdf.js bằng `await import('pdfjs-dist')`. Worker là `pdfjs-dist/build/pdf.worker.min.mjs?url` (cũng import động), gán vào `GlobalWorkerOptions.workerSrc`.
  - Đọc `file.arrayBuffer()`. Với mỗi trang gọi `getTextContent()`, chuyển các mục thành `TextItem` (`x = transform[4]`, `y = transform[5]`), rồi dùng `linesFromItems`.
  - `title` và `author` lấy từ `getMetadata().info` (`Title`, `Author`; không có thì `''`).
  - Bookmark lấy từ `getOutline()`: chỉ cấp trên cùng, trang lấy bằng `getPageIndex(dest[0]) + 1`. Bookmark nào lỗi thì bỏ qua.
  - File không mở được thì ném `Error('unreadable_pdf')`.
  - `readPdf` không có test đơn vị: jsdom không chạy được worker pdf.js. Ghi `// shortcut: chưa có test tự động; kiểm bằng PDF mẫu ở Task 5, thêm test node khi đổi cách tách chữ` ở đầu file.
- `callCourseOutline`: gọi `client.functions.invoke('ai-fill', { body: { kind: 'course_outline', digest, pageCount } })`. Ánh xạ lỗi bằng `errorCode` sẵn có, ném `AiFillError`. Trả lời không có `outline.chapters` là mảng thì ném `AiFillError('provider_error')`.

- [ ] **Step 1: Test** (`aiApi.test.ts`, thêm vào): `callCourseOutline` gửi đúng body và trả `outline`. Server trả 429 `{error:'daily_limit'}` thì ném `AiFillError` mã `daily_limit`. Trả `{}` thì ném mã `provider_error`.
- [ ] **Step 2:** FAIL.
- [ ] **Step 3:** `npm install pdfjs-dist@^5`. Viết `readPdf.ts` và `callCourseOutline`.
- [ ] **Step 4:** `admin/src/ai` → PASS. `npm run build:admin` → build được, và `pdfjs` nằm ở một chunk riêng (xem danh sách file trong `dist-admin/assets`). `npm run build` (app người học) không có chunk nào chứa `pdfjs`.
- [ ] **Step 5:** Commit: `Admin: read PDFs with pdf.js and ask AI for a course outline`.

### Task 4: Hộp "Nhập từ PDF" và sửa dàn ý

**Files:**
- Create: `admin/src/content/course/pdfImport/outlineEdits.ts`, `admin/src/content/course/pdfImport/outlineEdits.test.ts`, `admin/src/content/course/pdfImport/PdfImportDialog.tsx`, `admin/src/content/course/pdfImport/PdfImportDialog.test.tsx`
- Modify: `admin/src/content/course/CourseEditorPage.tsx`, `admin/src/content/course/CourseEditorPage.test.tsx`, `admin/src/text.ts`

**Interfaces:**
- Consumes: `Dialog` (`admin/src/components/Dialog.tsx`); `readPdf`, `callCourseOutline` (Task 3); `cleanPages`, `textlessShare`, `buildDigest` (Task 2); `ImportOutline` (Task 1).
- Produces:
  ```ts
  // outlineEdits.ts
  export type DraftLesson = OutlineLesson & { key: string; selected: boolean }
  export type DraftChapter = { key: string; title: string; lessons: DraftLesson[] }
  export type DraftOutline = { chapters: DraftChapter[]; skipped: OutlineLesson[]; pageCount: number }
  export function toDraft(outline: ImportOutline, pageCount: number): DraftOutline   // mọi bài selected: true
  export function renameChapter(d: DraftOutline, chapterKey: string, title: string): DraftOutline
  export function renameLesson(d: DraftOutline, lessonKey: string, title: string): DraftOutline
  export function setRange(d: DraftOutline, lessonKey: string, from: number, to: number): DraftOutline  // kẹp vào 1…pageCount, from ≤ to
  export function toggleLesson(d: DraftOutline, lessonKey: string): DraftOutline
  export function removeLesson(d: DraftOutline, lessonKey: string): DraftOutline     // chương hết bài thì bỏ chương
  export function mergeWithPrevious(d: DraftOutline, lessonKey: string): DraftOutline // bài trước trong cùng chương: to = max(to), bỏ bài này; bài đầu chương thì không đổi
  export function addLesson(d: DraftOutline, chapterKey: string): DraftOutline       // bài mới ở cuối chương, tên trống, trang = trang cuối của bài trước +1 (tối đa pageCount)
  export function selectedLessons(d: DraftOutline): { chapter: DraftChapter; lesson: DraftLesson }[]
  // PdfImportDialog.tsx
  export function PdfImportDialog(props: { client: SupabaseClient; open: boolean; onClose: () => void; onBuild?: (book: PdfBook, outline: DraftOutline) => void }): JSX.Element
  ```
  `key` sinh bằng `newLessonId` (`src/features/content/course.ts`). `onBuild` để kế hoạch 2 gắn vào. Khi chưa có `onBuild`, hộp thoại không hiện nút "Dựng".
- Các bước của `PdfImportDialog` (state trong component; dàn ý chỉ ở bộ nhớ trang):
  1. **Chọn file.** `<input type="file" accept="application/pdf">` có nhãn `text.pdfImport.chooseFile = 'Chọn file PDF giáo trình'`.
  2. **Đang tách chữ.** `role="status"` với `text.pdfImport.reading = 'Đang đọc PDF…'`.
     - Đọc lỗi → `text.pdfImport.unreadable = 'Không mở được file PDF này.'`.
     - `textlessShare ≥ 0.9` → `text.pdfImport.noText = 'PDF này không có lớp chữ (có thể là bản scan).'`, dừng.
     - `≥ 0.2` → cảnh báo `text.pdfImport.someTextless = (n: number) => \`${n} trang không có chữ (có thể là trang ảnh). Các trang này sẽ bị bỏ qua.\``.
  3. **Đang đề xuất dàn ý.** Tự gọi `callCourseOutline(client, buildDigest(book, cleaned), pages.length)` ngay sau khi tách chữ xong. `role="status"`: `text.pdfImport.outlining = 'AI đang đề xuất dàn ý…'`.
     - Lỗi → câu tương ứng trong `text.ai.errors` (mã khác → `other`), kèm nút `text.pdfImport.retry = 'Thử lại'` (`secondary`). Thử lại chỉ gọi lại AI, không đọc lại PDF.
  4. **Dàn ý.** Tiêu đề hộp thoại: `text.pdfImport.title(fileName, pageCount) = \`Nhập từ PDF — ${fileName} (${pageCount} trang)\``. Trước khi có file thì dùng `text.pdfImport.titleEmpty = 'Nhập từ PDF'`.
     - Mỗi chương: ô tên (`aria-label` `text.pdfImport.chapterName(n)` = `Tên chương ${n}`).
     - Mỗi bài:
       - ô chọn (`aria-label` = tên bài, hoặc `Bài ${n}` nếu trống)
       - ô tên
       - hai ô số "Từ trang" / "Đến trang" (`aria-label` `Từ trang, ${tên}` / `Đến trang, ${tên}`)
       - nút "Gộp với bài trên" (`secondary`, không có ở bài đầu chương)
       - nút "Xoá" (`danger-quiet`)
     - Cuối mỗi chương: nút "+ Thêm bài" (`secondary`).
     - Mục `skipped`: danh sách chỉ đọc, tiêu đề `text.pdfImport.skipped = 'Bỏ qua (không phải bài học)'`, mỗi dòng `tên · trang a–b`.
     - Dòng tổng: `text.pdfImport.selectedCount(n) = \`Đã chọn ${n} bài\``.
     - Nút chính `text.pdfImport.build(n) = \`Dựng ${n} bài đã chọn\`` (`primary`, tắt khi n = 0) chỉ hiện khi có `onBuild`. "Đóng" là `secondary`.
  - Đóng hộp thoại khi đang tách chữ hoặc đang gọi AI: bỏ qua kết quả về sau (cờ huỷ trong effect), không gọi AI nữa.
- `CourseEditorPage`:
  - Thêm nút `text.pdfImport.open = 'Nhập từ PDF'` (`secondary`) vào `actions`, đứng trước "Lưu nháp". Nút chỉ hiện khi `row.status` là `draft` hoặc `changes_requested`.
  - Bấm nút thì mở `PdfImportDialog` (chưa truyền `onBuild`).

- [ ] **Step 1: Test** (`outlineEdits.test.ts`): `toDraft` chọn sẵn mọi bài; `setRange` kẹp `0..999` thành `1..pageCount` và đổi chỗ khi `from > to`; `mergeWithPrevious` nối trang và bỏ bài; bài đầu chương không đổi; `removeLesson` bài cuối cùng của chương thì bỏ chương; `addLesson` đặt trang ngay sau bài trước; `selectedLessons` bỏ bài không chọn và giữ đúng thứ tự.
- [ ] **Step 2: Test** (`PdfImportDialog.test.tsx`):
  - Mock `readPdf` (module `./readPdf.ts`) và `callCourseOutline`.
  - `'reads the file and shows the proposed outline'`: chọn file → thấy ô "Tên chương 1" có giá trị tên chương, ô bài có trang đúng, `Đã chọn 2 bài`, mục bỏ qua có `trang 5–17`. `callCourseOutline` được gọi một lần với `pageCount` đúng.
  - `'stops on a scanned PDF without calling AI'`: 10 trang, 9 trang rỗng → thấy `PDF này không có lớp chữ (có thể là bản scan).`, `callCourseOutline` không được gọi.
  - `'shows the daily-limit message and retries only the AI call'`: lần gọi đầu ném `AiFillError('daily_limit')` → thấy `Đã hết lượt AI hôm nay.`. Bấm "Thử lại" → `callCourseOutline` được gọi lần hai, `readPdf` vẫn chỉ một lần.
  - `'does not call AI after closing while reading'`: `readPdf` treo bằng một promise tự giải quyết sau. Đóng hộp thoại, giải quyết promise → `callCourseOutline` không được gọi.
  - `'edits the outline'`: bỏ chọn một bài → `Đã chọn 1 bài`. "Gộp với bài trên" → còn một bài, trang đến bằng trang cuối của bài đã gộp.
  - `'shows the build button only with onBuild'`: không có `onBuild` thì không có nút "Dựng…". Có `onBuild` thì `primaryButtons()` trong dialog chỉ là `Dựng 2 bài đã chọn`. Bấm nút → `onBuild` nhận book và dàn ý.
- [ ] **Step 3: Test** (`CourseEditorPage.test.tsx`, thêm vào): khoá `draft` có nút "Nhập từ PDF" (`data-variant="secondary"`), và `primaryButtons()` vẫn chỉ là "Gửi duyệt". Khoá `in_review` không có nút. Bấm nút → mở `dialog` tên "Nhập từ PDF".
- [ ] **Step 4:** Chạy ba file test → FAIL.
- [ ] **Step 5:** Viết `outlineEdits.ts`, `PdfImportDialog.tsx`, chữ trong `text.ts`, và gắn nút vào `CourseEditorPage`.
- [ ] **Step 6:** `admin/src/content/course` → PASS.
- [ ] **Step 7:** Commit: `Admin: import a PDF into an editable course outline`.

### Task 5: Kiểm tra toàn bộ và thử với PDF mẫu

**Files:** không có file mới, trừ khi phải sửa lỗi tìm thấy ở bước này.

- [ ] **Step 1:** Toàn bộ bộ test, `npx tsc -b`, `npm run lint`, `npm run build:admin`, `npm run build` → đạt.
- [ ] **Step 2:** Supabase local:
  - Chạy `npx supabase functions serve ai-fill`, với một nhà cung cấp AI thật đã cấu hình trên máy (khoá ở `supabase/functions/.env`, không commit).
  - Mở admin local, vào một khoá nháp, bấm "Nhập từ PDF", chọn PDF mẫu *Elementary Chinese I*.
  - Ghi vào báo cáo:
    - số trang
    - có cảnh báo trang không có chữ hay không
    - độ dài bản tóm tắt
    - dàn ý nhận được: số chương, số bài, phần bỏ qua có gồm phần nhập môn trang ~5–17 không
  - Chưa có nhà cung cấp AI thật thì ghi rõ là bỏ bước này. Không giả kết quả.
- [ ] **Step 3:** Sửa dàn ý trên trình duyệt (đổi tên, đổi trang, gộp, xoá, thêm bài) và kiểm tra Escape đóng hộp thoại.
- [ ] **Step 4:** Commit nếu có sửa: `Admin: PDF import fixes from the sample book`.

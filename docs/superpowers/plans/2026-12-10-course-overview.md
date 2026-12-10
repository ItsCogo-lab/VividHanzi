# Trang tổng quan khoá học — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Khi mở một khoá học, cột giữa hiện "Tổng quan khoá" với tình trạng của từng bài. Cột "Kiểm tra" gom lỗi theo bài và có danh sách cần xem (từ PDF) với ô "đã xem". Thanh đầu trang có thanh tiến độ và menu "⋯". Cây khoá học hiện mỗi bài trên một dòng, kèm chấm tình trạng.

**Architecture:** Có bốn phần:
- **`courseStatus.ts`:** hàm thuần tính tình trạng từng bài từ lỗi (`validateCourseLocated`) và các mục cần xem chưa đánh dấu.
- **Mục cần xem:** đọc từ hồ sơ nhập (`listRecords`) qua một hook. Ô "đã xem" được ghi lại vào chính hồ sơ đó.
- **Hai thành phần mới:** `CourseOverview` (cột giữa) và `CourseChecks` (cột phải).
- **Phần sửa:** `CourseEditorPage` và `CourseOutline` chỉ đổi cách hiển thị; logic lưu và kiểm tra giữ nguyên.

**Tech Stack:** React 19, TypeScript, Tailwind v4, Vitest + Testing Library.

**Spec:** `docs/superpowers/specs/2026-12-10-course-overview-design.md`. Mockup: https://claude.ai/artifact/NVym828PXs7YX887Uy88yc

## Global Constraints

- **Logic giữ nguyên:** không đổi cách lưu, gửi duyệt, xung đột, cách tính lỗi (`validateCourseLocated`), trình soạn bài, trình soạn chương, hay luồng nhập PDF.
- **Nút:** mỗi màn hình một nút chính ("Gửi duyệt"). "Nhập từ PDF" và "Lưu nháp" là `secondary`. Nút lọc là nút bật/tắt (`aria-pressed`). Chữ giao diện mới đặt trong `admin/src/text.ts`.
- **Màu tình trạng:** dùng token sẵn có trong `admin/src/admin.css`.
  - sẵn sàng = `status-published` / `-ink`
  - còn lỗi = `status-changes` / `-ink`
  - cần xem = `status-review` / `-ink`
- **Tình trạng một bài:**
  - `errors` > 0 → `'error'`
  - còn mục cần xem chưa đánh dấu → `'review'`
  - không có cả hai → `'ready'`
  - Một mục cần xem chỉ được tính khi `lessonId` của nó còn trong khoá.
- **"Đã xem":** lưu trong hồ sơ nhập (`localStorage`), không đưa vào dữ liệu khoá học. Hồ sơ cũ chưa có trường `seen` vẫn đọc được (coi như `[]`).
- **Không làm vỡ test cũ:** giữ các `aria-label`, tên nút, nhãn ô mà test hiện có dùng. Phải đổi thì sửa test cho khớp, và nêu lý do trong báo cáo.
- **Cổng test:** `npx vitest run --maxWorkers=2 --testTimeout=20000 <files>` từ thư mục gốc repo.

## Review Focus

- Khoá chưa có tên tiếng Việt → dải thông tin mở sẵn ở dạng ô sửa; điền xong và bấm "Xong" thì thu lại. Gõ dở mà chuyển sang bài khác rồi quay lại thì chữ còn nguyên, vì các ô vẫn được gắn trong cây, như cách làm hiện nay. Test ở Task 2.
- Bài bị xoá khỏi khoá → mục cần xem của bài đó không được tính và không hiện. Test ở Task 1.
- Đánh dấu "đã xem" mục cuối cùng của một bài không còn lỗi → bài đổi sang "Sẵn sàng" ngay trên tổng quan, trên cây và trên thanh tiến độ. Test ở Task 3.
- Bàn phím:
  - Tab vào được nút ↑ ↓ ✕ trên cây dù chúng đang ẩn mờ.
  - Menu "⋯" mở bằng Enter, đóng bằng Escape, và cũng đóng khi Tab ra ngoài.

  Test ở Task 4.
- Khoá có 0 chương → tổng quan hiện một dòng hướng dẫn (thêm chương, hoặc nhập từ PDF), không hiện ô số liệu rỗng. Test ở Task 2.

---

### Task 1: Tình trạng bài và mục cần xem

**Files:**
- Create: `admin/src/content/course/courseStatus.ts`, `admin/src/content/course/courseStatus.test.ts`, `admin/src/content/course/pdfImport/useImportReviews.ts`
- Modify: `admin/src/content/course/pdfImport/importRecord.ts`, `admin/src/content/course/pdfImport/importRecord.test.ts`

**Interfaces:**
- Produces:
  ```ts
  // importRecord.ts
  export type ImportRecord = { …hiện có…; seen: string[] }            // loadRecord: thiếu seen → []
  export function reviewKey(item: ReviewItem): string                  // `${lessonId}:${kind}:${detail}`
  // courseStatus.ts
  export type LessonState = 'error' | 'review' | 'ready'
  export type LessonStatus = { errors: number; reviews: ReviewItem[]; state: LessonState }
  export function lessonStatuses(course: CourseContent, issues: LocatedIssue[], reviews: ReviewItem[], seen: ReadonlySet<string>): Map<string, LessonStatus>
  export function courseSummary(statuses: Map<string, LessonStatus>): { lessons: number; ready: number; error: number; review: number; reviewItems: number }
  // useImportReviews.ts
  export function useImportReviews(contentId: string): { reviews: ReviewItem[]; seen: Set<string>; toggleSeen: (item: ReviewItem) => void; refresh: () => void }
  ```
  - `LocatedIssue` là kiểu phần tử của `validateCourseLocated` (`src/features/content/course.ts`); export nó nếu chưa có.
  - `useImportReviews` gom `review` và `seen` của mọi hồ sơ trong `listRecords(contentId)`.
  - `toggleSeen` ghi vào hồ sơ chứa mục đó bằng `saveRecord`, rồi cập nhật state.
  - `refresh` đọc lại từ `localStorage`. `CourseEditor` gọi nó sau mỗi lần `onLessonBuilt` lưu thành công.

- [ ] **Step 1: Test** (`courseStatus.test.ts`). Khoá có 3 bài:
  - Bài A có 2 lỗi và 1 mục cần xem → `error`, `errors: 2`.
  - Bài B có 2 mục cần xem, trong đó 1 đã xem → `review`, `reviews` dài 1.
  - Bài C không có gì → `ready`.
  - Một mục cần xem của bài không còn trong khoá → không có trong kết quả.
  - `courseSummary` → `{ lessons: 3, ready: 1, error: 1, review: 1, reviewItems: 2 }`.
  - Lỗi của chương hoặc của khoá (không có `lessonId`) không làm thay đổi tình trạng của bài nào.
- [ ] **Step 2: Test** (`importRecord.test.ts`, thêm vào): hồ sơ lưu theo kiểu cũ (không có `seen`) → `loadRecord` trả `seen: []`. `reviewKey` đúng định dạng.
- [ ] **Step 3:** FAIL.
- [ ] **Step 4:** Viết code.
- [ ] **Step 5:** `admin/src/content/course` → PASS; `npx tsc -b` sạch.
- [ ] **Step 6:** Commit: `Admin: lesson status from errors and unseen review items`.

### Task 2: `CourseOverview` ở cột giữa

**Files:**
- Create: `admin/src/content/course/CourseOverview.tsx`, `admin/src/content/course/CourseOverview.test.tsx`
- Modify: `admin/src/content/course/CourseEditorPage.tsx` (khối `selection.type === 'course'`), `admin/src/text.ts`

**Interfaces:**
- Consumes: `lessonStatuses`, `courseSummary`, `LessonStatus` (Task 1).
- Produces:
  ```ts
  export function CourseOverview(props: {
    course: CourseContent
    source: string
    statuses: Map<string, LessonStatus>
    infoForm: ReactNode            // các ô sửa thông tin khoá hiện có, do CourseEditor dựng như bây giờ
    onOpenLesson: (lessonId: string) => void
  }): JSX.Element
  ```
- Hành vi:
  - **Dải thông tin:**
    - Hiện: tên khoá (`title.vi` · `title.en` mờ nếu có), "Cấp" (`text.course.level(n)` hoặc `text.course.noLevel`), "Nguồn" (`source`, cắt "…").
    - Nút `text.course.overview.editInfo = 'Sửa thông tin'` (`secondary`) mở `infoForm` ngay tại chỗ. Khi đang mở, nút đổi thành `text.course.overview.doneInfo = 'Xong'`.
    - `title.vi` trống thì `infoForm` mở sẵn và không có nút "Xong".
    - `infoForm` luôn được gắn trong cây; chỉ ẩn bằng `hidden`, để chữ gõ dở không mất.
  - **4 ô số liệu** (`text.course.overview.stats`):
    - `${lessons} bài · ${chapters} chương`
    - `${ready} bài sẵn sàng`
    - `${error} bài còn lỗi`
    - `${reviewItems} mục cần xem`
  - **Nút lọc** trong `role="group"`, `aria-label={text.course.overview.filterLabel = 'Lọc bài'}`: `Tất cả n`, `Còn lỗi n`, `Cần xem n`, `Sẵn sàng n`. Chương không còn bài nào khớp bộ lọc thì ẩn.
  - **Mỗi chương:** một `section`, tiêu đề `h2` là tên chương, kèm nhãn "Chương n".
  - **Mỗi bài:** một `button` (bấm thì gọi `onOpenLesson`) gồm:
    - `Bài n · {tên}`
    - dòng phụ `n từ · n câu mẫu · hội thoại n lượt · n câu hỏi`, cộng chữ Hán của câu thoại đầu tiên nếu có
    - nhãn tình trạng: `Sẵn sàng` / `n lỗi` / `n cần xem`

    Tên đọc được của nút: `Mở bài n: {tên}, {nhãn tình trạng}`.
  - **0 chương:** không hiện ô số liệu và nút lọc, mà hiện `text.course.overview.empty = 'Khoá chưa có chương nào. Thêm chương ở cột bên trái, hoặc bấm "Nhập từ PDF".'`.
  - `text.course.courseInfo` đổi thành `'Tổng quan khoá'`. Sửa test cũ nếu test tìm theo chữ này.

- [ ] **Step 1: Test** (`CourseOverview.test.tsx`):
  - `'shows the compact info and opens the form'`: khoá có tên → không thấy ô "Tên khoá học (tiếng Việt)" (ẩn); bấm "Sửa thông tin" → thấy ô đó; bấm "Xong" → ẩn lại.
  - `'opens the form when the course has no Vietnamese title'`: tên trống → ô hiện sẵn, không có nút "Xong".
  - `'counts lessons and filters them'`: 3 bài (lỗi, cần xem, sẵn sàng) → thấy `3 bài · 2 chương`. Bấm `Còn lỗi 1` → chỉ còn nút của bài lỗi, và nút lọc có `aria-pressed="true"`.
  - `'opens a lesson'`: bấm nút `Mở bài 2: …` → `onOpenLesson` nhận đúng id.
  - `'explains an empty course'`: 0 chương → thấy câu `empty`.
- [ ] **Step 2: Test** (`CourseEditorPage.test.tsx`, thêm vào): mở khoá có tên → thấy `Tổng quan khoá` trên cây đang được chọn, và thấy các nút bài. Bấm một nút bài → trình soạn của bài đó hiện ra.
- [ ] **Step 3:** FAIL.
- [ ] **Step 4:** Viết `CourseOverview`. Trong `CourseEditor`: chuyển các ô sửa thông tin hiện có thành `infoForm`, tính `statuses` từ `issues`, `useImportReviews(row.id)` và `lessonStatuses`, rồi render `CourseOverview` khi `selection.type === 'course'`.
- [ ] **Step 5:** `admin/src/content/course` → PASS.
- [ ] **Step 6:** Commit: `Admin: course overview with lesson status and filters`.

### Task 3: Cột "Kiểm tra" gom theo bài, có mục cần xem

**Files:**
- Create: `admin/src/content/course/CourseChecks.tsx`, `admin/src/content/course/CourseChecks.test.tsx`
- Modify: `admin/src/content/course/CourseEditorPage.tsx` (khối `check`), `admin/src/text.ts`

**Interfaces:**
- Consumes: `LocatedIssue`, `ReviewItem`, `useImportReviews` (`toggleSeen`), `LessonStatus` (Task 1); `ValidationList` (đã gộp lỗi trùng).
- Produces:
  ```ts
  export function CourseChecks(props: {
    course: CourseContent
    issues: LocatedIssue[]
    warnings: string[]
    statuses: Map<string, LessonStatus>
    seen: ReadonlySet<string>
    onToggleSeen: (item: ReviewItem) => void
    currentLessonId?: string
    onPick: (selection: CourseSelection) => void
  }): JSX.Element
  ```
- Hành vi:
  - **Không còn lỗi:** hiện câu `valid` như hiện nay.
  - **Còn lỗi:** tiêu đề `text.course.checks.errorsTitle(n) = \`Lỗi chặn gửi duyệt · ${n} chỗ\``, rồi các nhóm theo thứ tự: lỗi của khoá; từng chương (`Chương n · tên`); từng bài (`Bài n · tên`).
    - Nhóm của `currentLessonId`, nếu có, đứng đầu.
    - Mỗi nhóm có tiêu đề `h4` và một `ValidationList` (`errors` của nhóm, `warnings` rỗng). Bấm lỗi thì gọi `onPick` tới nơi của lỗi đó.
  - **Cảnh báo:** một `ValidationList` riêng ở cuối, chỉ có `warnings`.
  - **"Cần xem (từ PDF)":** tiêu đề `text.course.checks.reviewTitle(n) = \`Cần xem (từ PDF) · ${n}\``.
    - Mục chưa đánh dấu xếp theo bài (bài đang mở đứng đầu). Mỗi mục là `<label>` gồm `<input type="checkbox">` và chữ `Bài n · {detail theo loại}`. Chữ theo loại đặt trong `text.course.checks.reviewKind`:
      - `missing_word`: `Từ "{x}" không có trong từ điển`
      - `unmatched_grammar`: `Ngữ pháp "{x}" chưa có ghi chú`
      - `uncertain_pinyin`: `Cần kiểm tra pinyin: {x}`
      - `ai_problem`: `{x}`
      - `truncated`: `Bài "{x}" dài, AI chỉ đọc phần đầu`
    - Mặc định hiện 5 mục; nút `text.course.checks.showAll(n) = \`Xem cả ${n} mục\`` (`secondary`) mở hết.
    - Đánh dấu một ô thì gọi `onToggleSeen`; mục đó biến khỏi danh sách.
    - Không còn mục nào thì không hiện phần này.

- [ ] **Step 1: Test** (`CourseChecks.test.tsx`):
  - `'groups errors by where they are, the open lesson first'`: lỗi của khoá, 1 lỗi chương, lỗi của 2 bài; `currentLessonId` = bài 2 → nhóm "Bài 2 · …" đứng trước nhóm của khoá. Bấm lỗi của bài 1 → `onPick({type:'lesson', id})`.
  - `'lists review items, five at first, and marks them seen'`: 7 mục → 5 ô chọn và nút `Xem cả 7 mục`. Bấm nút → 7 ô. Đánh dấu một ô → `onToggleSeen` nhận đúng mục.
  - `'shows the valid line when nothing is left'`.
- [ ] **Step 2: Test** (`CourseEditorPage.test.tsx`, thêm vào): có sẵn một hồ sơ nhập trong `localStorage` với 1 mục cần xem cho bài duy nhất, và bài không có lỗi.
  - Ban đầu, tổng quan hiện `1 cần xem`.
  - Đánh dấu ô của mục đó → tổng quan hiện `Sẵn sàng`.
  - `localStorage` có `seen` chứa khoá của mục đó.
- [ ] **Step 3:** FAIL.
- [ ] **Step 4:** Viết `CourseChecks`, rồi thay khối `ValidationList` trong `check` của `CourseEditor` bằng nó. Giữ thông báo từ điển lỗi, `AiFillButton` và `SourceFields` ngay sau nó.
- [ ] **Step 5:** `admin/src/content` → PASS.
- [ ] **Step 6:** Commit: `Admin: checks grouped by lesson, with the PDF review list`.

### Task 4: Thanh đầu trang và cây khoá học

**Files:**
- Modify: `admin/src/content/course/CourseEditorPage.tsx` (`actions`), `admin/src/content/course/CourseOutline.tsx`, `admin/src/content/course/CourseEditorPage.test.tsx`, `admin/src/text.ts`
- Create: `admin/src/components/MoreMenu.tsx`, `admin/src/components/MoreMenu.test.tsx` (theo cách làm của `admin/src/content/CreateMenu.tsx`)

**Interfaces:**
- Consumes: `courseSummary`, `LessonStatus` (Task 1).
- Produces:
  ```ts
  export function MoreMenu(props: { label: string; children: ReactNode }): JSX.Element
  ```
  - Nút `aria-label={label}`, `aria-haspopup="menu"`, `aria-expanded`. Nội dung là `role="menu"`, các mục là `role="menuitem"` (link hoặc nút).
  - Escape đóng menu và trả tiêu điểm về nút. Bấm ra ngoài hoặc Tab ra ngoài cũng đóng (dùng `focusout` + `relatedTarget`).
- **Thanh đầu trang:**
  - Thanh tiến độ: `<progress value={ready} max={lessons}>` có nhãn `text.course.progress(ready, lessons) = \`${ready}/${lessons} bài sẵn sàng\``, hiện bên cạnh dưới dạng chữ. Ẩn khi khoá chưa có bài.
  - "Duyệt" (khi `canReview`) và "Về danh sách nội dung" chuyển vào `MoreMenu`, `label = text.course.more = 'Thêm thao tác'`.
  - "Nhập từ PDF", "Lưu nháp" và "Gửi duyệt" giữ chỗ cũ.
- **Cây khoá học:**
  - Mục đầu: `text.course.courseInfo` (đã đổi ở Task 2), bỏ ký tự ⚙.
  - Mỗi bài một dòng: chữ của nút là `text.course.lessonItem(n, tên)`, với `truncate` và `title` là tên đầy đủ.
  - `ErrorDot` được thay bằng chấm tình trạng `StatusDot({ state })`: màu theo Global Constraints, kèm `<span class="sr-only">` đọc là `Còn lỗi`, `Cần xem` hoặc `Sẵn sàng`.
  - Chấm của chương giữ quy tắc hiện tại: đỏ khi chương có lỗi riêng.
  - Nút ↑ ↓ ✕: `opacity-0 group-hover:opacity-100 group-focus-within:opacity-100`. Nút vẫn trong DOM và vẫn Tab tới được.

- [ ] **Step 1: Test** (`MoreMenu.test.tsx`): mở bằng Enter thì thấy `menu`; Escape thì đóng và tiêu điểm về nút; Tab ra ngoài thì đóng.
- [ ] **Step 2: Test** (`CourseEditorPage.test.tsx`, thêm vào):
  - Có `progress` với giá trị đúng, và chữ `1/2 bài sẵn sàng`.
  - "Duyệt" chỉ có trong menu "Thêm thao tác".
  - `primaryButtons()` vẫn chỉ là "Gửi duyệt".
  - Dòng bài trên cây có `title` đầy đủ và chữ ẩn `Còn lỗi` hoặc `Sẵn sàng` đúng tình trạng.
  - Nút "Lên …" của bài vẫn Tab tới được.
- [ ] **Step 3:** FAIL.
- [ ] **Step 4:** Viết code.
- [ ] **Step 5:** `admin/src/content`, `admin/src/components` → PASS.
- [ ] **Step 6:** Commit: `Admin: course header with progress and a more menu; one-line outline with status`.

### Task 5: Tài liệu và kiểm tra toàn bộ

**Files:**
- Modify: `docs/ADMIN.md`

- [ ] **Step 1:** Thêm vào `docs/ADMIN.md` mục `## Import a PDF textbook`, viết bằng tiếng Anh như phần còn lại của file:
  - Các bước: Nhập từ PDF → dàn ý → chọn bài → Dựng.
  - Chỉ nhận PDF có lớp chữ; file không rời khỏi trình duyệt.
  - Số lượt AI: 1 lượt cho dàn ý + 1 lượt cho mỗi bài. Ví dụ: giáo trình mẫu 146 trang, 14 bài, tốn 15 lượt; giới hạn mặc định 50 lượt mỗi ngày (`AI_DAILY_LIMIT`).
  - Hai bài lỗi liên tiếp thì dừng.
  - Dừng giữa chừng thì mở lại cùng file để dựng tiếp.
  - Danh sách cần xem và ô "đã xem" chỉ lưu trong trình duyệt.
  - Với `api.deepseek.com`, app tắt chế độ suy luận; dàn ý và dựng bài dùng tối đa 8000 token.
  - Lưu ý giấy phép: chỉ nhập giáo trình mình có quyền dùng, và ghi nguồn.
- [ ] **Step 2:** Toàn bộ bộ test, `npx tsc -b`, `npm run lint` (không có cảnh báo mới), `npm run build:admin`, `npm run build` → đạt.
- [ ] **Step 3:** Commit: `Docs: importing a PDF textbook`.

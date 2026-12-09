# Admin UI 2: khung trình soạn và trình soạn khoá học — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Trình soạn khoá học theo bố cục A ba cột (cây bài · soạn · kiểm tra/xem trước) dựng trên một khung trình soạn dùng chung, để soạn một bài không phải cuộn tìm bài hay tìm lỗi.

**Architecture:** Lỗi khoá học được tính một lần kèm vị trí (`validateCourseLocated`), chuỗi lỗi cũ suy ra từ đó nên trang Duyệt và app học không đổi. Hai thành phần admin mới: `Tabs` (tab chuẩn bàn phím, panel ẩn vẫn gắn để giữ chữ đang gõ) và `EditorShell` (thanh trên cố định + cột trái tuỳ chọn + vùng soạn + cột phải hai tab "Kiểm tra" / "Xem trước"). `CourseEditor` chuyển sang `EditorShell` với cây mới `CourseOutline` và lựa chọn `{ course | chapter | lesson }`; `LessonEditor` chia tab. Ba trình soạn còn lại dùng `EditorShell` ở kế hoạch 3.

**Tech Stack:** React 19, TypeScript, Tailwind v4, react-router, Vitest + Testing Library.

**Spec:** `docs/superpowers/specs/2026-12-09-admin-ui-design.md` (mục 4, 5, 6; quyết định ở mục 8).

## Global Constraints

- Không đổi luật kiểm tra, chuỗi lỗi, logic lưu/gửi duyệt/AI hoàn thiện. `validateCourse(content)` trả đúng mảng chuỗi như trước (test cũ trong `course.test.ts` giữ nguyên và phải đạt).
- Không đổi `src/components/ui` (kế hoạch 1 đã thêm đủ). Thành phần mới nằm trong `admin/src/`.
- Mỗi vùng một nút chính: trên thanh trên chỉ "Gửi duyệt" là `primary`; "Lưu nháp" `secondary`; xoá chương/bài `danger-quiet`; "AI hoàn thiện nội dung" giữ kiểu hiện có nhưng không được là `primary` (đổi sang `secondary` nếu đang là chính). Kiểm bằng `primaryButtons()` (`admin/src/test/primaryButtons.ts`).
- Giữ mọi `aria-label` và nhãn ô hiện có (`text.course.*`, `text.course.lesson.*`) để người dùng trình đọc màn hình và test tìm được.
- Chuyển chương/bài/tab không mất thay đổi chưa lưu, kể cả chữ dán dở trong ô câu mẫu, ô nhập hội thoại và ô slug ngữ pháp: panel tab ẩn bằng thuộc tính `hidden`, không gỡ khỏi cây React; `LessonEditor` vẫn `key={lesson.id}` như hiện nay (đổi bài thì làm mới như hiện nay).
- Không giao diện điện thoại, không chế độ tối. Cửa sổ hẹp hơn 1200px: cột phải xuống dưới vùng soạn.
- Cổng test mỗi task: `npx vitest run --maxWorkers=2 --testTimeout=20000 <files>` (máy hay bận; lệnh này là quyết định đã ghi ở kế hoạch 1). Task cuối: toàn bộ bộ test, `npx tsc -b`, `npm run lint`, `npm run build:admin`.

## Review Focus

- Đang gõ dở ở ô "Câu mẫu (mỗi câu một dòng)" hoặc ô dán hội thoại, bấm sang tab khác rồi quay lại: chữ còn nguyên — test ở Task 5.
- Xoá bài đang được chọn, hoặc xoá chương chứa bài đang chọn: vùng soạn chuyển về "Thông tin khoá", không lỗi, không hiện bài đã xoá — test ở Task 4.
- Hai bài trùng tên hoặc chưa có tên: chấm đỏ và "bấm lỗi → chọn bài" vẫn đúng bài (dựa vào id, không vào tên) — test ở Task 1 và Task 4.
- Bài đã xuất bản: nút xoá bài vẫn bị khoá như hiện nay (`publishedIds`) — test ở Task 4.
- Từ điển chưa tải xong hoặc tải lỗi: không có chấm đỏ "không có trong từ điển" giả; thông báo `text.topicSet.entriesUnavailable` hiện trong tab "Kiểm tra" — test ở Task 4.

---

### Task 1: Lỗi khoá học kèm vị trí

**Files:**
- Modify: `src/features/content/course.ts`
- Modify: `admin/src/content/kinds.tsx`
- Test: `src/features/content/course.test.ts`, `admin/src/content/kinds.test.ts` (tạo nếu chưa có)

**Interfaces:**
- Produces:
  - `export interface CourseIssue { message: string; chapterId?: string; lessonId?: string }`
  - `export function validateCourseLocated(content: CourseContent): { errors: CourseIssue[]; warnings: string[] }` — cùng luật, cùng thứ tự, cùng chuỗi `message` như `validateCourse` hiện nay; lỗi của chương mang `chapterId`; lỗi của bài mang cả `chapterId` và `lessonId`; lỗi cấp khoá không có id.
  - `validateCourse(content)` = `validateCourseLocated` rồi lấy `message` (giữ chữ ký cũ).
  - `courseKind.locate(content, hasItem): CourseIssue[]` trong `kinds.tsx` — lỗi của `validateCourseLocated` cộng lỗi "không có trong từ điển" (chuỗi như hiện nay) mang `lessonId`/`chapterId` của bài chứa từ. `courseKind.validate` giữ nguyên chữ ký và trả `locate(...).map(i => i.message)`.

- [ ] **Step 1: Test** `course.test.ts`:
  - `'locates each error on its chapter and lesson'`: khoá 2 chương; chương 2 bài 1 thiếu tên → có issue `{ message: 'Chương 2 bài 1 thiếu tên tiếng Việt', chapterId: 'c2', lessonId: <id bài> }`; "Thiếu tên khoá học tiếng Việt" không có id; "Chương 1 chưa có bài nào" có `chapterId: 'c1'` và không có `lessonId`.
  - `'two lessons with the same title keep their own ids'`: hai bài cùng tên đều thiếu từ mới → hai issue với hai `lessonId` khác nhau.
  - `'validateCourse returns the same messages'`: với một khoá có nhiều lỗi, `validateCourse(x).errors` bằng `validateCourseLocated(x).errors.map(e => e.message)`.
  - `kinds.test.ts` `'locates a missing dictionary word on its lesson'`: `courseKind.locate(content, () => false)` có issue chứa `không có trong từ điển` với đúng `lessonId`.
- [ ] **Step 2:** Chạy — FAIL (hàm chưa có).
- [ ] **Step 3:** Viết `validateCourseLocated` bằng cách đổi thân `validateCourse` hiện có thành phiên bản ghi `{ message, chapterId, lessonId }`; `validateCourse` gọi nó. Thêm `locate` vào `courseKind` (không thêm vào interface chung `ContentKindAdapter`; đây là hàm riêng của `courseKind`).
- [ ] **Step 4:** Chạy `course.test.ts`, `kinds.test.ts` và `admin/src/content/ReviewPage.test.tsx` — PASS (test cũ không sửa).
- [ ] **Step 5:** Commit: `Courses: locate validation errors on their chapter and lesson`.

### Task 2: Thành phần `Tabs`

**Files:**
- Create: `admin/src/components/Tabs.tsx`
- Test: `admin/src/components/Tabs.test.tsx`

**Interfaces:**
- Produces: `Tabs({ label, tabs, selected, onSelect }: { label: string; tabs: { id: string; label: ReactNode; panel: ReactNode }[]; selected: string; onSelect: (id: string) => void })`. Render `role="tablist"` có `aria-label={label}`; mỗi tab là `<button role="tab" aria-selected aria-controls id>`; mọi panel đều render (`role="tabpanel" aria-labelledby`), panel không chọn có thuộc tính `hidden`. Phím ←/→ chuyển tab và tiêu điểm (vòng quanh), Home/End về đầu/cuối; chỉ tab đang chọn có `tabIndex=0`.

- [ ] **Step 1: Test** `Tabs.test.tsx` (dùng một wrapper giữ `selected` bằng `useState`):
  - `'shows the selected panel and hides the others'`: tab "B" chọn → panel B hiện, panel A `toBeInTheDocument()` nhưng không hiện (`not.toBeVisible()`).
  - `'keeps typed text in a hidden panel'`: panel A chứa `<input aria-label="ô">`; gõ "abc", bấm tab B, bấm tab A → ô vẫn "abc".
  - `'moves with arrow keys, Home and End'`: tiêu điểm ở tab A, `{ArrowRight}` → tab B được chọn và có tiêu điểm; `{End}` → tab cuối; `{ArrowRight}` ở tab cuối → tab đầu.
- [ ] **Step 2:** Chạy — FAIL.
- [ ] **Step 3:** Viết `Tabs`. Kiểu: hàng tab có đường kẻ dưới; tab chọn `text-accent-strong border-b-2 border-accent font-semibold`, tab khác `text-ink-muted`.
- [ ] **Step 4:** PASS.
- [ ] **Step 5:** Commit: `Admin: accessible tabs that keep hidden panels mounted`.

### Task 3: Khung trình soạn `EditorShell`

**Files:**
- Create: `admin/src/content/EditorShell.tsx`
- Modify: `admin/src/text.ts` (thêm `editor: { check: 'Kiểm tra', preview: 'Xem trước', sideTabs: 'Kiểm tra và xem trước' }`)
- Test: `admin/src/content/EditorShell.test.tsx`

**Interfaces:**
- Consumes: `Tabs` (Task 2), `StatusBadge`.
- Produces: `EditorShell(props: { title: string; status: ContentStatus; slug: string; actions: ReactNode; messages?: ReactNode; outline?: ReactNode; outlineLabel?: string; check: ReactNode; preview: ReactNode; children: ReactNode })`.
  - Thanh trên: `<header>` có `h1` = `title`, `StatusBadge`, slug (mono, `text-ink-muted`), rồi `actions` căn phải; lớp `sticky top-0 z-10 bg-paper border-b border-line`. `messages` (thông báo lưu, xung đột, lỗi, ghi chú yêu cầu sửa) ngay dưới thanh.
  - Thân: lưới `xl:grid-cols-[16rem_minmax(0,1fr)_22rem]` khi có `outline`, `xl:grid-cols-[minmax(0,1fr)_22rem]` khi không; dưới `xl` các cột xếp chồng (outline, soạn, cột phải).
  - `outline` trong `<nav aria-label={outlineLabel}>`; `children` trong `<section aria-label={title}>`; cột phải là `<aside>` chứa `Tabs` label `text.editor.sideTabs`, hai tab `check` / `preview`, mặc định "Kiểm tra".

- [ ] **Step 1: Test** `EditorShell.test.tsx`:
  - `'shows the title, status and actions in the header'`: `heading level 1` = title; thấy chữ trạng thái; nút trong `actions` nằm trong `banner` (header).
  - `'opens on the check tab and switches to preview'`: `role tab` "Kiểm tra" `aria-selected=true`; nội dung `check` hiện; bấm "Xem trước" → nội dung `preview` hiện, `check` ẩn.
  - `'puts the outline in a navigation landmark only when given'`: có `outline` → `navigation` với tên `outlineLabel`; không có → không có `navigation` trong khung (dùng `within(container)`).
- [ ] **Step 2:** FAIL.
- [ ] **Step 3:** Viết `EditorShell` (trạng thái tab phải giữ trong `EditorShell` bằng `useState('check')`).
- [ ] **Step 4:** PASS.
- [ ] **Step 5:** Commit: `Admin: shared editor shell with check and preview tabs`.

### Task 4: Trình soạn khoá học trên `EditorShell`, cây `CourseOutline`

**Files:**
- Create: `admin/src/content/course/CourseOutline.tsx` (thay `CourseTree.tsx`; xoá `CourseTree.tsx` và `CoursePreview.tsx` khi không còn ai dùng — `courseKind.Preview` vẫn cần `CoursePreview` cho trang Duyệt: **giữ** `CoursePreview.tsx`)
- Modify: `admin/src/content/course/CourseEditorPage.tsx`, `admin/src/content/ValidationList.tsx`, `admin/src/text.ts`
- Test: `admin/src/content/course/CourseEditorPage.test.tsx`

**Interfaces:**
- Consumes: `validateCourseLocated`/`courseKind.locate` + `CourseIssue` (Task 1), `EditorShell` (Task 3).
- Produces:
  - `type CourseSelection = { type: 'course' } | { type: 'chapter'; id: string } | { type: 'lesson'; id: string }`.
  - `CourseOutline({ course, selection, publishedIds, issues, onChange, onSelect }: { course: CourseContent; selection: CourseSelection; publishedIds: ReadonlySet<string>; issues: CourseIssue[]; onChange: (c: CourseContent) => void; onSelect: (s: CourseSelection) => void })`.
  - `ValidationList` thêm prop tuỳ chọn `onPick?: (index: number) => void`: có thì mỗi lỗi là `<button>` (kiểu liên kết) gọi `onPick(i)`; không có thì như cũ (trang Duyệt không đổi).
- Cây (`CourseOutline`), từ trên xuống: mục "⚙ Thông tin khoá" (`text.course.courseInfo = 'Thông tin khoá'`); mỗi chương là một mục chọn được hiện tên tiếng Việt hoặc `text.course.untitled`; dưới đó các bài "Bài n · tên". Mục đang chọn `aria-current="true"` và nền `bg-accent-soft`. Bài có lỗi (issue có `lessonId` của bài) có chấm đỏ kèm chữ ẩn `text.course.hasErrors = 'có lỗi'`; chương có lỗi riêng (issue có `chapterId`, không `lessonId`) cũng vậy. Nút nhỏ (kiểu `secondary` cỡ nhỏ, giữ `aria-label` cũ: `text.course.moveUp/moveDown …`, `text.course.deleteLesson(name)`, `text.course.deleteChapter(name)`) hiện trên mục đang chọn; xoá là `danger-quiet`; quy tắc khoá nút giữ như `CourseTree` (chương còn bài không xoá được; bài đã xuất bản không xoá được, `title` = `text.course.lessonPublished`). Cuối cây: "Thêm bài" (trong chương đang chọn hoặc chương chứa bài đang chọn; ẩn khi chọn "Thông tin khoá" và chưa có chương) và "Thêm chương", kiểu `secondary`. Thêm bài/chương thì chọn luôn mục mới.
- Vùng soạn theo lựa chọn: "Thông tin khoá" = các ô tên/mô tả (vi/en) và cấp HSK như hiện nay; chương = hai ô `text.course.chapterTitleVi(n)` / `chapterTitleEn(n)` (nhãn hiện); bài = `LessonEditor` (Task 5 chia tab).
- Thanh trên (`actions`): `AiFillButton` (đặt trong tab "Kiểm tra", không ở thanh trên), "Lưu nháp" (`secondary`), "Gửi duyệt" (`primary`), link "Duyệt" khi `canReview`, link `text.topicSet.back` tới `LIST_PATHS.course`. `messages`: ghi chú yêu cầu sửa, xung đột + "Tải lại" (`secondary`), lỗi, thông báo đã lưu/đã gửi (`role="status"`).
- Tab "Kiểm tra": `ValidationList` với lỗi từ `courseKind.locate` (`onPick` chọn bài/chương của lỗi, lỗi cấp khoá chọn "Thông tin khoá"), cảnh báo, `text.topicSet.entriesUnavailable` khi từ điển lỗi, `AiFillButton`, `SourceFields`. Tab "Xem trước": `LessonPreview` của bài đang chọn; không chọn bài thì `text.course.previewPickLesson = 'Chọn một bài để xem trước.'`.
- Lựa chọn ban đầu: `{ type: 'course' }`. Mục đang chọn bị xoá (hoặc chương chứa nó bị xoá) → về `{ type: 'course' }`.

- [ ] **Step 1: Sửa và thêm test** `CourseEditorPage.test.tsx`:
  - Sửa các test cũ cho bố cục mới: sau "Thêm chương" thì chương mới đã được chọn nên ô `Tên chương 1 (tiếng Việt)` có trong vùng soạn; sau "Thêm bài" thì bài mới được chọn và ô `Tên bài (tiếng Việt)` hiện. Test đọc `Tên khoá học (tiếng Việt)` chạy khi đang chọn "Thông tin khoá" (mặc định).
  - `'marks a lesson with errors and jumps to it from the check list'`: khoá có bài "Bài hai" thiếu từ mới → mục bài đó trong `navigation` chứa chữ `có lỗi`; bấm lỗi `Chương 1 bài 2 chưa có từ mới nào` trong tab "Kiểm tra" → mục "Bài hai" `aria-current="true"` và ô `Tên bài (tiếng Việt)` có giá trị "Bài hai".
  - `'jumps to the right lesson when two lessons share a title'`: hai bài cùng tên "Trùng", bài thứ hai lỗi → bấm lỗi chọn đúng bài thứ hai (kiểm qua `aria-current` của mục thứ hai).
  - `'falls back to the course info when the selected lesson is deleted'`: chọn một bài chưa xuất bản, bấm xoá → ô `Tên khoá học (tiếng Việt)` hiện, không còn ô `Tên bài (tiếng Việt)`.
  - `'keeps the delete button of a published lesson disabled'` (giữ/chuyển test cũ tương ứng).
  - `'shows no missing-word dot while the dictionary is loading'`: giữ từ điển đang tải (dùng cách giả lập sẵn có trong file hoặc `fetchFn` treo) → không có chữ `có lỗi` vì từ điển; khi tải lỗi → `entriesUnavailable` trong tab "Kiểm tra".
  - `'has one primary button: Gửi duyệt'`: `primaryButtons()` dài 1 và là "Gửi duyệt".
- [ ] **Step 2:** Chạy file — FAIL.
- [ ] **Step 3:** Viết `CourseOutline`, chuyển `CourseEditor` sang `EditorShell` theo mục Interfaces; thêm `onPick` vào `ValidationList`; xoá `CourseTree.tsx` (cập nhật import).
- [ ] **Step 4:** Chạy `admin/src/content` — PASS (kể cả `ReviewPage.test.tsx`, `LessonPreview.test.tsx`).
- [ ] **Step 5:** Commit: `Admin: course editor in three columns with an outline`.

### Task 5: Bài học chia tab

**Files:**
- Modify: `admin/src/content/course/LessonEditor.tsx`, `admin/src/text.ts`
- Test: `admin/src/content/course/LessonEditor.test.tsx`

**Interfaces:**
- Consumes: `Tabs` (Task 2).
- Produces: `LessonEditor` (chữ ký không đổi) render tên bài (vi/en) phía trên, rồi `Tabs` label `text.course.lessonEditor` với năm tab theo thứ tự: `Từ mới (n)` (n = số từ), `Câu mẫu (n)` (n = số câu), `Hội thoại` (thêm ` ✓` khi có hội thoại), `Câu hỏi (n)`, `Ngữ pháp (n)` (n = số slug). Tên tab dùng `text.course.lesson.words/sentences/dialogue/questions/grammar`. Mặc định tab "Từ mới". Nội dung mỗi tab là phần tương ứng hiện có (giữ `section aria-label`, nhãn ô, nút).

- [ ] **Step 1: Sửa và thêm test** `LessonEditor.test.tsx`:
  - Sửa các test cũ: trước khi thao tác phần nào thì bấm tab của phần đó (`getByRole('tab', { name: /^Câu mẫu/ })`…).
  - `'shows counts on the tabs'`: bài 2 từ, 1 câu, 0 câu hỏi → tab tên `Từ mới (2)`, `Câu mẫu (1)`, `Câu hỏi (0)`.
  - `'keeps pasted sentence text when switching tabs'`: tab "Câu mẫu", gõ vào ô `text.course.lesson.sentenceLines` "我是学生。" (chưa bấm "Thêm câu"), bấm tab "Từ mới", quay lại "Câu mẫu" → ô còn nguyên chữ.
  - `'keeps a half-typed grammar slug when switching tabs'`: tương tự với ô `text.course.lesson.grammarSlugs`.
- [ ] **Step 2:** FAIL.
- [ ] **Step 3:** Chia `LessonEditor` thành năm panel đưa vào `Tabs` (trạng thái tab giữ trong `LessonEditor`).
- [ ] **Step 4:** PASS.
- [ ] **Step 5: Kiểm tra toàn bộ:** `npx vitest run --maxWorkers=2 --testTimeout=20000` đạt; `npx tsc -b` sạch; `npm run lint` không lỗi; `npm run build:admin` thành công. Mở `npm run dev:admin`, mở khoá `hsk1-thu`: cây bên trái, chọn bài, các tab, tab "Kiểm tra" có lỗi bấm được, tab "Xem trước" chạy bài.
- [ ] **Step 6:** Commit: `Admin: lesson editor in tabs`.

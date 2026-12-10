# Admin UI 3: ba trình soạn còn lại, Người dùng, AI — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Đưa trình soạn bộ chủ đề, ngữ pháp và bài đọc vào `EditorShell` (kế hoạch 2), làm lại trang Người dùng (bảng gọn, lọc theo vai trò) và trang AI (thẻ nhà cung cấp, hộp thoại thêm/sửa).

**Architecture:** Mỗi trình soạn giữ logic tải/lưu/gửi/AI như hiện có; chỉ đổi phần render sang `EditorShell` (không `outline`): lỗi + AI hoàn thiện + nguồn vào tab "Kiểm tra", bản xem trước vào tab "Xem trước". Ba thành phần xem trước được thêm prop `showChecks` để trình soạn tắt danh sách lỗi bên trong chúng (trang Duyệt vẫn bật như cũ). Trình soạn bài đọc chia tab bằng `Tabs`. Trang AI dùng một thành phần `Dialog` mới tự viết (role="dialog", aria-modal, Escape, giữ tiêu điểm).

**Tech Stack:** React 19, TypeScript, Tailwind v4, react-router, Vitest + Testing Library.

**Spec:** `docs/superpowers/specs/2026-12-09-admin-ui-design.md` (mục 4, 5, 7, 7c, 8). Dùng lại: `EditorShell` (`admin/src/content/EditorShell.tsx`), `Tabs` (`admin/src/components/Tabs.tsx`), `ValidationList`, `primaryButtons()` (`admin/src/test/primaryButtons.ts`), biến thể nút `danger-quiet`.

## Global Constraints

- Không đổi logic tải, lưu, gửi duyệt, xung đột, AI hoàn thiện, kiểm tra nội dung, đổi vai trò, khoá/mở khoá, thêm/sửa/xoá/kích hoạt nhà cung cấp AI. Không đổi các rpc/bảng được gọi.
- Trang Duyệt (`ReviewPage`) hiển thị như cũ: các `Preview` mặc định vẫn hiện danh sách lỗi (`showChecks` mặc định `true`).
- Mỗi màn hình một nút chính (`primary`): trình soạn = "Gửi duyệt"; AI = "+ Thêm nhà cung cấp" (khi hộp thoại mở, nút chính của hộp thoại là "Lưu"); Người dùng = không có. Thêm = `secondary`; xoá/bỏ/khoá = `danger-quiet`; xác nhận hành động phá huỷ ở bước hai = `danger`. Kiểm bằng `primaryButtons()` — hộp thoại và trang phía sau được tính riêng (dùng `within(dialog)` khi hộp thoại mở).
- Giữ các `aria-label`, nhãn ô và chữ đang có trong `admin/src/text.ts` để người dùng trình đọc màn hình và các test hiện có tìm được; chữ mới thêm vào `text.ts`.
- Panel tab ẩn bằng `hidden`, không gỡ khỏi cây (chữ đang dán dở trong "Văn bản tiếng Trung" của bài đọc phải còn khi đổi tab).
- Cổng test mỗi task: `npx vitest run --maxWorkers=2 --testTimeout=20000 <files>`. Task cuối: toàn bộ bộ test, `npx tsc -b`, `npm run lint`, `npm run build:admin`, và xem trên trình duyệt.

## Review Focus

- Bài đọc: đang gõ dở ở ô "Văn bản tiếng Trung" (chưa bấm tạo nháp), chuyển sang tab "Câu hỏi" rồi quay lại → chữ còn nguyên — test ở Task 3.
- Hộp thoại AI: Escape đóng hộp thoại và trả tiêu điểm về nút đã mở nó; Tab không thoát ra trang phía sau; đóng khi đang sửa thì không lưu gì — test ở Task 5.
- Người dùng: lọc "Bị khoá" chỉ còn người đang bị khoá; tìm kiếm và bộ lọc kết hợp được; tài khoản của chính mình không có nút khoá và không đổi được vai trò — test ở Task 4.
- Trang Duyệt của cả ba loại vẫn hiện lỗi trong bản xem trước sau khi thêm `showChecks` — test ở Task 1 (chạy `ReviewPage.test.tsx`).
- Trình soạn tải lỗi từ điển (`entriesUnavailable`) ở bộ chủ đề: thông báo vẫn hiện, giờ trong tab "Kiểm tra" — test ở Task 1.

---

### Task 1: Trình soạn bộ chủ đề trên `EditorShell`

**Files:**
- Modify: `admin/src/content/topicSet/TopicSetEditorPage.tsx`, `admin/src/content/topicSet/TopicSetPreview.tsx`
- Test: `admin/src/content/topicSet/TopicSetEditorPage.test.tsx`, `admin/src/content/ReviewPage.test.tsx` (chỉ chạy)

**Interfaces:**
- Produces: `TopicSetPreview({ slug, content, showChecks = true })` — `showChecks` false thì không render `ValidationList` bên trong. (Task 2, 3 làm tương tự cho `GrammarPreview`, `ReadingPreview`.)
- `TopicSetEditor` render `EditorShell` với: `title = contentTitle(row.kind, draft)`, `actions` = "Lưu nháp" (`secondary`), "Gửi duyệt" (`primary`), link "Duyệt" khi `canReview`, link `text.topicSet.back` → `LIST_PATHS.topic_set`; `messages` = thông báo đã lưu/đã gửi (`role="status"`), ghi chú yêu cầu sửa, xung đột + "Tải lại" (`secondary`), lỗi; `check` = `ValidationList` (lỗi/cảnh báo của `validateTopicSet`, như `TopicSetPreview` đang tính), thông báo từ điển lỗi nếu có, `AiFillButton`, `SourceFields`; `preview` = `TopicSetPreview showChecks={false}`; `children` = khung các ô tên/mô tả/biểu tượng + `TopicSetItems`.

- [ ] **Step 1: Test** (`TopicSetEditorPage.test.tsx`):
  - Sửa test cũ cần thiết khi chữ lỗi chuyển sang tab "Kiểm tra" (mặc định đang mở nên phần lớn không đổi).
  - `'puts the editor in the shared shell'`: `banner` có `heading level 1` tên bộ và nút "Gửi duyệt"; có `tab` "Kiểm tra" (đang chọn) và "Xem trước"; `document.title` = `${tên} · VividHanzi`.
  - `'shows errors only in the check tab'`: bộ thiếu tên tiếng Việt → lỗi tương ứng xuất hiện đúng một lần trong trang (không lặp trong bản xem trước).
  - `'has one primary button'`: `primaryButtons()` chỉ là "Gửi duyệt".
- [ ] **Step 2:** FAIL.
- [ ] **Step 3:** Thêm `showChecks` vào `TopicSetPreview`; chuyển render của `TopicSetEditor` sang `EditorShell` (bỏ `PageHeader`, khối nút ở cuối form, `aside`).
- [ ] **Step 4:** Chạy `TopicSetEditorPage.test.tsx`, `ReviewPage.test.tsx` — PASS.
- [ ] **Step 5:** Commit: `Admin: topic set editor in the shared shell`.

### Task 2: Trình soạn ngữ pháp trên `EditorShell`

**Files:**
- Modify: `admin/src/content/grammar/GrammarEditorPage.tsx`, `admin/src/content/grammar/GrammarPreview.tsx`, `admin/src/content/grammar/GrammarExamples.tsx` (cấp nút)
- Test: `admin/src/content/grammar/GrammarEditorPage.test.tsx`

**Interfaces:**
- Consumes: mẫu của Task 1.
- Produces: `GrammarPreview({ slug, content, showChecks = true })`. `GrammarEditor` như Task 1: `check` = lỗi/cảnh báo `validateGrammar`, `AiFillButton`, `SourceFields`; `preview` = `GrammarPreview showChecks={false}`; `children` = các ô hiện có + `GrammarExamples`. Trong `GrammarExamples`: thêm = `secondary`, xoá = `danger-quiet`.

- [ ] **Step 1: Test**: `'puts the editor in the shared shell'`, `'shows errors only in the check tab'`, `'has one primary button'` như Task 1 (với một ghi chú có ít nhất một ví dụ để các nút ví dụ được render).
- [ ] **Step 2:** FAIL.
- [ ] **Step 3:** Làm như Task 1.
- [ ] **Step 4:** `GrammarEditorPage.test.tsx`, `ReviewPage.test.tsx` — PASS.
- [ ] **Step 5:** Commit: `Admin: grammar editor in the shared shell`.

### Task 3: Trình soạn bài đọc trên `EditorShell`, chia tab

**Files:**
- Modify: `admin/src/content/reading/ReadingEditorPage.tsx`, `admin/src/content/reading/ReadingPreview.tsx`, `admin/src/content/reading/ReadingQuestions.tsx`, `admin/src/content/reading/ReadingVocabulary.tsx`, `admin/src/content/reading/ReadingImport.tsx` (cấp nút), `admin/src/text.ts`
- Test: `admin/src/content/reading/ReadingEditorPage.test.tsx`

**Interfaces:**
- Consumes: `Tabs`; mẫu của Task 1.
- Produces: `ReadingPreview({ content, showChecks = true, … })`. Vùng soạn là `Tabs` label `text.reading.editorTabs = 'Phần của bài đọc'`, năm tab theo thứ tự: `text.reading.tabs.general = 'Thông tin chung'` (`ReadingGeneralFields`), `text.reading.tabs.paragraphs = 'Đoạn văn (n)'` (n = số đoạn; `ReadingTextInput` + `ReadingParagraphs`), `text.reading.tabs.vocabulary = 'Từ vựng (n)'` (`ReadingVocabulary`), `text.reading.tabs.questions = 'Câu hỏi (n)'` (`ReadingQuestions`), `text.reading.tabs.import = 'Nhập JSON'` (`ReadingImport`). Mặc định "Thông tin chung"; bài đọc mới chưa có đoạn nào thì mặc định "Đoạn văn". Nút trong các phần này: thêm = `secondary`, xoá = `danger-quiet`.

- [ ] **Step 1: Test** (`ReadingEditorPage.test.tsx`):
  - Sửa test cũ: bấm tab tương ứng trước khi thao tác.
  - `'keeps half-typed Chinese text when switching tabs'`: tab "Đoạn văn", gõ vào "Văn bản tiếng Trung", sang tab "Câu hỏi", quay lại → ô còn nguyên.
  - `'shows counts on the tabs'`: bài 2 đoạn, 1 từ vựng, 0 câu hỏi → `Đoạn văn (2)`, `Từ vựng (1)`, `Câu hỏi (0)`.
  - `'puts the editor in the shared shell'`, `'has one primary button'` như Task 1.
- [ ] **Step 2:** FAIL.
- [ ] **Step 3:** Làm như Task 1, cộng chia tab.
- [ ] **Step 4:** `ReadingEditorPage.test.tsx`, `ReviewPage.test.tsx`, `admin/src/content/course` — PASS (các thành phần bài đọc dùng chung với bài học).
- [ ] **Step 5:** Commit: `Admin: reading editor in the shared shell, in tabs`.

### Task 4: Trang Người dùng

**Files:**
- Modify: `admin/src/users/UsersPage.tsx`, `admin/src/users/UserDetailPage.tsx`, `admin/src/text.ts`, `admin/src/admin.css`
- Test: `admin/src/users/UsersPage.test.tsx`

**Interfaces:**
- Produces (spec 7c):
  - Đầu trang: tiêu đề `text.navUsers`, cạnh đó số tài khoản đang hiện `text.users.count(n) = \`${n} tài khoản\``.
  - Hàng lọc (nhóm nút bật/tắt, `role="group"` `aria-label={text.users.filterLabel = 'Lọc người dùng'}`, mỗi nút `aria-pressed`): `Tất cả` / `Quản trị` / `Giáo viên` / `Học viên` / `Bị khoá` (`text.users.filters`); lọc trên danh sách đã tải (tìm kiếm vẫn gọi server như hiện nay), kết hợp với ô tìm.
  - Bảng: cột 1 tên (đậm; "—" nếu trống; tài khoản của mình thêm `text.users.you = '(bạn)'`) và dưới đó link email tới `/users/:id` (giữ tên link là email) · `tạo {ngày}`; cột vai trò: ô chọn hiện có (giữ `aria-label` `text.users.roleOf(email)`) tô màu theo vai trò (token mới trong `admin.css`: `--color-role-admin: #f6e4df` / chữ `#8f3222`, `--color-role-teacher: #e3ecfb` / `#2f4f8f`, `--color-role-user: #efe7db` / `#5f5a52`); cột đồng bộ cuối; cột trạng thái dùng nhãn màu (hoạt động: màu `published`, bị khoá: màu `changes` của huy hiệu trạng thái); cột thao tác: `ButtonLink` "Xem" (`secondary`, `aria-label` `text.users.view(email) = \`Xem ${email}\``) và "Khoá" (`danger-quiet`) / "Mở khoá" (`secondary`), không có ở dòng của mình.
  - `UserDetailPage`: khối nội dung trong thẻ, nút theo cấp (đã làm ở kế hoạch 1), không đổi bố cục.

- [ ] **Step 1: Test** (`UsersPage.test.tsx`):
  - `'filters by role and by banned'`: danh sách có admin (mình), một giáo viên, một học viên bị khoá → bấm "Giáo viên" chỉ còn giáo viên, nút có `aria-pressed="true"`; "Bị khoá" chỉ còn học viên bị khoá; "Tất cả" đủ 3.
  - `'shows the count, the name and "(bạn)" on the own row'`: thấy `3 tài khoản`; dòng của mình có `(bạn)`, không có nút khoá, ô vai trò bị khoá.
  - `'opens the detail page from "Xem"'`: link `Xem other@example.com` → `/users/other`.
  - `'bans with a quiet red button and unbans with a secondary one'`: `data-variant` tương ứng.
  - Giữ các test cũ (đổi vai trò, lỗi, tìm kiếm, khoá/mở khoá) — sửa chỗ tìm nút khoá nếu tên đổi (tên nút giữ `text.users.ban`/`unban`).
- [ ] **Step 2:** FAIL.
- [ ] **Step 3:** Viết lại phần render của `UsersPage` theo Interfaces; thêm token màu vai trò.
- [ ] **Step 4:** `admin/src/users` — PASS.
- [ ] **Step 5:** Commit: `Admin: users page with role filters and coloured roles`.

### Task 5: `Dialog` và trang AI dạng thẻ

**Files:**
- Create: `admin/src/components/Dialog.tsx`, `admin/src/components/Dialog.test.tsx`
- Modify: `admin/src/ai/AiProvidersPage.tsx`, `admin/src/text.ts`
- Test: `admin/src/ai/AiProvidersPage.test.tsx`

**Interfaces:**
- Produces: `Dialog({ title, open, onClose, children }: { title: string; open: boolean; onClose: () => void; children: ReactNode })` — khi `open`: lớp phủ `bg-backdrop` + khung `role="dialog"` `aria-modal="true"` `aria-labelledby` tiêu đề (`h2`); mở thì tiêu điểm vào phần tử nhập/nút đầu tiên trong khung; Tab/Shift+Tab quay vòng trong khung; Escape hoặc bấm lớp phủ gọi `onClose`; đóng thì trả tiêu điểm về phần tử đang có tiêu điểm lúc mở.
- Trang AI (spec 7c): tiêu đề `text.ai.title = 'Nhà cung cấp AI'`; nút chính "+ Thêm nhà cung cấp" (`text.ai.add`) mở `Dialog` tiêu đề `text.ai.addTitle = 'Thêm nhà cung cấp'` chứa form 4 ô hiện có (giữ nhãn và kiểm tra), "Lưu" (`primary`) và "Huỷ" (`secondary`); "Sửa" trên thẻ mở cùng hộp thoại tiêu đề `text.ai.editTitle(name) = \`Sửa ${name}\`` với dữ liệu thẻ. Lưu thành công thì đóng hộp thoại. Mỗi nhà cung cấp một thẻ (`role="listitem"` trong `role="list"` `aria-label={text.ai.title}`): tên (đậm), nhãn "Đang dùng" (`text.ai.inUse`, màu `published`) trên thẻ đang dùng và viền `border-accent`; dòng phụ `model · base_url · key_secret`; nút "Dùng nhà cung cấp này" (giữ `aria-label` hiện có `${text.ai.activateShort} ${name}`, `secondary`, không có trên thẻ đang dùng), "Sửa" (`secondary`, `aria-label` hiện có), "Xoá" (`danger-quiet`, `aria-label` hiện có). Chưa có nhà cung cấp: `text.ai.empty = 'Chưa có nhà cung cấp AI nào. Thêm một nhà cung cấp để dùng "AI hoàn thiện nội dung" trong các trình soạn.'`. Ô ghi chú dưới danh sách gom hướng dẫn đặt khoá, địa chỉ mẫu và giới hạn lượt gọi (chữ hiện có).

- [ ] **Step 1: Test**:
  - `Dialog.test.tsx`: `'moves focus in, traps Tab, and returns focus on Escape'` (nút mở → mở hộp thoại → tiêu điểm ở ô đầu; Tab từ phần tử cuối quay về đầu; Escape → `onClose` được gọi, tiêu điểm về nút mở); `'closes on a backdrop click only'` (bấm trong khung không gọi `onClose`, bấm lớp phủ có gọi).
  - `AiProvidersPage.test.tsx`: sửa các test cũ để mở hộp thoại trước khi điền form ("+ Thêm nhà cung cấp" hoặc "Sửa OpenAI"); `'marks the provider in use'` (thẻ đang dùng có "Đang dùng", không có nút "Dùng nhà cung cấp này"); `'closes the dialog after saving and on Escape without saving'` (Escape khi đang sửa → không có lệnh update nào); `'shows a short explanation when there is no provider'`; `'has one primary button behind the dialog'` (đóng: chỉ "+ Thêm nhà cung cấp"; mở: trong `dialog` chỉ "Lưu").
- [ ] **Step 2:** FAIL.
- [ ] **Step 3:** Viết `Dialog`; viết lại render của `AiProvidersPage`.
- [ ] **Step 4:** `admin/src/components`, `admin/src/ai` — PASS.
- [ ] **Step 5: Kiểm tra toàn bộ:** toàn bộ bộ test, `npx tsc -b`, `npm run lint`, `npm run build:admin` đạt; mở admin local xem trình soạn bộ chủ đề, ngữ pháp, bài đọc (tab), Người dùng (lọc), AI (thẻ, hộp thoại, Escape).
- [ ] **Step 6:** Commit: `Admin: AI providers as cards with an add/edit dialog`.

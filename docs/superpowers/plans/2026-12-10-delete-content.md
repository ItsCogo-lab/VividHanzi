# Xoá nội dung chưa từng xuất bản — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Người tạo nội dung, hoặc admin, xoá được một nội dung chưa từng xuất bản (khoá học, bộ chủ đề, ngữ pháp, bài đọc). Nút xoá nằm trong menu "⋯" của trình soạn và phải xác nhận bằng cách gõ lại slug.

**Architecture:**
- Hàm SQL mới `delete_content` (`security definer`, cùng kiểu với các hàm nội dung khác) trong một migration mới, có test pgTAP.
- Client: `deleteContent` trong `contentApi.ts`, và một hộp thoại xác nhận `DeleteContentDialog` dùng `Dialog` sẵn có.
- Menu "⋯" (`MoreMenu`) có mục "Xoá bản nháp" ở cả bốn trình soạn.
- Xoá xong thì về trang danh sách của loại nội dung đó, và xoá hồ sơ nhập PDF của nội dung trong `localStorage`.

**Tech Stack:** Postgres (Supabase), pgTAP, React 19, TypeScript, Vitest + Testing Library.

**Thiết kế đã được chủ dự án duyệt (trong hội thoại 2026-12-10):**
- Chỉ xoá được nội dung **chưa từng xuất bản**: không có dòng nào trong `content_published` và trong `content_revisions`. Nội dung đã xuất bản thì vẫn dùng "Gỡ xuất bản".
- Ai được xoá: người tạo (`author_id`) hoặc admin.
- Xác nhận bằng cách gõ lại slug.
- Áp dụng cho cả bốn loại nội dung.

## Global Constraints

- **Mã lỗi** theo khuôn của các hàm nội dung sẵn có:
  - `forbidden` (42501): không phải người tạo hay admin, hoặc không phải giáo viên/admin
  - `invalid_status` (PT422): không tìm thấy, hoặc đã từng xuất bản
  - `conflict` (PT409): `updated_at` không khớp
- **Không đổi** quyền hay hành vi của các hàm SQL khác. Không cấp quyền `delete` trực tiếp trên bảng; bảng vẫn chỉ được xoá qua hàm.
- **Nút:** "Xoá bản nháp" trong menu dùng chữ đỏ. Trong hộp thoại, nút xác nhận là `danger`, bị khoá cho tới khi slug gõ vào khớp; "Huỷ" là `secondary`. Mục xoá chỉ hiện khi xoá được: nội dung chưa từng xuất bản, và người dùng là người tạo hoặc admin.
- **Chữ giao diện** đặt trong `admin/src/text.ts`.
- **Không chạy** `npx supabase db push`. Chủ dự án quyết định khi nào đưa migration lên production.
- **Cổng test:** `npx vitest run --maxWorkers=2 --testTimeout=20000 <files>` từ thư mục gốc repo. Test SQL chạy bằng `npm run db:test` (Supabase trên máy đang chạy).

## Review Focus

- Giáo viên B xoá nội dung của giáo viên A → `forbidden`, nội dung vẫn còn. Test ở Task 1.
- Nội dung đã xuất bản rồi gỡ xuất bản (`archived`, không còn trong `content_published` nhưng vẫn có `content_revisions`) → không xoá được. Test ở Task 1.
- Gõ slug sai, hoặc chỉ khác chữ hoa/thường → nút xác nhận vẫn khoá. Test ở Task 2.
- Xoá thất bại vì xung đột (có người vừa lưu) → hộp thoại hiện lỗi, nội dung không mất, không chuyển trang. Test ở Task 2.
- Hồ sơ nhập PDF của khoá bị xoá thì cũng mất khỏi `localStorage`; hồ sơ của khoá khác vẫn còn. Test ở Task 2.

---

### Task 1: Hàm SQL `delete_content`

**Files:**
- Create: `supabase/migrations/20261212000001_delete_content.sql`, `supabase/tests/delete_content.test.sql`

**Interfaces:**
- Produces: `public.delete_content(p_id uuid, p_expected_updated_at timestamptz) returns void`, `security definer`, `set search_path = ''`, `grant execute … to authenticated`. Thứ tự kiểm tra:
  1. `is_teacher_or_admin()`, không đạt thì `forbidden`
  2. `select … for update`, không tìm thấy thì `invalid_status`
  3. không phải admin và `author_id` khác `auth.uid()` thì `forbidden`
  4. `updated_at` khác `p_expected_updated_at` thì `conflict`
  5. có dòng trong `content_published` hoặc `content_revisions` thì `invalid_status`
  6. `delete from public.content where id = p_id`

- [ ] **Step 1: Test** (`delete_content.test.sql`, theo kiểu `content_workflow.test.sql`):
  - Giáo viên A tạo nội dung; giáo viên B xoá → `forbidden`, nội dung vẫn còn.
  - A xoá với `updated_at` cũ → `conflict`.
  - A xoá đúng → nội dung không còn.
  - Admin xoá được bản nháp của A.
  - Nội dung đã xuất bản → `invalid_status`. Sau khi gỡ xuất bản (`archived`) → vẫn `invalid_status`.
  - Người học (`user`) gọi → `forbidden`.
  - id không tồn tại → `invalid_status`.
- [ ] **Step 2:** `npm run db:test` → FAIL (chưa có hàm).
- [ ] **Step 3:** Viết migration. Áp lên DB trên máy bằng `npx supabase migration up`; nếu lệnh đó không dùng được thì `npm run db:reset` (chỉ DB local).
- [ ] **Step 4:** `npm run db:test` → toàn bộ PASS.
- [ ] **Step 5:** Commit: `DB: delete content that was never published`.

### Task 2: `deleteContent` và hộp thoại xác nhận, ở trình soạn khoá học

**Files:**
- Create: `admin/src/content/DeleteContentDialog.tsx`, `admin/src/content/DeleteContentDialog.test.tsx`
- Modify: `admin/src/content/contentApi.ts`, `admin/src/content/course/pdfImport/importRecord.ts` (+ test), `admin/src/content/course/CourseEditorPage.tsx` (+ test), `admin/src/text.ts`

**Interfaces:**
- Produces:
  ```ts
  // contentApi.ts
  export async function deleteContent(client: SupabaseClient, row: Pick<ContentRow, 'id' | 'updatedAt'>): Promise<void>  // rpc 'delete_content'; lỗi → toAdminApiError như rpcRow
  // importRecord.ts
  export function removeRecords(contentId: string): void   // xoá mọi khoá `vividhanzi-admin:pdf-import:${contentId}:…`
  // DeleteContentDialog.tsx
  export function DeleteContentDialog(props: { client: SupabaseClient; row: ContentRow; open: boolean; onClose: () => void; onDeleted: () => void }): JSX.Element
  ```
- **Hộp thoại:**
  - Tiêu đề `text.deleteContent.title = 'Xoá bản nháp'`.
  - Lời cảnh báo `text.deleteContent.warning(slug) = \`Xoá hẳn "${slug}" và mọi bản nháp của nó. Không hoàn tác được.\``.
  - Ô nhập có nhãn `text.deleteContent.typeSlug(slug) = \`Gõ ${slug} để xác nhận\``.
  - Nút `text.deleteContent.confirm = 'Xoá'` (`danger`, khoá khi chữ gõ vào khác slug; so khớp đúng từng ký tự) và nút "Huỷ" (`secondary`).
  - Đang xoá: nút bị khoá.
  - Lỗi: `role="alert"` với `text.deleteContent.failed = 'Không xoá được.'`; riêng `conflict` thì dùng `text.deleteContent.conflict = 'Có người vừa sửa nội dung này. Tải lại trang rồi thử lại.'`.
  - Thành công: gọi `removeRecords(row.id)`, rồi `onDeleted()`.
- **Điều kiện hiện mục xoá:**
  - Nội dung chưa từng xuất bản: `CourseEditorPage` đã tải `published`. Thêm điều kiện chưa từng có phiên bản nào: nếu `getContent` chưa cho biết, đọc thêm `content_revisions` (người dùng `teacher_or_admin` đã có quyền đọc theo RLS), ví dụ `hasRevisions(client, id): Promise<boolean>` trong `contentApi.ts`.
  - Người dùng là người tạo hoặc admin: `row.authorId` (thêm vào `ContentRow` nếu chưa có) so với id người dùng hiện tại trong `useAdminAuth`.
  - Đặt mục `text.deleteContent.menuItem = 'Xoá bản nháp'` cuối menu "⋯", chữ đỏ.
- **Xoá xong:** `navigate(LIST_PATHS.course)`.

- [ ] **Step 1: Test** (`DeleteContentDialog.test.tsx`):
  - Nút "Xoá" bị khoá khi ô trống, khi gõ `KHOA-THU`, và khi gõ `khoa-thu ` (thừa dấu cách); gõ đúng `khoa-thu` thì mở.
  - Bấm "Xoá" → rpc `delete_content` nhận `{ p_id, p_expected_updated_at }`. `removeRecords` xoá hồ sơ của nội dung này, còn hồ sơ của nội dung khác vẫn còn. `onDeleted` được gọi.
  - rpc trả lỗi `PT409` → thấy câu `conflict`, `onDeleted` không được gọi.
- [ ] **Step 2: Test** (`CourseEditorPage.test.tsx`, thêm vào):
  - Bản nháp chưa từng xuất bản, người dùng là người tạo → menu "Thêm thao tác" có "Xoá bản nháp". Xác nhận xong thì về danh sách khoá học.
  - Khoá đã có bản xuất bản → không có mục này.
  - Giáo viên khác, không phải người tạo → không có mục này.
- [ ] **Step 3:** FAIL.
- [ ] **Step 4:** Viết code.
- [ ] **Step 5:** `admin/src/content` → PASS; `npx tsc -b` sạch.
- [ ] **Step 6:** Commit: `Admin: delete a never-published course from its editor`.

### Task 3: Mục xoá ở ba trình soạn còn lại; kiểm tra toàn bộ

**Files:**
- Modify: `admin/src/content/topicSet/TopicSetEditorPage.tsx`, `admin/src/content/grammar/GrammarEditorPage.tsx`, `admin/src/content/reading/ReadingEditorPage.tsx` (+ test của từng file), `docs/ADMIN.md`

**Interfaces:**
- Consumes: `MoreMenu`, `DeleteContentDialog`, `deleteContent`, `hasRevisions` (Task 2).
- Mỗi trình soạn thêm `MoreMenu` (`label = text.course.more`) vào cuối `actions`, chỉ chứa mục "Xoá bản nháp" với cùng điều kiện như Task 2. Các nút và link đang có giữ nguyên chỗ. Xoá xong thì về `LIST_PATHS` của loại đó.
- `docs/ADMIN.md`: thêm một đoạn ngắn tiếng Anh: chỉ xoá được nội dung chưa từng xuất bản; người tạo hoặc admin; phải gõ lại slug; nội dung đã xuất bản thì dùng "Gỡ xuất bản".

- [ ] **Step 1: Test** (trong test của mỗi trình soạn): bản nháp của mình → có mục "Xoá bản nháp" trong menu "Thêm thao tác"; nội dung đã xuất bản → không có. `primaryButtons()` không đổi.
- [ ] **Step 2:** FAIL.
- [ ] **Step 3:** Viết code.
- [ ] **Step 4:** Toàn bộ bộ test, `npx tsc -b`, `npm run lint`, `npm run build:admin`, `npm run db:test` → đạt.
- [ ] **Step 5:** Commit: `Admin: delete never-published topic sets, grammar notes and readings`.

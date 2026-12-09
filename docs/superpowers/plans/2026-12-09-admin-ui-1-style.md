# Admin UI 1: phong cách chung và các trang không phải trình soạn — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Áp phong cách 1 ("giữ màu VividHanzi, tiết chế lại") cho admin: cấp độ nút rõ ràng, huy hiệu trạng thái có màu, nút "+ Tạo mới" có menu, và đổi các trang không phải trình soạn theo phong cách đó.

**Architecture:** Bổ sung (không sửa) kiểu nút trong `src/components/ui` dùng chung với app học: thêm biến thể `danger-quiet` và thuộc tính `data-variant` để test đếm được nút chính. Huy hiệu trạng thái dùng token màu mới chỉ khai báo trong `admin/src/admin.css`. Menu "Tạo mới" là một thành phần admin tự viết theo mẫu disclosure (nút + danh sách link). Các trình soạn (khoá học, bài đọc, bộ chủ đề, ngữ pháp) để cho kế hoạch 2 và 3.

**Tech Stack:** React 19, TypeScript, Tailwind v4 (`@theme` tokens), react-router, Vitest + Testing Library.

**Spec:** `docs/superpowers/specs/2026-12-09-admin-ui-design.md` (mục 4 và 7). Kế hoạch 2: khung trình soạn + trình soạn khoá học (mục 5, 6). Kế hoạch 3: ba trình soạn còn lại.

## Global Constraints

- Giao diện app người học không đổi: trong `src/components/ui` chỉ **thêm**; `primary`, `secondary`, `danger` giữ nguyên lớp CSS.
- Màu: dùng bảng màu có sẵn trong `src/index.css`; màu trạng thái mới chỉ khai báo trong `admin/src/admin.css`.
- Mỗi vùng chỉ có **một nút chính** (`primary`, nền đỏ). Nút phụ: `secondary`. Xoá/gỡ/huỷ ở bước đầu: `danger-quiet` (chữ đỏ, không tô nền). Nút xác nhận một hành động phá huỷ (bước thứ hai) giữ `danger`.
- Không đổi logic tải, lưu, duyệt, xuất bản; không đổi chữ hiện có trong `admin/src/text.ts` trừ khi task ghi rõ.
- Không có giao diện điện thoại và chế độ tối cho admin.
- Tab, menu và nút mới dùng được bằng bàn phím; giữ các `aria-label` hiện có.
- Mỗi task kết thúc với `npx tsc -b` sạch, `npm run lint` không lỗi, và các test liên quan đạt; task cuối chạy toàn bộ `npx vitest run --maxWorkers=4`, `npm run build`, `npm run build:admin`.

## Review Focus

- Menu "+ Tạo mới" mở bằng bàn phím (Enter/Space), đóng bằng Escape và trả tiêu điểm về nút; bấm ra ngoài thì đóng — test trong Task 3.
- Menu đang mở khi người dùng bấm một link trong đó: điều hướng xong, menu không còn mở trên trang mới — test trong Task 3.
- App người học không đổi: nút `primary/secondary/danger` vẫn ra đúng lớp như trước, chỉ thêm `data-variant` — test trong Task 1.
- Trạng thái lạ hoặc mới thêm sau này không làm vỡ huy hiệu: `StatusBadge` nhận đủ 5 trạng thái của `ContentStatus` (TypeScript buộc đủ khoá) — kiểm bằng `tsc` trong Task 2.
- Trang có thông báo lỗi tải ("Thử lại") vẫn chỉ có một nút chính — test trong Task 4 (trang Tổng quan khi tải lỗi).

---

### Task 1: Biến thể nút `danger-quiet` và `data-variant`

**Files:**
- Modify: `src/components/ui/buttonStyles.ts`
- Modify: `src/components/ui/Button.tsx`
- Modify: `src/components/ui/ButtonLink.tsx`
- Create: `src/components/ui/Button.test.tsx`
- Create: `admin/src/test/primaryButtons.ts`

**Interfaces:**
- Produces: `ButtonVariant = 'primary' | 'secondary' | 'danger' | 'danger-quiet'`; `<Button>` và `<ButtonLink>` render thuộc tính `data-variant` bằng biến thể đang dùng (mặc định `'primary'`); `primaryButtons(root?: ParentNode): Element[]` trong `admin/src/test/primaryButtons.ts` trả các phần tử `[data-variant="primary"]` trong `root` (mặc định `document.body`).

- [ ] **Step 1: Viết test** `src/components/ui/Button.test.tsx`:
  - `'keeps the classes of the existing variants'`: `buttonClasses('primary')` chứa `bg-accent`; `buttonClasses('secondary')` chứa `border-line`; `buttonClasses('danger')` chứa `bg-danger`.
  - `'danger-quiet is red text without a fill'`: `buttonClasses('danger-quiet')` chứa `text-danger` và không chứa `bg-danger`.
  - `'marks the variant on the element'`: render `<Button>A</Button>` → `data-variant="primary"`; `<Button variant="danger-quiet">B</Button>` → `data-variant="danger-quiet"`.
- [ ] **Step 2:** `npx vitest run src/components/ui/Button.test.tsx` — FAIL (biến thể chưa có).
- [ ] **Step 3:** Thêm `'danger-quiet': 'bg-transparent text-danger hover:bg-danger/10'` vào `variantClasses`; `Button` và `ButtonLink` thêm `data-variant={variant ?? 'primary'}` (đặt trước `{...props}`). Viết `primaryButtons` (một dòng `querySelectorAll`).
- [ ] **Step 4:** Chạy lại test — PASS; `npx tsc -b` sạch.
- [ ] **Step 5:** Commit: `UI: danger-quiet button variant and data-variant`.

### Task 2: Huy hiệu trạng thái có màu

**Files:**
- Modify: `admin/src/admin.css`
- Modify: `admin/src/content/StatusBadge.tsx`
- Create: `admin/src/content/StatusBadge.test.tsx`

**Interfaces:**
- Produces: `StatusBadge({ status })` render `<span data-status={status}>` với chữ `text.statusNames[status]` như hiện nay.

Màu (spec mục 4, từ bản phác đã chọn), khai báo trong `@theme` của `admin/src/admin.css`:

| Trạng thái | nền | chữ |
|---|---|---|
| `draft` (Nháp) | `--color-status-draft: #efe7db` | `--color-status-draft-ink: #5f5a52` |
| `in_review` (Chờ duyệt) | `--color-status-review: #fdf0d5` | `--color-status-review-ink: #8a5a00` |
| `changes_requested` (Cần sửa) | `--color-status-changes: #f6e4df` | `--color-status-changes-ink: #8f3222` |
| `published` (Đã xuất bản) | `--color-status-published: #dff1e3` | `--color-status-published-ink: #276b3a` |
| `archived` (Đã gỡ) | `--color-status-archived: #e7e1d7` | `--color-status-archived-ink: #5f5a52`, thêm `line-through` |

- [ ] **Step 1: Viết test** `StatusBadge.test.tsx`:
  - `'shows the Vietnamese status name'`: render mỗi trạng thái, thấy `text.statusNames[status]`.
  - `'gives every status its own colour'`: render 5 huy hiệu, tập `className` có kích thước 5, và `className` của `published` chứa `bg-status-published`.
- [ ] **Step 2:** Chạy test — FAIL.
- [ ] **Step 3:** Thêm token vào `admin.css` (khối `@theme` sau `@import`); `TONES` dùng `bg-status-*` / `text-status-*-ink`, bỏ `border border-line`.
- [ ] **Step 4:** Test PASS; `npx vitest run admin/src` đạt (các test tìm huy hiệu theo chữ vẫn chạy).
- [ ] **Step 5:** Commit: `Admin: coloured status badges`.

### Task 3: Nút "+ Tạo mới" có menu, và trang "Nội dung"

**Files:**
- Create: `admin/src/content/CreateMenu.tsx`
- Modify: `admin/src/content/ContentListPage.tsx`
- Modify: `admin/src/text.ts` (thêm `createNew: 'Tạo mới'`, `openContent: (title: string) => \`Mở ${title}\``)
- Test: `admin/src/content/ContentListPage.test.tsx`

**Interfaces:**
- Produces: `CreateMenu()` — nút chính có tên truy cập `text.createNew`, chữ hiện "+ Tạo mới", `aria-expanded`, `aria-controls`; khi mở là danh sách bốn link, theo thứ tự Khoá học / Bộ chủ đề / Ghi chú ngữ pháp / Bài đọc, tên link giữ nguyên `text.newCourse`, `text.newTopicSet`, `text.newGrammar`, `text.newReading`, href `/content/new?kind=course|topic_set|grammar|reading`.

- [ ] **Step 1: Sửa test** `ContentListPage.test.tsx`: thay kiểm tra bốn link luôn hiện bằng:
  - `'creates content from the "Tạo mới" menu'`: chưa bấm thì không có link `text.newTopicSet`; bấm nút `text.createNew` → `aria-expanded="true"`, có đủ bốn link với href như trên.
  - `'closes the menu with Escape and returns focus'`: mở menu, `user.keyboard('{Escape}')` → link biến mất, nút có tiêu điểm.
  - `'closes the menu on an outside click'`: mở menu, bấm vào tiêu đề trang → link biến mất.
  - `'shows the slug and one primary button'`: dòng nội dung có chữ slug; `primaryButtons()` dài đúng 1 (nút "+ Tạo mới").
  - Giữ test điều hướng: bấm link `text.newCourse` trong menu đưa tới trang "Khoá học mới" (đã có trong `ContentEditorRoute.test.tsx`; ở đây chỉ kiểm href).
- [ ] **Step 2:** Chạy `npx vitest run admin/src/content/ContentListPage.test.tsx` — FAIL.
- [ ] **Step 3:** Viết `CreateMenu` (trạng thái `open`; Escape và `pointerdown` ngoài vùng đóng menu; đóng thì trả tiêu điểm về nút khi đóng bằng Escape). Trong `ContentListPage`: đặt `<CreateMenu />` vào `PageHeader actions`, bỏ bốn link; bảng nằm trong khung `rounded-xl border border-line bg-surface`; dưới tiêu đề ghi `slug` chữ nhỏ `text-ink-muted`; thêm cột cuối là `ButtonLink variant="secondary"` "Mở" (`aria-label={text.openContent(title)}`) cỡ nhỏ; thêm một tiêu đề cột rỗng tương ứng trong `contentColumns` (chuỗi `''`, header ẩn bằng `sr-only` chữ "Thao tác").
- [ ] **Step 4:** Test PASS; `npx vitest run admin/src` đạt.
- [ ] **Step 5:** Commit: `Admin: "Tạo mới" menu and restyled content list`.

### Task 4: Cấp độ nút và thẻ cho các trang còn lại

**Files:**
- Modify: `admin/src/pages/DashboardPage.tsx`, `admin/src/content/ReviewPage.tsx`, `admin/src/users/UsersPage.tsx`, `admin/src/users/UserDetailPage.tsx`, `admin/src/ai/AiProvidersPage.tsx`, `admin/src/pages/SignInPage.tsx`, `admin/src/pages/LoadErrorPage.tsx`, `admin/src/pages/NoAccessPage.tsx`, `admin/src/pages/NotFoundPage.tsx`, `admin/src/layout/AdminLayout.tsx`
- Test: `admin/src/pages/DashboardPage.test.tsx`, `admin/src/content/ReviewPage.test.tsx`, `admin/src/users/UsersPage.test.tsx`, `admin/src/users/UserDetailPage.test.tsx`, `admin/src/ai/AiProvidersPage.test.tsx`

**Interfaces:**
- Consumes: `danger-quiet`, `data-variant`, `primaryButtons()` (Task 1); `StatusBadge` (Task 2).

Cấp độ nút đã chốt cho từng trang:

| Trang | Chính | Phụ | `danger-quiet` | `danger` |
|---|---|---|---|---|
| Tổng quan | — (thẻ số là link) | "Thử lại" | | |
| Duyệt | "Xuất bản" | "Yêu cầu sửa", "Huỷ", "Tải lại" | "Gỡ xuất bản" (bước 1) | xác nhận gỡ / xác nhận khôi phục (bước 2) |
| Người dùng | — | "Thử lại", nút đổi vai trò / khoá | | |
| Chi tiết người dùng | — | "Sao chép" | | |
| AI | "Lưu" của form | "Kích hoạt", "Sửa", "Thử lại" | "Xoá" (nếu có) | |
| Đăng nhập | "Đăng nhập với Google" | "Gửi link đăng nhập" | | |
| Lỗi tải / Không có quyền | "Thử lại" | "Đăng xuất" | | |

- [ ] **Step 1: Thêm vào test:**
  - Mỗi test của Tổng quan, Duyệt, Người dùng, Chi tiết người dùng, AI: sau khi trang tải xong, `expect(primaryButtons().length).toBeLessThanOrEqual(1)`.
  - `DashboardPage.test.tsx`: `'keeps at most one primary button when loading fails'` (dùng cách giả lỗi tải sẵn có trong file).
  - `ReviewPage.test.tsx`: nút "Gỡ xuất bản" có `data-variant="danger-quiet"`; nút xác nhận gỡ có `data-variant="danger"`.
- [ ] **Step 2:** Chạy các file test trên — FAIL ở các trang hiện có nhiều nút đỏ mặc định.
- [ ] **Step 3:** Đặt `variant` theo bảng. Tổng quan: thẻ số dùng `StatusBadge` thay chữ trạng thái thường, giữ link `/content?status=…`. Các khối nội dung chính của các trang này đặt trong khung `rounded-xl border border-line bg-surface p-4` (hoặc `Card` dùng chung) thay cho đường kẻ rời. `AdminLayout`: mục điều hướng đang chọn giữ `bg-accent-soft text-accent-strong font-medium`, nút "Đăng xuất" là phụ.
- [ ] **Step 4:** Chạy `npx vitest run admin/src` — PASS.
- [ ] **Step 5: Kiểm tra toàn bộ:** `npx tsc -b` sạch; `npm run lint` không lỗi; `npx vitest run --maxWorkers=4` đạt; `npm run build` và `npm run build:admin` thành công. Mở admin local (`npm run dev:admin`), xem trang Tổng quan, Nội dung (mở menu "+ Tạo mới"), Duyệt: mỗi trang một nút đỏ, huy hiệu có màu.
- [ ] **Step 6:** Commit: `Admin: button levels and cards on non-editor pages`.

### Task 5: Thanh bên chia theo loại việc (spec mục 7b, bổ sung)

**Files:**
- Modify: `admin/src/content/ContentListPage.tsx`, `admin/src/layout/AdminLayout.tsx`, `admin/src/AdminRoutes.tsx`, `admin/src/text.ts`
- Test: `admin/src/content/ContentListPage.test.tsx`, `admin/src/App.test.tsx` (hoặc file test điều hướng sẵn có)

**Interfaces:**
- Produces: `ContentListPage({ kind?: ContentKind; status?: ContentStatus; title?: string })` — `kind`/`status` truyền vào thì khoá cứng bộ lọc đó (bỏ qua tham số URL tương ứng, ẩn hàng chip trạng thái khi `status` cố định); không truyền thì như cũ. Khi `kind` cố định, nút chính là `ButtonLink` "+ {text.newX}" tới `/content/new?kind=…` thay cho `CreateMenu`. `KINDS` thêm `'course'`.
- Routes: `/courses`, `/topic-sets`, `/grammar`, `/readings` (kind cố định), `/review-queue` (status `in_review` cố định, chỉ admin như `/users`).

- [ ] **Step 1: Test** — `'lists only the kind of its page and creates that kind'` (render `/courses` với một khoá học và một bộ chủ đề: chỉ thấy khoá học; link "+ Khoá học mới" tới `/content/new?kind=course`; `primaryButtons()` dài 1); `'the review queue lists only items waiting for review'`; `'sidebar groups content by kind and marks the current page'` (có link Khoá học, Bộ chủ đề, Ngữ pháp, Bài đọc; ở `/grammar` link Ngữ pháp có `aria-current="page"`; không còn link "Nội dung"); `'teachers do not see the review queue, users or AI'`; `'the review queue link shows the pending count'` (admin, 2 nội dung chờ duyệt → tên link chứa "2"); `/content?kind=course` lọc được khoá học.
- [ ] **Step 2:** Chạy — FAIL.
- [ ] **Step 3:** Thêm props, routes, nhóm thanh bên (tiêu đề nhóm "Nội dung", "Hệ thống" là chữ nhỏ `text-ink-muted`, không phải link). Số chờ duyệt lấy bằng `countContentByStatus` một lần khi layout mở (chỉ admin); lỗi thì không hiện số.
- [ ] **Step 4:** Test PASS; toàn bộ admin đạt; build admin.
- [ ] **Step 5:** Commit: `Admin: sidebar split by content kind`.

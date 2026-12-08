# Khoá học — Kế hoạch 1: Giao diện tiếng Việt, bỏ tiếng Tây Ban Nha Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** App người học có giao diện tiếng Việt (mặc định khi trình duyệt là tiếng Việt) và tiếng Anh; bỏ tiếng Tây Ban Nha.

**Architecture:** `src/i18n/index.ts` giữ một biến locale cấp module (`setUiLocale`) đặt **trước khi React render** (`main.tsx`) từ cài đặt `uiLanguage`; đổi trong Settings thì lưu rồi tải lại trang. `t()` và các hàm định dạng ngày/số dùng locale đó. Test giữ tiếng Anh (jsdom là `en-US`, và test không gọi `setUiLocale` trừ test riêng).

**Tech Stack:** React 19, TS strict, Vitest.

**Spec:** `docs/superpowers/specs/2026-12-08-courses-design.md` §7.

## Global Constraints

- `src/i18n/vi.ts` có **đúng** các khoá của `en.ts` (kiểu `Record<MessageKey, string>`), không chuỗi rỗng, cùng placeholder `{…}` như `en`.
- Văn phong tiếng Việt: tự nhiên, ngắn gọn, xưng "bạn"; giữ nguyên tên riêng (VividHanzi, HSK, pinyin, CC-CEDICT, Tatoeba), giữ chữ Hán và ký hiệu trong chuỗi.
- Không đổi khoá localStorage (`hanzivocab.*`); cài đặt mới đi theo cơ chế `loadSettings` sẵn có (thiếu/sai → mặc định theo trình duyệt).
- `npm run check` xanh; `npm run build` thành công; không thêm dependency.

## Review Focus

1. **Người dùng cũ chưa từng có `uiLanguage`** trên trình duyệt tiếng Việt → giao diện tiếng Việt; trên trình duyệt tiếng Anh → tiếng Anh. Test ở Task 2.
2. **Placeholder bị dịch mất** (vd. `{count}` thành `{số}`) → test so placeholder bắt được. Test ở Task 1.
3. **Ngày/phần trăm** theo tiếng Việt (`vi-VN`) khi giao diện tiếng Việt. Test ở Task 2.

---

### Task 1: Bỏ tiếng Tây Ban Nha, thêm bản dịch tiếng Việt

**Files:**
- Delete: `src/i18n/es.ts`
- Create: `src/i18n/vi.ts`
- Modify: `src/i18n/index.ts` (`UiLocale = 'en' | 'vi'`, `messages = { en, vi }`), `src/i18n/i18n.test.ts` (thay mọi chỗ `es` bằng `vi`), tài liệu nhắc tới `es.ts` (`docs/ARCHITECTURE.md` mục Internationalization, `CONTRIBUTING.md` nếu có)

- [ ] **Step 1:** Đổi test: `vi` không chuỗi rỗng; placeholder của `vi` khớp `en` cho mọi khoá. Chạy `npx vitest run src/i18n` → FAIL (chưa có `vi.ts`).
- [ ] **Step 2:** Viết `vi.ts` dịch toàn bộ `en.ts` theo Global Constraints; xoá `es.ts`; sửa `index.ts`.
- [ ] **Step 3:** `npx vitest run src/i18n` → PASS; `grep -rn "i18n/es\|\\bes\\.ts" src docs CONTRIBUTING.md` không còn (trừ `docs/superpowers`); `npm run check` → xanh.
- [ ] **Step 4: Commit** `git commit -m "Add the Vietnamese interface texts and drop Spanish"`

### Task 2: Cài đặt "Ngôn ngữ giao diện" và áp dụng khi khởi động

**Files:**
- Modify: `src/i18n/index.ts` (`let activeLocale: UiLocale = 'en'`, `export function setUiLocale(locale: UiLocale): void`, `export function getUiLocale(): UiLocale`; `t` và mọi `format*` dùng `activeLocale`; `Intl` dùng `'vi-VN'` khi `vi`), `src/features/settings/settings.ts` (`Settings.uiLanguage: UiLocale`, mặc định tĩnh `'en'`, `loadSettings` dùng `defaultMeaningLanguage(languages)` cho giá trị thiếu/sai — cùng quy tắc), `src/main.tsx` (trước `createRoot`: `const s = loadSettings(); setUiLocale(s.uiLanguage); document.documentElement.lang = s.uiLanguage`), `src/pages/SettingsPage.tsx` (lựa chọn radio "Interface language"/"Ngôn ngữ giao diện": `Tiếng Việt`, `English`, cạnh "Meaning language"; chọn → `updateSettings` rồi `window.location.reload()` sau khi lưu), `src/i18n/en.ts` + `vi.ts` (khoá mới), `index.html` (`lang` mặc định giữ `en`)
- Test: `src/i18n/i18n.test.ts`, `src/features/settings/settings.test.ts`, `src/pages/SettingsPage.test.tsx`

- [ ] **Step 1: Viết test**: `setUiLocale('vi')` → `t('nav.study')` = bản dịch `vi`, `formatPercent(0.756)` = `76%`, `formatDate(new Date(2026, 8, 28))` theo `vi-VN` (so với `new Intl.DateTimeFormat('vi-VN', { dateStyle: 'medium' }).format(...)`), rồi `setUiLocale('en')` trong `afterEach`; `loadSettings` không có giá trị lưu với `['vi-VN']` → `uiLanguage: 'vi'`, với `['en']` → `'en'`, đã lưu `'en'` với `['vi']` → `'en'`; SettingsPage: chọn `Tiếng Việt` → cài đặt lưu `uiLanguage: 'vi'` và gọi `window.location.reload` (giả lập bằng `vi.spyOn`/stub).
- [ ] **Step 2:** `npx vitest run src/i18n src/features/settings src/pages/SettingsPage.test.tsx` → FAIL.
- [ ] **Step 3:** Viết code.
- [ ] **Step 4:** PASS; `npm run check` → xanh; `npm run build` → thành công.
- [ ] **Step 5: Commit** `git commit -m "Interface language setting, Vietnamese by default for Vietnamese browsers"`

---

## Ghi chú phạm vi

- Admin đã là tiếng Việt, không đổi. Trang SEO tĩnh (`scripts/seo`) vẫn tiếng Anh.
- "Ngôn ngữ giải nghĩa" và "Ngôn ngữ giao diện" là hai cài đặt riêng, cùng mặc định theo trình duyệt.

---

## Kết quả và việc chuyển sang sau

Đã làm xong 2 task + sửa sau review: thuật ngữ thống nhất ("Bộ từ đang học" cho danh sách, "Đang học" cho trạng thái), thanh điều hướng "Ôn tập"/"Tôi", dấu kiểu cũ (Khoá/Xoá/Huỷ); đổi ngôn ngữ lưu qua storage có đồng bộ rồi tải lại; ngôn ngữ đến từ đồng bộ (đăng nhập máy mới) được áp dụng bằng một lần tải lại.

Còn lại, chuyển sang dự án khoá học:
- Tên/mô tả 17 bộ chủ đề đóng gói (`src/data/topics.ts`) và tiêu đề 31 ghi chú ngữ pháp đóng gói là nội dung tiếng Anh — điền `vi` qua admin (nút AI) rồi xuất bản lại.
- `<title>`, mô tả meta và mô tả trong manifest vẫn tiếng Anh (SEO).
- Chưa kiểm bằng mắt cách hiển thị ngày/tháng `vi-VN` ("Th 2", "thg 9") trong biểu đồ tiến độ.
- `updateSettings` gộp theo giá trị lúc render (hai lần cập nhật cùng lúc mất một lần) — chưa có chỗ nào gọi như vậy.

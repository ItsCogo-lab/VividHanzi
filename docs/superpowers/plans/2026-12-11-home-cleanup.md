# Trang chủ gọn — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Trang chủ chỉ còn Học tiếp, Hôm nay và Từ của ngày một dòng; trang lộ trình khoá hiện thêm mục tiêu ngày.

**Architecture:** Chủ yếu xoá bớt trong `DashboardPage.tsx` và thu gọn `TodaysWord.tsx`, rồi đặt component `DailyGoal` sẵn có vào thẻ đầu trang của `CoursePage.tsx`. Không có logic mới, không đổi dữ liệu.

**Tech Stack:** React 19, TypeScript strict, Tailwind v4, Vitest + Testing Library.

**Spec:** `docs/superpowers/specs/2026-12-11-home-cleanup-design.md`

## Global Constraints

- Không đổi dữ liệu, tiến độ, cách mở khoá bài.
- Chỉ dùng component và token sẵn có (`Card`, `ProgressBar`, `StreakChip`, `DailyGoal`; `paper`, `surface`, `ink`, `line`…). Giao diện sáng và tối đều đúng.
- Mọi chuỗi trong `src/i18n/vi.ts` và `src/i18n/en.ts`. Xoá khoá i18n nào không còn file nào ngoài `src/i18n/` dùng.
- Nút bấm và link tối thiểu 44 px.
- `npm run check` (typecheck + oxlint + vitest) phải qua trước mỗi commit.

## Review Focus

- **Chưa có khoá nào được xuất bản và không có từ đến hạn:** trang chủ vẫn hiện thẻ Hôm nay (mục tiêu ngày) và Từ của ngày, không trống trơn và không lỗi. Test ở Task 1.
- **Người mới ngày đầu có khoá:** vẫn thấy nút "I'm a beginner" và "Placement test", vì đó là đường vào duy nhất trên trang chủ. Test ở Task 1.
- **Từ của ngày còn đang tải:** dòng gọn vẫn hiện chữ "đang tải", không làm nhảy bố cục quá nhiều. Test cũ đã kiểm tra link, giữ lại.
- **Nghĩa dài:** dòng Từ của ngày cắt bằng `truncate`, không xuống dòng làm vỡ thẻ trên màn hẹp. Người review kiểm tra bằng mắt.
- **Trang khoá khi streak bằng 0:** mục tiêu ngày vẫn hiện. Test ở Task 2.

---

### Task 1: Trang chủ gọn

**Files:**
- Modify: `src/pages/DashboardPage.tsx`
- Modify: `src/features/todaysWord/TodaysWord.tsx`
- Modify: `src/i18n/en.ts`, `src/i18n/vi.ts`
- Test: `src/pages/DashboardPage.test.tsx`

**Interfaces:**
- Consumes: `ContinueCard`, `CourseToday({ dueCount })`, `DailyGoal({ now })`, `StreakChip({ days })`, `TodaysWord({ now })` (đều có sẵn).
- Produces: không có gì cho task sau.

- [ ] **Step 1: Sửa test cho đúng trang mới**

Trong `src/pages/DashboardPage.test.tsx`:
- Xoá hàm `getStat` và test `'offers a session of each single exercise type'`.
- Thay test `'welcomes a new user with everything at zero'` bằng:

```tsx
it('shows only Today and Today\'s Word to a new user with no course', async () => {
  renderDashboard()

  expect(screen.getByRole('progressbar', { name: 'Daily goal: 0 of 20 answers' })).toBeInTheDocument()
  expect(await screen.findByRole('heading', { name: "Today's Word" })).toBeInTheDocument()
  expect(screen.queryByText(/^\d+ days?$/)).not.toBeInTheDocument()
  // Moved off Home: Study tab, Profile and Statistics have them
  expect(screen.queryByRole('link', { name: 'Start session' })).not.toBeInTheDocument()
  expect(screen.queryByRole('link', { name: 'Tones' })).not.toBeInTheDocument()
  expect(screen.queryByText('Due for review')).not.toBeInTheDocument()
  expect(screen.queryByRole('heading', { name: 'My Studies' })).not.toBeInTheDocument()
  expect(screen.queryByRole('progressbar', { name: /^Words:/ })).not.toBeInTheDocument()
})
```

- Thay test `'shows due reviews, what was studied and the streak'` bằng:

```tsx
// The review button comes from CourseToday, which needs a published course: not tested here
it('shows the streak beside the title', () => {
  const now = new Date()
  let progress = recordAnswer(createEmptyProgress(), 'word:朋友', false, now) // due today
  progress = recordAnswer(progress, 'word:谢谢', true, now)

  renderDashboard(progress)

  expect(screen.getByText('1 day')).toBeInTheDocument()
})
```

- Xoá test `'with no due reviews suggests learning new items'` (lời nhắn bị bỏ).
- Giữ nguyên: mục tiêu ngày, Từ của ngày, Học tiếp. Trong test Từ của ngày, đổi cách tìm thẻ thành `screen.findByRole('region', { name: "Today's Word" })` (xem Step 3).
- Thêm vào test `'with a course in progress…'` không cần gì. Thêm một test ngày đầu có khoá:

```tsx
it('on day one with a course offers beginner and placement', async () => {
  renderWithProviders(<DashboardPage />, {
    storage: memoryStorage(), // no saved course progress = day one
    contentConfig: { url: 'https://x.supabase.co', publishableKey: 'k' },
    fetchFn: oneCourseFetch(),
  })
  expect(await screen.findByRole('button', { name: "I'm a beginner" })).toBeInTheDocument()
  expect(screen.getByRole('link', { name: 'Placement test' })).toBeInTheDocument()
})
```

Lấy `fetchFn` ra thành hằng `oneCourseFetch()` dùng chung cho hai test khoá.

- [ ] **Step 2: Chạy test, thấy hỏng**

Run: `npx vitest run src/pages/DashboardPage.test.tsx`
Expected: FAIL ở test người mới (vẫn còn "Start session", "Tones"…) và test Từ của ngày (chưa có region).

- [ ] **Step 3: Sửa `DashboardPage.tsx` và `TodaysWord.tsx`**

`DashboardPage`:
- `PageHeader` chỉ có `title={t('nav.dashboard')}`, `actions` chỉ là `StreakChip` khi `streak > 0`. Bỏ `description` và nút Start session.
- Thân trang: `ContinueCard`, rồi một `Card` chứa `<h2>{t('dashboard.today')}</h2>` (giữ tiêu đề, bỏ lời nhắn), `CourseToday`, `DailyGoal`, rồi `TodaysWord`.
- Xoá `getTodayMessage`, `KindProgress`, `MAX_SETS_ON_HOME` và các import không còn dùng.

`TodaysWord`: thẻ thấp, một dòng.
- Bọc bằng `<Card>` có `<section aria-labelledby>` hoặc `role="region"` gắn tên bằng tiêu đề "Today's Word". Tiêu đề nhỏ (`text-sm font-medium text-ink-muted`), "HSK n" bên phải như cũ.
- Dòng link: `flex items-center gap-3`, `ToneHanzi` cỡ `text-2xl`, `PinyinText` thường, nghĩa đầu tiên (`getMeanings(...)[0]`) với `truncate min-w-0`. Bỏ `MAX_MEANINGS` nếu không còn dùng.

- [ ] **Step 4: Xoá khoá i18n thừa**

Với mỗi khoá trong `en.ts`/`vi.ts` bắt đầu bằng `dashboard.` hoặc `stats.`, chạy `grep -rl "'<khoá>" src | grep -v /i18n/`. Khoá nào không còn file nào dùng thì xoá ở cả hai file. Dự kiến là: `dashboard.description`, `dashboard.message.*`, `dashboard.practiceType`, `dashboard.practiceTypeDescription`, `dashboard.overview`, `dashboard.allSets`, `dashboard.hskProgress`, `dashboard.kindProgress`, `stats.due`. Giữ `dashboard.today`, `dashboard.startSession`, `dashboard.characters`, `dashboard.words` (trang Thống kê vẫn dùng).

- [ ] **Step 5: Chạy kiểm tra toàn bộ**

Run: `npm run check`
Expected: typecheck, oxlint và mọi test đều qua (`i18n.test.ts` kiểm tra `vi` và `en` có cùng bộ khoá).

- [ ] **Step 6: Commit**

```bash
git add src/pages/DashboardPage.tsx src/pages/DashboardPage.test.tsx src/features/todaysWord/TodaysWord.tsx src/i18n/en.ts src/i18n/vi.ts
git commit -m "Home: only Continue, Today and a one-line Today's Word"
```

---

### Task 2: Mục tiêu ngày trên trang lộ trình khoá

**Files:**
- Modify: `src/pages/courses/CoursePage.tsx` (thẻ `<header>`, dưới dòng thanh tiến độ khoá)
- Test: `src/pages/courses/CoursePages.test.tsx`

**Interfaces:**
- Consumes: `DailyGoal({ now }: { now: Date })` từ `src/features/progress/components/DailyGoal.tsx`.

- [ ] **Step 1: Viết test hỏng**

Trong `describe('Course page')`:

```tsx
it('shows the daily goal under the course progress, even with no streak', async () => {
  open('/courses/hsk1')
  expect(await screen.findByRole('progressbar', { name: 'Daily goal: 0 of 20 answers' })).toBeInTheDocument()
  expect(screen.queryByText(/^\d+ days?$/)).not.toBeInTheDocument()
})
```

- [ ] **Step 2: Chạy test, thấy hỏng**

Run: `npx vitest run src/pages/courses/CoursePages.test.tsx -t "daily goal"`
Expected: FAIL, không tìm thấy progressbar "Daily goal".

- [ ] **Step 3: Thêm `<DailyGoal now={new Date()} />`**

Đặt trong `<header>` của `CoursePage`, ngay sau khối thanh tiến độ khoá, bọc trong `<div className="mt-4 border-t border-line pt-4">` như trên trang chủ.

- [ ] **Step 4: Chạy kiểm tra toàn bộ**

Run: `npm run check`
Expected: mọi test qua.

- [ ] **Step 5: Commit**

```bash
git add src/pages/courses/CoursePage.tsx src/pages/courses/CoursePages.test.tsx
git commit -m "Course page: daily goal under the course progress"
```

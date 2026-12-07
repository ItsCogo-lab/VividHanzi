# Admin — Kế hoạch 1: Nền tảng (phân quyền, dữ liệu nội dung, khung app admin, người dùng) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Có Supabase chạy local với migration và test RLS; vai trò `user/teacher/admin`; bảng và hàm SQL cho quy trình nội dung (nháp → duyệt → xuất bản); app admin riêng trong `admin/` đăng nhập được, chặn theo vai trò, có màn Người dùng (đổi vai trò, khoá/mở khoá, xem tóm tắt tiến độ).

**Architecture:** Mọi quy tắc quyền nằm trong Postgres: RLS chỉ cho đọc, mọi thao tác ghi đi qua hàm SQL `security definer` có kiểm tra vai trò. Riêng khoá tài khoản cần Auth Admin API nên đi qua Edge Function `admin-users`. App admin là một entry Vite thứ hai (`vite.admin.config.ts`, root `admin/`) import thẳng `src/`; `src/` không bao giờ import `admin/`.

**Tech Stack:** Supabase (Postgres 15+, pgTAP qua `supabase test db`, Edge Functions Deno), React 19, TypeScript strict, Vite 8, Tailwind v4, React Router 8, Vitest + Testing Library.

**Spec:** `docs/superpowers/specs/2026-12-07-admin-design.md`

### Lộ trình các kế hoạch (spec được chia nhỏ)

1. **Kế hoạch này** — nền tảng: phân quyền, schema nội dung + hàm SQL, khung app admin, quản lý người dùng.
2. Bộ chủ đề: kiểu dữ liệu nội dung dùng chung, danh sách/soạn/duyệt nội dung trong admin, đồng bộ nội dung đã xuất bản vào app người học (IndexedDB), script seed 17 bộ + 31 điểm ngữ pháp, view `content_authors`.
3. Ngữ pháp: trình soạn + gộp vào `getGrammarPoints`.
4. Bài đọc: đổi mô hình `Reading` sang song ngữ, trình soạn (tách từ, pinyin, xem trước), mục Bài đọc công khai, gỡ bài đọc riêng tư.
5. Nghĩa tiếng Việt trong bài tập: cài đặt "Ngôn ngữ giải nghĩa", `resolveMeaning`, nhiễu cùng ngôn ngữ.

Mỗi kế hoạch sau được viết khi kế hoạch trước xong.

## Global Constraints

- TypeScript strict + `noUncheckedIndexedAccess`; `npm run check` (typecheck + oxlint + vitest) phải xanh sau mỗi task.
- Không thêm dependency runtime mới. Chỉ thêm devDependency `supabase` (CLI).
- Service role key / bất kỳ bí mật nào **không** nằm trong code trình duyệt; chỉ dùng trong Edge Function (biến môi trường `SUPABASE_SERVICE_ROLE_KEY` có sẵn trên Supabase).
- `src/` không bao giờ import từ `admin/` (có test chặn ở Task 5).
- Giao diện admin bằng tiếng Việt; thiết kế cho desktop.
- Test vitest không bao giờ gọi mạng (setup hiện có đã stub `fetch`); test SQL chạy trên Supabase local (cần Docker đang chạy).
- Mọi hàm SQL `security definer` đặt `set search_path = ''` và viết tên bảng đầy đủ schema (`public.content`).
- Mã lỗi SQL thống nhất: `42501` = không có quyền (HTTP 403), `PT409` = xung đột sửa đồng thời (HTTP 409), `PT422` = trạng thái/dữ liệu không hợp lệ (HTTP 422). `message` là mã máy đọc: `forbidden`, `conflict`, `invalid_status`, `source_not_confirmed`, `missing_vi`, `cannot_change_own_role`, `invalid_role`.
- Vai trò: đúng ba giá trị `'user' | 'teacher' | 'admin'`. Trạng thái nội dung: đúng năm giá trị `'draft' | 'in_review' | 'changes_requested' | 'published' | 'archived'`. Loại nội dung: `'reading' | 'topic_set' | 'grammar'`.
- Slug: `^[a-z0-9]+(-[a-z0-9]+)*$`, bất biến (không có hàm đổi slug).

## Review Focus

1. **Admin duy nhất tự hạ vai trò hoặc tự khoá mình** → mất quyền vĩnh viễn. Mong đợi: bị từ chối với `cannot_change_own_role` / 422. Test ở Task 3 và Task 7; UI vô hiệu hoá trên dòng của chính mình ở Task 6.
2. **Giáo viên gọi thẳng API (bỏ qua UI)** tới hàm của admin (`publish_content`, `admin_set_role`, `admin_list_users`) → phải `42501`. Test ở Task 3 và Task 4.
3. **Hai người lưu cùng một nội dung gần như cùng lúc** → người sau nhận `conflict`, không ghi đè. Cần `clock_timestamp()` (không phải `now()`, vốn cố định trong một transaction). Test ở Task 4.
4. **Khách chưa đăng nhập** đọc được `content_published` nhưng không đọc được `content`, `content_revisions`, `profiles`. Test ở Task 4 và Task 2.
5. **Admin mở khi chưa cấu hình Supabase hoặc mất mạng** → thông báo rõ ràng, không màn hình trắng. Test ở Task 5 (chưa cấu hình) và Task 6 (lỗi mạng khi tải danh sách).

---

### Task 1: Supabase local, migration và test SQL

**Files:**
- Modify: `package.json` (devDependency `supabase`; scripts)
- Create: `supabase/config.toml` (bằng `npx supabase init`, đặt `project_id = "vividhanzi"`)
- Create: `supabase/migrations/20261207000001_user_data.sql` (nội dung = `supabase/schema.sql` hiện tại)
- Create: `supabase/migrations/20261207000002_readings.sql` (nội dung = `supabase/readings.sql` hiện tại; kế hoạch 4 sẽ gỡ)
- Delete: `supabase/schema.sql`, `supabase/readings.sql`
- Create: `supabase/seed.sql` (chỉ chạy local: hàm hỗ trợ test)
- Test: `supabase/tests/user_data.test.sql`
- Modify: `.gitignore` (thêm `supabase/.temp`, `supabase/.branches`, `dist-admin`)

**Interfaces:**
- Produces (chỉ có ở local, dùng trong mọi test SQL sau):
  - `tests.create_user(p_email text, p_role text default 'user') returns uuid` — chèn vào `auth.users` (id ngẫu nhiên, `email`, `raw_user_meta_data = '{}'`), và nếu bảng `public.profiles` tồn tại thì đặt `role` (dùng `to_regclass` để seed chạy được cả trước Task 2).
  - `tests.authenticate_as(p_user uuid) returns void` — `set local role authenticated; set local request.jwt.claims = json_build_object('sub', p_user, 'role', 'authenticated')::text`.
  - `tests.authenticate_anon() returns void` — `set local role anon; set local request.jwt.claims = '{"role":"anon"}'`.
  - `tests.clear_authentication() returns void` — `reset role; set local request.jwt.claims = ''`.
- Scripts: `db:start` = `supabase start`, `db:stop` = `supabase stop`, `db:reset` = `supabase db reset`, `db:test` = `supabase test db`.

- [ ] **Step 1:** `npm i -D supabase`, `npx supabase init`, thêm scripts, chuyển hai file SQL thành migration, viết `seed.sql` với các hàm ở trên (schema `tests`, `grant usage on schema tests to anon, authenticated`; các hàm `security definer` để tạo user được).
- [ ] **Step 2: Viết test** `supabase/tests/user_data.test.sql` (`begin; select plan(3); … select * from finish(); rollback;`):
  - `create extension if not exists pgtap with schema extensions;` ở đầu.
  - A và B mỗi người có một dòng `user_data` (chèn khi chưa xác thực).
  - Xác thực là A: `select is((select count(*) from public.user_data), 1::bigint, 'A chỉ thấy dòng của mình')`.
  - `select is((select count(*) from public.user_data where user_id = <B>), 0::bigint, 'A không thấy dòng của B')`.
  - `select throws_ok($$insert into public.user_data(user_id, data) values ('<B>', '{}')$$, '42501', null, 'A không ghi được dòng của B')`.
- [ ] **Step 3:** `npm run db:start && npm run db:reset && npm run db:test` → Expected: `All tests successful.`
- [ ] **Step 4:** `npm run check` → xanh.
- [ ] **Step 5: Commit** `git commit -m "Run Supabase locally with migrations and pgTAP tests"`

### Task 2: Bảng `profiles` và vai trò

**Files:**
- Create: `supabase/migrations/20261207000003_profiles.sql`
- Test: `supabase/tests/profiles.test.sql`

**Interfaces:**
- Produces:
  - Bảng `public.profiles(id uuid pk references auth.users on delete cascade, email text, display_name text, role text not null default 'user' check (role in ('user','teacher','admin')), created_at timestamptz not null default now())`.
  - Trigger `on_auth_user_created` (after insert on `auth.users`) → `public.handle_new_user()` chèn `(id, email, coalesce(raw_user_meta_data->>'full_name', raw_user_meta_data->>'name'))`.
  - Backfill: `insert into public.profiles (id, email) select id, email from auth.users on conflict do nothing`.
  - `public.is_admin() returns boolean` và `public.is_teacher_or_admin() returns boolean` — `stable security definer set search_path = ''`, đọc `public.profiles` theo `auth.uid()`; người chưa đăng nhập → `false`.
  - RLS: bật; policy select `id = (select auth.uid()) or public.is_admin()`. **Không** có policy insert/update/delete (ghi chỉ qua trigger và hàm ở Task 3).

- [ ] **Step 1: Viết test** `profiles.test.sql`:
  - `tests.create_user('a@x.vn')` → `is((select role from public.profiles where email='a@x.vn'), 'user')`.
  - Xác thực là A (user) và có B: `is((select count(*) from public.profiles), 1::bigint)`.
  - Là A: `update public.profiles set role='admin' where id=<A>` rồi (sau `tests.clear_authentication()`) `is((select role … A), 'user', 'tự nâng quyền không có tác dụng')`.
  - Là admin: `is((select count(*) from public.profiles), <tổng>)`; `ok(public.is_admin())`.
  - Là teacher: `ok(public.is_teacher_or_admin())`, `ok(not public.is_admin())`.
  - `tests.authenticate_anon()`: `is((select count(*) from public.profiles), 0::bigint)`, `ok(not public.is_teacher_or_admin())`.
- [ ] **Step 2:** `npm run db:reset && npm run db:test` → FAIL (bảng chưa có).
- [ ] **Step 3:** Viết migration.
- [ ] **Step 4:** `npm run db:reset && npm run db:test` → PASS.
- [ ] **Step 5: Commit** `git commit -m "Add profiles with user, teacher and admin roles"`

### Task 3: Hàm SQL quản lý người dùng

**Files:**
- Create: `supabase/migrations/20261207000004_admin_users.sql`
- Test: `supabase/tests/admin_users.test.sql`

**Interfaces:**
- Consumes: `public.is_admin()` (Task 2).
- Produces:
  - `public.admin_list_users(p_search text default null) returns table (id uuid, email text, display_name text, role text, created_at timestamptz, last_synced_at timestamptz, banned_until timestamptz)` — `security definer`; không phải admin → `raise exception 'forbidden' using errcode = '42501'`; lọc `email ilike '%'||p_search||'%' or display_name ilike …` khi `p_search` không rỗng; `last_synced_at` = `user_data.updated_at`; `banned_until` = `auth.users.banned_until`; `order by created_at desc limit 500`.
  - `public.admin_set_role(p_user uuid, p_role text) returns void` — không phải admin → `forbidden`/`42501`; `p_user = auth.uid()` → `cannot_change_own_role`/`PT422`; `p_role` ngoài ba giá trị → `invalid_role`/`PT422`.
  - Policy mới trên `public.user_data`: `"Admin reads all data" for select using (public.is_admin())`.
  - `revoke execute on function public.admin_list_users, public.admin_set_role from anon`.

- [ ] **Step 1: Viết test** `admin_users.test.sql`:
  - Là admin: `admin_list_users()` trả đủ số người; `admin_list_users('teach')` chỉ trả teacher có email chứa `teach`; `last_synced_at` khớp `user_data.updated_at` của người có dữ liệu, `null` với người chưa đồng bộ.
  - Là admin: `admin_set_role(<U>, 'teacher')` → role của U là `teacher`.
  - Là admin: `throws_ok($$select public.admin_set_role(<admin>, 'user')$$, 'PT422', 'cannot_change_own_role')`.
  - Là admin: `throws_ok(… 'boss' …, 'PT422', 'invalid_role')`.
  - Là teacher: `throws_ok($$select * from public.admin_list_users()$$, '42501', 'forbidden')`; tương tự `admin_set_role`.
  - Là admin: đọc được `user_data` của U; là teacher: `count = 0` với dòng của U.
- [ ] **Step 2:** `npm run db:reset && npm run db:test` → FAIL.
- [ ] **Step 3:** Viết migration.
- [ ] **Step 4:** `npm run db:reset && npm run db:test` → PASS.
- [ ] **Step 5: Commit** `git commit -m "Add admin functions to list users and change roles"`

### Task 4: Bảng nội dung và quy trình nháp → duyệt → xuất bản

**Files:**
- Create: `supabase/migrations/20261207000005_content.sql`
- Test: `supabase/tests/content_rls.test.sql`, `supabase/tests/content_workflow.test.sql`, `supabase/tests/content_missing_vi.test.sql`

**Interfaces:**
- Consumes: `is_admin()`, `is_teacher_or_admin()`.
- Produces — bảng (đúng như spec mục 5.2):
  - `public.content(id uuid pk default gen_random_uuid(), kind text not null check (kind in ('reading','topic_set','grammar')), slug text not null check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'), draft jsonb not null check (jsonb_typeof(draft) = 'object'), status text not null default 'draft' check (status in (…5 giá trị…)), review_note text, source text not null default '', source_confirmed boolean not null default false, author_id uuid references public.profiles, updated_by uuid references public.profiles, created_at timestamptz not null default now(), updated_at timestamptz not null default clock_timestamp(), unique (kind, slug))`
  - `public.content_published(content_id uuid pk references public.content on delete cascade, kind text not null, slug text not null, data jsonb not null, version int not null, published_at timestamptz not null)`
  - `public.content_revisions(id bigint generated always as identity pk, content_id uuid not null references public.content on delete cascade, version int not null, data jsonb not null, published_by uuid references public.profiles, published_at timestamptz not null, unique (content_id, version))`
- RLS (không có policy ghi nào; ghi chỉ qua hàm):
  - `content`, `content_revisions`: select `using (public.is_teacher_or_admin())`.
  - `content_published`: select `to anon, authenticated using (true)`.
- `public.content_missing_vi(p_kind text, p_data jsonb) returns boolean` — `immutable`. Đường dẫn bắt buộc có `vi` khác rỗng (sau `btrim`). **Hợp đồng này các kế hoạch 2–4 phải theo; ghi lại nguyên văn trong comment đầu migration:**
  - `topic_set`: `$.name.vi`, `$.description.vi`
  - `grammar`: `$.title.vi`, `$.explanation.vi`, và `$.examples[*].translation.vi` của mọi ví dụ **không** có khoá `tatoebaId`
  - `reading`: `$.title.translation.vi`, `$.paragraphs[*].sentences[*].translation.vi`
- Hàm (tất cả `security definer set search_path = ''`, `returns public.content` trừ khi ghi khác; mọi cập nhật đặt `updated_at = clock_timestamp()`, `updated_by = auth.uid()`; khoá dòng bằng `select … for update`):
  - `create_content(p_kind text, p_slug text, p_draft jsonb, p_source text default '')` — teacher/admin; `author_id = updated_by = auth.uid()`, `status = 'draft'`.
  - `save_content(p_id uuid, p_draft jsonb, p_source text, p_source_confirmed boolean, p_expected_updated_at timestamptz)` — teacher/admin; `updated_at <> p_expected_updated_at` → `conflict`/`PT409`; đặt `status = 'draft'` (từ bất kỳ trạng thái nào, kể cả `in_review`, `published`, `archived`).
  - `submit_content(p_id uuid, p_expected_updated_at timestamptz)` — teacher/admin; `conflict` như trên; trạng thái phải `draft` hoặc `changes_requested`, khác → `invalid_status`/`PT422`; `source_confirmed = false` hoặc `btrim(source) = ''` → `source_not_confirmed`/`PT422`; `content_missing_vi(kind, draft)` → `missing_vi`/`PT422`; đặt `in_review`, `review_note = null`.
  - `request_changes(p_id uuid, p_note text)` — admin; trạng thái phải `in_review`; đặt `changes_requested`, `review_note = p_note`.
  - `publish_content(p_id uuid)` — admin; trạng thái phải là `draft`, `in_review` hoặc `changes_requested` (admin xuất bản bản của chính mình không cần tự gửi duyệt); kiểm `source_not_confirmed` và `missing_vi` như `submit_content`; `version = coalesce(max version trong content_revisions, 0) + 1`; upsert `content_published`; chèn `content_revisions (published_by = auth.uid(), published_at = clock_timestamp())`; đặt `published`, `review_note = null`.
  - `unpublish_content(p_id uuid)` — admin; xoá dòng `content_published`; đặt `archived`.
  - `restore_revision(p_id uuid, p_version int, p_expected_updated_at timestamptz)` — admin; `conflict` như trên; chép `data` của bản sửa đổi vào `draft`; đặt `draft`. Không có bản đó → `invalid_status`/`PT422`.
  - `revoke execute … from anon` với cả bảy hàm.
  - Kiểm tra `item ids` tồn tại trong từ điển **không** làm được trong SQL; admin chạy kiểm tra TS trước khi gọi `publish_content` (kế hoạch 2).

- [ ] **Step 1: Viết test** `content_missing_vi.test.sql`: với mỗi loại, một bản đủ → `false`; xoá từng đường dẫn bắt buộc (hoặc đặt `"  "`) → `true`; ví dụ ngữ pháp có `tatoebaId` mà không có `translation.vi` → `false`; `kind` lạ → `false`.
- [ ] **Step 2: Viết test** `content_rls.test.sql`:
  - Là user thường: `count(*) from public.content = 0`; `throws_ok(create_content …, '42501')`.
  - Anon: `content = 0`, `content_revisions = 0`; `content_published` thấy được dòng đã xuất bản.
  - Là teacher: `throws_ok(publish_content …, '42501')`, `unpublish_content`, `request_changes`, `restore_revision` cũng vậy.
  - Là teacher: `insert into public.content …` trực tiếp → `42501` (không có policy ghi).
- [ ] **Step 3: Viết test** `content_workflow.test.sql` (dùng bản nháp `topic_set` đủ `vi`):
  - Teacher A tạo → `status = 'draft'`, `author_id = A`.
  - Teacher B `save_content` nội dung của A với `updated_at` đúng → thành công, `updated_by = B`, `author_id` vẫn A.
  - Lưu tiếp với `updated_at` cũ → `throws_ok(…, 'PT409', 'conflict')`.
  - `submit_content` khi `source_confirmed = false` → `PT422 source_not_confirmed`; sau khi lưu với nguồn + xác nhận → `in_review`.
  - `submit_content` với bản thiếu `name.vi` → `PT422 missing_vi`.
  - `save_content` khi đang `in_review` → về `draft`.
  - Admin `request_changes` khi không `in_review` → `PT422 invalid_status`; khi `in_review` → `changes_requested`, `review_note` đúng.
  - Admin `publish_content` → `content_published.version = 1`, có 1 dòng `content_revisions`, `status = 'published'`.
  - Teacher sửa bản đã xuất bản → `content.status = 'draft'` nhưng `content_published.data` **không đổi**.
  - Admin xuất bản lần hai → `version = 2`; `restore_revision(…, 1, …)` → `draft` bằng `data` của bản 1, `status = 'draft'`.
  - `unpublish_content` → không còn dòng `content_published`, `status = 'archived'`.
- [ ] **Step 4:** `npm run db:reset && npm run db:test` → FAIL.
- [ ] **Step 5:** Viết migration.
- [ ] **Step 6:** `npm run db:reset && npm run db:test` → PASS.
- [ ] **Step 7: Commit** `git commit -m "Add content tables and the draft, review and publish workflow"`

### Task 5: Khung app admin (build, đăng nhập, chặn theo vai trò)

**Files:**
- Create: `vite.admin.config.ts`, `admin/index.html`, `admin/src/main.tsx`, `admin/src/admin.css`, `admin/src/App.tsx`, `admin/src/AdminRoutes.tsx`
- Create: `admin/src/auth/AdminAuthProvider.tsx`, `admin/src/auth/adminAuthContext.ts`, `admin/src/auth/roles.ts`
- Create: `admin/src/layout/AdminLayout.tsx`, `admin/src/pages/SignInPage.tsx`, `admin/src/pages/NoAccessPage.tsx`, `admin/src/pages/DashboardPage.tsx`, `admin/src/pages/NotFoundPage.tsx`
- Create: `admin/src/text.ts` (chuỗi giao diện tiếng Việt)
- Create: `admin/src/test/fakeSupabase.ts`, `admin/src/test/renderAdmin.tsx`
- Modify: `tsconfig.app.json` (`"include": ["src", "admin/src"]`), `tsconfig.node.json` (thêm `vite.admin.config.ts`), `package.json` (scripts), `.github/workflows/ci.yml` (thêm `- run: npm run build:admin`)
- Test: `admin/src/App.test.tsx`, `src/app/importBoundary.test.ts`

**Interfaces:**
- Consumes: `getSupabaseConfig`, `loadSupabaseClient` từ `src/features/account/supabase.ts`; bảng `profiles` (Task 2).
- Produces:
  - `type Role = 'user' | 'teacher' | 'admin'`; `isRole(value: unknown): value is Role` (`roles.ts`).
  - `type AdminAuthState = { status: 'unconfigured' } | { status: 'loading' } | { status: 'signed-out' } | { status: 'no-access'; email: string } | { status: 'ready'; client: SupabaseClient; userId: string; email: string; role: 'teacher' | 'admin' }`.
  - `useAdminAuth(): AdminAuthState & { signInWithGoogle(): Promise<void>; sendEmailLink(email: string): Promise<void>; signOut(): Promise<void> }`.
  - `AdminAuthProvider({ client, children }: { client: SupabaseClient | null | undefined; children: ReactNode })` — `undefined` = tự nạp theo `getSupabaseConfig()` (app thật); `null` = chưa cấu hình (test); object = client có sẵn (test). Vai trò đọc bằng `client.from('profiles').select('role').eq('id', userId).maybeSingle()`; `redirectTo`/`emailRedirectTo` = `window.location.origin + '/'`.
  - `RequireAdmin({ children })` — teacher → `NoAccessPage`.
  - `renderAdmin(path: string, client: SupabaseClient | null)` (test helper, `MemoryRouter`).
  - `createFakeSupabase(options: { session?: { userId: string; email: string } | null; role?: Role | null; rpc?: Record<string, (args: unknown) => { data?: unknown; error?: { code: string; message: string } }>; tables?: Record<string, unknown[]> }): SupabaseClient` — giả lập đủ `auth.getSession`, `auth.onAuthStateChange`, `auth.signOut`, `from(t).select().eq().maybeSingle()`, `rpc(name, args)`, `functions.invoke`; ghi lại các lần gọi `rpc`/`invoke` vào `fake.calls`.
- Scripts: `dev:admin` = `vite --config vite.admin.config.ts`, `build:admin` = `tsc -b && vite build --config vite.admin.config.ts`, `preview:admin` = `vite preview --config vite.admin.config.ts`.
- `vite.admin.config.ts`: `root: 'admin'`, `envDir: <thư mục gốc repo>`, `build.outDir: <gốc>/dist-admin`, `emptyOutDir: true`, `server.port: 5174`, plugins `react()`, `tailwindcss()`.
- `admin/src/admin.css`: `@import '../../src/index.css'; @source '../../src';` (để class Tailwind trong component dùng chung được sinh).
- `admin/index.html`: `lang="vi"`, `<meta name="robots" content="noindex, nofollow">`, `<title>VividHanzi Admin</title>`.
- Chuỗi bắt buộc (trong `text.ts`): `unconfigured: 'Chưa cấu hình Supabase (VITE_SUPABASE_URL, VITE_SUPABASE_PUBLISHABLE_KEY).'`, `signInTitle: 'Đăng nhập quản trị'`, `signInGoogle: 'Đăng nhập với Google'`, `sendLink: 'Gửi link đăng nhập'`, `noAccess: 'Tài khoản này không có quyền truy cập trang quản trị.'`, `navDashboard: 'Tổng quan'`, `navUsers: 'Người dùng'`, `signOut: 'Đăng xuất'`, `roleNames: { user: 'Người học', teacher: 'Giáo viên', admin: 'Quản trị' }`.

- [ ] **Step 1: Viết test** `src/app/importBoundary.test.ts`: đọc đệ quy mọi file `.ts`/`.tsx` trong `src/` (`node:fs`, `node:path`), `expect(offenders).toEqual([])` với offenders là file có dòng khớp `/from\s+['"][^'"]*\/admin\//`.
- [ ] **Step 2: Viết test** `admin/src/App.test.tsx`:
  - `renderAdmin('/', null)` → thấy chuỗi `unconfigured`.
  - Không có phiên → thấy nút `signInGoogle`.
  - Phiên với role `user` → thấy `noAccess`.
  - Role `teacher` ở `/` → thấy `navDashboard`, **không** thấy link `navUsers`; ở `/users` → thấy `noAccess`.
  - Role `admin` → thấy link `navUsers`.
  - Bấm `signOut` → `auth.signOut` được gọi, quay về màn đăng nhập.
- [ ] **Step 3:** `npx vitest run admin src/app/importBoundary.test.ts` → FAIL (App chưa có; test boundary PASS ngay — giữ lại làm chốt chặn).
- [ ] **Step 4:** Viết các file trên. Layout: sidebar trái (logo, `navDashboard`, `navUsers` nếu admin), góc dưới hiện email + tên vai trò + `signOut`. `DashboardPage` tạm hiện `Xin chào, {email}` (kế hoạch 2 thêm số liệu).
- [ ] **Step 5:** `npx vitest run admin src/app/importBoundary.test.ts` → PASS; `npm run check` → xanh; `npm run build:admin` → có `dist-admin/index.html`; `npm run build` của app **không** chứa chuỗi `Đăng nhập quản trị` (`grep -r "Đăng nhập quản trị" dist` → không có kết quả).
- [ ] **Step 6:** Chạy thủ công: `npm run db:start`, tạo `.env.development.local` trỏ Supabase local (URL + anon key từ `supabase status`), `npm run dev:admin`, đăng nhập bằng link email (xem Inbucket tại `http://localhost:54324`), kiểm tra hiện `noAccess`; `update public.profiles set role='admin' …` trong Studio, tải lại → thấy Tổng quan.
- [ ] **Step 7: Commit** `git commit -m "Add the admin app: sign-in and role gate"`

### Task 6: Màn Người dùng — danh sách và đổi vai trò

**Files:**
- Create: `admin/src/lib/apiError.ts`, `admin/src/users/usersApi.ts`, `admin/src/users/UsersPage.tsx`
- Modify: `admin/src/AdminRoutes.tsx` (route `/users` trong `RequireAdmin`)
- Test: `admin/src/lib/apiError.test.ts`, `admin/src/users/usersApi.test.ts`, `admin/src/users/UsersPage.test.tsx`

**Interfaces:**
- Consumes: `admin_list_users`, `admin_set_role` (Task 3); `createFakeSupabase`, `renderAdmin` (Task 5).
- Produces:
  - `class AdminApiError extends Error { kind: 'forbidden' | 'conflict' | 'invalid' | 'network' | 'unknown'; code: string }`; `toAdminApiError(error: unknown): AdminApiError` — `42501`→`forbidden`, `PT409`→`conflict`, `PT422`→`invalid`, `TypeError`/lỗi fetch→`network`; `message` giữ mã máy (`cannot_change_own_role`…).
  - `interface AdminUser { id: string; email: string; displayName: string | null; role: Role; createdAt: string; lastSyncedAt: string | null; bannedUntil: string | null }`.
  - `listUsers(client: SupabaseClient, search?: string): Promise<AdminUser[]>`; `setUserRole(client: SupabaseClient, userId: string, role: Role): Promise<void>` — ném `AdminApiError`.
  - `isBanned(user: AdminUser, now: Date): boolean` — `bannedUntil !== null && new Date(bannedUntil) > now`.
- UI: ô tìm kiếm (gọi lại sau 300 ms ngừng gõ); bảng cột `Email`, `Tên`, `Vai trò` (select ba giá trị), `Tạo lúc`, `Đồng bộ cuối` (`—` nếu null), `Trạng thái` (`Hoạt động`/`Đã khoá`); email là link tới `/users/:id`. Select của dòng chính mình bị `disabled`. Đổi select → gọi `setUserRole` ngay; lỗi → trả select về giá trị cũ và hiện `Không đổi được vai trò: {message}`. Lỗi tải danh sách → `Không tải được danh sách người dùng.` + nút `Thử lại`. Không dùng `window.confirm`.

- [ ] **Step 1: Viết test** `apiError.test.ts`: bốn ánh xạ mã ở trên + `new TypeError('Failed to fetch')` → `network` + object lạ → `unknown`.
- [ ] **Step 2: Viết test** `usersApi.test.ts`: `listUsers(fake, 'a')` gọi rpc `admin_list_users` với `{ p_search: 'a' }` và đổi snake_case → `AdminUser`; `listUsers(fake)` gửi `{ p_search: null }`; lỗi rpc `42501` → ném `AdminApiError` kind `forbidden`; `isBanned` với `bannedUntil` quá khứ → `false`, tương lai → `true`.
- [ ] **Step 3: Viết test** `UsersPage.test.tsx` (admin đăng nhập là `me`):
  - Hiện hai dòng từ fake; dòng `me` có select `disabled`.
  - Chọn `teacher` cho dòng khác → `fake.calls` chứa `admin_set_role` với `{ p_user: <id>, p_role: 'teacher' }`.
  - rpc `admin_set_role` trả lỗi → select quay lại `Người học`, thấy `Không đổi được vai trò`.
  - rpc `admin_list_users` trả lỗi → thấy `Không tải được danh sách người dùng.`; bấm `Thử lại` → gọi lại.
- [ ] **Step 4:** `npx vitest run admin/src/lib admin/src/users` → FAIL.
- [ ] **Step 5:** Viết code.
- [ ] **Step 6:** `npx vitest run admin/src/lib admin/src/users` → PASS; `npm run check` → xanh.
- [ ] **Step 7: Commit** `git commit -m "Admin: list users and change their role"`

### Task 7: Khoá/mở khoá tài khoản (Edge Function)

**Files:**
- Create: `supabase/functions/admin-users/index.ts` (Deno), `supabase/functions/admin-users/request.ts` (TS thuần, không API Deno)
- Modify: `supabase/config.toml` (`[functions.admin-users] verify_jwt = true`)
- Modify: `admin/src/users/usersApi.ts`, `admin/src/users/UsersPage.tsx`
- Test: `supabase/functions/admin-users/request.test.ts` (chạy bằng vitest), `admin/src/users/usersApi.test.ts`, `admin/src/users/UsersPage.test.tsx`

**Interfaces:**
- Produces:
  - `parseAdminUsersRequest(body: unknown, callerId: string): { ok: true; action: 'ban' | 'unban'; userId: string } | { ok: false; status: 400 | 422; error: 'bad_request' | 'cannot_ban_self' }` — `userId` phải là UUID; `userId === callerId` → `422 cannot_ban_self`.
  - `BAN_DURATION = '876000h'` (100 năm) khi khoá; `'none'` khi mở.
  - Edge Function: `OPTIONS` → CORS (`Access-Control-Allow-Origin: *`, headers `authorization, x-client-info, apikey, content-type`); `POST` → tạo client bằng header `Authorization` của người gọi, `rpc('is_admin')` false → `403 {"error":"forbidden"}`; parse → lỗi trả `status` tương ứng; client service role (`Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')`) gọi `auth.admin.updateUserById(userId, { ban_duration })`; thành công → `200 {"ok":true}`.
  - `setUserBanned(client: SupabaseClient, userId: string, banned: boolean): Promise<void>` — `client.functions.invoke('admin-users', { body: { action, userId } })`; lỗi → `AdminApiError`.
- UI: cột `Trạng thái` có nút `Khoá` / `Mở khoá` (ẩn trên dòng chính mình); thành công → tải lại danh sách; lỗi → `Không thực hiện được: {message}`. Ghi chú dưới bảng: `Tài khoản bị khoá sẽ bị đăng xuất khi phiên hiện tại hết hạn (tối đa 1 giờ).`

- [ ] **Step 1: Viết test** `request.test.ts`: body `{action:'ban', userId:<uuid>}` → ok; `action:'delete'` → `400 bad_request`; `userId:'x'` → `400`; body `null` → `400`; `userId === callerId` → `422 cannot_ban_self`.
- [ ] **Step 2: Viết test** trong `usersApi.test.ts`: `setUserBanned(fake, id, true)` → `fake.calls` có `invoke('admin-users', { body: { action: 'ban', userId: id } })`; trong `UsersPage.test.tsx`: dòng khác có nút `Khoá`, dòng `me` không có; bấm → gọi invoke rồi gọi lại `admin_list_users`.
- [ ] **Step 3:** `npx vitest run supabase/functions admin/src/users` → FAIL.
- [ ] **Step 4:** Viết code.
- [ ] **Step 5:** `npx vitest run supabase/functions admin/src/users` → PASS; `npm run check` → xanh.
- [ ] **Step 6:** Chạy thủ công: `npx supabase functions serve admin-users`; trong app admin khoá một tài khoản thử → Studio > Authentication thấy `banned_until`; tài khoản đó đăng nhập lại bị từ chối; teacher gọi `curl` tới function với token của mình → `403`.
- [ ] **Step 7: Commit** `git commit -m "Admin: ban and unban accounts through an Edge Function"`

### Task 8: Chi tiết người dùng — tóm tắt tiến độ

**Files:**
- Create: `admin/src/users/userData.ts`, `admin/src/users/UserDetailPage.tsx`
- Modify: `admin/src/AdminRoutes.tsx` (route `/users/:userId` trong `RequireAdmin`), `admin/src/App.tsx` (bọc `DictionaryProvider` như app chính để tra mục từ)
- Test: `admin/src/users/userData.test.ts`, `admin/src/users/UserDetailPage.test.tsx`

**Interfaces:**
- Consumes: policy admin đọc `user_data` (Task 3); `parseSnapshot`, `writeSnapshot` (`src/features/sync/snapshot.ts`); `createMemoryStorage` (`src/lib/storage.ts`); `loadProgress`, `loadSettings`, `loadCustomSets`; `buildStudySummary`, `shortenMeaning` (`src/features/export/exportData.ts`); cách tạo `describe` như `src/features/export/components/ExportData.tsx:29-53`.
- Produces:
  - `loadUserSnapshot(client: SupabaseClient, userId: string): Promise<{ snapshot: Snapshot; updatedAt: string } | null>` — đọc `user_data` (`data, updated_at`), `parseSnapshot`.
  - `summarizeSnapshot(snapshot: Snapshot, describe: DescribeItem, now: Date): string` — ghi snapshot vào memory storage rồi gọi `buildStudySummary(loadProgress(s), loadSettings(s), loadCustomSets(s), describe, now)`.
- UI: tiêu đề = email; dòng vai trò + `Đồng bộ cuối`; khối `<pre>` chứa bản tóm tắt (Markdown thô) + nút `Sao chép`; không có dữ liệu → `Người này chưa đồng bộ dữ liệu lên tài khoản.`; chỉ đọc, không có nút sửa.

- [ ] **Step 1: Viết test** `userData.test.ts`: snapshot có một mục tiến độ `word:你好` → chuỗi chứa `# My Chinese study data` và `你好`; snapshot rỗng `{}` → không ném lỗi, vẫn có tiêu đề; `loadUserSnapshot` với fake không có dòng → `null`.
- [ ] **Step 2: Viết test** `UserDetailPage.test.tsx`: có dữ liệu → thấy tiêu đề tóm tắt; không có → thấy `Người này chưa đồng bộ dữ liệu lên tài khoản.`
- [ ] **Step 3:** `npx vitest run admin/src/users` → FAIL.
- [ ] **Step 4:** Viết code.
- [ ] **Step 5:** `npx vitest run admin/src/users` → PASS; `npm run check` → xanh.
- [ ] **Step 6: Commit** `git commit -m "Admin: read-only study summary of a user"`

### Task 9: Tài liệu cài đặt và deploy admin

**Files:**
- Create: `docs/ADMIN.md`
- Modify: `docs/ACCOUNTS.md` (mục Setup: chạy migration thay vì dán `schema.sql`/`readings.sql`), `docs/ARCHITECTURE.md` (mục 4 thêm `admin/` và `supabase/migrations`, `supabase/functions`), `README.md` (bảng lệnh thêm `dev:admin`, `build:admin`, `db:start`, `db:reset`, `db:test`)

- [ ] **Step 1:** Viết `docs/ADMIN.md` gồm: chạy local (`db:start`, `.env.development.local`, `dev:admin`, Inbucket); đưa lên project thật (`npx supabase link --project-ref …`, `npx supabase db push`, `npx supabase functions deploy admin-users`); gán admin đầu tiên (`update public.profiles set role = 'admin' where email = '<email>';` trong SQL Editor); thêm URL admin vào Supabase → Authentication → URL Configuration → Redirect URLs và Google OAuth authorized origins; deploy Cloudflare Pages (build `npm run build:admin`, output `dist-admin`, biến `VITE_SUPABASE_URL`, `VITE_SUPABASE_PUBLISHABLE_KEY`, Node 22; Cloudflare Pages tự trả `index.html` cho route lạ khi không có `404.html`); ghi chú bảo mật (quyền nằm ở RLS + hàm SQL, không dựa vào giấu địa chỉ; khoá tài khoản có hiệu lực tối đa sau 1 giờ).
- [ ] **Step 2:** Cập nhật ba tài liệu còn lại.
- [ ] **Step 3:** `npm run check && npm run build && npm run build:admin` → xanh.
- [ ] **Step 4: Commit** `git commit -m "Document admin setup and deployment"`

---

## Kết quả và việc chuyển sang kế hoạch 2

Đã làm xong 9 task (review từng task + review toàn nhánh). Các điểm còn lại, kế hoạch 2 phải xử lý:

- `publish_content` chưa nhận `p_expected_updated_at`: admin có thể xuất bản bản nháp vừa bị giáo viên sửa sau khi admin xem. Thêm tham số này trước khi làm màn Duyệt.
- Client phải gửi lại `updated_at` đúng chuỗi PostgREST trả về (độ chính xác micro giây), không đi qua `Date`.
- Trùng slug (`23505`) cũng ra HTTP 409 như `conflict`: `toAdminApiError` cần ánh xạ riêng (vd. `duplicate_slug`).
- Kiểm tra TS cho ví dụ ngữ pháp phải miễn theo việc **có khoá** `tatoebaId`, giống SQL.
- Siết thêm: `revoke truncate` trên `content*`, `profiles`, `user_data`; `revoke execute` của `content_vi_ok` khỏi `public, anon`.
- Test `restore_revision` với phiên bản không tồn tại hiện thực ra kiểm `conflict`; sửa để kiểm `invalid_status`.
- Tuỳ chọn: chặn đổi vai trò làm số admin về 0; `is_admin()` bỏ qua tài khoản đang bị khoá; chạy pgTAP trong CI.
- Việc nhỏ có thể làm bất kỳ lúc nào: regex test ranh giới `src/`↛`admin/` bắt cả import động và `'../admin'`; hiện lỗi khi `signOut` thất bại; trang chi tiết người dùng khi thiếu profile không nên hiện "Người học".

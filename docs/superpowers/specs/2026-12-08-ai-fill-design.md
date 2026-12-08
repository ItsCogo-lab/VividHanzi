# Thiết kế: Nút "AI điền giúp" với nhiều nhà cung cấp AI

Ngày: 2026-12-08 · Trạng thái: chờ duyệt

## 1. Mục đích và lý do

Phần tốn công nhất khi giáo viên soạn nội dung là điền nghĩa tiếng Việt cho
từng từ và dịch từng câu (spec admin `2026-12-07-admin-design.md` để các chỗ
này chỉ cảnh báo, chờ "AI điền giúp" ở giai đoạn 2). Chủ dự án muốn **nhiều
nhà cung cấp AI do admin cấu hình**, để **tiết kiệm chi phí**: chọn nhà cung
cấp/model rẻ mà vẫn dịch đủ tốt, đổi khi giá thay đổi.

Thành công nghĩa là: giáo viên bấm một nút, các ô tiếng Việt còn trống được
điền bản nháp, giáo viên sửa rồi lưu như bình thường; admin đổi sang model rẻ
hơn trong vài giây mà không sửa code hay deploy lại.

## 2. Mục tiêu / Không làm / Tuyệt đối tránh

**Mục tiêu**
- Nút **"AI điền giúp"** trong trình soạn **bài đọc** (nghĩa `vi` của từng từ
  có pinyin — trong tiêu đề, đoạn, câu hỏi, từ mới — và bản dịch `vi` của tiêu
  đề, mọi câu, người nói, câu hỏi) và trình soạn **bộ từ** (nghĩa `vi` từng mục).
- Chỉ điền ô `vi` **đang trống**; không bao giờ ghi đè chữ giáo viên đã viết.
  Kết quả chỉ nằm trong bản nháp đang soạn: không tự lưu, không tự gửi duyệt.
- Trang admin **"AI"** (chỉ admin): danh sách nhà cung cấp (tên, địa chỉ API,
  model, tên secret chứa khoá), thêm/sửa/xoá, chọn **một** cái đang dùng.
- Giới hạn số lần gọi mỗi người mỗi ngày.

**Không làm (bản này)**
- Theo dõi chi phí/token, bảng thống kê (spec admin để sau).
- API riêng của từng hãng (Claude gốc, SDK hãng); chỉ chuẩn OpenAI-compatible.
- Tự chuyển nhà cung cấp khi một bên lỗi.
- Ghi chú ngữ pháp, nghĩa `en`, AI phía người học.
- Admin nhập khoá API trong giao diện (đã chọn phương án A: khoá ở secret).

**Tuyệt đối tránh**
- Khoá API nằm trong trình duyệt, trong database, hoặc trả về client.
- Edge Function đọc được secret không phải khoá AI (vd. `SUPABASE_SERVICE_ROLE_KEY`)
  qua tên secret admin nhập.
- Ghi đè chữ giáo viên đã viết.
- Người dùng thường (`user`) gọi được AI; một người tiêu hết ngân sách.

## 3. Ràng buộc từ dự án hiện tại

- Stack như spec admin (React 19, TS strict, Supabase, Edge Functions Deno,
  Vitest, oxlint); không thêm dependency phía trình duyệt.
- Khuôn Edge Function có sẵn: `supabase/functions/admin-users` (CORS, kiểm
  quyền qua `rpc('is_admin')` với token của người gọi, logic thuần tách file
  có test). Quyền giáo viên: `is_teacher_or_admin()`.
- Migration mới trong `supabase/migrations/`, có test SQL (pgTAP) cho RLS.
- Dữ liệu soạn thảo: `ReadingContent` (`src/features/content/reading.ts`),
  `TopicSetContent` (`src/features/content/topicSet.ts`); trình soạn ở
  `admin/src/content/reading/` và `admin/src/content/topicSet/`.

## 4. Các phương án đã cân nhắc

| | Mô tả | Đánh đổi |
|---|---|---|
| **1. Một bộ gọi OpenAI-compatible + bảng cấu hình** ✅ | Bảng `ai_providers`; Edge Function `ai-fill` gọi `POST {base_url}/chat/completions` của nhà cung cấp đang dùng | Một đoạn code cho DeepSeek, Gemini (cổng OpenAI), Groq, OpenAI, OpenRouter…; Claude chỉ qua OpenRouter |
| 2. SDK riêng từng hãng | Mỗi hãng một bộ gọi | Nhiều code/dependency, không tiết kiệm thêm |
| 3. Chỉ OpenRouter, admin chọn model | Một khoá, một địa chỉ | Nhỏ nhất nhưng luôn qua trung gian (phí thêm), không đúng ý "nhiều nhà cung cấp"; cách 1 đã bao gồm |

**Khoá API:** phương án A (chủ dự án chọn) — khoá đặt bằng
`supabase secrets set AI_KEY_<TÊN>=…`, bảng chỉ lưu **tên** secret.

**Chủ dự án chọn cách 1 và khoá ở secret.**

## 5. Thiết kế

### 5.1 Database (migration mới)

```
ai_providers(
  id uuid pk default gen_random_uuid(),
  name text not null,               -- "DeepSeek", "Gemini Flash"…
  base_url text not null check (base_url ~ '^https://'),
  model text not null,
  key_secret text not null check (key_secret ~ '^AI_KEY_[A-Z0-9_]+$'),
  is_active boolean not null default false,
  created_at timestamptz default now()
)
unique index: chỉ một dòng is_active = true (partial unique index)

ai_usage(user_id uuid → profiles, day date, calls int, primary key (user_id, day))
```

- RLS `ai_providers`: chỉ admin đọc/ghi. Giáo viên không cần đọc (Edge
  Function đọc bằng service role).
- `ai_usage`: không ai đọc/ghi trực tiếp từ client; Edge Function cập nhật
  bằng service role (`insert … on conflict do update set calls = calls + 1`
  trả về số mới, kiểm giới hạn trong cùng câu lệnh).
- Đặt "đang dùng" bằng hàm SQL `set_active_ai_provider(id)` (chỉ admin) để
  bỏ cờ cái cũ và bật cái mới trong một giao dịch.

### 5.2 Edge Function `ai-fill`

- Kiểm quyền: `rpc('is_teacher_or_admin')` với token người gọi → không thì 403.
- Giới hạn: `AI_DAILY_LIMIT` (secret/env, mặc định 50 lần gọi/người/ngày theo
  UTC); vượt → 429 `daily_limit`.
- Đọc nhà cung cấp đang dùng; không có → 409 `no_provider`. Lấy khoá
  `Deno.env.get(key_secret)` (tên đã bị ràng buộc `AI_KEY_*`); thiếu → 500
  `missing_key` (không lộ tên secret ra client ngoài admin).
- Yêu cầu: `{ kind: 'reading' | 'topic_set', items: { id: string, zh: string,
  pinyin?: string, context?: string }[] }` — tối đa 200 mục/lần; `context` là
  câu chứa từ (giúp chọn nghĩa đúng ngữ cảnh). Hợp lệ hoá chặt ở hàm thuần
  có test (như `parseAdminUsersRequest`).
- Gọi `POST {base_url}/chat/completions` (`model`, prompt hệ thống tiếng Việt,
  yêu cầu trả JSON `{"items":[{"id","vi"}]}`; dùng `response_format:
  {type:'json_object'}` khi nhà cung cấp hỗ trợ — không hỗ trợ vẫn parse
  được JSON trong nội dung), timeout 60 s.
- Trả `{ items: { id, vi }[] }` — bỏ mục sai dạng, id lạ, `vi` rỗng. Lỗi nhà
  cung cấp → 502 `provider_error` (không chuyển tiếp nội dung lỗi có thể chứa
  khoá/URL).

### 5.3 Admin

- Trang **AI** (menu, chỉ admin): bảng nhà cung cấp, form thêm/sửa (tên,
  địa chỉ API, model, tên secret), xoá, nút "Dùng cái này". Gợi ý dưới form:
  lệnh `npx supabase secrets set AI_KEY_<TÊN>=<khoá>` và vài địa chỉ mẫu
  (OpenAI, DeepSeek, Gemini OpenAI-compatible, Groq, OpenRouter).
- Nút **"AI điền giúp"** trong trình soạn bài đọc và bộ từ: gom mọi ô `vi`
  đang trống thành `items` (id = đường dẫn ổn định tới ô, vd. `p0-1:w3`,
  `p0-1:t`, `word:苹果`), gọi `ai-fill`, ghi kết quả **chỉ** vào ô vẫn còn
  trống lúc nhận về. Trạng thái: đang gọi / đã điền N ô / lỗi (thông báo
  tiếng Việt theo mã lỗi: hết lượt hôm nay, chưa cấu hình AI, AI lỗi).
  Không có ô trống → nút khoá với ghi chú "Không còn ô tiếng Việt nào trống".

### 5.4 Giới hạn và lỗi (quyết định của mình)

- **Lượt = một lời gọi `ai-fill`** (giữ chỗ trước, hoàn lại khi lỗi không bị nhà cung cấp tính tiền — xem dưới). Trình soạn chia các ô trống
  thành nhiều lời gọi, mỗi lời gọi ≤ 200 mục (một bài đọc dài có thể tốn 2–3
  lượt); thanh trạng thái hiện "đã điền N/M ô". Hết lượt giữa chừng → giữ các
  ô đã điền, báo hết lượt.
- **Kích thước:** `zh` ≤ 100 ký tự, `context` ≤ 300, `pinyin` ≤ 100, tổng nội
  dung một yêu cầu ≤ 40 000 ký tự; vượt → 400 `bad_request`. Gửi `max_tokens`
  4000 tới nhà cung cấp. Nhờ vậy endpoint không thành proxy AI tự do.
- **Giữ chỗ rồi hoàn lại:** `record_ai_call` chạy TRƯỚC khi gọi nhà cung cấp;
  nếu kết quả > `AI_DAILY_LIMIT` thì `refund_ai_call` và trả 429. Hai lời gọi
  song song không thể cùng vượt giới hạn. Hoàn lại lượt khi: thiếu khoá (500),
  nhà cung cấp trả HTTP lỗi (502), lỗi mạng không phải timeout (502), chưa có
  nhà cung cấp hoặc lỗi máy chủ. Vẫn tính lượt khi: timeout (nhà cung cấp có
  thể đã làm việc) và trả lời rỗng/không đọc được. Một lời gọi chia ≤ 50 mục
  mỗi lần gửi nhà cung cấp, vẫn tính một lượt.
- **Kết quả một phần:** trả 200 với các mục hợp lệ (mục sai bị bỏ). Không
  parse được JSON nào → 502 `provider_error`, vẫn tốn lượt.
- **Đọc `ai_providers` và ghi `ai_usage`** bằng service role bên trong Edge
  Function, như `admin-users` đã làm với Auth Admin API.
- **`base_url`:** chỉ admin (chủ dự án) sửa được; tin admin. Ràng buộc
  `https://` và tên secret `AI_KEY_*` đủ chặn việc đọc secret hệ thống; không
  làm danh sách host cho phép.

## 6. Để lại cho người làm (builder) quyết định

- Nội dung prompt (giữ ngắn, yêu cầu nghĩa ngắn gọn theo ngữ cảnh).
- Chia lô khi nhiều mục (một lần gọi có thể chia nhiều request tới nhà cung
  cấp, nhưng tính là một lượt trong giới hạn).
- Định dạng id ô cụ thể và nơi đặt nút trong giao diện.
- Cách kiểm thử Edge Function (hàm thuần có test Vitest/Deno như `admin-users`).

*Quyết định của mình (chưa hỏi chủ dự án):* phạm vi bài đọc + bộ từ; chỉ điền
ô trống; giới hạn 50 lượt/người/ngày; tối đa 200 mục/lần; ràng buộc tên
secret `AI_KEY_*`; một nhà cung cấp đang dùng tại một thời điểm.

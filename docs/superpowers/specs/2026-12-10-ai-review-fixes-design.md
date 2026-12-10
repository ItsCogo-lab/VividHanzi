# AI xử lý mục cần xem: pinyin và ghi chú ngữ pháp

## Vì sao

Khoá nhập từ PDF có khoảng 121 mục cần xem, và phần lớn thuộc hai loại:

- **"Cần kiểm tra pinyin":** từ đọc được nhiều cách, như 王, 嗯, 儿.
- **"Ngữ pháp chưa có ghi chú".**

Sửa tay từng mục mất nhiều thời gian. Chủ dự án muốn những mục cần xem hoặc cần bổ sung đều có AI xử lý. Hai loại này được làm trước.

## Các cách đã cân nhắc

- **Đã chọn: dùng hàm `ai-fill` có sẵn, thêm hai loại yêu cầu mới.** Khoá, lượt AI trong ngày, nhà cung cấp và log đều dùng lại như các loại yêu cầu hiện có. Phía admin xử lý giống "AI hoàn thiện nội dung": chạy trong trang và lưu sau mỗi đợt.
- **Không chọn: chạy ngầm trên máy chủ.** Đã bàn và để sau.
- **Không chọn: dùng chung loại yêu cầu dịch và nhét pinyin vào trường `vi`.** Câu lệnh gửi AI và cách kiểm tra câu trả lời đều khác nhau, nên dùng chung sẽ khó hiểu.

## 1. AI sửa pinyin

**Gửi cho AI.** Yêu cầu mới có `kind: 'pinyin'`, kèm các mục `{ id, zh: từ, context: cả câu }`. Giới hạn giống `LIMITS` hiện có: tối đa 200 mục, từ dài tối đa 100 ký tự, câu tối đa 300.

**AI trả về** `{ items: [{ id, pinyin }] }`.
- Pinyin viết có dấu thanh, các âm tiết cách nhau bằng dấu cách.
- Số âm tiết phải bằng số chữ Hán của từ. Riêng 儿 đọc là "r" thì được tính là một âm tiết.
- Mục nào sai quy tắc thì bỏ, không làm hỏng cả câu trả lời.

**Mục gửi đi (admin).** Với mỗi mục "Cần kiểm tra pinyin" chưa xem, của bài còn trong khoá, admin tìm các chỗ cần đọc trong bài đó: câu mẫu, tên hội thoại, tên người nói, các câu hội thoại.
- Nếu `detail` là một từ (từ đoán cách đọc), lấy **mọi từ** có `text === detail`.
- Nếu `detail` là cả câu hoặc tên người nói (câu thiếu pinyin), lấy **các từ chưa có pinyin** trong câu đó.
- Mã mục cho biết vị trí: bài, câu, số thứ tự của từ.

**Áp dụng.**
- Ghi đè pinyin của đúng từ ở đúng vị trí, bằng `setWord`. Từ đã đổi chữ thì bỏ qua.
- Lưu nháp sau mỗi đợt (`saveNow`).
- Mục cần xem nào có **mọi chỗ** đã được AI trả lời thì được đánh dấu đã xem.

**Nút.** "AI sửa pinyin (n chỗ)" đặt ở đầu phần "Cần xem", chỉ hiện khi có chỗ để sửa.
- Có thông báo tiến độ.
- Đang chạy mà rời trang thì trình duyệt hỏi lại. Nút dùng chung khung với `AiFillButton`.
- Xong thì hiện toast "Đã sửa pinyin n/m chỗ".

## 2. AI viết ghi chú ngữ pháp

**Gửi cho AI.** Yêu cầu mới có `kind: 'grammar_note'`, kèm:
- `point`: tên điểm ngữ pháp, tối đa 200 ký tự;
- `level`: cấp HSK của khoá hoặc `null`;
- `examples`: tối đa 6 câu `{ zh, vi }` lấy từ các bài có điểm này, mỗi câu tối đa 100 ký tự.

**AI trả về** `{ slug, word, pinyin, title, pattern, explanation, examples: [{ zh, vi }] }`.
- `slug` theo mẫu `^[a-z0-9]+(-[a-z0-9]+)*$`, dài tối đa 60 ký tự.
- `pinyin` không dấu, chữ thường, giống cách ghi chú hiện viết.
- Có từ 1 đến 4 ví dụ.
- Sai quy tắc thì cả câu trả lời bị coi là không dùng được.

**Tạo bản nháp (admin).**
- Tạo nội dung loại `grammar` từ câu trả lời của AI: `word`, `pinyin`, tiêu đề tiếng Việt, mẫu câu, giải thích tiếng Việt, ví dụ dạng `{ zh, translation: { vi } }`, `alsoShownOn: []`, `reference: null`.
- Nếu slug đã có thì thử thêm `-2`, rồi `-3`, tới `-5`. Hết cách thì báo lỗi cho điểm đó.
- Gắn slug vào mọi bài có điểm đó (giống "Gắn vào n bài"), lưu ngay và đánh dấu đã xem.

**Nút.**
- Mỗi dòng có "AI viết ghi chú".
- Đầu phần có "AI viết cả n ghi chú", chạy lần lượt từng điểm. Gặp lỗi lượt AI hoặc lỗi lưu thì dừng; các lỗi khác thì bỏ qua điểm đó.
- Mỗi điểm tốn một lượt AI. Khoá 40 điểm có thể vượt giới hạn 50 lượt mỗi ngày, nên nút ghi số lượt sẽ dùng.

**Sau khi tạo.**
- Ghi chú chỉ là bản nháp. Giáo viên mở, xem lại rồi gửi duyệt. Người học chỉ thấy khi ghi chú được xuất bản.
- Toast cuối cùng: "AI đã viết n ghi chú nháp. Mở mục Ngữ pháp để xem và gửi duyệt."

## Ràng buộc

- Hàm `ai-fill` phải deploy lại (`npx supabase functions deploy ai-fill --remote=xrsmarlsnlsdypqoegqz --yes`), và mỗi lần deploy phải được chủ dự án đồng ý. Không cần migration.
- Viết theo phong cách code của repo: nháy đơn, không dấu chấm phẩy. Chữ hiển thị trong admin đặt ở `admin/src/text.ts`.
- Phần phân tích yêu cầu và câu trả lời trong `supabase/functions/ai-fill/` viết bằng TypeScript thuần, để vitest kiểm thử được.

## Ngoài phạm vi

- Không xử lý "Từ … không có trong từ điển", "Thiếu bản dịch", "AI chỉ đọc phần đầu", câu hỏi và hội thoại.
- Không có chế độ AI tự gửi duyệt ghi chú.
- Không chạy ngầm trên máy chủ.

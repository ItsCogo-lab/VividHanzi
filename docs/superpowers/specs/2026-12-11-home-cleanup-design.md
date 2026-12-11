# Đợt A: Trang chủ gọn

Ngày: 2026-12-11 · Trạng thái: chờ duyệt · Lộ trình: `2026-12-11-learner-roadmap.md`

## Vì sao

Chủ dự án thấy trang chủ quá nhiều thông tin. `src/pages/DashboardPage.tsx` hiện có 8 khối: tiêu đề (streak + nút "Bắt đầu ôn"), Học tiếp, Hôm nay (lời nhắn + `CourseToday` + `DailyGoal`), Từ của ngày, 8 nút dạng bài tập, 4 ô số liệu, Bộ từ của tôi, tiến độ HSK. Người học mở app chỉ cần biết hôm nay học gì.

## Cách làm

Chọn: **bỏ khối khỏi trang chủ, không thêm trang mới.** Mọi khối bị bỏ đều đã có chỗ khác:
- 8 dạng bài tập: ô "Chọn dạng bài tập" ở trang Ôn tập.
- Số liệu và tiến độ HSK: trang Hồ sơ (4 ô số liệu, `HskLevelCard`) và trang Thống kê.
- Bộ từ của tôi: tab Học (`MyStudiesPage`) và mục "Đang học" ở Hồ sơ.

Không chọn: làm lại thành trang chủ kiểu bảng điều khiển mới. Cách đó tốn hơn mà không gọn hơn.

## Thay đổi

1. **Tiêu đề trang chủ:** giữ tên trang và streak. Bỏ nút "Bắt đầu ôn" và dòng mô tả.
2. **Học tiếp** (`ContinueCard`): giữ nguyên.
3. **Hôm nay:**
   - Bỏ lời nhắn (`getTodayMessage`).
   - Giữ `CourseToday` (lựa chọn ngày đầu, nút ôn khi có từ đến hạn, "đã học xong khoá") và `DailyGoal`.
4. **Từ của ngày** (`TodaysWord`): gọn lại còn một dòng trong một thẻ thấp. Chữ Hán cỡ vừa, pinyin, nghĩa đầu tiên. Cả dòng vẫn là link sang trang từ.
5. **Bỏ:** thẻ dạng bài tập, 4 ô số liệu, Bộ từ của tôi, tiến độ HSK, hàm `KindProgress`. Xoá các chuỗi i18n không còn ai dùng.
6. **Trang lộ trình khoá** (`CoursePage`): thêm `DailyGoal` vào thẻ đầu trang, dưới thanh tiến độ khoá.

## Ràng buộc

- Không đổi dữ liệu, tiến độ hay cách mở khoá bài.
- Dùng component và token sẵn có. Giao diện sáng và tối đều đúng. Mọi chuỗi trong `vi.ts` và `en.ts`.
- Sửa `DashboardPage.test.tsx`: bỏ test "8 dạng bài tập" và phần số liệu, giữ test mục tiêu ngày, Từ của ngày, Học tiếp. Thêm test mục tiêu ngày hiện trên trang khoá.

## Để người làm tự quyết

- Kiểu dáng chính xác của dòng Từ của ngày.
- Khi không có khoá nào được xuất bản thì trang chủ chỉ còn Hôm nay (mục tiêu ngày) và Từ của ngày. Chấp nhận được, vì tab Học vẫn có đủ đường vào.

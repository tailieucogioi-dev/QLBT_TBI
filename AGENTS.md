# QLBT_TBI - Quy tắc làm việc bắt buộc

Áp dụng cho mọi agent/chat làm việc trong repository này.

## Bắt đầu phiên làm việc

1. Đọc đầy đủ `AGENTS.md`, `CURRENT_WORK_HANDOFF_20260826.md` và `D:\ĐỘI TBI\LẬP TRÌNH\WORK_MASTER_CONTEXT.md`.
2. Kiểm tra `git status`, `git diff` và mã nguồn thực tế trước khi kết luận.
3. Không yêu cầu người dùng giải thích lại nội dung đã được ghi rõ, trừ khi tài liệu mâu thuẫn với code hoặc dữ liệu thực tế.
4. Trước khi sửa, diễn giải yêu cầu thành các tiêu chí nghiệm thu ngắn gọn. Với thay đổi nghiệp vụ hoặc phép tính, phải chờ người dùng xác nhận nếu cách hiểu có thể làm thay đổi kết quả.

## Giới hạn thay đổi

- Giữ nguyên logic tính toán, dữ liệu, cấu trúc sheet và luồng nghiệp vụ nếu người dùng không yêu cầu thay đổi.
- Chỉ sửa đúng phạm vi đã thống nhất; không tự bổ sung tính năng hoặc tái cấu trúc rộng.
- Không sửa module `KTPT_*`, `KH_Tau`, `Bo_Tri_PT` hoặc luồng Kế hoạch/Bố trí PT khi người dùng chưa yêu cầu tiếp tục.
- Không xóa, reset, checkout, ghi đè hoặc làm sạch các thay đổi hiện có. Worktree đang có nhiều thay đổi đã được người dùng kiểm thử nhưng chưa commit.
- Không chỉnh sửa Production, deployment, trigger, Script Properties hoặc dữ liệu thật nếu chưa được cho phép rõ ràng.
- Không chạy `clasp push`, `clasp deploy`, commit hoặc push GitHub nếu người dùng chưa yêu cầu rõ trong lượt hiện tại.

## Giao diện và báo cáo

- Khi sửa giao diện QLBT_TBI, phải dùng skill `design-qlbt-tbi-ui` và đọc tài liệu mẫu liên quan.
- Giữ phong cách hiện hành của app. Thông báo phải theo chuẩn chung và đổi ngay khi lựa chọn điều khiển thay đổi.
- Bảng dài phải giữ tiêu đề cột, cuộn phần dữ liệu, thường hiển thị khoảng 15-17 dòng trên desktop.
- Nếu tiêu đề cột rộng hơn dữ liệu, chia tiêu đề tối đa hai dòng và thu gọn cột theo dữ liệu thực tế.
- Thẻ tóm tắt phải gọn theo nội dung, tiêu đề/số liệu căn giữa; giải thích phụ chỉ hiện khi rê chuột hoặc focus bàn phím.

## Kiểm thử và bàn giao

- Chạy kiểm thử trực tiếp liên quan và các kiểm thử hồi quy có nguy cơ bị ảnh hưởng.
- Kiểm tra cú pháp và `git diff --check` trước khi báo hoàn thành.
- Không xem kiểm thử chuỗi đơn thuần là bằng chứng đủ cho logic nghiệp vụ; phải đối chiếu giá trị đại diện và luồng thực tế.
- Khi bàn giao, nêu: kết quả, file đã sửa, kiểm thử đã chạy, phần chưa làm và trạng thái `clasp`/GitHub/Production.
- Nếu người dùng báo test đạt, coi giao diện và nghiệp vụ đó là mốc đã chấp nhận; thay đổi sau không được làm thoái lui mốc này.

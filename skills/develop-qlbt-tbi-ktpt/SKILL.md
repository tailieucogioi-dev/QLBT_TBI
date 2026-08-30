---
name: develop-qlbt-tbi-ktpt
description: Develop, diagnose, test, document, hand off, and synchronize the QLBT_TBI Google Apps Script module for khai thac tau and bo tri phuong tien (KT_PT). Use when working in the QLBT_TBI repository on KTPT_*.js, KTPT_*.html, KH_Tau, Bo_Tri_PT, KTPT design documents, phased feature implementation, Apps Script client-server integration, clasp/GitHub synchronization, or KT_PT test feedback from screenshots and Google Sheets.
---

# Develop QLBT TBI KTPT

Tiếp tục dự án KT_PT theo đúng trạng thái đã được người dùng xác nhận. Ưu tiên giữ lịch sử dữ liệu, kiểm thử theo tầng và bàn giao rõ ràng hơn tốc độ thêm chức năng.

## Bắt đầu mỗi lượt

1. Xác định repository root bằng `.clasp.json`, `appsscript.json` và `KTPT_Config.js`.
2. Đọc toàn bộ `AGENT_HANDOFF_KTPT.md` nếu có.
3. Đọc các mục liên quan trong `THIET_KE_KHAI_THAC_TAU_BO_TRI_PT.md`; dùng `rg` tìm giai đoạn, chức năng và cập nhật test mới nhất.
4. Chạy `git status --short`, xem branch/remote và bảo toàn mọi thay đổi không thuộc KT_PT.
5. Xác định mốc gần nhất đã được người dùng test đạt. Không làm lại hoặc refactor mốc đó nếu không cần cho yêu cầu hiện tại.
6. Chỉ xuất hoặc sửa code khi người dùng đã đồng ý. Với yêu cầu phân tích/test, chỉ đọc và chẩn đoán.

Đọc [references/project-workflow.md](references/project-workflow.md) khi cần schema, bất biến nghiệp vụ, thứ tự giai đoạn hoặc danh sách file phải đồng bộ.

## Triển khai theo giai đoạn

1. Làm từng giai đoạn phụ thuộc: nền dữ liệu → nhập/sửa/điều chỉnh → import → báo cáo nền → năng suất → hồi quy.
2. Chia mốc đủ nhỏ để người dùng test trên Apps Script/Google Sheet trước khi xây giai đoạn phụ thuộc tiếp theo.
3. Giữ module mới trong `KTPT_*`; không thay đổi logic sửa chữa cũ nếu không thật sự cần.
4. Dùng service server cho đọc/ghi; giao diện không truy cập sheet trực tiếp.
5. Đặt hàm server mà client gọi ở phạm vi global với prefix `KTPT_`.
6. Khi file có nhiều override lịch sử, xác định khai báo sau cùng đang có hiệu lực trước khi sửa. Không dọn toàn bộ override trong lúc nghiệp vụ đang test nếu chưa có hồi quy đầy đủ.

## Giữ đúng nghiệp vụ dữ liệu

- `Cập nhật kế hoạch`: giữ một `Ma_CC` cho cùng lần tàu cập cầu; không thêm dòng `KH_Tau`; chỉ thêm/cập nhật bố trí khi khoảng kế hoạch thay đổi.
- `Sửa kế hoạch`: cập nhật tại chỗ dòng nhập sai; không tạo dòng mới.
- `Điều chỉnh PT`: cắt dòng cũ tại thời điểm điều chỉnh, đặt `HET_HIEU_LUC`, tạo dòng `DIEU_CHINH` mới và giữ `Ma_BT_Goc`.
- `Hủy`: đặt `Trang_Thai_Dong = HUY`; không xóa vật lý lịch sử.
- Chuyển PT: xử lý cả nơi đi và nơi nhận, liên kết hai chiều bằng `Ma_BT_Lien_Quan`.
- Báo cáo bỏ qua `HUY`, vẫn tính khoảng lịch sử đã cắt của `HET_HIEU_LUC`, và chỉ dùng `PHAN_CONG`/`DIEU_CHINH` cho giờ bố trí thực tế.
- PT chọn tự động phải đang hoạt động tại thời điểm lập kế hoạch; vẫn cho nhập bổ sung PT đang sửa chữa dự kiến hoàn thành trước khi bố trí.
- Không cộng TAN và TEU trong cùng chỉ tiêu năng suất.

## Kiểm thử theo tầng

Không tuyên bố “đã khắc phục” chỉ từ một tầng thấp hơn.

1. **Cú pháp:** chạy `node --check` cho service và biên dịch phần `<script>` trong HTML.
2. **Logic cục bộ:** chạy test Node bằng dữ liệu mô phỏng.
3. **Hợp đồng client-server:** kiểm tra mọi tên hàm client gọi tồn tại global trên server.
4. **Phạm vi clasp:** chạy `clasp.cmd status`; bảo đảm `tests`, tài liệu và skill không nằm trong danh sách push.
5. **Đồng bộ:** cập nhật cùng lúc HTML và toàn bộ service liên quan. GitHub push không đồng nghĩa Apps Script đã được push/deploy.
6. **Tích hợp Apps Script:** tải lại `/dev` bằng `Ctrl+F5`; kiểm tra `serverVersion`/`serverCapabilities` trước khi test nghiệp vụ.
7. **Dữ liệu thật:** đối chiếu số dòng và giá trị trong `KH_Tau`, `Bo_Tri_PT`; xác nhận có/không phát sinh dòng đúng loại thao tác.

Chạy [scripts/check_ktpt.ps1](scripts/check_ktpt.ps1) để thực hiện các kiểm tra local chuẩn. Nếu chưa test trực tiếp Apps Script/Google Sheet, phải ghi rõ giới hạn đó trong kết quả.

## Xử lý phản hồi test

1. Đọc ảnh và thông báo lỗi chính xác; phân biệt lỗi giao diện, server, dữ liệu sheet và deployment.
2. Tái hiện đường gọi từ control HTML → tên hàm server → service → sheet/helper.
3. Kiểm tra phiên bản client/server trước khi sửa logic nghiệp vụ.
4. Sửa nguyên nhân gốc và bổ sung test có khả năng phát hiện đúng loại lỗi đó.
5. Hướng dẫn test bằng dữ liệu đầu vào, thao tác, kết quả UI và biến đổi sheet mong đợi.
6. Không dùng kết quả mock/unit để đại diện cho kết quả tích hợp hoặc production.

## Cập nhật tài liệu và bàn giao

Sau mỗi mốc:

1. Thêm mục ngày tháng vào `THIET_KE_KHAI_THAC_TAU_BO_TRI_PT.md` gồm phản hồi test, nguyên nhân, thay đổi, kết quả kiểm tra và giới hạn chưa test.
2. Cập nhật `AGENT_HANDOFF_KTPT.md` khi trạng thái, commit, lỗi tích hợp hoặc bước tiếp theo thay đổi đáng kể.
3. Khi commit, stage rõ từng file KT_PT; không gom thay đổi không liên quan.
4. Sau GitHub push, xác nhận hash local trùng `origin/main`; nói rõ Apps Script đã hay chưa được đồng bộ.

## Điều kiện hoàn thành

Chỉ đánh dấu một giai đoạn hoàn thành khi:

- Code và test local đạt.
- Client và server cùng phiên bản.
- Người dùng test nghiệp vụ trên Apps Script/Google Sheet đạt.
- Tài liệu thiết kế đã cập nhật.
- Không còn công việc bắt buộc của giai đoạn đó.

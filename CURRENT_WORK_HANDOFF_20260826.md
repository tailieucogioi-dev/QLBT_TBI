# QLBT_TBI - Bàn giao trạng thái hiện tại

Cập nhật: 26/08/2026
Workspace bắt buộc: `D:\ĐỘI TBI\LẬP TRÌNH\Codex\03-08-2026(524)`
Repository: `https://github.com/tailieucogioi-dev/QLBT_TBI.git`
Nhánh hiện tại: `main`
Commit gần nhất trước các thay đổi đang làm: `b516e6f feat: add backup controller and recovery drill`

## 1. Cảnh báo trạng thái Git

Worktree hiện có nhiều thay đổi đã được người dùng kiểm thử nhưng chưa commit, gồm các phần lưu trữ theo năm, nhật ký hoạt động, Checklist, báo cáo giờ hoạt động, backup controller và kiểm thử.

Không được:

- tạo chat mới từ một worktree sạch ở commit cũ rồi coi đó là bản hiện tại;
- reset/checkout/xóa các file chưa theo dõi;
- ghi đè thay đổi hiện có bằng `clasp pull`;
- tự commit, push GitHub hoặc `clasp push`.

Chat mới phải làm việc trực tiếp trong workspace nêu trên và đọc `git diff` trước khi sửa.

## 2. Kiến trúc và môi trường

- App: Google Apps Script Web App dùng Google Sheets làm dữ liệu.
- Google Sheet Production: `QLBT_TBI`.
- Apps Script Production: `Module_SC_TB`, container-bound với file Production.
- Account A giữ Production; Account B giữ Backup/Recovery độc lập.
- Cấu hình an toàn dùng ba Script Properties bắt buộc:
  - `QLBT_ENVIRONMENT`
  - `QLBT_DATA_SPREADSHEET_ID`
  - `QLBT_EXPECTED_SCRIPT_ID`
- Production đã được người dùng cấu hình ba thuộc tính và đăng nhập hoạt động trở lại.
- Mốc Production gần nhất được người dùng nhắc đến là version 529. Phải kiểm tra lại Apps Script thực tế trước mọi lần triển khai; không được giả định HEAD local đã ở Production.
- Backup Controller và Recovery account B đã hoàn thành kiểm thử giai đoạn 3C/3D. Xem `DR_RUNBOOK_3C_3D_20260823.md`.

## 3. Nguyên tắc phiên đăng nhập đã chốt

- Một Mã NV có thể đăng nhập ở nhiều thiết bị, nhưng lần đăng nhập mới nhất là phiên hiện hành; phiên cũ bị thoát.
- Hai Mã NV khác nhau không được xung đột phiên.
- Chủ động đăng xuất không được hiện thông báo `Phiên làm việc đã hết hạn`.
- Không bắt buộc email và không phát sinh cột/sheet chỉ để đăng nhập.
- Server vẫn phải kiểm tra phiên và vai trò cho API được bảo vệ.

## 4. Lưu trữ theo năm đã thống nhất

Chỉ lưu trữ theo năm cho 5 sheet:

1. `NK_SC`
2. `LS_GIO_HD`
3. `LS_CV_SC`
4. `LS_GH`
5. `LS_AUDIT_LOG`

Quy tắc:

- Dữ liệu năm hiện tại giữ nguyên trong sheet chính.
- Dữ liệu năm đã kết thúc chuyển sang `TênSheet_Năm`, ví dụ `LS_GIO_HD_2025`.
- Báo cáo/tính toán có liên quan năm trước phải đọc kết hợp sheet chính và sheet lưu trữ năm.
- `KH_Tau` và `Bo_Tri_PT` chưa đưa vào lưu trữ.
- Kho lưu trữ sâu là tùy chọn và không đồng nghĩa backup toàn bộ file.

## 5. Menu Checklist và chức năng đã chốt

Menu `Checklist` gồm:

1. `Auto Checklist & Thiếu giờ HĐ`
2. `Quản lý File Checklist`
3. `Báo cáo Checklist hằng ngày`

Nguồn dữ liệu là 8 file Checklist đã cấu hình. Báo cáo bất thường không tạo sheet lưu dữ liệu riêng.

### 5.1 Báo cáo bất thường Checklist

- Chỉ kiểm tra câu trả lời từ cột H đến cột cuối của 8 file Checklist.
- Câu trả lời khác `Bình thường` được tính bất thường.
- Ô trả lời trống cũng được tính bất thường.
- Chọn khoảng `Từ ngày` - `Đến ngày`; không cho chọn ngày tương lai.
- Thẻ chỉ xuất hiện cùng báo cáo tương ứng.
- Nhấn Mã PT để xem đầy đủ câu hỏi và câu trả lời bất thường.
- Có xuất file báo cáo.
- Bảng màn hình hiện khoảng 17 dòng và dùng thanh cuộn; tiêu đề cột giữ cố định.

### 5.2 Báo cáo giờ hoạt động PT

- Chỉ số giờ HĐ lấy hoàn toàn từ 8 file Checklist, không dựa vào việc có/không có bản ghi trong `LS_GIO_HD`.
- Một ngày có thể có 1-4 lượt Checklist; mốc dùng cho ngày là Checklist hợp lệ sớm nhất từ 06:00 trở đi.
- Một kỳ giờ HĐ dùng chỉ số đầu và chỉ số cuối theo mốc 06:00.
- Nếu thiếu mốc ngày liền trước, dùng mốc hợp lệ gần nhất trước đó; `Ngày báo cáo (theo chỉ số đầu)` phải theo ngày của chỉ số đầu thực tế.
- Một kỳ được tính là một kỳ báo cáo dù mốc đầu phải lùi về ngày cũ hơn.
- Trên 25 giờ phải cảnh báo và tô màu; đồng hồ giảm/reset hoặc thiếu mốc phải đưa vào nhóm cần xác nhận.
- Báo cáo một ngày: mỗi hàng là một PT với chi tiết hai mốc và số giờ.
- Báo cáo nhiều ngày: màn hình mỗi PT một hàng, tổng hợp số ngày có/thiếu dữ liệu và tổng giờ; nhấn Mã PT để xem chi tiết từng ngày.
- Màn hình vẫn sắp PT theo nhóm nhưng không hiển thị cột `Nhóm PT` và không có dòng tiêu đề/tổng nhóm.
- File Excel giờ HĐ có 2 sheet:
  - `Tổng hợp theo PT`: chia khu vực theo nhóm, PT theo mã, có dòng tổng nhóm.
  - `Giờ HĐ theo ngày`: PT nằm theo cột, tiêu đề nhóm gộp ô phía trên, ngày nằm theo hàng.
- Tên file: `BC_Giờ PT_<thời gian báo cáo>.xlsx`.
- Không thay đổi cấu trúc xuất Excel chỉ vì thu gọn bảng trên màn hình.

## 6. Chuẩn giao diện đã được người dùng test đạt

- Bộ lọc ngày và nút thao tác cân bằng chiều cao.
- Nút `Xem báo cáo` mở hai lựa chọn; chọn loại nào mới tải/hiện nội dung loại đó.
- Ghi chú nghiệp vụ dưới bộ lọc phải đổi ngay khi chọn loại báo cáo, không chờ request tải xong.
- Các thẻ tóm tắt gọn theo tiêu đề/số liệu, không kéo rộng toàn hàng.
- Tiêu đề và số liệu trong thẻ căn giữa.
- Giải thích phụ của thẻ không chiếm chiều cao; chỉ hiện khi rê chuột hoặc focus bằng bàn phím.
- Nếu tiêu đề cột dài hơn dữ liệu, chia tiêu đề tối đa hai dòng và giảm bề rộng cột.
- Báo cáo Checklist và giờ HĐ hiển thị khoảng 17 dòng, sau đó cuộn dữ liệu; tiêu đề cột không bị cuốn theo.
- Các quy tắc này đã được bổ sung vào skill `design-qlbt-tbi-ui` tại `C:\Users\LENOVO\.codex\skills\design-qlbt-tbi-ui`.

## 7. Các phần khác đã hoàn thiện gần đây

- Nâng cấp bảo mật phiên, phân quyền server, giao dịch ứng dụng/rollback, kiểm tra mã bản ghi trước cập nhật, xác nhận thay đồng hồ và bộ kiểm thử hồi quy.
- Báo cáo hiệu suất tổng hợp, phân tích tuổi PT, phân tích bảo trì, lỗi lặp lại và tổng quan/phân tích hư hỏng đã được người dùng kiểm thử qua nhiều vòng.
- Phương tiện `Chuyển đơn vị` hoặc `Thanh lý` không được đưa vào báo cáo hiệu suất hiện hành.
- Dashboard có thẻ tàu đang khai thác; phần Kế hoạch/Bố trí PT sẽ tiếp tục phát triển sau.
- Menu Hệ thống chứa `Lưu trữ & Bảo trì`, `Nhật ký hoạt động`, `Xóa Cache dữ liệu & Cấu hình phiên` và các công cụ quản trị liên quan.

## 8. Phạm vi đang tạm hoãn

- Không chỉnh module Kế hoạch khai thác/Bố trí PT (`KTPT_*`) nếu người dùng chưa yêu cầu quay lại.
- Không tự thay đổi công thức năng suất, logic TDR, KH_Tau hoặc Bo_Tri_PT.
- Không tiếp tục thay đổi tiêu đề cố định của các màn hình khác cho đến khi có yêu cầu mới.

## 9. File đang thay đổi tại thời điểm bàn giao

Theo `git status` ngày 26/08/2026:

- Đã sửa: `ArchivingSettings.html`, `AuditLogReport.html`, `Auth_Session.js`, `ChecklistImportManager.html`, `Checklist_Service.js`, `Code.js`, `EquipmentHoursReport.html`, `Reports_Service.js`, `WebAppUI.html`, `dr/backup-controller/Code.gs`, một số file test.
- Chưa theo dõi: `ChecklistAbnormalReport.html`, các test mới, `skills/`, các file mẫu Excel, `outputs/`, `tmp/` và tài liệu/hồ sơ mới.
- Các file mẫu, output và tmp có thể là tài sản của người dùng hoặc kết quả kiểm thử. Không xóa nếu chưa được cho phép.

Phải chạy lại `git status` vì danh sách có thể thay đổi sau thời điểm ghi tài liệu này.

## 10. Quy trình bắt buộc cho chat mới

Trước khi viết code, chat mới phải báo lại:

1. Hiểu kiến trúc và môi trường nào đang được sửa.
2. Hiểu logic nghiệp vụ liên quan.
3. Tiêu chí nghiệm thu cụ thể của yêu cầu mới.
4. Những file dự kiến bị ảnh hưởng.
5. Những gì sẽ không thay đổi.
6. Kế hoạch kiểm thử.

Nếu có điểm chưa rõ có thể ảnh hưởng kết quả, phải hỏi trước khi sửa. Với chỉnh sửa giao diện nhỏ đã rõ và không đổi nghiệp vụ, có thể thực hiện sau khi diễn giải tiêu chí.

## 11. Trạng thái đồng bộ

- Hồ sơ này không đồng nghĩa code đã commit hoặc đồng bộ GitHub.
- Không có `clasp push` trong bước tạo hồ sơ bàn giao.
- Production không được thay đổi trong bước tạo hồ sơ bàn giao.

## 12. Mốc kiểm thử khi bàn giao

Đã chạy ngày 26/08/2026:

- 32/32 bộ test Node chạy độc lập: đạt.
- `ktpt_pdf_actual.test.js` và `ktpt_pdf_batch.test.js` là harness yêu cầu JSON truyền qua stdin, không phải test độc lập; khi chạy toàn bộ không có đầu vào sẽ báo `Unexpected end of JSON input`. Không coi đây là lỗi hồi quy.
- Kiểm tra cú pháp toàn bộ file JavaScript gốc: đạt, không có file lỗi.
- Kiểm tra skill `design-qlbt-tbi-ui` bản đang cài và bản lưu trong repository: hợp lệ.
- `git diff --check`: đạt; chỉ có cảnh báo chuyển LF/CRLF của Git trên Windows, không có lỗi nội dung.

Các test Apps Script/Google Sheet thật vẫn cần người dùng thực hiện trên bản phù hợp sau khi có đồng bộ được phê duyệt. Kết quả local không tự động cho phép triển khai Production.

## 13. Cập nhật cắt tách KT_PT ngày 30/08/2026

- QLBT_TBI online và local đã đối chiếu khớp `54/54` file; project online có `0` file `KTPT_*`.
- Thư mục QLBT_TBI không còn 12 file `KTPT_*.js/html`.
- App và test KTPT đã dời sang `D:\ĐỘI TBI\LẬP TRÌNH\Codex\KTPT_STANDALONE`, ngang cấp với repository QLBT_TBI.
- Dữ liệu đã chuyển sang file `KTPT_STANDALONE`; 7 sheet do KT_PT sở hữu đã được xóa khỏi QLBT_TBI sau khi đối chiếu file đích và xác nhận `QLBT_TBI_BACKUP_LATEST` còn tồn tại: `KH_Tau`, `Bo_Tri_PT`, `DM_Cau_Cang`, `DM_Loai_Hang_Hoa`, `DM_Loai_Bo_Tri`, `DM_Nhom_PT_KT`, `KTPT_Xac_Nhan_KTPT`.
- Các sheet tham chiếu dùng chung vẫn giữ trong QLBT_TBI: `DM_PT`, `DM_NV`, `DM_HU_HONG`, `NK_SC`.
- Trigger QLBT_TBI đã kiểm tra trực tiếp và không còn handler KTPT; smoke test `@HEAD` vẫn mở được màn hình đăng nhập sau khi xóa sheet.
- Không chạy `clasp push`, không deploy và không thay đổi Production Apps Script trong bước cắt dữ liệu này.

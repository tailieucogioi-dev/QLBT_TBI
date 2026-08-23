# Báo cáo audit QLBT_TBI và Module_SC_TB

Ngày audit: 23/08/2026

Phạm vi: Google Sheet `QLBT_TBI`, Apps Script container-bound `Module_SC_TB`, mã nguồn Git và môi trường phục hồi thử nghiệm trên tài khoản B.
Nguyên tắc: không thay đổi Production trong quá trình audit.

## 1. Kết luận điều hành

Môi trường Test trên tài khoản B đã phục hồi được phần cốt lõi của ứng dụng:

- Mở Web App và đăng nhập thành công.
- Dashboard và nhóm báo cáo chỉ đọc tải thành công.
- Tạo phiếu sửa chữa Test, đọc lại đúng dữ liệu và kết thúc đúng phiếu.
- Google Sheet Test có đủ 21 sheet đang sử dụng.
- Apps Script container-bound tồn tại trong bản Test và có thể triển khai thành Web App mới.

Tuy nhiên, bản Test hiện mới đạt mức **phục hồi thủ công các nghiệp vụ chính**, chưa đạt mức **Disaster Recovery hoàn chỉnh**. Bằng chứng quan trọng:

- Bản Test có **0 installable trigger**.
- Script Properties không được khôi phục đầy đủ; hiện chỉ có các khóa phát sinh trong quá trình chạy Test.
- Deployment không đi theo bản copy; phải cấp quyền và triển khai Web App mới.
- Mã nguồn vẫn dùng `SPREADSHEET_ID` hard-code, nên phải đổi thủ công trước khi chạy bản phục hồi.
- Tám file Checklist ngoài `QLBT_TBI` vẫn là phụ thuộc bên ngoài bằng ID cố định.

Không nên coi thao tác “Sao chép QLBT_TBI” là backup đầy đủ của toàn hệ thống.

## 2. Những nội dung đã xác nhận

### Production

- Google Sheet Production: `QLBT_TBI`.
- Apps Script: `Module_SC_TB`, loại container-bound.
- Production đang giữ deployment phiên bản 529.
- Source phiên bản 528 đã được lưu riêng tại branch `codex/production-v528-baseline`, commit `da122f609eae05c93bfbbe18491cc40f71b799a0`, tag `apps-script-production-v528`.
- Không push, deploy, sửa dữ liệu hoặc thay đổi trigger Production trong audit này.

### Môi trường Test tài khoản B

- Google Sheet Test: `QLBT_TBI_TEST_DATA_CURRENT_20260823`.
- Sheet ID: `1Tv4urk2GP0FjIxZiWG82j91Y7d_zCFP5qjC_XsvyLIc`.
- Apps Script Test ID: `1OXQmayE_gHNBU58s5gdWT6WzHGuYtxT8D0kSqSwKOaeB0t4apPPmnZ3w`.
- Web App Test: phiên bản 3, thực thi bằng tài khoản B, quyền truy cập `Bất kỳ ai`.
- Có nhãn rõ `MÔI TRƯỜNG TEST — KHÔNG PHẢI PRODUCTION`.
- Phiếu smoke test: `CD260823-001`, PT `CP02`, đã tạo, đọc lại và kết thúc thành công; nội dung có dấu `TEST_AUDIT_20260823`.

### Cấu trúc dữ liệu Test

Đã nhìn thấy 21 sheet:

`NK_SC`, `NK_SC_2025`, `LS_GIO_HD_2025`, `LS_CV_SC_2025`, `LS_GH_2025`, `LS_GH`, `LS_CV_SC`, `DM_NV`, `PHAN_CONG_PT`, `DM_HU_HONG`, `DM_PT`, `LS_AUDIT_LOG`, `CONFIG_CHECKLIST`, `LS_GIO_HD`, `KH_Tau`, `Bo_Tri_PT`, `DM_Cau_Cang`, `DM_Loai_Hang_Hoa`, `DM_Loai_Bo_Tri`, `DM_Nhom_PT_KT`, `KTPT_Xac_Nhan_KTPT`.

### Mã nguồn và kiểm thử

- 27/27 bộ test thông thường đạt.
- Hai harness PDF cần dữ liệu JSON truyền qua stdin, nên không tính là test thông thường bị lỗi.
- Toàn bộ 26 file JavaScript gốc đạt kiểm tra cú pháp.
- `git diff --check` đạt.
- Gateway RPC có session token và allowlist.
- Các luồng sửa chữa chính đã có transaction, lock, snapshot/rollback và đối chiếu mã khóa trước khi cập nhật.

## 3. Điểm mạnh

1. Dữ liệu và mã nguồn đủ để khôi phục nhanh phần nghiệp vụ chính.
2. Có mốc Git riêng cho Production 528, giảm rủi ro mất phiên bản đang vận hành.
3. Các chức năng quan trọng ngoài KT_PT có kiểm tra phiên và vai trò phía server.
4. Các giao dịch sửa chữa chính đã có rollback khi một bước ghi thất bại.
5. Các hàm cập nhật quan trọng đã ưu tiên khóa nghiệp vụ thay vì chỉ tin số dòng.
6. Có test tự động cho đăng nhập, an toàn dữ liệu, báo cáo, KPI, hư hỏng lặp lại và KT_PT.
7. Bản Test tách dữ liệu và deployment khỏi Production; smoke test không tác động tài khoản A.

## 4. Rủi ro ưu tiên cao

### A. Spreadsheet ID Production đang hard-code

`Code.js` đang khai báo trực tiếp ID Production. Khi tạo bản recovery, nếu quên đổi ID trước khi chạy, Apps Script có thể đọc/ghi nhầm Production.

Đề xuất: gom cấu hình môi trường vào một cơ chế duy nhất, ưu tiên nhận diện spreadsheet container hoặc Script Property bắt buộc; Web App phải từ chối chạy nếu môi trường và Spreadsheet ID không khớp.

### B. Trigger không đi theo bản sao

Môi trường Test hiện có 0 trigger. Các chức năng sau sẽ không tự chạy sau recovery nếu chưa cài lại:

- Import giờ hoạt động từ Checklist.
- Email hằng ngày, hằng tuần, hằng tháng.
- Lưu trữ dữ liệu cũ.
- Quét xác nhận thời gian tàu/bố trí PT.

Đề xuất: tạo inventory và một hàm cài trigger có kiểm tra trùng, nhưng chỉ chạy khi người quản lý chủ động xác nhận.

### C. Script Properties không được phục hồi đầy đủ

Các cấu hình sau có thể mất hoặc trở về mặc định:

- Email người nhận và trạng thái bật/tắt email.
- Timeout phiên đăng nhập.
- Hệ số tuổi PT và ngưỡng chuyển đổi sửa chữa.
- Deep Archive spreadsheet ID.
- Checklist checkpoints và các trường hợp chờ xác nhận đồng hồ.
- Mốc KPI, benchmark và trạng thái vận hành gần nhất.

Đề xuất: phân loại property thành `CONFIG`, `RUNTIME`, `SESSION`, `CACHE`; chỉ backup/restore `CONFIG` và các mốc nghiệp vụ cần thiết, không backup token phiên đăng nhập.

### D. Phụ thuộc vào tám file Checklist bên ngoài

`Checklist_Service.js` đang có tám Spreadsheet ID cố định làm fallback. Nếu tài khoản A mất quyền hoặc tài khoản B không được chia sẻ các file này, auto-import sẽ hỏng dù `QLBT_TBI` đã phục hồi.

Đề xuất: lập inventory tám file, xác nhận chủ sở hữu/quyền của B và đưa cấu hình nguồn vào metadata backup. Không sao chép cứng các file nếu chưa thống nhất trách nhiệm dữ liệu.

### E. KT_PT còn nhiều định nghĩa hàm trùng và một số hàm ghi chưa tự kiểm tra vai trò

Audit tĩnh phát hiện các hàm trùng trong `KTPT_ImportService.js` và `KTPT_PlanService.js`. Trong Apps Script, định nghĩa sau có thể ghi đè định nghĩa trước, làm khó xác định logic thực sự đang chạy. Một số endpoint ghi KT_PT dựa vào gateway token nhưng chưa tự kiểm tra vai trò ngay trong hàm.

Đề xuất: xử lý riêng khi quay lại phát triển Kế hoạch/Bố trí; trước mắt không sửa để tránh ảnh hưởng logic đang tạm ngưng.

## 5. Rủi ro mức trung bình

1. Deployment metadata Production chưa được xuất thành file có cấu trúc.
2. Danh sách trigger thực tế do tài khoản A sở hữu chưa được chốt; trang trigger của tài khoản B không thể đại diện cho A.
3. Properties Production chưa có inventory theo tên và mục đích.
4. Chưa có backup controller, retention, verify log và cảnh báo thất bại.
5. Chưa có runbook khôi phục theo từng trường hợp: hỏng dữ liệu, mất file, mất tài khoản A.
6. Nhãn Test và Spreadsheet ID Test đang là chỉnh sửa thủ công trên project Test, chưa có cơ chế tạo môi trường lặp lại tự động.
7. Production thực tế đang chạy version 529. Source đã được đồng bộ GitHub trước khi triển khai và đã được đánh dấu bằng tag `apps-script-production-v529` tại commit `953a2998db4f8d0465a5289cb13fdcab416fe946`.

## 6. Các chức năng chưa được chứng minh trong DR Test hiện tại

- Email tự động theo lịch.
- Auto-import từ tám file Checklist.
- Deep Archive và phục hồi dữ liệu lưu trữ sâu.
- Quét xác nhận KT_PT theo giờ.
- Khôi phục Script Properties từ Production.
- Khôi phục trigger của tài khoản A.
- Tạo snapshot tự động, retention và cảnh báo backup lỗi.

## 7. Lộ trình đề xuất để thống nhất trước khi viết mã

### Giai đoạn 3A — Chốt inventory Production, chỉ đọc

1. Xuất danh sách trigger của tài khoản A.
2. Xuất tên các Script Properties Production, che giá trị nhạy cảm.
3. Lưu deployment metadata Production.
4. Xác nhận quyền của tài khoản B với tám file Checklist và Deep Archive nếu có.

### Giai đoạn 3B — Thiết kế cấu hình môi trường an toàn

1. Loại bỏ nguy cơ quên đổi `SPREADSHEET_ID` khi recovery.
2. Thêm `ENVIRONMENT=PRODUCTION|TEST|RECOVERY`.
3. Web App tự kiểm tra môi trường trước mọi thao tác ghi.
4. Giữ nguyên công thức và logic nghiệp vụ.

### Giai đoạn 3C — Backup Controller trên tài khoản B

1. Snapshot full file QLBT_TBI.
2. Verify sheet, header, dữ liệu và công thức chính.
3. Export source Apps Script độc lập.
4. Export metadata, trigger inventory và cấu hình được phép backup.
5. Retention 6 giờ/7 ngày, daily/30 ngày, weekly/12 tuần.
6. Ghi log và gửi cảnh báo khi thất bại.

### Giai đoạn 3D — Recovery automation và DR test lần hai

1. Tạo bản Recovery Test mới từ snapshot gần nhất.
2. Khôi phục cấu hình được phép.
3. Cài trigger có kiểm soát.
4. Deploy Web App mới.
5. Smoke test nghiệp vụ chính, email thử và Checklist thử.
6. Lập biên bản PASS/FAIL.

## 8. Trạng thái tại thời điểm audit ban đầu

- Production: không thay đổi.
- Môi trường Test: hoạt động và đã có một phiếu Test hoàn thành.
- Khả năng phục hồi nghiệp vụ thủ công: đạt.
- Khả năng phục hồi tự động toàn hệ thống tại thời điểm này: chưa đạt.
- Bước tiếp theo tại thời điểm này: Giai đoạn 3A, chỉ đọc inventory Production.

## 9. Cập nhật inventory giai đoạn 3A

Đã thực hiện inventory chỉ đọc và lưu chi tiết tại `PRODUCTION_INVENTORY_3A_20260823.md`.

- Production có 47 Script Properties; email đang bật, có 1 người nhận, cấu hình tuổi PT/KPI/timeout/ngưỡng chuyển đổi đều tồn tại.
- Không có `DEEP_ARCHIVE_SS_ID`.
- Có 9 trigger; `KTPT_scanPendingConfirmations` xuất hiện 4 lần thay vì 2 lần theo thiết kế.
- Tài khoản B đã mở được đủ 8/8 file Checklist; hai nguồn `LB403` và `LB01` đã được chia sẻ bổ sung và kiểm tra đạt.
- Hai ảnh từ tài khoản A xác nhận deployment Production chính là version 529, thực thi bằng `tailieucogioi@gmail.com`, quyền truy cập `Bất kỳ ai`.

## 10. Kết quả giai đoạn 3B — cấu hình môi trường an toàn

- `Code.js` không còn dùng Spreadsheet ID vận hành hard-code; ID dữ liệu được lấy từ Script Properties bắt buộc.
- Ba khóa cấu hình: `QLBT_ENVIRONMENT`, `QLBT_DATA_SPREADSHEET_ID`, `QLBT_EXPECTED_SCRIPT_ID`.
- Web App kiểm tra Script ID, Spreadsheet ID và loại môi trường ngay khi nạp mã. Cấu hình thiếu, sai project hoặc Test/Recovery trỏ vào Production đều bị dừng theo nguyên tắc fail-closed.
- Production ID chỉ còn là chốt đối chiếu an toàn; không được dùng làm ID vận hành cho Test/Recovery.
- Chẩn đoán hệ thống trả thêm trạng thái môi trường ở dạng an toàn, không trả ID dữ liệu ra giao diện.
- Đã thêm regression `tests/environment_config_stage3b.test.js`; toàn bộ 28/28 bộ test thường và kiểm tra cú pháp JavaScript gốc đạt tại local.
- Dự án Test đã cấu hình ba Script Properties, cập nhật cùng deployment hiện có lên version 3. Đường dẫn Web App Test và deployment ID không đổi.
- Smoke test version 3 đạt: trang đăng nhập tải thành công và hiện nhãn `MÔI TRƯỜNG TEST — KHÔNG PHẢI PRODUCTION`.
- Production không được mở để chỉnh sửa, không thay đổi Script Properties, trigger, dữ liệu hoặc deployment trong giai đoạn 3B.
- Giới hạn còn lại: người dùng cần đăng nhập Test và chạy `Kiểm tra nhanh tình trạng hệ thống` để xác nhận trường môi trường trong chẩn đoán tích hợp.

## 11. Kết quả cuối giai đoạn 3C–3D

- Giai đoạn 3B đã được người dùng nghiệm thu đạt trước khi bắt đầu 3C.
- Backup Controller độc lập trên tài khoản B đã tạo snapshot Production đầu tiên, xác minh thành công và có đúng một lịch chạy mỗi 6 giờ.
- Chính sách lưu giữ đã được cài: snapshot 6 giờ/7 ngày, daily/30 ngày, weekly/12 tuần.
- Đã tạo Recovery mới từ snapshot, khôi phục source ứng dụng, triển khai Web App version 3 và đăng nhập Dashboard thành công.
- Recovery có đúng hai trigger KT_PT; email, auto-import Checklist và archive tự động không được bật.
- Kiểm tra quyền/định dạng nguồn Checklist đạt 8/8.
- Production version 529, dữ liệu, Script Properties, trigger và deployment không bị thay đổi.
- Kết luận cập nhật: khả năng backup tự động và phục hồi có kiểm soát đã đạt trong phạm vi 3C–3D; chuyển đổi Production thật vẫn phải thực hiện theo runbook và phê duyệt riêng.

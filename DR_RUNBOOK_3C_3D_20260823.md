# Runbook 3C–3D — Backup và Recovery QLBT_TBI

## Nguyên tắc

- Production chỉ được đọc và sao chép; không sửa dữ liệu, source, trigger, property hoặc deployment.
- Backup Controller là Apps Script độc lập do tài khoản B sở hữu.
- Recovery dùng mã nguồn từ bản Test đã có bảo vệ môi trường 3B, sau đó thay dữ liệu bằng snapshot Production đã xác minh.
- Email, auto-import Checklist và lưu trữ tự động trong Recovery mặc định tắt.

## Backup 3C

1. Backup mỗi 6 giờ, giữ 7 ngày.
2. Bản daily giữ 30 ngày.
3. Bản weekly giữ 12 tuần.
4. Mỗi lần backup so sánh số sheet, tên sheet, số dòng/cột, hash header và số ô công thức.
5. Kiểm tra riêng các cột khóa của 7 sheet lõi.
6. Lưu metadata JSON, log Google Sheet và gửi email khi thất bại.
7. Source ưu tiên export qua Apps Script API; nếu API chưa bật thì dùng Git tag Production bất biến làm nguồn phục hồi.

## Recovery 3D

1. Chọn snapshot mới nhất.
2. Sao chép file Test 3B làm template để giữ mã nguồn fail-closed.
3. Xóa dữ liệu Test trong bản Recovery và copy toàn bộ sheet từ snapshot Production.
4. Xác minh lại cấu trúc/công thức.
5. Cấu hình `QLBT_ENVIRONMENT=RECOVERY`, Spreadsheet ID Recovery và Script ID Recovery.
6. Email luôn tắt trong smoke test.
7. Chỉ cài hai trigger KT_PT 07:00/19:00; trigger bên ngoài chỉ bật khi chuyển đổi vận hành thật.
8. Test đăng nhập, Dashboard, báo cáo đọc, một phiếu sửa chữa Recovery, Checklist đọc và email thử về chính tài khoản B.

## Tiêu chí PASS

- Snapshot và Recovery cùng số sheet, dòng/cột, header và số công thức.
- Recovery Web App có nhãn môi trường không phải Production.
- Không có thao tác ghi nào vào Spreadsheet ID Production.
- Hai trigger KT_PT không trùng.
- Email/Checklist/archive tự động vẫn tắt sau smoke test.

## Kết quả thực hiện ngày 23/08/2026

### Giai đoạn 3C — PASS

- Backup Controller: `QLBT_DR_BACKUP_CONTROLLER`.
- Script ID Controller: `1sVAOznJu2C7qIWmekxSytS4cRwnqvAkmObM2-UMpUQYbSKaFxKhv5aOi`.
- Thư mục gốc backup: `QLBT_DR_BACKUP`, ID `1zsy5wvuFs0QXTVvn5nF2okI_ns5z1e4i`.
- File log: `QLBT_DR_BACKUP_LOG`, ID `17uKJCAG1I4KvY-QUFUug9mO20RzJsrIRN3NMERuauWM`.
- Snapshot đầu tiên: `QLBT_TBI_BACKUP_20260823_232049_6H`, tạo và xác minh thành công.
- Thư mục snapshot: ID `1g3DxBT3qMA19Wg4q-gc-ryCGNZl6dpUa`.
- Có đúng một trigger `DR_runScheduledBackup`, chạy theo thời gian mỗi 6 giờ; không có trigger trùng.
- Production chỉ được đọc để tạo bản sao; không đổi dữ liệu, source, Script Properties, trigger hoặc deployment.

### Giai đoạn 3D — PASS

- Recovery spreadsheet: `QLBT_TBI_RECOVERY_20260823_232356`, ID `1MMHREgiQDemJLZbUdjuRyIhn0C3fTPPKBNf2WYi1Pq0`.
- Recovery Apps Script ID: `15JfoYtkzVEPkwf-l-C1iEwdoGqO4DDdCehIP5EvfTW-Dm7qhipPmLZpQ`.
- Recovery deployment cuối: version 3, ID `AKfycbyhBnBVviLGwuTGEcPJUOPabOugzg_vdzgPAl3QMAWhRyaNessYVbvDS63Y0pCnFhBiFA`.
- Web App Recovery: `https://script.google.com/macros/s/AKfycbyhBnBVviLGwuTGEcPJUOPabOugzg_vdzgPAl3QMAWhRyaNessYVbvDS63Y0pCnFhBiFA/exec`.
- Dashboard Recovery đăng nhập và tải dữ liệu thành công.
- Checklist được kiểm tra bằng hàm bắt buộc đủ nguồn: đạt 8/8.
- Có đúng hai trigger `KTPT_scanPendingConfirmations`; email, auto-import Checklist và archive tự động vẫn tắt.
- Deployment khởi tạo tạm đã được xóa sau khi hoàn tất; deployment Recovery version 3 là đường dẫn dùng để kiểm thử.

### Lưu ý vận hành

- Bản Recovery hiện tại được khóa chính xác theo Recovery Spreadsheet ID và Recovery Script ID. Khi tạo một Recovery mới phải cấu hình lại đúng hai ID trước khi chạy.
- Không gửi email thử trong smoke test này; đây là chủ ý để không phát sinh liên lạc ngoài. Việc email tự động bị tắt đã được kiểm tra qua danh sách trigger.
- Mốc Production tiếp tục là version 529, tag Git `apps-script-production-v529`; không triển khai mã 3B/3C/3D lên Production trong đợt này.

# Inventory Production — Giai đoạn 3A

Ngày kiểm tra: 23/08/2026

Chế độ: chỉ đọc, không thay đổi Production.

## 1. Project Production

- Project: `Module_SC_TB`
- Script ID: `1UWvzB1ERrP0CR_FKt9j0zjdyXS2fDCYsfkYsdrY0-JPmee1QvLC-wPcN`
- Loại: container-bound với `QLBT_TBI`
- Tài khoản B có quyền mở project để audit.

## 2. Deployment metadata Production đã xác nhận bằng tài khoản A

- Một deployment đang hoạt động, không có mô tả.
- Version: 529, tạo lúc 19:05 ngày 23/08/2026.
- Deployment ID: `AKfycbxdljMsz5CEG0_CK_Vl9ZPsh1urY7IsrmEbT2rc36HdPZ6gWES4htNnaukeEWMfjc6mwA`
- Web App URL: `https://script.google.com/macros/s/AKfycbxdljMsz5CEG0_CK_Vl9ZPsh1urY7IsrmEbT2rc36HdPZ6gWES4htNnaukeEWMfjc6mwA/exec`
- Execute as: tài khoản A `tailieucogioi@gmail.com`.
- Access: `Bất kỳ ai`.

Hai ảnh từ tài khoản A xác nhận đây là deployment Production chính. Người dùng xác nhận version 529 được triển khai từ bản DEV đã kiểm tra đạt và đã đồng bộ lên GitHub trước khi triển khai. Vì vậy source 529 đã có trên Git; không cần export lại. Tag `apps-script-production-v529` đã được tạo tại commit `953a2998db4f8d0465a5289cb13fdcab416fe946` và đẩy lên GitHub. Tag `apps-script-production-v528` vẫn là mốc của phiên bản trước.

## 3. Trigger Production

Trang trigger hiển thị 9 trigger, chủ sở hữu là `Người dùng khác` khi xem từ B:

| Hàm | Số lượng | Lịch theo mã nguồn | Ghi nhận |
|---|---:|---|---|
| `sendEmailHangNgay` | 1 | Hằng ngày khoảng 07:00 | Lần chạy gần nhất đạt, lỗi 0% |
| `sendEmailHangTuan` | 1 | Chủ Nhật khoảng 07:00 | Lần chạy gần nhất đạt, lỗi 0% |
| `sendEmailHangThang` | 1 | Ngày 1 hằng tháng khoảng 07:00 | Chưa có lần chạy hiển thị |
| `autoImportHourLogs` | 1 | Hằng ngày khoảng 09:00 | Lần chạy gần nhất đạt, lỗi 0% |
| `autoArchiveOldData` | 1 | Chủ Nhật khoảng 01:00 | Lần chạy gần nhất đạt, lỗi 0% |
| `KTPT_scanPendingConfirmations` | 4 | Mục tiêu là 2 lịch: 07:00 và 19:00 | Đang có hai cặp trùng, lỗi 0% |

Phát hiện: `KTPT_scanPendingConfirmations` đang có 4 trigger trong khi hàm cài đặt chỉ chủ đích tạo 2 trigger. Chưa xóa trong giai đoạn chỉ đọc.

## 4. Script Properties Production

Tổng số: 47 properties. Không ghi giá trị nhạy cảm vào inventory.

### Cấu hình cần backup/restore

- `AGE_FACTORS_CONFIG`
- `CACHE_EXPIRATION_SECONDS`
- `EMAIL_DX_NGUONG_PHAN_TRAM`
- `EMAIL_ENABLED`
- `EMAIL_KH_TRUOC_NGAY`
- `EMAIL_RECIPIENTS`
- `EMAIL_SC_QUA_LAU_HOURS`
- `MANAGER_IDLE_TIMEOUT`
- `OPERATOR_IDLE_TIMEOUT`
- `REPAIR_CONVERSION_THRESHOLD_HOURS`
- `KPI_REGRESSION_BASELINE_V2_JSON`
- `CALC_STATS_BASELINE_V1_JSON`
- `REPORT_SUMMARY_BASELINE_V1_JSON`

Tình trạng an toàn đã xác nhận:

- Email đang bật và có 1 người nhận; địa chỉ không ghi vào báo cáo.
- Timeout Điều khiển: 10 phút.
- Timeout Quản lý: 30 phút.
- Thời hạn cache phiên: 2400 giây.
- Ngưỡng chuyển đổi sửa chữa: 24 giờ.
- Hệ số tuổi PT đã được cấu hình.
- Mốc KPI đã được cấu hình.
- `DEEP_ARCHIVE_SS_ID` không tồn tại: Deep Archive ngoài file chính chưa được cấu hình.

### Trạng thái/checkpoint cần cân nhắc phục hồi

- `AUTO_IMPORT_FILE_STATUS_JSON`
- `AUTO_IMPORT_LAST_RESULT_JSON`
- `AUTO_IMPORT_LAST_RUN_AT`
- 8 khóa `CHECKLIST_LAST_ROW_<SSID>`
- Các khóa `DATA_VER_<SHEET>`
- Các kết quả benchmark/report gần nhất

### Không backup/restore

- Khóa phiên đăng nhập dạng `QLBT_SESSION_*` nếu xuất hiện.
- Cache tạm và token người dùng.

## 5. Quyền tài khoản B với tám file Checklist

| Nguồn | Kết quả |
|---|---|
| Xe Đầu kéo | Mở được |
| Xe Nâng | Mở được |
| Cần cẩu Gantry | Mở được |
| Xe nâng container | Mở được |
| Cần cẩu RTG | Mở được |
| Cần cẩu bờ `LB403` | Mở được |
| Cần cẩu bờ `LB01` | Mở được |
| Checklist cần cẩu GW còn lại | Mở được |

Kết luận: tài khoản B đã mở được đủ 8/8 nguồn Checklist. Hai nguồn `LB403` và `LB01` được kiểm tra lại sau khi chia sẻ và đều đạt.

## 6. Kết luận giai đoạn 3A

Inventory chỉ đọc đã hoàn tất. Không có cấu hình hoặc deployment nào bị thay đổi.

Các quyết định cần thảo luận ở giai đoạn sau:

1. Đã hoàn thành: tag `apps-script-production-v529` trỏ tới commit Git dùng làm mốc triển khai.
2. Đã hoàn thành: B có quyền đọc đủ 8/8 file Checklist.
3. Thống nhất có xóa hai trigger KT_PT bị trùng hay giữ nguyên đến khi quay lại module kế hoạch.
4. Thiết kế backup/restore 47 Script Properties theo nhóm, không sao lưu token phiên.

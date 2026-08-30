# Phương án tách app KH khai thác & Bố trí PT

Cập nhật: 30/08/2026

## 1. Mục tiêu đã thống nhất

- Tách toàn bộ chức năng Kế hoạch khai thác và Bố trí phương tiện khỏi QLBT_TBI thành một Web App Google Apps Script riêng.
- App QLBT_TBI tiếp tục tập trung vào sửa chữa, Checklist, giờ hoạt động, Dashboard và báo cáo bảo trì.
- App KT_PT mới sở hữu dữ liệu kế hoạch; chỉ đọc dữ liệu bảo trì tham chiếu và không ghi vào dữ liệu QLBT_TBI.
- Không để hai app cùng ghi một sheet.
- Không xóa code hoặc dữ liệu KT_PT trong QLBT_TBI trước khi app mới vượt kiểm thử độc lập.

## 2. Phạm vi mã nguồn KT_PT hiện tại

Các file nghiệp vụ cần chuyển nguyên trạng trước khi thay đổi:

- `KTPT_Config.js`
- `KTPT_DataSource.js`
- `KTPT_CodeGen.js`
- `KTPT_MasterDataService.js`
- `KTPT_PlanService.js`
- `KTPT_AllocationService.js`
- `KTPT_ImportService.js`
- `KTPT_VesselTimeService.js`
- `KTPT_ReportService.js`
- `KTPT_Plan.html`
- `KTPT_Report.html`
- `KTPT_MasterData.html`

## 3. Phân loại dữ liệu

### 3.1. App KT_PT mới được phép ghi

- `KH_Tau`
- `Bo_Tri_PT`
- `KTPT_Xac_Nhan_KTPT`
- `DM_Cau_Cang`
- `DM_Loai_Hang_Hoa`
- `DM_Loai_Bo_Tri`
- `DM_Nhom_PT_KT`
- Các sheet lưu trữ theo năm của chính những sheet KT_PT khi cơ chế lưu trữ được triển khai.

### 3.2. Chỉ đọc từ QLBT_TBI

- `DM_PT`: danh sách, nhóm và trạng thái PT.
- `NK_SC` và `NK_SC_YYYY`: đối chiếu PT đang sửa chữa tại thời điểm lập kế hoạch.
- `DM_HU_HONG`: diễn giải mã hư hỏng trong báo cáo.
- `DM_NV`: xác thực người sử dụng nếu tiếp tục dùng Mã NV của QLBT_TBI.

App KT_PT mới không được cập nhật, thêm hoặc xóa dữ liệu trong các sheet tham chiếu này.

## 4. Liên kết phải tháo khỏi QLBT_TBI sau khi app mới đạt

- Ba view trong `Auth_Session.js`: `KTPT_Plan`, `KTPT_Report`, `KTPT_MasterData`.
- Nhóm menu `KH-Khai thác & Bố trí PT` trong `WebAppUI.html`.
- Danh sách API KT_PT trong cổng RPC của QLBT_TBI.
- Thẻ `Tàu đang khai thác` và phần đọc `KH_Tau` trong Dashboard.
- Trigger `KTPT_scanPendingConfirmations` trong project QLBT_TBI và cấu hình khôi phục/backup liên quan.

Việc tháo chỉ thực hiện sau khi app mới vượt kiểm thử local, Apps Script và dữ liệu thử nghiệm.

## 5. Cấu hình app mới

App mới dùng tối thiểu các Script Properties sau:

- `KTPT_ENVIRONMENT`
- `KTPT_DATA_SPREADSHEET_ID`: file riêng chứa dữ liệu KT_PT được phép ghi.
- `KTPT_REFERENCE_SPREADSHEET_ID`: file QLBT_TBI chỉ đọc dữ liệu PT, sửa chữa và người dùng.
- `KTPT_EXPECTED_SCRIPT_ID`: chống chạy nhầm project.

Mọi hàm đọc sheet phải định tuyến theo danh sách ở mục 3. Mọi hàm ghi phải từ chối nếu sheet đích thuộc nguồn tham chiếu.

## 6. Trình tự chuyển đổi

1. Tạo bộ mã nguồn app độc lập và đặt tại thư mục ngang cấp `D:\ĐỘI TBI\LẬP TRÌNH\Codex\KTPT_STANDALONE`, ngoài phạm vi `clasp push` của QLBT_TBI.
2. Thêm lớp cấu hình, xác thực, cache và định tuyến hai nguồn dữ liệu cho app mới.
3. Chuyển nguyên trạng các file `KTPT_*`, rồi chạy kiểm thử cú pháp, logic và hợp đồng client-server.
4. Tạo Apps Script Test và file dữ liệu Test riêng; cấu hình nguồn tham chiếu chỉ đọc.
5. Sao chép dữ liệu `KH_Tau`, `Bo_Tri_PT` và danh mục KT_PT sang file Test; đối chiếu số dòng và khóa chính.
6. Kiểm thử tạo/sửa/điều chỉnh/hủy, nhập file, xác nhận và báo cáo trên app mới.
7. Khi người dùng xác nhận app mới đạt, mới ẩn KT_PT và thẻ tàu khỏi QLBT_TBI.
8. Sau khi xác nhận project online QLBT_TBI không còn KTPT và app độc lập đã có đủ mã nguồn, xóa các file KTPT cũ khỏi thư mục QLBT_TBI; lịch sử vẫn phục hồi được từ Git.

## 7. Tiêu chí nghiệm thu app mới

- Không có thao tác ghi nào vào file QLBT_TBI.
- Kết quả kế hoạch, bố trí, điều chỉnh và báo cáo giống mốc KT_PT hiện tại với cùng dữ liệu đầu vào.
- `Ma_CC`, `Ma_BT`, `Ma_KH_Ca`, lịch sử `HET_HIEU_LUC` và liên kết điều chỉnh được giữ nguyên.
- Dữ liệu nguồn kế hoạch luôn hiển thị thời điểm cập nhật; dữ liệu cũ phải có cảnh báo.
- Trigger xác nhận chỉ tồn tại trong project app KT_PT mới.
- QLBT_TBI không còn menu, view, thẻ Dashboard hoặc trigger KT_PT sau đợt chuyển chính thức.

## 8. Trạng thái hiện tại

- Đã tạo Apps Script độc lập `1DmE6-gYvKNvWLS7SoHjbOknl4Xgp4uDGM4cMuMUyAed2cg3moDlYpmq0` và file dữ liệu riêng `1-sXqO3iKStzo69ZXIjQib9VTodawIg6zVd62UQgcL1A`.
- Đã gắn cấu hình hai nguồn: file mới sở hữu dữ liệu KT_PT; file QLBT_TBI chỉ đọc `DM_PT`, `NK_SC`, `DM_HU_HONG`, `DM_NV`.
- Đã thêm chuyển dữ liệu một lần: chỉ sao chép sheet KT_PT còn thiếu, không ghi đè sheet đã tồn tại ở file đích.
- Đã loại menu/view/RPC KT_PT, thẻ tàu và nguồn `KH_Tau` khỏi Dashboard QLBT_TBI; đã loại trigger KTPT khỏi cấu hình backup/recovery.
- `.claspignore` của QLBT_TBI loại `KTPT_*.js` và `KTPT_*.html`; project cũ không còn đẩy file KTPT.
- Mã nguồn app mới đã dời sang `D:\ĐỘI TBI\LẬP TRÌNH\Codex\KTPT_STANDALONE`; 12 file KTPT gốc đã xóa khỏi QLBT_TBI và các test KTPT đã chuyển đi cùng app mới.
- Đã xóa khỏi QLBT_TBI đúng 7 sheet do KT_PT sở hữu sau khi người dùng xác nhận dữ liệu đã chuyển và kết quả đối chiếu đạt: `KH_Tau`, `Bo_Tri_PT`, `DM_Cau_Cang`, `DM_Loai_Hang_Hoa`, `DM_Loai_Bo_Tri`, `DM_Nhom_PT_KT`, `KTPT_Xac_Nhan_KTPT`.
- Đã `clasp push` QLBT_TBI và xác minh project online còn 54 file, không còn file `KTPT_*`, menu/RPC/thẻ tàu đã được loại.
- Đã `clasp push` 19 file vào Apps Script KT_PT và tạo deployment phiên bản 1-2. Chủ app mới `tailieucogioi@gmail.com` cũng là chủ QLBT_TBI nên có quyền đọc nguồn tham chiếu.
- Đã cấp quyền cho `tailieukythuat.tt@gmail.com`, mở deployment phiên bản 4 và hoàn tất chuyển dữ liệu một lần sang file KTPT mới.
- Đã đối chiếu toàn bộ nội dung 7 sheet KTPT giữa nguồn và đích: `KH_Tau` 7 dòng, `Bo_Tri_PT` 48 dòng, `DM_Cau_Cang` 5 dòng, `DM_Loai_Hang_Hoa` 4 dòng, `DM_Loai_Bo_Tri` 3 dòng, `DM_Nhom_PT_KT` 6 dòng và `KTPT_Xac_Nhan_KTPT` 9 dòng; số dòng, khóa chính và toàn bộ ma trận dữ liệu đều khớp.
- File đích còn sheet mặc định trống `Trang tính1`; chưa xóa vì không ảnh hưởng dữ liệu và thao tác xóa cần được xác nhận riêng.
- Kiểm tra deployment cho thấy `doGet` phiên bản 4 hoàn thành. Thao tác đăng nhập thử từ trình duyệt kiểm tra chưa phát sinh lượt thực thi `KTPT_login`; việc kiểm tra đăng nhập trực tiếp trên Chrome của app KTPT vẫn là bước nghiệm thu riêng sau khi tách dữ liệu.
- Đối chiếu sau xóa: 7 sheet KT_PT không còn trong QLBT_TBI nhưng vẫn còn đầy đủ trong file KTPT mới; `DM_PT`, `DM_NV`, `DM_HU_HONG`, `NK_SC` của QLBT_TBI vẫn tồn tại. `QLBT_TBI_BACKUP_LATEST` được xác nhận còn sẵn trước thao tác.
- Đối chiếu trực tiếp Apps Script API sau cutover: mã QLBT_TBI local khớp `54/54` file online, online có `0` file `KTPT_*`.

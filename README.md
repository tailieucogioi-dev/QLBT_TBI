# QLBT_TBI

Hệ thống quản lý bảo trì phương tiện (QLBT) được xây dựng dưới dạng Google Apps Script Web App, sử dụng Google Sheets làm nguồn dữ liệu. Hệ thống hỗ trợ quản lý phương tiện, nhân sự, nhật ký sửa chữa, giờ hoạt động, kế hoạch khai thác và các báo cáo phục vụ công tác bảo trì.

## Chức năng chính

- Đăng nhập, quản lý phiên làm việc và phân quyền theo vai trò **Quản lý** / **Điều khiển**.
- Quản lý danh mục phương tiện, nhân viên, loại hư hỏng và phân công phương tiện.
- Ghi nhận bắt đầu, kết thúc, gia hạn và chuyển đổi loại sửa chữa.
- Theo dõi nhật ký sửa chữa, công việc sửa chữa hằng ngày và chỉ số giờ hoạt động.
- Dashboard tổng quan và hệ thống báo cáo:
  - Trạng thái phương tiện và tình trạng sửa chữa.
  - Thời gian sửa chữa, lỗi lặp lại và nhóm hư hỏng.
  - Hiệu suất bảo trì: MTTR, MTBF và Availability.
  - Phương tiện thanh lý/chuyển đơn vị và nhân viên không còn hoạt động.
- Tự động nhập dữ liệu checklist và cảnh báo thiếu giờ hoạt động.
- Cấu hình email tự động, ngưỡng cảnh báo, hệ số tuổi thiết bị và lưu trữ dữ liệu.
- Lập kế hoạch khai thác tàu, bố trí phương tiện và quản lý danh mục KT_PT.
- Ghi lịch sử thao tác (Audit Log), cache dữ liệu và lưu trữ dữ liệu theo năm.

## Công nghệ sử dụng

- Google Apps Script (V8 runtime)
- Google Sheets
- HTML, CSS và JavaScript
- Bootstrap, Font Awesome, jQuery, DataTables, Select2, SheetJS và Google Charts tại giao diện
- [`clasp`](https://github.com/google/clasp) để đồng bộ mã nguồn với Apps Script

## Cấu trúc project

| Thành phần | Mô tả |
| --- | --- |
| `Code.js` | Cấu hình chung, nghiệp vụ lõi và các hàm dùng toàn hệ thống |
| `Auth_Session.js` | Đăng nhập, phiên làm việc, phân quyền và điểm vào `doGet()` |
| `Core_Cache.js`, `Core_Utils.js` | Đọc/ghi Sheets, cache và các tiện ích dùng chung |
| `MasterData_*.js` | Dịch vụ quản lý dữ liệu danh mục |
| `Repair_*.js` | Nghiệp vụ bắt đầu, kết thúc và gia hạn sửa chữa |
| `Reports_Service.js` | Tổng hợp dữ liệu và tạo báo cáo |
| `Dashboard_Service.js` | Dịch vụ dữ liệu cho dashboard |
| `Checklist_Service.js` | Nhập checklist tự động và quản lý trigger |
| `KTPT_*.js` | Nghiệp vụ kế hoạch khai thác và bố trí phương tiện |
| `WebAppUI.html` | Giao diện chính, điều hướng và màn hình đăng nhập |
| Các tệp `*.html` còn lại | Các màn hình chức năng và báo cáo |
| `appsscript.json` | Manifest, quyền OAuth, runtime và cấu hình Web App |
| `.clasp.json` | Cấu hình liên kết project với Google Apps Script |
| `THIET_KE_KHAI_THAC_TAU_BO_TRI_PT.md` | Tài liệu thiết kế module khai thác tàu và bố trí phương tiện |

## Các sheet dữ liệu chính

Hệ thống làm việc với các sheet sau:

- `NK_SC`: nhật ký sửa chữa.
- `LS_GH`: lịch sử gia hạn.
- `LS_CV_SC`: lịch sử công việc sửa chữa.
- `LS_GIO_HD`: lịch sử giờ hoạt động.
- `LS_AUDIT_LOG`: lịch sử thao tác.
- `DM_PT`, `DM_NV`, `DM_HU_HONG`: danh mục phương tiện, nhân viên và hư hỏng.
- `PHAN_CONG_PT`: phân công phương tiện.
- `KH_Tau`, `Bo_Tri_PT`: kế hoạch tàu và bố trí phương tiện.
- `DM_Cau_Cang`, `DM_Loai_Hang_Hoa`, `DM_Loai_Bo_Tri`, `DM_Nhom_PT_KT`: các danh mục của module KT_PT.

Tên cột được đọc từ hàng 3 và dữ liệu bắt đầu từ hàng 4 ở các sheet nghiệp vụ chính.

## Cài đặt và đồng bộ mã nguồn

### 1. Yêu cầu

- Tài khoản Google có quyền truy cập Apps Script và Google Sheet của hệ thống.
- [Node.js](https://nodejs.org/) và npm.
- Apps Script API đã được bật trong phần cài đặt tài khoản Google.

### 2. Cài đặt `clasp`

```bash
npm install --global @google/clasp
clasp login
```

### 3. Lấy mã nguồn

```bash
git clone https://github.com/tailieucogioi-dev/QLBT_TBI.git
cd QLBT_TBI
```

### 4. Cấu hình môi trường

Trước khi triển khai sang môi trường khác, cần cập nhật:

1. `scriptId` trong `.clasp.json` thành ID project Apps Script đích.
2. `SPREADSHEET_ID` trong `Code.js` thành ID Google Sheet đích.
3. Các cấu hình email, trigger, lưu trữ và danh mục trực tiếp trong giao diện quản trị hoặc Script Properties.

Không nên commit thông tin đăng nhập, token truy cập hoặc dữ liệu nghiệp vụ nhạy cảm vào repository.

### 5. Đẩy mã nguồn lên Apps Script

```bash
clasp status
clasp push
```

Khi cần tải phiên bản hiện tại từ Apps Script về máy:

```bash
clasp pull
```

## Triển khai Web App

1. Mở project trong [Google Apps Script](https://script.google.com/).
2. Chọn **Deploy → New deployment**.
3. Chọn loại **Web app**.
4. Chọn tài khoản thực thi và phạm vi người dùng phù hợp với chính sách của đơn vị.
5. Cấp các quyền OAuth được khai báo trong `appsscript.json`.
6. Triển khai và lưu URL Web App để người dùng truy cập.

Manifest hiện cho phép truy cập `ANYONE_ANONYMOUS`. Với môi trường có dữ liệu thật, cần rà soát lại phạm vi truy cập, cơ chế đăng nhập nội bộ và quyền của Google Sheet trước khi phát hành.

## Trigger tự động

Project có các hàm thiết lập trigger cho:

- Lưu trữ dữ liệu định kỳ.
- Gửi email và cảnh báo tự động.
- Nhập dữ liệu checklist tự động.

Trigger cần được tạo bằng tài khoản triển khai và được kiểm tra lại trong trang **Triggers** của Apps Script sau khi chuyển môi trường.

## Quyền OAuth

Ứng dụng yêu cầu các quyền để:

- Đọc và ghi Google Sheets.
- Gửi email từ Apps Script.
- Quản lý trigger của project.
- Sử dụng Script Properties và User Properties.

Chi tiết được khai báo tại `appsscript.json`.

## Tài liệu liên quan

- [Thiết kế chức năng khai thác tàu và bố trí phương tiện](THIET_KE_KHAI_THAC_TAU_BO_TRI_PT.md)
- `QLBT_TBI.xlsx`: workbook dữ liệu/tham chiếu đi kèm project.
- `test-chức năng mới BC-BT.docx`: tài liệu kiểm thử chức năng.

## Lưu ý phát triển

- Kiểm tra đúng Spreadsheet ID trước khi chạy thao tác ghi dữ liệu.
- Sau mọi thao tác cập nhật sheet, cần xóa cache liên quan để các màn hình nhận dữ liệu mới.
- Các thao tác ghi dùng `LockService` để hạn chế xung đột khi nhiều người sử dụng đồng thời.
- Khi thêm màn hình mới, cập nhật danh sách view được phép trong `Auth_Session.js` và kiểm tra đúng vai trò truy cập.
- Kiểm thử trên bản sao Google Sheet trước khi triển khai vào dữ liệu vận hành.

## Giấy phép

Project hiện chưa khai báo giấy phép mã nguồn. Mọi quyền sử dụng và phân phối thuộc chủ sở hữu repository.

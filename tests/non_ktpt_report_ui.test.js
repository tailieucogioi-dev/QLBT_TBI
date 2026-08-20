const assert = require('assert');
const fs = require('fs');
const path = require('path');

const root = path.resolve(__dirname, '..');
const read = file => fs.readFileSync(path.join(root, file), 'utf8');

const clientUtils = read('_Utils.html');
const serverUtils = read('Core_Utils.js');
const startRepair = read('StartRepair.html');
const reports = read('Reports_Service.js');
const breakdown = read('BreakdownReport.html');
const equipmentStatus = read('EquipmentStatusReport.html');
const dashboardService = read('Dashboard_Service.js');
const generalStatistics = read('GeneralStatistics.html');
const webApp = read('WebAppUI.html');
const dashboard = read('Dashboard.html');

const repairTypeLabels = {
  'Sửa chữa có kế hoạch': 'Sửa chữa có KH',
  'Kế hoạch từ Đột xuất': 'Kế hoạch từ ĐX',
  'Đột xuất (Đang hoạt động)': 'Đột xuất',
  'Chủ động (Không hoạt động)': 'Chủ động',
  'Kế hoạch từ Chủ động': 'Kế hoạch từ CĐ'
};

Object.entries(repairTypeLabels).forEach(([storedValue, displayLabel]) => {
  assert(clientUtils.includes(`'${storedValue}': '${displayLabel}'`));
  assert(serverUtils.includes(`'${storedValue}': '${displayLabel}'`));
});

// Giá trị option phải giữ nguyên để không làm thay đổi logic lưu/so sánh Loai_SC.
[
  'Sửa chữa có kế hoạch',
  'Đột xuất (Đang hoạt động)',
  'Chủ động (Không hoạt động)'
].forEach(storedValue => {
  assert(startRepair.includes(`value="${storedValue}"`));
});

assert(reports.includes("maHh: String(row.Ma_HH_Ref || '').trim()"));
assert(reports.includes("'Mã NK', 'Mã PT', 'Loại SC', 'Mã hư hỏng'"));
assert(dashboardService.includes("maHh: activeRepair ? String(activeRepair.Ma_HH_Ref || '').trim() : ''"));
assert(breakdown.includes('<th>Mã hư hỏng</th>'));
assert(equipmentStatus.includes('<th>Mã hư hỏng</th>'));
assert(webApp.includes("if (typeof window.formatRepairTypeLabel !== 'function')"));
assert(breakdown.includes("const repairTypeLabel = typeof window.formatRepairTypeLabel === 'function'"));
assert(equipmentStatus.includes("const repairTypeLabel = typeof window.formatRepairTypeLabel === 'function'"));

// Tiêu đề nhóm chỉ nằm ở header modal, không lặp lại trong phần nội dung.
assert(!generalStatistics.includes('<h5 class="mb-0"><i class="fas fa-layer-group'));
assert.strictEqual((generalStatistics.match(/id="backToNhomHhBtn"/g) || []).length, 1);
assert(generalStatistics.indexOf('id="backToNhomHhBtn"') < generalStatistics.indexOf('id="gsDamageTableArea"'));
assert(generalStatistics.includes("showMessage(messageId, 'Lỗi khi tạo báo cáo: ' + e.message, 'error')"));

// Card tàu phải là card cuối cùng ở hàng Dashboard.
assert(dashboard.indexOf('id="cardActiveVessels"') > dashboard.indexOf('id="cardMostFrequent"'));

console.log('non_ktpt_report_ui.test.js: OK');

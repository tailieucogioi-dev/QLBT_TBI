const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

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
const damageGroup = read('DamageGroupReport.html');
const equipmentHours = read('EquipmentHoursReport.html');
const plannedRepair = read('PlannedRepairStatus.html');
const performanceSummary = read('PerformanceSummary.html');
const maintenanceEfficiency = read('MaintenanceEfficiency.html');
const recurrentFailure = read('RecurrentFailureAnalysis.html');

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

// Luồng nhóm HH đi thẳng từ dòng nhóm đến chi tiết theo nhóm PT, không qua modal danh sách trung gian.
assert(!generalStatistics.includes('<h5 class="mb-0"><i class="fas fa-layer-group'));
assert(!generalStatistics.includes('id="backToNhomHhBtn"'));
assert(!generalStatistics.includes('id="gsDamageTableArea"'));
assert(!generalStatistics.includes('id="showDamageTableBtn"'));
assert(generalStatistics.includes('openDamageGroupDetail(row.dataset.nhom, data)'));
assert(generalStatistics.includes("showMessage(messageId, 'Lỗi khi tạo báo cáo: ' + e.message, 'error')"));

// Card tàu phải là card cuối cùng ở hàng Dashboard.
assert(dashboard.indexOf('id="cardActiveVessels"') > dashboard.indexOf('id="cardMostFrequent"'));

// Báo cáo dài giữ tiêu đề trang/modal và chỉ cuộn phần thân dữ liệu.
assert(webApp.includes('.qlbt-sticky-page-header'));
assert(webApp.includes('.modal.qlbt-scroll-modal > .modal-content'));
assert(webApp.includes('.qlbt-scroll-modal-body .table-responsive thead th'));
[breakdown, equipmentStatus, generalStatistics, damageGroup, equipmentHours, plannedRepair,
 performanceSummary, maintenanceEfficiency, recurrentFailure].forEach(source => {
  assert(source.includes('qlbt-sticky-page-header'));
});
[breakdown, plannedRepair, generalStatistics, equipmentHours].forEach(source => {
  assert(source.includes('qlbt-scroll-modal'));
  assert(source.includes('qlbt-scroll-modal-header'));
  assert(source.includes('qlbt-scroll-modal-body'));
});
assert(!equipmentHours.includes('height: 80vh; overflow-y: auto;'));
assert(!plannedRepair.includes('height: 750px; overflow-y: auto;'));
assert(recurrentFailure.includes('class="rfa-summary-toolbar"'));
assert(recurrentFailure.indexOf('id="rfaSummaryCards"') < recurrentFailure.indexOf('id="rfaToggleAllBtn"'));

// Báo cáo Nhóm hư hỏng xuất lại dữ liệu từ server, không tin dữ liệu bảng phía client.
assert(damageGroup.includes('id="dgExportBtn"'));
assert(damageGroup.includes("'exportDamageGroupReport'"));
assert(damageGroup.includes("'xlsx'"));
assert(reports.includes('function exportDamageGroupReport(params)'));
const damageExportSection = reports.slice(
  reports.indexOf('function exportDamageGroupReport(params)'),
  reports.indexOf('// --- THÊM HÀM TÍNH TOÁN TỔNG HỢP')
);
assert(damageExportSection.includes('requireManagerSession_();'));
assert(damageExportSection.includes('getDamageGroupReportData(params)'));
assert(damageExportSection.includes("'BẢNG TỔNG HỢP'"));
assert(damageExportSection.includes("'DANH SÁCH PHIẾU CHI TIẾT'"));
assert(damageExportSection.includes("'Mã hư hỏng'"));

let managerGuardCalls = 0;
const exportContext = {
  requireManagerSession_: () => { managerGuardCalls++; },
  parseDateSafe: value => new Date(value),
  Session: { getScriptTimeZone: () => 'Asia/Ho_Chi_Minh' },
  Utilities: { formatDate: (_date, _tz, _fmt) => '01/08/2026' },
  getDamageGroupReportData: () => ({
    success: true,
    mode: 'GROUP_ALL',
    total: 1,
    filters: { startDate: '2026-08-01', endDate: '2026-08-01', ptMode: 'GROUP', ptValue: 'Xe nâng', damageMode: 'ALL', damageValue: '' },
    groups: ['FTR-DC'],
    rows: [{ maPt: 'F01', tenPt: 'Xe nâng 01', counts: { 'FTR-DC': 1 }, total: 1 }],
    details: [{
      maNk: 'NK01', maPt: 'F01', tenPt: 'Xe nâng 01', maHh: 'FTR-DC-01', tenHh: 'Động cơ',
      nhomMaHh: 'FTR-DC', hdTruocSc: 'Nâng hàng', ngayGioBD: '01/08/2026 08:00', ngayGioHT: '01/08/2026 09:00',
      moTaHh: 'Không khởi động', ketQuaSc: 'Đã sửa', trangThai: 'Hoàn Thành'
    }]
  })
};
vm.createContext(exportContext);
vm.runInContext(damageExportSection, exportContext);
const damageCsv = exportContext.exportDamageGroupReport({});
assert.strictEqual(managerGuardCalls, 1);
assert(damageCsv.startsWith('\uFEFF'));
assert(damageCsv.includes('BẢNG TỔNG HỢP'));
assert(damageCsv.includes('DANH SÁCH PHIẾU CHI TIẾT'));
assert(damageCsv.includes('FTR-DC-01'));
assert(damageCsv.includes('Không khởi động'));

console.log('non_ktpt_report_ui.test.js: OK');

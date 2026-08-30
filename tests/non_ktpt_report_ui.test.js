const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const root = path.resolve(__dirname, '..');
const read = file => fs.readFileSync(path.join(root, file), 'utf8');

function extractFunction(source, name) {
  const start = source.indexOf(`function ${name}(`);
  assert(start >= 0, `Không tìm thấy hàm ${name}`);
  const braceStart = source.indexOf('{', start);
  let depth = 0;
  let quote = null;
  let escaped = false;
  for (let i = braceStart; i < source.length; i += 1) {
    const ch = source[i];
    if (quote) {
      if (escaped) escaped = false;
      else if (ch === '\\') escaped = true;
      else if (ch === quote) quote = null;
      continue;
    }
    if (ch === '"' || ch === "'" || ch === '`') { quote = ch; continue; }
    if (ch === '{') depth += 1;
    if (ch === '}' && --depth === 0) return source.slice(start, i + 1);
  }
  throw new Error(`Hàm ${name} không kết thúc hợp lệ`);
}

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
assert(webApp.includes('.qlbt-floating-tooltip'));
assert(webApp.includes('[data-tooltip].qlbt-tooltip-active::after'));
assert(webApp.includes('content: none !important'));
assert(clientUtils.includes('function calculateQlbtTooltipPosition('));
assert(clientUtils.includes("node.closest('[data-tooltip], [data-help], [title], [data-qlbt-original-title]')"));
assert(clientUtils.includes("target.closest('.checklist-scope-action')"));
assert(clientUtils.includes("target.classList.contains('summary-card') && target.querySelector('.help')"));
assert(clientUtils.includes("target.classList.contains('ps-help-th')"));
assert(clientUtils.includes("document.addEventListener('focusin'"));
assert(clientUtils.includes("document.addEventListener('scroll', positionTooltip, true)"));
assert(clientUtils.includes("target.classList.add('qlbt-tooltip-active')"));
assert(clientUtils.includes("activeTarget.classList.remove('qlbt-tooltip-active')"));
assert(!webApp.includes('data-view-name="EquipmentStatusReport">Tình trạng PT tại thời điểm báo cáo'));
assert(breakdown.includes("const repairTypeLabel = typeof window.formatRepairTypeLabel === 'function'"));
assert(breakdown.includes('data-filter-type="IN_PROGRESS"'));
assert(breakdown.includes('data-filter-type="INVALID"'));
assert(breakdown.includes('data-filter-type="OTHER"'));
assert(breakdown.includes('data-tooltip="Phiếu chưa hoàn thành; vẫn tính lượt nhưng chưa cộng giờ sửa chữa."'));
assert(breakdown.includes('bottom: calc(100% + 6px)'));
assert(breakdown.includes('const classifyRepairTypeClient ='));
assert(breakdown.includes('window.breakdownSummarySearchFilter'));
assert(breakdown.includes('$.fn.dataTable.ext.search.splice(oldFilterIndex, 1)'));
assert(breakdown.includes('class="table-responsive qlbt-scroll-table breakdown-table-scroll"'));
assert(breakdown.includes('paging: false'));
assert(breakdown.includes('info: false'));
assert(!breakdown.includes('pageLength: 10'));
assert(breakdown.includes("event.key === 'Enter' || event.key === ' '"));
assert(breakdown.includes('Phiếu bắt đầu trong kỳ; giờ tính đến khi hoàn thành.'));
assert(breakdown.includes('id="breakdownDeleteModal"'));
assert(!breakdown.includes('if (confirm(`Bạn có chắc chắn muốn xóa vĩnh viễn'));
assert(breakdown.includes("setTimeout(() => showMessage(reportMessageDiv.id, '', ''), 5000)"));
assert(equipmentStatus.includes("const repairTypeLabel = typeof window.formatRepairTypeLabel === 'function'"));

const tooltipPositionContext = {};
vm.createContext(tooltipPositionContext);
vm.runInContext(extractFunction(clientUtils, 'calculateQlbtTooltipPosition'), tooltipPositionContext);
const tooltipAbove = tooltipPositionContext.calculateQlbtTooltipPosition(
  { left: 400, top: 180, bottom: 220, width: 120 }, 240, 48, 1000
);
assert.deepStrictEqual(
  JSON.parse(JSON.stringify(tooltipAbove)),
  { left: 340, top: 124, placement: 'top' }
);
const tooltipAtLeftEdge = tooltipPositionContext.calculateQlbtTooltipPosition(
  { left: 0, top: 120, bottom: 150, width: 40 }, 220, 40, 1000
);
assert.strictEqual(tooltipAtLeftEdge.left, 8);

// Luồng nhóm HH đi thẳng từ dòng nhóm đến chi tiết theo nhóm PT, không qua modal danh sách trung gian.
assert(!generalStatistics.includes('<h5 class="mb-0"><i class="fas fa-layer-group'));
assert(!generalStatistics.includes('id="backToNhomHhBtn"'));
assert(!generalStatistics.includes('id="gsDamageTableArea"'));
assert(!generalStatistics.includes('id="showDamageTableBtn"'));
assert(generalStatistics.includes('openDamageGroupDetail(row.dataset.nhom, data)'));
assert(generalStatistics.includes("showMessage(messageId, 'Lỗi khi tạo báo cáo: ' + e.message, 'error')"));

// Dashboard QLBT_TBI không còn phụ thuộc dữ liệu khai thác tàu của app KT_PT.
assert(!dashboard.includes('id="cardActiveVessels"'));
assert(!dashboard.includes('Tàu đang khai thác'));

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
assert(performanceSummary.includes('className = \'ps-header-tooltip\''));
assert(performanceSummary.includes("res.querySelectorAll('.ps-help-th[data-help]')"));
assert(performanceSummary.includes("header.addEventListener('mouseenter'"));
assert(performanceSummary.includes("header.addEventListener('focus'"));
assert(performanceSummary.includes("rect.top - tooltip.offsetHeight - edge"));
assert(performanceSummary.includes('.ps-help-th.ps-tooltip-active::after { content: none !important; }'));
assert(equipmentHours.includes('class="message eh-modal-message"'));
assert(equipmentHours.includes('.eh-modal-header .message'));
assert(equipmentHours.includes('text-align: right'));
assert(equipmentHours.includes('background: none !important'));
assert(equipmentHours.includes('const showEhModalMessage ='));
assert(equipmentHours.includes("const showEhReportMessage = (text, type = 'info', durationMs = 5000)"));
assert(equipmentHours.includes('showEhModalMessage(hoursChartMessage'));
assert(equipmentHours.includes('showEhModalMessage(logModalMessageDiv'));
assert(equipmentHours.includes('${fallbackCount} PT dùng mốc thay thế; ${invalidCount} PT không đủ dữ liệu tính giờ.'));
assert(equipmentHours.includes('reportData.filter(row => row.usedStartFallback === true || row.usedEndFallback === true).length'));
assert(!equipmentHours.includes('fallbackCount = reviewCount - invalidCount'));
assert(!equipmentHours.includes('}, 20000)'));
assert(equipmentHours.includes("setTimeout(() => {\n                    showMessage(element.id, '', '')"));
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

// Báo cáo Nhóm mã hư hỏng dùng ngôn ngữ dễ hiểu, thẻ tóm tắt có hành động,
// bảng dài giữ tiêu đề và biểu đồ ưu tiên khả năng đọc nhãn.
assert(damageGroup.includes('Xem phương tiện theo:'));
assert(damageGroup.includes('Xem hư hỏng theo:'));
assert(damageGroup.includes('Xem báo cáo</button>'));
assert(damageGroup.includes('id="dgSummaryCards"'));
assert(damageGroup.includes('data-summary="ALL"'));
assert(damageGroup.includes('data-summary="PT"'));
assert(damageGroup.includes('data-summary="DAMAGE"'));
assert(damageGroup.includes('data-summary-family="${escapeHtml(family.key)}"'));
assert(damageGroup.includes("{ key: 'FTR', label: 'FTR' }"));
assert(damageGroup.includes("{ key: 'GW.LB', label: 'GW.LB' }"));
assert(damageGroup.includes("{ key: 'QC.RTG', label: 'QC.RTG' }"));
assert(damageGroup.includes('data-tooltip="${cardTooltip'));
assert(damageGroup.includes('.dg-summary-card:hover::after'));
assert(damageGroup.includes('.dg-summary-card:focus-visible::after'));
assert(damageGroup.includes('bottom: calc(100% + 6px)'));
assert(damageGroup.includes('damageModeSelect.disabled = isAllPt'));
assert(damageGroup.includes("damageModeOptions.filter(item => item.value === 'ALL')"));
assert(damageGroup.includes('grid-template-columns: repeat(6, minmax(0, 1fr))'));
assert(damageGroup.includes("if (byEquipmentGroup) {"));
assert(damageGroup.includes('<thead><tr><th>Nhóm hư hỏng</th>${header}<th class="dg-total-col">Tổng</th></tr></thead>'));
assert(damageGroup.includes('data-nhompt="${escapeHtml(row.nhomPt)}" data-nhomhh="${escapeHtml(groupCode)}"'));
assert(damageGroup.includes('new google.visualization.BarChart'));
assert(damageGroup.includes('chartRows.slice(0, 10)'));
assert(damageGroup.includes('dg-table-scroll'));
assert(damageGroup.includes('Màu càng đậm = số lần càng nhiều.'));
assert(damageGroup.includes("showTempMessage('Bộ lọc đã thay đổi – nhấn Xem báo cáo.', 'info', 5000)"));
assert(damageGroup.includes("window.googleScriptRunPromise('getDamageGroupReportInitData', true)"));
assert(reports.includes('function getDamageGroupReportInitData(forceRefresh)'));
assert(reports.includes('if (params.forceRefresh === true'));
assert(damageGroup.includes('<option value="INDIVIDUAL">Từng phương tiện</option>'));
assert(damageGroup.includes('<option value="GROUP">Nhóm phương tiện</option>'));
assert(damageGroup.includes('<option value="ALL">Tất cả phương tiện</option>'));
assert(damageGroup.includes('class="dg-result-title-row"'));
assert(damageGroup.includes('class="dg-detail-message">Đếm theo thời gian bắt đầu sửa chữa trong kỳ.</div>'));
assert(damageGroup.includes('max-height: clamp(420px, calc(100vh - 350px), 650px)'));
assert(!/\n\s*height: clamp\(420px, calc\(100vh - 350px\), 650px\)/.test(damageGroup));
assert(damageGroup.includes('<tfoot><tr><th>Tổng</th>${totalCells}<th class="dg-total-col">${grandTotal}</th></tr></tfoot>'));
assert(damageGroup.includes('class="dg-help-th" data-tooltip="${escapeHtml(groupName(g))}"'));
assert(damageGroup.includes("const damageCardLabel = showCodes ? 'Mã HH' : 'Nhóm HH';"));
assert(damageGroup.includes('const chartWidth = Math.min(600, Math.max(420, 380 + (visibleRows.length * 24)))'));
assert(damageGroup.includes('#damageGroupReportRoot .dg-chart-panel .dg-legend'));
assert(reports.includes("else if (ptMode === 'ALL' && damageMode === 'ALL') mode = 'ALL_ALL';"));
assert(reports.includes("const matrixKey = mode === 'ALL_ALL'"));
const damageHeatmapSection = damageGroup.slice(damageGroup.indexOf('const renderHeatmap ='), damageGroup.indexOf('const drawChart ='));
assert(!damageHeatmapSection.includes('<div class="dg-legend">'));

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

exportContext.getDamageGroupReportData = () => ({
  success: true,
  mode: 'ALL_ALL',
  total: 3,
  filters: { startDate: '2026-08-01', endDate: '2026-08-01', ptMode: 'ALL', ptValue: '', damageMode: 'ALL', damageValue: '' },
  groups: ['FTR-DC'],
  rows: [{ nhomPt: 'Xe nâng', counts: { 'FTR-DC': 3 }, total: 3 }],
  details: [{
    maNk: 'NK02', maPt: 'F02', tenPt: 'Xe nâng 02', nhomPt: 'Xe nâng', maHh: 'FTR-DC-02', tenHh: 'Động cơ',
    nhomMaHh: 'FTR-DC', hdTruocSc: '', ngayGioBD: '01/08/2026 10:00', ngayGioHT: '', moTaHh: '', ketQuaSc: '', trangThai: 'Đang SC'
  }]
});
const allPtDamageCsv = exportContext.exportDamageGroupReport({});
assert(allPtDamageCsv.includes('Tất cả phương tiện'));
assert(allPtDamageCsv.includes('Nhóm hư hỏng'));
assert(allPtDamageCsv.includes('Xe nâng'));
assert(allPtDamageCsv.includes('FTR-DC'));
assert(allPtDamageCsv.includes('Tổng số lần'));

const damageDataContext = {
  Date, String, Number, Array, Object, Set, Map, Math, isNaN,
  SHEET_NAMES: { NK_SC: 'NK_SC', DM_PT: 'DM_PT', DM_HU_HONG: 'DM_HU_HONG' },
  PHUONG_TIEN_PREFIX_MAP: {},
  requireManagerSession_: () => {},
  invalidateSheetCaches_: () => {},
  tryGetReportResultCache_: () => ({ hit: false }),
  saveReportResultCache_: (_entry, value) => value,
  parseDateSafe: value => value instanceof Date ? new Date(value.getTime()) : new Date(value),
  buildReportDateRange_: (start, end) => ({ startMs: new Date(start).setHours(0, 0, 0, 0), endMs: new Date(end).setHours(23, 59, 59, 999) }),
  isWithinReportDateRange_: (date, range) => date.getTime() >= range.startMs && date.getTime() <= range.endMs,
  compareMaNK: (a, b) => String(a).localeCompare(String(b)),
  Session: { getScriptTimeZone: () => 'Asia/Ho_Chi_Minh' },
  Utilities: { formatDate: date => new Date(date).toISOString() },
  getCachedSheetData_: sheet => {
    if (sheet === 'DM_PT') return [
      { Ma_PT: 'PT01', Ten_PT: 'PT 01', Nhom_PT: 'Nhóm A' },
      { Ma_PT: 'PT02', Ten_PT: 'PT 02', Nhom_PT: 'Nhóm A' },
      { Ma_PT: 'PT03', Ten_PT: 'PT 03', Nhom_PT: 'Nhóm B' }
    ];
    if (sheet === 'DM_HU_HONG') return [
      { Ma_HH: 'FTR-BO-01', Ten_HH: 'Lỗi thụt cần', Nhom_HH: 'Hệ thống thụt cần' },
      { Ma_HH: 'FTR-EN-01', Ten_HH: 'Lỗi động cơ', Nhom_HH: 'Động cơ' }
    ];
    return [];
  },
  getCombinedDataByRange_: () => [
    { Ma_NK: 'NK01', Ma_PT_Ref: 'PT01', Ma_HH_Ref: 'FTR-BO-01', Ngay_Gio_BD: new Date('2026-08-10T08:00:00') },
    { Ma_NK: 'NK02', Ma_PT_Ref: 'PT02', Ma_HH_Ref: 'FTR-EN-01', Ngay_Gio_BD: new Date('2026-08-11T08:00:00') },
    { Ma_NK: 'NK03', Ma_PT_Ref: 'PT03', Ma_HH_Ref: 'FTR-BO-01', Ngay_Gio_BD: new Date('2026-08-12T08:00:00') }
  ]
};
vm.createContext(damageDataContext);
[
  'resolveDamageReportPrefixForNhomPt_', 'getDamageReportGroupCode_', 'getDamageReportSystemFromGroup_',
  'getDamageReportShortCode_', 'getDamageGroupReportData'
].forEach(name => vm.runInContext(extractFunction(reports, name), damageDataContext));
const allPtMatrix = damageDataContext.getDamageGroupReportData({
  startDate: '2026-08-01', endDate: '2026-08-31', ptMode: 'ALL', ptValue: '', damageMode: 'ALL', damageValue: ''
});
assert.strictEqual(allPtMatrix.mode, 'ALL_ALL');
assert.strictEqual(allPtMatrix.total, 3);
assert.deepStrictEqual(Array.from(allPtMatrix.rows, row => [row.nhomPt, row.total]), [['Nhóm A', 2], ['Nhóm B', 1]]);
assert.strictEqual(allPtMatrix.details.find(row => row.maPt === 'PT03').nhomPt, 'Nhóm B');

const invalidAllPtDamageMode = damageDataContext.getDamageGroupReportData({
  startDate: '2026-08-01', endDate: '2026-08-31', ptMode: 'ALL', ptValue: '', damageMode: 'GROUP', damageValue: 'FTR-BO'
});
assert.strictEqual(invalidAllPtDamageMode.success, false);
assert(invalidAllPtDamageMode.message.includes('chỉ áp dụng Tất cả nhóm hư hỏng'));

console.log('non_ktpt_report_ui.test.js: OK');

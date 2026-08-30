const assert = require('assert');
const fs = require('fs');
const vm = require('vm');

const codeSource = fs.readFileSync('Code.js', 'utf8');
const reportSource = fs.readFileSync('Reports_Service.js', 'utf8');
const htmlSource = fs.readFileSync('EquipmentHoursReport.html', 'utf8');

function extractFunction(source, name) {
  const start = source.indexOf(`function ${name}(`);
  assert.ok(start >= 0, `Không tìm thấy hàm ${name}`);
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
    if (ch === '}') {
      depth -= 1;
      if (depth === 0) return source.slice(start, i + 1);
    }
  }
  throw new Error(`Hàm ${name} không kết thúc hợp lệ`);
}

function hourLog(maPt, id, date, reading, type = 'Ghi nhận định kỳ', oldReading = '') {
  return {
    Ma_LSGH: id,
    Ma_PT_Ref: maPt,
    Ngay_Ghi_Nhan: new Date(date),
    Chi_So_Moi: reading,
    Chi_So_Cu: oldReading,
    Loai_Ghi_Nhan: type
  };
}

const equipment = [
  { Ma_PT: 'PT_OK', Ten_PT: 'PT hợp lệ', Nhom_PT: 'Xe nâng' },
  { Ma_PT: 'PT_BAD', Ten_PT: 'PT chuỗi lỗi', Nhom_PT: 'Xe nâng' },
  { Ma_PT: 'PT_FALLBACK', Ten_PT: 'PT dùng mốc thay thế', Nhom_PT: 'Xe nâng' },
  { Ma_PT: 'PT_METER', Ten_PT: 'PT thay đồng hồ', Nhom_PT: 'Xe nâng' },
  { Ma_PT: 'PT_LIQ_LOG', Ten_PT: 'PT thanh lý có log', Nhom_PT: 'Xe nâng', Trang_thai: 'Thanh lý' },
  { Ma_PT: 'PT_TRANSFER_NOLOG', Ten_PT: 'PT chuyển đơn vị không log', Nhom_PT: 'Xe nâng', Trang_thai: 'Chuyển đơn vị' }
];
const baselines = {
  PT_OK: hourLog('PT_OK', 'OK-13', '2026-08-13T18:00:00', 1000),
  PT_BAD: hourLog('PT_BAD', 'BAD-13', '2026-08-13T18:00:00', 100),
  PT_FALLBACK: hourLog('PT_FALLBACK', 'FALLBACK-12', '2026-08-12T18:00:00', 2000),
  PT_METER: hourLog('PT_METER', 'METER-13', '2026-08-13T18:00:00', 1000),
  PT_LIQ_LOG: hourLog('PT_LIQ_LOG', 'LIQ-13', '2026-08-13T18:00:00', 500),
  PT_TRANSFER_NOLOG: hourLog('PT_TRANSFER_NOLOG', 'TRANSFER-13', '2026-08-13T18:00:00', 700)
};
const rangeLogs = [
  hourLog('PT_OK', 'OK-14', '2026-08-14T18:00:00', 1010),
  hourLog('PT_OK', 'OK-17', '2026-08-17T18:00:00', 1060),
  hourLog('PT_BAD', 'BAD-14', '2026-08-14T18:00:00', 110),
  hourLog('PT_BAD', 'BAD-15', '2026-08-15T18:00:00', 90),
  hourLog('PT_BAD', 'BAD-17', '2026-08-17T18:00:00', 95),
  hourLog('PT_FALLBACK', 'FALLBACK-17', '2026-08-17T18:00:00', 2070),
  hourLog('PT_METER', 'METER-15', '2026-08-15T18:00:00', 5, 'Thay mới đồng hồ giờ HD', 1010),
  hourLog('PT_METER', 'METER-17', '2026-08-17T18:00:00', 25),
  hourLog('PT_LIQ_LOG', 'LIQ-17', '2026-08-17T18:00:00', 520)
];

const context = {
  console,
  Date,
  Math,
  Number,
  String,
  Array,
  Object,
  Set,
  Map,
  parseFloat,
  parseInt,
  isNaN,
  SHEET_NAMES: { DM_PT: 'DM_PT', LS_GIO_HD: 'LS_GIO_HD' },
  Session: { getScriptTimeZone: () => 'Asia/Ho_Chi_Minh' },
  Utilities: {
    formatDate: (date, zone, pattern) => {
      const d = new Date(date);
      const dd = String(d.getDate()).padStart(2, '0');
      const mm = String(d.getMonth() + 1).padStart(2, '0');
      const yyyy = d.getFullYear();
      return pattern === 'dd/MM/yyyy' ? `${dd}/${mm}/${yyyy}` : `${dd}/${mm}/${yyyy} 18:00:00`;
    }
  },
  parseDateSafe: value => value instanceof Date ? new Date(value.getTime()) : new Date(value),
  requireManagerSession_: () => {},
  safeLog: () => {},
  getSS_: () => ({ getSheets: () => [] }),
  getCachedSheetData_: sheet => sheet === 'DM_PT' ? equipment : [],
  getCombinedDataByRange_: sheet => sheet === 'LS_GIO_HD' ? rangeLogs.map(row => ({ ...row })) : [],
  findLatestLogsBatch: ptList => Object.fromEntries(ptList.map(maPt => [maPt, baselines[maPt] || null])),
  isEquipmentAssignable_: pt => !['Thanh lý', 'Chuyển đơn vị'].includes(String(pt.Trang_thai || '').trim()),
  isEquipmentLiquidated_: pt => String(pt.Trang_thai || '').trim() === 'Thanh lý',
  isEquipmentTransferred_: pt => String(pt.Trang_thai || '').trim() === 'Chuyển đơn vị',
  tryGetReportResultCache_: () => ({ hit: false }),
  saveReportResultCache_: (entry, value) => value
};

vm.createContext(context);
vm.runInContext(extractFunction(codeSource, 'groupHourLogsByPt'), context);
vm.runInContext(extractFunction(codeSource, 'getHourLogForPeriod'), context);
vm.runInContext(extractFunction(reportSource, 'getHourReportDependencySheetNames_'), context);
vm.runInContext(extractFunction(reportSource, 'getEquipmentHoursReportData'), context);
vm.runInContext(extractFunction(codeSource, 'getEquipmentHoursChartData'), context);

const summary = context.getEquipmentHoursReportData('2026-08-14', '2026-08-17', '', '');
const ok = summary.find(row => row.maPt === 'PT_OK');
const bad = summary.find(row => row.maPt === 'PT_BAD');
const fallback = summary.find(row => row.maPt === 'PT_FALLBACK');
const meter = summary.find(row => row.maPt === 'PT_METER');
const liquidatedWithLog = summary.find(row => row.maPt === 'PT_LIQ_LOG');
const transferredWithoutLog = summary.find(row => row.maPt === 'PT_TRANSFER_NOLOG');
assert.strictEqual(ok.totalHours, '60.00');
assert.strictEqual(ok.isValid, true);
assert.strictEqual(ok.ngayGhiDau.startsWith('13/08/2026'), true);
assert.strictEqual(ok.ngayGhiCuoi.startsWith('17/08/2026'), true);
assert.strictEqual(bad.totalHours, null, 'Chuỗi lỗi không được xuất tổng giờ chính thức');
assert.strictEqual(bad.dataStatus, 'INVALID_HOUR_SEQUENCE');
assert.strictEqual(bad.diagnosticHours, 15);
assert.strictEqual(fallback.totalHours, '70.00', 'Mốc thay thế hợp lệ vẫn phải được tính vào tổng giờ');
assert.strictEqual(fallback.needsReview, true);
assert.strictEqual(fallback.ghiChu, 'Thiếu mốc đầu 13/08/2026.');
assert.strictEqual(meter.totalHours, '30.00');
assert.strictEqual(meter.needsReview, false, 'Thay đồng hồ hợp lệ không tự động xếp vào thẻ cần kiểm tra');
assert.match(meter.ghiChu, /Thay đồng hồ: 15\/08\/2026/);
assert.strictEqual(liquidatedWithLog.totalHours, '20.00', 'PT thanh lý có log trong kỳ vẫn phải xuất hiện');
assert.strictEqual(transferredWithoutLog, undefined, 'PT chuyển đơn vị không có log trong kỳ phải bị loại khỏi báo cáo');

assert.match(reportSource, /Thay đồng hồ: \$\{result\.meterChangeDates\.join\(', '\)\}/);
assert.match(reportSource, /needsReview: result\.isValid !== true \|\| result\.usedStartFallback === true/);
assert.match(htmlSource, /data-eh-filter="GROUP"/);
assert.match(htmlSource, /data-eh-filter="REVIEW"/);
assert.match(htmlSource, /hoursTable\.column\(8\)\.search/);
assert.match(htmlSource, /paging: false/);
assert.match(htmlSource, /info: false/);
assert.match(htmlSource, /activeEhSummaryFilter/);
assert.match(htmlSource, /google\.visualization\.ComboChart/);
assert.ok(!htmlSource.includes('Kết quả tạm tính đến Checklist gần nhất trong ngày.'));

const chart = context.getEquipmentHoursChartData('2026-08-14', '2026-08-17', 'ALL', '', 'PT_OK');
assert.strictEqual(chart.mode, 'ALL');
assert.strictEqual(chart.selectedIsValid, true);
assert.strictEqual(chart.data['Xe nâng'].length, 5, 'Biểu đồ gồm header và mọi PT có chuỗi giờ hợp lệ');
assert.strictEqual(chart.data['Xe nâng'][1][0], 'PT_FALLBACK', 'Biểu đồ phải sắp giờ HĐ giảm dần');
assert.strictEqual(chart.data['Xe nâng'][1][1], 70);
assert.match(chart.data['Xe nâng'][2][2], /Hạng 2\/4/);
assert.strictEqual(chart.data['Xe nâng'][2][3], 45, 'Đường TB nhóm chỉ dùng PT có giờ hợp lệ');

const groupChart = context.getEquipmentHoursChartData('2026-08-14', '2026-08-17', 'GROUP', 'Xe nâng', 'PT_OK');
assert.strictEqual(groupChart.mode, 'GROUP');
assert.strictEqual(groupChart.groupName, 'Xe nâng');
assert.strictEqual(groupChart.data.length, 5);
assert.strictEqual(groupChart.selectedMaPt, 'PT_OK');

const invalidSelectedChart = context.getEquipmentHoursChartData('2026-08-14', '2026-08-17', 'GROUP', 'Xe nâng', 'PT_BAD');
assert.strictEqual(invalidSelectedChart.selectedIsValid, false, 'PT lỗi không được giả thành cột 0 giờ');
assert.strictEqual(invalidSelectedChart.data.length, 5, 'PT lỗi không được tính vào dữ liệu và TB nhóm');

console.log('equipment_hours_daily_close.test.js: OK');

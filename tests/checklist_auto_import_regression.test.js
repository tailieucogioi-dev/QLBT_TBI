const assert = require('assert');
const fs = require('fs');
const vm = require('vm');

const headers = [
  'Dấu thời gian',
  'Tên người kiểm tra phương tiện',
  'Mã số NV',
  'Ngày kiểm tra',
  'Ca làm việc',
  'MÃ PHƯƠNG TIỆN',
  'Giờ hoạt động động cơ'
];
const matrix = [
  headers,
  [new Date(2026, 7, 24, 7, 9), 'Tô Văn Đức', 3727, '24/08/2026', 'Ngày', 'PM02', 7440],
  [new Date(2026, 7, 26, 10, 44), 'Trần A Níc', 3589, '26/08/2026', 'Ngày', 'PM02', 7442],
  [new Date(2026, 7, 26, 23, 55), 'Người kiểm tra', 9999, '25/08/2026', 'Đêm', 'KM01', 100]
];

function rangeValues(row, col, numRows, numCols) {
  return matrix.slice(row - 1, row - 1 + numRows)
    .map(source => source.slice(col - 1, col - 1 + numCols));
}

const sheet = {
  getLastRow: () => matrix.length,
  getRange: (row, col, numRows, numCols) => ({
    getValues: () => rangeValues(row, col, numRows, numCols)
  })
};

const context = {
  console,
  Date,
  Math,
  JSON,
  String,
  Number,
  Object,
  Array,
  RegExp,
  isNaN,
  parseFloat,
  parseInt,
  SpreadsheetApp: { openById: () => ({ getSheetByName: () => sheet }) },
  Session: { getScriptTimeZone: () => 'Asia/Ho_Chi_Minh' },
  Utilities: {
    formatDate: (date, tz, pattern) => {
      const pad = value => String(value).padStart(2, '0');
      if (pattern === 'yyyy-MM-dd') return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
      return `${pad(date.getDate())}/${pad(date.getMonth() + 1)}/${date.getFullYear()}`;
    }
  },
  parseDateSafe: value => value instanceof Date ? new Date(value.getTime()) : new Date(value)
};

vm.createContext(context);
vm.runInContext(fs.readFileSync('Checklist_Service.js', 'utf8'), context);

const cfg = {
  nhom: 'Xe Nâng container',
  ssId: 'PM02_SOURCE',
  sheetName: 'Câu trả lời biểu mẫu 1',
  colMaPT: 5,
  colGio: 6,
  colNgay: 3,
  maPtFixed: null
};

const read = context.readChecklistFile_(cfg, 2);
assert.strictEqual(read.result['PM02_2026-08-24'].gio, 7440);
assert.strictEqual(read.result['PM02_2026-08-26'].gio, 7442);
assert.strictEqual(read.result['PM02_2026-08-25'], undefined, 'PM02 không được tự tạo Checklist ngày 25/08.');
assert.ok(!Object.values(read.result).some(item => item.gio === 3727), 'Mã nhân viên không được đọc thành chỉ số giờ.');
assert.deepStrictEqual(
  JSON.parse(JSON.stringify(read.dateWarnings)),
  [{ maPt: 'KM01', ngayChecklist: '2026-08-25', ngayGui: '2026-08-26', sourceRow: 4, sourceLabel: 'Xe Nâng container' }]
);

assert.strictEqual(context.isPendingChecklistMeterConfirmation_({ status: 'PENDING', loaiBienDong: 'RESET_GIAM' }), true);
assert.strictEqual(context.isPendingChecklistMeterConfirmation_({ status: 'PENDING', loaiBienDong: 'VUOT_NGUONG_TANG' }), false);
assert.strictEqual(context.isPendingChecklistMeterConfirmation_({ status: 'CONFIRMED', loaiBienDong: 'RESET_GIAM' }), false);
assert.strictEqual(context.isChecklistHourMeterResetCandidate_(988, 4070), false, 'Tăng mạnh không phải thay đồng hồ.');
assert.strictEqual(context.isChecklistHourMeterResetCandidate_(7440, 20), true, 'Giảm/reset hơn 95% là ứng viên cần xác nhận.');
assert.strictEqual(context.isChecklistHourMeterResetCandidate_(7440, 7000), false, 'Giảm nhẹ chỉ là bất thường, không phải thay đồng hồ.');

const html = fs.readFileSync('ChecklistImportManager.html', 'utf8');
assert.ok(html.includes('id="triggerToggleBtn"'));
assert.ok(html.includes('id="triggerToggleScopeTooltip"'));
assert.ok(html.includes('Không xóa dữ liệu, không xóa mốc đọc'));
assert.ok(html.includes('triggerToggleBtn.title = triggerHelpText'));
assert.ok(!html.includes('id="setupTriggerBtn"'));
assert.ok(!html.includes('id="removeTriggerBtn"'));
assert.ok(html.includes('120 dòng trước mốc đã lưu'));
assert.ok(html.includes('dòng dữ liệu đầu tiên của cả 8 file'));
assert.ok(html.includes('syncPendingMeterButton(rows)'));

const serviceSource = fs.readFileSync('Checklist_Service.js', 'utf8');
const importStart = serviceSource.indexOf('function autoImportHourLogs_()');
const importEnd = serviceSource.indexOf('// ── Gửi email cảnh báo tổng hợp', importStart);
const importSource = serviceSource.slice(importStart, importEnd);
assert.ok(!importSource.includes("loaiBienDong: 'VUOT_NGUONG_TANG'"));
assert.ok(importSource.includes('Tăng vượt giới hạn chỉ là dữ liệu bất thường'));
assert.ok(serviceSource.includes("CacheService.getScriptCache().remove(getChecklistEntriesCacheKey_"));

console.log('checklist_auto_import_regression.test.js: OK');

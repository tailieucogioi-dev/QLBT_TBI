const assert = require('assert');
const fs = require('fs');
const vm = require('vm');

const headers = [
  'Dấu thời gian',
  'Mã PT',
  'Giờ hoạt động',
  'Ngày kiểm tra',
  'Người thực hiện',
  'Ca làm việc',
  'Ghi chú',
  'Tình trạng phanh',
  'Tình trạng đèn'
];
let matrix = [
  headers,
  [new Date(2026, 7, 24, 7, 5), 'CP01', 100, '24/08/2026', 'NV01', 'Ca 1', 'Nội dung ở cột G không được xét', '', 'Đèn trái không sáng'],
  [new Date(2026, 7, 24, 18, 10), 'CP01', 105, '24/08/2026', 'NV02', 'Ca 2', 'Ghi chú khác Bình thường', 'Bình thường', 'Bình thường']
];

function rangeValues(row, col, numRows, numCols) {
  return matrix
    .slice(row - 1, row - 1 + numRows)
    .map(sourceRow => sourceRow.slice(col - 1, col - 1 + numCols));
}

const fakeSheet = {
  getLastRow: () => matrix.length,
  getLastColumn: () => matrix[0].length,
  getRange: (row, col, numRows, numCols) => ({
    getValues: () => rangeValues(row, col, numRows, numCols),
    getDisplayValues: () => rangeValues(row, col, numRows, numCols)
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
  SpreadsheetApp: {
    openById: () => ({
      getSheetByName: () => fakeSheet
    })
  },
  Utilities: {
    formatDate: (date, tz, pattern) => {
      const pad = value => String(value).padStart(2, '0');
      const dateText = pad(date.getDate()) + '/' + pad(date.getMonth() + 1) + '/' + date.getFullYear();
      if (pattern === 'yyyy-MM-dd') return date.getFullYear() + '-' + pad(date.getMonth() + 1) + '-' + pad(date.getDate());
      if (pattern === 'dd/MM/yyyy') return dateText;
      return dateText + ' ' + pad(date.getHours()) + ':' + pad(date.getMinutes());
    }
  },
  Session: { getScriptTimeZone: () => 'Asia/Ho_Chi_Minh' },
  CacheService: { getScriptCache: () => ({ get: () => null, put: () => {} }) },
  parseDateSafe: value => {
    if (value instanceof Date) return new Date(value.getTime());
    const match = String(value || '').match(/^(\d{2})\/(\d{2})\/(\d{4})(?:\s+(\d{2}):(\d{2}))?$/);
    if (match) return new Date(+match[3], +match[2] - 1, +match[1], +(match[4] || 0), +(match[5] || 0));
    return new Date(value);
  }
};

vm.createContext(context);
vm.runInContext(fs.readFileSync('Checklist_Service.js', 'utf8'), context);

const cfg = {
  nhom: 'Xe Đầu kéo',
  ssId: 'TEST_FILE',
  sheetName: 'Câu trả lời biểu mẫu 1',
  colMaPT: 1,
  colGio: 2,
  colNgay: 3,
  maPtFixed: null
};

// Luồng LS_GIO_HD vẫn lấy chỉ số lớn nhất của PT trong ngày.
const hourResult = context.readChecklistFile_(cfg, 2);
assert.strictEqual(hourResult.result['CP01_2026-08-24'].gio, 105);

// Báo cáo bất thường giữ riêng từng lượt và bỏ câu trả lời Bình thường.
const abnormal = context.readChecklistAbnormalRowsFromFile_(
  cfg,
  new Date(2026, 7, 24, 0, 0),
  new Date(2026, 7, 24, 23, 59),
  'Asia/Ho_Chi_Minh'
);
assert.strictEqual(abnormal.scannedSubmissions, 2);
assert.strictEqual(abnormal.abnormalSubmissions, 1);
assert.strictEqual(abnormal.abnormalAnswers, 2);
assert.strictEqual(abnormal.rows[0].maPt, 'CP01');
assert.strictEqual(abnormal.rows[0].question, 'Tình trạng phanh');
assert.strictEqual(abnormal.rows[0].answer, 'Không trả lời (ô trống)');
assert.strictEqual(abnormal.rows[0].sourceColumn, 8);
assert.strictEqual(abnormal.rows[1].question, 'Tình trạng đèn');
assert.strictEqual(abnormal.rows[1].answer, 'Đèn trái không sáng');

// Báo cáo giờ HĐ lấy Checklist sớm nhất sau 06:00, lùi mốc khi thiếu ngày liền trước.
matrix = [
  headers,
  [new Date(2026, 7, 24, 6, 20), 'CP01', 100, '24/08/2026', '', '', '', 'Bình thường', 'Bình thường'],
  [new Date(2026, 7, 24, 8, 0), 'CP01', 101, '24/08/2026', '', '', '', 'Bình thường', 'Bình thường'],
  [new Date(2026, 7, 25, 6, 10), 'CP01', 130, '25/08/2026', '', '', '', 'Bình thường', 'Bình thường'],
  [new Date(2026, 7, 19, 6, 10), 'CP02', 50, '19/08/2026', '', '', '', 'Bình thường', 'Bình thường'],
  [new Date(2026, 7, 25, 6, 15), 'CP02', 70, '25/08/2026', '', '', '', 'Bình thường', 'Bình thường'],
  [new Date(2026, 7, 25, 6, 25), 'CP03', 5, '25/08/2026', '', '', '', 'Bình thường', 'Bình thường'],
  [new Date(2026, 7, 24, 6, 17), 'GW01', 79525, '24/08/2026', '', '', '', 'Bình thường', 'Bình thường'],
  [new Date(2026, 7, 25, 6, 26), 'GW01', 79536, '25/08/2026', '', '', '', 'Bình thường', 'Bình thường']
];
context.requireManagerSession_ = () => ({ role: 'Quản lý' });
context.getChecklistConfigFromSheet_ = () => ({ configs: [cfg], fromSheet: true });
context.validateChecklistFileStructure_ = () => ({ valid: true, errors: [] });
const dailyHours = context.getChecklistDailyHourReport('2026-08-25', '2026-08-25T09:00');
const cp01 = dailyHours.rows.find(row => row.maPt === 'CP01');
const cp02 = dailyHours.rows.find(row => row.maPt === 'CP02');
const cp03 = dailyHours.rows.find(row => row.maPt === 'CP03');
const gw01 = dailyHours.rows.find(row => row.maPt === 'GW01');
assert.strictEqual(cp01.previousHour, 100);
assert.strictEqual(cp01.currentHour, 130);
assert.strictEqual(cp01.operatingHours, 30);
assert.strictEqual(cp01.reportDate, '24/08/2026');
assert.strictEqual(cp01.reportDateKey, '2026-08-24');
assert.strictEqual(cp01.statusCode, 'OVER_25');
assert.strictEqual(cp02.previousHour, 50);
assert.strictEqual(cp02.dayGap, 6);
assert.strictEqual(cp02.reportDate, '19/08/2026');
assert.strictEqual(cp02.statusCode, 'OK_PREVIOUS_OLDER');
assert.strictEqual(cp03.statusCode, 'MISSING_PREVIOUS');
assert.strictEqual(gw01.operatingHours, 11);
assert.strictEqual(gw01.reportDate, '24/08/2026');

// Báo cáo nhiều ngày giữ nguyên quy tắc của từng ngày và gắn ngày tính giờ HĐ.
context.getChecklistEligiblePtListOnDate_ = () => [
  { maPt: 'GW01', tenPt: 'Cẩu GW01', nhomPt: 'Cần cẩu bờ' },
  { maPt: 'GW02', tenPt: 'Cẩu GW02', nhomPt: 'Cần cẩu bờ' }
];
context.getChecklistPtMasterMap_ = () => ({
  GW01: { maPt: 'GW01', tenPt: 'Cẩu GW01', nhomPt: 'Cần cẩu bờ' },
  GW02: { maPt: 'GW02', tenPt: 'Cẩu GW02', nhomPt: 'Cần cẩu bờ' }
});
const rangedHours = context.getChecklistDailyHourReportRange('2026-08-25', '2026-08-25', '2026-08-25T09:00');
assert.strictEqual(rangedHours.dayCount, 1);
assert.strictEqual(rangedHours.rows.length, 4);
assert.strictEqual(rangedHours.rows.find(row => row.maPt === 'CP01').reportDate, '24/08/2026');
assert.strictEqual(rangedHours.rows.find(row => row.maPt === 'CP02').reportDate, '19/08/2026');
assert.strictEqual(rangedHours.rows.find(row => row.maPt === 'GW01').operatingHours, 11);
assert.strictEqual(rangedHours.rows.find(row => row.maPt === 'GW01').reportDate, '24/08/2026');
assert.strictEqual(rangedHours.rows.find(row => row.maPt === 'GW01').nhomPt, 'Cần cẩu bờ');
assert.strictEqual(rangedHours.missingHourCount, 1);
assert.strictEqual(rangedHours.missingHour[0].maPt, 'GW02');
assert.strictEqual(rangedHours.missingHour[0].missingDateText, '25/08/2026');

// Chọn 22-25/08 tạo đúng bốn kỳ; kỳ 25/08 của CP02 vẫn hợp lệ dù mốc đầu lùi về 19/08.
const fourPeriodHours = context.getChecklistDailyHourReportRange('2026-08-22', '2026-08-25', '2026-08-25T09:00');
assert.strictEqual(fourPeriodHours.dayCount, 4);
const cp02FallbackPeriod = fourPeriodHours.rows.find(row => row.maPt === 'CP02' && row.currentChecklistDate === '25/08/2026');
assert.strictEqual(cp02FallbackPeriod.reportDate, '19/08/2026');
assert.strictEqual(cp02FallbackPeriod.operatingHours, 20);
assert.strictEqual(cp02FallbackPeriod.statusCode, 'OK_PREVIOUS_OLDER');

// Thẻ thiếu Checklist tổng hợp trực tiếp từ Checklist, không đọc LS_GIO_HD.
context.getChecklistEligiblePtListOnDate_ = () => [
  { maPt: 'CP04', tenPt: 'Đầu kéo 04', nhomPt: 'Xe Đầu kéo' }
];
context.getChecklistDetailsOnDate_ = () => ({ map: {}, fileErrors: [] });
const missingSummary = context.getChecklistMissingSummary('2026-08-24', '2026-08-25');
assert.strictEqual(missingSummary.counts.missingChecklist, 1);
assert.strictEqual(missingSummary.missingChecklist[0].missingDayCount, 2);
assert.strictEqual(missingSummary.missingHour, undefined);

// PT có phiếu sửa chữa giao với ngày báo cáo phải được loại khỏi yêu cầu checklist.
context.SHEET_NAMES = { NK_SC: 'NK_SC' };
context.getCachedSheetData_ = sheetName => sheetName === 'NK_SC' ? [
  { Ma_NK: 'DX260824-001', Ma_PT_Ref: 'CP01', Ngay_Gio_BD: new Date(2026, 7, 24, 8, 0), Ngay_Gio_HT: 'Đang sửa chữa' },
  { Ma_NK: 'DX260823-001', Ma_PT_Ref: 'CP02', Ngay_Gio_BD: new Date(2026, 7, 23, 8, 0), Ngay_Gio_HT: new Date(2026, 7, 23, 10, 0) }
] : [];
const repairingSet = context.getRepairingPtSetOnDate_(new Date(2026, 7, 24));
assert.strictEqual(repairingSet.CP01, true);
assert.strictEqual(repairingSet.CP02, undefined);

const autoHtml = fs.readFileSync('ChecklistImportManager.html', 'utf8');
assert.ok(!autoHtml.includes('createAbnormalReportBtn'));
assert.ok(autoHtml.includes('last-run-category-grid'));

const html = fs.readFileSync('ChecklistAbnormalReport.html', 'utf8');
assert.ok(html.includes("'getChecklistAbnormalReport'"));
assert.ok(html.includes("'getChecklistDailyHourReportRange'"));
assert.ok(html.includes("'getChecklistMissingSummary'"));
assert.ok(html.includes('hoặc để trống được tính là bất thường'));
assert.ok(html.includes('id="dailyFromDate"'));
assert.ok(html.includes('id="dailyToDate"'));
assert.ok(html.includes('id="dailyReportMenu"'));
assert.ok(html.includes('data-report-choice="abnormal"'));
assert.ok(html.includes('data-report-choice="hours"'));
assert.ok(html.includes('Bất thường Checklist'));
assert.ok(html.includes('Giờ HĐ PT'));
assert.ok(html.includes('id="abnormalView" class="d-none"'));
assert.ok(html.includes("switchTab('')"));
assert.ok(html.includes('PT không có Checklist'));
assert.ok(html.includes('PT không có chỉ số giờ HĐ'));
assert.ok(html.includes('Thiếu chỉ số hợp lệ trong Checklist ít nhất một kỳ.'));
assert.ok(html.includes('source.missingHour'));
assert.ok(html.includes('hourData.missingHourCount'));
assert.ok(html.includes('data-hour-filter="calculated"'));
assert.ok(html.includes('data-hour-filter="over25"'));
assert.ok(html.includes('data-hour-filter="review"'));
assert.ok(html.includes("row.statusCode==='OVER_25'"));
assert.ok(html.includes("row.statusCode==='MISSING_PREVIOUS'||row.statusCode==='METER_REVIEW'"));
assert.ok(html.includes('function groupHourRows(rows)'));
assert.ok(html.includes('function groupHourSections(items)'));
assert.ok(html.includes('<th>Ngày tính<br>giờ HĐ</th>'));
assert.ok(html.includes('<th>Thời gian Checklist<br>hôm trước</th>'));
assert.ok(html.includes('<th>Chỉ số<br>hôm trước</th>'));
assert.ok(html.includes('#hoursTable,#abnormalTable{max-height:82vh}'));
assert.ok(html.includes('.summary-row{display:flex;flex-wrap:wrap;justify-content:center'));
assert.ok(html.includes('width:max-content;min-width:150px;max-width:230px'));
assert.ok(html.includes('.summary-card:hover .help,.summary-card:focus-visible .help{display:block}'));
assert.ok(html.includes('function updateDailyNote(tab)'));
assert.ok(html.includes("updateDailyNote(activeTab);abnormalView.classList.add('d-none')"));
assert.ok(!html.includes('screen-group-row'));
assert.ok(!html.includes('screen-group-total'));
assert.ok(html.includes('Number(hourData.dayCount||1)>1'));
assert.ok(html.includes('Tổng hợp giờ hoạt động theo phương tiện'));
assert.ok(html.includes('data-hour-pt'));
assert.ok(html.includes('function openHourDetail(maPt)'));
assert.ok(html.includes('Số ngày có dữ liệu'));
assert.ok(html.includes('Số ngày thiếu dữ liệu'));
assert.ok(!html.includes('<th>Ngày trên 25 giờ</th>'));
assert.ok(!html.includes('<th>Ngày cần xác nhận</th>'));
assert.ok(html.includes('function getExpectedHourPeriod()'));
assert.ok(html.includes('function buildHourExportGroups()'));
assert.ok(html.includes('function buildHourSummarySheet('));
assert.ok(html.includes('function buildHourMatrixSheet('));
assert.ok(html.includes('XLSX.utils.book_append_sheet'));
assert.ok(html.includes("typeof window.ensureSheetJsReady==='function'"));
assert.ok(html.includes(':window.XLSX'));
assert.ok(html.includes('BC_Giờ PT_${fileToken}.xlsx'));
assert.ok(html.includes('_TH_PT`.slice(0,31)'));
assert.ok(html.includes('_GIO_HD`.slice(0,31)'));
assert.ok(html.includes('shiftReportDisplayDate(fromInput.value,-1)'));
assert.ok(html.includes('.hour-warning>td{background-color:#fff3cd!important}'));
assert.ok(html.includes('(hourData.rows||[]).forEach'));
assert.ok(html.includes('refresh-current'));
assert.ok(html.includes('height:34px!important;min-height:34px!important'));
assert.ok(html.includes('Thời gian Checklist'));
assert.ok(!html.includes('Nội dung tóm tắt'));
assert.ok(html.includes('Xuất file'));
assert.ok(html.includes("registerViewInit('ChecklistAbnormalReport'"));
const scripts = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)];
scripts.forEach(match => new Function(match[1]));

const menuHtml = fs.readFileSync('WebAppUI.html', 'utf8');
const checklistMenu = menuHtml.match(/<ul id="checklistMenu"[\s\S]*?<\/ul>/)[0];
assert.ok(checklistMenu.includes('ChecklistImportManager'));
assert.ok(checklistMenu.includes('SettingsChecklist'));
assert.ok(checklistMenu.includes('ChecklistAbnormalReport'));
const systemMenu = menuHtml.match(/<ul id="systemMenu"[\s\S]*?<\/ul>/)[0];
assert.ok(systemMenu.includes('ClearCache'));
assert.ok(!systemMenu.includes('ChecklistImportManager'));

const authSource = fs.readFileSync('Auth_Session.js', 'utf8');
assert.ok(authSource.includes("'ChecklistAbnormalReport'"));
assert.ok(authSource.includes("'getChecklistDailyHourReportRange'"));
assert.ok(authSource.includes("'getChecklistMissingSummary'"));

console.log('checklist_abnormal_report.test.js: OK');

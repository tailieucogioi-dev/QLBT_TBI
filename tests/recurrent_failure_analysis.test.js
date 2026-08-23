const assert = require('assert');
const fs = require('fs');
const vm = require('vm');

const reports = fs.readFileSync('Reports_Service.js', 'utf8');
const ui = fs.readFileSync('RecurrentFailureAnalysis.html', 'utf8');

function extractFunction(source, name) {
  const start = source.indexOf(`function ${name}(`);
  assert.ok(start >= 0, `Không tìm thấy hàm ${name}`);
  const braceStart = source.indexOf('{', start);
  let depth = 0, quote = null, escaped = false;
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

const repair = (maNk, maPt, maHh, start, end, type = 'Đột xuất (Đang hoạt động)') => ({
  Ma_NK: maNk, Ma_PT_Ref: maPt, Ma_HH_Ref: maHh, Loai_SC: type,
  Ngay_Gio_BD: new Date(start), Ngay_Gio_HT: end ? new Date(end) : '',
  Trang_Thai: end ? 'Hoàn Thành' : 'Đang Sửa Chữa', Mo_Ta_HH: `Mô tả ${maNk}`, Ket_Qua_SC: end ? 'Đã sửa' : ''
});

const nkRows = [
  repair('P1-1', 'P1', 'HH1', '2026-01-01T08:00:00', '2026-01-01T10:00:00'),
  repair('P1-2', 'P1', 'HH1', '2026-01-05T08:00:00', '2026-01-05T10:00:00'),
  repair('P1-3', 'P1', 'HH1', '2026-01-20T08:00:00', ''),
  repair('P2-1', 'P2', 'HH2', '2026-01-01T08:00:00', '2026-01-01T09:00:00', 'Sửa chữa có kế hoạch'),
  repair('P2-2', 'P2', 'HH2', '2026-01-10T08:00:00', '2026-01-10T09:00:00', 'Sửa chữa có kế hoạch'),
  repair('OLD-1', 'OLD', 'HH3', '2026-01-01T08:00:00', '2026-01-01T09:00:00'),
  repair('OLD-2', 'OLD', 'HH3', '2026-01-15T08:00:00', '2026-01-15T09:00:00'),
  repair('P4-1', 'P4', 'HH4', '2026-01-01T08:00:00', '2026-01-10T08:00:00'),
  repair('P4-2', 'P4', 'HH4', '2026-01-05T08:00:00', '2026-01-05T10:00:00')
];
const dmPt = [
  { Ma_PT: 'P1', Nhom_PT: 'N1', Trang_thai: 'Hoạt động' },
  { Ma_PT: 'P2', Nhom_PT: 'N1', Trang_thai: 'Chuyển đơn vị' },
  { Ma_PT: 'P4', Nhom_PT: 'N1', Trang_thai: 'Hoạt động' }
];

const context = {
  console, Date, Math, Number, String, Array, Object, Set, isNaN,
  SHEET_NAMES: { NK_SC: 'NK_SC', DM_PT: 'DM_PT' },
  requireManagerSession_: () => {}, tryGetReportResultCache_: () => ({ hit: false }),
  saveReportResultCache_: (_entry, value) => value, reportLog_: () => {},
  getCombinedDataByRange_: () => nkRows.map(row => ({ ...row })),
  getCachedSheetData_: () => dmPt.map(row => ({ ...row })),
  parseDateSafe: value => value instanceof Date ? new Date(value.getTime()) : new Date(value),
  buildReportDateRange_: (start, end) => ({
    startMs: new Date(`${start}T00:00:00`).getTime(), endMs: new Date(`${end}T23:59:59`).getTime()
  }),
  Session: { getScriptTimeZone: () => 'Asia/Ho_Chi_Minh' },
  Utilities: { formatDate: date => date.toISOString().replace('.000Z', '') }
};
vm.createContext(context);
vm.runInContext(extractFunction(reports, 'getRecurrentFailureAnalysis'), context);

const result = context.getRecurrentFailureAnalysis('2026-01-01', '2026-01-31', 'ALL', '', { recurrenceDays: 30 });
assert.strictEqual(result.some(row => row.maPt === 'P2'), false, 'Mặc định không tính SC kế hoạch');
const p1 = result.find(row => row.maPt === 'P1');
assert.strictEqual(p1.count, 3);
assert.strictEqual(p1.recurrenceCount, 2);
assert.strictEqual(p1.recurrentWithin7, 1);
assert.strictEqual(p1.unresolvedCount, 1);
assert.strictEqual(p1.priorityCode, 'HIGH');
const old = result.find(row => row.maPt === 'OLD');
assert.strictEqual(old.ptStatus, 'Không còn trong danh mục');
const overlap = result.find(row => row.maPt === 'P4');
assert.strictEqual(overlap.overlapCount, 1);
assert.strictEqual(overlap.priorityCode, 'REVIEW');
assert.strictEqual(overlap.priority, 'Chưa xác nhận');

const withPlanned = context.getRecurrentFailureAnalysis('2026-01-01', '2026-01-31', 'ALL', '', { recurrenceDays: 30, includePlanned: true });
assert.strictEqual(withPlanned.find(row => row.maPt === 'P2').ptStatus, 'Chuyển đơn vị');

assert(ui.includes('id="recurrenceDaysRFA"'));
assert(ui.includes('id="includePlannedRFA"'));
assert(ui.includes('id="rfaToggleAllBtn"'));
assert(ui.includes('id="rfaChartLegend"'));
assert(ui.includes('id="rfaFilterGrid"'));
assert(ui.includes('grid-template-areas:"start end scope secondary" "days type type action"'));
assert(ui.includes("const colorByPt = {}"));
assert(ui.includes("['high','Cần ưu tiên'"));
assert(ui.includes("['open','Có phiếu đang sửa'"));
assert(ui.includes('Cách nhau ngắn nhất'));
assert(ui.includes('const formatGapForDisplay'));
assert(ui.includes('#topFailureModal .modal-content{height:calc(100vh - 28px)}'));
assert(ui.includes('#failureDetailModal #modalFailureDetails{flex:1 1 auto;min-height:0;overflow:auto'));
assert(ui.includes('.rfa-table-wrap thead th{position:sticky;top:0'));
assert(!ui.includes('Ưu tiên cao'));
assert(ui.includes('class="rfa-timeline"'));
assert(ui.includes("window.googleScriptRunPromise('getRecurrentFailureAnalysis', start.value, end.value, filterLevel, filterValue, analysisOptions())"));
assert(ui.includes("window.googleScriptRunPromise('getFailureDetailsByPtAndHh', maPt, maHh, start.value, end.value, analysisOptions())"));
assert(!/^\s*\.modal-content\s*\{/m.test(ui));

console.log('recurrent_failure_analysis.test.js: OK');

const assert = require('assert');
const fs = require('fs');
const vm = require('vm');

const reports = fs.readFileSync('Reports_Service.js', 'utf8');
const ui = fs.readFileSync('GeneralStatistics.html', 'utf8');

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

const rows = [
  { Ma_NK:'NK1', Ma_PT_Ref:'P1', Ma_HH_Ref:'HH1', Loai_SC:'Đột xuất (Đang hoạt động)', Ngay_Gio_BD:new Date('2026-08-01T08:00:00'), Ngay_Gio_HT:new Date('2026-08-01T10:00:00') },
  { Ma_NK:'NK2', Ma_PT_Ref:'P1', Ma_HH_Ref:'HH2', Loai_SC:'Chủ động (Không hoạt động)', Ngay_Gio_BD:new Date('2026-08-02T08:00:00'), Ngay_Gio_HT:'' },
  { Ma_NK:'NK3', Ma_PT_Ref:'P2', Ma_HH_Ref:'HH1', Loai_SC:'Sửa chữa có kế hoạch', Ngay_Gio_BD:new Date('2026-08-03T08:00:00'), Ngay_Gio_HT:new Date('2026-08-03T09:00:00') },
  { Ma_NK:'NK4', Ma_PT_Ref:'P3', Ma_HH_Ref:'HH1', Loai_SC:'Đột xuất (Đang hoạt động)', Ngay_Gio_BD:new Date('2026-08-04T08:00:00'), Ngay_Gio_HT:new Date('2026-08-04T09:00:00') }
];
const dmPt = [
  { Ma_PT:'P1', Nhom_PT:'Xe nâng', Trang_thai:'Hoạt động' },
  { Ma_PT:'P2', Nhom_PT:'Xe nâng', Trang_thai:'Hoạt động' },
  { Ma_PT:'P3', Nhom_PT:'Xe nâng', Trang_thai:'Chuyển đơn vị' }
];
const dmHh = [
  { Ma_HH:'HH1', Nhom_HH:'Động cơ' },
  { Ma_HH:'HH2', Nhom_HH:'Điện' }
];

const context = {
  console, Date, Math, Number, String, Array, Object, isNaN,
  SHEET_NAMES:{ NK_SC:'NK_SC', DM_HU_HONG:'DM_HU_HONG', DM_PT:'DM_PT' },
  PHUONG_TIEN_PREFIX_MAP:{ 'Xe nâng':'FTR' },
  tryGetReportResultCache_:() => ({ hit:false }),
  saveReportResultCache_:(_entry,value) => value,
  getCombinedDataByRange_:() => rows.map(row => ({ ...row })),
  getCachedSheetData_:sheet => (sheet === 'DM_HU_HONG' ? dmHh : dmPt).map(row => ({ ...row })),
  buildReportDateRange_:(start,end) => ({ startMs:new Date(`${start}T00:00:00`).getTime(), endMs:new Date(`${end}T23:59:59`).getTime() }),
  parseDateSafe:value => value instanceof Date ? new Date(value.getTime()) : new Date(value),
  isWithinReportDateRange_:(date,range) => date.getTime() >= range.startMs && date.getTime() <= range.endMs
};
vm.createContext(context);
vm.runInContext(extractFunction(reports, 'getGeneralStatisticsData_'), context);

const result = context.getGeneralStatisticsData_('2026-08-01', '2026-08-31');
assert.strictEqual(result.totalBreakdowns, 3, 'Không được tính sửa chữa kế hoạch');
assert.strictEqual(result.affectedEquipmentCount, 2);
assert.strictEqual(result.damageGroupCount, 2);
assert.strictEqual(result.inProgressCount, 1);
assert.deepStrictEqual(Array.from(result.breakdownChart[1]), ['P1', 2]);
assert.deepStrictEqual(Array.from(result.damageChart[1]), ['Động cơ', 2]);
assert.strictEqual(result.equipmentStatusByMaPt.P3, 'Chuyển đơn vị');

assert(ui.includes('id="gsHelpBtn"'));
assert(ui.includes('id="gsSummary" class="gs-summary-cards"'));
assert(ui.includes('id="gsPtViewBtn"'));
assert(ui.includes('id="gsDamageViewBtn"'));
assert(ui.includes('id="gsPtRanking"'));
assert(ui.includes('id="gsGroupRanking"'));
assert(ui.includes("const metricHelp ="));
assert(ui.includes('const openDamageGroupDetail ='));
assert(!ui.includes('id="showDamageTableBtn"'));
assert(!ui.includes('id="gsDamageTableArea"'));
assert(!ui.includes('updateCardHeaderStyles'));
const ptModalSection = ui.slice(ui.indexOf('const openDetailListModal ='), ui.indexOf('const ensureGoogleChartsLoaded'));
assert(ptModalSection.indexOf('gsDetailModalTitle.textContent') < ptModalSection.indexOf("window.googleScriptRunPromise('getGeneralStatisticsPtDetails'"));
assert(ptModalSection.indexOf("gsPtDetailAreaDiv.innerHTML = '<i class=\"fas fa-spinner") < ptModalSection.indexOf("window.googleScriptRunPromise('getGeneralStatisticsPtDetails'"));

console.log('general_statistics.test.js: OK');

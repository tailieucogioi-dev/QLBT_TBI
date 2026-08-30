const assert = require('assert');
const fs = require('fs');
const vm = require('vm');

const code = fs.readFileSync('Code.js', 'utf8');
const ui = fs.readFileSync('MaintenanceEfficiency.html', 'utf8');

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
    if (ch === '}' && --depth === 0) return source.slice(start, i + 1);
  }
  throw new Error(`Hàm ${name} không kết thúc hợp lệ`);
}

const rows = {
  NK_SC: [
    {
      Ma_NK: 'DX01', Ma_PT_Ref: 'P1', Loai_SC: 'Đột xuất (Đang hoạt động)',
      Trang_Thai: 'Hoàn Thành', Ngay_Gio_BD: new Date('2026-08-01T08:00:00'),
      Ngay_Gio_HT: new Date('2026-08-01T10:00:00'), Mo_Ta_HH: 'Hỏng A'
    },
    {
      Ma_NK: 'KH01', Ma_PT_Ref: 'P2', Loai_SC: 'Sửa chữa có kế hoạch',
      Trang_Thai: 'Hoàn Thành', Ngay_Gio_BD: new Date('2026-08-02T08:00:00'),
      Ngay_Gio_HT: new Date('2026-08-02T09:00:00'), Ngay_KH_KT_SC_BD: new Date('2026-08-02T12:00:00'),
      Mo_Ta_HH: 'Bảo trì B'
    }
  ],
  LS_GH: [],
  DM_PT: [
    { Ma_PT: 'P1', Nhom_PT: 'N1', Trang_thai: 'Hoạt động' },
    { Ma_PT: 'P2', Nhom_PT: 'N1', Trang_thai: 'Chuyển đơn vị' }
  ]
};

const context = {
  console, Date, Math, String, Object, Array, isNaN,
  SHEET_NAMES: { NK_SC: 'NK_SC', LS_GH: 'LS_GH', DM_PT: 'DM_PT' },
  requireManagerSession_: () => {},
  tryGetReportResultCache_: () => ({ hit: false }),
  saveReportResultCache_: (_entry, value) => value,
  getCombinedDataByRange_: sheet => rows[sheet].map(row => ({ ...row })),
  getCachedSheetData_: sheet => rows[sheet].map(row => ({ ...row })),
  parseDateSafe: value => new Date(value),
  Session: { getScriptTimeZone: () => 'Asia/Ho_Chi_Minh' },
  Utilities: {
    formatDate: (date, _tz, format) => {
      const d = String(date.getDate()).padStart(2, '0');
      const m = String(date.getMonth() + 1).padStart(2, '0');
      const y = date.getFullYear();
      return format.includes('HH') ? `${d}/${m}/${y} 08:00` : `${d}/${m}/${y}`;
    }
  }
};
vm.createContext(context);
vm.runInContext(extractFunction(code, 'getMaintenanceEfficiencyData'), context);

const all = context.getMaintenanceEfficiencyData('2026-08-01', '2026-08-31', { scopeType: 'all' });
assert.strictEqual(all.totalSC, 2);
assert.strictEqual(all.pctDX, 50);
assert.strictEqual(all.pctOnTime, 100);
assert.strictEqual(all.mttr, 1.5);
assert.strictEqual(all.allRows.find(r => r.maPt === 'P2').trangThaiPt, 'Chuyển đơn vị');

const transferred = context.getMaintenanceEfficiencyData('2026-08-01', '2026-08-31', { scopeType: 'pt', maPt: 'P2' });
assert.strictEqual(transferred.totalSC, 1);
assert.strictEqual(transferred.countKH, 1);
assert.strictEqual(transferred.allRows[0].trangThaiPt, 'Chuyển đơn vị');

const empty = context.getMaintenanceEfficiencyData('2026-08-01', '2026-08-31', { scopeType: 'pt', maPt: 'P9' });
assert.strictEqual(empty.totalSC, 0);
assert.strictEqual(empty.pctDX, null);
assert.strictEqual(empty.ratioLate, null);
assert.strictEqual(empty.avgExtensions, null);

const trendSource = extractFunction(code, 'getTrendData');
assert.ok(
  trendSource.includes('getCombinedDataByRange_(') && trendSource.includes("'Ngay_Gio_BD'"),
  'Xu hướng thời gian phải đọc NK_SC hiện hành và archive theo khoảng báo cáo.'
);
assert.ok(
  trendSource.includes("trendDependencySheets.push(SHEET_NAMES.NK_SC + '_' + year)"),
  'Cache xu hướng phải phụ thuộc các sheet NK_SC_YYYY liên quan.'
);
assert.ok(
  !trendSource.includes('getCachedSheetData_(SHEET_NAMES.NK_SC)'),
  'Không được quay lại cách chỉ đọc NK_SC hiện hành.'
);

assert(ui.includes('function kpiExplanation(key,d)'));
assert(ui.includes('function badgeRange(val,min,max,warnMargin)'));
assert(ui.includes("window.PROJECT_CACHE.equipment || []"));
assert(!ui.includes('window.PROJECT_CACHE.phuongTienList'));
assert(ui.includes("d.dxPct[i]===null?null:d.dxPct[i], 40"));
assert(!ui.includes("d.dxPct[i]||0, 50"));
assert(ui.includes('Ch\\u01b0a \\u0111\\u1ee7 d\\u1eef li\\u1ec7u'));
assert(ui.includes('<div class="me-page-header qlbt-sticky-page-header">'));
assert(ui.includes('#meMessage.message.info { color:#0c5460; }'));
assert(ui.includes('.ma-dt-bg { display:none; position:fixed; inset:0; background:rgba(0,0,0,0.65); z-index:1100; align-items:flex-start;'));
assert(ui.includes('#meKpiDetailModal > div { margin:12px auto auto !important; }'));
assert(ui.indexOf('id="maTrendHelp"') > ui.indexOf('id="maChartKHDiv"'));
assert(ui.includes("help.setAttribute('data-tone', key)"));

console.log('maintenance_analysis.test.js: OK');

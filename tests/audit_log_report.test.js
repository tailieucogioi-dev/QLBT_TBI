const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const root = path.resolve(__dirname, '..');
const reportSource = fs.readFileSync(path.join(root, 'Reports_Service.js'), 'utf8');
const uiSource = fs.readFileSync(path.join(root, 'AuditLogReport.html'), 'utf8');

function extractFunction(source, name, nextName) {
  const start = source.indexOf(`function ${name}(`);
  const end = source.indexOf(`function ${nextName}(`, start + 1);
  assert.ok(start >= 0 && end > start, `cannot extract ${name}`);
  return source.slice(start, end);
}

(function auditRowsExposeReadableSessionSummary() {
  const closedIn = new Date('2026-08-20T08:00:00');
  const closedOut = new Date('2026-08-20T10:30:00');
  const context = {
    console,
    SHEET_NAMES: { LS_AUDIT_LOG: 'LS_AUDIT_LOG', DM_NV: 'DM_NV' },
    requireManagerSession_: () => ({}),
    tryGetReportResultCache_: () => ({ hit: false }),
    getCombinedDataByRange_: () => [
      { Ma_NV_Ref: 'NV01', Vai_Tro: 'Quản lý', Ngay_Gio_IN: closedIn, Ngay_Gio_OUT: closedOut, Sheet_Bi_Anh_Huong: 'NK_SC', Chi_Tiet: 'CREATE NK_SC PK:A () | UPDATE NK_SC PK:A ()' },
      { Ma_NV_Ref: 'NV02', Vai_Tro: 'Nhân viên', Ngay_Gio_IN: new Date(), Ngay_Gio_OUT: '', Sheet_Bi_Anh_Huong: 'SYSTEM', Chi_Tiet: 'LOGIN: Nhân viên' }
    ],
    getCachedSheetData_: () => [
      { Ma_NV: 'NV01', Ten_NV: 'Nguyễn A' },
      { Ma_NV: 'NV02', Ten_NV: 'Nguyễn B' }
    ],
    Session: { getScriptTimeZone: () => 'Asia/Ho_Chi_Minh' },
    Utilities: { formatDate: value => value.toISOString().slice(0, 19) },
    parseDateSafe: value => value instanceof Date ? value : new Date(value),
    safeLog: () => {},
    saveReportResultCache_: (_entry, value) => value
  };
  vm.createContext(context);
  vm.runInContext(extractFunction(reportSource, 'getAuditLogReportData', 'exportAuditLogReport'), context);
  const rows = context.getAuditLogReportData('2026-08-01', '2026-08-31', 'ALL', '');
  assert.strictEqual(rows[0].Trang_Thai_Phien, 'Đã kết thúc');
  assert.strictEqual(rows[0].Thoi_Luong_Phut, 150);
  assert.strictEqual(rows[0].So_Thao_Tac, 2);
  assert.strictEqual(rows[1].Trang_Thai_Phien, 'Chưa ghi nhận đăng xuất');
  assert.strictEqual(rows[1].So_Thao_Tac, 0);
})();

(function auditUiExplainsAndFiltersSessions() {
  assert.ok(uiSource.includes('Nhật ký ghi gì?'));
  assert.ok(uiSource.includes('data-status-filter="OPEN"'));
  assert.ok(uiSource.includes('data-status-filter="CLOSED"'));
  assert.ok(uiSource.includes('auditDetailModal'));
  assert.ok(uiSource.includes('không đồng nghĩa người dùng vẫn đang online'));
})();

console.log('audit_log_report.test.js: OK');

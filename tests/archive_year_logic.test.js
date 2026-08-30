const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const root = path.resolve(__dirname, '..');
const code = fs.readFileSync(path.join(root, 'Code.js'), 'utf8');
const auth = fs.readFileSync(path.join(root, 'Auth_Session.js'), 'utf8');
const ui = fs.readFileSync(path.join(root, 'ArchivingSettings.html'), 'utf8');
const report = fs.readFileSync(path.join(root, 'Reports_Service.js'), 'utf8');
const hoursUi = fs.readFileSync(path.join(root, 'EquipmentHoursReport.html'), 'utf8');

function extractFunction(source, name, nextName) {
  const start = source.indexOf(`function ${name}`);
  assert.ok(start >= 0, `Missing function ${name}`);
  const end = nextName ? source.indexOf(`function ${nextName}`, start + 1) : -1;
  return source.slice(start, end >= 0 ? end : source.length);
}

(function archiveScopeIsLimitedToFiveHistorySheets() {
  const src = extractFunction(code, 'getAnnualArchiveSheetNames_', 'manualArchiveByYear_');
  ['NK_SC', 'LS_GIO_HD', 'LS_CV_SC', 'LS_GH', 'LS_AUDIT_LOG'].forEach(name => {
    assert.ok(src.includes(`SHEET_NAMES.${name}`), `${name} must be archived annually`);
  });
  assert.ok(!src.includes('KH_TAU'));
  assert.ok(!src.includes('BO_TRI_PT'));
})();

(function repairArchiveYearMatchesReportDateColumn() {
  const src = extractFunction(code, 'findArchivingDateColumn_', 'setupArchivingTrigger');
  assert.ok(src.includes("SHEET_NAMES.NK_SC) return headers.indexOf('Ngay_Gio_BD')"));
})();

(function auditOnlyArchivesCompletedSessions() {
  const context = {
    SHEET_NAMES: { NK_SC: 'NK_SC', LS_AUDIT_LOG: 'LS_AUDIT_LOG' }
  };
  vm.createContext(context);
  vm.runInContext(extractFunction(code, 'isArchiveRowEligible_', 'getArchiveRowKey_'), context);
  const headers = ['Ngay_Gio_IN', 'Ngay_Gio_OUT'];
  assert.strictEqual(context.isArchiveRowEligible_('LS_AUDIT_LOG', [new Date(), ''], headers), false);
  assert.strictEqual(context.isArchiveRowEligible_('LS_AUDIT_LOG', [new Date(), 'Đang hoạt động'], headers), false);
  assert.strictEqual(context.isArchiveRowEligible_('LS_AUDIT_LOG', [new Date(), new Date()], headers), true);
})();

(function archiveUiIsCompactAndPreviewFirst() {
  assert.ok(ui.includes('Lưu trữ dữ liệu theo năm'));
  assert.ok(ui.includes("googleScriptRunPromise('getArchivePreview'"));
  assert.ok(ui.includes('archiveConfirmOverlay'));
  assert.ok(ui.includes('Thiết lập nâng cao'));
  assert.ok(!ui.includes('archiveMonthSelect'));
  assert.ok(!ui.includes('clearStaticCacheBtn'));
})();

(function archivedHourRowsAreReadOnly() {
  assert.ok(report.includes('isArchived: isArchived'));
  assert.ok(hoursUi.includes("action === 'edit-log' && !isArchived"));
  assert.ok(hoursUi.includes('Dữ liệu năm đã lưu trữ chỉ được xem và xuất báo cáo.'));
})();

(function newRpcMethodsAreAuthenticated() {
  assert.ok(auth.includes("'getArchivePreview'"));
  assert.ok(auth.includes("'getArchivingStatus'"));
})();

(function hourValidationUsesArchiveBaseline() {
  assert.ok(code.includes('function mergeHourLogsWithArchiveBaselines_'));
  assert.ok(code.includes('existingLogs = mergeHourLogsWithArchiveBaselines_(existingLogs, submittedPtList'));
  assert.ok(code.includes('existingLogs = mergeHourLogsWithArchiveBaselines_(existingLogs, importPtList'));
  assert.ok(code.includes('existingLogs = mergeHourLogsWithArchiveBaselines_(existingLogs, Array.from(ptSet)'));
  assert.ok(code.includes('v3_archive_aware'));
})();

console.log('archive_year_logic.test.js: OK');

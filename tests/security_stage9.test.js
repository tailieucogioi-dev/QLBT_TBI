const assert = require('assert');
const fs = require('fs');

const auth = fs.readFileSync('Auth_Session.js', 'utf8');
const code = fs.readFileSync('Code.js', 'utf8');
const checklist = fs.readFileSync('Checklist_Service.js', 'utf8');
const benchmark = fs.readFileSync('Benchmark_Service.js', 'utf8');
const regression = fs.readFileSync('Regression_Service.js', 'utf8');
const reports = fs.readFileSync('Reports_Service.js', 'utf8');

function section(source, name, length = 900) {
  const marker = 'function ' + name + '(';
  const start = source.indexOf(marker);
  assert.ok(start >= 0, 'Không tìm thấy hàm ' + name);
  return source.slice(start, start + length);
}

assert.ok(section(auth, 'requireInstalledTriggerEvent_').includes('event.triggerUid'));
assert.ok(section(auth, 'requireInstalledTriggerEvent_').includes('ScriptApp.getProjectTriggers()'));
assert.ok(section(auth, 'requireInstalledTriggerEvent_').includes('trigger.getUniqueId()'));

[
  ['autoArchiveOldData', code, 'manualArchiveByYear_'],
  ['sendEmailHangNgay', code, 'sendEmailHangNgay_'],
  ['sendEmailHangTuan', code, 'sendEmailHangTuan_'],
  ['sendEmailHangThang', code, 'sendEmailHangThang_'],
  ['autoImportHourLogs', checklist, 'autoImportHourLogs_']
].forEach(([name, source, privateHandler]) => {
  const body = section(source, name);
  assert.ok(body.includes("requireInstalledTriggerEvent_('" + name + "', e);"), name + ' chưa xác minh trigger');
  assert.ok(source.includes('function ' + privateHandler + '('), name + ' chưa tách phần xử lý nội bộ');
});

assert.ok(section(checklist, 'runAutoImportNow').includes('return autoImportHourLogs_();'));
assert.ok(section(code, 'testSendEmail').includes('requireManagerSession_();'));
assert.ok(section(code, 'getEmailConfig').includes('requireManagerSession_();'));
assert.ok(code.includes('function getEmailConfig_('));
assert.ok(section(code, 'setTempViewParams').includes('requireAuthenticatedSession_([ROLE_MANAGER, ROLE_OPERATOR]);'));
assert.ok(section(code, 'getAndClearTempViewParams').includes('requireAuthenticatedSession_([ROLE_MANAGER, ROLE_OPERATOR]);'));
assert.ok(code.includes('function clearStaticCacheForSheet_('));
assert.ok(!code.includes('function clearStaticCacheForSheet('));

[
  'appendRowToSheet_', 'deleteRowFromSheet_', 'getCachedSheetData_',
  'getSheetDataOptimized_', 'getSheetHeaders_', 'updateRowByNumber_',
  'updateRowInSheet_', 'invalidateSheetCaches_'
].forEach(name => {
  const allSource = fs.readFileSync('Core_Cache.js', 'utf8');
  assert.ok(allSource.includes('function ' + name + '('), name + ' phải là hàm dữ liệu nội bộ');
});
['getSS_', 'getDeepSS_'].forEach(name => {
  assert.ok(fs.readFileSync('Core_Utils.js', 'utf8').includes('function ' + name + '('));
});

[
  [benchmark, 'runManagerBenchStandard'],
  [benchmark, 'runGetBenchmarkHistory20'],
  [regression, 'runQuickRegressionToday'],
  [reports, 'testKM05_Final'],
  [reports, 'testKM05_BypassCache']
].forEach(([source, name]) => {
  assert.ok(section(source, name).includes('requireManagerSession_();'), name + ' chưa giới hạn Quản lý');
});

console.log('security_stage9.test.js: OK');

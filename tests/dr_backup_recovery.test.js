const assert = require('assert');
const fs = require('fs');
const vm = require('vm');

const controller = fs.readFileSync('dr/backup-controller/Code.gs', 'utf8');
const recovery = fs.readFileSync('dr/recovery-bootstrap/DR_RecoveryBootstrap.gs', 'utf8');

assert.ok(controller.includes("const DR_ENVIRONMENT = 'BACKUP_CONTROLLER'"));
assert.ok(controller.includes("everyHours(6)"));
assert.ok(controller.includes('DR_RETENTION_DAYS'));
assert.ok(controller.includes('HOURLY: 7'));
assert.ok(controller.includes('DAILY: 30'));
assert.ok(controller.includes('WEEKLY: 84'));
assert.ok(controller.includes('DR_verifySummaries_'));
assert.ok(controller.includes('DR_verifyRequiredHeaders_'));
assert.ok(controller.includes('DR_createRecoveryFromLatest'));
assert.ok(controller.includes('DR_RECOVERY_TEMPLATE_SPREADSHEET_ID'));
assert.ok(controller.includes('DR_PROPERTY_POLICY'));
assert.ok(controller.includes("neverRestorePrefixes: ['QLBT_SESSION_', 'CACHE_', 'FORCE_LOGIN_']"));
assert.ok(controller.includes('setTrashed(true)'));
assert.ok(controller.includes("file.getName().indexOf(prefix) === 0"));
assert.ok(controller.includes("DR_RECOVERY_EXTERNAL_AUTOMATION: 'DISABLED'"));
assert.ok(controller.includes("candidateFile.setName(DR_SOURCE_FILE_PREFIX + 'LATEST')"));
assert.ok(controller.includes('DR_trashBackupCopiesExcept_'));
assert.ok(controller.includes('Bản backup tạm không đạt xác minh; bản backup hiện tại được giữ nguyên'));
assert.ok(controller.includes('GITHUB_AND_RECOVERY_SCRIPT'));

assert.ok(recovery.includes("config.environment !== 'RECOVERY'"));
assert.ok(recovery.includes('config.spreadsheetId === QLBT_PRODUCTION_SPREADSHEET_ID_'));
assert.ok(recovery.includes('DR_RECOVERY_TRIGGER_CONFIRMATION_VALUE'));
assert.ok(!recovery.includes('KTPT_scanPendingConfirmations'));
assert.ok(recovery.includes('if (externalEnabled)'));
assert.ok(recovery.includes('DR_testRecoveryChecklistAccess'));
assert.ok(recovery.includes('DR_assertRecoveryChecklistAccess'));
assert.ok(recovery.includes('result.sourceCount !== 8'));
assert.ok(recovery.includes('DR_sendRecoveryTestEmail'));

const pureSource = controller.slice(
  controller.indexOf('function DR_isoWeekKey_'),
  controller.indexOf('function DR_getOrCreateFolder_')
);
const context = {
  Date,
  Math,
  String,
  Object,
  Array,
  console
};
vm.createContext(context);
vm.runInContext(pureSource, context);
assert.strictEqual(context.DR_isoWeekKey_(new Date(2026, 7, 23)), '2026W34');
assert.strictEqual(context.DR_hash_(['A', 'B']), context.DR_hash_(['A', 'B']));
assert.notStrictEqual(context.DR_hash_(['A', 'B']), context.DR_hash_(['A', 'C']));

const manifest = JSON.parse(fs.readFileSync('dr/backup-controller/appsscript.json', 'utf8'));
assert.ok(manifest.oauthScopes.includes('https://www.googleapis.com/auth/drive'));
assert.ok(manifest.oauthScopes.includes('https://www.googleapis.com/auth/script.projects'));
assert.ok(manifest.oauthScopes.includes('https://www.googleapis.com/auth/script.external_request'));
assert.deepStrictEqual(manifest.dependencies, {});

console.log('dr_backup_recovery.test.js: OK');

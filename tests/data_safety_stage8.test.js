const assert = require('assert');
const fs = require('fs');
const vm = require('vm');

function makeSheet(name, rows) {
  return {
    name,
    rows: rows.map(row => row.slice()),
    getLastRow() { return this.rows.length; },
    getLastColumn() { return Math.max(0, ...this.rows.map(row => row.length)); },
    getDataRange() {
      return {
        getValues: () => this.rows.map(row => row.slice()),
        getNumColumns: () => Math.max(0, ...this.rows.map(row => row.length))
      };
    },
    getRange(row, col, numRows = 1, numCols = 1) {
      const sheet = this;
      return {
        getValues() {
          return Array.from({ length: numRows }, (_, r) =>
            Array.from({ length: numCols }, (_, c) => sheet.rows[row - 1 + r]?.[col - 1 + c] ?? '')
          );
        },
        setValues(values) {
          for (let r = 0; r < numRows; r++) {
            if (!sheet.rows[row - 1 + r]) sheet.rows[row - 1 + r] = [];
            for (let c = 0; c < numCols; c++) sheet.rows[row - 1 + r][col - 1 + c] = values[r][c];
          }
        },
        getValue() { return sheet.rows[row - 1]?.[col - 1] ?? ''; }
      };
    },
    deleteRow(row) { this.rows.splice(row - 1, 1); },
    insertRowsBefore(row, count) {
      for (let i = 0; i < count; i++) this.rows.splice(row - 1, 0, []);
    }
  };
}

const dm = makeSheet('DM_PT', [
  ['title'], [''], ['STT', 'Ma_PT', 'Trang_thai'], [1, 'GW01', 'Hoạt động']
]);
const nk = makeSheet('NK_SC', [
  ['title'], [''], ['STT', 'Ma_NK', 'Trang_Thai'], [1, 'NK001', 'Đang Sửa Chữa']
]);
const sheets = { DM_PT: dm, NK_SC: nk };
const lock = { waitLock() {}, releaseLock() {}, hasLock() { return true; } };
const context = {
  console,
  EXEC_DATA_CACHE: {},
  SPREADSHEET_ID: 'TEST',
  SpreadsheetApp: { openById: () => ({ getSheetByName: name => sheets[name] }) },
  getSS_: () => ({ getSheetByName: name => sheets[name] }),
  getSheetHeaders_: name => sheets[name].rows[2].slice(),
  formatAsText: value => String(value),
  invalidateSheetCaches_() {},
  clearExecCache() {},
  bumpSheetVersion_() {},
  safeLog() {},
  Logger: { log() {} },
  LockService: { getScriptLock: () => lock },
  CacheService: { getScriptCache: () => ({ remove() {} }) },
  PropertiesService: { getScriptProperties: () => ({ getProperties: () => ({}), setProperty() {} }) },
  Utilities: { computeDigest: () => [], DigestAlgorithm: { MD5: 'MD5' } }
};
vm.createContext(context);
vm.runInContext(fs.readFileSync('Core_Cache.js', 'utf8'), context);

assert.throws(() => context.runSheetWriteTransaction_(() => {
  const update = context.updateRowInSheet_('DM_PT', 'Ma_PT', 'GW01', { Trang_thai: 'Đang sửa chữa' });
  assert.strictEqual(update.success, true);
  context.appendRowToSheet_('NK_SC', { Ma_NK: 'NK002', Trang_Thai: 'Đang Sửa Chữa' });
  throw new Error('forced failure');
}), /forced failure/);
assert.strictEqual(dm.rows[3][2], 'Hoạt động', 'DM_PT must be restored after transaction failure.');
assert.strictEqual(nk.rows.length, 4, 'Appended NK_SC row must be removed after transaction failure.');

const mismatch = context.updateRowByNumberChecked_('NK_SC', 4, 'Ma_NK', 'NK999', { Trang_Thai: 'Hoàn Thành' });
assert.strictEqual(mismatch.success, false);
assert.strictEqual(nk.rows[3][2], 'Đang Sửa Chữa', 'Mismatched row key must not be updated.');

assert.throws(() => context.runSheetWriteTransaction_(() => {
  const deleted = context.deleteRowFromSheet_('NK_SC', 'Ma_NK', 'NK001');
  assert.strictEqual(deleted.success, true);
  throw new Error('forced delete failure');
}), /forced delete failure/);
assert.strictEqual(nk.rows[3][1], 'NK001', 'Deleted row must be restored after transaction failure.');

const repairSource = fs.readFileSync('Repair_StartEnd.js', 'utf8');
['submitStartRepair', 'submitEndRepair', 'submitEndRepairBatch', 'deleteRepairRecord', 'submitQuickEdit', 'convertRepairToPlanned']
  .forEach(name => assert.ok(repairSource.includes(`function ${name}`), `${name} missing`));
assert.ok(repairSource.includes("updateRowByNumberChecked_(SHEET_NAMES.NK_SC, rowNum, 'Ma_NK', maNk"));
const extensionSource = fs.readFileSync('Repair_Extension.js', 'utf8');
assert.ok(extensionSource.includes('runSheetWriteTransaction_'));
assert.ok(extensionSource.includes('snapshotTransactionRow_'));

const checklistSource = fs.readFileSync('Checklist_Service.js', 'utf8');
assert.ok(checklistSource.includes('CHECKLIST_PENDING_METER_CONFIRMATIONS_V1'));
assert.ok(checklistSource.includes('function getPendingHourMeterConfirmations()'));
assert.ok(checklistSource.includes('function resolveChecklistHourMeterConfirmations(decisions)'));
assert.ok(checklistSource.includes("Loai_Ghi_Nhan: 'Thay mới đồng hồ giờ HD'"));
assert.ok(checklistSource.includes('Dữ liệu LS_GIO_HD đã thay đổi vị trí'));
assert.ok(!checklistSource.includes('TODO: Thêm manager confirmation workflow'));

const checklistHtml = fs.readFileSync('ChecklistImportManager.html', 'utf8');
assert.ok(checklistHtml.includes('id="pendingMeterModal"'));
assert.ok(checklistHtml.includes("googleScriptRunPromise('getPendingHourMeterConfirmations')"));
assert.ok(checklistHtml.includes("googleScriptRunPromise('resolveChecklistHourMeterConfirmations'"));
assert.ok(checklistHtml.includes('Không phải thay đồng hồ'));
const checklistScripts = [...checklistHtml.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(match => match[1]);
assert.ok(checklistScripts.length > 0, 'Checklist UI script missing.');
checklistScripts.forEach(script => new Function(script));

console.log('data_safety_stage8.test.js: OK');

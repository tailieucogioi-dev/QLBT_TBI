const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const root = path.resolve(__dirname, '..');
const codeSource = fs.readFileSync(path.join(root, 'Code.js'), 'utf8');
const utilsSource = fs.readFileSync(path.join(root, '_Utils.html'), 'utf8');
const startSource = fs.readFileSync(path.join(root, 'StartRepair.html'), 'utf8');
const endSource = fs.readFileSync(path.join(root, 'EndRepair.html'), 'utf8');
const logHoursSource = fs.readFileSync(path.join(root, 'LogEquipmentHours.html'), 'utf8');
const hoursReportSource = fs.readFileSync(path.join(root, 'EquipmentHoursReport.html'), 'utf8');

function extractFunction(source, name, nextName) {
  const start = source.indexOf(`function ${name}(`);
  const end = source.indexOf(`function ${nextName}(`, start + 1);
  assert.ok(start >= 0 && end > start, `cannot extract ${name}`);
  return source.slice(start, end);
}

const updateHourLogsSource = extractFunction(codeSource, 'updateHourLogsBatch', 'deleteHourLog');
const headers = ['STT', 'Ma_LSGH', 'Ma_PT_Ref', 'Ngay_Ghi_Nhan', 'Chi_So_Moi', 'Loai_Ghi_Nhan', 'Chi_So_Cu'];

function makeHourLogContext(rowObjects, options = {}) {
  const sheetRows = rowObjects.map((row, index) => [
    index + 1,
    row.Ma_LSGH,
    row.Ma_PT_Ref,
    new Date(row.Ngay_Ghi_Nhan),
    row.Chi_So_Moi,
    row.Loai_Ghi_Nhan,
    row.Chi_So_Cu || ''
  ]);
  let setCount = 0;
  let auditCount = 0;
  let invalidationCount = 0;
  let lockHeld = false;

  const sheet = {
    getRange(row, col, numRows = 1, numCols = 1) {
      const rowIndex = row - 4;
      const colIndex = col - 1;
      return {
        getValue: () => sheetRows[rowIndex] && sheetRows[rowIndex][colIndex],
        getValues: () => {
          const result = [];
          for (let r = 0; r < numRows; r++) {
            result.push((sheetRows[rowIndex + r] || []).slice(colIndex, colIndex + numCols));
          }
          return result;
        },
        setValues(values) {
          setCount++;
          if (options.failSetNumber === setCount) throw new Error('simulated write failure');
          for (let r = 0; r < values.length; r++) {
            for (let c = 0; c < values[r].length; c++) {
              sheetRows[rowIndex + r][colIndex + c] = values[r][c];
            }
          }
        }
      };
    }
  };

  const context = {
    console,
    SHEET_NAMES: { LS_GIO_HD: 'LS_GIO_HD' },
    SPREADSHEET_ID: 'TEST',
    requireManagerSession_: () => ({ maNv: 'NV01', role: 'Quản lý' }),
    SpreadsheetApp: { openById: () => ({ getSheetByName: () => sheet }) },
    getSheetDataOptimized_: () => rowObjects.map(row => ({ ...row })),
    getSheetHeaders_: () => headers.slice(),
    parseDateSafe: value => value instanceof Date ? new Date(value.getTime()) : new Date(value),
    findAdjacentLogs: () => ({ prevLog: null, nextLog: null }),
    LockService: {
      getScriptLock: () => ({
        waitLock: () => { lockHeld = true; },
        hasLock: () => lockHeld,
        releaseLock: () => { lockHeld = false; }
      })
    },
    logAuditActionToSheet_: () => { auditCount++; },
    invalidateSheetCaches_: () => { invalidationCount++; }
  };
  vm.createContext(context);
  vm.runInContext(updateHourLogsSource, context, { filename: 'updateHourLogsBatch.js' });
  return {
    context,
    sheetRows,
    getSetCount: () => setCount,
    getAuditCount: () => auditCount,
    getInvalidationCount: () => invalidationCount
  };
}

const baseRows = [
  { Ma_LSGH: 'GHD-001', Ma_PT_Ref: 'PT01', Ngay_Ghi_Nhan: '2026-08-01', Chi_So_Moi: 10, Loai_Ghi_Nhan: 'Cập nhật giờ HD định kỳ' },
  { Ma_LSGH: 'GHD-002', Ma_PT_Ref: 'PT02', Ngay_Ghi_Nhan: '2026-08-02', Chi_So_Moi: 20, Loai_Ghi_Nhan: 'Cập nhật giờ HD định kỳ' }
];

(function testValidationCompletesBeforeAnyWrite() {
  const test = makeHourLogContext(baseRows);
  assert.throws(() => test.context.updateHourLogsBatch([
    { maLsGh: 'GHD-001', ngayGhiNhan: '2026-08-03', chiSoMoi: 11, loaiGhiNhan: 'Cập nhật giờ HD định kỳ', rowNumber: 4 },
    { maLsGh: 'GHD-002', ngayGhiNhan: 'not-a-date', chiSoMoi: 21, loaiGhiNhan: 'Cập nhật giờ HD định kỳ', rowNumber: 5 }
  ]), /Ngày ghi nhận không hợp lệ/);
  assert.strictEqual(test.getSetCount(), 0, 'validation failure must not write an earlier row');
  assert.strictEqual(test.getAuditCount(), 0);
})();

(function testStaleClientRowFallsBackToCurrentRecordRow() {
  const test = makeHourLogContext(baseRows);
  const result = test.context.updateHourLogsBatch([
    { maLsGh: 'GHD-002', ngayGhiNhan: '2026-08-04', chiSoMoi: 25, loaiGhiNhan: 'Cập nhật giờ HD định kỳ', rowNumber: 4 }
  ]);
  assert.strictEqual(result.success, true);
  assert.strictEqual(test.sheetRows[0][4], 10, 'stale row number must not overwrite another record');
  assert.strictEqual(test.sheetRows[1][4], 25);
  assert.strictEqual(test.getAuditCount(), 1);
})();

(function testWriteFailureRollsBackEarlierRows() {
  const test = makeHourLogContext(baseRows, { failSetNumber: 2 });
  assert.throws(() => test.context.updateHourLogsBatch([
    { maLsGh: 'GHD-001', ngayGhiNhan: '2026-08-03', chiSoMoi: 11, loaiGhiNhan: 'Cập nhật giờ HD định kỳ', rowNumber: 4 },
    { maLsGh: 'GHD-002', ngayGhiNhan: '2026-08-04', chiSoMoi: 21, loaiGhiNhan: 'Cập nhật giờ HD định kỳ', rowNumber: 5 }
  ]), /Dữ liệu đã được khôi phục/);
  assert.strictEqual(test.sheetRows[0][4], 10, 'first row must be restored after second write fails');
  assert.strictEqual(test.sheetRows[1][4], 20);
  assert.strictEqual(test.getAuditCount(), 0);
  assert.ok(test.getInvalidationCount() >= 1);
})();

assert.match(utilsSource, /function getErrorMessage\(error, fallbackMessage\)/);
assert.match(startSource, /if \(isSubmittingStartRepair\) return;/);
assert.match(startSource, /finally \{\s*isSubmittingStartRepair = false;/);
assert.match(endSource, /if \(isSubmittingSingleRepair\) return;/);
assert.match(endSource, /if \(isSubmittingMultipleRepairs\) return;/);
assert.match(endSource, /finally \{\s*isSubmittingSingleRepair = false;/);
assert.match(endSource, /finally \{\s*isSubmittingMultipleRepairs = false;/);
assert.match(logHoursSource, /if \(isSubmittingHourLogs\) return;/);
assert.match(logHoursSource, /finally \{\s*isSubmittingHourLogs = false;/);
assert.match(hoursReportSource, /if \(isSavingHourLogChanges\) return;/);
assert.match(hoursReportSource, /finally \{\s*isSavingHourLogChanges = false;/);

console.log('stability_stage3.test.js: OK');

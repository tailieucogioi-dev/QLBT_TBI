const assert = require('assert');
const fs = require('fs');
const vm = require('vm');

const context = { console };
vm.createContext(context);
vm.runInContext(fs.readFileSync('KTPT_PlanService.js', 'utf8'), context, { filename: 'KTPT_PlanService.js' });
context.parseDateSafe = value => value ? new Date(value) : new Date(NaN);
context.KTPT_getTauTgCc_ = row => row && (row.TG_CC || row.TG_CC_Du_Kien);
context.KTPT_getTauTgRc_ = row => row && (row.TG_RC || row.TG_RC_Du_Kien);

context.SHEET_NAMES = { KH_TAU: 'KH_Tau', BO_TRI_PT: 'Bo_Tri_PT' };
context.KTPT_LOAI_BO_TRI = { TAU: 'TAU', BAI: 'BAI', KHAC: 'KHAC' };
context.KTPT_KIEM_TRA_TRUNG = { STRICT: 'STRICT' };
context.KTPT_LOAI_DONG = { KE_HOACH: 'KE_HOACH', PHAN_CONG: 'PHAN_CONG', DIEU_CHINH: 'DIEU_CHINH' };
context.KTPT_TRANG_THAI_DONG = { HIEU_LUC: 'HIEU_LUC' };
context.KTPT_parseRequiredDate_ = value => new Date(value);
context.KTPT_parseMaPtList = value => String(value || '').split(',').map(x => x.trim()).filter(Boolean);
context.KTPT_validateMaPtListForGroup_ = () => {};
context.KTPT_formatDateForInput_ = value => new Date(value).toISOString().slice(0, 10);
context.KTPT_inferCaKh_ = () => 'DEM';
context.KTPT_inferThoiDiemLapKh_ = () => new Date('2026-08-10T14:00:00');
context.KTPT_prepareBoTriPtDraft = row => ({ row: Object.assign({}, row) });
context.KTPT_generateMaBT = () => 'BT-TA-260810-001';

(function testServerRejectsMoreEquipmentThanDemand() {
  assert.throws(() => context.KTPT_buildBoTriPtRow_({
    Loai_Bo_Tri: 'TAU', Nhom_PT: 'Cau', Ma_CC: 'CC-01',
    TG_BD: '2026-08-10T18:00:00', TG_KT: '2026-08-11T06:00:00',
    Ngay_Ca: '2026-08-10', Ca_KH: 'DEM', Giu_Nguyen_Thoi_Gian: true,
    Ma_PT: 'GW01,GW02', Nhu_Cau_Khai_Thac: 1
  }, {
    Ma_CC: 'CC-01', Cau_Cang: 'K12A',
    TG_CC: new Date('2026-08-10T08:00:00'), TG_RC: new Date('2026-08-11T18:00:00')
  }), /vuot nhu cau/i);

  const supplemental = context.KTPT_buildBoTriPtRow_({
    Loai_Bo_Tri: 'TAU', Nhom_PT: 'Cau', Ma_CC: 'CC-01',
    TG_BD: '2026-08-10T18:00:00', TG_KT: '2026-08-11T06:00:00',
    Ngay_Ca: '2026-08-10', Ca_KH: 'DEM', Giu_Nguyen_Thoi_Gian: true,
    Ma_PT: 'GW01,GW03', Ma_PT_Bo_Sung: 'GW03', Nhu_Cau_Khai_Thac: 2
  }, {
    Ma_CC: 'CC-01', Cau_Cang: 'K12A',
    TG_CC: new Date('2026-08-10T08:00:00'), TG_RC: new Date('2026-08-11T18:00:00')
  });
  assert.strictEqual(supplemental.Ma_PT_Bo_Sung, 'GW03');
})();

let commitCalls = 0;
let committedTransaction = null;
context.KTPT_setupFoundationSheets = () => ({});
context.KTPT_buildKhTauRow_ = () => ({
  Ma_CC: 'CC-NEW', Ten_Tau: 'TEST', TG_CC: new Date('2026-08-10T08:00:00'),
  TG_RC: new Date('2026-08-11T18:00:00'), Cau_Cang: 'K12A'
});
context.KTPT_getExistingTauByMaCc_ = () => null;
context.KTPT_generateMaKHC = () => 'KH-TA-260810-D-001';
context.KTPT_assignUniqueMaBTs = rows => rows.forEach((row, index) => { row.Ma_BT = 'BT-' + index; });
context.KTPT_checkAllocationOverlap = () => ({ level: 'ALLOW', conflicts: [] });
context.KTPT_commitPlanEntriesAtomic_ = tx => { commitCalls += 1; committedTransaction = tx; return { success: true }; };
context.KTPT_toClientValue_ = value => value;
context.KTPT_getCurrentTauList_ = () => [];
context.KTPT_getCurrentBoTriList_ = () => [];
context.KTPT_getYesterdayPlanList_ = () => [];

(function testValidationFailureWritesNothing() {
  context.KTPT_buildBoTriPtRow_ = () => { throw new Error('Khoang TGBD/TGKT khong giao'); };
  assert.throws(() => context.KTPT_savePlanEntries({
    Loai_Bo_Tri: 'TAU', Tau_Mode: 'NEW', Tau: {}, Ngay_Ca: '2026-08-10', Ca_KH: 'DEM',
    Bo_Tris: [{ Nhom_PT: 'Cau', Ma_PT: 'GW01', Nhu_Cau_Khai_Thac: 1 }]
  }), /khong giao/i);
  assert.strictEqual(commitCalls, 0, 'Validation error must happen before any commit.');
})();

(function testValidPlanUsesSingleAtomicCommit() {
  context.KTPT_buildBoTriPtRow_ = input => Object.assign({}, input);
  const result = context.KTPT_savePlanEntries({
    Loai_Bo_Tri: 'TAU', Tau_Mode: 'NEW', Tau: {}, Ngay_Ca: '2026-08-10', Ca_KH: 'DEM',
    Bo_Tris: [{ Nhom_PT: 'Cau', Ma_PT: 'GW01', Nhu_Cau_Khai_Thac: 1 }]
  });
  assert.strictEqual(result.success, true);
  assert.strictEqual(commitCalls, 1);
  assert.strictEqual(committedTransaction.tauInsert.Ma_CC, 'CC-NEW');
  assert.strictEqual(committedTransaction.boTriRows.length, 1);
  assert.ok(committedTransaction.planPeriod, 'all new periods must be protected from duplicate writes');
})();

(function testOverlapErrorNamesConflictingAllocation() {
  context.KTPT_checkAllocationOverlap = () => ({ level: 'STRICT', conflicts: [{
    maPt: 'GW01', maBt: "'BT-TA-260801-009", maCc: 'CC-OTHER', loaiBoTri: 'TAU',
    tgBd: '2026-08-01T18:00:00', tgKt: '2026-08-02T06:00:00'
  }] });
  assert.throws(() => context.KTPT_savePlanEntries({
    Loai_Bo_Tri: 'TAU', Tau_Mode: 'NEW', Tau: {}, Ngay_Ca: '2026-08-01', Ca_KH: 'DEM',
    Bo_Tris: [{ Nhom_PT: 'Cau', Ma_PT: 'GW01', Nhu_Cau_Khai_Thac: 1 }]
  }), /GW01.*Ma_BT BT-TA-260801-009.*CC-OTHER.*01\/08\/2026 18:00/i);
  context.KTPT_checkAllocationOverlap = () => ({ level: 'ALLOW', conflicts: [] });
})();

(function testRepairOverlapErrorNamesRepairRecord() {
  context.KTPT_checkEquipmentRepairOverlap = () => ({ conflicts: [{
    maPt: 'GW01', maNk: 'NK-260801-003', tgBd: '2026-08-01T20:00:00', tgKt: ''
  }] });
  assert.throws(() => context.KTPT_savePlanEntries({
    Loai_Bo_Tri: 'TAU', Tau_Mode: 'NEW', Tau: {}, Ngay_Ca: '2026-08-01', Ca_KH: 'DEM',
    Bo_Tris: [{ Nhom_PT: 'Cau', Ma_PT: 'GW01', Nhu_Cau_Khai_Thac: 1 }]
  }), /GW01.*Mã NK NK-260801-003.*chưa hoàn thành/i);
  context.KTPT_checkEquipmentRepairOverlap = () => ({ conflicts: [] });
})();

(function testSupplementalEquipmentBypassesOnlyRepairCheck() {
  let repairCandidate = null;
  context.KTPT_checkEquipmentRepairOverlap = candidate => {
    repairCandidate = candidate;
    return { mode: 'PLANNED_AT', checkAt: '2026-08-01T14:00:00', conflicts: [] };
  };
  const result = context.KTPT_savePlanEntries({
    Loai_Bo_Tri: 'TAU', Tau_Mode: 'NEW', Tau: {}, Thoi_Diem_Lap_KH: '2026-08-01T14:00:00',
    Ngay_Ca: '2026-08-02', Ca_KH: 'NGAY',
    Bo_Tris: [{ Nhom_PT: 'Cau', Ma_PT: 'GW01,GW03', Ma_PT_Bo_Sung: 'GW03', Nhu_Cau_Khai_Thac: 2 }]
  });
  assert.strictEqual(result.success, true);
  assert.strictEqual(repairCandidate.Ma_PT, 'GW01', 'PT bo sung phai duoc bo qua rieng o buoc kiem tra NK_SC');
  assert.strictEqual(committedTransaction.boTriRows[0].Ma_PT, 'GW01,GW03');
  assert.strictEqual(committedTransaction.boTriRows[0].Ma_PT_Bo_Sung, 'GW03', 'Phai luu dau vet PT bo sung de ca sau van giu ngoai le');
  context.KTPT_checkEquipmentRepairOverlap = () => ({ conflicts: [] });
})();

(function testAtomicCommitUsesProjectSpreadsheetHelperAndRollsBack() {
  function makeSheet(headers, failWrite) {
    const sheet = {
      rows: [], deletedRows: [],
      getLastRow() { return 3 + this.rows.length; },
      getDataRange() { return { getValues: () => [[], [], headers].concat(this.rows.map(row => row.slice())) }; },
      getRange(row, column, rowCount, columnCount) {
        return {
          setValues: values => {
            if (failWrite) throw new Error('Bo_Tri_PT write failed');
            values.forEach((valueRow, index) => { sheet.rows[row - 4 + index] = valueRow.slice(); });
          },
          getValue: () => sheet.rows[row - 4] ? sheet.rows[row - 4][column - 1] : ''
        };
      },
      deleteRow(row) { this.deletedRows.push(row); this.rows.splice(row - 4, 1); },
      deleteRows(row, count) { this.deletedRows.push(row); this.rows.splice(row - 4, count); }
    };
    return sheet;
  }

  const tauHeaders = ['STT', 'Ma_CC', 'Ten_Tau'];
  const boTriHeaders = ['STT', 'Ma_BT', 'Ma_CC', 'Ngay_Ca', 'Ca_KH', 'Loai_Bo_Tri', 'Trang_Thai_Dong'];
  const tauSheet = makeSheet(tauHeaders, false);
  const boTriSheet = makeSheet(boTriHeaders, false);
  const lock = { waitLock() {}, hasLock() { return true; }, releaseLock() {} };
  const atomicContext = {
    console,
    SHEET_NAMES: { KH_TAU: 'KH_Tau', BO_TRI_PT: 'Bo_Tri_PT' },
    LockService: { getScriptLock: () => lock },
    getSS_: () => ({ getSheetByName: name => name === 'KH_Tau' ? tauSheet : boTriSheet }),
    getSheetHeaders_: name => name === 'KH_Tau' ? tauHeaders : boTriHeaders,
    formatAsText: value => "'" + value,
    invalidateSheetCaches_() {}
  };
  vm.createContext(atomicContext);
  vm.runInContext(fs.readFileSync('KTPT_DataSource.js', 'utf8'), atomicContext, { filename: 'KTPT_DataSource.js' });
  const result = atomicContext.KTPT_commitPlanEntriesAtomic_({
    maCc: 'CC-01', tauInsert: { Ma_CC: 'CC-01', Ten_Tau: 'TAU TEST' },
    boTriRows: [{ Ma_BT: 'BT-01', Ma_CC: 'CC-01', Ngay_Ca: new Date('2026-08-10'), Ca_KH: 'DEM', Loai_Bo_Tri: 'TAU', Trang_Thai_Dong: 'HIEU_LUC' }]
  });
  assert.strictEqual(result.success, true);
  assert.strictEqual(tauSheet.rows.length, 1);
  assert.strictEqual(boTriSheet.rows.length, 1);
  assert.throws(() => atomicContext.KTPT_commitPlanEntriesAtomic_({
    maCc: 'CC-01', planPeriod: { Ma_CC: 'CC-01', Ngay_Ca: '2026-08-10', Ca_KH: 'DEM' },
    boTriRows: [{ Ma_BT: 'BT-DUPLICATE', Ma_CC: 'CC-01' }]
  }), /da duoc nhap/i, 'source import must be rechecked under the transaction lock');
  assert.strictEqual(boTriSheet.rows.length, 1, 'duplicate source period must not append rows');

  const rollbackTauSheet = makeSheet(tauHeaders, false);
  const failingBoTriSheet = makeSheet(boTriHeaders, true);
  atomicContext.getSS_ = () => ({ getSheetByName: name => name === 'KH_Tau' ? rollbackTauSheet : failingBoTriSheet });
  assert.throws(() => atomicContext.KTPT_commitPlanEntriesAtomic_({
    maCc: 'CC-02', tauInsert: { Ma_CC: 'CC-02', Ten_Tau: 'TAU ROLLBACK' },
    boTriRows: [{ Ma_BT: 'BT-02', Ma_CC: 'CC-02' }]
  }), /giao dich bi loi.*write failed/i);
  assert.strictEqual(rollbackTauSheet.rows.length, 0, 'KH_Tau insert must be removed when Bo_Tri_PT write fails.');
  assert.deepStrictEqual(rollbackTauSheet.deletedRows, [4]);
})();

(function testEquipmentAvailabilityAlwaysUsesPlanningTime() {
  const repairRows = [{
    Ma_NK: 'NK-DURING-WORK', Ma_PT_Ref: 'CP02', Ngay_Gio_BD: '2026-08-01T20:00:00',
    Ngay_Gio_HT: '2026-08-01T22:00:00', Trang_Thai: 'Hoạt động'
  }, {
    Ma_NK: 'NK-AT-PLANNING', Ma_PT_Ref: 'CP03', Ngay_Gio_BD: '2026-08-01T13:00:00',
    Ngay_Gio_HT: '2026-08-01T15:00:00', Trang_Thai: 'Hoạt động'
  }, {
    Ma_NK: 'NK-AFTER-PLANNING', Ma_PT_Ref: 'CP04', Ngay_Gio_BD: '2026-08-13T20:00:00',
    Ngay_Gio_HT: '2026-08-13T22:00:00', Trang_Thai: 'Hoạt động'
  }, {
    Ma_NK: 'NK-FUTURE-AT-PLANNING', Ma_PT_Ref: 'CP05', Ngay_Gio_BD: '2026-08-13T13:00:00',
    Ngay_Gio_HT: '2026-08-13T15:00:00', Trang_Thai: 'Hoạt động'
  }];
  const repairContext = {
    console,
    SHEET_NAMES: { NK_SC: 'NK_SC', BO_TRI_PT: 'Bo_Tri_PT' },
    KTPT_TRANG_THAI_DONG: { HUY: 'HUY' },
    KTPT_KIEM_TRA_TRUNG: { ALLOW: 'ALLOW', WARNING: 'WARNING' },
    KTPT_KIEU_CHIEM_DUNG: { SHARED: 'SHARED' },
    parseDateSafe: value => value ? new Date(value) : new Date(NaN),
    KTPT_getSheetDefinitions: () => ({}),
    getCachedSheetData_: sheet => sheet === 'NK_SC' ? repairRows : []
  };
  vm.createContext(repairContext);
  vm.runInContext(fs.readFileSync('KTPT_DataSource.js', 'utf8'), repairContext, { filename: 'KTPT_DataSource.js' });
  let result = repairContext.KTPT_checkEquipmentRepairOverlap({
    Ma_PT: 'CP02', TG_BD: '2026-08-01T18:00:00', TG_KT: '2026-08-02T06:00:00',
    Thoi_Diem_Lap_KH: '2026-08-01T14:00:00'
  });
  assert.strictEqual(result.mode, 'PLANNED_AT');
  assert.strictEqual(result.conflicts.length, 0, 'PT hu trong khi lam tau lich su van duoc bo tri neu san sang luc lap KH');
  result = repairContext.KTPT_checkEquipmentRepairOverlap({
    Ma_PT: 'CP03', TG_BD: '2026-08-01T18:00:00', TG_KT: '2026-08-02T06:00:00',
    Thoi_Diem_Lap_KH: '2026-08-01T14:00:00'
  });
  assert.strictEqual(result.conflicts[0].maNk, 'NK-AT-PLANNING');
  result = repairContext.KTPT_checkEquipmentRepairOverlap({
    Ma_PT: 'CP04', TG_BD: '2026-08-13T18:00:00', TG_KT: '2026-08-14T06:00:00',
    Thoi_Diem_Lap_KH: '2026-08-13T14:00:00'
  });
  assert.strictEqual(result.mode, 'PLANNED_AT');
  assert.strictEqual(result.conflicts.length, 0, 'Sua chua bat dau sau luc lap KH khong duoc lam mat PT khoi danh sach');
  result = repairContext.KTPT_checkEquipmentRepairOverlap({
    Ma_PT: 'CP05', TG_BD: '2026-08-14T06:00:00', TG_KT: '2026-08-14T18:00:00',
    Thoi_Diem_Lap_KH: '2026-08-13T14:00:00'
  });
  assert.strictEqual(result.mode, 'PLANNED_AT');
  assert.strictEqual(result.conflicts[0].maNk, 'NK-FUTURE-AT-PLANNING');

  const allocationRows = [{
    Ma_BT: "'BT-TA-260801-009", Ma_CC: 'CC-OTHER', Ma_PT: "'GW01", Nhom_PT: 'Cau',
    Loai_Bo_Tri: 'TAU', TG_BD: '2026-08-01T18:00:00', TG_KT: '2026-08-02T06:00:00',
    Trang_Thai_Dong: 'HIEU_LUC'
  }];
  repairContext.KTPT_getNhomPtKtConfig = () => ({ kiemTraTrung: 'STRICT' });
  repairContext.KTPT_getCachedRowsSafe_ = sheet => sheet === 'Bo_Tri_PT' ? allocationRows : [];
  let allocationResult = repairContext.KTPT_checkAllocationOverlap({
    Ma_PT: 'gw01', Nhom_PT: 'Cau', TG_BD: '2026-08-02T06:00:00', TG_KT: '2026-08-02T18:00:00'
  });
  assert.strictEqual(allocationResult.conflicts.length, 0, 'two consecutive half-open intervals must not conflict');
  allocationResult = repairContext.KTPT_checkAllocationOverlap({
    Ma_PT: 'GW01', Nhom_PT: 'Cau', TG_BD: '2026-08-02T05:59:00', TG_KT: '2026-08-02T18:00:00'
  });
  assert.strictEqual(String(allocationResult.conflicts[0].maBt).replace(/^'/, ''), 'BT-TA-260801-009');
})();

console.log('KTPT plan save/atomicity tests: OK');

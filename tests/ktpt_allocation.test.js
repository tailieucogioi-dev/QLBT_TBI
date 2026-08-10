const assert = require('assert');
const fs = require('fs');
const vm = require('vm');

function createContext() {
  const rows = [
    { Ma_BT: 'BT-TA-260810-001', Ma_CC: 'CC-A', Ma_PT: 'GW01,GW02', Nhom_PT: 'Cau', Loai_Bo_Tri: 'TAU', Khu_Vuc: 'K12', TG_BD: new Date('2026-08-10T18:00:00'), TG_KT: new Date('2026-08-11T06:00:00'), Nhu_Cau_Khai_Thac: 2, Loai_Dong: 'PHAN_CONG', Trang_Thai_Dong: 'HIEU_LUC' },
    { Ma_BT: 'BT-TA-260810-002', Ma_CC: 'CC-B', Ma_PT: 'GW03', Nhom_PT: 'Cau', Loai_Bo_Tri: 'TAU', Khu_Vuc: 'K12A', TG_BD: new Date('2026-08-10T18:00:00'), TG_KT: new Date('2026-08-11T06:00:00'), Nhu_Cau_Khai_Thac: 2, Loai_Dong: 'PHAN_CONG', Trang_Thai_Dong: 'HIEU_LUC' }
  ];
  let generated = 3;
  const context = {
    console: console,
    SHEET_NAMES: { BO_TRI_PT: 'Bo_Tri_PT' },
    KTPT_TRANG_THAI_DONG: { HIEU_LUC: 'HIEU_LUC', HET_HIEU_LUC: 'HET_HIEU_LUC', HUY: 'HUY' },
    KTPT_LOAI_DONG: { DIEU_CHINH: 'DIEU_CHINH' },
    KTPT_KIEM_TRA_TRUNG: { STRICT: 'STRICT' },
    KTPT_getCachedRowsSafe_: function() { return rows; },
    KTPT_toClientValue_: function(value) { return value; },
    KTPT_checkAllocationOverlap: function() { return { level: 'ALLOW', conflicts: [] }; },
    KTPT_getExistingTauByMaCc_: function(maCc) { return { Ma_CC: maCc }; },
    KTPT_parseRequiredDate_: function(value, name) { const d = new Date(value); if (isNaN(d.getTime())) throw new Error(name); return d; },
    KTPT_parseMaPtList: function(value) { return String(value || '').split(',').map(function(x) { return x.trim(); }).filter(Boolean); },
    KTPT_buildBoTriPtRow_: function(input) {
      const row = Object.assign({}, input);
      if (!row.Ma_BT) row.Ma_BT = 'BT-TA-260810-' + String(generated++).padStart(3, '0');
      return row;
    },
    KTPT_updateOperationalRecord: function(sheet, key, value, update) {
      const row = rows.find(function(x) { return x[key] === value; });
      if (row) Object.assign(row, update);
      return { success: !!row };
    },
    KTPT_appendOperationalRow: function(sheet, row) { rows.push(Object.assign({}, row)); return { success: true }; }
  };
  vm.createContext(context);
  vm.runInContext(fs.readFileSync('KTPT_AllocationService.js', 'utf8'), context);
  return { context: context, rows: rows };
}

(function testBasicAdjustment() {
  const test = createContext();
  const result = test.context.KTPT_adjustAllocation({
    Ma_BT: 'BT-TA-260810-001',
    Thoi_Diem_Dieu_Chinh: '2026-08-11T00:00:00',
    Ly_Do_Dieu_Chinh: 'HET_NHU_CAU',
    PT_Rut: 'GW02',
    Nhu_Cau_Khai_Thac: 1
  });
  assert.strictEqual(test.rows[0].Trang_Thai_Dong, 'HET_HIEU_LUC');
  assert.strictEqual(result.newRow.Ma_PT, 'GW01');
  assert.strictEqual(result.newRow.Ma_BT_Goc, 'BT-TA-260810-001');
})();

(function testTransferAdjustment() {
  const test = createContext();
  const result = test.context.KTPT_adjustAllocation({
    Ma_BT: 'BT-TA-260810-001',
    Thoi_Diem_Dieu_Chinh: '2026-08-11T00:00:00',
    Ly_Do_Dieu_Chinh: 'DIEU_CHUYEN_HO_TRO',
    PT_Rut: 'GW02',
    Ma_BT_Nhan: 'BT-TA-260810-002',
    Nhu_Cau_Khai_Thac: 2
  });
  assert.strictEqual(test.rows[0].Trang_Thai_Dong, 'HET_HIEU_LUC');
  assert.strictEqual(test.rows[1].Trang_Thai_Dong, 'HET_HIEU_LUC');
  assert.ok(result.relatedRow.Ma_PT.indexOf('GW02') !== -1);
  assert.strictEqual(result.newRow.Ma_BT_Lien_Quan, result.relatedRow.Ma_BT);
  assert.strictEqual(result.relatedRow.Ma_BT_Lien_Quan, result.newRow.Ma_BT);
})();

console.log('KTPT allocation tests: OK');

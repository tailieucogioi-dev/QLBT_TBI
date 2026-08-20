const assert = require('assert');
const fs = require('fs');
const vm = require('vm');

const rows = {
  KH_Tau: [{ Ma_CC: 'CC-01', Ten_Tau: 'TAU A', Cau_Cang: 'K12A', TG_CC_Du_Kien: '2026-08-12T08:00:00', TG_RC_Du_Kien: '2026-08-12T18:00:00', TG_CC: '', TG_RC: '' }],
  Bo_Tri_PT: [
    { Ma_BT: 'BT-01', Ma_CC: 'CC-01', Loai_Bo_Tri: 'TAU', Trang_Thai_Dong: 'HIEU_LUC', Trang_Thai_Xac_Nhan: 'DA_XAC_NHAN', Ma_PT: 'GW01', Nhom_PT: 'GW', TG_BD: '2026-08-12T09:00:00', TG_KT: '2026-08-12T12:00:00' },
    { Ma_BT: 'BT-02', Ma_CC: 'CC-01', Loai_Bo_Tri: 'TAU', Trang_Thai_Dong: 'HIEU_LUC', Trang_Thai_Xac_Nhan: 'DA_XAC_NHAN', Ma_PT: 'GW02', Nhom_PT: 'GW', TG_BD: '2026-08-12T12:00:00', TG_KT: '2026-08-12T17:00:00' }
  ],
  KTPT_Xac_Nhan_KTPT: []
};
let appendBoTriCount = 0;
const context = {
  console,
  SHEET_NAMES: { KH_TAU: 'KH_Tau', BO_TRI_PT: 'Bo_Tri_PT' },
  KTPT_HEADER_ROW: 3,
  KTPT_DATA_START_ROW: 4,
  KTPT_KIEM_TRA_TRUNG: { STRICT: 'STRICT' },
  parseDateSafe: value => value ? new Date(value) : new Date(NaN),
  KTPT_parseMaPtList: value => String(value || '').split(',').map(x => x.trim()).filter(Boolean),
  KTPT_isAllocationProvisional_: row => String(row.Trang_Thai_Xac_Nhan || '').toUpperCase() !== 'DA_XAC_NHAN',
  KTPT_getCachedRowsSafe_: name => (rows[name] || []).map(row => Object.assign({}, row)),
  KTPT_updateOperationalRecord: (name, key, value, update) => {
    const row = (rows[name] || []).find(item => String(item[key]) === String(value));
    if (!row) throw new Error('missing row ' + name + ':' + value);
    Object.assign(row, update);
    return { success: true };
  },
  appendRowToSheet_: (name, row) => {
    if (name === 'Bo_Tri_PT') appendBoTriCount++;
    rows[name] = rows[name] || [];
    rows[name].push(Object.assign({}, row));
  },
  invalidateSheetCaches_: () => {},
  KTPT_toClientValue_: value => value,
  KTPT_checkAllocationOverlap: () => ({ level: 'ALLOW', conflicts: [] }),
  KTPT_getSheetDefinitions: () => ({ XAC_NHAN_KTPT: { sheetName: 'KTPT_Xac_Nhan_KTPT', headers: [] } }),
  KTPT_createSheetIfMissing_: () => ({}),
  getSS_: () => ({ getSheetByName: name => name === 'KTPT_Xac_Nhan_Thoi_Gian_Tau' ? null : {}, deleteSheet: () => {} }),
  LockService: { getScriptLock: () => ({ waitLock: () => {}, releaseLock: () => {} }) },
  ScriptApp: { getProjectTriggers: () => [{ getHandlerFunction: () => 'KTPT_scanPendingConfirmations' }, { getHandlerFunction: () => 'KTPT_scanPendingConfirmations' }] },
  KTPT_getAllocationAdjustmentTypes: () => [],
  KTPT_getAllocationAdjustmentReasons: () => []
};
vm.createContext(context);
vm.runInContext(fs.readFileSync('KTPT_VesselTimeService.js', 'utf8'), context, { filename: 'KTPT_VesselTimeService.js' });

const result = context.KTPT_confirmVesselTimes({
  Ma_CC: 'CC-01', TG_CC: '2026-08-12T10:00:00', TG_RC: '2026-08-12T16:00:00',
  Xu_Ly_CC: 'GIU_NGUYEN', Xu_Ly_RC: 'GIU_NGUYEN'
});
assert.strictEqual(result.adjustedAllocations, 2);
assert.strictEqual(new Date(rows.Bo_Tri_PT[0].TG_BD).getHours(), 10, 'CC muon phai cat dau ca dau tren dong cu');
assert.strictEqual(new Date(rows.Bo_Tri_PT[1].TG_KT).getHours(), 16, 'RC som phai cat cuoi ca cuoi tren dong cu');
assert.ok(rows.Bo_Tri_PT.every(row => row.Trang_Thai_Xac_Nhan === 'CHO_XAC_NHAN'), 'Doi gio tau lam thay doi khoang bo tri phai dua PT ve cho xac nhan.');
assert.strictEqual(appendBoTriCount, 0, 'Xac nhan gio tau khong duoc append Bo_Tri_PT');
assert.ok(rows.KH_Tau[0].Thoi_Diem_Xac_Nhan && rows.KH_Tau[0].TG_CC && rows.KH_Tau[0].TG_RC);
assert.ok(rows.KTPT_Xac_Nhan_KTPT.some(row => row.Loai_Xac_Nhan === 'DIEU_DONG_PT'), 'Bo tri bi thay doi theo gio tau phai vao hang doi dieu dong PT.');

const beforeStart = new Date(rows.Bo_Tri_PT[0].TG_BD).getTime();
const beforeEnd = new Date(rows.Bo_Tri_PT[1].TG_KT).getTime();
context.KTPT_confirmVesselTimes({ Ma_CC: 'CC-01', TG_CC: '2026-08-12T07:00:00', TG_RC: '2026-08-12T19:00:00', Xu_Ly_CC: 'GIU_NGUYEN', Xu_Ly_RC: 'GIU_NGUYEN' });
assert.strictEqual(new Date(rows.Bo_Tri_PT[0].TG_BD).getTime(), beforeStart, 'CC som + giu nguyen khong duoc mo rong ca dau');
assert.strictEqual(new Date(rows.Bo_Tri_PT[1].TG_KT).getTime(), beforeEnd, 'RC muon + giu nguyen khong duoc mo rong ca cuoi');

console.log('KTPT vessel time tests: OK');

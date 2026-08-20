const assert = require('assert');
const fs = require('fs');
const vm = require('vm');

const rows = {
  KH_Tau: [
    { Ma_CC: 'CC-11', Ten_Tau: 'VIMC PIONEER', Cau_Cang: 'K12A', TG_CC_Du_Kien: '2026-08-11T05:00:00', TG_RC_Du_Kien: '2026-08-12T05:30:00', TG_CC: '2026-08-11T05:00:00', TG_RC: '2026-08-12T05:30:00' },
    { Ma_CC: 'CC-DUP', Ten_Tau: 'TAU TRUNG HANG DOI', Cau_Cang: 'K12B', Loai_Hang_Hoa: 'Container', Don_Vi_SL: 'CONT', TG_CC_Du_Kien: '2020-01-01T05:00:00', TG_RC_Du_Kien: '2020-01-02T05:30:00', TG_CC: '', TG_RC: '' }
  ],
  Bo_Tri_PT: [{ Ma_BT: 'BT-11', Ma_BT_Goc: '', Ma_CC: 'CC-11', Loai_Bo_Tri: 'TAU', Trang_Thai_Dong: 'HIEU_LUC', Trang_Thai_Xac_Nhan: 'CHO_XAC_NHAN', Ma_PT: 'GW01,GW02', Nhom_PT: 'Can cau bo', Nhu_Cau_Khai_Thac: 3, TG_BD: '2026-08-11T18:00:00', TG_KT: '2026-08-12T06:00:00', Ghi_Chu: '' }],
  KTPT_Xac_Nhan_KTPT: []
};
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
  KTPT_updateOperationalRecord: (name, key, value, update) => { const row = rows[name].find(item => String(item[key]) === String(value)); if (!row) throw new Error('missing'); Object.assign(row, update); return { success: true }; },
  appendRowToSheet_: (name, row) => { rows[name] = rows[name] || []; rows[name].push(Object.assign({}, row)); },
  invalidateSheetCaches_: () => {},
  KTPT_toClientValue_: value => value,
  KTPT_getSheetDefinitions: () => ({ XAC_NHAN_KTPT: { sheetName: 'KTPT_Xac_Nhan_KTPT', headers: [] } }),
  KTPT_createSheetIfMissing_: () => ({}),
  getSS_: () => ({ getSheetByName: name => name === 'KTPT_Xac_Nhan_Thoi_Gian_Tau' ? null : {}, deleteSheet: () => {} }),
  ScriptApp: { getProjectTriggers: () => [{ getHandlerFunction: () => 'KTPT_scanPendingConfirmations' }, { getHandlerFunction: () => 'KTPT_scanPendingConfirmations' }] },
  LockService: { getScriptLock: () => ({ waitLock: () => { context.lockWaits = (context.lockWaits || 0) + 1; }, releaseLock: () => { context.lockReleases = (context.lockReleases || 0) + 1; } }) },
  KTPT_getAllocationAdjustmentTypes: () => [],
  KTPT_getAllocationAdjustmentReasons: () => []
};
vm.createContext(context);
vm.runInContext(fs.readFileSync('KTPT_VesselTimeService.js', 'utf8'), context, { filename: 'KTPT_VesselTimeService.js' });

const scan = context.KTPT_scanPendingConfirmations();
assert.strictEqual(scan.allocationPendingCount, 1, 'Phan cong gia dinh ket thuc phai vao hang doi.');
const queue = rows.KTPT_Xac_Nhan_KTPT.find(row => row.Loai_Xac_Nhan === 'DIEU_DONG_PT');
assert.ok(queue && /THIEU_1_PT/.test(queue.Noi_Dung_Can_Xac_Nhan), 'Hang doi phai neu so PT thieu.');
const pending = context.KTPT_getPendingAllocationConfirmations();
assert.strictEqual(pending.rows.length, 1);
assert.strictEqual(pending.rows[0].Ma_BT_Goc, 'BT-11');
const vesselQueue = rows.KTPT_Xac_Nhan_KTPT.find(row => row.Loai_Xac_Nhan === 'THOI_GIAN_TAU' && /CC-DUP$/.test(row.Ma_Doi_Tuong));
rows.KTPT_Xac_Nhan_KTPT.push(Object.assign({}, vesselQueue));
const vesselPending = context.KTPT_getPendingVesselTimeConfirmations();
assert.strictEqual(vesselPending.rows.filter(row => row.Ma_CC === 'CC-DUP').length, 1, 'Moi Ma_CC chi duoc hien mot dong du hang doi cu da bi trung.');
assert.strictEqual(vesselPending.rows.find(row => row.Ma_CC === 'CC-DUP').La_Tau_Container, true, 'Hang doi phai danh dau tau container de mo luong doc TDR.');
assert.ok(context.lockWaits > 0 && context.lockWaits === context.lockReleases, 'Moi luot quet phai khoa va giai phong script lock.');
queue.Noi_Dung_Can_Xac_Nhan = 'TDR_KHAC_CAU|Can cau bo|APP=GW01,GW02|TDR=GW03';
context.KTPT_scanPendingConfirmations();
assert.match(queue.Noi_Dung_Can_Xac_Nhan, /^TDR_KHAC_CAU\|/, 'Lan quet sau khong duoc ghi de noi dung doi chieu TDR.');

const confirmed = context.KTPT_confirmAllocationDispatch({ Ma_BT_Goc: 'BT-11', Ket_Qua: 'KHONG_DUOC_DIEU_DONG' });
assert.strictEqual(confirmed.adjustedEvents, 0);
assert.strictEqual(rows.Bo_Tri_PT[0].Trang_Thai_Xac_Nhan, 'DA_XAC_NHAN');
assert.ok(/khong duoc dieu dong bo sung/i.test(rows.Bo_Tri_PT[0].Ghi_Chu));

console.log('KTPT unified confirmation tests: OK');

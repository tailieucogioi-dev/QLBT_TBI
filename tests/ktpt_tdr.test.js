const assert = require('assert');
const fs = require('fs');
const vm = require('vm');

const atb = new Date(2026, 7, 1, 16, 55);
const atd = new Date(2026, 7, 2, 3, 30);
const first = new Date(2026, 7, 1, 17, 20);
const last = new Date(2026, 7, 2, 2, 10);
const cells = {
  B5: 'Vessel: ', E5: 'FORTUNE FREIGHTER',
  L6: 'ATB:', O6: atb,
  B8: 'Commenced discharge:', E8: first,
  B11: 'Completed loading:', E11: last,
  B13: 'ATD: ', E13: atd,
  N20: 'Total (conts)', B36: 'Grand Total', N36: 487,
  B42: 'QC No.', C42: 'Start', D42: 'End',
  B44: 'GC02', C44: new Date(2026, 7, 1, 17, 20), D44: new Date(2026, 7, 2, 1, 30),
  B45: 'GW02', C45: new Date(2026, 7, 1, 17, 40), D45: new Date(2026, 7, 2, 1, 55),
  B46: 'GW05', C46: new Date(2026, 7, 1, 17, 25), D46: new Date(2026, 7, 2, 2, 10),
  B57: 'Stop - 1', B62: 'Total stop', E62: 15 / 1440,
  B63: 'Stop - 2', B68: 'Total stop', E68: 30 / 1440,
  B69: 'Stop - 3', B74: 'Total stop', E74: 15 / 1440
};
const rows = {
  KH_Tau: [{ Ma_CC: 'CC-F', Ten_Tau: 'F.FREIGHTER', TG_CC_Du_Kien: new Date(2026, 7, 1, 17, 0), TG_RC_Du_Kien: new Date(2026, 7, 2, 3, 30), SL_XD: '', Don_Vi_SL: 'TEU' }],
  Bo_Tri_PT: [
    { Ma_BT: 'BT-GC', Ma_CC: 'CC-F', Loai_Dong: 'PHAN_CONG', Trang_Thai_Dong: 'HIEU_LUC', Nhom_PT: 'Cần cẩu Gantry', Ma_PT: 'GC02', TG_BD: new Date(2026, 7, 1, 17, 0), TG_KT: new Date(2026, 7, 2, 3, 30) },
    { Ma_BT: 'BT-GW', Ma_CC: 'CC-F', Loai_Dong: 'PHAN_CONG', Trang_Thai_Dong: 'HIEU_LUC', Nhom_PT: 'Cần cẩu bờ di động', Ma_PT: 'GW02,GW05', TG_BD: new Date(2026, 7, 1, 17, 0), TG_KT: new Date(2026, 7, 2, 3, 30) }
  ]
};
const queued = [];

const context = {
  console,
  SHEET_NAMES: { KH_TAU: 'KH_Tau', BO_TRI_PT: 'Bo_Tri_PT', NK_SC: 'NK_SC' },
  parseDateSafe(value) { return value instanceof Date ? new Date(value.getTime()) : new Date(value); },
  KTPT_getTauTgCc_(row) { return row && (row.TG_CC || row.TG_CC_Du_Kien); },
  KTPT_getTauTgRc_(row) { return row && (row.TG_RC || row.TG_RC_Du_Kien); },
  KTPT_importReadXlsx_(payload) { return { fileName: payload.fileName, sheets: { 'TDR 2026': cells } }; },
  KTPT_importCell_(sheetCells, address) { return Object.prototype.hasOwnProperty.call(sheetCells, address) ? sheetCells[address] : ''; },
  KTPT_importExcelDate_(value, fieldName) { const date = value instanceof Date ? new Date(value.getTime()) : new Date(value); if (isNaN(date.getTime())) throw new Error(fieldName + ' không hợp lệ'); return date; },
  KTPT_parseMaPtList(value) { return Array.isArray(value) ? value.slice() : String(value || '').split(',').map(x => x.trim()).filter(Boolean); },
  KTPT_resolveOperationalSheetName(name) { return name; },
  KTPT_getCachedRowsSafe_(name) { return (rows[name] || []).map(row => ({ ...row })); },
  KTPT_checkAllocationOverlap() { return { level: 'STRICT', conflicts: [] }; },
  KTPT_toClientValue_(value) { return value; },
  KTPT_setupFoundationSheets() { return { success: true }; },
  KTPT_updateOperationalRecord(sheetName, idColumn, id, update) {
    const row = (rows[sheetName] || []).find(item => String(item[idColumn]) === String(id));
    if (!row) return { success: false };
    Object.assign(row, update);
    return { success: true };
  },
  KTPT_upsertConfirmation_(type, objectId, content) { queued.push({ type, objectId, content }); }
};
vm.createContext(context);
vm.runInContext(fs.readFileSync('KTPT_ReportService.js', 'utf8'), context, { filename: 'KTPT_ReportService.js' });

const preview = context.KTPT_previewTerminalDepartureReport({ fileName: 'TDR.xlsx', base64: 'stub', Ma_CC: 'CC-F' });
assert.strictEqual(preview.success, true);
assert.strictEqual(preview.Ma_CC, 'CC-F');
assert.strictEqual(preview.SL_XD, 487);
assert.strictEqual(preview.Don_Vi_SL, 'CONT');
assert.strictEqual(preview.TG_Cho_Hu_Hong_PT_Gio, 0.25);
assert.strictEqual(preview.TG_Cho_Ly_Do_Khac_Gio, 0.75);
assert.strictEqual(preview.Ten_Tau_Ke_Hoach, 'F.FREIGHTER');
assert.strictEqual(preview.Ten_Tau_TDR, 'FORTUNE FREIGHTER');
assert.strictEqual(preview.Cach_Khop_Ten, 'Khớp viết tắt');
assert.strictEqual(preview.Chenh_Lech_ATB_Phut, -5);
assert.strictEqual(preview.needsVesselTimeConfirmation, true);
assert.strictEqual(preview.needsAllocationConfirmation, false);
assert.strictEqual(preview.craneGroups.length, 2);
const mobile = preview.craneGroups.find(row => row.Nhom_PT === 'Cần cẩu bờ di động');
assert.strictEqual(mobile.Ma_PT_File, 'GW02,GW05');
assert.strictEqual(new Date(mobile.TG_BD_File).getTime(), new Date(2026, 7, 1, 17, 25).getTime());
assert.strictEqual(new Date(mobile.TG_KT_File).getTime(), new Date(2026, 7, 2, 2, 10).getTime());

assert.throws(() => context.KTPT_confirmTerminalDepartureReport({ fileName: 'TDR.xlsx', base64: 'stub', Ma_CC: 'CC-F' }), /ATB\/ATD.*khác giờ|xác nhận thời gian/);
const confirmed = context.KTPT_confirmTerminalDepartureReport({ fileName: 'TDR.xlsx', base64: 'stub', Ma_CC: 'CC-F', Xac_Nhan_Thoi_Gian_TDR: true });
assert.strictEqual(confirmed.success, true);
assert.strictEqual(rows.KH_Tau[0].SL_XD, 487);
assert.strictEqual(rows.KH_Tau[0].Don_Vi_SL, 'CONT');
assert.strictEqual(rows.KH_Tau[0].TG_Cho_Hu_Hong_PT_Gio, 0.25);
assert.strictEqual(rows.KH_Tau[0].TG_Cho_Ly_Do_Khac_Gio, 0.75);
assert.strictEqual(rows.Bo_Tri_PT[1].Trang_Thai_Xac_Nhan, 'DA_XAC_NHAN');
assert.strictEqual(new Date(rows.Bo_Tri_PT[1].TG_BD).getTime(), new Date(2026, 7, 1, 17, 25).getTime());
assert.strictEqual(new Date(rows.Bo_Tri_PT[1].TG_KT).getTime(), new Date(2026, 7, 2, 2, 10).getTime());

rows.Bo_Tri_PT[1].Ma_PT = 'GW01';
const mismatch = context.KTPT_previewTerminalDepartureReport({ fileName: 'TDR.xlsx', base64: 'stub', Ma_CC: 'CC-F' });
assert.strictEqual(mismatch.needsAllocationConfirmation, true);
assert.match(mismatch.craneGroups.find(row => row.Nhom_PT === 'Cần cẩu bờ di động').Trang_Thai, /KHÁC DANH SÁCH CẨU/);
assert.throws(() => context.KTPT_confirmTerminalDepartureReport({ fileName: 'TDR.xlsx', base64: 'stub', Ma_CC: 'CC-F', Xac_Nhan_Thoi_Gian_TDR: true }), /tích xác nhận/);
context.KTPT_confirmTerminalDepartureReport({ fileName: 'TDR.xlsx', base64: 'stub', Ma_CC: 'CC-F', Xac_Nhan_Thoi_Gian_TDR: true, Xac_Nhan_Khac_Biet_PT: true });
assert.strictEqual(queued.length, 1);
assert.strictEqual(queued[0].objectId, 'BT-GW');
assert.match(queued[0].content, /TDR_KHAC_CAU/);
assert.strictEqual(rows.Bo_Tri_PT[1].Trang_Thai_Xac_Nhan, 'CHO_XAC_NHAN');

delete cells.B44; delete cells.C44; delete cells.D44;
const withoutGantry = context.KTPT_previewTerminalDepartureReport({ fileName: 'TDR_NO_GC.xlsx', base64: 'stub', Ma_CC: 'CC-F' });
assert.strictEqual(withoutGantry.craneGroups.some(row => row.Nhom_PT === 'Cần cẩu Gantry'), false);

assert.strictEqual(context.KTPT_reportTdrVesselNameMatch_('FORTUNE FREIGHTER', 'FORTUNE FREIGHTER').method, 'CHINH_XAC');
assert.strictEqual(context.KTPT_reportTdrVesselNameMatch_('F.FREIGHTER', 'FORTUNE FREIGHTER').method, 'VIET_TAT');
assert.strictEqual(context.KTPT_reportTdrVesselNameMatch_('DB MARINER', 'BIEN DONG MARINER').method, 'BI_DANH');

const sameDay = context.KTPT_reportTdrTimeMatch_(
  { TG_CC_Du_Kien: new Date(2026, 7, 17, 8, 0), TG_RC_Du_Kien: new Date(2026, 7, 18, 2, 0) },
  { TG_CC: new Date(2026, 7, 17, 20, 0), TG_RC: new Date(2026, 7, 18, 3, 0) }
);
assert.strictEqual(sameDay.arrivalRule, 'CUNG_NGAY');
assert.strictEqual(sameDay.needsConfirmation, true);

const crossMidnight = context.KTPT_reportTdrTimeMatch_(
  { TG_CC_Du_Kien: new Date(2026, 7, 17, 23, 50), TG_RC_Du_Kien: new Date(2026, 7, 18, 8, 0) },
  { TG_CC: new Date(2026, 7, 18, 0, 15), TG_RC: new Date(2026, 7, 18, 8, 0) }
);
assert.strictEqual(crossMidnight.arrivalRule, 'QUA_NUA_DEM_TRONG_3_GIO');
assert.strictEqual(crossMidnight.atbDifferenceMinutes, 25);
assert.throws(() => context.KTPT_reportTdrTimeMatch_(
  { TG_CC_Du_Kien: new Date(2026, 7, 17, 20, 0), TG_RC_Du_Kien: new Date(2026, 7, 18, 8, 0) },
  { TG_CC: new Date(2026, 7, 18, 0, 15), TG_RC: new Date(2026, 7, 18, 8, 0) }
), /không quá 3 giờ/);
console.log('KTPT Terminal Departure Report tests: OK');

const assert = require('assert');
const fs = require('fs');
const vm = require('vm');

const html = fs.readFileSync('KTPT_Plan.html', 'utf8');

function extractFunction(name) {
  const match = html.match(new RegExp('function ' + name + '\\([^\\r\\n]+'));
  assert.ok(match, 'Khong trich duoc ham ' + name);
  return match[0];
}

function classList() {
  const values = new Set();
  return {
    add(...items) { items.forEach(item => values.add(item)); },
    remove(...items) { items.forEach(item => values.delete(item)); },
    toggle(item, force) {
      if (force === undefined) force = !values.has(item);
      force ? values.add(item) : values.delete(item);
      return force;
    },
    contains(item) { return values.has(item); }
  };
}

function field(value = '') {
  return { value, classList: classList(), dataset: {}, addEventListener() {} };
}

const fields = {
  ktptEditTenTau: field('VIMC PIONEER'),
  ktptEditLoaiHang: field('Container'),
  ktptEditCauCang: field('K12A'),
  ktptEditSlXd: field('1000'),
  ktptEditTgCc: field('2026-08-12T10:00'),
  ktptEditTgRc: field('2026-08-12T09:00'),
  ktptEditMaPt: field('GW01,GW02'),
  ktptEditNhuCau: field('2'),
  ktptEditTgBd: field('2026-08-12T18:00'),
  ktptEditTgKt: field('2026-08-13T06:00'),
  ktptAdjustAt: field('2026-08-12T20:00'),
  ktptAdjustType: field('THAY_THE'),
  ktptAdjustReason: field('HU_HONG'),
  ktptAdjustRemove: field('GW01'),
  ktptAdjustAdd: field('GW03'),
  ktptAdjustTargetMaBt: field(''),
  ktptAdjustDemand: field('2')
};

const validationContext = {
  byId(id) { return fields[id]; },
  parseClientDate(value) { return new Date(value); },
  splitMaPt(value) { return String(value || '').split(',').map(x => x.trim()).filter(Boolean); },
  KTPT_MANAGE_EDIT_FIELD_IDS: Object.keys(fields),
  normalizeText(value) {
    return String(value || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').trim();
  },
  uniq(list) { return Array.from(new Set(list)); }
};
vm.createContext(validationContext);
[
  'clearManageFieldState',
  'markManageInvalid',
  'failManage',
  'requireManageField',
  'validateManageEdit',
  'markManageServerError'
].forEach(name => vm.runInContext(extractFunction(name), validationContext));

assert.throws(
  () => validationContext.validateManageEdit({ type: 'TAU' }, 'SUA'),
  /TG rá»i cáº§u pháº£i sau TG cáº­p cáº§u|TG rời cầu phải sau TG cập cầu/,
  'Phai chan TG roi cau truoc TG cap cau.'
);
assert.ok(fields.ktptEditTgCc.classList.contains('ktpt-invalid-field'));
assert.ok(fields.ktptEditTgRc.classList.contains('ktpt-invalid-field'));

fields.ktptEditTgRc.value = '2026-08-13T09:00';
validationContext.validateManageEdit({ type: 'TAU' }, 'SUA');
assert.ok(!fields.ktptEditTgCc.classList.contains('ktpt-invalid-field'), 'Validate lai phai xoa marker cu.');
assert.ok(!fields.ktptEditTgRc.classList.contains('ktpt-invalid-field'), 'Validate lai phai xoa marker cu.');

fields.ktptEditNhuCau.value = '1';
assert.throws(
  () => validationContext.validateManageEdit({ type: 'BO_TRI', row: {} }, 'SUA'),
  /vÆ°á»£t nhu cáº§u|vượt nhu cầu/,
  'Phai chan so Ma_PT vuot nhu cau khi sua bo tri.'
);
assert.ok(fields.ktptEditMaPt.classList.contains('ktpt-invalid-field'));
assert.ok(fields.ktptEditNhuCau.classList.contains('ktpt-invalid-field'));

validationContext.clearManageFieldState();
validationContext.markManageServerError('Phuong tien bi trung lich bo tri: GW01');
assert.ok(fields.ktptEditMaPt.classList.contains('ktpt-invalid-field'), 'Loi trung lich server phai danh dau Ma_PT.');

const adjustmentContext = { parseClientDate(value) { return new Date(value); } };
vm.createContext(adjustmentContext);
vm.runInContext(extractFunction('adjustmentState'), adjustmentContext);
vm.runInContext(extractFunction('defaultAdjustmentAt'), adjustmentContext);
assert.strictEqual(adjustmentContext.adjustmentState({ TG_BD: '2999-01-01T00:00', Trang_Thai_Dong: 'HIEU_LUC' }).enabled, false);
assert.strictEqual(adjustmentContext.adjustmentState({ TG_BD: '2000-01-01T00:00', TG_KT: '2000-01-01T06:00', Trang_Thai_Dong: 'HIEU_LUC' }).enabled, true);
assert.ok(/kết thúc|káº¿t thÃºc/.test(adjustmentContext.adjustmentState({ TG_BD: '2000-01-01T00:00', TG_KT: '2000-01-01T06:00', Trang_Thai_Dong: 'HIEU_LUC' }).reason));
assert.strictEqual(adjustmentContext.adjustmentState({ TG_BD: '2000-01-01T00:00', Trang_Thai_Dong: 'HUY' }).enabled, false);
assert.strictEqual(adjustmentContext.adjustmentState({ TG_BD: '2000-01-01T00:00', TG_KT: '2000-01-01T06:00', Trang_Thai_Dong: 'HET_HIEU_LUC' }).enabled, false);
const historicalAdjustment = adjustmentContext.defaultAdjustmentAt({ TG_BD: '2000-01-01T00:00', TG_KT: '2000-01-01T06:00' });
assert.ok(historicalAdjustment.getTime() > new Date('2000-01-01T00:00').getTime());
assert.ok(historicalAdjustment.getTime() < new Date('2000-01-01T06:00').getTime());
assert.strictEqual(historicalAdjustment.getTime(), new Date('2000-01-01T05:59').getTime());

const dateContext = { formatDisplayDateTime() { return '12/08/2026 14:05:09'; } };
vm.createContext(dateContext);
vm.runInContext(extractFunction('formatKtptDateTime'), dateContext);
assert.strictEqual(dateContext.formatKtptDateTime('ignored'), '12/08/2026 14:05');

const equipmentContext = {
  normalizeText(value) { return String(value || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').trim(); }
};
vm.createContext(equipmentContext);
vm.runInContext(extractFunction('isActiveEquipment'), equipmentContext);
assert.strictEqual(equipmentContext.isActiveEquipment({ Trang_thai: 'Đang sửa chữa', Co_The_Bo_Tri: true }), true, 'PT đang sửa hiện tại vẫn phải xuất hiện khi lập kế hoạch lịch sử; server xét NK_SC theo khoảng.');
assert.strictEqual(equipmentContext.isActiveEquipment({ Trang_thai: 'Thanh lý', Co_The_Bo_Tri: true }), false);
assert.strictEqual(equipmentContext.isActiveEquipment({ Trang_thai: 'Hoạt động', Co_The_Bo_Tri: false }), false);

const availabilityContext = {
  state: {
    masterData: { equipmentList: [
      { Ma_PT: 'CP01', Nhom_PT: 'Cau' },
      { Ma_PT: 'CP02', Nhom_PT: 'Cau' }
    ] },
    equipmentAvailability: { CP01: true }
  },
  normalizeText(value) { return String(value || '').toLowerCase(); },
  isActiveEquipment() { return true; }
};
vm.createContext(availabilityContext);
vm.runInContext(extractFunction('getEquipmentOptions'), availabilityContext);
assert.deepStrictEqual(
  Array.from(availabilityContext.getEquipmentOptions('Cau'), item => item.Ma_PT),
  ['CP01'],
  'Danh sach chon PT phai loai ma dang sua theo che do kiem tra server.'
);

const nextFields = {
  ktptTgCc: field('2026-08-01T15:00'), ktptTgRc: field('2026-08-03T12:00'),
  ktptTenTau: field('VIMC TEST'), ktptKhuVuc: field(''), ktptNgayCa: field('2026-08-01'),
  ktptCaKh: field('DEM'), ktptDefaultTgBd: field('2026-08-01T18:00'),
  ktptDefaultTgKt: field('2026-08-02T06:00'), ktptAllocationModalTitle: field('')
};
let nextRendered = 0;
const nextContext = {
  state: { boTriList: [], importPreview: null, prefillBoTriRows: [] },
  byId(id) { return nextFields[id]; },
  parseClientDate(value) { return new Date(value); },
  toDateTimeLocal(value) {
    const pad = number => String(number).padStart(2, '0');
    return value.getFullYear() + '-' + pad(value.getMonth() + 1) + '-' + pad(value.getDate()) + 'T' + pad(value.getHours()) + ':' + pad(value.getMinutes());
  },
  normalizeText(value) { return String(value || '').toLowerCase(); },
  setPlanModalMode() {}, makeAllocationRows() {}, renderAllocationModal() { nextRendered += 1; }, openModal() {},
  showKtptMessage() {}, formatDisplayDate(value) { return value; }
};
vm.createContext(nextContext);
vm.runInContext(extractFunction('planDateKey'), nextContext);
vm.runInContext(extractFunction('prepareNextDayShift'), nextContext);
const prepared = nextContext.prepareNextDayShift({ tauRow: {
  Ma_CC: 'CC-NEW', Ten_Tau: 'VIMC TEST', TG_CC: '2026-08-01T15:00', TG_RC: '2026-08-03T12:00'
} }, {
  Loai_Bo_Tri: 'TAU', Ca_KH: 'DEM', Ngay_Ca: '2026-08-01',
  Bo_Tris: [{ Nhom_PT: 'Xe Đầu kéo', Ma_PT: 'TB01,TB02', Nhu_Cau_Khai_Thac: 2 }]
}, false);
assert.strictEqual(prepared, true);
assert.strictEqual(nextContext.state.planMode, 'NEXT_SHIFT');
assert.strictEqual(nextContext.state.sourceMaCc, 'CC-NEW');
assert.strictEqual(nextFields.ktptNgayCa.value, '2026-08-02');
assert.strictEqual(nextFields.ktptCaKh.value, 'NGAY');
assert.strictEqual(nextFields.ktptDefaultTgBd.value, '2026-08-02T06:00');
assert.strictEqual(nextFields.ktptDefaultTgKt.value, '2026-08-02T18:00');
assert.strictEqual(nextContext.state.prefillBoTriRows[0].Ma_PT, 'TB01,TB02');
assert.strictEqual(nextRendered, 1);

const resultFields = {
  ktptManageEditor: field(),
  ktptPlanActions: field(),
  ktptManageTauTable: field(),
  ktptManageBoTriTable: field()
};
resultFields.ktptManageTauTable.innerHTML = 'KET QUA CU';
resultFields.ktptManageBoTriTable.innerHTML = 'BO TRI CU';
const resultContext = {
  state: { manageData: { tauRows: [{ Ma_CC: 'OLD' }] }, managePlan: {}, manageSelection: {}, contextBoTri: {} },
  byId(id) { return resultFields[id]; },
  esc(value) { return String(value); },
  clearManageFieldState() {},
  emptyManageData() { return { tauRows: [], nonTauPlans: [], boTriRows: [], adjustmentReasons: [], adjustmentTypes: [], destinationOptions: [] }; }
};
vm.createContext(resultContext);
vm.runInContext(extractFunction('clearManageResults'), resultContext);
resultContext.clearManageResults('TAI LOI');
assert.strictEqual(resultContext.state.manageData.tauRows.length, 0, 'Loi tai moi phai xoa ket qua cu.');
assert.ok(resultFields.ktptManageTauTable.innerHTML.includes('TAI LOI'));
assert.ok(!resultFields.ktptManageTauTable.innerHTML.includes('KET QUA CU'));

console.log('KTPT UI behavior tests: OK');

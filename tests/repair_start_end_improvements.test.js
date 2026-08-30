const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const root = path.resolve(__dirname, '..');
const source = fs.readFileSync(path.join(root, 'Repair_StartEnd.js'), 'utf8');
const startUi = fs.readFileSync(path.join(root, 'StartRepair.html'), 'utf8');
const endUi = fs.readFileSync(path.join(root, 'EndRepair.html'), 'utf8');

for (const [name, html] of [['StartRepair.html', startUi], ['EndRepair.html', endUi]]) {
  const scripts = Array.from(html.matchAll(/<script[^>]*>([\s\S]*?)<\/script>/gi), match => match[1]);
  scripts.forEach((script, index) => assert.doesNotThrow(() => new Function(script), `${name} script ${index + 1} phải hợp lệ`));
}

function extractFunction(text, name) {
  const start = text.indexOf(`function ${name}(`);
  assert(start >= 0, `Không tìm thấy ${name}`);
  const brace = text.indexOf('{', start);
  let depth = 0;
  let quote = '';
  let escaped = false;
  for (let i = brace; i < text.length; i++) {
    const ch = text[i];
    if (quote) {
      if (escaped) escaped = false;
      else if (ch === '\\') escaped = true;
      else if (ch === quote) quote = '';
      continue;
    }
    if (ch === '"' || ch === "'" || ch === '`') {
      quote = ch;
      continue;
    }
    if (ch === '{') depth++;
    if (ch === '}' && --depth === 0) return text.slice(start, i + 1);
  }
  throw new Error(`Không đọc hết ${name}`);
}

let generated = 0;
const appended = [];
const updated = [];
const context = {
  Date, String, Number, Array, Object, Set, Map, Math, JSON, isNaN,
  ROLE_MANAGER: 'Quản lý',
  ROLE_OPERATOR: 'Điều khiển',
  SHEET_NAMES: { DM_PT: 'DM_PT', DM_HU_HONG: 'DM_HU_HONG', NK_SC: 'NK_SC' },
  requireAuthenticatedSession_: () => ({ role: 'Quản lý', maNv: 'NV01' }),
  getCachedSheetData_: sheet => {
    if (sheet === 'DM_PT') return [{ Ma_PT: 'PT01', Trang_thai: 'Hoạt động', Trang_thai_Truoc_SC: '' }];
    if (sheet === 'DM_HU_HONG') return [{ Ma_HH: 'FTR-EN-001' }, { Ma_HH: 'FTR-BR-001' }];
    return [];
  },
  generateMaNK: () => `NK${++generated}`,
  appendRowToSheet_: (_sheet, row) => appended.push(row),
  updateRowInSheet_: (_sheet, _key, _value, fields) => { updated.push(fields); return { success: true, message: 'OK' }; },
  logAuditActionToSheet_: () => {},
  Logger: { log: () => {} },
  isPtRepairingStatus_: value => String(value || '').toLowerCase().includes('đang sửa chữa')
};
vm.createContext(context);
vm.runInContext(extractFunction(source, 'submitStartRepairTransactional_'), context);

let result = context.submitStartRepairTransactional_({
  loaiSC: 'Đột xuất (Đang hoạt động)', maPt: 'PT01', ngayGioBD: 'không-phải-ngày',
  hdTruocSC: 'Đang vận hành', multiRepairData: [{ maHHRef: 'FTR-EN-001', moTaHH: 'Không nổ máy' }]
});
assert.strictEqual(result.success, false);
assert.match(result.message, /Ngày giờ bắt đầu không hợp lệ/);
assert.strictEqual(appended.length, 0);

result = context.submitStartRepairTransactional_({
  loaiSC: 'Đột xuất (Đang hoạt động)', maPt: 'PT01', ngayGioBD: '2026-08-01T08:00:00',
  hdTruocSC: 'Đang vận hành', multiRepairData: [{ maHHRef: 'FTR-XX-999', moTaHH: 'Mã không có trong danh mục' }]
});
assert.strictEqual(result.success, false);
assert.match(result.message, /không tồn tại trong danh mục/);
assert.strictEqual(appended.length, 0);

result = context.submitStartRepairTransactional_({
  loaiSC: 'Đột xuất (Đang hoạt động)', maPt: 'PT01', ngayGioBD: '2026-08-01T08:00:00',
  hdTruocSC: 'Đang vận hành', multiRepairData: [
    { maHHRef: 'FTR-EN-001', moTaHH: 'Không nổ máy' },
    { maHHRef: 'FTR-EN-001', moTaHH: 'Lặp mã' }
  ]
});
assert.strictEqual(result.success, false);
assert.match(result.message, /bị chọn trùng/);
assert.strictEqual(appended.length, 0);

result = context.submitStartRepairTransactional_({
  loaiSC: 'Đột xuất (Đang hoạt động)', maPt: 'PT01', ngayGioBD: '2026-08-01T08:00:00',
  hdTruocSC: 'Đang vận hành', multiRepairData: [
    { maHHRef: 'FTR-EN-001', moTaHH: 'Không nổ máy' },
    { maHHRef: 'FTR-BR-001', moTaHH: 'Phanh yếu' }
  ]
});
assert.strictEqual(result.success, true);
assert.strictEqual(appended.length, 2);
assert.strictEqual(updated.length, 1, 'DM_PT chỉ cập nhật trạng thái một lần');

const batchContext = {
  Date, String, Number, Array, Object, Set, Map, Math, isNaN,
  ROLE_MANAGER: 'Quản lý', ROLE_OPERATOR: 'Điều khiển',
  requireAuthenticatedSession_: () => ({ role: 'Quản lý', maNv: 'NV01' })
};
vm.createContext(batchContext);
vm.runInContext(extractFunction(source, 'submitEndRepairBatchTransactional_'), batchContext);
const duplicateBatch = batchContext.submitEndRepairBatchTransactional_({
  maPt: 'PT01',
  items: [
    { maNk: 'NK01', ngayGioHT: '2026-08-01T10:00:00', ketQuaSC: 'Đạt' },
    { maNk: 'NK01', ngayGioHT: '2026-08-01T10:00:00', ketQuaSC: 'Đạt' }
  ]
});
assert.strictEqual(duplicateBatch.success, false);
assert.match(duplicateBatch.message, /Mã Nhật ký bị trùng/);

assert(startUi.includes("on('select2:select.startRepair',"));
assert(startUi.includes('scheduleStatusCheck({ allowAdditionalModal: true })'));
assert(startUi.includes('scheduleStatusCheck({ allowAdditionalModal: false })'));
assert(startUi.includes('options.allowAdditionalModal === true'));
assert(startUi.includes("equipmentStateMap[preferredPt] !== 'repairing'"));
assert(startUi.includes('sessionStorage.removeItem(START_REPAIR_LAST_PT_KEY)'));
assert(startUi.includes('max-height: 76px'));
assert(startUi.includes('#dynamicMoTaHHFields'));
assert(startUi.includes("setPtVisualState(isRepairing ? 'repairing'"));
assert(startUi.includes('pt-state-active'));
assert(startUi.includes('pt-state-repairing'));
assert(startUi.includes('.select2-container.pt-state-active'));
assert(startUi.includes("select2Container.classList.add('pt-state-repairing')"));
assert(startUi.includes("window.googleScriptRunPromise('getStartRepairEquipmentStates')"));
assert(startUi.includes('templateResult: function(data)'));
assert(startUi.includes('start-repair-pt-option is-${state}'));
assert(startUi.includes("setEquipmentOptionState(maPt, isRepairing ? 'repairing' : 'active')"));
assert(startUi.includes("START_REPAIR_DRAFT_KEY = 'start_repair_draft_v1'"));
assert(startUi.includes("window.googleScriptRunPromise('getInitialStartRepairData')"));
assert(!startUi.includes("window.googleScriptRunPromise('getGlobalInitData', 'full')"));

assert(endUi.includes('populateEndRepairDropdown'));
assert(endUi.includes('option.dataset.search'));
assert(endUi.includes('option.value = repair.maNk'));
assert(endUi.includes('option.dataset.maPt = maPt'));
assert(endUi.includes('templateResult: renderEndRepairOption'));
assert(endUi.includes('templateSelection: renderEndRepairOption'));
assert(endUi.includes('end-repair-option-code'));
assert(!endUi.includes('phiếu đang SC`'));
assert(endUi.includes('formatDisplayDateTime(repair.ngayGioBD)'));
assert(endUi.includes("dropdownCssClass: 'end-repair-nk-dropdown'"));
assert(endUi.includes("off('change.endRepair').on('change.endRepair'"));
assert(endUi.includes('Thời gian sửa chữa:'));
assert(endUi.includes("END_REPAIR_DRAFTS_KEY = 'end_repair_drafts_v1'"));
assert(endUi.includes('const savedDrafts = readEndDrafts()'));
assert(endUi.includes('const saveMultiRowDraft = row =>'));
assert(endUi.includes('endNextRepairBtn'));

const statusFn = extractFunction(source, 'checkEquipmentStatusAndActiveRepair');
assert(statusFn.includes('getSheetDataOptimized_(SHEET_NAMES.DM_PT)'));
assert(statusFn.includes('getNkIndexByMaPt_(false)'));
const equipmentStatesFn = extractFunction(source, 'getStartRepairEquipmentStates');
assert(equipmentStatesFn.includes('getSheetDataOptimized_(SHEET_NAMES.DM_PT)'));
assert(equipmentStatesFn.includes('getSheetDataOptimized_(SHEET_NAMES.NK_SC)'));

console.log('repair_start_end_improvements.test.js: OK');

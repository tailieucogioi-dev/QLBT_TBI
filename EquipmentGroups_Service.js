// Danh mục độc lập: đọc không tạo sheet; chỉ giao dịch quản lý mới ghi DM_NHOM_PT.
const EQUIPMENT_GROUP_SHEET = 'DM_NHOM_PT';
const EQUIPMENT_GROUP_HEADERS = Object.freeze(['Ma_Nhom', 'Ten_Nhom', 'Bo_Ma_HH', 'Trang_Thai', 'Nhom_Cu', 'Ngay_Tao', 'Nguoi_Tao']);

function equipmentGroupNameKey_(value) {
  return String(value || '').normalize('NFC').trim().replace(/\s+/g, ' ').toLocaleLowerCase('vi');
}
function equipmentGroupCode_(value) { return String(value || '').trim().toUpperCase(); }
function equipmentGroupRows_(fresh) {
  if (!getSS_().getSheetByName(EQUIPMENT_GROUP_SHEET)) return [];
  if (fresh && typeof EXEC_DATA_CACHE !== 'undefined') delete EXEC_DATA_CACHE[EQUIPMENT_GROUP_SHEET];
  return getSheetDataOptimized_(EQUIPMENT_GROUP_SHEET);
}
function equipmentGroupCatalog_(fresh) {
  const stored = equipmentGroupRows_(fresh);
  const names = new Set(stored.map(r => equipmentGroupNameKey_(r.Ten_Nhom)));
  if (fresh && typeof EXEC_DATA_CACHE !== 'undefined') delete EXEC_DATA_CACHE[SHEET_NAMES.DM_PT];
  const equipment = getSheetDataOptimized_(SHEET_NAMES.DM_PT);
  const legacy = [];
  equipment.forEach(pt => {
    const name = String(pt.Nhom_PT || '').trim(), key = equipmentGroupNameKey_(name);
    if (!name || names.has(key)) return;
    names.add(key);
    const mk = typeof maintenanceKey_ === 'function' ? maintenanceKey_(name) : '';
    legacy.push({Ma_Nhom: typeof MAINTENANCE_GROUP_CODES !== 'undefined' ? MAINTENANCE_GROUP_CODES[mk] || '' : '',
      Ten_Nhom: name, Bo_Ma_HH: (typeof PHUONG_TIEN_PREFIX_MAP !== 'undefined' ? PHUONG_TIEN_PREFIX_MAP[name] : '') || '',
      Trang_Thai: 'DANG_DUNG', Nhom_Cu: true, Ngay_Tao: '', Nguoi_Tao: ''});
  });
  return stored.concat(legacy).map(r => ({
    Ma_Nhom: equipmentGroupCode_(r.Ma_Nhom), Ten_Nhom: String(r.Ten_Nhom || '').trim(),
    Bo_Ma_HH: String(r.Bo_Ma_HH || '').trim(), Trang_Thai: String(r.Trang_Thai || 'DANG_DUNG'),
    Nhom_Cu: r.Nhom_Cu === true || String(r.Nhom_Cu).toUpperCase() === 'TRUE',
    Ngay_Tao: r.Ngay_Tao || '', Nguoi_Tao: String(r.Nguoi_Tao || '')
  })).sort((a,b) => a.Ten_Nhom.localeCompare(b.Ten_Nhom, 'vi'));
}
function equipmentDamageSets_() {
  const counts = {};
  Object.values(typeof PHUONG_TIEN_PREFIX_MAP !== 'undefined' ? PHUONG_TIEN_PREFIX_MAP : {}).forEach(p => counts[p] = 0);
  getSheetDataOptimized_(SHEET_NAMES.DM_HU_HONG).forEach(r => {
    const parts = String(r.Ma_HH || '').trim().split('-');
    if (parts.length < 3) return;
    const prefix = parts.slice(0,-2).join('-');
    counts[prefix] = (counts[prefix] || 0) + 1;
  });
  return Object.keys(counts).sort().map(prefix => ({prefix: prefix, count: counts[prefix]}));
}
function getEquipmentGroupCatalog() {
  requireManagerSession_();
  const groups = equipmentGroupCatalog_().map(group => {
    const reason = group.Nhom_Cu ? 'Nhóm cũ được bảo vệ.' : equipmentGroupReferenceReason_(group);
    return Object.assign({}, group, {Da_Su_Dung: !!reason, Ly_Do_Khoa: reason});
  });
  return {success: true, groups: groups, damageSets: equipmentDamageSets_(), equipment: getSheetDataOptimized_(SHEET_NAMES.DM_PT)};
}
function equipmentGroupReferenceReason_(group, fresh) {
  const nameKey = equipmentGroupNameKey_(group.Ten_Nhom);
  const sheets = ['DM_PT', 'DM_CAP_BD', 'DM_DAC_TINH_PT', 'KH_BD_PT', 'NK_BD', 'LS_PHIEN_BD'];
  for (const sheetName of sheets) {
    if (!getSS_().getSheetByName(sheetName)) continue;
    if (fresh && typeof EXEC_DATA_CACHE !== 'undefined') delete EXEC_DATA_CACHE[sheetName];
    const used = getSheetDataOptimized_(sheetName).some(row =>
      ['Nhom_PT', 'Nhom_PT_Ref'].some(key => equipmentGroupNameKey_(row[key]) === nameKey) ||
      ['Ma_CH_BD', 'Ma_CH_BD_Ref'].some(key => String(row[key] || '').startsWith('BD-' + group.Ma_Nhom + '-')));
    if (used) return 'Nhóm đã có liên kết trong ' + sheetName + '; chỉ được đổi trạng thái.';
  }
  return '';
}
function equipmentGroupValidatedInput_(input, catalog, originalCode) {
  const name = String(input && input.Ten_Nhom || '').normalize('NFC').trim().replace(/\s+/g,' ');
  const code = equipmentGroupCode_(input && input.Ma_Nhom);
  const prefix = String(input && input.Bo_Ma_HH || '').trim();
  const status = String(input && input.Trang_Thai || 'DANG_DUNG');
  if (name.length < 2 || name.length > 100 || /^[=+@-]/.test(name) || /[<>"']/.test(name)) throw new Error('Tên nhóm cần 2–100 ký tự, không chứa dấu nháy/ngoặc nhọn hoặc bắt đầu bằng ký tự công thức.');
  if (!/^[A-Z][A-Z0-9]{1,7}$/.test(code)) throw new Error('Mã nhóm cần 2–8 chữ cái/số, bắt đầu bằng chữ cái.');
  if (!['DANG_DUNG','NGUNG_DUNG'].includes(status)) throw new Error('Trạng thái nhóm không hợp lệ.');
  const others = catalog.filter(row => row.Ma_Nhom !== originalCode);
  if (others.some(row => equipmentGroupNameKey_(row.Ten_Nhom) === equipmentGroupNameKey_(name))) throw new Error('Tên nhóm PT đã tồn tại.');
  if (others.some(row => row.Ma_Nhom === code)) throw new Error('Mã viết tắt nhóm PT đã tồn tại.');
  if (typeof ASSIGNMENT_PREFIXES !== 'undefined' && Object.values(ASSIGNMENT_PREFIXES).includes(code)) throw new Error('Mã nhóm trùng tiền tố phân công của nhóm cũ; hãy chọn mã khác.');
  if (!equipmentDamageSets_().some(row => row.prefix === prefix)) throw new Error('Hãy chọn bộ mã hư hỏng trong danh sách.');
  return {Ten_Nhom:name, Ma_Nhom:code, Bo_Ma_HH:prefix, Trang_Thai:status};
}
function updateEquipmentGroup(originalCode, input) {
  requireManagerSession_();
  try {
    return runSheetWriteTransaction_(function() {
      const catalog = equipmentGroupCatalog_(true);
      const group = catalog.find(row => row.Ma_Nhom === equipmentGroupCode_(originalCode));
      if (!group) throw new Error('Không tìm thấy nhóm PT.');
      if (group.Nhom_Cu) throw new Error('Nhóm cũ được bảo vệ; không cho sửa hoặc xóa.');
      const reason = equipmentGroupReferenceReason_(group, true);
      if (reason) throw new Error(reason);
      const patch = equipmentGroupValidatedInput_(input, catalog, group.Ma_Nhom);
      const result = updateRowInSheet_(EQUIPMENT_GROUP_SHEET, 'Ma_Nhom', group.Ma_Nhom, patch);
      if (!result.success) throw new Error(result.message);
      logAuditActionToSheet_('UPDATE', EQUIPMENT_GROUP_SHEET, group.Ma_Nhom, 'Sửa nhóm chưa sử dụng: ' + JSON.stringify(patch));
      return {success:true, message:'Đã cập nhật nhóm PT.', group:Object.assign({},group,patch)};
    });
  } catch(e) { return {success:false,message:e.message}; }
}
function deleteEquipmentGroup(code) {
  requireManagerSession_();
  try {
    return runSheetWriteTransaction_(function() {
      const group = equipmentGroupCatalog_(true).find(row => row.Ma_Nhom === equipmentGroupCode_(code));
      if (!group) throw new Error('Không tìm thấy nhóm PT.');
      if (group.Nhom_Cu) throw new Error('Nhóm cũ được bảo vệ; không cho sửa hoặc xóa.');
      const reason = equipmentGroupReferenceReason_(group, true);
      if (reason) throw new Error(reason);
      const result = deleteRowFromSheet_(EQUIPMENT_GROUP_SHEET,'Ma_Nhom',group.Ma_Nhom);
      if (!result.success) throw new Error(result.message);
      logAuditActionToSheet_('DELETE',EQUIPMENT_GROUP_SHEET,group.Ma_Nhom,'Xóa nhóm chưa sử dụng: '+group.Ten_Nhom);
      return {success:true,message:'Đã xóa nhóm PT '+group.Ten_Nhom+'.'};
    });
  } catch(e) { return {success:false,message:e.message}; }
}
function equipmentGroupPrefixMap_() {
  const map = Object.assign({}, typeof PHUONG_TIEN_PREFIX_MAP !== 'undefined' ? PHUONG_TIEN_PREFIX_MAP : {});
  equipmentGroupRows_().forEach(r => { if (r.Ten_Nhom && r.Bo_Ma_HH) map[String(r.Ten_Nhom).trim()] = String(r.Bo_Ma_HH).trim(); });
  return map;
}
function equipmentDamageGroupFilterMap_() {
  const map = Object.assign({}, typeof NHOM_HH_FILTER_MAP !== 'undefined' ? NHOM_HH_FILTER_MAP : {});
  const custom = {};
  getSheetDataOptimized_(SHEET_NAMES.DM_HU_HONG).forEach(row => {
    const parts = String(row.Ma_HH || '').trim().split('-');
    const name = String(row.Nhom_HH || '').trim();
    if (parts.length < 3 || !name) return;
    const prefix = parts.slice(0,-2).join('-');
    if (Object.prototype.hasOwnProperty.call(map, prefix)) return;
    if (!custom[prefix]) custom[prefix] = new Set();
    custom[prefix].add(name);
  });
  Object.keys(custom).forEach(prefix => map[prefix] = Array.from(custom[prefix]));
  return map;
}
function equipmentGroupIsNew_(name) {
  const row = equipmentGroupRows_().find(r => equipmentGroupNameKey_(r.Ten_Nhom) === equipmentGroupNameKey_(name));
  return !!row && !(row.Nhom_Cu === true || String(row.Nhom_Cu).toUpperCase() === 'TRUE');
}
function assertEquipmentGroupSelectable_(name, currentName) {
  const group = equipmentGroupCatalog_().find(r => equipmentGroupNameKey_(r.Ten_Nhom) === equipmentGroupNameKey_(name));
  if (!group) throw new Error('Nhóm PT chưa được khai báo. Hãy chọn Nhóm khác để thêm nhóm trước.');
  if (group.Trang_Thai !== 'DANG_DUNG' && equipmentGroupNameKey_(currentName) !== equipmentGroupNameKey_(name)) throw new Error('Nhóm PT đã ngừng dùng; không thể thêm PT vào nhóm này.');
  return group.Ten_Nhom;
}
function equipmentGroupPrepareSheet_() {
  const ss = getSS_();
  let sheet = ss.getSheetByName(EQUIPMENT_GROUP_SHEET);
  if (!sheet) {
    sheet = ss.insertSheet(EQUIPMENT_GROUP_SHEET);
    sheet.getRange(1,1).setValue('DANH MỤC NHÓM PHƯƠNG TIỆN');
    sheet.getRange(3,1,1,EQUIPMENT_GROUP_HEADERS.length).setValues([Array.from(EQUIPMENT_GROUP_HEADERS)]);
    sheet.setFrozenRows(3);
  }
  const headers = sheet.getRange(3,1,1,sheet.getLastColumn()).getValues()[0];
  if (EQUIPMENT_GROUP_HEADERS.some(h => !headers.includes(h))) throw new Error('DM_NHOM_PT thiếu cột bắt buộc; chưa ghi dữ liệu.');
}
function addEquipmentGroup(input) {
  const manager = requireManagerSession_();
  try {
    return runSheetWriteTransaction_(function() {
      const name = String(input && input.Ten_Nhom || '').normalize('NFC').trim().replace(/\s+/g,' ');
      const code = equipmentGroupCode_(input && input.Ma_Nhom);
      const prefix = String(input && input.Bo_Ma_HH || '').trim();
      const status = String(input && input.Trang_Thai || 'DANG_DUNG');
      if (name.length < 2 || name.length > 100 || /^[=+@-]/.test(name) || /[<>"']/.test(name)) throw new Error('Tên nhóm cần 2–100 ký tự, không chứa dấu nháy/ngoặc nhọn hoặc bắt đầu bằng ký tự công thức.');
      if (!/^[A-Z][A-Z0-9]{1,7}$/.test(code)) throw new Error('Mã nhóm cần 2–8 chữ cái/số, bắt đầu bằng chữ cái.');
      if (!['DANG_DUNG','NGUNG_DUNG'].includes(status)) throw new Error('Trạng thái nhóm không hợp lệ.');
      const catalog = equipmentGroupCatalog_(true);
      if (catalog.some(r => equipmentGroupNameKey_(r.Ten_Nhom) === equipmentGroupNameKey_(name))) throw new Error('Tên nhóm PT đã tồn tại.');
      if (catalog.some(r => r.Ma_Nhom === code)) throw new Error('Mã viết tắt nhóm PT đã tồn tại.');
      if (!equipmentDamageSets_().some(r => r.prefix === prefix)) throw new Error('Hãy chọn bộ mã hư hỏng trong danh sách.');
      const storedNames = new Set(equipmentGroupRows_().map(r => equipmentGroupNameKey_(r.Ten_Nhom)));
      const legacy = catalog.filter(r => r.Nhom_Cu && !storedNames.has(equipmentGroupNameKey_(r.Ten_Nhom)));
      equipmentGroupPrepareSheet_();
      if (legacy.length) appendRowsToSheet_(EQUIPMENT_GROUP_SHEET, legacy);
      const row = {Ma_Nhom: code, Ten_Nhom: name, Bo_Ma_HH: prefix, Trang_Thai: status, Nhom_Cu: false, Ngay_Tao: new Date(), Nguoi_Tao: manager.maNv};
      appendRowToSheet_(EQUIPMENT_GROUP_SHEET, row);
      logAuditActionToSheet_('CREATE', EQUIPMENT_GROUP_SHEET, code, 'Thêm nhóm PT: ' + name + '; bộ mã HH: ' + prefix);
      return {success: true, message: 'Đã thêm nhóm PT ' + name + '.', group: row};
    });
  } catch(e) { return {success: false, message: e.message}; }
}
function setEquipmentGroupStatus(code, status) {
  requireManagerSession_();
  try {
    return runSheetWriteTransaction_(function() {
      const row = equipmentGroupCatalog_(true).find(r => r.Ma_Nhom === equipmentGroupCode_(code));
      if (!row) throw new Error('Không tìm thấy nhóm PT.');
      if (row.Nhom_Cu) throw new Error('Nhóm cũ được bảo vệ; không cho sửa hoặc xóa.');
      if (!['DANG_DUNG','NGUNG_DUNG'].includes(status)) throw new Error('Trạng thái nhóm không hợp lệ.');
      const result = updateRowInSheet_(EQUIPMENT_GROUP_SHEET, 'Ma_Nhom', row.Ma_Nhom, {Trang_Thai: status});
      if (!result.success) throw new Error(result.message);
      logAuditActionToSheet_('UPDATE', EQUIPMENT_GROUP_SHEET, row.Ma_Nhom, 'Trạng thái nhóm: ' + status);
      return {success: true, message: 'Đã cập nhật trạng thái nhóm PT.'};
    });
  } catch(e) { return {success: false, message: e.message}; }
}

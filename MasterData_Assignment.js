// One staff member per row. Read both legacy single codes and the grouped list.
function assignmentPtCodes_(value) {
  const values = Array.isArray(value) ? value : [value];
  return Array.from(new Set(values.reduce(function(all, item) {
    return all.concat(String(item == null ? '' : item).split(/[,;]/).map(s => s.trim()).filter(Boolean));
  }, [])));
}

function assignmentGroupKey_(value) {
  return String(value || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').replace(/\s+/g, ' ').trim();
}

function assignmentStaffGroup_(staff, equipmentRows) {
  if (!staff || !['dieu khien', 'van hanh'].includes(assignmentGroupKey_(staff.Vai_Tro))) return '';
  const job = assignmentGroupKey_(staff.Chuc_Danh).replace(/^(dieu khien|van hanh|to truong|to pho|truong ca)\s+/, '');
  const groups = Array.from(new Set((equipmentRows || []).map(pt => String(pt.Nhom_PT || '').trim()).filter(Boolean)));
  const matches = groups.filter(name => assignmentGroupKey_(name) === job);
  return matches.length === 1 ? matches[0] : '';
}

// A later job-title change must not keep granting fixed PT from the old group.
// Temporary assignment keeps its separate, existing session workflow.
function assignmentFilterStaffCodes_(maNv, codes, equipmentRows) {
  const staff=getCachedSheetData_(SHEET_NAMES.DM_NV).find(row=>String(row.Ma_NV||'').trim()===String(maNv||'').trim());
  const equipment=equipmentRows||getCachedSheetData_(SHEET_NAMES.DM_PT);
  const group=assignmentStaffGroup_(staff,equipment);
  return assignmentPtCodes_(codes).filter(code=>group&&equipment.some(pt=>String(pt.Ma_PT||'').trim()===code&&assignmentGroupKey_(pt.Nhom_PT)===assignmentGroupKey_(group)));
}

function assignmentValidateSelection_(staff, codes, equipmentRows, options) {
  if (!staff || !(options && options.preserveExisting) && !isStaffAvailable_(staff)) throw new Error('Nhân viên không tồn tại, đã nghỉ việc hoặc chuyển công tác.');
  const group = assignmentStaffGroup_(staff, equipmentRows);
  if (!group) throw new Error('Chưa xác định được nhóm PT từ Chức danh của nhân viên ' + staff.Ma_NV + '. Hãy kiểm tra DM_NV.');
  if (!codes.length) throw new Error('Hãy chọn ít nhất một phương tiện.');
  codes.forEach(function(code) {
    const pt = (equipmentRows || []).find(row => String(row.Ma_PT || '').trim() === code);
    if (!pt) throw new Error('Mã PT ' + code + ' không có trong DM_PT.');
    if (!(options && options.preserveExisting) && !isEquipmentAssignable_(pt)) throw new Error('PT ' + code + ' đã thanh lý hoặc chuyển đơn vị.');
    if (assignmentGroupKey_(pt.Nhom_PT) !== assignmentGroupKey_(group)) throw new Error('PT ' + code + ' không thuộc nhóm ' + group + ' của nhân viên ' + staff.Ma_NV + '.');
  });
  return group;
}

// A grouped UI can read old rows before the administrator runs the reviewed conversion.
function assignmentGroupRows_(rows) {
  const grouped = new Map();
  (rows || []).forEach(function(row) {
    const nv = String(row.Ma_NV_Ref || '').trim();
    const key = nv || '__INVALID__' + String(row.Ma_PC || '');
    if (!grouped.has(key)) grouped.set(key, Object.assign({}, row, {Ma_NV_Ref:nv, Ma_PT_Ref:'', Ma_PC_Cu:[]}));
    const item = grouped.get(key);
    // Keep the highest old suffix per employee, preserving each group's high-water mark.
    const incoming = /^(.*?)(\d+)$/.exec(String(row.Ma_PC || '').trim());
    const current = /^(.*?)(\d+)$/.exec(String(item.Ma_PC || '').trim());
    if (incoming && current && incoming[1] === current[1] && Number(incoming[2]) > Number(current[2])) item.Ma_PC = String(row.Ma_PC).trim();
    item.Ma_PT_Ref = assignmentPtCodes_([item.Ma_PT_Ref, row.Ma_PT_Ref]).join('; ');
    item.Ma_PC_Cu.push(String(row.Ma_PC || '').trim());
  });
  return Array.from(grouped.values());
}

function assignmentAssertUniqueKeys_(rows) {
  const keys = new Set();
  (rows || []).forEach(function(row) {
    const key = String(row.Ma_PC || '').trim();
    if (!key || keys.has(key)) throw new Error('Mã PC trống hoặc trùng: ' + key + '. Hãy kiểm tra dữ liệu trước khi lưu.');
    keys.add(key);
  });
}

function assignmentRequireGroupedStorage_(rows) {
  const seen = new Set();
  (rows || []).forEach(function(row) {
    const nv = String(row.Ma_NV_Ref || '').trim();
    if (!nv || seen.has(nv)) throw new Error('Sheet phân công còn nhiều dòng cho một nhân viên. Cần xem trước và chuyển dữ liệu sang dạng gộp trước khi lưu.');
    seen.add(nv);
  });
}

function assignmentExtraValuesAgree_(rows) {
  const keys = Array.from(new Set(rows.reduce((all, row) => all.concat(Object.keys(row)), [])))
    .filter(key => !['STT','Ma_PC','Ma_NV_Ref','Ma_PT_Ref'].includes(key));
  keys.forEach(function(key) {
    const values = new Set(rows.map(row => row[key] instanceof Date ? row[key].toISOString() : String(row[key] == null ? '' : row[key])));
    if (values.size > 1) throw new Error('Các dòng của NV ' + rows[0].Ma_NV_Ref + ' khác cột ' + key + '; cần đối chiếu trước khi gộp.');
  });
}

function assignmentWriteStaffRow_(rows, nv, codes, equipmentRows, originalCode) {
  const own = rows.filter(row => String(row.Ma_NV_Ref || '').trim() === nv);
  assignmentExtraValuesAgree_(own);
  if (!own.length) {
    const code = generateMaPCBatch_([codes[0]], equipmentRows, rows)[0];
    appendRowsToSheet_(SHEET_NAMES.PHAN_CONG_PT, [{Ma_PC:code, Ma_NV_Ref:nv, Ma_PT_Ref:codes.join('; '), Ngay_Phan_Cong:new Date()}]);
    return code;
  }
  const keeper = own.find(row => String(row.Ma_PC || '').trim() === originalCode) || own[0];
  const code = String(keeper.Ma_PC || '').trim();
  const result = updateRowInSheet_(SHEET_NAMES.PHAN_CONG_PT, 'Ma_PC', code, {Ma_NV_Ref:nv, Ma_PT_Ref:codes.join('; ')});
  if (!result || !result.success) throw new Error(result && result.message || 'Không cập nhật được phân công.');
  // Delete duplicate legacy rows from bottom to top; the shared transaction restores them on failure.
  own.slice().reverse().filter(row => row !== keeper).forEach(function(row) {
    const removed = deleteRowFromSheet_(SHEET_NAMES.PHAN_CONG_PT, 'Ma_PC', row.Ma_PC);
    if (!removed || !removed.success) throw new Error('Không gộp được dòng PC ' + row.Ma_PC + '.');
  });
  return code;
}

function getAssignmentList() {
    requireManagerSession_();
  Logger.log("Code.gs: getAssignmentList called.");
  return assignmentGroupRows_(getSheetDataOptimized_(SHEET_NAMES.PHAN_CONG_PT));
}
/**
 * Lấy tất cả dữ liệu liên quan đến phân công (nhân viên, phương tiện, phân công hiện tại)
 * để cung cấp cho giao diện quản lý phân công
 */
function getAssignmentRelatedData() {
    requireManagerSession_();
  Logger.log("Code.gs: getAssignmentRelatedData called.");
  const equipmentList = getCachedSheetData_(SHEET_NAMES.DM_PT); // SỬ DỤNG CACHE
  const staffList = getCachedSheetData_(SHEET_NAMES.DM_NV);
  const assignmentList = getCachedSheetData_(SHEET_NAMES.PHAN_CONG_PT);
  
  // THÊM: Lấy danh sách nhóm PT duy nhất
  const nhomPtSet = new Set();
  equipmentList.forEach(pt => {
      const nhomPt = pt.Nhom_PT ? String(pt.Nhom_PT).trim() : '';
      if (nhomPt) nhomPtSet.add(nhomPt);
  });
  const nhomPtList = Array.from(nhomPtSet).sort();
  
  return {
    staffList: staffList,
    equipmentList: equipmentList,
    activeStaffList: staffList.filter(isStaffAvailable_),
    assignableEquipmentList: equipmentList.filter(isEquipmentAssignable_),
    assignmentList: assignmentGroupRows_(assignmentList),
    nhomPtList: nhomPtList,
    equipmentGroups: typeof equipmentGroupCatalog_ === 'function' ? equipmentGroupCatalog_() : []
  };
}

function generateMaPC(maPtRef) {
  requireManagerSession_();
  return runSheetWriteTransaction_(function() {
    return generateMaPCBatch_([maPtRef], getSheetDataOptimized_(SHEET_NAMES.DM_PT), getSheetDataOptimized_(SHEET_NAMES.PHAN_CONG_PT))[0];
  });
}

function assignmentPrefixForGroup_(group, catalog) {
  const legacy = String(ASSIGNMENT_PREFIXES[group] || '').trim();
  const groups = catalog || (typeof equipmentGroupCatalog_ === 'function' ? equipmentGroupCatalog_(true) : []);
  const found = groups.find(row => String(row.Ten_Nhom || '').trim() === group);
  if (legacy && (!found || found.Nhom_Cu)) return legacy;
  const prefix = found && String(found.Ma_Nhom || '').trim();
  if (!prefix || Object.values(ASSIGNMENT_PREFIXES).includes(prefix)) throw new Error('Không tìm thấy tiền tố phân công hợp lệ cho nhóm phương tiện: ' + group);
  return prefix;
}

// Sinh nhiều Mã PC từ cùng một snapshot để không quét lại sheet và không
// tạo trùng mã khi một lượt lưu có nhiều PT dùng chung tiền tố.
function generateMaPCBatch_(maPtRefs, equipmentRows, assignmentRows) {
  const catalog = typeof equipmentGroupCatalog_ === 'function' ? equipmentGroupCatalog_(true) : [];
  const equipmentByMaPt = {};
  (equipmentRows || []).forEach(function(pt) {
    equipmentByMaPt[String(pt.Ma_PT || '').trim()] = pt;
  });
  const groupPrefixes = {};
  (maPtRefs || []).forEach(function(code) {
    const equipment = equipmentByMaPt[String(code || '').trim()];
    if (!equipment) throw new Error('Không tìm thấy phương tiện với Mã PT: ' + code + ' để tạo Mã PC.');
    const group = String(equipment.Nhom_PT || '').trim();
    if (!groupPrefixes[group]) groupPrefixes[group] = assignmentPrefixForGroup_(group, catalog);
  });
  const prefixes = Array.from(new Set(Object.values(ASSIGNMENT_PREFIXES).concat(Object.values(groupPrefixes), catalog.filter(g => !g.Nhom_Cu).map(g => String(g.Ma_Nhom || '').trim()).filter(Boolean)))).sort((a,b) => b.length-a.length);
  const usedCodes = new Set((assignmentRows || []).map(row => String(row.Ma_PC || '').trim()));
  const maxByPrefix = {};
  prefixes.forEach(function(prefix) { maxByPrefix[prefix] = 0; });
  (assignmentRows || []).forEach(function(row) {
    const code = String(row.Ma_PC || '').trim();
    const owner = equipmentByMaPt[assignmentPtCodes_(row.Ma_PT_Ref)[0]];
    const ownerPrefix = owner ? assignmentPrefixForGroup_(String(owner.Nhom_PT || '').trim(), catalog) : '';
    const prefix = ownerPrefix
      ? (code.indexOf(ownerPrefix) === 0 && /^\d+$/.test(code.substring(ownerPrefix.length)) ? ownerPrefix : '')
      : prefixes.find(function(item) { return code.indexOf(item) === 0 && /^\d+$/.test(code.substring(item.length)); });
    if (!prefix) return;
    const sequence = parseInt(code.substring(prefix.length), 10);
    if (!isNaN(sequence) && sequence > maxByPrefix[prefix]) maxByPrefix[prefix] = sequence;
  });
  return (maPtRefs || []).map(function(maPtValue) {
    const maPt = String(maPtValue || '').trim();
    const equipment = equipmentByMaPt[maPt];
    if (!equipment) throw new Error('Không tìm thấy phương tiện với Mã PT: ' + maPt + ' để tạo Mã PC.');
    const group = String(equipment.Nhom_PT || '').trim();
    const prefix = groupPrefixes[group];
    if (!prefix) throw new Error('Không tìm thấy tiền tố phân công cho nhóm phương tiện: ' + group);
    let result;
    do { maxByPrefix[prefix] = (maxByPrefix[prefix] || 0) + 1; result = prefix + String(maxByPrefix[prefix]).padStart(3, '0'); } while (usedCodes.has(result));
    usedCodes.add(result);
    return result;
  });
}

function addAssignment(assignmentData) {
  requireManagerSession_();
  assertMasterDataWriteReady_([SHEET_NAMES.DM_NV, SHEET_NAMES.DM_PT, SHEET_NAMES.PHAN_CONG_PT]);
  assignmentData = assignmentData || {};
  const nv = String(assignmentData.Ma_NV_Ref || '').trim();
  try {
    return runSheetWriteTransaction_(function() {
      const rows = getSheetDataOptimized_(SHEET_NAMES.PHAN_CONG_PT);
      assignmentAssertUniqueKeys_(rows);
      assignmentRequireGroupedStorage_(rows);
      const equipment = getSheetDataOptimized_(SHEET_NAMES.DM_PT);
      const staff = getSheetDataOptimized_(SHEET_NAMES.DM_NV).find(row => String(row.Ma_NV || '').trim() === nv);
      const requested = assignmentPtCodes_(assignmentData.Ma_PT_Ref);
      assignmentValidateSelection_(staff, requested, equipment);
      const existing = assignmentPtCodes_(rows.filter(row => String(row.Ma_NV_Ref || '').trim() === nv).map(row => row.Ma_PT_Ref));
      const merged = assignmentPtCodes_(existing.concat(requested));
      assignmentValidateSelection_(staff, merged, equipment);
      if (merged.length === existing.length) return {success:false, message:'Tất cả PT đã chọn đã được phân công cho nhân viên này.'};
      const code = assignmentWriteStaffRow_(rows, nv, merged, equipment);
      logAuditActionToSheet_('CREATE', SHEET_NAMES.PHAN_CONG_PT, code, 'NV: ' + nv + '; PT: ' + merged.join('; '));
      return {success:true, message:'Đã lưu phân công của NV ' + nv + ': ' + merged.length + ' PT trên một dòng.', maPc:code};
    });
  } catch (error) { return {success:false, message:'Chưa lưu phân công: ' + error.message}; }
}

function updateAssignment(maPc, updateData) {
  requireManagerSession_();
  assertMasterDataWriteReady_([SHEET_NAMES.DM_NV, SHEET_NAMES.DM_PT, SHEET_NAMES.PHAN_CONG_PT]);
  updateData = updateData || {};
  try {
    if (!Array.isArray(updateData.Ma_PT_Ref)) throw new Error('Biểu mẫu phân công cũ. Hãy tải lại app trước khi sửa danh sách PT.');
    return runSheetWriteTransaction_(function() {
      const rows = getSheetDataOptimized_(SHEET_NAMES.PHAN_CONG_PT);
      assignmentAssertUniqueKeys_(rows);
      assignmentRequireGroupedStorage_(rows);
      const current = rows.find(row => String(row.Ma_PC || '').trim() === String(maPc || '').trim());
      if (!current) throw new Error('Mã PC không còn tồn tại. Hãy tải lại danh sách.');
      const nv = String(updateData.Ma_NV_Ref || '').trim();
      if (nv !== String(current.Ma_NV_Ref || '').trim()) throw new Error('Mã NV của phân công đã có được giữ cố định. Hãy tạo phân công riêng cho nhân viên khác.');
      const equipment = getSheetDataOptimized_(SHEET_NAMES.DM_PT);
      const staff = getSheetDataOptimized_(SHEET_NAMES.DM_NV).find(row => String(row.Ma_NV || '').trim() === nv);
      const codes = assignmentPtCodes_(updateData.Ma_PT_Ref);
      assignmentValidateSelection_(staff, codes, equipment);
      const code = assignmentWriteStaffRow_(rows, nv, codes, equipment, String(maPc).trim());
      logAuditActionToSheet_('UPDATE', SHEET_NAMES.PHAN_CONG_PT, code, 'NV: ' + nv + '; PT: ' + codes.join('; '));
      return {success:true, message:'Đã cập nhật danh sách ' + codes.length + ' PT của nhân viên ' + nv + '.'};
    });
  } catch (error) { return {success:false, message:'Chưa cập nhật phân công: ' + error.message}; }
}

function deleteAssignment(maPc, expectedScope) {
  requireManagerSession_();
  try {
    return runSheetWriteTransaction_(function() {
      const rows = getSheetDataOptimized_(SHEET_NAMES.PHAN_CONG_PT);
      assignmentAssertUniqueKeys_(rows);
      const current = rows.find(row => String(row.Ma_PC || '').trim() === String(maPc || '').trim());
      if (!current) throw new Error('Mã PC không còn tồn tại.');
      const own = rows.filter(row => String(row.Ma_NV_Ref || '').trim() === String(current.Ma_NV_Ref || '').trim());
      const actualCodes=assignmentPtCodes_(own.map(row=>row.Ma_PT_Ref)).sort();
      if(!expectedScope||String(expectedScope.Ma_NV_Ref||'').trim()!==String(current.Ma_NV_Ref||'').trim()||!Array.isArray(expectedScope.Ma_PT_Ref)||assignmentPtCodes_(expectedScope.Ma_PT_Ref).sort().join(';')!==actualCodes.join(';'))throw new Error('Phạm vi xóa đã thay đổi hoặc biểu mẫu cũ. Hãy tải lại và xác nhận đầy đủ danh sách PT.');
      own.slice().reverse().forEach(function(row) {
        const result = deleteRowFromSheet_(SHEET_NAMES.PHAN_CONG_PT, 'Ma_PC', row.Ma_PC);
        if (!result || !result.success) throw new Error('Không xóa được PC ' + row.Ma_PC + '.');
      });
      logAuditActionToSheet_('DELETE', SHEET_NAMES.PHAN_CONG_PT, String(maPc).trim(), 'NV: ' + current.Ma_NV_Ref + '; toàn bộ PT: ' + assignmentPtCodes_(own.map(row => row.Ma_PT_Ref)).join('; '));
      return {success:true, message:'Đã xóa toàn bộ phân công của nhân viên ' + current.Ma_NV_Ref + '.'};
    });
  } catch (error) { return {success:false, message:'Chưa xóa phân công: ' + error.message}; }
}

// Shared import path: validate each input row in full, merge accepted PT into one staff row.
function assignmentImportRows_(inputRows, userSession) {
  let imported = 0;
  const errors = [];
  try {
    runSheetWriteTransaction_(function() {
      const rows = getSheetDataOptimized_(SHEET_NAMES.PHAN_CONG_PT);
      assignmentAssertUniqueKeys_(rows);
      assignmentRequireGroupedStorage_(rows);
      const equipment = getSheetDataOptimized_(SHEET_NAMES.DM_PT);
      const people = getSheetDataOptimized_(SHEET_NAMES.DM_NV);
      const pending = new Map();
      (inputRows || []).forEach(function(input, index) {
        const nv = String(input && input.maNvRef || '').trim();
        try {
          const codes = assignmentPtCodes_(input && input.maPtRef);
          const staff = people.find(row => String(row.Ma_NV || '').trim() === nv);
          assignmentValidateSelection_(staff, codes, equipment);
          const existing = pending.has(nv) ? pending.get(nv).codes : assignmentPtCodes_(rows.filter(row => String(row.Ma_NV_Ref || '').trim() === nv).map(row => row.Ma_PT_Ref));
          const merged = assignmentPtCodes_(existing.concat(codes));
          assignmentValidateSelection_(staff, merged, equipment);
          if (merged.length === existing.length) throw new Error('Các PT đã được phân công cho nhân viên này.');
          pending.set(nv, {codes:merged});
          imported++;
        } catch (error) { errors.push({row:index + 2, ma:nv + '|' + String(input && input.maPtRef || ''), reason:error.message}); }
      });
      let latest = rows;
      pending.forEach(function(item, nv) {
        assignmentWriteStaffRow_(latest, nv, item.codes, equipment);
        latest = getSheetDataOptimized_(SHEET_NAMES.PHAN_CONG_PT);
      });
      if (imported) logAuditActionToSheet_('IMPORT', SHEET_NAMES.PHAN_CONG_PT, String(imported), 'Gộp theo nhân viên; người ghi: ' + userSession.maNv);
    });
  } catch (error) {
    imported = 0;
    errors.push({row:0, ma:'', reason:'Không ghi dữ liệu; giao dịch bị hoàn tác: ' + error.message});
  }
  return {success:imported > 0, imported:imported, errors:errors, message:'Đã nhập ' + imported + ' dòng hợp lệ và gộp theo nhân viên; ' + errors.length + ' dòng cần kiểm tra.'};
}

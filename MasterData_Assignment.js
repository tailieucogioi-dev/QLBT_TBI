function getAssignmentList() {
    requireManagerSession_();
  Logger.log("Code.gs: getAssignmentList called.");
  return getSheetDataOptimized_(SHEET_NAMES.PHAN_CONG_PT);
}
/**
 * Lấy tất cả dữ liệu liên quan đến phân công (nhân viên, phương tiện, phân công hiện tại)
 * để cung cấp cho giao diện quản lý phân công
 */
function getAssignmentRelatedData() {
    requireManagerSession_();
  ensureLifecycleColumns_();
  Logger.log("Code.gs: getAssignmentRelatedData called.");
  const equipmentList = getCachedSheetData_(SHEET_NAMES.DM_PT); // SỬ DỤNG CACHE
  
  // THÊM: Lấy danh sách nhóm PT duy nhất
  const nhomPtSet = new Set();
  equipmentList.forEach(pt => {
      const nhomPt = pt.Nhom_PT ? String(pt.Nhom_PT).trim() : '';
      if (nhomPt) nhomPtSet.add(nhomPt);
  });
  const nhomPtList = Array.from(nhomPtSet).sort();
  
  return {
    staffList: getCachedSheetData_(SHEET_NAMES.DM_NV),
    equipmentList: getCachedSheetData_(SHEET_NAMES.DM_PT),
    activeStaffList: getCachedSheetData_(SHEET_NAMES.DM_NV).filter(isStaffAvailable_),
    assignableEquipmentList: getCachedSheetData_(SHEET_NAMES.DM_PT).filter(isEquipmentAssignable_),
    assignmentList: getCachedSheetData_(SHEET_NAMES.PHAN_CONG_PT), // SỬ DỤNG CACHE
    nhomPtList: getUniqueNhomPtList()
  };
}

function generateMaPC(maPtRef) {
    requireManagerSession_();
  const ss = SpreadsheetApp.openById(SPREADSHEET_ID);
  
  const dmPtData = getCachedSheetData_(SHEET_NAMES.DM_PT); // SỬ DỤNG CACHE
  const phuongTien = dmPtData.find(pt => String(pt.Ma_PT).trim() === String(maPtRef).trim());

  if (!phuongTien) {
    Logger.log(`Code.gs: generateMaPC failed, PT '${maPtRef}' not found.`);
    throw new Error(`Không tìm thấy phương tiện với Mã PT: ${maPtRef} để tạo Mã PC.`);
  }

  const nhomPt = phuongTien.Nhom_PT ? String(phuongTien.Nhom_PT).trim() : '';
  const prefix = ASSIGNMENT_PREFIXES[nhomPt];

  if (!prefix) {
    Logger.log(`Code.gs: generateMaPC failed, no prefix for Nhom_PT: '${nhomPt}'.`);
    throw new Error(`Không tìm thấy tiền tố phân công cho nhóm phương tiện: ${nhomPt}`);
  }

  const pcPtData = getSheetDataOptimized_(SHEET_NAMES.PHAN_CONG_PT);

  let maxSequence = 0;
  for (const pc of pcPtData) {
    const maPcValue = pc.Ma_PC ? String(pc.Ma_PC).trim() : '';
    if (maPcValue && maPcValue.startsWith(prefix)) { 
      const sequenceStr = maPcValue.substring(prefix.length);
      const sequenceNum = parseInt(sequenceStr);
      if (!isNaN(sequenceNum) && sequenceNum > maxSequence) {
        maxSequence = sequenceNum;
      }
    }
  }

  const nextSequence = String(maxSequence + 1).padStart(3, '0');
  const newMaPC = `${prefix}${nextSequence}`;
  Logger.log(`Code.gs: Generated Ma_PC: '${newMaPC}' for PT '${maPtRef}'.`);
  return newMaPC;
}

function addAssignment(assignmentData) {
    requireManagerSession_();
    ensureLifecycleColumns_();
    const maNvRef = assignmentData.Ma_NV_Ref ? String(assignmentData.Ma_NV_Ref).trim() : '';
    const maPtRefs = Array.isArray(assignmentData.Ma_PT_Ref) ? assignmentData.Ma_PT_Ref : [assignmentData.Ma_PT_Ref];

    if (!maNvRef || maPtRefs.length === 0) {
        return { success: false, message: 'Vui lòng điền đầy đủ Mã NV và Mã PT.' };
    }

    const existingAssignments = getCachedSheetData_(SHEET_NAMES.PHAN_CONG_PT);
    const staff = getCachedSheetData_(SHEET_NAMES.DM_NV).find(function(nv) {
        return String(nv.Ma_NV || '').trim() === maNvRef;
    });
    if (!staff || !isStaffAvailable_(staff)) {
        return { success: false, message: 'Không thể phân công cho nhân viên đã nghỉ việc hoặc chuyển công tác.' };
    }
    const equipmentByMaPt = {};
    getCachedSheetData_(SHEET_NAMES.DM_PT).forEach(function(pt) {
        equipmentByMaPt[String(pt.Ma_PT || '').trim()] = pt;
    });
    const rowsToAdd = [];
    let skippedUnavailable = 0;
    let successCount = 0;

    for (const maPtRef of maPtRefs) {
        const maPtRefTrimmed = String(maPtRef).trim();
        const equipment = equipmentByMaPt[maPtRefTrimmed];
        if (!equipment || !isEquipmentAssignable_(equipment)) {
            Logger.log(`Code.gs: Add assignment skipped, PT '${maPtRefTrimmed}' is not assignable.`);
            skippedUnavailable++;
            continue;
        }
        
        const alreadyAssigned = existingAssignments.some(pc => 
            (pc.Ma_NV_Ref ? String(pc.Ma_NV_Ref).trim() : '') === maNvRef && 
            (pc.Ma_PT_Ref ? String(pc.Ma_PT_Ref).trim() : '') === maPtRefTrimmed
        );
        
        if (alreadyAssigned) {
            Logger.log(`Code.gs: Add assignment failed, '${maNvRef}' already assigned to '${maPtRefTrimmed}'.`);
            continue; //  Bỏ qua PT đã được phân công
        }

        try {
            const newMaPC = generateMaPC(maPtRefTrimmed);
            rowsToAdd.push({
                Ma_PC: newMaPC,
                Ma_NV_Ref: maNvRef,
                Ma_PT_Ref: maPtRefTrimmed,
                Ngay_Phan_Cong: new Date()
            });
            successCount++;
        } catch (e) {
            Logger.log(`Code.gs: Lỗi khi tạo Mã PC cho PT ${maPtRefTrimmed}: ${e.message}`);
            // Tiếp tục với các PT khác
        }
    }
    
    if (rowsToAdd.length > 0) {
        const ss = SpreadsheetApp.openById(SPREADSHEET_ID);
        const sheet = ss.getSheetByName(SHEET_NAMES.PHAN_CONG_PT);
        const headers = getSheetHeaders_(SHEET_NAMES.PHAN_CONG_PT);
        
        rowsToAdd.forEach(rowData => {
            appendRowToSheet_(SHEET_NAMES.PHAN_CONG_PT, rowData);
        });
        // THÊM AUDIT LOG: TẠO
        const maPtList = rowsToAdd.map(r => r.Ma_PT_Ref).join(', ');
        logAuditActionToSheet_('CREATE', SHEET_NAMES.PHAN_CONG_PT, assignmentData.Ma_NV_Ref, `PTs: ${maPtList}`);

        clearAssignmentCache_(); // BUỘC XÓA CACHE SAU KHI GHI
        return { success: true, message: `Thêm thành công ${successCount} phân công.` };
    } else if (skippedUnavailable > 0 && skippedUnavailable === maPtRefs.length) {
        return { success: false, message: 'Tất cả PT đã chọn không thể phân công vì đã thanh lý/chuyển đơn vị hoặc không tồn tại.' };
    } else if (successCount === 0 && maPtRefs.length > 0) {
        return { success: false, message: 'Tất cả PT đã chọn đã được phân công cho nhân viên này.' };
    } else {
        return { success: false, message: 'Không có phân công nào được thêm.' };
    }
}
function updateAssignment(maPc, updateData) {
    requireManagerSession_();
    ensureLifecycleColumns_();
    const maPcTrimmed = String(maPc).trim();
    const maNvRef = updateData.Ma_NV_Ref ? String(updateData.Ma_NV_Ref).trim() : '';
    const maPtRef = updateData.Ma_PT_Ref ? String(updateData.Ma_PT_Ref).trim() : '';
    const staff = getCachedSheetData_(SHEET_NAMES.DM_NV).find(function(nv) {
        return String(nv.Ma_NV || '').trim() === maNvRef;
    });
    if (!staff || !isStaffAvailable_(staff)) {
        return { success: false, message: 'Không thể phân công cho nhân viên đã nghỉ việc hoặc chuyển công tác.' };
    }
    const equipment = getCachedSheetData_(SHEET_NAMES.DM_PT).find(function(pt) {
        return String(pt.Ma_PT || '').trim() === maPtRef;
    });
    if (!equipment || !isEquipmentAssignable_(equipment)) {
        return { success: false, message: 'Không thể phân công phương tiện đã thanh lý/chuyển đơn vị.' };
    }
    if (updateData.Ngay_Phan_Cong) updateData.Ngay_Phan_Cong = new Date(updateData.Ngay_Phan_Cong);
    if (updateData.Ngay_Ket_Thuc_Phan_Cong) updateData.Ngay_Ket_Thuc_Phan_Cong = new Date(updateData.Ngay_Ket_Thuc_Phan_Cong);
    const result = updateRowInSheet_(SHEET_NAMES.PHAN_CONG_PT, 'Ma_PC', maPcTrimmed, updateData);
    
    if (result.success) {
        logAuditActionToSheet_('UPDATE', SHEET_NAMES.PHAN_CONG_PT, maPcTrimmed, `Ngay_KT: ${updateData.Ngay_Ket_Thuc_Phan_Cong || 'N/A'}`);  // THÊM AUDIT LOG: CẬP NHẬT
        clearAssignmentCache_(); // BUỘC XÓA CACHE SAU KHI GHI
        Logger.log(`Code.gs: Updated assignment '${maPcTrimmed}'.`);
    } else {
        Logger.log(`Code.gs: Failed to update assignment '${maPcTrimmed}': ${result.message}`);
    }
    return result;
}
function deleteAssignment(maPc) {
    requireManagerSession_();
    const maPcTrimmed = maPc ? String(maPc).trim() : '';
    if (!maPcTrimmed) {
        return { success: false, message: 'Mã Phân công không hợp lệ để xóa.' };
    }
    try {
        const result = deleteRowFromSheet_(SHEET_NAMES.PHAN_CONG_PT, 'Ma_PC', maPcTrimmed);
        if (result.success) {
            logAuditActionToSheet_('DELETE', SHEET_NAMES.PHAN_CONG_PT, maPcTrimmed); // THÊM AUDIT LOG: XÓA
            clearAssignmentCache_(); // BUỘC XÓA CACHE SAU KHI GHI
            Logger.log(`Code.gs: Deleted assignment '${maPcTrimmed}'.`);
        } else {
            Logger.log(`Code.gs: Failed to delete assignment '${maPcTrimmed}': ${result.message}`);
        }
        return result;
    } catch (e) {
        Logger.log(`Code.gs: Lỗi khi xóa phân công '${maPcTrimmed}': ${e.message}`);
        return { success: false, message: 'Lỗi khi xóa phân công: ' + e.message };
    }
}

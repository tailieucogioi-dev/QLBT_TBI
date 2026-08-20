/**
 * Thêm một nhân viên mới vào danh mục.
 * Đã tích hợp Validation và Audit Log.
 * @param {object} staffData Dữ liệu nhân viên mới.
 * @returns {object} Kết quả thành công/thất bại.
 */
function addStaff(staffData) {
    requireManagerSession_();
    ensureLifecycleColumns_();
    const maNv = String(staffData.Ma_NV).trim();
    
    // 1. VALIDATION (Mục 1.3)
    if (!maNv || maNv.length > 10) {
        return { success: false, message: 'Lỗi: Mã NV không hợp lệ (tối đa 10 ký tự).' };
    }
    const existingStaff = getCachedSheetData_(SHEET_NAMES.DM_NV).find(nv => String(nv.Ma_NV).trim() === maNv);
    if (existingStaff) {
        Logger.log(`Code.gs: Add staff failed, Ma_NV '${maNv}' already exists.`);
        return { success: false, message: 'Mã Nhân viên đã tồn tại.' };
    }
    try {
        const rowToAdd = {
            Ma_NV: maNv,
            Ten_NV: String(staffData.Ten_NV).trim(),
            Vai_Tro: String(staffData.Vai_Tro).trim(),
            Chuc_Danh: String(staffData.Chuc_Danh).trim(),
            Trang_Thai: String(staffData.Trang_Thai || STAFF_STATUS_ACTIVE).trim()
        };
        appendRowToSheet_(SHEET_NAMES.DM_NV, rowToAdd);
        clearStaticCacheForSheet_(SHEET_NAMES.DM_NV);
        
        // 2. AUDIT LOG (Mục 1.4)
        logAuditActionToSheet_('CREATE', SHEET_NAMES.DM_NV, maNv, `Ten_NV: ${rowToAdd.Ten_NV}, Vai_Tro: ${rowToAdd.Vai_Tro}`);
        
        Logger.log(`Code.gs: Added staff '${maNv}'.`);
        return { success: true, message: 'Thêm nhân viên thành công.' };
    } catch (e) {
        Logger.log(`Code.gs: Lỗi khi thêm nhân viên: ${e.message}`);
        return { success: false, message: 'Lỗi khi thêm nhân viên: ' + e.message };
    }
}
/**
 * Cập nhật thông tin của một nhân viên hiện có.
 * Đã tích hợp Validation và Audit Log.
 * @param {string} maNv Mã Nhân viên cần cập nhật.
 * @param {object} updateData Dữ liệu cần cập nhật.
 * @returns {object} Kết quả thành công/thất bại.
 */
function updateStaff(maNv, updateData) {
    requireManagerSession_();
    ensureLifecycleColumns_();
    const maNvTrimmed = String(maNv).trim();
    
    // 1. VALIDATION (Mục 1.3)
    if (!updateData.Ten_NV || String(updateData.Ten_NV).trim().length < 2) {
        return { success: false, message: 'Lỗi: Tên NV không được để trống.' };
    }
    if (!updateData.Vai_Tro || String(updateData.Vai_Tro).trim() === '') {
        return { success: false, message: 'Lỗi: Vai trò không được để trống.' };
    }
    
    const trimmedUpdateData = {
        Ten_NV: String(updateData.Ten_NV).trim(),
        Vai_Tro: String(updateData.Vai_Tro).trim(),
        Chuc_Danh: String(updateData.Chuc_Danh).trim(),
        Trang_Thai: String(updateData.Trang_Thai || STAFF_STATUS_ACTIVE).trim()
    };
    const result = updateRowInSheet_(SHEET_NAMES.DM_NV, 'Ma_NV', maNvTrimmed, trimmedUpdateData);
    if (result.success) {
        clearStaticCacheForSheet_(SHEET_NAMES.DM_NV);
        
        // 2. AUDIT LOG (Mục 1.4)
        logAuditActionToSheet_('UPDATE', SHEET_NAMES.DM_NV, maNvTrimmed, `Vai_Tro: ${trimmedUpdateData.Vai_Tro}`);
        
        Logger.log(`Code.gs: Updated staff '${maNvTrimmed}'.`);
    } else {
        Logger.log(`Code.gs: Failed to update staff '${maNvTrimmed}': ${result.message}`);
    }
    return result;
}
/**
 * Kiểm tra xem một mã nhân viên (Ma_NV) có đang được tham chiếu
 * trong sheet NK_SC, LS_GH, LS_CV_SC hay PHAN_CONG_PT không.
 * @param {string} maNv Giá trị Ma_NV cần kiểm tra.
 * @returns {boolean} True nếu đang được tham chiếu, False nếu không.
 */
function isStaffReferenced_(maNv) {
  const maNvTrimmed = String(maNv).trim();
  const nkScData = getSheetDataOptimized_(SHEET_NAMES.NK_SC);
  for (const nk of nkScData) {
    if (String(nk.Nguoi_BC_Ref).trim() === maNvTrimmed) {
      Logger.log(`Code.gs: Ma_NV '${maNvTrimmed}' đang được tham chiếu trong NK_SC (Nguoi_BC_Ref: ${nk.Ma_NK}).`);
      return true;
    }
  }

  const lsGhData = getSheetDataOptimized_(SHEET_NAMES.LS_GH);
  for (const ls of lsGhData) {
    if (String(ls.Nguoi_Ghi_Nhan_Ref).trim() === maNvTrimmed) {
      Logger.log(`Code.gs: Ma_NV '${maNvTrimmed}' đang được tham chiếu trong LS_GH (Ma_LSGH: ${ls.Ma_LSGH}).`);
      return true;
    }
  }

  const lsCvScData = getSheetDataOptimized_(SHEET_NAMES.LS_CV_SC);
  for (const lscv of lsCvScData) {
    if (String(lscv.Nguoi_Ghi_Nhan_Ref).trim() === maNvTrimmed) {
      Logger.log(`Code.gs: Ma_NV '${maNvTrimmed}' đang được tham chiếu trong LS_CV_SC (Ma_LS_CV: ${lscv.Ma_LS_CV}).`);
      return true;
    }
  }

  const pcPtData = getSheetDataOptimized_(SHEET_NAMES.PHAN_CONG_PT);
  for (const pc of pcPtData) {
    if (String(pc.Ma_NV_Ref).trim() === maNvTrimmed) {
      Logger.log(`Code.gs: Ma_NV '${maNvTrimmed}' đang được tham chiếu trong PHAN_CONG_PT (Ma_PC: ${pc.Ma_PC}).`);
      return true;
    }
  }

  Logger.log(`Code.gs: Ma_NV '${maNvTrimmed}' không được tham chiếu.`);
  return false;
}
/**
 * Xóa một nhân viên khỏi danh mục.
 * Kiểm tra ràng buộc tham chiếu trước khi xóa.
 * @param {string} maNv Mã Nhân viên cần xóa.
 * @returns {object} Kết quả thành công/thất bại.
 */
function deleteStaff(maNv) {
    requireManagerSession_();
    const maNvTrimmed = String(maNv).trim();
    if (isStaffReferenced_(maNvTrimmed)) {
        Logger.log(`Code.gs: Attempted to delete Ma_NV '${maNvTrimmed}' but it is referenced.`);
        return { success: false, message: 'Không thể xóa nhân viên này vì họ đang được sử dụng trong Nhật ký sửa chữa, Lịch sử gia hạn, Lịch sử công việc hoặc Phân công phương tiện.' };
    }
    try {
        const result = deleteRowFromSheet_(SHEET_NAMES.DM_NV, 'Ma_NV', maNvTrimmed);
         if (result.success) {
            clearStaticCacheForSheet_(SHEET_NAMES.DM_NV);
            
            // 2. AUDIT LOG (M?c 1.4)
            logAuditActionToSheet_('DELETE', SHEET_NAMES.DM_NV, maNvTrimmed);
            
            Logger.log(`Code.gs: Deleted staff '${maNvTrimmed}'.`);
        } else {
           Logger.log(`Code.gs: Failed to delete staff '${maNvTrimmed}': ${result.message}`);
        }
        return result;
    } catch (e) {
        Logger.log(`Code.gs: Lỗi khi xóa nhân viên '${maNvTrimmed}': ${e.message}`);
        return { success: false, message: 'Lỗi khi xóa nhân viên: ' + e.message };
    }
}

/**
 * Lấy danh sách nhân viên từ DM_NV.
 */
function getStaffList() {
    requireManagerSession_();
    ensureLifecycleColumns_();
    return getCachedSheetData_(SHEET_NAMES.DM_NV);
}

function getInactiveStaffReportData() {
    requireManagerSession_();
    ensureLifecycleColumns_();
    return getCachedSheetData_(SHEET_NAMES.DM_NV).filter(function(staff) {
        return !isStaffAvailable_(staff);
    }).map(function(staff, index) {
        return {
            STT: index + 1,
            Ma_NV: staff.Ma_NV || '',
            Ten_NV: staff.Ten_NV || '',
            Vai_Tro: staff.Vai_Tro || '',
            Chuc_Danh: staff.Chuc_Danh || '',
            Trang_Thai: getStaffStatus_(staff)
        };
    });
}

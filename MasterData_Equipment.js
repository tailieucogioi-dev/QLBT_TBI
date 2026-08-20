function getEquipmentList() {
    requireManagerSession_();
  ensureLifecycleColumns_();
  Logger.log("Code.gs: getEquipmentList called.");
  return getCachedSheetData_(SHEET_NAMES.DM_PT); // SỬ DỤNG CACHE
}
/**
 * Thêm một phương tiện mới vào danh mục.
 * Đã tích hợp Validation và Audit Log.
 * @param {object} equipmentData Dữ liệu phương tiện mới.
 * @returns {object} Kết quả thành công/thất bại.
 */
function addEquipment(equipmentData) {
    requireManagerSession_();
    ensureLifecycleColumns_();
    const maPt = String(equipmentData.Ma_PT).trim();
    
    // 1. VALIDATION (Mục 1.3)
    if (!maPt || maPt.length > 10) {
        return { success: false, message: 'Lỗi: Mã PT không hợp lệ (tối đa 10 ký tự).' };
    }
    const existingEquipment = getCachedSheetData_(SHEET_NAMES.DM_PT).find(pt => String(pt.Ma_PT).trim() === maPt);
    if (existingEquipment) {
        Logger.log(`Code.gs: Add equipment failed, Ma_PT '${maPt}' already exists.`);
        return { success: false, message: 'Mã Phương tiện đã tồn tại.' };
    }
    
    if (equipmentData.Nam_SX) {
      equipmentData.Nam_SX = parseInt(equipmentData.Nam_SX);
    }
    if (equipmentData.Nam_Su_Dung) {
      equipmentData.Nam_Su_Dung = parseInt(equipmentData.Nam_Su_Dung);
    }
    try {
        const rowToAdd = {
            Ma_PT: maPt,
            Ten_PT: String(equipmentData.Ten_PT).trim(),
            Nhom_PT: String(equipmentData.Nhom_PT).trim(),
            Model: String(equipmentData.Model).trim(),
            So_Seri: String(equipmentData.So_Seri).trim(),
            Nam_SX: equipmentData.Nam_SX || '',
            Nam_Su_Dung: equipmentData.Nam_Su_Dung || '',
            Trang_thai: String(equipmentData.Trang_thai).trim(),
            Trang_thai_Truoc_SC: ''
        };
        appendRowToSheet_(SHEET_NAMES.DM_PT, rowToAdd);
        clearStaticCacheForSheet_(SHEET_NAMES.DM_PT);
        
        // 2. AUDIT LOG (Mục 1.4)
        logAuditActionToSheet_('CREATE', SHEET_NAMES.DM_PT, maPt, `Ten_PT: ${rowToAdd.Ten_PT}`);
        
        Logger.log(`Code.gs: Added equipment '${maPt}'.`);
        return { success: true, message: 'Thêm phương tiện thành công.' };
    } catch (e) {
        Logger.log(`Code.gs: Lỗi khi thêm phương tiện: ${e.message}`);
        return { success: false, message: 'Lỗi khi thêm phương tiện: ' + e.message };
    }
}
/**
 * Cập nhật thông tin của một phương tiện hiện có.
 * Đã tích hợp Validation và Audit Log.
 * @param {string} maPt Mã Phương tiện cần cập nhật.
 * @param {object} updateData Dữ liệu cần cập nhật.
 * @returns {object} Kết quả thành công/thất bại.
 */
function updateEquipment(maPt, updateData) {
    requireManagerSession_();
    ensureLifecycleColumns_();
    const maPtTrimmed = String(maPt).trim();
    
    // 1. VALIDATION (Mục 1.3)
    if (!updateData.Ten_PT || String(updateData.Ten_PT).trim().length < 2) {
        return { success: false, message: 'Lỗi: Tên PT không được để trống.' };
    }
    
    if (updateData.Nam_SX) {
      updateData.Nam_SX = parseInt(updateData.Nam_SX);
    }
    if (updateData.Nam_Su_Dung) {
      updateData.Nam_Su_Dung = parseInt(updateData.Nam_Su_Dung);
    }
    const trimmedUpdateData = {
        Ten_PT: String(updateData.Ten_PT).trim(),
        Nhom_PT: String(updateData.Nhom_PT).trim(),
        Model: String(updateData.Model).trim(),
        So_Seri: String(updateData.So_Seri).trim(),
        Nam_SX: updateData.Nam_SX || '',
        Nam_Su_Dung: updateData.Nam_Su_Dung || '',
        Trang_thai: String(updateData.Trang_thai).trim()
    };
    const result = updateRowInSheet_(SHEET_NAMES.DM_PT, 'Ma_PT', maPtTrimmed, trimmedUpdateData);
    if (result.success) {
        clearStaticCacheForSheet_(SHEET_NAMES.DM_PT);
        
        // 2. AUDIT LOG (Mục 1.4)
        logAuditActionToSheet_('UPDATE', SHEET_NAMES.DM_PT, maPtTrimmed, `Trang_thai: ${trimmedUpdateData.Trang_thai}`);
                
        Logger.log(`Code.gs: Updated equipment '${maPtTrimmed}'.`);
    } else {
        Logger.log(`Code.gs: Failed to update equipment '${maPtTrimmed}': ${result.message}`);
    }
    return result;
}
/**
 * Kiểm tra xem một mã phương tiện (Ma_PT) có đang được tham chiếu
 * trong sheet NK_SC hay PHAN_CONG_PT không.
 * @param {string} maPt Giá trị Ma_PT cần kiểm tra.
 * @returns {boolean} True nếu đang được tham chiếu, False nếu không.
 */
function isEquipmentReferenced_(maPt) {
  const maPtTrimmed = String(maPt).trim();
  const nkScData = getSheetDataOptimized_(SHEET_NAMES.NK_SC);
  for (const nk of nkScData) {
    if (String(nk.Ma_PT_Ref).trim() === maPtTrimmed) {
      Logger.log(`Code.gs: Ma_PT '${maPtTrimmed}' đang được tham chiếu trong NK_SC (Ma_NK: ${nk.Ma_NK}).`);
      return true;
    }
  }

  const pcPtData = getSheetDataOptimized_(SHEET_NAMES.PHAN_CONG_PT);
  for (const pc of pcPtData) {
    if (String(pc.Ma_PT_Ref).trim() === maPtTrimmed) {
      Logger.log(`Code.gs: Ma_PT '${maPtTrimmed}' đang được tham chiếu trong PHAN_CONG_PT (Ma_PC: ${pc.Ma_PC}).`);
      return true;
    }
  }

  Logger.log(`Code.gs: Ma_PT '${maPtTrimmed}' không được tham chiếu.`);
  return false;
}
/**
 * Xóa một phương tiện khỏi danh mục.
 * Kiểm tra ràng buộc tham chiếu trước khi xóa.
 * @param {string} maPt Mã Phương tiện cần xóa.
 * @returns {object} Kết quả thành công/thất bại.
 */
function deleteEquipment(maPt) {
    requireManagerSession_();
    const maPtTrimmed = String(maPt).trim();
    if (isEquipmentReferenced_(maPtTrimmed)) {
        Logger.log(`Code.gs: Attempted to delete Ma_PT '${maPtTrimmed}' but it is referenced.`);
        return { success: false, message: 'Không thể xóa phương tiện này vì nó đang được sử dụng trong Nhật ký sửa chữa hoặc Phân công phương tiện.' };
    }
    try {
        const result = deleteRowFromSheet_(SHEET_NAMES.DM_PT, 'Ma_PT', maPtTrimmed);
        if (result.success) {
            clearStaticCacheForSheet_(SHEET_NAMES.DM_PT);
            
            // 2. AUDIT LOG (Mục 1.4)
            logAuditActionToSheet_('DELETE', SHEET_NAMES.DM_PT, maPtTrimmed);
            
            Logger.log(`Code.gs: Deleted equipment '${maPtTrimmed}'.`);
        } else { 
          Logger.log(`Code.gs: Failed to delete equipment '${maPtTrimmed}': ${result.message}`);
        }
        return result;
    } catch (e) {
        Logger.log(`Code.gs: Lỗi khi xóa phương tiện: '${maPtTrimmed}': ${e.message}`);
        return { success: false, message: 'Lỗi khi xóa phương tiện: ' + e.message };
    }
}

function getLiquidatedEquipmentReportData() {
    requireManagerSession_();
    ensureLifecycleColumns_();
    return getCachedSheetData_(SHEET_NAMES.DM_PT).filter(function(pt) {
        return isEquipmentLiquidated_(pt) || isEquipmentTransferred_(pt);
    }).map(function(pt, index) {
        return {
            STT: index + 1,
            Ma_PT: pt.Ma_PT || '',
            Ten_PT: pt.Ten_PT || '',
            Nhom_PT: pt.Nhom_PT || '',
            Model: pt.Model || '',
            So_Seri: pt.So_Seri || '',
            Nam_SX: pt.Nam_SX || '',
            Nam_Su_Dung: pt.Nam_Su_Dung || '',
            Trang_thai: getEquipmentStatus_(pt)
        };
    });
}

/**
 * Khôi phục phương tiện "Chuyển đơn vị" về trạng thái "Hoạt động".
 * Được gọi từ frontend khi người dùng xác nhận khôi phục trong modal.
 * @param {string} maPt - Mã phương tiện cần khôi phục.
 * @returns {{ success: boolean, message: string }}
 */
function restoreEquipmentFromTransfer(maPt) {
    requireManagerSession_();
    try {
        const maPtTrimmed = String(maPt || '').trim();
        if (!maPtTrimmed) {
            return { success: false, message: 'Mã phương tiện không hợp lệ.' };
        }

        // Kiểm tra PT có tồn tại và đang ở trạng thái "Chuyển đơn vị"
        const allPT = getCachedSheetData_(SHEET_NAMES.DM_PT);
        const pt = allPT.find(p => String(p.Ma_PT || '').trim() === maPtTrimmed);
        if (!pt) {
            return { success: false, message: `Không tìm thấy phương tiện "${maPtTrimmed}".` };
        }
        const currentStatus = getEquipmentStatus_(pt);
        if (currentStatus !== 'Chuyển đơn vị') {
            return { success: false, message: `Phương tiện "${maPtTrimmed}" không ở trạng thái "Chuyển đơn vị" (đang: "${currentStatus}").` };
        }

        // Cập nhật trạng thái → "Hoạt động"
        const updateData = { Trang_thai: 'Hoạt động' };
        const result = updateRowInSheet_(SHEET_NAMES.DM_PT, 'Ma_PT', maPtTrimmed, updateData);
        if (result && result.success) {
            clearStaticCacheForSheet_(SHEET_NAMES.DM_PT);
            logAuditActionToSheet_('UPDATE', SHEET_NAMES.DM_PT, maPtTrimmed,
                `Khôi phục từ "Chuyển đơn vị" → "Hoạt động"`);
            Logger.log(`MasterData_Equipment: Đã khôi phục PT "${maPtTrimmed}" về "Hoạt động".`);
            return { success: true, message: `Phương tiện "${maPtTrimmed}" đã được khôi phục về "Hoạt động".` };
        } else {
            return { success: false, message: (result && result.message) || 'Cập nhật thất bại.' };
        }
    } catch (e) {
        Logger.log(`MasterData_Equipment: Lỗi khi khôi phục PT "${maPt}": ${e.message}`);
        return { success: false, message: 'Lỗi khi khôi phục: ' + e.message };
    }
}

function getEquipmentList() {
    requireManagerSession_();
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
    assertMasterDataWriteReady_([SHEET_NAMES.DM_PT]);
    equipmentData = Object.assign({}, equipmentData || {});
    const maPt = masterDataText_(equipmentData.Ma_PT);
    const validation = validateEquipmentInput_(equipmentData);
    if (validation) return {success:false, message:'Lỗi: ' + validation};
    
    // 1. VALIDATION (Mục 1.3)
    if (!maPt || maPt.length > 10) {
        return { success: false, message: 'Lỗi: Mã PT không hợp lệ (tối đa 10 ký tự).' };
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
            Ten_PT: masterDataText_(equipmentData.Ten_PT),
            Nhom_PT: masterDataText_(equipmentData.Nhom_PT),
            Model: masterDataText_(equipmentData.Model),
            So_Seri: masterDataText_(equipmentData.So_Seri),
            Nam_SX: equipmentData.Nam_SX || '',
            Nam_Su_Dung: equipmentData.Nam_Su_Dung || equipmentData.Nam_SX || '',
            Trang_thai: masterDataText_(equipmentData.Trang_thai),
            Trang_thai_Truoc_SC: ''
        };
        return runSheetWriteTransaction_(function() {
            const existingEquipment = getSheetDataOptimized_(SHEET_NAMES.DM_PT)
                .find(pt => String(pt.Ma_PT || '').trim() === maPt);
            if (existingEquipment) {
                return { success: false, message: 'Mã Phương tiện đã tồn tại.' };
            }
            if (typeof assertEquipmentGroupSelectable_ === 'function') rowToAdd.Nhom_PT = assertEquipmentGroupSelectable_(rowToAdd.Nhom_PT);
            appendRowToSheet_(SHEET_NAMES.DM_PT, rowToAdd);
            logAuditActionToSheet_('CREATE', SHEET_NAMES.DM_PT, maPt, `Ten_PT: ${rowToAdd.Ten_PT}`);
            Logger.log(`Code.gs: Added equipment '${maPt}'.`);
            return { success: true, message: 'Thêm phương tiện thành công. Hãy kiểm tra thiết lập Checklist và khai báo đặc tính PT.' };
        });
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
function checkEquipmentRepairStatusAllowed(maPt, targetStatus) {
    requireManagerSession_();
    const code = String(maPt || '').trim();
    if (!code) return { success: false, message: 'Chưa có Mã phương tiện để kiểm tra trạng thái.' };
    [SHEET_NAMES.NK_SC, SHEET_NAMES.NK_BD, SHEET_NAMES.LS_PHIEN_BD].filter(Boolean).forEach(function(sheet) {
        if (typeof invalidateSheetCaches_ === 'function') invalidateSheetCaches_(sheet);
    });
    const repairOpen = getActiveRepairRowsFreshForWrite_().some(function(row) {
        return String(row.Ma_PT_Ref || '').trim() === code && isRepairRecordEligibleForAddition_(row);
    });
    const maintenanceOpen = hasOpenMaintenanceSessionForPt_(code);
    if (['Thanh lý', 'Chuyển đơn vị'].includes(String(targetStatus || '').trim())) {
        return repairOpen || maintenanceOpen
            ? { success: false, code: 'OPEN_SC_BD', message: 'PT còn SC hoặc BD chưa kết thúc. Không thể ' + (targetStatus === 'Thanh lý' ? 'thanh lý' : 'chuyển đơn vị') + '; hãy kết thúc SC/BD trước.' }
            : { success: true };
    }
    return repairOpen || maintenanceOpen
        ? { success: true }
        : { success: false, code: 'NO_OPEN_SC_BD', message: 'PT không có SC hoặc BD chưa kết thúc. Không thể chọn Đang sửa chữa; hãy ghi nhận bằng chức năng Bắt đầu SC hoặc Bắt đầu BD.' };
}

function updateEquipment(maPt, updateData) {
    requireManagerSession_();
    assertMasterDataWriteReady_([SHEET_NAMES.DM_PT]);
    updateData = Object.assign({}, updateData || {});
    const maPtTrimmed = masterDataText_(maPt);
    if (!maPtTrimmed) return {success:false, message:'Mã PT không hợp lệ.'};
    const validation = validateEquipmentInput_(updateData);
    if (validation) return {success:false, message:'Lỗi: ' + validation};
    const targetRepairing = String(updateData.Trang_thai || '').trim().toLowerCase() === 'đang sửa chữa';
    const targetLifecycle = ['Thanh lý', 'Chuyển đơn vị'].includes(String(updateData.Trang_thai || '').trim());
    // Từ chối trước khi chờ khóa ghi; sau khi lấy khóa phải kiểm tra lại.
    if (targetRepairing || targetLifecycle) {
        const allowed = checkEquipmentRepairStatusAllowed(maPtTrimmed, updateData.Trang_thai);
        if (!allowed.success) return allowed;
    }
    
    // 1. VALIDATION (Mục 1.3)
    if (!updateData.Ten_PT || masterDataText_(updateData.Ten_PT).length < 2) {
        return { success: false, message: 'Lỗi: Tên PT không được để trống.' };
    }
    
    if (updateData.Nam_SX) {
      updateData.Nam_SX = parseInt(updateData.Nam_SX);
    }
    if (updateData.Nam_Su_Dung) {
      updateData.Nam_Su_Dung = parseInt(updateData.Nam_Su_Dung);
    }
    const trimmedUpdateData = {
        Ten_PT: masterDataText_(updateData.Ten_PT),
        Nhom_PT: masterDataText_(updateData.Nhom_PT),
        Model: masterDataText_(updateData.Model),
        So_Seri: masterDataText_(updateData.So_Seri),
        Nam_SX: updateData.Nam_SX || '',
        Nam_Su_Dung: updateData.Nam_Su_Dung || updateData.Nam_SX || '',
        Trang_thai: masterDataText_(updateData.Trang_thai)
    };
    try {
    return runSheetWriteTransaction_(function() {
    if (targetRepairing || targetLifecycle) {
        const allowed = checkEquipmentRepairStatusAllowed(maPtTrimmed, updateData.Trang_thai);
        if (!allowed.success) return allowed;
    }
    if (String(trimmedUpdateData.Trang_thai).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/đ/g, 'd') === 'hoat dong') {
        [SHEET_NAMES.NK_SC, SHEET_NAMES.NK_BD, SHEET_NAMES.LS_PHIEN_BD].filter(Boolean).forEach(function(sheet) {
            if (typeof invalidateSheetCaches_ === 'function') invalidateSheetCaches_(sheet);
        });
        const repairOpen = getActiveRepairRowsFreshForWrite_().some(function(row) {
            return String(row.Ma_PT_Ref || '').trim() === maPtTrimmed && isRepairRecordEligibleForAddition_(row);
        });
        const maintenanceOpen = hasOpenMaintenanceSessionForPt_(maPtTrimmed);
        if (repairOpen || maintenanceOpen) {
            return { success: false, message: 'PT còn đợt SC hoặc BD chưa kết thúc. Không thể đổi sang Hoạt động; hãy kết thúc công việc tương ứng trước.' };
        }
        trimmedUpdateData.Trang_thai_Truoc_SC = '';
    }
    if (typeof assertEquipmentGroupSelectable_ === 'function') {
      const original = getSheetDataOptimized_(SHEET_NAMES.DM_PT).find(r => String(r.Ma_PT || '').trim() === maPtTrimmed);
      trimmedUpdateData.Nhom_PT = assertEquipmentGroupSelectable_(trimmedUpdateData.Nhom_PT, original && original.Nhom_PT);
    }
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
    });
    } catch (error) {
        const detail = String(error && error.message || error);
        if (/lock|khóa|khoa/i.test(detail)) {
            return { success: false, code: 'EQUIPMENT_WRITE_BUSY', message: 'Hệ thống đang bận ghi dữ liệu; chưa hoàn tất cập nhật PT. Nội dung nhập vẫn được giữ. Chờ tác vụ hiện tại kết thúc rồi thử lưu lại.' };
        }
        throw error;
    }
}
/**
 * Kiểm tra xem một mã phương tiện (Ma_PT) có đang được tham chiếu
 * trong sheet NK_SC hay PHAN_CONG_PT không.
 * @param {string} maPt Giá trị Ma_PT cần kiểm tra.
 * @returns {boolean} True nếu đang được tham chiếu, False nếu không.
 */
function isEquipmentReferenced_(maPt) { return hasMasterDataReference_('equipment', maPt); }

function deleteEquipment(maPt) {
    requireManagerSession_();
    const code = masterDataText_(maPt);
    if (!code) return {success:false, message:'Mã danh mục không hợp lệ.'};
    try {
      return runSheetWriteTransaction_(function() {
        if (isEquipmentReferenced_(code)) return {success:false, message:'Không thể xóa mã ' + code + ' vì còn liên kết trong dữ liệu nghiệp vụ hoặc lịch sử. Hãy dùng chức năng đổi trạng thái phù hợp.'};
        const result = deleteRowFromSheet_(SHEET_NAMES.DM_PT, 'Ma_PT', code);
        if (result.success) {
          clearStaticCacheForSheet_(SHEET_NAMES.DM_PT);
          logAuditActionToSheet_('DELETE', SHEET_NAMES.DM_PT, code);
        }
        return result;
      });
    } catch (error) { return {success:false, message:'Chưa thể xóa danh mục: ' + error.message}; }
}

function getLiquidatedEquipmentReportData() {
    requireManagerSession_();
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


/** Bước 2 thêm PT: xem trước không ghi PT vào danh mục. */
function prepareEquipmentCharacteristicInput_(input) {
  const data = input && input.equipment || {};
  const row = {};
  ['Ma_PT','Ten_PT','Nhom_PT','Model','So_Seri','Trang_thai'].forEach(function(key) { row[key] = String(data[key] || '').trim(); });
  row.Ma_PT = row.Ma_PT.toUpperCase();
  if (!row.Ma_PT || row.Ma_PT.length > 10) throw new Error('Mã PT không hợp lệ (tối đa 10 ký tự).');
  if (!row.Ten_PT || !row.Nhom_PT) throw new Error('Nhập tên và nhóm phương tiện.');
  ['Nam_SX','Nam_Su_Dung'].forEach(function(key) {
    const value = data[key];
    if (value !== '' && value != null && (!Number.isInteger(Number(value)) || Number(value) < 1900 || Number(value) > 2100)) throw new Error('Năm phương tiện không hợp lệ.');
    row[key] = value === '' || value == null ? '' : Number(value);
  });
  row.Trang_thai_Truoc_SC = '';
  row.Nam_Su_Dung = row.Nam_Su_Dung || row.Nam_SX;
  if (!isEquipmentAssignable_(row)) throw new Error('PT mới lập quy trình BD phải thuộc diện theo dõi.');
  if (getSheetDataOptimized_(SHEET_NAMES.DM_PT).some(function(item) { return String(item.Ma_PT || '').trim().toUpperCase() === row.Ma_PT; })) throw new Error('Mã Phương tiện đã tồn tại.');
  if (typeof assertEquipmentGroupSelectable_ === 'function') row.Nhom_PT = assertEquipmentGroupSelectable_(row.Nhom_PT);
  const trait = Object.assign({}, input.characteristic || {}, { maPt: row.Ma_PT });
  return { equipment: row, characteristic: trait };
}

function withNewEquipmentCharacteristic_(row, callback) {
  const previous = MAINTENANCE_NEW_EQUIPMENT_CONTEXT_;
  MAINTENANCE_NEW_EQUIPMENT_CONTEXT_ = row;
  try { return callback(); } finally { MAINTENANCE_NEW_EQUIPMENT_CONTEXT_ = previous; }
}

function previewEquipmentWithCharacteristic(input) {
  const invoke=()=>previewEquipmentWithCharacteristicMeasuredImpl_(input);
  return typeof withOperationPerformance_==='function'?withOperationPerformance_(invoke):invoke();
}

function previewEquipmentWithCharacteristicMeasuredImpl_(input) {
  requireManagerSession_();
  try {
    const prepared = prepareEquipmentCharacteristicInput_(input);
    return withNewEquipmentCharacteristic_(prepared.equipment, function() {
      const result = previewMaintenanceCharacteristic(prepared.characteristic);
      if (result.success) {result.preview.basis = JSON.stringify({ equipment: prepared.equipment, characteristicBasis: result.preview.basis });result.preview.checklistReminder=maintenanceCharacteristicChecklistReminder_(prepared.equipment.Ma_PT);}
      return result;
    });
  } catch (error) { return { success: false, message: error.message }; }
}

function addEquipmentWithCharacteristic(input) {
  const invoke=()=>addEquipmentWithCharacteristicMeasuredImpl_(input);
  return typeof withOperationPerformance_==='function'?withOperationPerformance_(invoke):invoke();
}

function addEquipmentWithCharacteristicMeasuredImpl_(input) {
  const manager = requireManagerSession_();
  try {
    return runSheetWriteTransaction_(function() {
      assertMasterDataWriteReady_([SHEET_NAMES.DM_PT]);
      const prepared = prepareEquipmentCharacteristicInput_(input);
      return withNewEquipmentCharacteristic_(prepared.equipment, function() {
        const built = maintenanceBuildCharacteristicChange_(prepared.characteristic);
        const expected = JSON.stringify({ equipment: prepared.equipment, characteristicBasis: built.basis });
        if (!prepared.characteristic.expectedBasis || prepared.characteristic.expectedBasis !== expected ||
          Number(prepared.characteristic.expectedVersion) !== built.currentVersion) throw new Error('Thông tin PT hoặc quy trình đã đổi; vui lòng xem trước lại.');
        appendRowToSheet_(SHEET_NAMES.DM_PT, prepared.equipment);
        const approvedInput=Object.assign({},prepared.characteristic,{expectedBasis:built.basis});
        const result=typeof maintenanceApplyCharacteristicBuilt_==='function'
          ? maintenanceApplyCharacteristicBuilt_(approvedInput,manager,built)
          : applyMaintenanceCharacteristic(approvedInput);
        // Hàm lồng trả lỗi phải ném ra để giao dịch ngoài hoàn tác cả DM_PT.
        if (!result.success) throw new Error(result.message);
        logAuditActionToSheet_('CREATE', SHEET_NAMES.DM_PT, prepared.equipment.Ma_PT, 'Thêm PT cùng hồ sơ đặc tính và quy trình BD.');
        const reminder=maintenanceCharacteristicChecklistReminder_(prepared.equipment.Ma_PT);
        return { success: true, message: 'Đã thêm PT ' + prepared.equipment.Ma_PT + '. ' + result.message+(reminder?' '+reminder:''), checklistReminder:reminder, maPt: prepared.equipment.Ma_PT, status: built.row.Trang_Thai };
      });
    });
  } catch (error) { return { success: false, message: error.message }; }
}

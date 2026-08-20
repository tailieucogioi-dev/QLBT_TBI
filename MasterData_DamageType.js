function getDamageTypeList() {
    requireManagerSession_();
  Logger.log("Code.gs: getDamageTypeList called.");
  const data = getCachedSheetData_(SHEET_NAMES.DM_HU_HONG); // SỬ DỤNG CACHE
  return data.map(row => ({
      STT: row.STT,
      Ma_HH: String(row.Ma_HH).trim(),
      Nhom_HH: String(row.Nhom_HH).trim(),
      Ten_HH: String(row.Ten_HH).trim(),
      Mo_Ta_Chi_Tiet: row.Mo_Ta_Chi_Tiet ? String(row.Mo_Ta_Chi_Tiet).trim() : ''
  }));
}
function addDamageType(damageTypeData) {
    requireManagerSession_();
    const maHh = String(damageTypeData.Ma_HH).trim();
    const existingDamageType = getCachedSheetData_(SHEET_NAMES.DM_HU_HONG).find(hh => String(hh.Ma_HH).trim() === maHh); // SỬ DỤNG CACHE
    if (existingDamageType) {
        Logger.log(`Code.gs: Add damage type failed, Ma_HH '${maHh}' already exists.`);
        return { success: false, message: 'Mã Hư hỏng đã tồn tại.' };
    }
    try {
        const rowToAdd = {
            Ma_HH: maHh,
            Nhom_HH: String(damageTypeData.Nhom_HH).trim(),
            Ten_HH: String(damageTypeData.Ten_HH).trim(),
            Mo_Ta_Chi_Tiet: String(damageTypeData.Mo_Ta_Chi_Tiet).trim()
        };
        appendRowToSheet_(SHEET_NAMES.DM_HU_HONG, rowToAdd);
        logAuditActionToSheet_('CREATE', SHEET_NAMES.DM_HU_HONG, maHh, `Ten_HH: ${rowToAdd.Ten_HH}`); // THÊM AUDIT LOG: TẠO
        Logger.log(`Code.gs: Added damage type '${maHh}'.`);
        return { success: true, message: 'Thêm hạng mục hư hỏng thành công.' };
    } catch (e) {
        Logger.log(`Code.gs: Lỗi khi thêm hạng mục hư hỏng: ${e.message}`);
        return { success: false, message: 'Lỗi khi thêm hạng mục hư hỏng: ' + e.message };
    }
}
function updateDamageType(maHh, updateData) {
    requireManagerSession_();
    const maHhTrimmed = String(maHh).trim();
    const trimmedUpdateData = {
        Nhom_HH: String(updateData.Nhom_HH).trim(),
        Ten_HH: String(updateData.Ten_HH).trim(),
        Mo_Ta_Chi_Tiet: String(updateData.Mo_Ta_Chi_Tiet).trim()
    };
    const result = updateRowInSheet_(SHEET_NAMES.DM_HU_HONG, 'Ma_HH', maHhTrimmed, trimmedUpdateData);
    if (result.success) {
        logAuditActionToSheet_('UPDATE', SHEET_NAMES.DM_HU_HONG, maHhTrimmed, `Nhom_HH: ${trimmedUpdateData.Nhom_HH}`); // THÊM AUDIT LOG: CẬP NHẬT
        Logger.log(`Code.gs: Updated damage type '${maHhTrimmed}'.`);
    } else {
        Logger.log(`Code.gs: Failed to update damage type '${maHhTrimmed}': ${result.message}`);
    }
    return result;
}
/**
 * Kiểm tra xem một mã hư hỏng (Ma_HH) có đang được tham chiếu
 * trong sheet NK_SC hay LS_GH không.
 * @param {string} maHh Giá trị Ma_HH cần kiểm tra.
 * @returns {boolean} True nếu đang được tham chiếu, False nếu không.
 */
function isDamageTypeReferenced_(maHh) {
  const maHhTrimmed = String(maHh).trim();
  const nkScData = getSheetDataOptimized_(SHEET_NAMES.NK_SC);
  for (const nk of nkScData) {
    if (String(nk.Ma_HH_Ref).trim() === maHhTrimmed) {
      Logger.log(`Code.gs: Ma_HH '${maHhTrimmed}' đang được tham chiếu trong NK_SC (Ma_NK: ${nk.Ma_NK}).`);
      return true;
    }
  }
  Logger.log(`Code.gs: Ma_HH '${maHhTrimmed}' không được tham chiếu.`);
  return false;
}

function deleteDamageType(maHh) {
    requireManagerSession_();
    const maHhTrimmed = String(maHh).trim();
    if (isDamageTypeReferenced_(maHhTrimmed)) {
        Logger.log(`Code.gs: Attempted to delete Ma_HH '${maHhTrimmed}' but it is referenced.`);
        return { success: false, message: 'Không thể xóa hạng mục hư hỏng này vì nó đang được sử dụng trong Nhật ký sửa chữa.' };
    }
    try {
        const result = deleteRowFromSheet_(SHEET_NAMES.DM_HU_HONG, 'Ma_HH', maHhTrimmed);
        if (result.success) {
            logAuditActionToSheet_('DELETE', SHEET_NAMES.DM_HU_HONG, maHhTrimmed); // THÊM AUDIT LOG: XÓA
            Logger.log(`Code.gs: Deleted damage type '${maHhTrimmed}'.`);
        } else Logger.log(`Code.gs: Failed to delete damage type '${maHhTrimmed}': ${result.message}`);
        return result;
    } catch (e) {
        Logger.log(`Code.gs: Lỗi khi xóa hạng mục hư hỏng '${maHhTrimmed}': ${e.message}`);
        return { success: false, message: 'Lỗi khi xóa hạng mục hư hỏng: ' + e.message };
    }
}
/**
 * Lấy dữ liệu cần thiết cho Modal Thêm mới Hạng mục Hư hỏng.
 * @returns {object} Chứa danh sách Nhom_PT, Nhom_HH và Map lọc.
 */
function getDamageTypeRelatedDataForAdd() {
    requireManagerSession_();
    const allPhuongTien = getCachedSheetData_(SHEET_NAMES.DM_PT);
    const allHuHong = getCachedSheetData_(SHEET_NAMES.DM_HU_HONG);
    
    // 1. Lấy danh sách Nhom_PT duy nhất
    const nhomPtSet = new Set();
    allPhuongTien.forEach(pt => {
        const nhomPt = pt.Nhom_PT ? String(pt.Nhom_PT).trim() : '';
        if (nhomPt) nhomPtSet.add(nhomPt);
    });
    const nhomPtList = Array.from(nhomPtSet).sort();
    
    // 2. Lấy danh sách Nhom_HH duy nhất
    const nhomHhSet = new Set();
    allHuHong.forEach(hh => {
        const nhomHh = hh.Nhom_HH ? String(hh.Nhom_HH).trim() : '';
        if (nhomHh) nhomHhSet.add(nhomHh);
    });
    const nhomHhList = Array.from(nhomHhSet).sort();
    
    Logger.log("Code.gs: getDamageTypeRelatedDataForAdd executed successfully.");
    return {
        nhomPtList: nhomPtList,
        nhomHhList: nhomHhList,
        phuongTienPrefixMap: PHUONG_TIEN_PREFIX_MAP,
        nhomHhToMaHtMap: NHOM_HH_TO_MA_HT_MAP,
        nhomHhFilterMap: NHOM_HH_FILTER_MAP
    };
}
/**
 * Lấy dữ liệu cần thiết cho việc lọc Mã HH (DM_HH và Map Prefix).
 * @returns {object} Chứa allHuHong và phuongTienPrefixMap.
 */
function getDamageTypeFilterData() {
    requireAuthenticatedSession_([ROLE_MANAGER, ROLE_OPERATOR]);
    const allHuHong = getCachedSheetData_(SHEET_NAMES.DM_HU_HONG).map(hh => ({
        maHh: String(hh.Ma_HH).trim(), 
        tenHh: `${String(hh.Ma_HH).trim()} - ${String(hh.Ten_HH).trim()}`,
        nhomHh: String(hh.Nhom_HH).trim()
    }));
    
    Logger.log("Code.gs: getDamageTypeFilterData executed successfully.");
    return {
        allHuHong: allHuHong,
        phuongTienPrefixMap: PHUONG_TIEN_PREFIX_MAP
    };
}

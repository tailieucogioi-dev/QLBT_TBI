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
    assertMasterDataWriteReady_([SHEET_NAMES.DM_HU_HONG]);
    damageTypeData = damageTypeData || {};
    const maHh = masterDataText_(damageTypeData.Ma_HH);
    if (!maHh || !String(damageTypeData.Nhom_HH || '').trim() || !String(damageTypeData.Ten_HH || '').trim()) {
        return { success: false, message: 'Mã, Nhóm và Tên hư hỏng không được để trống.' };
    }
    try {
        const rowToAdd = {
            Ma_HH: maHh,
            Nhom_HH: masterDataText_(damageTypeData.Nhom_HH),
            Ten_HH: masterDataText_(damageTypeData.Ten_HH),
            Mo_Ta_Chi_Tiet: masterDataText_(damageTypeData.Mo_Ta_Chi_Tiet)
        };
        return runSheetWriteTransaction_(function() {
            const existingDamageType = getSheetDataOptimized_(SHEET_NAMES.DM_HU_HONG)
                .find(hh => String(hh.Ma_HH || '').trim() === maHh);
            if (existingDamageType) {
                return { success: false, message: 'Mã Hư hỏng đã tồn tại.' };
            }
            appendRowToSheet_(SHEET_NAMES.DM_HU_HONG, rowToAdd);
            logAuditActionToSheet_('CREATE', SHEET_NAMES.DM_HU_HONG, maHh, `Ten_HH: ${rowToAdd.Ten_HH}`);
            Logger.log(`Code.gs: Added damage type '${maHh}'.`);
            return { success: true, message: 'Thêm hạng mục hư hỏng thành công.' };
        });
    } catch (e) {
        Logger.log(`Code.gs: Lỗi khi thêm hạng mục hư hỏng: ${e.message}`);
        return { success: false, message: 'Lỗi khi thêm hạng mục hư hỏng: ' + e.message };
    }
}
function updateDamageType(maHh, updateData) {
    requireManagerSession_();
    updateData = updateData || {};
    const maHhTrimmed = masterDataText_(maHh);
    if (!maHhTrimmed || !masterDataText_(updateData.Nhom_HH) || !masterDataText_(updateData.Ten_HH)) return {success:false, message:'Mã, Nhóm và Tên hư hỏng không được để trống.'};
    const trimmedUpdateData = {
        Nhom_HH: masterDataText_(updateData.Nhom_HH),
        Ten_HH: masterDataText_(updateData.Ten_HH),
        Mo_Ta_Chi_Tiet: masterDataText_(updateData.Mo_Ta_Chi_Tiet)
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
function isDamageTypeReferenced_(maHh) { return hasMasterDataReference_('damage', maHh); }

function deleteDamageType(maHh) {
    requireManagerSession_();
    const code = masterDataText_(maHh);
    if (!code) return {success:false, message:'Mã danh mục không hợp lệ.'};
    try {
      return runSheetWriteTransaction_(function() {
        if (isDamageTypeReferenced_(code)) return {success:false, message:'Không thể xóa mã ' + code + ' vì còn liên kết trong dữ liệu nghiệp vụ hoặc lịch sử. Hãy dùng chức năng đổi trạng thái phù hợp.'};
        const result = deleteRowFromSheet_(SHEET_NAMES.DM_HU_HONG, 'Ma_HH', code);
        if (result.success) {
          clearStaticCacheForSheet_(SHEET_NAMES.DM_HU_HONG);
          logAuditActionToSheet_('DELETE', SHEET_NAMES.DM_HU_HONG, code);
        }
        return result;
      });
    } catch (error) { return {success:false, message:'Chưa thể xóa danh mục: ' + error.message}; }
}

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
    if (typeof equipmentGroupCatalog_ === 'function') {
        equipmentGroupCatalog_().filter(group => group.Trang_Thai === 'DANG_DUNG').forEach(group => nhomPtSet.add(group.Ten_Nhom));
    }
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
        phuongTienPrefixMap: (typeof equipmentGroupPrefixMap_ === 'function' ? equipmentGroupPrefixMap_() : PHUONG_TIEN_PREFIX_MAP),
        nhomHhToMaHtMap: NHOM_HH_TO_MA_HT_MAP,
        nhomHhFilterMap: typeof equipmentDamageGroupFilterMap_ === 'function' ? equipmentDamageGroupFilterMap_() : NHOM_HH_FILTER_MAP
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
        phuongTienPrefixMap: (typeof equipmentGroupPrefixMap_ === 'function' ? equipmentGroupPrefixMap_() : PHUONG_TIEN_PREFIX_MAP)
    };
}

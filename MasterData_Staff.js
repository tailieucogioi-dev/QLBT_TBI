// Form fields Chuc_Danh_Co_Ban/Nhom_PT are transient; persist only Chuc_Danh.
function staffTitleKey_(value) {
    return masterDataText_(value).normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/đ/gi,'d').toLowerCase().replace(/\s+/g,' ');
}

function staffJobTitles_() {
    return {'Quản lý':['Đội trưởng','Đội phó','Thống kê','Phó Giám đốc'],
        'Điều khiển':['Tổ trưởng','Tổ phó','Trưởng ca','Điều khiển'], 'Vận hành':['Vận hành']};
}

function staffEquipmentGroups_(rows) {
    const groups = new Map();
    (rows || []).forEach(pt=>{const name=masterDataText_(pt.Nhom_PT),key=staffTitleKey_(name);if(name&&!groups.has(key))groups.set(key,name);});
    return Array.from(groups.values()).sort((a,b)=>a.localeCompare(b,'vi'));
}

function getStaffFormCatalog() {
    requireManagerSession_();
    return {success:true, groups:staffEquipmentGroups_(getCachedSheetData_(SHEET_NAMES.DM_PT))};
}

function staffComposeJobTitle_(input) {
    const role=masterDataText_(input.Vai_Tro),rules=staffJobTitles_(),titles=rules[role]||[];
    const structured=Object.prototype.hasOwnProperty.call(input,'Chuc_Danh_Co_Ban');
    const text=masterDataText_(input.Chuc_Danh),key=staffTitleKey_(text);
    let title=structured?titles.find(t=>staffTitleKey_(t)===staffTitleKey_(input.Chuc_Danh_Co_Ban))
        :titles.find(t=>role==='Điều khiển'?key.startsWith(staffTitleKey_(t)+' '):key===staffTitleKey_(t));
    if(role==='Vận hành'){
        if(structured&&!title)throw new Error('Chức danh không phù hợp với vai trò Vận hành.');
        return 'Vận hành HT XL nước thải';
    }
    if(!title)throw new Error('Hãy chọn chức danh phù hợp với vai trò nhân viên.');
    let combined=title;
    if(role==='Điều khiển'){
        const groupText=structured?masterDataText_(input.Nhom_PT):key.slice(staffTitleKey_(title).length).trim();
        const groups=staffEquipmentGroups_(getSheetDataOptimized_(SHEET_NAMES.DM_PT));
        const group=groups.find(g=>staffTitleKey_(g)===staffTitleKey_(groupText));
        if(!group)throw new Error('Hãy chọn nhóm PT hợp lệ trong DM_PT cho nhân viên Điều khiển.');
        combined=title+' '+group;
    }
    if(structured&&text&&staffTitleKey_(text)!==staffTitleKey_(combined))throw new Error('Chức danh và nhóm PT chưa khớp. Hãy chọn lại trước khi lưu.');
    return combined;
}

/**
 * Thêm một nhân viên mới vào danh mục.
 * Đã tích hợp Validation và Audit Log.
 * @param {object} staffData Dữ liệu nhân viên mới.
 * @returns {object} Kết quả thành công/thất bại.
 */
function addStaff(staffData) {
    requireManagerSession_();
    assertMasterDataWriteReady_([SHEET_NAMES.DM_NV]);
    staffData = staffData || {};
    const maNv = masterDataText_(staffData.Ma_NV);
    const validation = validateStaffInput_(staffData);
    if (validation) return {success:false, message:'Lỗi: ' + validation};
    
    // 1. VALIDATION (Mục 1.3)
    if (!maNv || maNv.length > 10) {
        return { success: false, message: 'Lỗi: Mã NV không hợp lệ (tối đa 10 ký tự).' };
    }
    try {
        const jobTitle = staffComposeJobTitle_(staffData);
        const rowToAdd = {
            Ma_NV: maNv,
            Ten_NV: masterDataText_(staffData.Ten_NV),
            Vai_Tro: masterDataText_(staffData.Vai_Tro),
            Chuc_Danh: jobTitle,
            Trang_Thai: String(staffData.Trang_Thai || STAFF_STATUS_ACTIVE).trim()
        };
        return runSheetWriteTransaction_(function() {
            const existingStaff = getSheetDataOptimized_(SHEET_NAMES.DM_NV)
                .find(nv => String(nv.Ma_NV || '').trim() === maNv);
            if (existingStaff) {
                return { success: false, message: 'Mã Nhân viên đã tồn tại.' };
            }
            appendRowToSheet_(SHEET_NAMES.DM_NV, rowToAdd);
            logAuditActionToSheet_('CREATE', SHEET_NAMES.DM_NV, maNv, `Ten_NV: ${rowToAdd.Ten_NV}, Vai_Tro: ${rowToAdd.Vai_Tro}`);
            Logger.log(`Code.gs: Added staff '${maNv}'.`);
            return { success: true, message: 'Thêm nhân viên thành công.' };
        });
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
    assertMasterDataWriteReady_([SHEET_NAMES.DM_NV]);
    updateData = updateData || {};
    const maNvTrimmed = masterDataText_(maNv);
    if (!maNvTrimmed) return {success:false, message:'Mã NV không hợp lệ.'};
    const validation = validateStaffInput_(updateData);
    if (validation) return {success:false, message:'Lỗi: ' + validation};
    
    // 1. VALIDATION (Mục 1.3)
    if (!updateData.Ten_NV || masterDataText_(updateData.Ten_NV).length < 2) {
        return { success: false, message: 'Lỗi: Tên NV không được để trống.' };
    }
    if (!updateData.Vai_Tro || masterDataText_(updateData.Vai_Tro) === '') {
        return { success: false, message: 'Lỗi: Vai trò không được để trống.' };
    }
    
    let jobTitle;
    try { jobTitle=staffComposeJobTitle_(updateData); }
    catch (error) { return {success:false,message:error.message}; }
    const trimmedUpdateData = {
        Ten_NV: masterDataText_(updateData.Ten_NV),
        Vai_Tro: masterDataText_(updateData.Vai_Tro),
        Chuc_Danh: jobTitle,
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
function isStaffReferenced_(maNv) { return hasMasterDataReference_('staff', maNv); }

function deleteStaff(maNv) {
    requireManagerSession_();
    const code = masterDataText_(maNv);
    if (!code) return {success:false, message:'Mã danh mục không hợp lệ.'};
    try {
      return runSheetWriteTransaction_(function() {
        if (isStaffReferenced_(code)) return {success:false, message:'Không thể xóa mã ' + code + ' vì còn liên kết trong dữ liệu nghiệp vụ hoặc lịch sử. Hãy dùng chức năng đổi trạng thái phù hợp.'};
        const result = deleteRowFromSheet_(SHEET_NAMES.DM_NV, 'Ma_NV', code);
        if (result.success) {
          clearStaticCacheForSheet_(SHEET_NAMES.DM_NV);
          logAuditActionToSheet_('DELETE', SHEET_NAMES.DM_NV, code);
        }
        return result;
      });
    } catch (error) { return {success:false, message:'Chưa thể xóa danh mục: ' + error.message}; }
}

function getStaffList() {
    requireManagerSession_();
    return getCachedSheetData_(SHEET_NAMES.DM_NV);
}

function getInactiveStaffReportData() {
    requireManagerSession_();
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

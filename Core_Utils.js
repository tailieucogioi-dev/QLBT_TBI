/**
 * Hàm ghi log an toàn, chỉ chạy khi CONST_ENABLE_LOG = true.
 */
function safeLog(message) {
    if (CONST_ENABLE_LOG) {
        Logger.log(message);
    }
}

/**
 * Lấy đối tượng Spreadsheet (có cache cấp độ thực thi).
 */
function getSS_() {
    if (!GLOBAL_SS) {
        GLOBAL_SS = SpreadsheetApp.openById(SPREADSHEET_ID);
        safeLog("Code.gs: Đã mở Spreadsheet và cache vào GLOBAL_SS.");
    }
    return GLOBAL_SS;
}

/**
 * Lấy đối tượng Spreadsheet Lưu trữ sâu (Deep Archive).
 */
function getDeepSS_() {
    if (GLOBAL_DEEP_SS) return GLOBAL_DEEP_SS;
    
    const deepId = PropertiesService.getScriptProperties().getProperty('DEEP_ARCHIVE_SS_ID');
    if (!deepId) {
        safeLog("Code.gs: Chưa cấu hình DEEP_ARCHIVE_SS_ID.");
        return null;
    }
    
    try {
        GLOBAL_DEEP_SS = SpreadsheetApp.openById(deepId);
        safeLog("Code.gs: Đã mở Deep Archive Spreadsheet.");
        return GLOBAL_DEEP_SS;
    } catch (e) {
        safeLog("Code.gs: Lỗi mở Deep Archive SS: " + e.message);
        return null;
    }
}

/**
 * Xóa cache dữ liệu thực thi cho một hoặc tất cả các sheet.
 */
function clearExecCache(sheetName = null) {
    if (sheetName) {
        delete EXEC_DATA_CACHE[sheetName];
        safeLog(`Code.gs: Đã xóa EXEC_DATA_CACHE cho sheet: ${sheetName}`);
    } else {
        EXEC_DATA_CACHE = {};
        safeLog("Code.gs: Đã xóa toàn bộ EXEC_DATA_CACHE.");
    }
}

/**
 * Trả về tên loại sửa chữa rút gọn để hiển thị/xuất báo cáo.
 * Giá trị Loai_SC lưu trong NK_SC vẫn được giữ nguyên để không ảnh hưởng nghiệp vụ.
 */
function getRepairTypeDisplayName_(repairType) {
    const value = String(repairType || '').trim();
    const displayNames = {
        'Sửa chữa có kế hoạch': 'Sửa chữa có KH',
        'Kế hoạch từ Đột xuất': 'Kế hoạch từ ĐX',
        'Đột xuất (Đang hoạt động)': 'Đột xuất',
        'Chủ động (Không hoạt động)': 'Chủ động',
        'Kế hoạch từ Chủ động': 'Kế hoạch từ CĐ'
    };
    return displayNames[value] || value;
}

function shouldLogUptimeDebug_() {
    try {
        return PropertiesService.getScriptProperties().getProperty('DEBUG_UPTIME_LOG') === '1';
    } catch (e) {
        return false;
    }
}

function setUptimeDebugLogging(enabled) {
    requireManagerSession_();
    if (enabled) {
        PropertiesService.getScriptProperties().setProperty('DEBUG_UPTIME_LOG', '1');
    } else {
        PropertiesService.getScriptProperties().deleteProperty('DEBUG_UPTIME_LOG');
    }
    return { success: true, enabled: !!enabled };
}

function getUptimeDebugLogging() {
    requireManagerSession_();
    return { enabled: shouldLogUptimeDebug_() };
}

function testGetUptimeDebugLogging() {
  requireManagerSession_();
  const r = getUptimeDebugLogging();
  Logger.log(JSON.stringify(r));
  return r;
}

function enableUptimeDebug() { requireManagerSession_(); return setUptimeDebugLogging(true); }
function disableUptimeDebug() { requireManagerSession_(); return setUptimeDebugLogging(false); }

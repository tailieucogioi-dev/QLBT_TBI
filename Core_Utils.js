/**
 * Hàm ghi log an toàn, chỉ chạy khi CONST_ENABLE_LOG = true.
 */
// Đo trong bộ nhớ lượt RPC; chỉ trả số mili giây, không thêm I/O hoặc trigger.
var OPERATION_PERFORMANCE_CONTEXT_ = null;
function withOperationPerformance_(callback) {
  if (OPERATION_PERFORMANCE_CONTEXT_) return callback();
  const started=Date.now(),context={values:{},depth:{}};
  OPERATION_PERFORMANCE_CONTEXT_=context;
  try {
    const result=callback();
    try {
      if(result&&typeof result==='object'&&!Array.isArray(result))result.performanceDiagnostics=Object.assign({},result.performanceDiagnostics||{},context.values,{serverTotalMs:Date.now()-started});
    } catch(measureError) {}
    return result;
  } finally { OPERATION_PERFORMANCE_CONTEXT_=null; }
}

function operationPerformanceStage_(key,callback) {
  const context=OPERATION_PERFORMANCE_CONTEXT_;
  if(!context)return callback();
  let started=null,outer=false;
  try { outer=!context.depth[key];context.depth[key]=(context.depth[key]||0)+1;if(outer)started=Date.now(); } catch(measureError) {}
  try { return callback(); }
  finally {
    try { context.depth[key]--;if(outer&&started!==null)context.values[key]=(context.values[key]||0)+Math.max(0,Date.now()-started); } catch(measureError) {}
  }
}

function recordOperationTiming_(key,started) {
  try { if(OPERATION_PERFORMANCE_CONTEXT_)OPERATION_PERFORMANCE_CONTEXT_.values[key]=(OPERATION_PERFORMANCE_CONTEXT_.values[key]||0)+Math.max(0,Date.now()-started); } catch(measureError) {}
}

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
        throw new Error('Không truy cập được kho lưu trữ sâu đã cấu hình. Chưa thể xác nhận dữ liệu lịch sử đầy đủ; hãy kiểm tra quyền truy cập và ID kho sâu.');
    }
}

/**
 * Xóa cache dữ liệu thực thi cho một hoặc tất cả các sheet.
 */
function clearExecCache(sheetName = null) {
    if (sheetName) {
        const normalizedSheetName = String(sheetName).trim();
        const projectedPrefix = `__PROJECTED_SHEET__${normalizedSheetName}__`;
        Object.keys(EXEC_DATA_CACHE).forEach(function(cacheKey) {
            const isDirectSheetCache = cacheKey === normalizedSheetName;
            const isProjectedSheetCache = cacheKey.indexOf(projectedPrefix) === 0;
            const isCombinedRangeCache = cacheKey.indexOf('combined_') === 0
                && cacheKey.indexOf(`_${normalizedSheetName}_`) !== -1;
            const isHourBaselineCache = typeof SHEET_NAMES !== 'undefined'
                && normalizedSheetName === SHEET_NAMES.LS_GIO_HD
                && cacheKey.indexOf('__REPORT_HOUR_BASELINE__') === 0;
            const isInsightPhysicalCache = cacheKey.indexOf('__INSIGHT_PHYSICAL__' + normalizedSheetName + '__') === 0
                || (cacheKey.indexOf('__INSIGHT_PHYSICAL__' + normalizedSheetName + '_') === 0
                    && /^\d{4}__/.test(cacheKey.slice(('__INSIGHT_PHYSICAL__' + normalizedSheetName + '_').length)));
            if (isDirectSheetCache || isProjectedSheetCache || isCombinedRangeCache || isHourBaselineCache || isInsightPhysicalCache) {
                delete EXEC_DATA_CACHE[cacheKey];
            }
        });
        safeLog(`Code.gs: Đã xóa EXEC_DATA_CACHE cho sheet: ${sheetName}`);
    } else {
        // Phiên đã được xác thực ở cổng RPC thuộc ngữ cảnh của lượt chạy,
        // không phải dữ liệu Sheet cần làm mới. Đăng xuất vẫn xóa phiên riêng.
        const requestSession = EXEC_DATA_CACHE.__CURRENT_USER_SESSION__;
        EXEC_DATA_CACHE = {};
        if (requestSession && requestSession.isLoggedIn === true) {
            EXEC_DATA_CACHE.__CURRENT_USER_SESSION__ = requestSession;
        }
        safeLog("Code.gs: Đã làm mới cache dữ liệu, giữ phiên của lượt xử lý hiện tại.");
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

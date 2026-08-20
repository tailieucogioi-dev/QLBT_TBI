// --- HÀM HỖ TRỢ ĐỌC/GHI DỮ LIỆU ---
const SHEET_VERSION_PROP_PREFIX = 'DATA_VER_';
const SHEET_VERSION_DEFAULT_TOKEN = '0';
const CACHE_METRICS_FLUSH_INTERVAL_MS = 60000;
const CACHE_METRICS_PROP_KEY = 'CACHE_METRICS_LAST_SUMMARY_JSON';

function getCacheMetricsStore_() {
    const key = '__CACHE_METRICS__';
    if (!EXEC_DATA_CACHE[key]) {
        EXEC_DATA_CACHE[key] = {
            startedAt: new Date().toISOString(),
            totals: { execHit: 0, serviceHit: 0, miss: 0, parseError: 0, serviceWriteOk: 0, serviceWriteFail: 0 },
            bySheet: {},
            lastFlushMs: 0
        };
    }
    return EXEC_DATA_CACHE[key];
}

function recordCacheMetric_(sheetName, bucket, durationMs) {
    const store = getCacheMetricsStore_();
    const sheetKey = String(sheetName || 'UNKNOWN');
    if (!store.bySheet[sheetKey]) {
        store.bySheet[sheetKey] = {
            execHit: 0, serviceHit: 0, miss: 0, parseError: 0, serviceWriteOk: 0, serviceWriteFail: 0,
            totalDurationMs: 0, calls: 0
        };
    }
    const sheetStat = store.bySheet[sheetKey];
    if (Object.prototype.hasOwnProperty.call(store.totals, bucket)) store.totals[bucket] += 1;
    if (Object.prototype.hasOwnProperty.call(sheetStat, bucket)) sheetStat[bucket] += 1;
    sheetStat.calls += 1;
    sheetStat.totalDurationMs += Math.max(0, parseInt(durationMs || 0, 10));

    const nowMs = Date.now();
    if ((nowMs - (store.lastFlushMs || 0)) >= CACHE_METRICS_FLUSH_INTERVAL_MS) {
        try {
            PropertiesService.getScriptProperties().setProperty(CACHE_METRICS_PROP_KEY, JSON.stringify({
                capturedAt: new Date(nowMs).toISOString(),
                startedAt: store.startedAt,
                totals: store.totals,
                bySheet: store.bySheet
            }));
            store.lastFlushMs = nowMs;
        } catch (e) {}
    }
}

function getCacheMetricsSnapshot() {
    requireManagerSession_();
    const store = getCacheMetricsStore_();
    return {
        capturedAt: new Date().toISOString(),
        startedAt: store.startedAt,
        totals: store.totals,
        bySheet: store.bySheet
    };
}

function getLastPersistedCacheMetrics() {
    requireManagerSession_();
    const raw = PropertiesService.getScriptProperties().getProperty(CACHE_METRICS_PROP_KEY);
    if (!raw) return null;
    try { return JSON.parse(raw); } catch (e) { return null; }
}

function resetCacheMetrics() {
    requireManagerSession_();
    EXEC_DATA_CACHE.__CACHE_METRICS__ = {
        startedAt: new Date().toISOString(),
        totals: { execHit: 0, serviceHit: 0, miss: 0, parseError: 0, serviceWriteOk: 0, serviceWriteFail: 0 },
        bySheet: {},
        lastFlushMs: 0
    };
    return { success: true };
}

function getSheetVersionPropertyKey_(sheetName) {
    const normalized = String(sheetName || '')
        .trim()
        .replace(/[^A-Za-z0-9_]/g, '_');
    return SHEET_VERSION_PROP_PREFIX + normalized;
}

function getSheetVersionMap_(sheetNames) {
    const names = (sheetNames || [])
        .map(name => String(name || '').trim())
        .filter(name => !!name);
    if (names.length === 0) return {};

    const uniqueNames = Array.from(new Set(names));
    const cacheKey = '__SHEET_VERSION_MAP__';
    if (EXEC_DATA_CACHE[cacheKey]) {
        const cachedMap = EXEC_DATA_CACHE[cacheKey];
        let hasAll = true;
        uniqueNames.forEach(name => {
            if (!Object.prototype.hasOwnProperty.call(cachedMap, name)) hasAll = false;
        });
        if (hasAll) return cachedMap;
    }

    const allProps = PropertiesService.getScriptProperties().getProperties();
    const map = EXEC_DATA_CACHE[cacheKey] || {};
    uniqueNames.forEach(name => {
        const propKey = getSheetVersionPropertyKey_(name);
        map[name] = String(allProps[propKey] || SHEET_VERSION_DEFAULT_TOKEN);
    });
    EXEC_DATA_CACHE[cacheKey] = map;
    return map;
}

function getSheetVersionToken_(sheetNames) {
    const names = (sheetNames || [])
        .map(name => String(name || '').trim())
        .filter(name => !!name);
    if (names.length === 0) return SHEET_VERSION_DEFAULT_TOKEN;

    const uniqueSortedNames = Array.from(new Set(names)).sort();
    const versionMap = getSheetVersionMap_(uniqueSortedNames);
    return uniqueSortedNames
        .map(name => `${name}:${String(versionMap[name] || SHEET_VERSION_DEFAULT_TOKEN)}`)
        .join('|');
}

function bumpSheetVersion_(sheetName) {
    const name = String(sheetName || '').trim();
    if (!name) return;

    const token = String(Date.now());
    const propKey = getSheetVersionPropertyKey_(name);
    PropertiesService.getScriptProperties().setProperty(propKey, token);

    if (EXEC_DATA_CACHE.__SHEET_VERSION_MAP__) {
        EXEC_DATA_CACHE.__SHEET_VERSION_MAP__[name] = token;
    }
}

const REPORT_RESULT_CACHE_VERSION = 'v3_20260818_report_damage_code';
const REPORT_RESULT_CACHE_TTL_SECONDS = 600;
const REPORT_RESULT_CACHE_ENABLED = true;
const REPORT_RESULT_CACHE_USE_SCRIPT_CACHE = true;

function toStableCacheValue_(value) {
    if (value === null || value === undefined) return value;
    if (value instanceof Date) return value.toISOString();
    if (Array.isArray(value)) return value.map(toStableCacheValue_);
    if (typeof value === 'object') {
        const sortedKeys = Object.keys(value).sort();
        const out = {};
        sortedKeys.forEach(key => {
            out[key] = toStableCacheValue_(value[key]);
        });
        return out;
    }
    return value;
}

function digestToHex_(input) {
    const digest = Utilities.computeDigest(Utilities.DigestAlgorithm.MD5, String(input || ''));
    let hex = '';
    for (let i = 0; i < digest.length; i++) {
        const v = (digest[i] + 256) % 256;
        hex += (v < 16 ? '0' : '') + v.toString(16);
    }
    return hex;
}

function makeReportResultCacheKey_(reportName, params, relatedSheets) {
    const normalizedReportName = String(reportName || 'unknown').trim().replace(/[^A-Za-z0-9_]/g, '_');
    const sheetToken = typeof getSheetVersionToken_ === 'function'
        ? getSheetVersionToken_(relatedSheets || [])
        : SHEET_VERSION_DEFAULT_TOKEN;
    const stableParams = toStableCacheValue_(params || {});
    const paramsJson = JSON.stringify(stableParams);
    const sheetTokenHash = digestToHex_(sheetToken);
    const paramsHash = digestToHex_(paramsJson);
    return `report_${REPORT_RESULT_CACHE_VERSION}_${normalizedReportName}_${sheetTokenHash}_${paramsHash}`;
}

function tryGetReportResultCache_(reportName, params, relatedSheets) {
    if (!REPORT_RESULT_CACHE_ENABLED) {
        return { hit: false, key: null, value: null };
    }
    const cacheKey = makeReportResultCacheKey_(reportName, params, relatedSheets);
    if (Object.prototype.hasOwnProperty.call(EXEC_DATA_CACHE, cacheKey)) {
        return { hit: true, key: cacheKey, value: EXEC_DATA_CACHE[cacheKey] };
    }

    if (!REPORT_RESULT_CACHE_USE_SCRIPT_CACHE) {
        return { hit: false, key: cacheKey, value: null };
    }

    const scriptCache = CacheService.getScriptCache();
    const cachedRaw = scriptCache.get(cacheKey);
    if (cachedRaw) {
        try {
            const parsed = JSON.parse(cachedRaw, (key, value) => {
                if (typeof value === 'string' && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/.test(value)) {
                    return new Date(value);
                }
                return value;
            });
            EXEC_DATA_CACHE[cacheKey] = parsed;
            return { hit: true, key: cacheKey, value: parsed };
        } catch (e) {
            scriptCache.remove(cacheKey);
        }
    }
    return { hit: false, key: cacheKey, value: null };
}

function saveReportResultCache_(cacheEntry, value, ttlSeconds) {
    if (!REPORT_RESULT_CACHE_ENABLED || !cacheEntry || !cacheEntry.key) return value;
    EXEC_DATA_CACHE[cacheEntry.key] = value;
    if (!REPORT_RESULT_CACHE_USE_SCRIPT_CACHE) return value;
    try {
        CacheService.getScriptCache().put(cacheEntry.key, JSON.stringify(value), ttlSeconds || REPORT_RESULT_CACHE_TTL_SECONDS);
    } catch (e) {}
    return value;
}

/**
 * Lấy dữ liệu từ cache (nếu có) hoặc từ sheet (nếu chưa có trong cache).
 * @param {string} sheetName Tên của sheet.
 * @returns {Array<object>} Mảng các đối tượng dữ liệu.
 */
function getCachedSheetData_(sheetName) {
    const t0 = Date.now();
    // 1. Kiểm tra EXEC_DATA_CACHE trước (Nhanh nhất)
    if (EXEC_DATA_CACHE[sheetName]) {
        recordCacheMetric_(sheetName, 'execHit', Date.now() - t0);
        return EXEC_DATA_CACHE[sheetName];
    }

    const cache = CacheService.getScriptCache(); 
    const cacheKey = `data_${sheetName}`;
    
    // Định nghĩa các loại Sheet để quyết định thời gian cache
    const isStaticSheet = [SHEET_NAMES.DM_PT, SHEET_NAMES.DM_NV, SHEET_NAMES.DM_HU_HONG].includes(sheetName);
    const isShortTermCache = [
        SHEET_NAMES.LS_GIO_HD, 
        SHEET_NAMES.LS_GH, 
        SHEET_NAMES.NK_SC,
        SHEET_NAMES.LS_CV_SC, 
        SHEET_NAMES.PHAN_CONG_PT
    ].includes(sheetName);
    
    // 2. Thử lấy từ CacheService (Dịch vụ)
    if (isStaticSheet || isShortTermCache) { 
        const cached = cache.get(cacheKey);
        if (cached) {
            try {
                const dataFromCache = JSON.parse(cached, (key, value) => {
                    // TỐI ƯU: Khôi phục lại đối tượng Date khi parse từ JSON
                    if (typeof value === 'string' && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/.test(value)) {
                        return new Date(value);
                    }
                    return value;
                });
                EXEC_DATA_CACHE[sheetName] = dataFromCache; // Đẩy vào Exec Cache
                safeLog(`Code.gs: Đã lấy dữ liệu '${sheetName}' từ Cache Dịch vụ.`);
                recordCacheMetric_(sheetName, 'serviceHit', Date.now() - t0);
                return dataFromCache;
            } catch (e) {
                safeLog(`Code.gs: Lỗi parse cache cho ${sheetName}: ${e.message}`);
                cache.remove(cacheKey);
                recordCacheMetric_(sheetName, 'parseError', Date.now() - t0);
            }
        }
    }
    
    // 3. Nếu không có trong bất kỳ cache nào, nạp trực tiếp từ Sheet
    const freshData = getSheetDataOptimized_(sheetName);
    recordCacheMetric_(sheetName, 'miss', Date.now() - t0);
    
    // 4. Lưu lại vào CacheService nếu hợp lệ
    if (isStaticSheet || isShortTermCache) {
        const expiration = isStaticSheet ? 3600 : 300; // 1 giờ cho tĩnh, 5 phút cho động
        try {
            cache.put(cacheKey, JSON.stringify(freshData), expiration);
            safeLog(`Code.gs: Đã ghi dữ liệu '${sheetName}' vào Cache Dịch vụ (${expiration}s).`);
            recordCacheMetric_(sheetName, 'serviceWriteOk', Date.now() - t0);
        } catch (e) {
            safeLog(`Code.gs: Không thể ghi cache cho ${sheetName} (có thể quá lớn): ${e.message}`);
            recordCacheMetric_(sheetName, 'serviceWriteFail', Date.now() - t0);
        }
    }
    
    return freshData;
}

/**
 * Lấy dữ liệu từ một sheet cụ thể, chỉ đọc các cột cần thiết.
 * Đã tích hợp Execution Cache và Service Cache.
 * @param {string} sheetName Tên của sheet.
 * @returns {Array<object>} Mảng các đối tượng dữ liệu.
 */
function getSheetDataOptimized_(sheetName) {
  // 1. Kiểm tra EXEC_DATA_CACHE trước (Nhanh nhất)
  if (EXEC_DATA_CACHE[sheetName]) {
    safeLog(`Code.gs: Lấy dữ liệu '${sheetName}' từ EXEC_DATA_CACHE (Bộ nhớ đệm lượt chạy).`);
    return EXEC_DATA_CACHE[sheetName];
  }

  try {
    const ss = getSS_();
    if (!ss) {
      safeLog(`ERROR: Không thể mở Spreadsheet với ID: ${SPREADSHEET_ID}`);
      throw new Error("Không thể kết nối với Google Sheet.");
    }
    
    let sheet = ss.getSheetByName(sheetName);
    
    // THAY ĐỔI CỐT LÕI: Nếu không thấy sheet ở file chính, thử tìm ở Kho lưu trữ sâu
    if (!sheet) {
        const deepSs = getDeepSS_();
        if (deepSs) {
            sheet = deepSs.getSheetByName(sheetName);
            if (sheet) safeLog(`Code.gs: Đã tìm thấy sheet '${sheetName}' trong Kho lưu trữ sâu.`);
        }
    }
    
    if (!sheet || sheet.getLastRow() < 3) {
      safeLog(`Code.gs: Sheet not found or empty in both files: ${sheetName}`);
      return [];
    }
    
    const lastRow = sheet.getLastRow();
    const lastCol = sheet.getLastColumn();
    
    // Đọc tiêu đề (Hàng 3)
    const headers = sheet.getRange(3, 1, 1, lastCol).getValues()[0].map(h => String(h).trim());
    
    // Đọc dữ liệu (Từ Hàng 4 đến cuối)
    if (lastRow <= 3) {
        safeLog(`Code.gs: Sheet ${sheetName} has no data rows.`);
        return [];
    }
    const values = sheet.getRange(4, 1, lastRow - 3, lastCol).getValues();

    // TỐI ƯU HÓA CỰC ĐẠI: Không sử dụng Utilities.formatDate trong vòng lặp mapping
    const dataObjects = values.map(row => {
      const obj = {};
      for (let i = 0; i < headers.length; i++) {
        const header = headers[i];
        const val = row[i];
        
        // Giữ nguyên đối tượng Date để tính toán nhanh hơn
        // Nếu là ô trống, chuyển về chuỗi rỗng
        obj[header] = (val === '' || val === null || val === undefined) ? '' : val;
      }
      return obj;
    });

    // Lưu vào EXEC_DATA_CACHE
    EXEC_DATA_CACHE[sheetName] = dataObjects;
    safeLog(`Code.gs: getSheetDataOptimized for '${sheetName}' returned ${dataObjects.length} rows (Cached in EXEC).`);
    
    return dataObjects;
  } catch (error) {
    safeLog(`CRITICAL ERROR in getSheetDataOptimized for ${sheetName}: ${error.message}`);
    throw new Error(`Lỗi khi đọc dữ liệu từ sheet ${sheetName}: ${error.message}`);
  }
}
/**
 * Lấy tiêu đề cột từ một sheet cụ thể (hàng 3).
 * @param {string} sheetName Tên của sheet.
 * @returns {Array<string>} Mảng các tên cột.
 */
function getSheetHeaders_(sheetName) {
  const ss = getSS_();
  let sheet = ss.getSheetByName(sheetName);
  
  if (!sheet) {
      const deepSs = getDeepSS_();
      if (deepSs) sheet = deepSs.getSheetByName(sheetName);
  }
  if (!sheet || sheet.getLastRow() < 3) return [];
  return sheet.getRange(3, 1, 1, sheet.getLastColumn()).getValues()[0];
}

/**
 * Xóa mọi lớp cache liên quan tới một sheet sau khi có thao tác ghi.
 * Áp dụng thống nhất cho cả sheet tĩnh lẫn sheet động để tránh lệch trạng thái liên màn hình.
 * @param {string} sheetName
 */
function invalidateSheetCaches_(sheetName) {
    const cache = CacheService.getScriptCache();
    cache.remove(`data_${sheetName}`);
    clearExecCache(sheetName);
    bumpSheetVersion_(sheetName);
    Logger.log(`Code.gs: invalidateSheetCaches -> ${sheetName}`);
}

// Giao dịch ghi mức ứng dụng cho các nghiệp vụ phải cập nhật nhiều sheet.
// Apps Script/Sheets không có transaction thật; cơ chế này giữ ScriptLock,
// chụp lại từng dòng trước lần ghi đầu tiên và hoàn tác nếu một bước bị lỗi.
var ACTIVE_SHEET_WRITE_TRANSACTION_ = null;

function runSheetWriteTransaction_(callback) {
  if (ACTIVE_SHEET_WRITE_TRANSACTION_) return callback();

  const lock = LockService.getScriptLock();
  lock.waitLock(30000);
  ACTIVE_SHEET_WRITE_TRANSACTION_ = {
    rowSnapshots: {},
    rowSnapshotOrder: [],
    appendedRows: [],
    deletedRows: []
  };

  try {
    return callback();
  } catch (error) {
    rollbackActiveSheetWriteTransaction_();
    throw error;
  } finally {
    ACTIVE_SHEET_WRITE_TRANSACTION_ = null;
    try { lock.releaseLock(); } catch (releaseError) {}
  }
}

function snapshotTransactionRow_(sheet, sheetName, rowNum, width) {
  if (!ACTIVE_SHEET_WRITE_TRANSACTION_) return;
  const key = String(sheetName) + ':' + String(rowNum);
  if (ACTIVE_SHEET_WRITE_TRANSACTION_.rowSnapshots[key]) return;
  const range = sheet.getRange(rowNum, 1, 1, width);
  const values = range.getValues();
  const formulas = typeof range.getFormulas === 'function' ? range.getFormulas() : [];
  if (formulas.length) {
    for (let r = 0; r < values.length; r++) {
      for (let c = 0; c < values[r].length; c++) {
        if (formulas[r] && formulas[r][c]) values[r][c] = formulas[r][c];
      }
    }
  }
  ACTIVE_SHEET_WRITE_TRANSACTION_.rowSnapshots[key] = {
    sheet: sheet,
    sheetName: sheetName,
    rowNum: rowNum,
    width: width,
    values: values
  };
  ACTIVE_SHEET_WRITE_TRANSACTION_.rowSnapshotOrder.push(key);
}

function recordTransactionAppend_(sheet, sheetName, rowNum) {
  if (!ACTIVE_SHEET_WRITE_TRANSACTION_) return;
  ACTIVE_SHEET_WRITE_TRANSACTION_.appendedRows.push({
    sheet: sheet,
    sheetName: sheetName,
    rowNum: rowNum
  });
}

function rollbackActiveSheetWriteTransaction_() {
  const tx = ACTIVE_SHEET_WRITE_TRANSACTION_;
  if (!tx) return;
  const touchedSheets = {};

  for (let i = tx.deletedRows.length - 1; i >= 0; i--) {
    const deleted = tx.deletedRows[i];
    try {
      deleted.sheet.insertRowsBefore(deleted.rowNum, 1);
      deleted.sheet.getRange(deleted.rowNum, 1, 1, deleted.width).setValues(deleted.values);
      touchedSheets[deleted.sheetName] = true;
    } catch (insertError) {
      safeLog('ROLLBACK_DELETE_FAILED ' + deleted.sheetName + '!' + deleted.rowNum + ': ' + insertError.message);
    }
  }

  for (let i = tx.rowSnapshotOrder.length - 1; i >= 0; i--) {
    const snapshot = tx.rowSnapshots[tx.rowSnapshotOrder[i]];
    try {
      snapshot.sheet.getRange(snapshot.rowNum, 1, 1, snapshot.width).setValues(snapshot.values);
      touchedSheets[snapshot.sheetName] = true;
    } catch (restoreError) {
      safeLog('ROLLBACK_ROW_FAILED ' + snapshot.sheetName + '!' + snapshot.rowNum + ': ' + restoreError.message);
    }
  }

  for (let i = tx.appendedRows.length - 1; i >= 0; i--) {
    const appended = tx.appendedRows[i];
    try {
      if (appended.rowNum <= appended.sheet.getLastRow()) appended.sheet.deleteRow(appended.rowNum);
      touchedSheets[appended.sheetName] = true;
    } catch (deleteError) {
      safeLog('ROLLBACK_APPEND_FAILED ' + appended.sheetName + '!' + appended.rowNum + ': ' + deleteError.message);
    }
  }

  Object.keys(touchedSheets).forEach(function(sheetName) {
    try { invalidateSheetCaches_(sheetName); } catch (cacheError) {}
  });
}

/**
 * Thêm một hàng mới vào sheet, tự động điền STT và sắp xếp dữ liệu theo thứ tự cột đã cho.
 * Đã tích hợp LockService để ngăn chặn Race Condition.
 * @param {string} sheetName Tên sheet đích.
 * @param {object} rowData Đối tượng chứa dữ liệu hàng mới.
 * @returns {Array<any>} Mảng giá trị của hàng mới được thêm.
 */
function appendRowToSheet_(sheetName, rowData) {
  if (ACTIVE_SHEET_WRITE_TRANSACTION_) {
    return appendRowToSheetUnlocked_(sheetName, rowData);
  }
  const lock = LockService.getScriptLock();
  try {
    lock.waitLock(30000); // Chờ tối đa 30 giây để có khóa
    return appendRowToSheetUnlocked_(sheetName, rowData);
  } catch (e) {
    safeLog(`CRITICAL ERROR in appendRowToSheet for ${sheetName}: ${e.message}`);
    throw new Error(`Lỗi khi thêm dữ liệu vào sheet ${sheetName}: ${e.message}`);
  } finally {
    if (lock.hasLock()) {
      lock.releaseLock();
    }
  }
}

function appendRowToSheetUnlocked_(sheetName, rowData) {
  const ss = SpreadsheetApp.openById(SPREADSHEET_ID);
  const sheet = ss.getSheetByName(sheetName);
  if (!sheet) throw new Error(`Sheet "${sheetName}" not found.`);

  const headers = getSheetHeaders_(sheetName);
  const newRowValues = new Array(headers.length).fill('');
  const lastDataRow = sheet.getLastRow();
  let nextStt = 1;
  if (lastDataRow > 3) {
    const sttColIndex = headers.indexOf('STT');
    if (sttColIndex !== -1) {
      const lastStt = sheet.getRange(lastDataRow, sttColIndex + 1).getValue();
      nextStt = (parseInt(lastStt) || 0) + 1;
    } else {
      nextStt = lastDataRow - 3 + 1;
    }
  }
  const sttIndex = headers.indexOf('STT');
  if (sttIndex !== -1) newRowValues[sttIndex] = nextStt;

  for (const key in rowData) {
    const colIndex = headers.indexOf(key);
    if (colIndex === -1) continue;
    let cellValue = rowData[key];
    if (String(key).includes('Ma_') || String(key).includes('_Ref')) cellValue = formatAsText(cellValue);
    newRowValues[colIndex] = cellValue;
  }

  const targetRow = lastDataRow + 1;
  sheet.getRange(targetRow, 1, 1, newRowValues.length).setValues([newRowValues]);
  recordTransactionAppend_(sheet, sheetName, targetRow);
  invalidateSheetCaches_(sheetName);
  return newRowValues;
}

/**
 * Cập nhật một hàng trong sheet dựa trên một giá trị trong cột khóa chính.
 * Đã tích hợp LockService để ngăn chặn Race Condition.
 * @param {string} sheetName Tên sheet đích.
 * @param {string} pkColumnName Tên cột khóa chính.
 * @param {any} pkValue Giá trị của khóa chính để tìm hàng.
 * @param {object} updateData Đối tượng chứa các trường cần cập nhật.
 * @returns {object} Kết quả thành công/thất bại.
 */
function updateRowInSheet_(sheetName, pkColumnName, pkValue, updateData) {
  if (ACTIVE_SHEET_WRITE_TRANSACTION_) {
    return updateRowInSheetUnlocked_(sheetName, pkColumnName, pkValue, updateData);
  }
  const lock = LockService.getScriptLock();
  try {
    lock.waitLock(30000); // Chờ tối đa 30 giây để có khóa
    return updateRowInSheetUnlocked_(sheetName, pkColumnName, pkValue, updateData);
  } catch (e) {
    safeLog(`CRITICAL ERROR in updateRowInSheet for ${sheetName}: ${e.message}`);
    throw new Error(`Lỗi khi cập nhật dữ liệu trong sheet ${sheetName}: ${e.message}`);
  } finally {
    if (lock.hasLock()) {
      lock.releaseLock();
    }
  }
}

function updateRowInSheetUnlocked_(sheetName, pkColumnName, pkValue, updateData) {
  const ss = getSS_();
  const sheet = ss.getSheetByName(sheetName);
  if (!sheet) throw new Error(`Sheet "${sheetName}" not found.`);
  const data = sheet.getDataRange().getValues();
  if (data.length <= 3) return { success: false, message: 'No data to update.' };
  const headers = data[2];
  const pkColIndex = headers.indexOf(pkColumnName);
  if (pkColIndex === -1) throw new Error(`Primary key column "${pkColumnName}" not found in sheet "${sheetName}".`);
  const inputPkValue = String(pkValue).replace(/[^\w\s-]/g, '').trim();

  for (let i = 3; i < data.length; i++) {
    const sheetPkValue = String(data[i][pkColIndex]).replace(/[^\w\s-]/g, '').trim();
    if (sheetPkValue !== inputPkValue) continue;
    const rowNum = i + 1;
    const rowRange = sheet.getRange(rowNum, 1, 1, headers.length);
    const rowValues = rowRange.getValues();
    snapshotTransactionRow_(sheet, sheetName, rowNum, headers.length);
    for (const key in updateData) {
      const colIndex = headers.indexOf(key);
      if (colIndex === -1) continue;
      let cellValue = updateData[key];
      if ((String(key).includes('Ma_') || String(key).includes('_Ref')) && cellValue !== null && cellValue !== undefined) {
        cellValue = formatAsText(cellValue);
      }
      rowValues[0][colIndex] = cellValue;
    }
    rowRange.setValues(rowValues);
    invalidateSheetCaches_(sheetName);
    return { success: true, message: 'Update successful.', rowNumber: rowNum };
  }
  return { success: false, message: 'Record not found.' };
}
/**
 * Cập nhật một hàng trong sheet dựa trên số hàng (row number).
 * @param {string} sheetName Tên sheet đích.
 * @param {number} rowNum Số hàng (1-based) để cập nhật.
 * @param {object} updateData Đối tượng chứa các trường cần cập nhật.
 */
function updateRowByNumber_(sheetName, rowNum, updateData) {
  return updateRowByNumberChecked_(sheetName, rowNum, '', '', updateData);
}

function updateRowByNumberChecked_(sheetName, rowNum, pkColumnName, expectedPkValue, updateData) {
  const ss = SpreadsheetApp.openById(SPREADSHEET_ID);
  const sheet = ss.getSheetByName(sheetName);
  if (!sheet) throw new Error(`Sheet "${sheetName}" not found.`);
  if (rowNum < 4) return { success: false, message: 'Số hàng không hợp lệ (phải >= 4).' };

  // Lấy tiêu đề để xác định chỉ số cột
  const headers = getSheetHeaders_(sheetName);
  const rowRange = sheet.getRange(rowNum, 1, 1, headers.length);
  const rowValues = rowRange.getValues();

  if (pkColumnName) {
    const pkColIndex = headers.indexOf(pkColumnName);
    if (pkColIndex === -1) throw new Error(`Không tìm thấy cột khóa "${pkColumnName}" trong sheet "${sheetName}".`);
    const actualPkValue = String(rowValues[0][pkColIndex] || '').trim();
    const expected = String(expectedPkValue || '').trim();
    if (!expected || actualPkValue !== expected) {
      return { success: false, message: 'Dữ liệu đã thay đổi vị trí. Vui lòng tải lại danh sách trước khi cập nhật.' };
    }
  }

  snapshotTransactionRow_(sheet, sheetName, rowNum, headers.length);
  
  for (const key in updateData) {
    const colIndex = headers.indexOf(key);
    if (colIndex !== -1) {
      let cellValue = updateData[key];
      
      // ÉP KIỂU CHUỖI TƯỜNG MINH CHO CÁC MÃ
      if ((String(key).includes('Ma_') || String(key).includes('_Ref')) && cellValue !== null && cellValue !== undefined) {
         cellValue = String(cellValue).trim();
      }
      rowValues[0][colIndex] = cellValue;
    }
  }
  rowRange.setValues(rowValues);
  invalidateSheetCaches_(sheetName);
  return { success: true, message: 'Update successful.' };
}
/**
 * Xóa một hàng khỏi sheet dựa trên giá trị trong cột khóa chính.
 * Đã tích hợp LockService để ngăn chặn Race Condition.
 * @param {string} sheetName Tên sheet đích.
 * @param {string} pkColumnName Tên cột khóa chính.
 * @param {any} pkValue Giá trị của khóa chính để tìm hàng.
 * @returns {object} Kết quả thành công/thất bại.
 */
function deleteRowFromSheet_(sheetName, pkColumnName, pkValue) {
  if (ACTIVE_SHEET_WRITE_TRANSACTION_) {
    return deleteRowFromSheetUnlocked_(sheetName, pkColumnName, pkValue);
  }
  const lock = LockService.getScriptLock();
  try {
    lock.waitLock(30000); // Chờ tối đa 30 giây để có khóa
    return deleteRowFromSheetUnlocked_(sheetName, pkColumnName, pkValue);
  } catch (e) {
    Logger.log(`CRITICAL ERROR in deleteRowFromSheet for ${sheetName}: ${e.message}`);
    throw new Error(`Lỗi khi xóa dữ liệu khỏi sheet ${sheetName}: ${e.message}`);
  } finally {
    if (lock.hasLock()) {
      lock.releaseLock();
    }
  }
}

function deleteRowFromSheetUnlocked_(sheetName, pkColumnName, pkValue) {
  const ss = SpreadsheetApp.openById(SPREADSHEET_ID);
  const sheet = ss.getSheetByName(sheetName);
  if (!sheet) throw new Error(`Sheet "${sheetName}" not found.`);
  const data = sheet.getDataRange().getValues();
  if (data.length <= 3) return { success: false, message: 'No data to delete.' };
  const headers = data[2];
  const pkColIndex = headers.indexOf(pkColumnName);
  if (pkColIndex === -1) throw new Error(`Primary key column "${pkColumnName}" not found in sheet "${sheetName}".`);

  for (let i = data.length - 1; i >= 3; i--) {
    if (String(data[i][pkColIndex]).trim() != String(pkValue).trim()) continue;
    const rowNum = i + 1;
    if (ACTIVE_SHEET_WRITE_TRANSACTION_) {
      const deletedRange = sheet.getRange(rowNum, 1, 1, headers.length);
      const deletedValues = deletedRange.getValues();
      const deletedFormulas = typeof deletedRange.getFormulas === 'function' ? deletedRange.getFormulas() : [];
      if (deletedFormulas.length) {
        for (let r = 0; r < deletedValues.length; r++) {
          for (let c = 0; c < deletedValues[r].length; c++) {
            if (deletedFormulas[r] && deletedFormulas[r][c]) deletedValues[r][c] = deletedFormulas[r][c];
          }
        }
      }
      ACTIVE_SHEET_WRITE_TRANSACTION_.deletedRows.push({
        sheet: sheet,
        sheetName: sheetName,
        rowNum: rowNum,
        width: headers.length,
        values: deletedValues
      });
    }
    sheet.deleteRow(rowNum);
    invalidateSheetCaches_(sheetName);
    return { success: true, message: 'Xóa thành công.' };
  }
  return { success: false, message: 'Không tìm thấy bản ghi để xóa.' };
}

//* Hàm tiện ích xóa cache Phân công.
function clearAssignmentCache_() {
    invalidateSheetCaches_(SHEET_NAMES.PHAN_CONG_PT);
    Logger.log("Code.gs: Đã xóa cache cho sheet PHAN_CONG_PT.");
}
/**
 * Xóa cache dịch vụ cho các sheet động (60s cache).
 * @param {string} sheetName Tên sheet cần xóa cache.
 */
function clearShortTermCacheForSheet_(sheetName) {
    const isShortTermCache = [
        SHEET_NAMES.LS_GIO_HD, 
        SHEET_NAMES.LS_GH, 
        SHEET_NAMES.NK_SC,
        SHEET_NAMES.LS_CV_SC, 
        SHEET_NAMES.PHAN_CONG_PT
    ].includes(sheetName);
    
    if (isShortTermCache) {
        invalidateSheetCaches_(sheetName);
        Logger.log(`Code.gs: Đã xóa cache ngắn hạn cho sheet: ${sheetName}`);
    }
}

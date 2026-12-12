// --- HÀM HỖ TRỢ ĐỌC/GHI DỮ LIỆU ---
const SHEET_VERSION_PROP_PREFIX = 'DATA_VER_';
const SHEET_VERSION_DEFAULT_TOKEN = '0';
const MAINTENANCE_PLAN_EQUIPMENT_VERSION_ = 'MAINTENANCE_PLAN_EQUIPMENT';
const EQUIPMENT_CATALOG_VERSION_ = 'EQUIPMENT_CATALOG';
// Each Apps Script execution has its own globals. Keep the receipt across cache invalidations.
const writtenDataVersions_ = {};
const CACHE_METRICS_FLUSH_INTERVAL_MS = 60000;
const CACHE_METRICS_PROP_KEY = 'CACHE_METRICS_LAST_SUMMARY_JSON';
const CACHE_ITEM_LIMIT_BYTES_ = 100 * 1024;
const CACHE_ITEM_WARNING_BYTES_ = 90 * 1024;
// CacheService giới hạn 100 KB cho mỗi khóa. Dùng ngưỡng 90 KB để
// chừa phần mã hóa nội bộ của nền tảng và chia payload lớn thành nhiều
// mục vật lý. Manifest luôn được ghi sau cùng nên không bao giờ đọc
// phải một bộ chunk dở dang.
const CACHE_SAFE_ITEM_BYTES_ = 90 * 1024;
const CACHE_CHUNK_FORMAT_VERSION_ = 1;
const STATIC_SHEET_CACHE_TTL_SECONDS_ = 21600;
const DYNAMIC_SHEET_CACHE_TTL_SECONDS_ = 1800;
// Không lưu nguyên khối sheet rất lớn: chi phí ghi hàng chục chunk
// làm chậm request lạnh. Các dải ngày và kết quả báo cáo vẫn
// được cache bình thường, nên lượt sau không phải đọc/tính lại.
const FULL_SHEET_CACHE_MAX_LOGICAL_BYTES_ = 512 * 1024;

// Hai cờ này chỉ được bật trong đúng lượt chạy công cụ đo hiệu năng.
// Mặc định false nên luồng nghiệp vụ vẫn đọc cache và không phải tính thêm
// dung lượng UTF-8 ở mỗi lần người dùng mở báo cáo.
var PERFORMANCE_CACHE_READ_BYPASS_ = false;
var CACHE_PAYLOAD_DIAGNOSTICS_ENABLED_ = false;

function createEmptyCacheMetricTotals_() {
    return {
        execHit: 0,
        serviceHit: 0,
        miss: 0,
        parseError: 0,
        serviceWriteOk: 0,
        serviceWriteFail: 0,
        serviceWriteSkipped: 0,
        readBytes: 0,
        writeAttemptBytes: 0,
        writeSuccessBytes: 0,
        writeFailBytes: 0,
        writeSkippedBytes: 0,
        largestPayloadBytes: 0,
        largestLogicalPayloadBytes: 0,
        oversizeCount: 0,
        chunkedRead: 0,
        chunkedWrite: 0,
        chunkCount: 0,
        logicalReadBytes: 0,
        logicalWriteBytes: 0,
        logicalSkippedBytes: 0,
        totalDurationMs: 0,
        calls: 0,
        durationByBucket: {
            execHit: 0,
            serviceHit: 0,
            miss: 0,
            parseError: 0,
            serviceWriteOk: 0,
            serviceWriteFail: 0,
            serviceWriteSkipped: 0
        }
    };
}

function getCacheBlobBaseKey_(cacheKey) {
    return `cache_blob_${digestToHex_(String(cacheKey || ''))}`;
}

function getCacheBlobManifestKey_(cacheKey) {
    return `${getCacheBlobBaseKey_(cacheKey)}_m`;
}

function getCacheBlobChunkKey_(cacheKey, index) {
    return `${getCacheBlobBaseKey_(cacheKey)}_${index}`;
}

function splitUtf8CachePayloadDetailed_(serializedValue, maxBytes) {
    const text = String(serializedValue == null ? '' : serializedValue);
    const limit = Math.max(1024, Number(maxBytes) || CACHE_SAFE_ITEM_BYTES_);
    const chunks = [];
    let startIndex = 0;
    let currentIndex = 0;
    let currentBytes = 0;
    let maxItemBytes = 0;

    // Duyệt thẳng chuỗi một lần. Bản cũ gọi hàm tính UTF-8 cho
    // từng ký tự, tạo hàng trăm nghìn lời gọi khi cache báo cáo lớn.
    // Cách này giữ nguyên ranh giới Unicode và giới hạn byte nhưng
    // chỉ cần một vòng lặp tuyến tính.
    while (currentIndex < text.length) {
        const code = text.charCodeAt(currentIndex);
        let charLength = 1;
        let charBytes = 3;
        if (code <= 0x7f) {
            charBytes = 1;
        } else if (code <= 0x7ff) {
            charBytes = 2;
        } else if (code >= 0xd800 && code <= 0xdbff && currentIndex + 1 < text.length) {
            const next = text.charCodeAt(currentIndex + 1);
            if (next >= 0xdc00 && next <= 0xdfff) {
                charLength = 2;
                charBytes = 4;
            }
        }
        if (currentIndex > startIndex && currentBytes + charBytes > limit) {
            chunks.push(text.slice(startIndex, currentIndex));
            maxItemBytes = Math.max(maxItemBytes, currentBytes);
            startIndex = currentIndex;
            currentBytes = 0;
        }
        currentBytes += charBytes;
        currentIndex += charLength;
    }
    if (currentIndex > startIndex || chunks.length === 0) {
        chunks.push(text.slice(startIndex, currentIndex));
        maxItemBytes = Math.max(maxItemBytes, currentBytes);
    }
    return { chunks: chunks, maxItemBytes: maxItemBytes };
}

function splitUtf8CachePayload_(serializedValue, maxBytes) {
    return splitUtf8CachePayloadDetailed_(serializedValue, maxBytes).chunks;
}

function removeCachePayload_(cache, cacheKey) {
    if (!cache || !cacheKey) return;
    let manifest = null;
    try {
        const manifestKey = getCacheBlobManifestKey_(cacheKey);
        const headerValues = typeof cache.getAll === 'function'
            ? (cache.getAll([manifestKey]) || {})
            : null;
        const manifestRaw = headerValues ? headerValues[manifestKey] : cache.get(manifestKey);
        if (manifestRaw) manifest = JSON.parse(manifestRaw);
    } catch (e) {}

    const keys = [String(cacheKey), getCacheBlobManifestKey_(cacheKey)];
    const count = manifest && Math.max(0, parseInt(manifest.chunkCount || 0, 10));
    for (let i = 0; i < count; i++) keys.push(getCacheBlobChunkKey_(cacheKey, i));
    try {
        if (typeof cache.removeAll === 'function') cache.removeAll(keys);
        else keys.forEach(key => cache.remove(key));
    } catch (e2) {
        keys.forEach(key => { try { cache.remove(key); } catch (ignore) {} });
    }
}

function getCachePayload_(cache, cacheKey) {
    if (!cache || !cacheKey) return null;

    // Tương thích cache một mục cũ và payload nhỏ hiện hành.
    const manifestKey = getCacheBlobManifestKey_(cacheKey);
    let directRaw;
    let manifestRaw;
    try {
        if (typeof cache.getAll === 'function') {
            const headerValues = cache.getAll([cacheKey, manifestKey]) || {};
            directRaw = headerValues[cacheKey];
            manifestRaw = headerValues[manifestKey];
        } else {
            directRaw = cache.get(cacheKey);
            if (!directRaw) manifestRaw = cache.get(manifestKey);
        }
    } catch (headerError) {
        // Cache is optional. Avoid another remote cache read after a transport error.
        return null;
    }
    if (directRaw !== null && directRaw !== undefined && directRaw !== '') {
        const directBytes = CACHE_PAYLOAD_DIAGNOSTICS_ENABLED_
            ? getUtf8ByteLength_(directRaw)
            : null;
        return {
            raw: directRaw,
            chunked: false,
            chunkCount: 1,
            maxItemBytes: directBytes,
            logicalBytes: directBytes
        };
    }

    if (!manifestRaw) return null;

    let manifest;
    try {
        manifest = JSON.parse(manifestRaw);
    } catch (e) {
        try { cache.remove(manifestKey); } catch (ignore) {}
        return null;
    }
    const chunkCount = Number(manifest && manifest.chunkCount);
    if (!manifest || manifest.version !== CACHE_CHUNK_FORMAT_VERSION_ || !Number.isSafeInteger(chunkCount) || chunkCount < 1) {
        removeCachePayload_(cache, cacheKey);
        return null;
    }

    const chunkKeys = [];
    for (let i = 0; i < chunkCount; i++) chunkKeys.push(getCacheBlobChunkKey_(cacheKey, i));
    let values = {};
    try {
        if (typeof cache.getAll === 'function') values = cache.getAll(chunkKeys) || {};
        else chunkKeys.forEach(key => { values[key] = cache.get(key); });
    } catch (e2) {
        return null;
    }

    const chunks = [];
    for (let j = 0; j < chunkKeys.length; j++) {
        const chunk = values[chunkKeys[j]];
        if (chunk === null || chunk === undefined) {
            removeCachePayload_(cache, cacheKey);
            return null;
        }
        chunks.push(chunk);
    }
    const raw = chunks.join('');
    const hasCharLength = Number.isFinite(Number(manifest.charLength));
    const payloadMismatch = hasCharLength
        ? raw.length !== Number(manifest.charLength)
        : (manifest.logicalBytes && getUtf8ByteLength_(raw) !== Number(manifest.logicalBytes));
    if (payloadMismatch) {
        removeCachePayload_(cache, cacheKey);
        return null;
    }
    return {
        raw: raw,
        chunked: true,
        chunkCount: chunkCount,
        maxItemBytes: Number(manifest.maxItemBytes || 0),
        logicalBytes: Number(manifest.logicalBytes || 0)
    };
}

function putCachePayload_(cache, cacheKey, serializedValue, expirationSeconds) {
    if (!cache || !cacheKey) return { success: false };
    const raw = String(serializedValue == null ? '' : serializedValue);
    const logicalBytes = getUtf8ByteLength_(raw);
    const ttl = Math.max(1, parseInt(expirationSeconds || 1, 10));

    if (logicalBytes <= CACHE_SAFE_ITEM_BYTES_) {
        removeCachePayload_(cache, cacheKey);
        try {
            cache.put(cacheKey, raw, ttl);
        } catch (error) {
            return { success: false, chunked: false, chunkCount: 1, maxItemBytes: logicalBytes, logicalBytes: logicalBytes, error: error };
        }
        return {
            success: true,
            chunked: false,
            chunkCount: 1,
            maxItemBytes: logicalBytes,
            logicalBytes: logicalBytes
        };
    }

    const splitResult = splitUtf8CachePayloadDetailed_(raw, CACHE_SAFE_ITEM_BYTES_);
    const chunks = splitResult.chunks;
    const chunkValues = {};
    chunks.forEach((chunk, index) => {
        chunkValues[getCacheBlobChunkKey_(cacheKey, index)] = chunk;
    });
    const maxItemBytes = splitResult.maxItemBytes;

    removeCachePayload_(cache, cacheKey);
    try {
        if (typeof cache.putAll === 'function') cache.putAll(chunkValues, ttl);
        else Object.keys(chunkValues).forEach(key => cache.put(key, chunkValues[key], ttl));
        cache.put(getCacheBlobManifestKey_(cacheKey), JSON.stringify({
            version: CACHE_CHUNK_FORMAT_VERSION_,
            chunkCount: chunks.length,
            charLength: raw.length,
            logicalBytes: logicalBytes,
            maxItemBytes: maxItemBytes
        }), ttl);
        return {
            success: true,
            chunked: true,
            chunkCount: chunks.length,
            maxItemBytes: maxItemBytes,
            logicalBytes: logicalBytes
        };
    } catch (error) {
        removeCachePayload_(cache, cacheKey);
        return {
            success: false,
            chunked: true,
            chunkCount: chunks.length,
            maxItemBytes: maxItemBytes,
            logicalBytes: logicalBytes,
            error: error
        };
    }
}

function getUtf8ByteLength_(value) {
    const text = String(value == null ? '' : value);
    let bytes = 0;
    for (let i = 0; i < text.length; i++) {
        const code = text.charCodeAt(i);
        if (code <= 0x7f) {
            bytes += 1;
        } else if (code <= 0x7ff) {
            bytes += 2;
        } else if (code >= 0xd800 && code <= 0xdbff && i + 1 < text.length) {
            const next = text.charCodeAt(i + 1);
            if (next >= 0xdc00 && next <= 0xdfff) {
                bytes += 4;
                i += 1;
            } else {
                bytes += 3;
            }
        } else {
            bytes += 3;
        }
    }
    return bytes;
}

function getCachePayloadBytesForDiagnostics_(serializedValue) {
    return CACHE_PAYLOAD_DIAGNOSTICS_ENABLED_
        ? getUtf8ByteLength_(serializedValue)
        : null;
}

function recordReportCacheMetric_(sourceName, bucket, durationMs, payloadBytes, logicalPayloadBytes, chunkCount) {
    if (!CACHE_PAYLOAD_DIAGNOSTICS_ENABLED_) return;
    recordCacheMetric_(sourceName, bucket, durationMs, payloadBytes, logicalPayloadBytes, chunkCount);
}

function isPerformanceCacheReadBypassed_() {
    return PERFORMANCE_CACHE_READ_BYPASS_ === true;
}

function getCacheMetricsStore_() {
    const key = '__CACHE_METRICS__';
    if (!EXEC_DATA_CACHE[key]) {
        EXEC_DATA_CACHE[key] = {
            startedAt: new Date().toISOString(),
            totals: createEmptyCacheMetricTotals_(),
            bySheet: {},
            // Không ghi Script Properties ngay ở lần đọc sheet đầu tiên của
            // mỗi request. Việc ghi thống kê chỉ là chẩn đoán, không được nằm
            // trên đường xử lý đăng nhập/Dashboard.
            lastFlushMs: Date.now()
        };
    }
    return EXEC_DATA_CACHE[key];
}

function recordCacheMetric_(sheetName, bucket, durationMs, payloadBytes, logicalPayloadBytes, chunkCount) {
    const store = getCacheMetricsStore_();
    const sheetKey = String(sheetName || 'UNKNOWN');
    if (!store.bySheet[sheetKey]) {
        store.bySheet[sheetKey] = createEmptyCacheMetricTotals_();
    }
    const sheetStat = store.bySheet[sheetKey];
    if (Object.prototype.hasOwnProperty.call(store.totals, bucket)) store.totals[bucket] += 1;
    if (Object.prototype.hasOwnProperty.call(sheetStat, bucket)) sheetStat[bucket] += 1;
    sheetStat.calls += 1;
    store.totals.calls += 1;
    const safeDurationMs = Math.max(0, parseInt(durationMs || 0, 10));
    sheetStat.totalDurationMs += safeDurationMs;
    store.totals.totalDurationMs += safeDurationMs;
    if (Object.prototype.hasOwnProperty.call(sheetStat.durationByBucket, bucket)) {
        sheetStat.durationByBucket[bucket] += safeDurationMs;
    }
    if (Object.prototype.hasOwnProperty.call(store.totals.durationByBucket, bucket)) {
        store.totals.durationByBucket[bucket] += safeDurationMs;
    }

    const safePayloadBytes = Number(payloadBytes);
    const safeLogicalPayloadBytes = Number(logicalPayloadBytes);
    const safeChunkCount = Math.max(0, parseInt(chunkCount || 0, 10));
    if (Number.isFinite(safePayloadBytes) && safePayloadBytes >= 0) {
        if (bucket === 'serviceHit' || bucket === 'parseError') {
            sheetStat.readBytes += safePayloadBytes;
            store.totals.readBytes += safePayloadBytes;
        }
        if (bucket === 'serviceWriteOk' || bucket === 'serviceWriteFail') {
            sheetStat.writeAttemptBytes += safePayloadBytes;
            store.totals.writeAttemptBytes += safePayloadBytes;
            if (bucket === 'serviceWriteOk') {
                sheetStat.writeSuccessBytes += safePayloadBytes;
                store.totals.writeSuccessBytes += safePayloadBytes;
            } else {
                sheetStat.writeFailBytes += safePayloadBytes;
                store.totals.writeFailBytes += safePayloadBytes;
            }
        }
        if (bucket === 'serviceWriteSkipped') {
            sheetStat.writeSkippedBytes += safePayloadBytes;
            store.totals.writeSkippedBytes += safePayloadBytes;
        }
        sheetStat.largestPayloadBytes = Math.max(sheetStat.largestPayloadBytes, safePayloadBytes);
        store.totals.largestPayloadBytes = Math.max(store.totals.largestPayloadBytes, safePayloadBytes);
        if (safePayloadBytes > CACHE_ITEM_LIMIT_BYTES_) {
            sheetStat.oversizeCount += 1;
            store.totals.oversizeCount += 1;
        }
    }
    if (Number.isFinite(safeLogicalPayloadBytes) && safeLogicalPayloadBytes >= 0) {
        sheetStat.largestLogicalPayloadBytes = Math.max(sheetStat.largestLogicalPayloadBytes, safeLogicalPayloadBytes);
        store.totals.largestLogicalPayloadBytes = Math.max(store.totals.largestLogicalPayloadBytes, safeLogicalPayloadBytes);
        if (bucket === 'serviceHit' || bucket === 'parseError') {
            sheetStat.logicalReadBytes += safeLogicalPayloadBytes;
            store.totals.logicalReadBytes += safeLogicalPayloadBytes;
        }
        if (bucket === 'serviceWriteOk' || bucket === 'serviceWriteFail') {
            sheetStat.logicalWriteBytes += safeLogicalPayloadBytes;
            store.totals.logicalWriteBytes += safeLogicalPayloadBytes;
        }
        if (bucket === 'serviceWriteSkipped') {
            sheetStat.logicalSkippedBytes += safeLogicalPayloadBytes;
            store.totals.logicalSkippedBytes += safeLogicalPayloadBytes;
        }
    }
    if (safeChunkCount > 1) {
        sheetStat.chunkCount += safeChunkCount;
        store.totals.chunkCount += safeChunkCount;
        if (bucket === 'serviceHit') {
            sheetStat.chunkedRead += 1;
            store.totals.chunkedRead += 1;
        }
        if (bucket === 'serviceWriteOk') {
            sheetStat.chunkedWrite += 1;
            store.totals.chunkedWrite += 1;
        }
    }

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

function getCacheMetricsSnapshot_() {
    const store = getCacheMetricsStore_();
    return {
        capturedAt: new Date().toISOString(),
        startedAt: store.startedAt,
        totals: store.totals,
        bySheet: store.bySheet,
        limits: {
            itemLimitBytes: CACHE_ITEM_LIMIT_BYTES_,
            warningBytes: CACHE_ITEM_WARNING_BYTES_
        }
    };
}

function getCacheMetricsSnapshot() {
    requireManagerSession_();
    return getCacheMetricsSnapshot_();
}

function getLastPersistedCacheMetrics() {
    requireManagerSession_();
    const raw = PropertiesService.getScriptProperties().getProperty(CACHE_METRICS_PROP_KEY);
    if (!raw) return null;
    try { return JSON.parse(raw); } catch (e) { return null; }
}

function resetCacheMetricsStore_() {
    EXEC_DATA_CACHE.__CACHE_METRICS__ = {
        startedAt: new Date().toISOString(),
        totals: createEmptyCacheMetricTotals_(),
        bySheet: {},
        lastFlushMs: 0
    };
}

function resetCacheMetrics() {
    requireManagerSession_();
    resetCacheMetricsStore_();
    return { success: true };
}

function getSheetVersionPropertyKey_(sheetName) {
    const normalized = String(sheetName || '')
        .trim()
        .replace(/[^A-Za-z0-9_]/g, '_');
    return SHEET_VERSION_PROP_PREFIX + normalized;
}

function getSheetVersionMap_(sheetNames, propertiesSnapshot) {
    const names = (sheetNames || [])
        .map(name => String(name || '').trim())
        .filter(name => !!name);
    if (names.length === 0) return {};

    const uniqueNames = Array.from(new Set(names));
    const cacheKey = '__SHEET_VERSION_MAP__';
    if (!propertiesSnapshot && EXEC_DATA_CACHE[cacheKey]) {
        const cachedMap = EXEC_DATA_CACHE[cacheKey];
        let hasAll = true;
        uniqueNames.forEach(name => {
            if (!Object.prototype.hasOwnProperty.call(cachedMap, name)) hasAll = false;
        });
        if (hasAll) return cachedMap;
    }

    const allProps = propertiesSnapshot || PropertiesService.getScriptProperties().getProperties();
    const map = propertiesSnapshot ? {} : EXEC_DATA_CACHE[cacheKey] || {};
    const cacheVersions = propertiesSnapshot ? null : EXEC_DATA_CACHE.__SHEET_READ_CACHE_VERSIONS__ || {};
    uniqueNames.forEach(name => {
        const propKey = getSheetVersionPropertyKey_(name);
        map[name] = String(allProps[propKey] || SHEET_VERSION_DEFAULT_TOKEN);
        if (cacheVersions) cacheVersions[name] = allProps['READ_CACHE_VERSION_' + name] || '';
    });
    if (!propertiesSnapshot) {
        EXEC_DATA_CACHE[cacheKey] = map;
        EXEC_DATA_CACHE.__SHEET_READ_CACHE_VERSIONS__ = cacheVersions;
    }
    return map;
}

function getSheetVersionToken_(sheetNames) {
    const names = (sheetNames || [])
        .map(name => String(name || '').trim())
        .filter(name => !!name);
    if (names.length === 0) return SHEET_VERSION_DEFAULT_TOKEN;

    if (names.includes('DM_PT')) names.push('DM_NHOM_PT');
    const uniqueSortedNames = Array.from(new Set(names)).sort();
    const versionMap = getSheetVersionMap_(uniqueSortedNames);
    const cacheVersions = EXEC_DATA_CACHE.__SHEET_READ_CACHE_VERSIONS__ || {};
    return uniqueSortedNames
        .map(name => {
            const version = String(versionMap[name] || SHEET_VERSION_DEFAULT_TOKEN);
            return cacheVersions[name] ? `${name}:${version}:${cacheVersions[name]}` : `${name}:${version}`;
        })
        .join('|');
}

function bumpSheetVersion_(sheetName, options) {
    const name = String(sheetName || '').trim();
    if (!name) return;

    const token = String(Date.now());
    const properties = PropertiesService.getScriptProperties();
    const affectsPlan = name === SHEET_NAMES.DM_PT && !options?.repairStartStatusOnly;
    const names = [name];
    if (affectsPlan) names.push(MAINTENANCE_PLAN_EQUIPMENT_VERSION_);
    if (affectsPlan && !options?.equipmentCatalogUnchanged) names.push(EQUIPMENT_CATALOG_VERSION_);
    if (names.length === 1) properties.setProperty(getSheetVersionPropertyKey_(name), token);
    else properties.setProperties(Object.fromEntries(names.map(key => [getSheetVersionPropertyKey_(key), token])));
    names.forEach(key => {
        writtenDataVersions_[key] = token;
        if (EXEC_DATA_CACHE.__SHEET_VERSION_MAP__) EXEC_DATA_CACHE.__SHEET_VERSION_MAP__[key] = token;
    });
}

// Snapshot nhẹ để các trình duyệt đang mở nhận biết dữ liệu đã được thay đổi qua app.
// Chỉ dùng phiên bản, không đọc lại nội dung sheet trong heartbeat.
function getClientDataVersions_(propertiesSnapshot) {
    const names = [
        SHEET_NAMES.DM_PT,
        MAINTENANCE_PLAN_EQUIPMENT_VERSION_,
        EQUIPMENT_CATALOG_VERSION_,
        SHEET_NAMES.DM_NHOM_PT,
        SHEET_NAMES.DM_NV,
        SHEET_NAMES.DM_HU_HONG,
        SHEET_NAMES.PHAN_CONG_PT,
        SHEET_NAMES.NK_SC,
        SHEET_NAMES.LS_GH,
        SHEET_NAMES.LS_CV_SC,
        SHEET_NAMES.LS_GIO_HD,
        SHEET_NAMES.NDK_HO_SO,
        'LOI_UNG_DUNG',
        SHEET_NAMES.CHI_TIET_HS,
        SHEET_NAMES.TON_DONG_PT,
        SHEET_NAMES.LK_TD_NK_SC,
        SHEET_NAMES.DM_CAP_BD,
        SHEET_NAMES.DM_DAC_TINH_PT,
        SHEET_NAMES.KH_BD_PT,
        SHEET_NAMES.NK_BD,
        SHEET_NAMES.LS_PHIEN_BD,
        SHEET_NAMES.LS_GIO_DC,
        SHEET_NAMES.LS_DAI_TU_DC,
        SHEET_NAMES.LS_AUDIT_LOG,
        'CONFIG_AGE_FACTORS',
        'CONFIG_CONVERSION_THRESHOLD',
        'CONFIG_CHECKLIST',
        'CONFIG_SESSION',
        'CONFIG_EMAIL',
        'CONFIG_ARCHIVE'
    ].filter(Boolean);
    const versions = getSheetVersionMap_(names, propertiesSnapshot);
    return Object.fromEntries(names.map(name => [name, versions[name]]));
}

const REPORT_RESULT_CACHE_VERSION = 'v6_20261013_period_repair_hours';
const REPORT_RESULT_CACHE_TTL_SECONDS = 1800;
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
    const manualBustExecKey = '__REPORT_MANUAL_CACHE_BUST_TOKEN__';
    if (!Object.prototype.hasOwnProperty.call(EXEC_DATA_CACHE, manualBustExecKey)) {
        try {
            EXEC_DATA_CACHE[manualBustExecKey] = String(
                PropertiesService.getScriptProperties().getProperty('MANUAL_CACHE_BUST_TOKEN') || '0'
            );
        } catch (e) {
            EXEC_DATA_CACHE[manualBustExecKey] = '0';
        }
    }
    const manualBustHash = digestToHex_(EXEC_DATA_CACHE[manualBustExecKey]);
    const paramsHash = digestToHex_(paramsJson);
    return `report_${REPORT_RESULT_CACHE_VERSION}_${normalizedReportName}_${sheetTokenHash}_${manualBustHash}_${paramsHash}`;
}

function tryGetReportResultCache_(reportName, params, relatedSheets, forceRefresh = false) {
    if (!REPORT_RESULT_CACHE_ENABLED) {
        return { hit: false, key: null, value: null };
    }
    const cacheKey = makeReportResultCacheKey_(reportName, params, relatedSheets);
    const metricKey = `REPORT:${String(reportName || 'unknown')}`;
    const startedAt = Date.now();
    if (!forceRefresh && Object.prototype.hasOwnProperty.call(EXEC_DATA_CACHE, cacheKey)) {
        if (typeof qlbtRecordReportCacheHit_ === 'function') qlbtRecordReportCacheHit_();
        recordReportCacheMetric_(metricKey, 'execHit', Date.now() - startedAt);
        return { hit: true, key: cacheKey, value: EXEC_DATA_CACHE[cacheKey], metricKey: metricKey };
    }
    if (forceRefresh || isPerformanceCacheReadBypassed_()) {
        recordReportCacheMetric_(metricKey, 'miss', Date.now() - startedAt);
        return { hit: false, key: cacheKey, value: null, metricKey: metricKey, bypassed: true };
    }

    if (!REPORT_RESULT_CACHE_USE_SCRIPT_CACHE) {
        recordReportCacheMetric_(metricKey, 'miss', Date.now() - startedAt);
        return { hit: false, key: cacheKey, value: null, metricKey: metricKey };
    }

    const scriptCache = CacheService.getScriptCache();
    const cachedPayload = getCachePayload_(scriptCache, cacheKey);
    if (cachedPayload && cachedPayload.raw) {
        const cachedRaw = cachedPayload.raw;
        try {
            const parsed = JSON.parse(cachedRaw, (key, value) => {
                if (typeof value === 'string' && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/.test(value)) {
                    return new Date(value);
                }
                return value;
            });
            EXEC_DATA_CACHE[cacheKey] = parsed;
            if (typeof qlbtRecordReportCacheHit_ === 'function') qlbtRecordReportCacheHit_();
            recordReportCacheMetric_(
                metricKey,
                'serviceHit',
                Date.now() - startedAt,
                cachedPayload.maxItemBytes,
                cachedPayload.logicalBytes,
                cachedPayload.chunkCount
            );
            return { hit: true, key: cacheKey, value: parsed, metricKey: metricKey };
        } catch (e) {
            removeCachePayload_(scriptCache, cacheKey);
            recordReportCacheMetric_(
                metricKey,
                'parseError',
                Date.now() - startedAt,
                cachedPayload.maxItemBytes,
                cachedPayload.logicalBytes,
                cachedPayload.chunkCount
            );
        }
    }
    recordReportCacheMetric_(metricKey, 'miss', Date.now() - startedAt);
    return { hit: false, key: cacheKey, value: null, metricKey: metricKey };
}

function saveReportResultCache_(cacheEntry, value, ttlSeconds) {
    if (!REPORT_RESULT_CACHE_ENABLED || !cacheEntry || !cacheEntry.key) return value;
    EXEC_DATA_CACHE[cacheEntry.key] = value;
    if (!REPORT_RESULT_CACHE_USE_SCRIPT_CACHE) return value;
    let serialized;
    try {
        serialized = JSON.stringify(value);
    } catch (e) {
        recordReportCacheMetric_(cacheEntry.metricKey || 'REPORT:unknown', 'serviceWriteFail', 0);
        return value;
    }
    const startedAt = Date.now();
    const writeResult = putCachePayload_(
        CacheService.getScriptCache(),
        cacheEntry.key,
        serialized,
        ttlSeconds || REPORT_RESULT_CACHE_TTL_SECONDS
    );
    recordReportCacheMetric_(
        cacheEntry.metricKey || 'REPORT:unknown',
        writeResult.success ? 'serviceWriteOk' : 'serviceWriteFail',
        Date.now() - startedAt,
        writeResult.maxItemBytes,
        writeResult.logicalBytes,
        writeResult.chunkCount
    );
    return value;
}

/**
 * Lấy dữ liệu từ cache (nếu có) hoặc từ sheet (nếu chưa có trong cache).
 * @param {string} sheetName Tên của sheet.
 * @returns {Array<object>} Mảng các đối tượng dữ liệu.
 */
function getCachedSheetData_(sheetName) {
  const invoke=()=>getCachedSheetData_MeasuredImpl_(sheetName);
  return typeof operationPerformanceStage_==='function'?operationPerformanceStage_("cachedReadMs",invoke):invoke();
}

function getCachedSheetData_MeasuredImpl_(sheetName) {
    const t0 = Date.now();
    // 1. Kiểm tra EXEC_DATA_CACHE trước (Nhanh nhất)
    if (EXEC_DATA_CACHE[sheetName]) {
        recordCacheMetric_(sheetName, 'execHit', Date.now() - t0);
        return EXEC_DATA_CACHE[sheetName];
    }

    const cache = CacheService.getScriptCache(); 
    const cacheKey = `data_${sheetName}`;
    
    // Định nghĩa các loại Sheet để quyết định thời gian cache
    const isStaticSheet = [SHEET_NAMES.DM_PT, SHEET_NAMES.DM_NV, SHEET_NAMES.DM_HU_HONG, SHEET_NAMES.DM_CAP_BD, SHEET_NAMES.DM_DAC_TINH_PT].includes(sheetName);
    const isShortTermCache = [
        SHEET_NAMES.LS_GIO_HD, 
        SHEET_NAMES.LS_GH, 
        SHEET_NAMES.NK_SC,
        SHEET_NAMES.LS_CV_SC, 
        SHEET_NAMES.PHAN_CONG_PT,
        SHEET_NAMES.KH_BD_PT,
        SHEET_NAMES.NK_BD,
        SHEET_NAMES.LS_PHIEN_BD,
        SHEET_NAMES.LS_DAI_TU_DC
    ].includes(sheetName);
    
    // 2. Thử lấy từ CacheService (Dịch vụ)
    if (!isPerformanceCacheReadBypassed_() && (isStaticSheet || isShortTermCache)) {
        const cachedPayload = getCachePayload_(cache, cacheKey);
        if (cachedPayload && cachedPayload.raw) {
            const cached = cachedPayload.raw;
            try {
                const dataFromCache = JSON.parse(cached, (key, value) => {
                    // TỐI ƯU: Khôi phục lại đối tượng Date khi parse từ JSON
                    if (typeof value === 'string' && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/.test(value)) {
                        return new Date(value);
                    }
                    return value;
                });
                if (!Array.isArray(dataFromCache)) throw new Error('Cache dữ liệu sheet không hợp lệ.');
                EXEC_DATA_CACHE[sheetName] = dataFromCache; // Đẩy vào Exec Cache
                safeLog(`Code.gs: Đã lấy dữ liệu '${sheetName}' từ Cache Dịch vụ.`);
                recordCacheMetric_(
                    sheetName,
                    'serviceHit',
                    Date.now() - t0,
                    cachedPayload.maxItemBytes,
                    cachedPayload.logicalBytes,
                    cachedPayload.chunkCount
                );
                return dataFromCache;
            } catch (e) {
                safeLog(`Code.gs: Lỗi parse cache cho ${sheetName}: ${e.message}`);
                removeCachePayload_(cache, cacheKey);
                recordCacheMetric_(
                    sheetName,
                    'parseError',
                    Date.now() - t0,
                    cachedPayload.maxItemBytes,
                    cachedPayload.logicalBytes,
                    cachedPayload.chunkCount
                );
            }
        }
    }
    
    // 3. Nếu không có trong bất kỳ cache nào, nạp trực tiếp từ Sheet
    const freshData = getSheetDataOptimized_(sheetName);
    recordCacheMetric_(sheetName, 'miss', Date.now() - t0);
    
    // 4. Lưu lại vào CacheService nếu hợp lệ
    if (isStaticSheet || isShortTermCache) {
        // Dữ liệu chỉnh qua app được invalidate ngay và tăng phiên bản.
        // TTL dài hơn giảm lần đọc Sheet mà không làm trì hoãn thay đổi
        // giữa các trình duyệt đang mở.
        const expiration = isStaticSheet
            ? STATIC_SHEET_CACHE_TTL_SECONDS_
            : DYNAMIC_SHEET_CACHE_TTL_SECONDS_;
        let serialized;
        try {
            serialized = JSON.stringify(freshData);
        } catch (e) {
            safeLog(`Code.gs: Không thể chuyển dữ liệu cache ${sheetName} sang JSON: ${e.message}`);
            recordCacheMetric_(sheetName, 'serviceWriteFail', Date.now() - t0);
            return freshData;
        }
        const fullSheetLogicalBytes = getUtf8ByteLength_(serialized);
        if (fullSheetLogicalBytes > FULL_SHEET_CACHE_MAX_LOGICAL_BYTES_) {
            safeLog(`Code.gs: Bỏ qua cache nguyên sheet '${sheetName}' (${fullSheetLogicalBytes} bytes); cache dải/kết quả vẫn được sử dụng.`);
            recordCacheMetric_(sheetName, 'serviceWriteSkipped', Date.now() - t0, 0, fullSheetLogicalBytes, 0);
            return freshData;
        }
        const writeResult = putCachePayload_(cache, cacheKey, serialized, expiration);
        if (writeResult.success) {
            safeLog(`Code.gs: Đã ghi dữ liệu '${sheetName}' vào Cache Dịch vụ (${expiration}s).`);
            recordCacheMetric_(sheetName, 'serviceWriteOk', Date.now() - t0, writeResult.maxItemBytes, writeResult.logicalBytes, writeResult.chunkCount);
        } else {
            safeLog(`Code.gs: Không thể ghi cache cho ${sheetName}: ${writeResult.error ? writeResult.error.message : 'Lỗi không xác định'}`);
            recordCacheMetric_(sheetName, 'serviceWriteFail', Date.now() - t0, writeResult.maxItemBytes, writeResult.logicalBytes, writeResult.chunkCount);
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
  const invoke=()=>getSheetDataOptimized_MeasuredImpl_(sheetName);
  return typeof operationPerformanceStage_==='function'?operationPerformanceStage_("sheetReadMs",invoke):invoke();
}

function getSheetDataOptimized_MeasuredImpl_(sheetName) {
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
    
    if (!sheet) {
      safeLog(`Code.gs: Sheet not found in both files: ${sheetName}`);
      return [];
    }
    const lastRow = sheet.getLastRow();
    if (lastRow <= 3) {
        safeLog(`Code.gs: Sheet ${sheetName} has no data rows.`);
        return [];
    }
    const lastCol = sheet.getLastColumn();
    const values = sheet.getRange(3, 1, lastRow - 2, lastCol).getValues();
    const headers = values.shift().map(h => String(h).trim());
    if (typeof equipmentInsightRememberPhysicalRead_ === 'function') equipmentInsightRememberPhysicalRead_(sheet, headers, values);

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
 * Đọc một hình chiếu nhỏ của sheet cho các báo cáo nặng.
 *
 * Hàm này giữ nguyên giá trị gốc (kể cả Date) như getSheetDataOptimized_,
 * nhưng chỉ đọc khoảng cột bao quanh các trường thực sự cần. Kết quả chỉ
 * giữ trong execution cache; cache kết quả báo cáo phía trên vẫn chịu trách
 * nhiệm lưu giữa các lần chạy, tránh ghi thêm một payload lớn trùng lặp.
 *
 * @param {string} sheetName Tên sheet.
 * @param {Array<string>} requestedColumns Danh sách tên cột cần trả về.
 * @returns {Array<object>} Dữ liệu chỉ gồm các cột đã yêu cầu.
 */
function getProjectedSheetData_(sheetName, requestedColumns) {
  const columns = Array.from(new Set((requestedColumns || [])
    .map(columnName => String(columnName || '').trim())
    .filter(Boolean)));
  if (columns.length === 0) return [];

  const projectionKey = `__PROJECTED_SHEET__${sheetName}__${columns.join('|')}`;
  if (EXEC_DATA_CACHE[projectionKey]) return EXEC_DATA_CACHE[projectionKey];

  try {
    const ss = getSS_();
    let sheet = ss ? ss.getSheetByName(sheetName) : null;
    if (!sheet) {
      const deepSs = getDeepSS_();
      if (deepSs) sheet = deepSs.getSheetByName(sheetName);
    }
    if (!sheet || sheet.getLastRow() <= 3) {
      EXEC_DATA_CACHE[projectionKey] = [];
      return [];
    }

    const lastCol = sheet.getLastColumn();
    const headers = sheet.getRange(3, 1, 1, lastCol).getValues()[0]
      .map(header => String(header || '').trim());
    const requestedIndexes = columns.map(columnName => headers.indexOf(columnName));
    const existingIndexes = requestedIndexes.filter(index => index >= 0);
    if (existingIndexes.length === 0) {
      EXEC_DATA_CACHE[projectionKey] = [];
      return [];
    }

    const firstIndex = Math.min.apply(null, existingIndexes);
    const lastIndex = Math.max.apply(null, existingIndexes);
    const values = sheet.getRange(4, firstIndex + 1, sheet.getLastRow() - 3, lastIndex - firstIndex + 1).getValues();
    const projectedRows = values.map(row => {
      const result = {};
      columns.forEach((columnName, requestedIndex) => {
        const absoluteIndex = requestedIndexes[requestedIndex];
        const value = absoluteIndex >= 0 ? row[absoluteIndex - firstIndex] : '';
        result[columnName] = (value === '' || value === null || value === undefined) ? '' : value;
      });
      return result;
    });

    EXEC_DATA_CACHE[projectionKey] = projectedRows;
    return projectedRows;
  } catch (error) {
    safeLog(`CRITICAL ERROR in getProjectedSheetData_ for ${sheetName}: ${error.message}`);
    throw new Error(`Lỗi khi đọc dữ liệu rút gọn từ sheet ${sheetName}: ${error.message}`);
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

// Đọc lại dữ liệu không phát tín hiệu thay đổi nghiệp vụ sang các trình duyệt khác.
function clearSheetReadCaches_(sheetName) {
    const cache = CacheService.getScriptCache();
    removeCachePayload_(cache, `data_${sheetName}`);
    clearExecCache(sheetName);
}

function refreshSheetReadCaches_(sheetNames) {
    const token = String(Date.now());
    const cacheVersions = EXEC_DATA_CACHE.__SHEET_READ_CACHE_VERSIONS__ || {};
    const properties = {};
    sheetNames.forEach(name => {
        clearSheetReadCaches_(name);
        properties['READ_CACHE_VERSION_' + name] = token;
        cacheVersions[name] = token;
    });
    PropertiesService.getScriptProperties().setProperties(properties);
    EXEC_DATA_CACHE.__SHEET_READ_CACHE_VERSIONS__ = cacheVersions;
}

/** Xóa cache và thông báo phiên bản mới sau khi dữ liệu thay đổi. */
function invalidateSheetCaches_(sheetName, options) {
    clearSheetReadCaches_(sheetName);
    bumpSheetVersion_(sheetName, options);
    Logger.log(`Code.gs: invalidateSheetCaches -> ${sheetName}`);
}

// Giao dịch ghi mức ứng dụng cho các nghiệp vụ phải cập nhật nhiều sheet.
// Apps Script/Sheets không có transaction thật; cơ chế này giữ ScriptLock,
// chụp lại từng dòng trước lần ghi đầu tiên và hoàn tác nếu một bước bị lỗi.
var ACTIVE_SHEET_WRITE_TRANSACTION_ = null;

function literalSheetText_(value) {
  return typeof value === 'string' && value.charAt(0) === '=' ? "'" + value : value;
}

function runSheetWriteTransaction_(callback, options) {
  if (ACTIVE_SHEET_WRITE_TRANSACTION_) return callback();

  const lock = LockService.getScriptLock();
  const lockStartedAt=Date.now();
  try {
    if (options && options.nonBlocking === true) {
      if (!lock.tryLock(1)) {
        const busyError = new Error('Hệ thống đang ghi dữ liệu. Báo cáo lỗi vẫn được giữ để gửi sau.');
        busyError.code = 'APP_SUPPORT_BUSY';
        throw busyError;
      }
    } else lock.waitLock(30000);
  }
  finally { if(typeof recordOperationTiming_==='function')recordOperationTiming_('lockWaitMs',lockStartedAt); }
  ACTIVE_SHEET_WRITE_TRANSACTION_ = {
    rowSnapshots: {},
    rowSnapshotOrder: [],
    appendedRows: [],
    deletedRows: []
  };

  let recoveryTracked = false;
  try {
    if (typeof beginRecoveryTrackedWrite_ === 'function') recoveryTracked = beginRecoveryTrackedWrite_();
    return callback();
  } catch (error) {
    const rollbackErrors = rollbackActiveSheetWriteTransaction_();
    if (rollbackErrors.length) {
      if (typeof QLBT_RECOVERY_WRITE_FAILED_ !== 'undefined') QLBT_RECOVERY_WRITE_FAILED_ = true;
      throw new Error(error.message + ' Không phục hồi đủ giao dịch: ' + rollbackErrors.join(', ') + '. Giữ dấu mốc WRITING để đối chiếu trước khi sao lưu.');
    }
    throw error;
  } finally {
    ACTIVE_SHEET_WRITE_TRANSACTION_ = null;
    try { if (typeof endRecoveryTrackedWrite_ === 'function') endRecoveryTrackedWrite_(recoveryTracked); }
    catch (recoveryStateError) { safeLog('Không hoàn tất dấu mốc DR: ' + recoveryStateError.message); }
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

function snapshotTransactionRowValues_(sheet, sheetName, rowNum, width, rowValues) {
  if (!ACTIVE_SHEET_WRITE_TRANSACTION_) return;
  const key = String(sheetName) + ':' + String(rowNum);
  if (ACTIVE_SHEET_WRITE_TRANSACTION_.rowSnapshots[key]) return;
  ACTIVE_SHEET_WRITE_TRANSACTION_.rowSnapshots[key] = {
    sheet: sheet,
    sheetName: sheetName,
    rowNum: rowNum,
    width: width,
    values: [Array.isArray(rowValues) ? rowValues.slice(0, width) : []]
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
  if (!tx) return [];
  const touchedSheets = {};
  const errors = [];

  for (let i = tx.deletedRows.length - 1; i >= 0; i--) {
    const deleted = tx.deletedRows[i];
    try {
      deleted.sheet.insertRowsBefore(deleted.rowNum, 1);
      deleted.sheet.getRange(deleted.rowNum, 1, 1, deleted.width).setValues(deleted.values);
      touchedSheets[deleted.sheetName] = true;
    } catch (insertError) {
      errors.push(deleted.sheetName + '!' + deleted.rowNum);
      safeLog('ROLLBACK_DELETE_FAILED ' + deleted.sheetName + '!' + deleted.rowNum + ': ' + insertError.message);
    }
  }

  for (let i = tx.rowSnapshotOrder.length - 1; i >= 0; i--) {
    const snapshot = tx.rowSnapshots[tx.rowSnapshotOrder[i]];
    try {
      snapshot.sheet.getRange(snapshot.rowNum, 1, 1, snapshot.width).setValues(snapshot.values);
      touchedSheets[snapshot.sheetName] = true;
    } catch (restoreError) {
      errors.push(snapshot.sheetName + '!' + snapshot.rowNum);
      safeLog('ROLLBACK_ROW_FAILED ' + snapshot.sheetName + '!' + snapshot.rowNum + ': ' + restoreError.message);
    }
  }

  for (let i = tx.appendedRows.length - 1; i >= 0; i--) {
    const appended = tx.appendedRows[i];
    try {
      if (appended.rowNum <= appended.sheet.getLastRow()) appended.sheet.deleteRow(appended.rowNum);
      touchedSheets[appended.sheetName] = true;
    } catch (deleteError) {
      errors.push(appended.sheetName + '!' + appended.rowNum);
      safeLog('ROLLBACK_APPEND_FAILED ' + appended.sheetName + '!' + appended.rowNum + ': ' + deleteError.message);
    }
  }

  Object.keys(touchedSheets).forEach(function(sheetName) {
    try { invalidateSheetCaches_(sheetName); } catch (cacheError) {}
  });
  return errors;
}

/**
 * Thêm một hàng mới vào sheet, tự động điền STT và sắp xếp dữ liệu theo thứ tự cột đã cho.
 * Đã tích hợp LockService để ngăn chặn Race Condition.
 * @param {string} sheetName Tên sheet đích.
 * @param {object} rowData Đối tượng chứa dữ liệu hàng mới.
 * @returns {Array<any>} Mảng giá trị của hàng mới được thêm.
 */
function isEmployeeCodeColumn_(columnName) {
  const name = String(columnName == null ? '' : columnName).trim().toUpperCase();
  return name === 'MA_NV'
    || name === 'MA_NV_REF'
    || name.indexOf('MA_NV_') === 0
    || name.indexOf('NGUOI_') === 0;
}

function normalizeEmployeeCodeForWrite_(value) {
  return value == null ? '' : String(value).trim();
}

/**
 * Định dạng các ô mã nhân viên là Plain text trước khi ghi để Google Sheets
 * không chuyển 0886 thành 886. Căn trái giúp dữ liệu mới hiển thị thống nhất.
 */
function prepareEmployeeCodeColumnsForWrite_(sheet, headers, startRow, rowCount) {
  if (!sheet || !Array.isArray(headers) || !startRow || !rowCount) return;
  headers.forEach(function(header, columnIndex) {
    if (!isEmployeeCodeColumn_(header)) return;
    const range = sheet.getRange(startRow, columnIndex + 1, rowCount, 1);
    if (range && typeof range.setNumberFormat === 'function') range.setNumberFormat('@');
    if (range && typeof range.setHorizontalAlignment === 'function') range.setHorizontalAlignment('left');
  });
}

function appendRowToSheet_(sheetName, rowData) {
  const invoke=()=>appendRowToSheet_MeasuredImpl_(sheetName,rowData);
  return typeof operationPerformanceStage_==='function'?operationPerformanceStage_("sheetWriteMs",invoke):invoke();
}

function appendRowToSheet_MeasuredImpl_(sheetName, rowData) {
  if (ACTIVE_SHEET_WRITE_TRANSACTION_) {
    return appendRowToSheetUnlocked_(sheetName, rowData);
  }
  const lock = LockService.getScriptLock();
  let recoveryTracked = false;
  try {
    lock.waitLock(30000); // Chờ tối đa 30 giây để có khóa
    if (typeof beginRecoveryTrackedWrite_ === 'function') recoveryTracked = beginRecoveryTrackedWrite_();
    return appendRowToSheetUnlocked_(sheetName, rowData);
  } catch (e) {
    safeLog(`CRITICAL ERROR in appendRowToSheet for ${sheetName}: ${e.message}`);
    throw new Error(`Lỗi khi thêm dữ liệu vào sheet ${sheetName}: ${e.message}`);
  } finally {
    try { if (typeof endRecoveryTrackedWrite_ === 'function') endRecoveryTrackedWrite_(recoveryTracked); }
    catch (e) { safeLog('Dấu mốc DR: ' + e.message); }
    if (lock.hasLock()) {
      lock.releaseLock();
    }
  }
}

function appendRowToSheetUnlocked_(sheetName, rowData) {
  const ss = getSS_();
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
    if (isEmployeeCodeColumn_(key)) cellValue = normalizeEmployeeCodeForWrite_(cellValue);
    else if (String(key).includes('Ma_') || String(key).includes('_Ref')) cellValue = formatAsText(cellValue);
    newRowValues[colIndex] = literalSheetText_(cellValue);
  }

  const targetRow = lastDataRow + 1;
  prepareEmployeeCodeColumnsForWrite_(sheet, headers, targetRow, 1);
  sheet.getRange(targetRow, 1, 1, newRowValues.length).setValues([newRowValues]);
  recordTransactionAppend_(sheet, sheetName, targetRow);
  invalidateSheetCaches_(sheetName);
  return newRowValues;
}

/**
 * Thêm nhiều hàng trong một lần ghi. Cache/version chỉ bị vô hiệu hóa một lần.
 * Hàm này giữ nguyên quy tắc STT và định dạng mã của appendRowToSheet_.
 */
function appendRowsToSheet_(sheetName, rowDataList) {
  const invoke=()=>appendRowsToSheet_MeasuredImpl_(sheetName,rowDataList);
  return typeof operationPerformanceStage_==='function'?operationPerformanceStage_("sheetWriteMs",invoke):invoke();
}

function appendRowsToSheet_MeasuredImpl_(sheetName, rowDataList) {
  const rows = Array.isArray(rowDataList) ? rowDataList : [];
  if (rows.length === 0) return [];
  if (ACTIVE_SHEET_WRITE_TRANSACTION_) return appendRowsToSheetUnlocked_(sheetName, rows);

  const lock = LockService.getScriptLock();
  let recoveryTracked = false;
  try {
    lock.waitLock(30000);
    if (typeof beginRecoveryTrackedWrite_ === 'function') recoveryTracked = beginRecoveryTrackedWrite_();
    return appendRowsToSheetUnlocked_(sheetName, rows);
  } finally {
    try { if (typeof endRecoveryTrackedWrite_ === 'function') endRecoveryTrackedWrite_(recoveryTracked); }
    catch (e) { safeLog('Dấu mốc DR: ' + e.message); }
    try { if (lock.hasLock()) lock.releaseLock(); } catch (e) {}
  }
}

function appendRowsToSheetUnlocked_(sheetName, rowDataList, physicalSheet) {
  const sheet = physicalSheet || getSS_().getSheetByName(sheetName);
  if (!sheet) throw new Error(`Sheet "${sheetName}" not found.`);

  const headers = (physicalSheet ? sheet.getRange(3, 1, 1, sheet.getLastColumn()).getValues()[0] :
    typeof getWriteHeadersCached_ === 'function' ? getWriteHeadersCached_(sheetName) : getSheetHeaders_(sheetName))
    .map(value => String(value || '').trim());
  const lastDataRow = sheet.getLastRow();
  const sttIndex = headers.indexOf('STT');
  let nextStt = 1;
  if (lastDataRow > 3) {
    nextStt = sttIndex !== -1
      ? (parseInt(sheet.getRange(lastDataRow, sttIndex + 1).getValue(), 10) || 0) + 1
      : lastDataRow - 2;
  }

  const values = rowDataList.map(function(rowData, rowOffset) {
    const newRowValues = new Array(headers.length).fill('');
    if (sttIndex !== -1) newRowValues[sttIndex] = nextStt + rowOffset;
    Object.keys(rowData || {}).forEach(function(key) {
      const colIndex = headers.indexOf(key);
      if (colIndex === -1) return;
      let cellValue = rowData[key];
      if (isEmployeeCodeColumn_(key)) cellValue = normalizeEmployeeCodeForWrite_(cellValue);
      else if (String(key).includes('Ma_') || String(key).includes('_Ref')) cellValue = formatAsText(cellValue);
      newRowValues[colIndex] = literalSheetText_(cellValue);
    });
    return newRowValues;
  });

  const targetRow = lastDataRow + 1;
  prepareEmployeeCodeColumnsForWrite_(sheet, headers, targetRow, values.length);
  sheet.getRange(targetRow, 1, values.length, headers.length).setValues(values);
  values.forEach(function(_, index) {
    recordTransactionAppend_(sheet, sheetName, targetRow + index);
  });
  invalidateSheetCaches_(sheetName);
  return values;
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
// Đọc cột khóa và đúng dòng hiện tại; tính patch trong cùng khóa, kiểm tra khóa
// lần nữa khi ghi. Dùng cho khôi phục DM_PT sau SC, không tin snapshot UI/cache.
function updateRowWithCurrentData_(sheetName, pkColumnName, pkValue, buildPatch) {
  const invoke=()=>updateRowWithCurrentData_MeasuredImpl_(sheetName,pkColumnName,pkValue,buildPatch);
  return typeof operationPerformanceStage_==='function'?operationPerformanceStage_("equipmentRestoreMs",invoke):invoke();
}

function updateRowWithCurrentData_MeasuredImpl_(sheetName, pkColumnName, pkValue, buildPatch) {
  if(!ACTIVE_SHEET_WRITE_TRANSACTION_)return runSheetWriteTransaction_(function() { return updateRowWithCurrentData_(sheetName,pkColumnName,pkValue,buildPatch); });
  const sheet=getSS_().getSheetByName(sheetName);
  if(!sheet)throw new Error('Không tìm thấy sheet '+sheetName);
  const last=sheet.getLastRow();
  if(last<=3)return {success:false,found:false};
  const headers=sheet.getRange(3,1,1,sheet.getLastColumn()).getValues()[0].map(function(value) { return String(value||'').trim(); });
  const pkIndex=headers.indexOf(pkColumnName);
  if(pkIndex<0)throw new Error('Không tìm thấy cột khóa '+pkColumnName);
  const expected=String(pkValue||'').trim(),keys=sheet.getRange(4,pkIndex+1,last-3,1).getValues();
  const index=keys.findIndex(function(row) { return String(row[0]||'').trim()===expected; });
  if(index<0)return {success:false,found:false};
  const rowNumber=index+4,values=sheet.getRange(rowNumber,1,1,headers.length).getValues()[0],current={};
  headers.forEach(function(key,i) { current[key]=values[i]==null?'':values[i]; });
  if(String(current[pkColumnName]||'').trim()!==expected)throw new Error('Dữ liệu đã thay đổi vị trí. Vui lòng tải lại.');
  return updateRowsByNumberCheckedBatch_(sheetName,pkColumnName,[{rowNumber:rowNumber,pkValue:expected,updateData:buildPatch(current)}]);
}

function updateRowInSheet_(sheetName, pkColumnName, pkValue, updateData, options) {
  const invoke=()=>updateRowInSheet_MeasuredImpl_(sheetName,pkColumnName,pkValue,updateData,options);
  return typeof operationPerformanceStage_==='function'?operationPerformanceStage_("sheetWriteMs",invoke):invoke();
}

function updateRowInSheet_MeasuredImpl_(sheetName, pkColumnName, pkValue, updateData, options) {
  if (ACTIVE_SHEET_WRITE_TRANSACTION_) {
    return updateRowInSheetUnlocked_(sheetName, pkColumnName, pkValue, updateData, options);
  }
  const lock = LockService.getScriptLock();
  let recoveryTracked = false;
  try {
    lock.waitLock(30000); // Chờ tối đa 30 giây để có khóa
    if (typeof beginRecoveryTrackedWrite_ === 'function') recoveryTracked = beginRecoveryTrackedWrite_();
    return updateRowInSheetUnlocked_(sheetName, pkColumnName, pkValue, updateData, options);
  } catch (e) {
    safeLog(`CRITICAL ERROR in updateRowInSheet for ${sheetName}: ${e.message}`);
    throw new Error(`Lỗi khi cập nhật dữ liệu trong sheet ${sheetName}: ${e.message}`);
  } finally {
    try { if (typeof endRecoveryTrackedWrite_ === 'function') endRecoveryTrackedWrite_(recoveryTracked); }
    catch (e) { safeLog('Dấu mốc DR: ' + e.message); }
    if (lock.hasLock()) {
      lock.releaseLock();
    }
  }
}

function equipmentCatalogChanged_(headers, values, patch) {
  return ['Ma_PT', 'Ten_PT', 'Nhom_PT'].some(key => {
    const index = headers.indexOf(key);
    return index >= 0 && Object.prototype.hasOwnProperty.call(patch, key) &&
      String(values[index] ?? '').trim() !== String(patch[key] ?? '').trim();
  });
}

function updateRowInSheetUnlocked_(sheetName, pkColumnName, pkValue, updateData, options) {
  const sheet = (options && options.physicalSheet) || getSS_().getSheetByName(sheetName);
  if (!sheet) throw new Error(`Sheet "${sheetName}" not found.`);
  const knownRow = options && options.expectedRow;
  const data = knownRow ? null : sheet.getDataRange().getValues();
  if (data && data.length <= 3) return { success: false, message: 'No data to update.' };
  const headers = knownRow ? sheet.getRange(3, 1, 1, sheet.getLastColumn()).getValues()[0] : data[2];
  const pkColIndex = headers.indexOf(pkColumnName);
  if (pkColIndex === -1) throw new Error(`Primary key column "${pkColumnName}" not found in sheet "${sheetName}".`);
  const normalizePk = value => String(value).replace(/[^\w\s-]/g, '').trim();
  const inputPkValue = normalizePk(pkValue);
  const rowNum = knownRow || (data.findIndex((row, i) => i >= 3 && normalizePk(row[pkColIndex]) === inputPkValue) + 1);
  if (!rowNum) return { success: false, message: 'Record not found.' };
  const rowRange = sheet.getRange(rowNum, 1, 1, headers.length);
  const rowValues = rowRange.getValues();
  if (knownRow && String(rowValues[0][pkColIndex]).trim() !== String(pkValue).trim()) {
    throw new Error('Phiếu đã thay đổi vị trí. Vui lòng mở lại phiếu trước khi lưu.');
  }
  if (sheetName === 'DM_PT') options = Object.assign({}, options, {
    equipmentCatalogUnchanged: !equipmentCatalogChanged_(headers, rowValues[0], updateData)
  });
  const formulas = typeof rowRange.getFormulas === 'function' ? rowRange.getFormulas() : [];
  if (knownRow) {
    const original = rowValues[0].map((value, i) => (formulas[0] && formulas[0][i]) || value);
    snapshotTransactionRowValues_(sheet, sheetName, rowNum, headers.length, original);
  } else {
    snapshotTransactionRow_(sheet, sheetName, rowNum, headers.length);
  }
  // getValues returns calculated results. Rewriting the row must retain any
  // formula outside the requested patch, while preserving Date/number types.
  headers.forEach(function(header, columnIndex) {
    if (Object.prototype.hasOwnProperty.call(updateData || {}, header)) return;
    rowValues[0][columnIndex] = formulas[0] && formulas[0][columnIndex]
      ? formulas[0][columnIndex] : literalSheetText_(rowValues[0][columnIndex]);
  });
  for (const key in updateData) {
    const colIndex = headers.indexOf(key);
    if (colIndex === -1) continue;
    let cellValue = updateData[key];
    if (isEmployeeCodeColumn_(key)) {
      cellValue = normalizeEmployeeCodeForWrite_(cellValue);
    } else if ((String(key).includes('Ma_') || String(key).includes('_Ref')) && cellValue !== null && cellValue !== undefined) {
      cellValue = formatAsText(cellValue);
    }
    rowValues[0][colIndex] = literalSheetText_(cellValue);
  }
  prepareEmployeeCodeColumnsForWrite_(sheet, headers, rowNum, 1);
  rowRange.setValues(rowValues);
  invalidateSheetCaches_(sheetName, options);
  return { success: true, message: 'Update successful.', rowNumber: rowNum };
}

/**
 * Cập nhật nhiều bản ghi theo khóa chính với một lần đọc sheet.
 * Mỗi khóa chỉ được xuất hiện một lần trong yêu cầu để tránh ghi đè không rõ thứ tự.
 */
function updateRowsInSheetByPk_(sheetName, pkColumnName, updates) {
  const invoke=()=>updateRowsInSheetByPk_MeasuredImpl_(sheetName,pkColumnName,updates);
  return typeof operationPerformanceStage_==='function'?operationPerformanceStage_("sheetWriteMs",invoke):invoke();
}

function updateRowsInSheetByPk_MeasuredImpl_(sheetName, pkColumnName, updates) {
  const items = Array.isArray(updates) ? updates : [];
  if (items.length === 0) return { success: true, count: 0, rowNumbers: [] };
  if (ACTIVE_SHEET_WRITE_TRANSACTION_) return updateRowsInSheetByPkUnlocked_(sheetName, pkColumnName, items);

  const lock = LockService.getScriptLock();
  let recoveryTracked = false;
  try {
    lock.waitLock(30000);
    if (typeof beginRecoveryTrackedWrite_ === 'function') recoveryTracked = beginRecoveryTrackedWrite_();
    return updateRowsInSheetByPkUnlocked_(sheetName, pkColumnName, items);
  } finally {
    try { if (typeof endRecoveryTrackedWrite_ === 'function') endRecoveryTrackedWrite_(recoveryTracked); }
    catch (e) { safeLog('Dấu mốc DR: ' + e.message); }
    try { if (lock.hasLock()) lock.releaseLock(); } catch (e) {}
  }
}

function updateRowsInSheetByPkUnlocked_(sheetName, pkColumnName, updates) {
  const ss = getSS_();
  const sheet = ss.getSheetByName(sheetName);
  if (!sheet) throw new Error(`Sheet "${sheetName}" not found.`);

  const dataRange = sheet.getDataRange();
  const data = dataRange.getValues();
  const formulas = typeof dataRange.getFormulas === 'function' ? dataRange.getFormulas() : [];
  if (data.length <= 3) throw new Error('Không có dữ liệu để cập nhật.');
  const headers = data[2].map(value => String(value || '').trim());
  const pkColIndex = headers.indexOf(pkColumnName);
  if (pkColIndex === -1) throw new Error(`Primary key column "${pkColumnName}" not found in sheet "${sheetName}".`);

  const normalizePk = value => String(value == null ? '' : value).replace(/[^\w\s-]/g, '').trim();
  const requestMap = {};
  updates.forEach(function(item) {
    const key = normalizePk(item && (item.pkValue !== undefined ? item.pkValue : item.key));
    if (!key) throw new Error('Khóa bản ghi cập nhật không hợp lệ.');
    if (requestMap[key]) throw new Error(`Khóa bản ghi bị trùng trong yêu cầu: ${key}.`);
    requestMap[key] = item.updateData || item.data || {};
  });

  const matched = [];
  let catalogChanged = false;
  const seenSheetKeys = {};
  for (let i = 3; i < data.length; i++) {
    const key = normalizePk(data[i][pkColIndex]);
    if (!Object.prototype.hasOwnProperty.call(requestMap, key)) continue;
    if (seenSheetKeys[key]) throw new Error(`Dữ liệu có khóa bị trùng trong sheet: ${key}.`);
    seenSheetKeys[key] = true;
    const rowNum = i + 1;
    if (sheetName === 'DM_PT' && equipmentCatalogChanged_(headers, data[i], requestMap[key])) catalogChanged = true;
    const originalValues = data[i].map(function(value, columnIndex) {
      return formulas[i] && formulas[i][columnIndex] ? formulas[i][columnIndex] : value;
    });
    const rowValues = originalValues.slice(0, headers.length);
    snapshotTransactionRowValues_(sheet, sheetName, rowNum, headers.length, originalValues);
    Object.keys(requestMap[key]).forEach(function(columnName) {
      const colIndex = headers.indexOf(columnName);
      if (colIndex === -1) return;
      let cellValue = requestMap[key][columnName];
      if (isEmployeeCodeColumn_(columnName)) {
        cellValue = normalizeEmployeeCodeForWrite_(cellValue);
      } else if ((String(columnName).includes('Ma_') || String(columnName).includes('_Ref')) && cellValue !== null && cellValue !== undefined) {
        cellValue = formatAsText(cellValue);
      }
      rowValues[colIndex] = literalSheetText_(cellValue);
    });
    matched.push({ rowNum: rowNum, values: rowValues });
  }

  const missing = Object.keys(requestMap).filter(key => !seenSheetKeys[key]);
  if (missing.length) throw new Error(`Không tìm thấy bản ghi: ${missing.join(', ')}.`);

  matched.sort((a, b) => a.rowNum - b.rowNum);
  let blockStart = 0;
  while (blockStart < matched.length) {
    let blockEnd = blockStart;
    while (blockEnd + 1 < matched.length && matched[blockEnd + 1].rowNum === matched[blockEnd].rowNum + 1) blockEnd++;
    const block = matched.slice(blockStart, blockEnd + 1);
    prepareEmployeeCodeColumnsForWrite_(sheet, headers, block[0].rowNum, block.length);
    sheet.getRange(block[0].rowNum, 1, block.length, headers.length).setValues(block.map(item => item.values));
    blockStart = blockEnd + 1;
  }

  invalidateSheetCaches_(sheetName, { equipmentCatalogUnchanged: !catalogChanged });
  return { success: true, count: matched.length, rowNumbers: matched.map(item => item.rowNum) };
}

/**
 * Cập nhật lô theo số dòng đã được máy chủ xác định, đồng thời kiểm tra lại khóa.
 * Tối ưu cho danh sách hoạt động nhỏ: không quét toàn bộ sheet khi lưu.
 */
function updateRowsByNumberCheckedBatch_(sheetName, pkColumnName, updates) {
  const invoke=()=>updateRowsByNumberCheckedBatch_MeasuredImpl_(sheetName,pkColumnName,updates);
  return typeof operationPerformanceStage_==='function'?operationPerformanceStage_("sheetWriteMs",invoke):invoke();
}

function updateRowsByNumberCheckedBatch_MeasuredImpl_(sheetName, pkColumnName, updates) {
  const items = Array.isArray(updates) ? updates : [];
  if (items.length === 0) return { success: true, count: 0, rowNumbers: [] };
  if (ACTIVE_SHEET_WRITE_TRANSACTION_) return updateRowsByNumberCheckedBatchUnlocked_(sheetName, pkColumnName, items);
  const lock = LockService.getScriptLock();
  let recoveryTracked = false;
  try {
    lock.waitLock(30000);
    if (typeof beginRecoveryTrackedWrite_ === 'function') recoveryTracked = beginRecoveryTrackedWrite_();
    return updateRowsByNumberCheckedBatchUnlocked_(sheetName, pkColumnName, items);
  } finally {
    try { if (typeof endRecoveryTrackedWrite_ === 'function') endRecoveryTrackedWrite_(recoveryTracked); }
    catch (e) { safeLog('Dấu mốc DR: ' + e.message); }
    try { if (lock.hasLock()) lock.releaseLock(); } catch (e) {}
  }
}

function updateRowsByNumberCheckedBatchUnlocked_(sheetName, pkColumnName, updates) {
  const sheet = getSS_().getSheetByName(sheetName);
  if (!sheet) throw new Error(`Sheet "${sheetName}" not found.`);
  const headers = (typeof getWriteHeadersCached_ === 'function' ? getWriteHeadersCached_(sheetName) : getSheetHeaders_(sheetName))
    .map(value => String(value || '').trim());
  const pkColIndex = headers.indexOf(pkColumnName);
  if (pkColIndex === -1) throw new Error(`Primary key column "${pkColumnName}" not found in sheet "${sheetName}".`);

  const seenRows = {};
  const sorted = updates.map(function(item) {
    const rowNumber = parseInt(item && item.rowNumber, 10);
    const expectedPk = String(item && item.pkValue || '').trim();
    if (!Number.isInteger(rowNumber) || rowNumber < 4 || !expectedPk) throw new Error('Dòng hoặc khóa bản ghi cập nhật không hợp lệ.');
    if (seenRows[rowNumber]) throw new Error(`Số dòng bị trùng trong yêu cầu cập nhật: ${rowNumber}.`);
    seenRows[rowNumber] = true;
    return { rowNumber: rowNumber, pkValue: expectedPk, updateData: item.updateData || {} };
  }).sort((a, b) => a.rowNumber - b.rowNumber);

  const blocks = [];
  let catalogChanged = false;
  let start = 0;
  while (start < sorted.length) {
    let end = start;
    while (end + 1 < sorted.length && sorted[end + 1].rowNumber === sorted[end].rowNumber + 1) end++;
    const blockItems = sorted.slice(start, end + 1);
    const range = sheet.getRange(blockItems[0].rowNumber, 1, blockItems.length, headers.length);
    const values = range.getValues();
    const formulas = typeof range.getFormulas === 'function' ? range.getFormulas() : [];

    blockItems.forEach(function(item, index) {
      if (sheetName === 'DM_PT' && equipmentCatalogChanged_(headers, values[index], item.updateData)) catalogChanged = true;
      const actualPk = String(values[index][pkColIndex] || '').trim();
      if (actualPk !== item.pkValue) {
        throw new Error(`Dữ liệu ${item.pkValue} đã thay đổi vị trí. Vui lòng tải lại danh sách trước khi cập nhật.`);
      }
      const originalValues = values[index].map(function(value, columnIndex) {
        return formulas[index] && formulas[index][columnIndex] ? formulas[index][columnIndex] : value;
      });
      snapshotTransactionRowValues_(sheet, sheetName, item.rowNumber, headers.length, originalValues);
      values[index] = originalValues.slice();
      Object.keys(item.updateData).forEach(function(columnName) {
        const columnIndex = headers.indexOf(columnName);
        if (columnIndex === -1) return;
        let cellValue = item.updateData[columnName];
        if (isEmployeeCodeColumn_(columnName)) {
          cellValue = normalizeEmployeeCodeForWrite_(cellValue);
        } else if ((String(columnName).includes('Ma_') || String(columnName).includes('_Ref')) && cellValue !== null && cellValue !== undefined) {
          cellValue = formatAsText(cellValue);
        }
        values[index][columnIndex] = literalSheetText_(cellValue);
      });
    });
    blocks.push({ range: range, values: values, startRow: blockItems[0].rowNumber });
    start = end + 1;
  }

  blocks.forEach(function(block) {
    prepareEmployeeCodeColumnsForWrite_(sheet, headers, block.startRow, block.values.length);
    block.range.setValues(block.values);
  });
  invalidateSheetCaches_(sheetName, { equipmentCatalogUnchanged: !catalogChanged });
  return { success: true, count: sorted.length, rowNumbers: sorted.map(item => item.rowNumber) };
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
  if (!ACTIVE_SHEET_WRITE_TRANSACTION_) return runSheetWriteTransaction_(function() { return updateRowByNumberChecked_(sheetName, rowNum, pkColumnName, expectedPkValue, updateData); });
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
  const catalogUnchanged = sheetName === 'DM_PT' && !equipmentCatalogChanged_(headers, rowValues[0], updateData);
  for (const key in updateData) {
    const colIndex = headers.indexOf(key);
    if (colIndex !== -1) {
      let cellValue = updateData[key];
      
      // ÉP KIỂU CHUỖI TƯỜNG MINH CHO CÁC MÃ
      if (isEmployeeCodeColumn_(key)) {
         cellValue = normalizeEmployeeCodeForWrite_(cellValue);
      } else if ((String(key).includes('Ma_') || String(key).includes('_Ref')) && cellValue !== null && cellValue !== undefined) {
         cellValue = String(cellValue).trim();
      }
      rowValues[0][colIndex] = literalSheetText_(cellValue);
    }
  }
  prepareEmployeeCodeColumnsForWrite_(sheet, headers, rowNum, 1);
  rowRange.setValues(rowValues);
  invalidateSheetCaches_(sheetName, { equipmentCatalogUnchanged: catalogUnchanged });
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
  let recoveryTracked = false;
  try {
    lock.waitLock(30000); // Chờ tối đa 30 giây để có khóa
    if (typeof beginRecoveryTrackedWrite_ === 'function') recoveryTracked = beginRecoveryTrackedWrite_();
    return deleteRowFromSheetUnlocked_(sheetName, pkColumnName, pkValue);
  } catch (e) {
    Logger.log(`CRITICAL ERROR in deleteRowFromSheet for ${sheetName}: ${e.message}`);
    throw new Error(`Lỗi khi xóa dữ liệu khỏi sheet ${sheetName}: ${e.message}`);
  } finally {
    try { if (typeof endRecoveryTrackedWrite_ === 'function') endRecoveryTrackedWrite_(recoveryTracked); }
    catch (e) { safeLog('Dấu mốc DR: ' + e.message); }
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
        SHEET_NAMES.PHAN_CONG_PT,
        SHEET_NAMES.KH_BD_PT,
        SHEET_NAMES.NK_BD,
        SHEET_NAMES.LS_PHIEN_BD,
        SHEET_NAMES.LS_DAI_TU_DC
    ].includes(sheetName);
    
    if (isShortTermCache) {
        invalidateSheetCaches_(sheetName);
        Logger.log(`Code.gs: Đã xóa cache ngắn hạn cho sheet: ${sheetName}`);
    }
}

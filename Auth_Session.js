/**
 * Đọc cấu hình phiên hoạt động từ Script Properties hoặc trả về giá trị mặc định.
 * @returns {object} Cấu hình phiên hoạt động.
 */
const SESSION_CONFIG_CACHE_KEY = 'SESSION_CONFIG_CACHE_V1';
const SESSION_CONFIG_CACHE_TTL_SECONDS = 300;
const SESSION_CONFIG_EXEC_TTL_MS = 30000;
const VIEW_HTML_CACHE_VERSION = 'v41_20260828_hours_notice_tooltip';
const VIEW_HTML_CACHE_TTL_SECONDS = 600;
const SESSION_VERBOSE_LOG = false;
const SESSION_LOGIN_LOCK_WAIT_MS = 5000;
const APP_SESSION_VERSION = 'QLBT_SESSION_V2';
const APP_SESSION_PROPERTY_PREFIX = APP_SESSION_VERSION + '_USER_';
const APP_SESSION_TOKEN_SEPARATOR = '.';
const SESSION_ERROR_REQUIRED = 'SESSION_REQUIRED';
const SESSION_ERROR_EXPIRED = 'SESSION_EXPIRED';
const SESSION_ERROR_REPLACED = 'SESSION_REPLACED';
const MANAGER_VIEW_NAMES = Object.freeze(['ExtendPlannedRepair', 'ManageEquipment', 'ManageStaff', 'ManageDamageTypes', 'ManageAssignment', 'BreakdownReport', 'DamageGroupReport', 'DailyRepairLog', 'EquipmentHoursReport', 'LogEquipmentHours', 'PerformanceSummary', 'PlannedRepairStatus', 'GeneralStatistics', 'ArchivingSettings', 'AuditLogReport', 'RecurrentFailureAnalysis', 'ConfigAgeFactors', 'ConfigRepairAlerts', 'ConvertRepair', 'ClearCache', 'MaintenanceEfficiency', 'ImportData', 'ChecklistImportManager', 'ChecklistAbnormalReport', 'Dashboard', 'EmailConfig', 'InactiveStaffReport', 'LiquidatedEquipmentReport', 'SettingsChecklist']);
const OPERATOR_VIEW_NAMES = Object.freeze(['OperatorBreakdownReport', 'StartRepair', 'EndRepair', 'OperatorStatus']);

function normalizeLoginMaNv_(value) {
    const maNv = String(value == null ? '' : value).trim();
    if (!maNv || maNv.length > 50 || /[\u0000-\u001F\u007F]/.test(maNv)) return '';
    return maNv;
}

function isSupportedUserRole_(role) {
    const normalizedRole = String(role || '').trim();
    return normalizedRole === ROLE_MANAGER || normalizedRole === ROLE_OPERATOR;
}

function getSessionPropertyKey_(maNv) {
    return APP_SESSION_PROPERTY_PREFIX + encodeURIComponent(String(maNv || '').trim());
}

function createBrowserSessionToken_(maNv) {
    return encodeURIComponent(String(maNv || '').trim()) + APP_SESSION_TOKEN_SEPARATOR + Utilities.getUuid();
}

function getMaNvFromSessionToken_(token) {
    const normalized = String(token || '').trim();
    const separatorIndex = normalized.indexOf(APP_SESSION_TOKEN_SEPARATOR);
    if (separatorIndex <= 0) return '';
    try {
        return normalizeLoginMaNv_(decodeURIComponent(normalized.slice(0, separatorIndex)));
    } catch (e) {
        return '';
    }
}

function readRegisteredSession_(maNv) {
    const key = getSessionPropertyKey_(maNv);
    const raw = PropertiesService.getScriptProperties().getProperty(key);
    if (!raw) return null;
    try {
        return JSON.parse(raw);
    } catch (e) {
        PropertiesService.getScriptProperties().deleteProperty(key);
        return null;
    }
}

function writeRegisteredSession_(sessionData) {
    const maNv = String(sessionData && sessionData.maNv || '').trim();
    if (!maNv) throw new Error('Không thể lưu phiên không có Mã NV.');
    PropertiesService.getScriptProperties().setProperty(
        getSessionPropertyKey_(maNv),
        JSON.stringify(sessionData)
    );
}

function deleteRegisteredSessionIfTokenMatches_(maNv, token) {
    const current = readRegisteredSession_(maNv);
    if (!current || String(current.token || '') !== String(token || '')) return false;
    PropertiesService.getScriptProperties().deleteProperty(getSessionPropertyKey_(maNv));
    return true;
}

function touchRegisteredSessionIfCurrent_(sessionData) {
    const lock = LockService.getScriptLock();
    try {
        lock.waitLock(SESSION_LOGIN_LOCK_WAIT_MS);
        const latest = readRegisteredSession_(sessionData.maNv);
        if (!latest || String(latest.token || '') !== String(sessionData.token || '')) {
            throw new Error(SESSION_ERROR_REPLACED + ': Tài khoản đã đăng nhập trên thiết bị khác.');
        }
        writeRegisteredSession_(sessionData);
    } finally {
        try {
            if (lock.hasLock()) lock.releaseLock();
        } catch (e) {}
    }
}

function validateBrowserSessionToken_(token, options) {
    const opts = options || {};
    const normalizedToken = String(token || '').trim();
    const maNv = getMaNvFromSessionToken_(normalizedToken);
    if (!maNv) {
        throw new Error(SESSION_ERROR_REQUIRED + ': Bạn cần đăng nhập để thực hiện chức năng này.');
    }

    const registered = readRegisteredSession_(maNv);
    if (!registered) {
        throw new Error(SESSION_ERROR_EXPIRED + ': Phiên làm việc đã hết hạn. Vui lòng đăng nhập lại.');
    }
    if (String(registered.token || '') !== normalizedToken) {
        throw new Error(SESSION_ERROR_REPLACED + ': Tài khoản đã đăng nhập trên thiết bị khác.');
    }

    const config = getSessionConfig_();
    const timeoutMinutes = String(registered.role || '').trim() === ROLE_MANAGER
        ? config.MANAGER_IDLE_TIMEOUT
        : config.OPERATOR_IDLE_TIMEOUT;
    const lastActivityMs = new Date(registered.lastActivityAt || registered.loginAt || 0).getTime();
    if (isNaN(lastActivityMs) || Date.now() - lastActivityMs > timeoutMinutes * 60 * 1000) {
        deleteRegisteredSessionIfTokenMatches_(maNv, normalizedToken);
        throw new Error(SESSION_ERROR_EXPIRED + ': Phiên làm việc đã hết hạn. Vui lòng đăng nhập lại.');
    }

    const currentUser = getStaffMapByMaNv_()[maNv] || null;
    if (!currentUser || !isStaffAvailable_(currentUser)) {
        deleteRegisteredSessionIfTokenMatches_(maNv, normalizedToken);
        throw new Error(SESSION_ERROR_EXPIRED + ': Tài khoản không còn hoạt động.');
    }
    const authoritativeRole = String(currentUser.Vai_Tro || '').trim();
    if (!isSupportedUserRole_(authoritativeRole)) {
        deleteRegisteredSessionIfTokenMatches_(maNv, normalizedToken);
        throw new Error(SESSION_ERROR_EXPIRED + ': Tài khoản chưa được phân quyền hợp lệ.');
    }

    const nowMs = Date.now();
    const refreshThresholdMs = Math.min(
        SESSION_ACTIVITY_REFRESH_THROTTLE_MS,
        Math.max(10000, timeoutMinutes * 60 * 1000 / 2)
    );
    const shouldTouch = opts.touch !== false &&
        (nowMs - lastActivityMs >= refreshThresholdMs || authoritativeRole !== registered.role);
    const session = {
        isLoggedIn: true,
        maNv: maNv,
        role: authoritativeRole,
        tenNV: String(currentUser.Ten_NV || maNv).trim() || maNv,
        sessionToken: normalizedToken,
        loginAt: registered.loginAt,
        lastActivityAt: shouldTouch ? new Date(nowMs).toISOString() : registered.lastActivityAt
    };
    if (shouldTouch) {
        touchRegisteredSessionIfCurrent_({
            maNv: session.maNv,
            role: session.role,
            tenNV: session.tenNV,
            token: normalizedToken,
            loginAt: session.loginAt,
            lastActivityAt: session.lastActivityAt
        });
    }
    return session;
}

function requireAuthenticatedSession_(allowedRoles) {
    const session = getCurrentUserSession();
    if (!session || !session.isLoggedIn) {
        throw new Error('Bạn cần đăng nhập để thực hiện chức năng này.');
    }
    const role = String(session.role || '').trim();
    const acceptedRoles = Array.isArray(allowedRoles) ? allowedRoles : [];
    if (acceptedRoles.length > 0 && !acceptedRoles.includes(role)) {
        throw new Error('Bạn không có quyền thực hiện chức năng này.');
    }
    return session;
}

function requireManagerSession_() {
  return requireAuthenticatedSession_([ROLE_MANAGER]);
}

// Chỉ các hàm thực sự được giao diện gọi mới được phép đi qua cổng RPC có token.
// Các hàm nội bộ, trigger tự động và hàm bảo trì không nằm trong danh sách này.
const AUTHENTICATED_RPC_METHODS = Object.freeze([
    'addAssignment', 'addChecklistConfig', 'addDamageType', 'addEquipment', 'addStaff',
    'archiveSpecificYear', 'checkEquipmentStatusAndActiveRepair', 'clearStaticCache',
    'convertRepairToPlanned', 'deleteAssignment', 'deleteDamageType', 'deleteEquipment',
    'deleteExtension', 'deleteHourLog', 'deleteRepairRecord', 'deleteStaff', 'deleteWorkLog',
    'diagnoseExportToLog', 'exportAuditLogReport', 'exportBreakdownReport',
    'exportDamageGroupReport', 'exportEquipmentHoursReport', 'exportEquipmentStatusReport',
    'exportPerformanceSummary', 'exportPlannedRepairStatus', 'generateNewMaHH',
    'generatePerformanceSummary', 'getActiveRepairData', 'getAgeFactorConfig',
    'getAssignmentRelatedData', 'getAuditLogReportData', 'getAutoImportStatus',
    'getBreakdownDetails', 'getBreakdownReportData', 'getChecklistAbnormalReport', 'getChecklistDailyHourReport',
    'getChecklistDailyHourReportRange', 'getChecklistMissingSummary', 'getChecklistConfigHistory',
    'getChecklistConfigList', 'getChecklistImportStatus', 'getConversionThreshold',
    'getConvertibleRepairPageData', 'getConvertibleRepairs', 'getDailyRepairWork',
    'getDamageGroupReportData', 'getDamageGroupReportInitData', 'getDamageTypeFilterData',
    'getDamageTypeList', 'getDamageTypeRelatedDataForAdd', 'getDashboardData',
    'getArchivePreview', 'getArchivingStatus', 'getDeepArchiveConfig', 'getEmailConfig', 'getEquipmentHoursChartData',
    'getEquipmentHoursReportData', 'getEquipmentList', 'getEquipmentStatusReportData',
    'getExtensionsForEdit', 'getFailureDetailsByPtAndHh', 'getFilterDataForAnalysis',
    'getGeneralStatisticsBundle', 'getGeneralStatisticsPtDetails', 'getGlobalInitData',
    'getInactiveStaffReportData', 'getIndividualHoursReportData', 'getInitialStartRepairData',
    'getStartRepairEquipmentStates',
    'getLastHourLog', 'getLiquidatedEquipmentReportData', 'getMaintenanceEfficiencyData',
    'getMissingHourLogsDashboardData', 'getOperatorBreakdownReportData',
    'getOperatorStatusData', 'getPendingHourMeterConfirmations',
    'getPlannedActiveRepairsForDailyLog', 'getPlannedRepairStatusData',
    'getPlannedRepairsForExtension', 'getRecurrentFailureAnalysis',
    'getRepairDetailsForContextMenu', 'getRepairDetailsForEdit',
    'getRepairDetailsForQuickEditByMaNk', 'getSessionConfig', 'getStaffList',
    'getSystemDiagnostics', 'getTrendData', 'getUniqueNhomPtList',
    'importAssignmentBatch', 'importDamageTypeBatch', 'importEquipmentBatch',
    'importHourLogBatch', 'importStaffBatch', 'loadView', 'quickSearchRepair',
    'recordLoginAuditEvent', 'refreshKpiRegressionBaseline', 'reloadChecklistConfig',
    'removeAutoImportTrigger', 'resetChecklistImportCheckpoint',
    'resolveChecklistHourMeterConfirmations', 'restoreEquipmentFromTransfer',
    'runAutoImportNow', 'runKpiRegressionBaselineCheck', 'saveAgeFactorConfig',
    'saveChecklistConfig', 'saveConversionThreshold', 'saveDeepArchiveConfig',
    'saveEmailConfig', 'saveSessionConfig', 'setTempViewParams', 'setupArchivingTrigger',
    'setupAutoImportTrigger', 'setupEmailTriggers', 'submitDailyRepairWork',
    'submitEndRepair', 'submitEndRepairBatch', 'submitExtendRepair', 'submitHourLog',
    'submitQuickEdit', 'submitStartRepair', 'testSendEmail', 'updateAssignment',
    'updateDamageType', 'updateEquipment', 'updateExtensionChain', 'updateHourLogsBatch',
    'updateLastActivity', 'updateRepairDetails', 'updateStaff', 'updateWorkLog',
    'validateChecklistHeaderForSettings'
]);

function authenticatedApiCall(sessionToken, functionName, args) {
    const normalizedName = String(functionName || '').trim();
    if (!AUTHENTICATED_RPC_METHODS.includes(normalizedName)) {
        throw new Error('Chức năng yêu cầu không hợp lệ hoặc chưa được cấp quyền gọi từ giao diện.');
    }
    const session = validateBrowserSessionToken_(sessionToken, { touch: true });
    setCachedCurrentSessionToExec_(session);
    const handler = globalThis[normalizedName];
    if (typeof handler !== 'function') {
        throw new Error('Hàm máy chủ không tồn tại: ' + normalizedName);
    }
    return handler.apply(null, Array.isArray(args) ? args : []);
}

/**
 * Chỉ cho phép tác vụ chạy nền được gọi bởi đúng installable trigger đã đăng ký.
 * Ngăn client web gọi trực tiếp các hàm gửi email/import/lưu trữ tự động.
 * @param {string} handlerName Tên hàm handler của trigger.
 * @param {Object} event Event object do Apps Script truyền vào.
 */
function requireInstalledTriggerEvent_(handlerName, event) {
  var triggerUid = event && event.triggerUid ? String(event.triggerUid) : '';
  if (!triggerUid) {
    throw new Error('Tác vụ này chỉ được phép chạy từ lịch tự động của hệ thống.');
  }

  var isRegistered = ScriptApp.getProjectTriggers().some(function(trigger) {
    return trigger.getHandlerFunction() === handlerName &&
      String(trigger.getUniqueId()) === triggerUid;
  });
  if (!isRegistered) {
    throw new Error('Không xác định được lịch tự động hợp lệ của hệ thống.');
  }
}

function sessionLog_(message) {
    if (SESSION_VERBOSE_LOG) Logger.log(message);
}

function getExecCacheObject_() {
    try {
        if (typeof EXEC_DATA_CACHE === 'object' && EXEC_DATA_CACHE) return EXEC_DATA_CACHE;
    } catch (e) {}
    return null;
}

function getCachedCurrentSessionFromExec_() {
    const execCache = getExecCacheObject_();
    if (!execCache || !execCache.__CURRENT_USER_SESSION__) return null;
    return execCache.__CURRENT_USER_SESSION__;
}

function setCachedCurrentSessionToExec_(sessionObj) {
    const execCache = getExecCacheObject_();
    if (!execCache) return;
    execCache.__CURRENT_USER_SESSION__ = sessionObj || null;
}

function clearCachedCurrentSessionInExec_() {
    const execCache = getExecCacheObject_();
    if (!execCache) return;
    delete execCache.__CURRENT_USER_SESSION__;
}

function getStaffMapByMaNv_(staffData) {
    const execCache = getExecCacheObject_();
    if (execCache && execCache.__STAFF_MAP_BY_MANV__) {
        return execCache.__STAFF_MAP_BY_MANV__;
    }
    const source = staffData || getCachedSheetData_(SHEET_NAMES.DM_NV);
    const map = {};
    (source || []).forEach(nv => {
        const maNv = String((nv && nv.Ma_NV) || '').trim();
        if (!maNv) return;
        map[maNv] = nv;
    });
    if (execCache) {
        execCache.__STAFF_MAP_BY_MANV__ = map;
    }
    return map;
}

function getSessionConfig_() {
    const nowMs = Date.now();
    const execCache = getExecCacheObject_();
    if (
        execCache &&
        execCache.__SESSION_CONFIG__ &&
        execCache.__SESSION_CONFIG_TS__ &&
        (nowMs - execCache.__SESSION_CONFIG_TS__) < SESSION_CONFIG_EXEC_TTL_MS
    ) {
        return execCache.__SESSION_CONFIG__;
    }

    const scriptCache = CacheService.getScriptCache();
    const cachedConfigRaw = scriptCache.get(SESSION_CONFIG_CACHE_KEY);
    if (cachedConfigRaw) {
        try {
            const cachedConfig = JSON.parse(cachedConfigRaw);
            if (execCache) {
                execCache.__SESSION_CONFIG__ = cachedConfig;
                execCache.__SESSION_CONFIG_TS__ = nowMs;
            }
            return cachedConfig;
        } catch (e) {
            scriptCache.remove(SESSION_CONFIG_CACHE_KEY);
        }
    }

    const properties = PropertiesService.getScriptProperties().getProperties();
    const config = {};

    // Đọc và chuyển đổi sang số nguyên (phòng ngừa lỗi chuỗi)
    config.OPERATOR_IDLE_TIMEOUT = parseInt(properties.OPERATOR_IDLE_TIMEOUT) || DEFAULT_CONFIG.OPERATOR_IDLE_TIMEOUT;
    config.MANAGER_IDLE_TIMEOUT = parseInt(properties.MANAGER_IDLE_TIMEOUT) || DEFAULT_CONFIG.MANAGER_IDLE_TIMEOUT;
    config.CACHE_EXPIRATION_SECONDS = parseInt(properties.CACHE_EXPIRATION_SECONDS) || DEFAULT_CONFIG.CACHE_EXPIRATION_SECONDS;

    // Đảm bảo Cache Expiration luôn lớn hơn Idle Timeout lớn nhất
    const maxIdle = Math.max(config.OPERATOR_IDLE_TIMEOUT, config.MANAGER_IDLE_TIMEOUT) * 60;
    if (config.CACHE_EXPIRATION_SECONDS < maxIdle) {
        config.CACHE_EXPIRATION_SECONDS = maxIdle + 60; // Thêm 1 phút đệm
    }

    if (execCache) {
        execCache.__SESSION_CONFIG__ = config;
        execCache.__SESSION_CONFIG_TS__ = nowMs;
    }
    try {
        scriptCache.put(SESSION_CONFIG_CACHE_KEY, JSON.stringify(config), SESSION_CONFIG_CACHE_TTL_SECONDS);
    } catch (e2) {}

    return config;
}

function getSessionConfig() {
    requireManagerSession_();
    return getSessionConfig_();
}
/**
 * Lưu cấu hình phiên hoạt động mới vào Script Properties.
 * @param {object} configData Dữ liệu cấu hình mới.
 * @returns {object} Kết quả thành công/thất bại.
 */
function saveSessionConfig(configData) {
    requireManagerSession_();
    const operatorTimeout = parseInt(configData && configData.OPERATOR_IDLE_TIMEOUT, 10);
    const managerTimeout = parseInt(configData && configData.MANAGER_IDLE_TIMEOUT, 10);
    const cacheExpiration = parseInt(configData && configData.CACHE_EXPIRATION_SECONDS, 10);
    if (!operatorTimeout || operatorTimeout < 1 || !managerTimeout || managerTimeout < 1) {
        return { success: false, message: 'Thời gian chờ phiên phải là số phút lớn hơn 0.' };
    }
    const minimumCacheSeconds = Math.max(operatorTimeout, managerTimeout) * 60 + 60;
    if (!cacheExpiration || cacheExpiration < minimumCacheSeconds) {
        return { success: false, message: 'Thời gian lưu cache phiên phải lớn hơn thời gian chờ ít nhất 60 giây.' };
    }
    const properties = PropertiesService.getScriptProperties();
    try {
        properties.setProperty('OPERATOR_IDLE_TIMEOUT', String(operatorTimeout));
        properties.setProperty('MANAGER_IDLE_TIMEOUT', String(managerTimeout));
        properties.setProperty('CACHE_EXPIRATION_SECONDS', String(cacheExpiration));
        
        // Xóa cache phiên để buộc áp dụng cấu hình mới ngay lập tức
        const cache = CacheService.getScriptCache();
        cache.remove(ACTIVE_SESSION_CACHE_KEY); 
        cache.remove(SESSION_CONFIG_CACHE_KEY);
        const execCache = getExecCacheObject_();
        if (execCache) {
            delete execCache.__SESSION_CONFIG__;
            delete execCache.__SESSION_CONFIG_TS__;
        }
        
        Logger.log("CONFIG_UPDATE_SUCCESS: New session config saved."); 
        
        return { success: true, message: 'Đã lưu cấu hình phiên hoạt động thành công.' };
    } catch (e) {
        Logger.log(`CONFIG_UPDATE_ERROR: Lỗi khi lưu cấu hình: ${e.message}`);
        return { success: false, message: 'Lỗi khi lưu cấu hình: ' + e.message };
    }
}
// ====================================================================
// THÊM: HÀM QUẢN LÝ PHIÊN HOẠT ĐỘNG (SINGLE SIGN-ON)
// ====================================================================
/**
 * Kiểm tra xem Mã NV đã có phiên hoạt động chưa và phiên đó có bị treo không.
 * @param {string} ma_nv Mã nhân viên.
 * @returns {object} { isActive: boolean, sessionInfo: object | null }
 */
function isMaNvActive_(ma_nv) {
    const maNv = normalizeLoginMaNv_(ma_nv);
    const session = maNv ? readRegisteredSession_(maNv) : null;
    if (!session) return { isActive: false, sessionInfo: null };
    const config = getSessionConfig_();
    const timeoutMinutes = String(session.role || '').trim() === ROLE_MANAGER
        ? config.MANAGER_IDLE_TIMEOUT
        : config.OPERATOR_IDLE_TIMEOUT;
    const lastActivityMs = new Date(session.lastActivityAt || session.loginAt || 0).getTime();
    if (isNaN(lastActivityMs) || Date.now() - lastActivityMs > timeoutMinutes * 60 * 1000) {
        deleteRegisteredSessionIfTokenMatches_(maNv, session.token);
        return { isActive: false, sessionInfo: null };
    }
    return { isActive: true, sessionInfo: session };
}

/**
 * Đăng ký phiên hoạt động mới cho Mã NV.
 * @param {string} ma_nv Mã nhân viên.
 * @param {string} role Vai trò của nhân viên.
 */
function registerActiveSession_(ma_nv, role, tenNv = '') {
    const now = new Date().toISOString();
    const token = createBrowserSessionToken_(ma_nv);
    const sessionData = {
        maNv: ma_nv,
        role: role,
        tenNV: String(tenNv || '').trim(),
        token: token,
        loginAt: now,
        lastActivityAt: now
    };
    // Ghi đè phiên hiện hành của cùng Mã NV: thiết bị đăng nhập trước sẽ mất quyền.
    writeRegisteredSession_(sessionData);
    Logger.log(`Code.gs: Registered token session for Ma_NV: ${ma_nv} with role: ${role}`);
    return {
        isLoggedIn: true,
        maNv: ma_nv,
        role: role,
        tenNV: sessionData.tenNV,
        sessionToken: token,
        loginAt: now,
        lastActivityAt: now
    };
}

/**
 * Xóa phiên hoạt động của Mã NV.
 * @param {string} ma_nv Mã nhân viên.
 */
function unregisterActiveSession_(ma_nv, sessionToken) {
    const token = String(sessionToken || '').trim();
    const removed = token ? deleteRegisteredSessionIfTokenMatches_(ma_nv, token) : false;
    Logger.log(`Code.gs: Unregister token session for Ma_NV ${ma_nv}: ${removed}`);
    return removed;
}

/**
 * Cập nhật timestamp hoạt động cuối cùng của phiên.
 * @param {string} ma_nv Mã nhân viên.
 */
function updateLastActivity(ma_nv) {
    const currentSession = requireAuthenticatedSession_([ROLE_MANAGER, ROLE_OPERATOR]);
    const currentMaNv = String(currentSession.maNv || '').trim();
    const requestedMaNv = normalizeLoginMaNv_(ma_nv);
    if (!requestedMaNv || requestedMaNv !== currentMaNv) {
        throw new Error('Không thể cập nhật hoạt động cho phiên của nhân viên khác.');
    }
    return { success: true };
}

function updateLastActivity_(ma_nv) {
    const execSession = getCachedCurrentSessionFromExec_();
    if (!execSession || String(execSession.maNv || '') !== String(ma_nv || '') || !execSession.sessionToken) return;
    validateBrowserSessionToken_(execSession.sessionToken, { touch: true });
}

function updateActiveSessionIdentity_(maNv, role, tenNv) {
    const current = readRegisteredSession_(maNv);
    if (!current) return;
    current.role = String(role || '').trim();
    current.tenNV = String(tenNv || '').trim();
    writeRegisteredSession_(current);
}

const SESSION_ACTIVITY_REFRESH_THROTTLE_MS = 120000; // 2 phút

function maybeRefreshSessionActivity_(ma_nv, sessionInfo) {
    updateLastActivity_(ma_nv);
}

/**
 * Buộc đăng xuất phiên hoạt động của Mã NV (dùng cho cơ chế chiếm quyền).
 * @param {string} ma_nv Mã nhân viên.
 * @param {string} conflictToken Mã xác nhận ngắn hạn do chính lần đăng nhập xung đột tạo ra.
 * @returns {object} Kết quả.
 */
function forceLogoutSession() {
    throw new Error('Chức năng ngắt phiên cũ đã được thay bằng cơ chế đăng nhập sau có hiệu lực.');
}

/**
 * Dọn trigger KT_PT còn sót của chính tài khoản đang sở hữu deployment cũ.
 * Chạy một lần sau cutover; lỗi dọn trigger không được làm gián đoạn đăng nhập.
 */
function cleanupKtptTriggersAfterCutover_() {
  const properties = PropertiesService.getScriptProperties();
  const markerKey = 'KTPT_CUTOVER_TRIGGER_CLEANUP_20260830';
  if (properties.getProperty(markerKey) === 'DONE') return;
  const obsoleteHandlers = ['KTPT_scanPendingConfirmations', 'KTPT_scanPendingVesselTimes'];
  let deleted = 0;
  try {
    ScriptApp.getProjectTriggers().forEach(function(trigger) {
      if (obsoleteHandlers.indexOf(trigger.getHandlerFunction()) === -1) return;
      ScriptApp.deleteTrigger(trigger);
      deleted++;
    });
    properties.setProperty(markerKey, 'DONE');
    Logger.log('KTPT cutover: đã xóa ' + deleted + ' trigger cũ của tài khoản deployment.');
  } catch (error) {
    Logger.log('WARNING: chưa dọn được trigger KTPT sau cutover: ' + error.message);
  }
}

/**
 * HÀM KHỞI ĐẦU CHÍNH CỦA WEB APP.
 * Trả về nội dung HTML cho trình duyệt.
 */
function doGet(e) {
  cleanupKtptTriggersAfterCutover_();
  if (FORCE_RELOGIN_ON_DO_GET) {
    PropertiesService.getUserProperties().deleteAllProperties(); 
    Logger.log("Code.gs: User session cleared by doGet for forced re-login (DEBUG MODE).");
  } else {
    Logger.log("Code.gs: doGet called. User session maintained (PRODUCTION MODE).");
  }

  const htmlOutput = HtmlService.createTemplateFromFile('WebAppUI');
  
  // Không dùng User Properties cho điều hướng: khi web app chạy dưới
  // tài khoản chủ sở hữu, nhiều người dùng có thể dùng chung vùng này.
  htmlOutput.targetView = null;

  return htmlOutput.evaluate()
      .setTitle('Hệ thống Quản lý Bảo trì Phương tiện');
}

/**
 * Hàm mới để tải nội dung của một HTML template con.
 * @param {string} viewName Tên của tệp HTML (ví dụ: 'StartRepair', 'EndRepair').
 * @returns {string} Nội dung HTML của template.
 */
function loadView(viewName) {
  const userSession = getCurrentUserSession();
  
  // THÊM CÂU LỆNH THEO DÕI PHIÊN
  sessionLog_(`Code.gs: loadView called for ${viewName}. Session status: isLoggedIn=${userSession.isLoggedIn}, role=${userSession.role}`);

  if (!userSession.isLoggedIn) {
    sessionLog_("Code.gs: loadView called but user not logged in.");
    throw new Error("Bạn cần đăng nhập để truy cập chức năng này.");
  }

  const normalizedViewName = String(viewName || '').trim();
  const isManagerView = MANAGER_VIEW_NAMES.includes(normalizedViewName);
  const isOperatorView = OPERATOR_VIEW_NAMES.includes(normalizedViewName);
  if (!isManagerView && !isOperatorView) {
    sessionLog_(`Code.gs: Rejected unknown view name: ${normalizedViewName}`);
    throw new Error('Chức năng yêu cầu không hợp lệ.');
  }
  if (isManagerView && userSession.role !== ROLE_MANAGER) {
    sessionLog_(`Code.gs: User ${userSession.maNv} (${userSession.role}) tried to access manager view ${viewName} without manager role.`);
    throw new Error("Bạn không có quyền truy cập chức năng này.");
  }
  if (isOperatorView && userSession.role !== ROLE_OPERATOR && userSession.role !== ROLE_MANAGER) {
    sessionLog_(`Code.gs: User ${userSession.maNv} (${userSession.role}) tried to access operator view ${viewName} without operator/manager role.`);
    throw new Error("Bạn không có quyền truy cập chức năng này.");
  }

  try {
    const viewCache = CacheService.getScriptCache();
    const viewCacheKey = `view_html_${VIEW_HTML_CACHE_VERSION}_${normalizedViewName}_${String(userSession.role)}`;
    const cachedViewHtml = viewCache.get(viewCacheKey);
    if (cachedViewHtml && viewName !== 'SettingsChecklist') {
      return cachedViewHtml;
    }

    const template = HtmlService.createTemplateFromFile(normalizedViewName);
    template.currentUserRole = userSession.role;
    template.currentUserMaNV = userSession.maNv;
    const htmlContent = template.evaluate().getContent();
    try {
      if (viewName !== 'SettingsChecklist') {
        viewCache.put(viewCacheKey, htmlContent, VIEW_HTML_CACHE_TTL_SECONDS);
      }
    } catch (e2) {}
    sessionLog_(`Code.gs: Successfully created template for ${viewName}.`);
    return htmlContent;
  } catch (e) {
    sessionLog_(`Code.gs: ERROR: Lỗi khi tải view ${viewName}: ${e.message}`);
    throw new Error(`Không thể tải chức năng "${viewName}". Vui lòng thử lại. Chi tiết lỗi: ${e.message}`);
  }
}

// --- HÀM XỬ LÝ ĐĂNG NHẬP/ĐĂNG XUẤT ---

/**
 * Xử lý logic đăng nhập và kiểm tra phiên hoạt động.
 * Ghi lại hành động LOGIN vào Audit Log.
 * @param {string} ma_nv Mã nhân viên.
 * @returns {object} Kết quả đăng nhập (thành công/thất bại và vai trò).
 */
function login(ma_nv) {
  const maNvTrimmed = normalizeLoginMaNv_(ma_nv);
  if (!maNvTrimmed) {
    return { success: false, message: 'Mã nhân viên không hợp lệ.' };
  }
  const staffData = getCachedSheetData_(SHEET_NAMES.DM_NV);
  const staffMapByMaNv = getStaffMapByMaNv_(staffData);
  const matchedStaff = staffMapByMaNv[maNvTrimmed] || null;
  if (!matchedStaff) {
      sessionLog_(`Code.gs: Login failed for Ma_NV: '${maNvTrimmed}'.`);
      return { success: false, message: 'Mã nhân viên không hợp lệ.' };
  }
  if (!isStaffAvailable_(matchedStaff)) {
      return {
          success: false,
          message: 'Nhân viên này đã ' + getStaffStatus_(matchedStaff).toLowerCase() + ', không thể đăng nhập hệ thống.'
      };
  }

  const userRole = String(matchedStaff.Vai_Tro || '').trim();
  if (!isSupportedUserRole_(userRole)) {
      return { success: false, message: 'Tài khoản chưa được phân vai trò hợp lệ. Vui lòng liên hệ quản lý.' };
  }
  const tenNV = String(matchedStaff.Ten_NV || maNvTrimmed).trim() || maNvTrimmed;
  const loginLock = LockService.getScriptLock();
  try {
      loginLock.waitLock(SESSION_LOGIN_LOCK_WAIT_MS);
      const hadPreviousSession = Boolean(readRegisteredSession_(maNvTrimmed));
      const sessionPayload = registerActiveSession_(maNvTrimmed, userRole, tenNV);
      setCachedCurrentSessionToExec_(sessionPayload);
      sessionLog_(`Code.gs: User '${maNvTrimmed}' logged in with role '${userRole}'.`);
      return {
          success: true,
          maNv: maNvTrimmed,
          role: userRole,
          tenNV: tenNV,
          sessionToken: sessionPayload.sessionToken,
          replacedPreviousSession: hadPreviousSession
      };
  } catch (e) {
      sessionLog_(`Code.gs: Login lock/error for '${maNvTrimmed}': ${e.message}`);
      return { success: false, message: 'Hệ thống đang xử lý một đăng nhập khác. Vui lòng thử lại.' };
  } finally {
      try {
          if (loginLock.hasLock()) loginLock.releaseLock();
      } catch (e2) {}
  }
}

function loginWithWarmView(ma_nv) {
  const loginResult = login(ma_nv);
  if (!loginResult || !loginResult.success) return loginResult;

  const defaultView = String(loginResult.role || '').trim() === 'Điều khiển' ? 'OperatorStatus' : 'Dashboard';
  let warmedHtml = null;
  try {
    warmedHtml = loadView(defaultView);
  } catch (e) {
    sessionLog_(`Code.gs: loginWithWarmView - warm view failed (${defaultView}): ${e.message}`);
  }

  return Object.assign({}, loginResult, {
    preloadedViewName: defaultView,
    preloadedViewHtml: warmedHtml || null
  });
}

/**
 * Ghi audit LOGIN theo cơ chế không chặn luồng đăng nhập.
 * Được gọi sau khi login đã thành công ở phía client.
 */
function recordLoginAuditEvent() {
  const userSession = getCurrentUserSession();
  if (!userSession.isLoggedIn) {
    return { success: false, message: 'Không có phiên đăng nhập hợp lệ.' };
  }
  try {
    logAuditActionToSheet_('LOGIN', 'SYSTEM', userSession.maNv, `Vai_Tro: ${userSession.role}`);
    return { success: true };
  } catch (e) {
    Logger.log(`Code.gs: recordLoginAuditEvent warning: ${e.message}`);
    return { success: false, message: e.message };
  }
}

/**
 * Lấy thông tin session hiện tại của người dùng.
 * @returns {object} Mã NV, Vai trò, hoặc null nếu chưa đăng nhập.
 */
function getCurrentUserSession(sessionToken) {
  const cachedSession = getCachedCurrentSessionFromExec_();
  if (cachedSession && cachedSession.isLoggedIn === true &&
      (!sessionToken || cachedSession.sessionToken === String(sessionToken || '').trim())) {
      return cachedSession;
  }
  if (!sessionToken) return { isLoggedIn: false };
  try {
      const currentSession = validateBrowserSessionToken_(sessionToken, { touch: true });
      setCachedCurrentSessionToExec_(currentSession);
      return currentSession;
  } catch (e) {
      return {
          isLoggedIn: false,
          reason: String(e && e.message || '').split(':')[0] || SESSION_ERROR_REQUIRED
      };
  }
}

/**
 * Hàm kiểm tra trạng thái phiên mà KHÔNG cập nhật thời gian hoạt động cuối cùng.
 * Dùng cho cơ chế Heartbeat từ Client.
 * @returns {object} Trạng thái đăng nhập.
 */
function checkSessionStatus(sessionToken) {
  try {
      const session = validateBrowserSessionToken_(sessionToken, { touch: false });
      return { isLoggedIn: true, maNv: session.maNv };
  } catch (e) {
      const message = String(e && e.message || '');
      return {
          isLoggedIn: false,
          reason: message.split(':')[0] || SESSION_ERROR_REQUIRED,
          message: message.replace(/^[A-Z_]+:\s*/, '')
      };
  }
}

/**
 * Xử lý logic đăng xuất và xóa phiên hoạt động. 
 * Ghi lại hành động LOGOUT vào Audit Log. 
 * @returns {object} Kết quả đăng xuất. 
 */
function logout(sessionToken) {
  const token = String(sessionToken || '').trim();
  const execSession = getCachedCurrentSessionFromExec_();
  const maNv = getMaNvFromSessionToken_(token) || String(execSession && execSession.maNv || '').trim();
  const effectiveToken = token || String(execSession && execSession.sessionToken || '').trim();
  try {
      if (maNv) logAuditActionToSheet_('LOGOUT', 'SYSTEM', maNv);
  } catch (auditError) {
      Logger.log(`Code.gs: Logout audit warning for ${maNv}: ${auditError.message}`);
  }
  try {
      if (maNv && effectiveToken) unregisterActiveSession_(maNv, effectiveToken);
  } finally {
      clearCachedCurrentSessionInExec_();
  }
  Logger.log("Code.gs: User logged out, session cleared.");
  return { success: true, message: 'Bạn đã đăng xuất thành công.' };
}

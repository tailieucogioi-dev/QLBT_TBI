/**
 * Đọc cấu hình phiên hoạt động từ Script Properties hoặc trả về giá trị mặc định.
 * @returns {object} Cấu hình phiên hoạt động.
 */
const SESSION_CONFIG_CACHE_KEY = 'SESSION_CONFIG_CACHE_V1';
const SESSION_CONFIG_CACHE_TTL_SECONDS = 300;
const SESSION_CONFIG_EXEC_TTL_MS = 30000;
const VIEW_HTML_CACHE_VERSION = 'v16_20260820_damage_group_export';
const VIEW_HTML_CACHE_TTL_SECONDS = 600;
const SESSION_VERBOSE_LOG = false;
const SESSION_CONFLICT_TOKEN_PREFIX = 'session_conflict_claim_';
const SESSION_CONFLICT_TOKEN_TTL_SECONDS = 180;
const SESSION_LOGIN_LOCK_WAIT_MS = 5000;
const MANAGER_VIEW_NAMES = Object.freeze(['ExtendPlannedRepair', 'ManageEquipment', 'ManageStaff', 'ManageDamageTypes', 'ManageAssignment', 'BreakdownReport', 'DamageGroupReport', 'DailyRepairLog', 'EquipmentStatusReport', 'EquipmentHoursReport', 'LogEquipmentHours', 'PerformanceSummary', 'PlannedRepairStatus', 'GeneralStatistics', 'ArchivingSettings', 'AuditLogReport', 'RecurrentFailureAnalysis', 'ConfigAgeFactors', 'ConfigRepairAlerts', 'ConvertRepair', 'ClearCache', 'MaintenanceEfficiency', 'ImportData', 'ChecklistImportManager', 'Dashboard', 'EmailConfig', 'InactiveStaffReport', 'LiquidatedEquipmentReport', 'SettingsChecklist', 'KTPT_Plan', 'KTPT_Report', 'KTPT_MasterData']);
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

function createSessionConflictToken_(maNv) {
    const token = Utilities.getUuid();
    CacheService.getScriptCache().put(
        SESSION_CONFLICT_TOKEN_PREFIX + token,
        JSON.stringify({ maNv: String(maNv || '').trim(), createdAt: Date.now() }),
        SESSION_CONFLICT_TOKEN_TTL_SECONDS
    );
    return token;
}

function consumeSessionConflictToken_(maNv, token) {
    const normalizedToken = String(token || '').trim();
    if (!normalizedToken) return false;
    const cache = CacheService.getScriptCache();
    const key = SESSION_CONFLICT_TOKEN_PREFIX + normalizedToken;
    const raw = cache.get(key);
    if (!raw) return false;
    try {
        const claim = JSON.parse(raw);
        if (String(claim.maNv || '').trim() !== String(maNv || '').trim()) return false;
        cache.remove(key);
        return true;
    } catch (e) {
        cache.remove(key);
        return false;
    }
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
    const config = getSessionConfig_();
    const cache = CacheService.getScriptCache();
    const cacheKey = ACTIVE_SESSION_CACHE_KEY + ma_nv;
    const cachedData = cache.get(cacheKey);
    
    if (!cachedData) {
        return { isActive: false, sessionInfo: null };
    }
    
    try {
        const session = JSON.parse(cachedData);
        const lastActivityTime = new Date(session.timestamp_last_activity).getTime();
        const now = new Date().getTime();
        
        const timeoutMinutes = session.role === 'Quản lý' ? config.MANAGER_IDLE_TIMEOUT : config.OPERATOR_IDLE_TIMEOUT;
        const idleTimeMs = timeoutMinutes * 60 * 1000;
        
        // Kiểm tra Idle Timeout
        if (now - lastActivityTime > idleTimeMs) {
            // Phiên đã hết hạn (Idle Timeout)
            cache.remove(cacheKey);
            Logger.log(`Code.gs: Session for ${ma_nv} timed out (${timeoutMinutes}m). Auto-cleared cache.`);
            return { isActive: false, sessionInfo: null };
        }
        
        // Phiên vẫn đang hoạt động
        return { isActive: true, sessionInfo: session };
        
    } catch (e) {
        // Lỗi parse cache (dữ liệu hỏng) -> Xóa và coi là không hoạt động
        cache.remove(cacheKey);
        Logger.log(`Code.gs: Error parsing cache for ${ma_nv}. Cleared cache. Error: ${e.message}`);
        return { isActive: false, sessionInfo: null };
    }
}

/**
 * Đăng ký phiên hoạt động mới cho Mã NV.
 * @param {string} ma_nv Mã nhân viên.
 * @param {string} role Vai trò của nhân viên.
 */
function registerActiveSession_(ma_nv, role, tenNv = '') {
    const config = getSessionConfig_(); // <--- LẤY CẤU HÌNH MỚI
    const cache = CacheService.getScriptCache();
    const cacheKey = ACTIVE_SESSION_CACHE_KEY + ma_nv;
    const now = new Date().toISOString();
    
    const sessionData = {
        ma_nv: ma_nv,
        role: role,
        ten_nv: String(tenNv || '').trim(),
        timestamp_login: now,
        timestamp_last_activity: now
    };
    
    // Lưu Mã NV với dữ liệu phiên trong 1 giờ
    cache.put(cacheKey, JSON.stringify(sessionData), config.CACHE_EXPIRATION_SECONDS);
    Logger.log(`Code.gs: Registered active session for Ma_NV: ${ma_nv} with role: ${role}`);
}

/**
 * Xóa phiên hoạt động của Mã NV.
 * @param {string} ma_nv Mã nhân viên.
 */
function unregisterActiveSession_(ma_nv) {
    const cache = CacheService.getScriptCache();
    cache.remove(ACTIVE_SESSION_CACHE_KEY + ma_nv);
    Logger.log(`Code.gs: Unregistered active session for Ma_NV: ${ma_nv}`);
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
    updateLastActivity_(requestedMaNv);
    return { success: true };
}

function updateLastActivity_(ma_nv) {
    const config = getSessionConfig_(); // <--- LẤY CẤU HÌNH MỚI
    const cache = CacheService.getScriptCache();
    const cacheKey = ACTIVE_SESSION_CACHE_KEY + ma_nv;
    const cachedData = cache.get(cacheKey);
    
    if (cachedData) {
        try {
            const session = JSON.parse(cachedData);
            session.timestamp_last_activity = new Date().toISOString();
            // Lưu lại với thời gian hết hạn ban đầu (3600s)
            cache.put(cacheKey, JSON.stringify(session), config.CACHE_EXPIRATION_SECONDS); // <--- SỬ DỤNG config.CACHE_EXPIRATION_SECONDS
        } catch (e) {
            Logger.log(`Code.gs: Failed to update last activity for ${ma_nv}. Error: ${e.message}`);
        }
    }
}

function updateActiveSessionIdentity_(maNv, role, tenNv) {
    const cache = CacheService.getScriptCache();
    const key = ACTIVE_SESSION_CACHE_KEY + String(maNv || '').trim();
    const raw = cache.get(key);
    if (!raw) return;
    try {
        const session = JSON.parse(raw);
        session.role = String(role || '').trim();
        session.ten_nv = String(tenNv || '').trim();
        cache.put(key, JSON.stringify(session), getSessionConfig_().CACHE_EXPIRATION_SECONDS);
    } catch (e) {
        cache.remove(key);
    }
}

const SESSION_ACTIVITY_REFRESH_THROTTLE_MS = 120000; // 2 phút

function maybeRefreshSessionActivity_(ma_nv, sessionInfo) {
    if (!ma_nv) return;

    const userProperties = PropertiesService.getUserProperties();
    const props = userProperties.getProperties();
    const nowMs = Date.now();
    const lastTouchMs = parseInt(props.currentUserLastActivityTouchMs || '0', 10);

    if (!isNaN(lastTouchMs) && lastTouchMs > 0 && (nowMs - lastTouchMs) < SESSION_ACTIVITY_REFRESH_THROTTLE_MS) {
        return;
    }

    updateLastActivity_(ma_nv);
    userProperties.setProperty('currentUserLastActivityTouchMs', String(nowMs));

    if (sessionInfo && sessionInfo.ten_nv && !props.currentUserTenNV) {
        userProperties.setProperty('currentUserTenNV', String(sessionInfo.ten_nv).trim());
    }
}

/**
 * Buộc đăng xuất phiên hoạt động của Mã NV (dùng cho cơ chế chiếm quyền).
 * @param {string} ma_nv Mã nhân viên.
 * @param {string} conflictToken Mã xác nhận ngắn hạn do chính lần đăng nhập xung đột tạo ra.
 * @returns {object} Kết quả.
 */
function forceLogoutSession(ma_nv, conflictToken) {
    const maNvTrimmed = normalizeLoginMaNv_(ma_nv);
    if (!maNvTrimmed || !consumeSessionConflictToken_(maNvTrimmed, conflictToken)) {
        throw new Error('Yêu cầu ngắt phiên không hợp lệ hoặc đã hết hạn. Vui lòng đăng nhập lại.');
    }
    unregisterActiveSession_(maNvTrimmed);
    clearCachedCurrentSessionInExec_();
    return { success: true, message: `Phiên của Mã NV ${maNvTrimmed} đã bị ngắt.` };
}

/**
 * HÀM KHỞI ĐẦU CHÍNH CỦA WEB APP.
 * Trả về nội dung HTML cho trình duyệt.
 */
function doGet(e) {
  if (FORCE_RELOGIN_ON_DO_GET) {
    PropertiesService.getUserProperties().deleteAllProperties(); 
    Logger.log("Code.gs: User session cleared by doGet for forced re-login (DEBUG MODE).");
  } else {
    Logger.log("Code.gs: doGet called. User session maintained (PRODUCTION MODE).");
  }

  const htmlOutput = HtmlService.createTemplateFromFile('WebAppUI');
  
  // THAY ĐỔI CỐT LÕI: Đọc tham số chuyển hướng và truyền vào template
  const userProperties = PropertiesService.getUserProperties();
  const tempParams = userProperties.getProperty('tempViewParams');
  
  if (tempParams) {
      const params = JSON.parse(tempParams);
      if (params.targetView) {
          htmlOutput.targetView = params.targetView; // Truyền tên view đích
          userProperties.deleteProperty('tempViewParams'); // Xóa tham số sau khi đọc
          Logger.log(`Code.gs: Redirecting to ${params.targetView} after login.`);
      }
  } else {
      htmlOutput.targetView = null; // Đảm bảo biến tồn tại
  }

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
      const activeCheck = isMaNvActive_(maNvTrimmed);
      if (activeCheck.isActive) {
          const session = activeCheck.sessionInfo || {};
          const loginTime = new Date(session.timestamp_login);
          const formattedTime = isNaN(loginTime.getTime())
              ? 'không xác định'
              : Utilities.formatDate(loginTime, Session.getScriptTimeZone(), 'HH:mm \'ngày\' dd/MM/yyyy');
          const conflictToken = createSessionConflictToken_(maNvTrimmed);
          sessionLog_(`Code.gs: Login failed for Ma_NV: '${maNvTrimmed}'. Already active.`);
          return {
              success: false,
              message: `Mã NV: ${maNvTrimmed} đang có phiên hoạt động.`,
              isSessionConflict: true,
              conflictToken: conflictToken,
              conflictDetails: {
                  maNv: maNvTrimmed,
                  role: String(session.role || '').trim(),
                  loginTime: formattedTime
              }
          };
      }

      const nowMs = Date.now();
      const userProperties = PropertiesService.getUserProperties();
      userProperties.setProperties({
          currentUserMaNV: maNvTrimmed,
          currentUserRole: userRole,
          currentUserTenNV: tenNV,
          currentUserLastActivityTouchMs: String(nowMs)
      }, false);
      registerActiveSession_(maNvTrimmed, userRole, tenNV);
      const sessionPayload = { isLoggedIn: true, maNv: maNvTrimmed, role: userRole, tenNV: tenNV };
      setCachedCurrentSessionToExec_(sessionPayload);
      sessionLog_(`Code.gs: User '${maNvTrimmed}' logged in with role '${userRole}'.`);
      return { success: true, maNv: maNvTrimmed, role: userRole, tenNV: tenNV };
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
function getCurrentUserSession() {
  const cachedSession = getCachedCurrentSessionFromExec_();
  if (cachedSession && typeof cachedSession.isLoggedIn === 'boolean') {
      return cachedSession;
  }

  const userProperties = PropertiesService.getUserProperties();
  const userProps = userProperties.getProperties();
  const maNv = String(userProps.currentUserMaNV || '').trim();
  let role = String(userProps.currentUserRole || '').trim();
  let tenNV = String(userProps.currentUserTenNV || '').trim();
  let activeSessionInfo = null;
  // THAY ĐỔI CỐT LÕI: KIỂM TRA PHIÊN HOẠT ĐỘNG NGAY LẬP TỨC
  if (maNv) {
      const activeCheck = isMaNvActive_(maNv);
          if (!activeCheck.isActive) {
              // Phien het han (CacheService expired hoac Idle Timeout)
              sessionLog_(`Code.gs: Session for ${maNv} is expired or cache cleared. Returning isLoggedIn:false.`);
              // KHONG throw - tra ve false de client hien login form binh thuong
              logout();
              const expiredSession = { isLoggedIn: false };
              setCachedCurrentSessionToExec_(expiredSession);
              return expiredSession;
          }
      activeSessionInfo = activeCheck.sessionInfo || null;
      if (!tenNV && activeSessionInfo && activeSessionInfo.ten_nv) {
          tenNV = String(activeSessionInfo.ten_nv).trim();
      }
  }
  
  if (maNv) {
    const currentUser = getStaffMapByMaNv_()[String(maNv).trim()] || null;
    if (!currentUser || !isStaffAvailable_(currentUser)) {
        sessionLog_("Code.gs: Current user missing/inactive/transferred. Forcing logout.");
        logout();
        const inactiveSession = { isLoggedIn: false };
        setCachedCurrentSessionToExec_(inactiveSession);
        return inactiveSession;
    }
    const authoritativeRole = String(currentUser.Vai_Tro || '').trim();
    if (!isSupportedUserRole_(authoritativeRole)) {
        sessionLog_("Code.gs: Current user has an unsupported role. Forcing logout.");
        logout();
        const invalidRoleSession = { isLoggedIn: false };
        setCachedCurrentSessionToExec_(invalidRoleSession);
        return invalidRoleSession;
    }
    const authoritativeName = String(currentUser.Ten_NV || maNv).trim() || String(maNv).trim();
    if (role !== authoritativeRole || tenNV !== authoritativeName) {
        role = authoritativeRole;
        tenNV = authoritativeName;
        userProperties.setProperties({
            currentUserRole: role,
            currentUserTenNV: tenNV
        }, false);
        updateActiveSessionIdentity_(maNv, role, tenNV);
        sessionLog_("Code.gs: Updated session identity from DM_NV.");
    }
    maybeRefreshSessionActivity_(maNv, activeSessionInfo);
    sessionLog_(`Code.gs: Current session found: '${String(maNv).trim()}' ('${String(role).trim()}').`);
    const currentSession = { isLoggedIn: true, maNv: String(maNv).trim(), role: String(role).trim(), tenNV: tenNV };
    setCachedCurrentSessionToExec_(currentSession);
    return currentSession;
  }
  sessionLog_("Code.gs: No active user session found.");
  const noSession = { isLoggedIn: false };
  setCachedCurrentSessionToExec_(noSession);
  return noSession;
}

/**
 * Hàm kiểm tra trạng thái phiên mà KHÔNG cập nhật thời gian hoạt động cuối cùng.
 * Dùng cho cơ chế Heartbeat từ Client.
 * @returns {object} Trạng thái đăng nhập.
 */
function checkSessionStatus() {
  const maNv = PropertiesService.getUserProperties().getProperty('currentUserMaNV');
  if (!maNv) return { isLoggedIn: false };
  
  const activeCheck = isMaNvActive_(maNv);
  if (!activeCheck.isActive) {
      // Nếu hết hạn, thực hiện logout để ghi log và xóa sạch properties
      Logger.log(`Code.gs: checkSessionStatus detect expired session for ${maNv}. Forcing logout.`);
      logout();
      return { isLoggedIn: false };
  }
  // maybeRefreshSessionActivity_(maNv, activeCheck.sessionInfo || null);
  // Heartbeat chỉ kiểm tra hạn phiên, không được gia hạn phiên.
  // Việc gia hạn chỉ diễn ra khi người dùng thật sự thao tác qua các request nghiệp vụ.
  return { isLoggedIn: true, maNv: maNv };
}

/**
 * Xử lý logic đăng xuất và xóa phiên hoạt động. 
 * Ghi lại hành động LOGOUT vào Audit Log. 
 * @returns {object} Kết quả đăng xuất. 
 */
function logout() {
  const userProperties = PropertiesService.getUserProperties();
  const maNv = userProperties.getProperty('currentUserMaNV');
  try {
      if (maNv) logAuditActionToSheet_('LOGOUT', 'SYSTEM', maNv);
  } catch (auditError) {
      Logger.log(`Code.gs: Logout audit warning for ${maNv}: ${auditError.message}`);
  }
  try {
      if (maNv) unregisterActiveSession_(maNv);
  } finally {
      userProperties.deleteProperty('currentUserMaNV');
      userProperties.deleteProperty('currentUserRole');
      userProperties.deleteProperty('currentUserTenNV');
      userProperties.deleteProperty('currentUserLastActivityTouchMs');
      clearCachedCurrentSessionInExec_();
  }
  Logger.log("Code.gs: User logged out, session cleared.");
  return { success: true, message: 'Bạn đã đăng xuất thành công.' };
}

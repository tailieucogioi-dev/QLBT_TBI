/**
 * Đọc cấu hình phiên hoạt động từ Script Properties hoặc trả về giá trị mặc định.
 * @returns {object} Cấu hình phiên hoạt động.
 */
const SESSION_CONFIG_CACHE_KEY = 'SESSION_CONFIG_CACHE_V1';
const SESSION_CONFIG_CACHE_TTL_SECONDS = 300;
const SESSION_CONFIG_EXEC_TTL_MS = 30000;
const VIEW_HTML_CACHE_VERSION = 'v6_20260608_checklist_import_reports';
const VIEW_HTML_CACHE_TTL_SECONDS = 600;
const SESSION_VERBOSE_LOG = false;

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
    const source = staffData || getCachedSheetData(SHEET_NAMES.DM_NV);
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

function getSessionConfig() {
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
/**
 * Lưu cấu hình phiên hoạt động mới vào Script Properties.
 * @param {object} configData Dữ liệu cấu hình mới.
 * @returns {object} Kết quả thành công/thất bại.
 */
function saveSessionConfig(configData) {
    const properties = PropertiesService.getScriptProperties();
    try {
        properties.setProperty('OPERATOR_IDLE_TIMEOUT', configData.OPERATOR_IDLE_TIMEOUT);
        properties.setProperty('MANAGER_IDLE_TIMEOUT', configData.MANAGER_IDLE_TIMEOUT);
        properties.setProperty('CACHE_EXPIRATION_SECONDS', configData.CACHE_EXPIRATION_SECONDS);
        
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
function isMaNvActive(ma_nv) {
    const config = getSessionConfig();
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
function registerActiveSession(ma_nv, role, tenNv = '') {
    const config = getSessionConfig(); // <--- LẤY CẤU HÌNH MỚI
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
function unregisterActiveSession(ma_nv) {
    const cache = CacheService.getScriptCache();
    cache.remove(ACTIVE_SESSION_CACHE_KEY + ma_nv);
    Logger.log(`Code.gs: Unregistered active session for Ma_NV: ${ma_nv}`);
}

/**
 * Cập nhật timestamp hoạt động cuối cùng của phiên.
 * @param {string} ma_nv Mã nhân viên.
 */
function updateLastActivity(ma_nv) {
    const config = getSessionConfig(); // <--- LẤY CẤU HÌNH MỚI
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

    updateLastActivity(ma_nv);
    userProperties.setProperty('currentUserLastActivityTouchMs', String(nowMs));

    if (sessionInfo && sessionInfo.ten_nv && !props.currentUserTenNV) {
        userProperties.setProperty('currentUserTenNV', String(sessionInfo.ten_nv).trim());
    }
}

/**
 * Buộc đăng xuất phiên hoạt động của Mã NV (dùng cho cơ chế chiếm quyền).
 * @param {string} ma_nv Mã nhân viên.
 * @returns {object} Kết quả.
 */
function forceLogoutSession(ma_nv) {
    unregisterActiveSession(ma_nv);
    clearCachedCurrentSessionInExec_();
    return { success: true, message: `Phiên của Mã NV ${ma_nv} đã bị buộc đăng xuất.` };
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

  const managerViews = ['ExtendPlannedRepair', 'ManageEquipment', 'ManageStaff', 'ManageDamageTypes', 'ManageAssignment', 'BreakdownReport', 'DailyRepairLog', 'EquipmentStatusReport', 'EquipmentHoursReport', 'LogEquipmentHours', 'PerformanceSummary', 'PlannedRepairStatus', 'GeneralStatistics', 'ArchivingSettings', 'AuditLogReport', 'RecurrentFailureAnalysis', 'ConfigAgeFactors', 'ConfigRepairAlerts', 'ConvertRepair', 'ClearCache', 'MaintenanceEfficiency', 'ImportData', 'ChecklistImportManager', 'Dashboard', 'EmailConfig', 'InactiveStaffReport', 'LiquidatedEquipmentReport', 'SettingsChecklist', 'KTPT_Plan', 'KTPT_Report', 'KTPT_MasterData'];
   const operatorViews = ['OperatorBreakdownReport', 'StartRepair', 'EndRepair', 'OperatorStatus']; // CẬP NHẬT DANH SÁCH VIEW 

  if (managerViews.includes(viewName) && userSession.role !== ROLE_MANAGER) {
    sessionLog_(`Code.gs: User ${userSession.maNv} (${userSession.role}) tried to access manager view ${viewName} without manager role.`);
    throw new Error("Bạn không có quyền truy cập chức năng này.");
  }
  if (operatorViews.includes(viewName) && userSession.role !== ROLE_OPERATOR && userSession.role !== ROLE_MANAGER) {
    sessionLog_(`Code.gs: User ${userSession.maNv} (${userSession.role}) tried to access operator view ${viewName} without operator/manager role.`);
    throw new Error("Bạn không có quyền truy cập chức năng này.");
  }

  try {
    const viewCache = CacheService.getScriptCache();
    const viewCacheKey = `view_html_${VIEW_HTML_CACHE_VERSION}_${String(viewName)}_${String(userSession.role)}`;
    const cachedViewHtml = viewCache.get(viewCacheKey);
    if (cachedViewHtml && viewName !== 'SettingsChecklist') {
      return cachedViewHtml;
    }

    const template = HtmlService.createTemplateFromFile(viewName);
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
  const maNvTrimmed = String(ma_nv).trim();
  if (!maNvTrimmed) {
    return { success: false, message: 'Mã nhân viên không hợp lệ.' };
  }
  const staffData = getCachedSheetData(SHEET_NAMES.DM_NV);
  const staffMapByMaNv = getStaffMapByMaNv_(staffData);
  
  const activeCheck = isMaNvActive(maNvTrimmed); // SỬ DỤNG HÀM KIỂM TRA MỚI
  
  if (activeCheck.isActive) {
      const session = activeCheck.sessionInfo;
      const loginTime = new Date(session.timestamp_login);
      
      // Định dạng ngày giờ cho thông báo lỗi
      const formattedTime = Utilities.formatDate(loginTime, Session.getScriptTimeZone(), 'HH:mm \'ngày\' dd/MM/yyyy');
      
      sessionLog_(`Code.gs: Login failed for Ma_NV: '${maNvTrimmed}'. Already active.`);
      
      // THAY ĐỔI CỐT LÕI: TRẢ VỀ CHI TIẾT PHIÊN ĐANG HOẠT ĐỘNG
      return { 
          success: false, 
          message: `Mã NV: ${maNvTrimmed} đang có phiên hoạt động.`,
          isSessionConflict: true,
          conflictDetails: {
              maNv: maNvTrimmed,
              role: session.role,
              loginTime: formattedTime
          }
      };
  }
  const matchedStaff = staffMapByMaNv[maNvTrimmed] || null;
  if (matchedStaff) {
      if (!isStaffAvailable_(matchedStaff)) {
          return {
              success: false,
              message: 'Nhân viên này đã ' + getStaffStatus_(matchedStaff).toLowerCase() + ', không thể đăng nhập hệ thống.'
          };
      }
      const userRole = String(matchedStaff.Vai_Tro).trim();
      const tenNV = String(matchedStaff.Ten_NV).trim();
      const nowMs = Date.now();
      const userProperties = PropertiesService.getUserProperties();
      userProperties.setProperties({
          currentUserMaNV: maNvTrimmed,
          currentUserRole: userRole,
          currentUserTenNV: tenNV,
          currentUserLastActivityTouchMs: String(nowMs)
      }, false);
      registerActiveSession(maNvTrimmed, userRole, tenNV); // THAY ĐỔI CỐT LÕI: ĐĂNG KÝ PHIÊN VỚI VAI TRÒ
      const sessionPayload = { isLoggedIn: true, maNv: maNvTrimmed, role: userRole, tenNV: tenNV };
      setCachedCurrentSessionToExec_(sessionPayload);
      sessionLog_(`Code.gs: User '${maNvTrimmed}' logged in with role '${userRole}'.`);
      return { success: true, maNv: maNvTrimmed, role: userRole, tenNV: tenNV };
  }
  sessionLog_(`Code.gs: Login failed for Ma_NV: '${maNvTrimmed}'.`);
  return { success: false, message: 'Mã nhân viên không hợp lệ.' };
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
    logAuditActionToSheet('LOGIN', 'SYSTEM', userSession.maNv, `Vai_Tro: ${userSession.role}`);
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
      const activeCheck = isMaNvActive(maNv);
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
    const currentUserForStatus = getStaffMapByMaNv_()[String(maNv).trim()] || null;
    if (currentUserForStatus && !isStaffAvailable_(currentUserForStatus)) {
        sessionLog_("Code.gs: Current user is inactive/transferred. Forcing logout.");
        logout();
        const inactiveSession = { isLoggedIn: false };
        setCachedCurrentSessionToExec_(inactiveSession);
        return inactiveSession;
    }
    if (!tenNV) {
        tenNV = String(maNv).trim();
    }
    if (!role || !tenNV || String(tenNV).trim() === String(maNv).trim()) {
        const currentUser = getStaffMapByMaNv_()[String(maNv).trim()] || null;
        
        if (currentUser) {
            if (!isStaffAvailable_(currentUser)) {
                sessionLog_("Code.gs: Current user is inactive/transferred. Forcing logout.");
                logout();
                const inactiveSession = { isLoggedIn: false };
                setCachedCurrentSessionToExec_(inactiveSession);
                return inactiveSession;
            }
            tenNV = String(currentUser.Ten_NV).trim();
            role = String(currentUser.Vai_Tro).trim();
            userProperties.setProperties({
                currentUserRole: role,
                currentUserTenNV: tenNV
            }, false);
            sessionLog_("Code.gs: Restored/Updated user session details from DM_NV to UserProperties.");
        } else if (!role) {
            sessionLog_("Code.gs: User found in session but not in DM_NV and no role set. Forcing re-login.");
            const invalidSession = { isLoggedIn: false };
            setCachedCurrentSessionToExec_(invalidSession);
            return invalidSession;
        }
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
  
  const activeCheck = isMaNvActive(maNv);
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
  
  // 1. GHI AUDIT LOG: LOGOUT (Cập nhật Ngay_Gio_OUT)
  if (maNv) {
      logAuditActionToSheet('LOGOUT', 'SYSTEM', maNv);
      unregisterActiveSession(maNv);
  }
  
  userProperties.deleteProperty('currentUserMaNV');
  userProperties.deleteProperty('currentUserRole');
  userProperties.deleteProperty('currentUserTenNV');
  userProperties.deleteProperty('currentUserLastActivityTouchMs');
  clearCachedCurrentSessionInExec_();
  Logger.log("Code.gs: User logged out, session cleared.");
  return { success: true, message: 'Bạn đã đăng xuất thành công.' };
}

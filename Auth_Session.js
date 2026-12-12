/**
 * Đọc cấu hình phiên hoạt động từ Script Properties hoặc trả về giá trị mặc định.
 * @returns {object} Cấu hình phiên hoạt động.
 */
const SESSION_CONFIG_CACHE_KEY = 'SESSION_CONFIG_CACHE_V1';
const SESSION_CONFIG_CACHE_TTL_SECONDS = 300;
const SESSION_CONFIG_EXEC_TTL_MS = 30000;
const VIEW_HTML_CACHE_VERSION = 'v65_20261026_consistent_workflows';
const VIEW_HTML_CACHE_VERSIONS = Object.freeze({
  AppSupport: 'v10_20261209_issue_row_numbers',
  EquipmentProfile: 'v15_20261130_backlog_days',
  DataQualityReport: 'v9_20261011_insights_r15',
  EquipmentPriority: 'v5_20261011_insights_r14',
  ConvertRepair: 'v4_20261104_plain_loading',
  ImportData: 'v4_20261030_grouped_staff',
  DailyRepairLog: 'v1_20261010_safety_complete',
  ExtendPlannedRepair: 'v2_20261010_safety_complete',
  LogEquipmentHours: 'v3_20261020_network_recovery',
  ConfigAgeFactors: 'v1_20261010_safety_complete',
  ChecklistImportManager: 'v2_20261004_readable_warning',
  Dashboard: 'v90_20261112_initial_read_fallback',
  EmployeeRecords: 'v7_20261105_employee_export',
  EquipmentBacklog: 'v94_20261201_backlog_end_date',
  BreakdownReport: 'v12_20261128_repair_type_share',
  VesselRepairReport: 'v14_20261203_report_navigation',
  DamageGroupReport: 'v11_20261128_five_filters',
  PlannedRepairStatus: 'v12_20261130_plan_perf',
  EquipmentHoursReport: 'v8_20261203_local_edit_date',
  EquipmentStatusReport: 'v2_20261010_safety_complete',
  GeneralStatistics: 'v5_20261014_modal_windows',
  RecurrentFailureAnalysis: 'v3_20261014_modal_windows',
  MaintenanceEfficiency: 'v8_20261128_visible_charts',
  ChecklistAbnormalReport: 'v1_20260923_mode_aware_sync_refresh',
  AuditLogReport: 'v5_20261012_audit_access_removed',
  InactiveStaffReport: 'v2_20261009_report_scroll_final',
  LiquidatedEquipmentReport: 'v2_20261009_report_scroll_final',
  OperatorBreakdownReport: 'v2_20261010_safety_complete',
  MaintenancePlan: 'v117_20261126_cancel_latest_period',
  MaintenanceConfig: 'v131_20261209_engine_hour_edit',
  EngineOverhaul: 'v8_20261118_active_overhaul',
  OperatorStatus: 'v66_20260918_server_temp_assignment',
  StartRepair: 'v116_20261125_single_data_sync',
  EndRepair: 'v113_20261125_single_data_sync',
  ManageEquipment: 'v113_20261030_catalog_depth',
  ManageStaff: 'v113_20261030_staff_titles',
  ManageDamageTypes: 'v112_20261030_catalog_depth',
  ManageAssignment: 'v118_20261030_leader_groups',
  PerformanceSummary: 'v9_20261014_modal_windows',
  SettingsChecklist: 'v1_20261009_report_scroll_final',
  MaintenanceReport: 'v28_20261201_phase_markers',
  MaintenancePerformanceReport: 'v7_20261105_group_alignment',
  LoginPerformanceDiagnostics: 'v7_20261005_passive_operations',
  ArchivingSettings: 'v5_20261010_safety_complete',
  ClearCache: 'v1_20261010_recovery_state',
  UserGuide: 'v167_20261211_checklist_meter_day'
});
const VIEW_HTML_CACHE_TTL_SECONDS = 21600;
const SESSION_VERBOSE_LOG = false;
const SESSION_LOGIN_LOCK_WAIT_MS = 5000;
// Login shares ScriptLock with atomic sheet writes. Give those writes time to
// finish; a failed lock acquisition is explicitly safe for one client retry.
const SESSION_LOGIN_CONTENTION_WAIT_MS = 15000;
const APP_SESSION_VERSION = 'QLBT_SESSION_V2';
const APP_SESSION_PROPERTY_PREFIX = APP_SESSION_VERSION + '_USER_';
const APP_SESSION_TOKEN_SEPARATOR = '.';
const SESSION_ERROR_REQUIRED = 'SESSION_REQUIRED';
const SESSION_ERROR_EXPIRED = 'SESSION_EXPIRED';
const SESSION_ERROR_REPLACED = 'SESSION_REPLACED';
const MANAGER_VIEW_NAMES = Object.freeze(['AppSupport', 'EquipmentProfile', 'DataQualityReport', 'EquipmentPriority', 'ExtendPlannedRepair', 'ManageEquipment', 'ManageStaff', 'ManageDamageTypes', 'ManageAssignment', 'BreakdownReport', 'VesselRepairReport', 'DamageGroupReport', 'DailyRepairLog', 'EquipmentHoursReport', 'LogEquipmentHours', 'PerformanceSummary', 'PlannedRepairStatus', 'GeneralStatistics', 'ArchivingSettings', 'AuditLogReport', 'RecurrentFailureAnalysis', 'ConfigAgeFactors', 'ConfigRepairAlerts', 'ConvertRepair', 'ClearCache', 'LoginPerformanceDiagnostics', 'MaintenanceEfficiency', 'MaintenanceReport', 'MaintenancePerformanceReport', 'MaintenanceConfig', 'EngineOverhaul', 'EmployeeRecords', 'EquipmentBacklog', 'ImportData', 'ChecklistImportManager', 'ChecklistAbnormalReport', 'Dashboard', 'EmailConfig', 'InactiveStaffReport', 'LiquidatedEquipmentReport', 'SettingsChecklist', 'UserGuide']);
const OPERATOR_VIEW_NAMES = Object.freeze(['OperatorBreakdownReport', 'StartRepair', 'EndRepair', 'OperatorStatus', 'MaintenancePlan', 'UserGuide']);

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

function readRegisteredSession_(maNv, propertiesSnapshot) {
    const key = getSessionPropertyKey_(maNv);
    const raw = propertiesSnapshot ? propertiesSnapshot[key]
        : (typeof recoveryProperties_ === 'function' ? recoveryProperties_() : PropertiesService.getScriptProperties()).getProperty(key);
    if (!raw) return null;
    try {
        return JSON.parse(raw);
    } catch (e) {
        if (!propertiesSnapshot) {
            (typeof recoveryProperties_ === 'function' ? recoveryProperties_() : PropertiesService.getScriptProperties()).deleteProperty(key);
        }
        return null;
    }
}

function writeRegisteredSession_(sessionData) {
    const maNv = String(sessionData && sessionData.maNv || '').trim();
    if (!maNv) throw new Error('Không thể lưu phiên không có Mã NV.');
    (typeof recoveryProperties_ === 'function' ? recoveryProperties_() : PropertiesService.getScriptProperties()).setProperty(
        getSessionPropertyKey_(maNv),
        JSON.stringify(sessionData)
    );
}

function deleteRegisteredSessionIfTokenMatches_(maNv, token) {
    const current = readRegisteredSession_(maNv);
    if (!current || String(current.token || '') !== String(token || '')) return false;
    (typeof recoveryProperties_ === 'function' ? recoveryProperties_() : PropertiesService.getScriptProperties()).deleteProperty(getSessionPropertyKey_(maNv));
    return true;
}

function touchRegisteredSessionIfCurrent_(sessionData, lockWaitMs) {
    const lock = LockService.getScriptLock();
    let locked = false;
    const waitMs = Math.max(50, Number(lockWaitMs) || 250);
    try {
        // Cập nhật thời gian hoạt động chỉ là tác vụ phụ. Không được để
        // một giao dịch ghi đang giữ ScriptLock làm hỏng API chỉ đọc trạng thái PT.
        if (lock && typeof lock.tryLock === 'function') locked = lock.tryLock(waitMs);
        else {
            lock.waitLock(waitMs);
            locked = true;
        }
        if (!locked) return false;
        const latest = readRegisteredSession_(sessionData.maNv);
        if (!latest || String(latest.token || '') !== String(sessionData.token || '')) {
            throw new Error(SESSION_ERROR_REPLACED + ': Tài khoản đã đăng nhập trên thiết bị khác.');
        }
        // Giữ liên kết nhật ký đã ghi sau khi snapshot heartbeat được tạo.
        writeRegisteredSession_(Object.assign({}, latest, sessionData, { auditBinding: latest.auditBinding }));
        return true;
    } finally {
        try {
            if (locked && lock.hasLock()) lock.releaseLock();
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

    const registered = readRegisteredSession_(maNv, opts.propertiesSnapshot);
    if (!registered) {
        throw new Error(SESSION_ERROR_EXPIRED + ': Phiên làm việc đã hết hạn. Vui lòng đăng nhập lại.');
    }
    if (String(registered.token || '') !== normalizedToken) {
        throw new Error(SESSION_ERROR_REPLACED + ': Tài khoản đã đăng nhập trên thiết bị khác.');
    }

    const config = opts.propertiesSnapshot ? getSessionConfigFromProperties_(opts.propertiesSnapshot) : getSessionConfig_();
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
        tempMaPt: String(registered.tempMaPt || '').trim(),
        loginAt: registered.loginAt,
        lastActivityAt: shouldTouch ? new Date(nowMs).toISOString() : registered.lastActivityAt
    };
    if (shouldTouch) {
        touchRegisteredSessionIfCurrent_({
            maNv: session.maNv,
            role: session.role,
            tenNV: session.tenNV,
            token: normalizedToken,
            tempMaPt: session.tempMaPt,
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
    'getAppSupportData', 'getAppSupportExportWorkbook', 'getAppIssueFile', 'saveAppIssue', 'updateAppIssue', 'recordAppClientIssue', 'syncAppSupportRelease',
    'getDraftSaveRequestStatus', 'getEmployeeRecordsData', 'getEmployeeRecordFile',
    'getEquipmentInsightCatalog', 'getEquipmentProfileSummary', 'getEquipmentProfileData', 'getEquipmentProfileChecklist', 'getEquipmentDataQuality', 'getMaintenanceForecastData', 'getEquipmentPriorityData',
    'addAssignment', 'addChecklistConfig', 'addDamageType', 'addEquipment', 'addStaff', 'addEquipmentGroup', 'setEquipmentGroupStatus', 'updateEquipmentGroup', 'deleteEquipmentGroup',
    'archiveSpecificYear', 'checkEquipmentStatusAndActiveRepair', 'checkEquipmentRepairStatusAllowed', 'clearStaticCache',
    'convertRepairToPlanned', 'deleteAssignment', 'deleteDamageType', 'deleteEquipment',
    'deleteExtension', 'deleteHourLog', 'deleteRepairRecord', 'deleteStaff', 'deleteWorkLog',
    'diagnoseExportToLog', 'exportAuditLogReport', 'exportBreakdownReport',
    'exportDamageGroupReport', 'exportEquipmentHoursReport', 'exportEquipmentStatusReport',
    'exportPerformanceSummary', 'exportPlannedRepairStatus', 'generateNewMaHH',
    'generatePerformanceSummary', 'getActiveRepairData', 'getAgeFactorConfig',
    'getAssignmentRelatedData', 'getAuditLogReportData', 'getAutoImportStatus',
    'getRepairHoursTrendData', 'getBreakdownDetails', 'getBreakdownReportData', 'getVesselRepairReportData', 'getChecklistAbnormalReport', 'getChecklistDailyHourReport',
    'getChecklistDailyHourReportRange', 'getChecklistMissingSummary', 'getChecklistConfigHistory',
    'getChecklistConfigList', 'getChecklistImportStatus', 'getConversionThreshold',
    'getConvertibleRepairPageData', 'getConvertibleRepairs', 'getDailyRepairWork',
    'getDamageGroupReportData', 'getDamageGroupReportInitData', 'getDamageTypeFilterData',
    'getDamageTypeList', 'getDamageTypeRelatedDataForAdd', 'getDashboardData',
    'getArchivePreview', 'getArchivingStatus', 'getDeepArchiveConfig', 'getDeepArchiveDashboardAlert', 'getEmailConfig', 'getEquipmentHoursChartData',
    'getEquipmentGroupCatalog', 'getEquipmentHoursReportData', 'getEquipmentList', 'getEquipmentStatusReportData',
    'getExtensionsForEdit', 'getFailureDetailsByPtAndHh', 'getFilterDataForAnalysis',
    'getGeneralStatisticsBundle', 'getGeneralStatisticsPtDetails', 'getGlobalInitData',
    'getInactiveStaffReportData', 'getIndividualHoursReportData', 'getInitialStartRepairData',
    'getStartRepairEquipmentStates', 'getStartRepairPageData',
    'getLastHourLog', 'getLiquidatedEquipmentReportData', 'getMaintenanceEfficiencyData',
    'getMissingHourLogsDashboardData', 'getOperatorBreakdownReportData',
    'getOperatorStatusData', 'getPendingHourMeterConfirmations',
    'getPlannedActiveRepairsForDailyLog', 'getPlannedRepairStatusData',
    'getPlannedRepairsForExtension', 'getRecurrentFailureAnalysis',
    'getRepairDetailsForContextMenu', 'getRepairDetailsForEdit',
    'getRepairDetailsForQuickEditByMaNk', 'getSessionConfig', 'getStaffList', 'getStaffFormCatalog',
    'getMaintenancePlanData', 'getMaintenanceConfigData', 'getMaintenanceCharacteristicData', 'getMaintenanceAdjustmentData', 'previewMaintenanceAdjustment', 'previewMaintenanceCharacteristic', 'previewEquipmentWithCharacteristic', 'getMaintenanceEngineHourData', 'getMaintenanceReportData',
    'getEngineOverhaulData', 'getEngineOverhaulRepairOptions',
    'getMaintenanceReportExportData',
    'getMaintenanceReportPtDetails', 'getMaintenancePerformanceReportData', 'getMaintenanceTimeline',
    'getEquipmentBacklogData', 'getEquipmentBacklogDetail',
    'findEquipmentBacklogRepairCandidates',
    'getSystemDiagnostics', 'prepareDisasterRecoveryState', 'getTrendData', 'getUniqueNhomPtList',
    'measureReportPerformanceCase',
    'importAssignmentBatch', 'importDamageTypeBatch', 'importEquipmentBatch',
    'importHourLogBatch', 'importStaffBatch', 'loadView', 'quickSearchRepair',
    'saveMaintenanceConfig', 'applyMaintenanceCharacteristic', 'addEquipmentWithCharacteristic', 'stopMaintenanceProcess', 'importMaintenanceConfigs',
    'previewMaintenanceCycleChange', 'applyMaintenanceCycleChange', 'applyMaintenanceAdjustment',
    'saveInitialMaintenancePlan', 'importInitialMaintenancePlans', 'setInitialMaintenancePlanStatus', 'deleteInitialMaintenancePlan',
    'submitMaintenanceEngineHourLogs',
    'updateMaintenanceEngineHourRecord', 'deleteMaintenanceEngineHourRecord', 'startEngineOverhaul', 'finishEngineOverhaul', 'cancelEngineOverhaul', 'updateEngineOverhaul',
    'startMaintenanceSession', 'endMaintenanceSession', 'updateCompletedMaintenanceRecord', 'saveMaintenanceOverdueReason',
    'getMaintenanceCancellationData', 'applyMaintenanceCancellation', 'cancelMaintenanceRecord', 'exportMaintenanceReport', 'exportCurrentMaintenanceStatus',
    'saveEmployeeRecord', 'saveEquipmentBacklog', 'saveEquipmentBacklogBatch', 'updateEquipmentBacklog', 'setEquipmentBacklogCancelled',
    'linkEquipmentBacklogRepairs', 'unlinkEquipmentBacklogRepair',
    'closeEquipmentBacklog', 'reopenEquipmentBacklog', 'submitStartRepairForBacklog',
    'recordLoginAuditEvent', 'refreshKpiRegressionBaseline', 'reloadChecklistConfig',
    'removeAutoImportTrigger', 'resetChecklistImportCheckpoint',
    'resolveChecklistHourMeterConfirmations', 'restoreEquipmentFromTransfer',
    'runAutoImportNow', 'runKpiRegressionBaselineCheck', 'saveAgeFactorConfig',
    'saveChecklistConfig', 'saveConversionThreshold', 'saveDeepArchiveConfig',
    'saveEmailConfig', 'saveSessionConfig', 'setTempViewParams', 'setTemporaryEquipmentAssignment', 'setupArchivingTrigger',
    'setupAutoImportTrigger', 'setupEmailTriggers', 'submitDailyRepairWork',
    'submitAdditionalRepair', 'submitEndRepair', 'submitEndRepairBatch', 'submitExtendRepair', 'submitHourLog',
    'submitQuickEdit', 'submitStartRepair', 'testSendEmail', 'updateAssignment',
    'updateDamageType', 'updateEquipment', 'updateExtensionChain', 'updateHourLogsBatch',
    'updateLastActivity', 'updateRepairDetails', 'updateStaff', 'updateWorkLog',
    'validateChecklistHeaderForSettings'
]);

// Chỉ các RPC ghi dữ liệu mới trả snapshot phiên bản ngay trong chính response.
// Trình duyệt vừa ghi sẽ nhận mốc mới trước heartbeat, nên không tự hiện cảnh báo
// "dữ liệu thay đổi trên tài khoản khác"; các trình duyệt còn lại vẫn phát hiện đổi.
const DATA_MUTATING_RPC_METHODS = Object.freeze([
    'saveAppIssue', 'updateAppIssue', 'recordAppClientIssue', 'syncAppSupportRelease',
    'addAssignment', 'addChecklistConfig', 'addDamageType', 'addEquipment', 'addStaff', 'addEquipmentGroup', 'setEquipmentGroupStatus', 'updateEquipmentGroup', 'deleteEquipmentGroup',
    'archiveSpecificYear', 'convertRepairToPlanned',
    'deleteAssignment', 'deleteDamageType', 'deleteEquipment', 'deleteExtension',
    'deleteHourLog', 'deleteRepairRecord', 'deleteStaff', 'deleteWorkLog',
    'importAssignmentBatch', 'importDamageTypeBatch', 'importEquipmentBatch',
    'importHourLogBatch', 'importStaffBatch',
    'saveMaintenanceConfig', 'applyMaintenanceCharacteristic', 'addEquipmentWithCharacteristic', 'stopMaintenanceProcess', 'importMaintenanceConfigs',
    'applyMaintenanceCycleChange', 'applyMaintenanceAdjustment', 'saveInitialMaintenancePlan', 'importInitialMaintenancePlans',
    'setInitialMaintenancePlanStatus', 'deleteInitialMaintenancePlan',
    'submitMaintenanceEngineHourLogs', 'startMaintenanceSession', 'endMaintenanceSession', 'updateCompletedMaintenanceRecord',
    'updateMaintenanceEngineHourRecord', 'deleteMaintenanceEngineHourRecord', 'startEngineOverhaul', 'finishEngineOverhaul', 'cancelEngineOverhaul', 'updateEngineOverhaul',
    'saveMaintenanceOverdueReason', 'applyMaintenanceCancellation', 'cancelMaintenanceRecord',
    'saveEmployeeRecord', 'saveEquipmentBacklog', 'saveEquipmentBacklogBatch', 'updateEquipmentBacklog',
    'setEquipmentBacklogCancelled', 'linkEquipmentBacklogRepairs',
    'unlinkEquipmentBacklogRepair', 'closeEquipmentBacklog', 'reopenEquipmentBacklog',
    'submitStartRepairForBacklog', 'resolveChecklistHourMeterConfirmations',
    'restoreEquipmentFromTransfer', 'runAutoImportNow',
    'saveAgeFactorConfig', 'saveChecklistConfig', 'saveConversionThreshold',
    'saveDeepArchiveConfig', 'saveEmailConfig', 'saveSessionConfig',
    'submitAdditionalRepair', 'submitDailyRepairWork', 'submitEndRepair', 'submitEndRepairBatch',
    'submitExtendRepair', 'submitHourLog', 'submitQuickEdit', 'submitStartRepair',
    'updateAssignment', 'updateDamageType', 'updateEquipment', 'updateExtensionChain',
    'updateHourLogsBatch', 'updateRepairDetails', 'updateStaff', 'updateWorkLog'
]);

const DATA_CHANGE_EVENT_CACHE_KEY = 'QLBT_DATA_CHANGE_EVENTS_V1';
const DATA_CHANGE_EVENT_TTL_SECONDS = 600;
const DATA_CHANGE_EVENT_MAX_ITEMS = 40;

function getDataChangeDomain_(functionName) {
    const name = String(functionName || '');
    if (['saveAppIssue','updateAppIssue','recordAppClientIssue','syncAppSupportRelease'].includes(name)) return 'APP_SUPPORT';
    if (name === 'saveEmployeeRecord') return 'EMPLOYEE_RECORDS';
    if (['saveEquipmentBacklog', 'saveEquipmentBacklogBatch', 'updateEquipmentBacklog',
        'setEquipmentBacklogCancelled', 'linkEquipmentBacklogRepairs', 'unlinkEquipmentBacklogRepair',
        'closeEquipmentBacklog', 'reopenEquipmentBacklog', 'submitStartRepairForBacklog'].includes(name)) return 'BACKLOG';
    if (/Repair|WorkLog|Extension|convertRepair/i.test(name) || ['submitStartRepair', 'submitEndRepair', 'submitEndRepairBatch', 'submitQuickEdit'].includes(name)) return 'REPAIR';
    if (/Maintenance|EngineOverhaul/i.test(name)) return 'MAINTENANCE';
    if (/HourLog|Checklist.*Meter|AutoImport/i.test(name)) return 'HOURS';
    if (/Equipment/i.test(name)) return 'MASTER_EQUIPMENT';
    if (/Staff/i.test(name)) return 'MASTER_STAFF';
    if (/DamageType/i.test(name)) return 'MASTER_DAMAGE';
    if (/Assignment/i.test(name)) return 'MASTER_ASSIGNMENT';
    if (/ChecklistConfig/i.test(name)) return 'CONFIG_CHECKLIST';
    if (/AgeFactor/i.test(name)) return 'CONFIG_AGE';
    if (/ConversionThreshold/i.test(name)) return 'CONFIG_REPAIR';
    if (/EmailConfig/i.test(name)) return 'CONFIG_EMAIL';
    if (/SessionConfig/i.test(name)) return 'CONFIG_SESSION';
    if (/Archive|DeepArchive/i.test(name)) return 'ARCHIVE';
    return 'SYSTEM';
}

function getDataChangeSheetsForDomain_(domain) {
    const map = {
        APP_SUPPORT: ['LOI_UNG_DUNG'],
        EMPLOYEE_RECORDS: ['NDK_HO_SO', 'Chi_tiet_HS'],
        BACKLOG: ['TON_DONG_PT', 'LK_TD_NK_SC', 'NK_SC'],
        REPAIR: ['NK_SC', 'LS_GH', 'LS_CV_SC'],
        MAINTENANCE: ['DM_CAP_BD', 'KH_BD_PT', 'NK_BD', 'LS_PHIEN_BD', 'LS_GIO_HD', 'LS_GIO_DC', 'LS_DAI_TU_DC'],
        HOURS: ['LS_GIO_HD'],
        MASTER_EQUIPMENT: ['DM_PT', 'DM_NHOM_PT'],
        MASTER_STAFF: ['DM_NV'],
        MASTER_DAMAGE: ['DM_HU_HONG'],
        MASTER_ASSIGNMENT: ['PHAN_CONG_PT'],
        CONFIG_CHECKLIST: ['CONFIG_CHECKLIST'],
        CONFIG_AGE: ['CONFIG_AGE_FACTORS'],
        CONFIG_REPAIR: ['CONFIG_CONVERSION_THRESHOLD'],
        CONFIG_EMAIL: ['CONFIG_EMAIL'],
        CONFIG_SESSION: ['CONFIG_SESSION'],
        ARCHIVE: ['CONFIG_ARCHIVE']
    };
    return map[domain] || [];
}

function toDataChangeAction_(functionName) {
    return String(functionName || '')
        .replace(/([a-z0-9])([A-Z])/g, '$1_$2')
        .replace(/[^A-Za-z0-9]+/g, '_')
        .replace(/^_+|_+$/g, '')
        .toUpperCase();
}

function collectDataChangeIds_(value, ids, depth) {
    if (depth > 3 || value == null) return;
    if (Array.isArray(value)) {
        value.slice(0, 30).forEach(item => collectDataChangeIds_(item, ids, depth + 1));
        return;
    }
    if (typeof value !== 'object') return;
    Object.keys(value).slice(0, 60).forEach(key => {
        const normalized = String(key).replace(/[^A-Za-z0-9]/g, '').toLowerCase();
        const target = normalized === 'mapt' || normalized === 'maptref' ? ids.maPtList
            : normalized === 'mank' || normalized === 'manksc' || normalized === 'mankref' ? ids.maNkList
                : normalized === 'matd' || normalized === 'matdref' ? ids.maTdList : null;
        const item = value[key];
        if (target && item != null && typeof item !== 'object') {
            const text = String(item).trim();
            if (text && !target.includes(text) && target.length < 20) target.push(text);
        } else if (item && typeof item === 'object') collectDataChangeIds_(item, ids, depth + 1);
    });
}

function buildDataChangeEvent_(functionName, args, session) {
    const domain = getDataChangeDomain_(functionName);
    const ids = { maPtList: [], maNkList: [], maTdList: [] };
    collectDataChangeIds_(Array.isArray(args) ? args : [], ids, 0);
    const firstArg = Array.isArray(args) ? args[0] : null;
    if (typeof firstArg === 'string') {
        const text = firstArg.trim();
        if (/Equipment$/i.test(functionName) && text) ids.maPtList.push(text);
        else if (/EquipmentBacklog|BacklogRepair|reopenEquipmentBacklog|setEquipmentBacklog/i.test(functionName) && text) ids.maTdList.push(text);
        else if (/Repair|WorkLog|Extension/i.test(functionName) && text) ids.maNkList.push(text);
    }
    const secondArg = Array.isArray(args) ? args[1] : null;
    if (/BacklogRepair/i.test(functionName)) {
        (Array.isArray(secondArg) ? secondArg : [secondArg]).filter(Boolean).forEach(value => {
            const text = String(value).trim();
            if (text && !ids.maNkList.includes(text) && ids.maNkList.length < 20) ids.maNkList.push(text);
        });
    }
    const now = Date.now();
    const suffix = typeof Utilities !== 'undefined' && Utilities.getUuid
        ? String(Utilities.getUuid()).replace(/-/g, '').slice(0, 10)
        : String(Math.floor(Math.random() * 1000000000));
    return {
        eventId: `${now}-${suffix}`,
        domain: domain,
        action: toDataChangeAction_(functionName),
        maPt: ids.maPtList[0] || '',
        maNk: ids.maNkList[0] || '',
        maTd: ids.maTdList[0] || '',
        maPtList: ids.maPtList,
        maNkList: ids.maNkList,
        maTdList: ids.maTdList,
        changedSheets: getDataChangeSheetsForDomain_(domain),
        actorMaNv: String(session && session.maNv || ''),
        occurredAt: now
    };
}

function readDataChangeEvents_() {
    try {
        const raw = CacheService.getScriptCache().get(DATA_CHANGE_EVENT_CACHE_KEY);
        const parsed = raw ? JSON.parse(raw) : [];
        return Array.isArray(parsed) ? parsed : [];
    } catch (e) {
        return [];
    }
}

function registerDataChangeEvent_(functionName, args, session) {
    const event = buildDataChangeEvent_(functionName, args, session);
    let lock = null;
    let locked = false;
    try {
        lock = LockService.getScriptLock();
        if (lock && typeof lock.tryLock === 'function') locked = lock.tryLock(250);
        else if (lock && typeof lock.waitLock === 'function') {
            lock.waitLock(250);
            locked = true;
        }
        if (!locked) return null;
        const events = readDataChangeEvents_();
        events.push(event);
        CacheService.getScriptCache().put(
            DATA_CHANGE_EVENT_CACHE_KEY,
            JSON.stringify(events.slice(-DATA_CHANGE_EVENT_MAX_ITEMS)),
            DATA_CHANGE_EVENT_TTL_SECONDS
        );
        return event;
    } catch (e) {
        return null;
    } finally {
        if (locked && lock && typeof lock.releaseLock === 'function') lock.releaseLock();
    }
}

function getClientDataChangeSnapshot_(afterEventId) {
    const events = readDataChangeEvents_();
    const cursor = events.length ? String(events[events.length - 1].eventId || '') : '0';
    const requestedCursor = String(afterEventId || '');
    if (!requestedCursor) return { cursor: cursor, events: [] };
    const index = events.findIndex(event => String(event.eventId || '') === requestedCursor);
    return { cursor: cursor, events: index >= 0 ? events.slice(index + 1) : events.slice(-20) };
}

function attachDataVersionsToMutationResult_(functionName, result, changeEvent) {
    if (!DATA_MUTATING_RPC_METHODS.includes(functionName) || !result || typeof result !== 'object' || result.success === false) {
        return result;
    }
    if (typeof getClientDataVersions_ !== 'function') return result;
    const changeSnapshot = getClientDataChangeSnapshot_(changeEvent && changeEvent.eventId);
    return Object.assign({}, result, {
        dataVersions: getClientDataVersions_(),
        dataWrittenVersions: Object.assign({}, typeof writtenDataVersions_ === 'undefined' ? {} : writtenDataVersions_),
        dataChangeEvent: changeEvent || null,
        dataChangeCursor: changeEvent ? changeEvent.eventId : changeSnapshot.cursor
    });
}

function authenticatedApiCall(sessionToken, functionName, args, includeReadScope, requestMeta) {
    const apiStartedAt = Date.now();
    const normalizedName = String(functionName || '').trim();
    if (!AUTHENTICATED_RPC_METHODS.includes(normalizedName)) {
        throw new Error('Chức năng yêu cầu không hợp lệ hoặc chưa được cấp quyền gọi từ giao diện.');
    }
    let session;
    try {
        session = validateBrowserSessionToken_(sessionToken, { touch: true });
    } catch (error) {
        if (normalizedName === 'getDashboardData' && /\bDEADLINE_EXCEEDED\b/i.test(String(error.message || error))) {
            Logger.log('DASHBOARD_READ_ERROR stage=session_validation code=DEADLINE_EXCEEDED');
        }
        throw error;
    }
    setCachedCurrentSessionToExec_(session);
    const handler = globalThis[normalizedName];
    if (typeof handler !== 'function') {
        throw new Error('Hàm máy chủ không tồn tại: ' + normalizedName);
    }
    const normalizedArgs = Array.isArray(args) ? args : [];
    const collectReadScope = includeReadScope === true && !DATA_MUTATING_RPC_METHODS.includes(normalizedName) && /Report|Statistics|Analysis|Summary|Performance/.test(normalizedName);
    if (typeof QLBT_HISTORY_READ_SCOPE_ !== 'undefined') QLBT_HISTORY_READ_SCOPE_ = collectReadScope ? {sources:[], cachedResult:false} : null;
    const apiAuthMs = Date.now()-apiStartedAt;
    if (typeof AUDIT_WRITE_WARNINGS_ !== 'undefined') AUDIT_WRITE_WARNINGS_ = [];
    if (requestMeta && requestMeta.requestId && typeof runDraftSaveRequest_ !== 'function') throw new Error('Chưa cập nhật đủ bộ mã khôi phục nháp. Nội dung chưa được gửi; hãy cập nhật Draft_Recovery.');
    let result;
    try {
      result = requestMeta && requestMeta.requestId
          ? runDraftSaveRequest_(normalizedName, normalizedArgs, requestMeta, handler)
          : handler.apply(null, normalizedArgs);
    } catch (error) {
      if (requestMeta && requestMeta.deferAppIssues === true) {
        let diagnostic=null;
        try { if(typeof appIssueBuildServerDiagnostic_==='function')diagnostic=appIssueBuildServerDiagnostic_(normalizedName,error,normalizedArgs,false); } catch(ignore) {}
        return {qlbtRpcFailure:true,error:{message:String(error.message||error),code:String(error.code||'')},appIssue:diagnostic};
      }
      throw error;
    }
    if (result && result.success === false && requestMeta && requestMeta.deferAppIssues === true) {
      try { if(typeof appIssueBuildServerDiagnostic_==='function') { const diagnostic=appIssueBuildServerDiagnostic_(normalizedName,result,normalizedArgs,true);if(diagnostic)result=Object.assign({},result,{appIssue:diagnostic}); } } catch(ignore) {}
    }
    const syncStartedAt = Date.now();
    const successfulMutation = DATA_MUTATING_RPC_METHODS.includes(normalizedName) && result && typeof result === 'object' && result.success !== false && result.recoveredRequest !== true &&
        (normalizedName !== 'syncAppSupportRelease' || Number(result.removed) > 0);
    const changeEvent = successfulMutation ? registerDataChangeEvent_(normalizedName, normalizedArgs, session) : null;
    if (successfulMutation && normalizedName === 'startEngineOverhaul' && normalizedArgs[0] && normalizedArgs[0].taoPhieuSc) {
      registerDataChangeEvent_('submitStartRepair', [{ maPt: normalizedArgs[0].maPt, maNk: result.maNk }], session);
    }
    const response = normalizedName === 'syncAppSupportRelease' && !successfulMutation
        ? result : attachDataVersionsToMutationResult_(normalizedName, result, changeEvent);
    if (successfulMutation && response && typeof response === 'object' && typeof AUDIT_WRITE_WARNINGS_ !== 'undefined' && AUDIT_WRITE_WARNINGS_.length) {
        response.auditWarning = 'Đã lưu dữ liệu nhưng chưa ghi được nhật ký. Không lưu lại; báo quản lý kiểm tra LS_AUDIT_LOG.';
        response.message = (response.message ? String(response.message) + ' ' : '') + response.auditWarning;
    }
    // Chỉ gắn số đo vào RPC đã có diagnostics; không thay kết quả/quyền/đồng bộ.
    try {
      if(response && response.performanceDiagnostics)Object.assign(response.performanceDiagnostics,{
        apiAuthMs:apiAuthMs,apiSyncMs:Date.now()-syncStartedAt,apiTotalMs:Date.now()-apiStartedAt
      });
    }catch(measureError){}
    if (collectReadScope && typeof QLBT_HISTORY_READ_SCOPE_ !== 'undefined') {
        return {qlbtReadEnvelope:true, result:response, readScope:QLBT_HISTORY_READ_SCOPE_};
    }
    return response;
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

function getSessionConfigFromProperties_(properties) {
    const config = {
        OPERATOR_IDLE_TIMEOUT: parseInt(properties.OPERATOR_IDLE_TIMEOUT) || DEFAULT_CONFIG.OPERATOR_IDLE_TIMEOUT,
        MANAGER_IDLE_TIMEOUT: parseInt(properties.MANAGER_IDLE_TIMEOUT) || DEFAULT_CONFIG.MANAGER_IDLE_TIMEOUT,
        CACHE_EXPIRATION_SECONDS: parseInt(properties.CACHE_EXPIRATION_SECONDS) || DEFAULT_CONFIG.CACHE_EXPIRATION_SECONDS
    };
    const maxIdle = Math.max(config.OPERATOR_IDLE_TIMEOUT, config.MANAGER_IDLE_TIMEOUT) * 60;
    if (config.CACHE_EXPIRATION_SECONDS < maxIdle) config.CACHE_EXPIRATION_SECONDS = maxIdle + 60;
    return config;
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
    try {
        const cachedConfigRaw = scriptCache.get(SESSION_CONFIG_CACHE_KEY);
        if (cachedConfigRaw) {
            const cachedConfig = JSON.parse(cachedConfigRaw);
            if (![cachedConfig?.OPERATOR_IDLE_TIMEOUT, cachedConfig?.MANAGER_IDLE_TIMEOUT, cachedConfig?.CACHE_EXPIRATION_SECONDS]
                .every(value => Number.isFinite(value) && value > 0)) {
                throw new Error('Cache cấu hình phiên không hợp lệ.');
            }
            if (execCache) {
                execCache.__SESSION_CONFIG__ = cachedConfig;
                execCache.__SESSION_CONFIG_TS__ = nowMs;
            }
            return cachedConfig;
        }
    } catch (e) { sessionLog_('Đọc cache cấu hình phiên thất bại: ' + e.message); }

    const properties = (typeof recoveryProperties_ === 'function' ? recoveryProperties_() : PropertiesService.getScriptProperties()).getProperties();
    const config = getSessionConfigFromProperties_(properties);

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
    const properties = (typeof recoveryProperties_ === 'function' ? recoveryProperties_() : PropertiesService.getScriptProperties());
    try {
        properties.setProperties({OPERATOR_IDLE_TIMEOUT:String(operatorTimeout), MANAGER_IDLE_TIMEOUT:String(managerTimeout), CACHE_EXPIRATION_SECONDS:String(cacheExpiration)}, false);
        
        // Xóa cache phiên để buộc áp dụng cấu hình mới ngay lập tức
        const cache = CacheService.getScriptCache();
        cache.remove(ACTIVE_SESSION_CACHE_KEY); 
        cache.remove(SESSION_CONFIG_CACHE_KEY);
        const execCache = getExecCacheObject_();
        if (execCache) {
            delete execCache.__SESSION_CONFIG__;
            delete execCache.__SESSION_CONFIG_TS__;
        }
        bumpSheetVersion_('CONFIG_SESSION');
        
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
        tempMaPt: '',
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
        tempMaPt: '',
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
    const activityPersisted = touchRegisteredSessionIfCurrent_({
        maNv: currentSession.maNv,
        role: currentSession.role,
        tenNV: currentSession.tenNV,
        token: currentSession.sessionToken,
        tempMaPt: currentSession.tempMaPt || '',
        loginAt: currentSession.loginAt,
        lastActivityAt: new Date().toISOString()
    }, 2000);
    return { success: activityPersisted, activityPersisted: activityPersisted };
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
  htmlOutput.draftScope = JSON.stringify({environment:QLBT_ENVIRONMENT_CONFIG_.environment,app:QLBT_ENVIRONMENT_CONFIG_.expectedScriptId || SPREADSHEET_ID});
  const appRelease = typeof getAppReleaseInfo_ === 'function' ? getAppReleaseInfo_() : {version:'Chưa xác định'};
  htmlOutput.appReleaseJson = JSON.stringify(appRelease);
  htmlOutput.appReleaseVersion = appRelease.version;
  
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
    const viewCacheVersion = VIEW_HTML_CACHE_VERSIONS[normalizedViewName] || VIEW_HTML_CACHE_VERSION;
    const viewCacheKey = `${VIEW_HTML_CACHE_VERSION}_view_html_${viewCacheVersion}_${normalizedViewName}_${String(userSession.role)}`;
    const viewPayload = typeof getCachePayload_ === 'function' ? getCachePayload_(viewCache, viewCacheKey) : null;
    const cachedViewHtml = typeof getCachePayload_ === 'function' ? (viewPayload && viewPayload.raw) : viewCache.get(viewCacheKey);
    if (cachedViewHtml && viewName !== 'SettingsChecklist') {
      return cachedViewHtml;
    }

    const template = HtmlService.createTemplateFromFile(normalizedViewName);
    template.currentUserRole = userSession.role;
    template.currentUserMaNV = userSession.maNv;
    const htmlContent = template.evaluate().getContent();
    try {
      if (viewName !== 'SettingsChecklist') {
        if (typeof putCachePayload_ === 'function') putCachePayload_(viewCache, viewCacheKey, htmlContent, VIEW_HTML_CACHE_TTL_SECONDS);
        else viewCache.put(viewCacheKey, htmlContent, VIEW_HTML_CACHE_TTL_SECONDS);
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
  const startedAt = Date.now();
  const timings = {};
  const result = loginStaffSession_(ma_nv, timings);
  return Object.assign({}, result, {
    performanceDiagnostics: Object.assign({ totalMs: Date.now() - startedAt }, timings)
  });
}

function loginStaffSession_(ma_nv, timings) {
  const maNvTrimmed = normalizeLoginMaNv_(ma_nv);
  if (!maNvTrimmed) {
    return { success: false, message: 'Mã nhân viên không hợp lệ.' };
  }
  const staffLookupStartedAtMs = Date.now();
  const staffData = getCachedSheetData_(SHEET_NAMES.DM_NV);
  const staffMapByMaNv = getStaffMapByMaNv_(staffData);
  const matchedStaff = staffMapByMaNv[maNvTrimmed] || null;
  timings.staffLookupMs = Date.now() - staffLookupStartedAtMs;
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
  let loginLockAcquired = false;
  try {
      const lockStartedAtMs = Date.now();
      if(typeof loginLock.tryLock==='function')loginLockAcquired=loginLock.tryLock(SESSION_LOGIN_CONTENTION_WAIT_MS);
      else {loginLock.waitLock(SESSION_LOGIN_CONTENTION_WAIT_MS);loginLockAcquired=true;}
      timings.lockWaitMs = Date.now() - lockStartedAtMs;
      if(!loginLockAcquired)return {success:false,reason:'LOGIN_BUSY',retryable:true,message:'Hệ thống đang hoàn tất thao tác dữ liệu. Vui lòng thử đăng nhập lại sau ít giây.'};
      const sessionStartedAtMs = Date.now();
      const hadPreviousSession = Boolean(readRegisteredSession_(maNvTrimmed));
      const sessionPayload = registerActiveSession_(maNvTrimmed, userRole, tenNV);
      setCachedCurrentSessionToExec_(sessionPayload);
      timings.sessionInitMs = Date.now() - sessionStartedAtMs;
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
      return {
          success: false,
          reason: 'LOGIN_SESSION_INIT_FAILED',
          retryable: false,
          message: loginLockAcquired
              ? 'Không thể khởi tạo phiên làm việc. Vui lòng thử lại.'
              : 'Không thể kết nối dịch vụ phiên làm việc. Vui lòng thử lại.'
      };
  } finally {
      try {
          if (loginLockAcquired && loginLock.hasLock()) loginLock.releaseLock();
      } catch (e2) {}
  }
}

function loginWithWarmView(ma_nv) {
  const requestStartedAtMs = Date.now();
  const timings = {};
  const loginResult = loginStaffSession_(ma_nv, timings);
  const loginCompletedAtMs = Date.now();
  if (!loginResult.success) {
    return Object.assign({}, loginResult, {
      performanceDiagnostics: Object.assign({ totalMs: loginCompletedAtMs - requestStartedAtMs }, timings)
    });
  }

  const defaultView = String(loginResult.role || '').trim() === 'Điều khiển' ? 'OperatorStatus' : 'Dashboard';
  let warmedHtml = null;
  try {
    warmedHtml = loadView(defaultView);
  } catch (e) {
    sessionLog_(`Code.gs: loginWithWarmView - warm view failed (${defaultView}): ${e.message}`);
  }
  const warmViewCompletedAtMs = Date.now();

  let dataChangeCursor = '';
  let dataVersions = null;
  try {
    dataChangeCursor = getClientDataChangeSnapshot_('').cursor;
    dataVersions = getClientDataVersions_();
  } catch (error) {
    sessionLog_('Đồng bộ dữ liệu sau xác thực thất bại: ' + error.message);
  }
  const requestCompletedAtMs = Date.now();
  return Object.assign({}, loginResult, {
    preloadedViewName: defaultView,
    preloadedViewHtml: warmedHtml || null,
    dataVersions: dataVersions,
    dataChangeCursor: dataChangeCursor,
    performanceDiagnostics: {
      totalMs: requestCompletedAtMs - requestStartedAtMs,
      loginMs: loginCompletedAtMs - requestStartedAtMs,
      warmViewMs: warmViewCompletedAtMs - loginCompletedAtMs,
      syncMs: requestCompletedAtMs - warmViewCompletedAtMs,
      defaultView: defaultView,
      warmViewReady: Boolean(warmedHtml),
      staffLookupMs: timings.staffLookupMs,
      lockWaitMs: timings.lockWaitMs,
      sessionInitMs: timings.sessionInitMs
    }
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
    const auditResult = logAuditActionToSheet_('LOGIN', 'SYSTEM', userSession.maNv, `Vai_Tro: ${userSession.role}`);
    if (auditResult && auditResult.success === false) return auditResult;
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
function checkSessionStatus(sessionToken, dataChangeCursor) {
  let stage = 'script_properties';
  try {
      // Dùng cùng một lần đọc Properties cho phiên, cấu hình và phiên bản sheet.
      const propertiesSnapshot = getMaNvFromSessionToken_(sessionToken)
          ? PropertiesService.getScriptProperties().getProperties() : undefined;
      stage = 'session_validation';
      const session = validateBrowserSessionToken_(sessionToken, { touch: false, propertiesSnapshot });
      stage = 'data_change_events';
      const dataChangeSnapshot = getClientDataChangeSnapshot_(dataChangeCursor);
      stage = 'data_versions';
      return {
          isLoggedIn: true,
          maNv: session.maNv,
          tempMaPt: session.tempMaPt || '',
          dataVersions: getClientDataVersions_(propertiesSnapshot),
          dataChangeEvents: dataChangeSnapshot.events,
          dataChangeCursor: dataChangeSnapshot.cursor
      };
  } catch (e) {
      const message = String(e && e.message || '');
      if (/\bDEADLINE_EXCEEDED\b/i.test(message)) {
          Logger.log(`HEARTBEAT_READ_ERROR stage=${stage} code=DEADLINE_EXCEEDED`);
      }
      const reason = message.split(':')[0];
      if (![SESSION_ERROR_REQUIRED, SESSION_ERROR_EXPIRED, SESSION_ERROR_REPLACED].includes(reason)) throw e;
      return {
          isLoggedIn: false,
          reason: reason,
          message: message.replace(/^[A-Z_]+:\s*/, '')
      };
  }
}

/**
 * Lưu PT phân công tạm trong phiên máy chủ để các API sửa chữa không phải tin dữ liệu client.
 */
function setTemporaryEquipmentAssignment(maPt) {
  const session = requireAuthenticatedSession_([ROLE_OPERATOR]);
  const normalizedMaPt = String(maPt || '').trim();
  if (!normalizedMaPt) throw new Error('Vui lòng chọn phương tiện phân công tạm.');
  const equipment = getCachedSheetData_(SHEET_NAMES.DM_PT)
    .find(pt => String(pt.Ma_PT || '').trim() === normalizedMaPt);
  if (!equipment || !isEquipmentAssignable_(equipment)) {
    throw new Error('Phương tiện không tồn tại hoặc không còn được phép phân công.');
  }

  const lock = LockService.getScriptLock();
  try {
    lock.waitLock(SESSION_LOGIN_LOCK_WAIT_MS);
    const latest = readRegisteredSession_(session.maNv);
    if (!latest || String(latest.token || '') !== String(session.sessionToken || '')) {
      throw new Error(SESSION_ERROR_REPLACED + ': Tài khoản đã đăng nhập trên thiết bị khác.');
    }
    latest.tempMaPt = normalizedMaPt;
    latest.lastActivityAt = new Date().toISOString();
    writeRegisteredSession_(latest);
    const updatedSession = Object.assign({}, session, {
      tempMaPt: normalizedMaPt,
      lastActivityAt: latest.lastActivityAt
    });
    setCachedCurrentSessionToExec_(updatedSession);
    return { success: true, tempMaPt: normalizedMaPt, dataVersions: getClientDataVersions_() };
  } finally {
    try { if (lock.hasLock()) lock.releaseLock(); } catch (e) {}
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
      if (maNv) logAuditActionToSheet_('LOGOUT', 'SYSTEM', maNv, '', { sessionToken: effectiveToken, maNv: maNv });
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

// --- START OF FILE Code.gs (FINAL MIGRATION UPDATE) ---

// ====================================================================
// CẤU HÌNH MÔI TRƯỜNG — FAIL CLOSED
// Script Properties bắt buộc:
//   QLBT_ENVIRONMENT = PRODUCTION | TEST | RECOVERY
//   QLBT_DATA_SPREADSHEET_ID = ID file dữ liệu của đúng môi trường
//   QLBT_EXPECTED_SCRIPT_ID = Script ID của đúng Apps Script project
// Khi copy project, Script Properties không đi theo nên bản copy sẽ từ chối
// khởi động cho đến khi được cấu hình rõ ràng. Điều này ngăn Test/Recovery
// vô tình đọc hoặc ghi vào QLBT_TBI Production.
// ====================================================================
const QLBT_ENV_PROPERTY_KEYS_ = Object.freeze({
  ENVIRONMENT: 'QLBT_ENVIRONMENT',
  DATA_SPREADSHEET_ID: 'QLBT_DATA_SPREADSHEET_ID',
  EXPECTED_SCRIPT_ID: 'QLBT_EXPECTED_SCRIPT_ID'
});

const QLBT_ALLOWED_ENVIRONMENTS_ = Object.freeze(['PRODUCTION', 'TEST', 'RECOVERY']);
const QLBT_PRODUCTION_SPREADSHEET_ID_ = '1JaVQvyMH1NJLxsiGpbKW8cl3cUyP-3A5AVMi7DiPjuo';
const QLBT_PRODUCTION_SCRIPT_ID_ = '1UWvzB1ERrP0CR_FKt9j0zjdyXS2fDCYsfkYsdrY0-JPmee1QvLC-wPcN';

//const QLBT_PRODUCTION_SPREADSHEET_ID_ = '1Cc63DxOkb4_y0oI69eiadOJZl0shKcIhgDthK2RNLp4';
//const QLBT_PRODUCTION_SCRIPT_ID_ = '1TYJJlT90U7WVGwO0LFiN_R4QbS4SXcHRIq5HwhRCtzb8p5PSoL5HqNcG';

function loadQlbtEnvironmentConfig_() {
  // Hỗ trợ các test Node cũ chỉ nạp riêng Code.js. Apps Script thật luôn có
  // đồng thời PropertiesService và ScriptApp, nên nhánh này không thể được
  // dùng để bỏ qua kiểm tra trong Web App.
  if (typeof PropertiesService === 'undefined' || typeof ScriptApp === 'undefined') {
    return Object.freeze({
      environment: 'LOCAL_TEST',
      spreadsheetId: 'LOCAL_TEST',
      expectedScriptId: '',
      currentScriptId: '',
      validated: true
    });
  }

  const properties = (typeof recoveryProperties_ === 'function' ? recoveryProperties_() : PropertiesService.getScriptProperties());
  const environment = String(properties.getProperty(QLBT_ENV_PROPERTY_KEYS_.ENVIRONMENT) || '')
    .trim()
    .toUpperCase();
  const spreadsheetId = String(properties.getProperty(QLBT_ENV_PROPERTY_KEYS_.DATA_SPREADSHEET_ID) || '').trim();
  const expectedScriptId = String(properties.getProperty(QLBT_ENV_PROPERTY_KEYS_.EXPECTED_SCRIPT_ID) || '').trim();
  const currentScriptId = String(ScriptApp.getScriptId() || '').trim();

  if (!QLBT_ALLOWED_ENVIRONMENTS_.includes(environment)) {
    throw new Error('Môi trường chưa được cấu hình an toàn. Vui lòng thiết lập QLBT_ENVIRONMENT trong Script Properties.');
  }
  if (!spreadsheetId || !expectedScriptId) {
    throw new Error('Thiếu QLBT_DATA_SPREADSHEET_ID hoặc QLBT_EXPECTED_SCRIPT_ID trong Script Properties.');
  }
  if (!currentScriptId || currentScriptId !== expectedScriptId) {
    throw new Error('Script ID hiện tại không khớp cấu hình môi trường. Ứng dụng đã dừng để tránh ghi nhầm dữ liệu.');
  }

  if (environment === 'PRODUCTION') {
    if (spreadsheetId !== QLBT_PRODUCTION_SPREADSHEET_ID_ || currentScriptId !== QLBT_PRODUCTION_SCRIPT_ID_) {
      throw new Error('Cấu hình PRODUCTION không khớp project/file dữ liệu Production đã đăng ký.');
    }
  } else {
    if (spreadsheetId === QLBT_PRODUCTION_SPREADSHEET_ID_ || currentScriptId === QLBT_PRODUCTION_SCRIPT_ID_) {
      throw new Error('Môi trường TEST/RECOVERY không được phép dùng Spreadsheet hoặc Script ID của Production.');
    }
  }

  return Object.freeze({
    environment: environment,
    spreadsheetId: spreadsheetId,
    expectedScriptId: expectedScriptId,
    currentScriptId: currentScriptId,
    validated: true
  });
}

const QLBT_ENVIRONMENT_CONFIG_ = loadQlbtEnvironmentConfig_();
const SPREADSHEET_ID = QLBT_ENVIRONMENT_CONFIG_.spreadsheetId;

function getQlbtEnvironmentConfig_() {
  return QLBT_ENVIRONMENT_CONFIG_;
}

function getQlbtEnvironmentDiagnostic_() {
  const config = getQlbtEnvironmentConfig_();
  return {
    environment: config.environment,
    configured: Boolean(config.spreadsheetId && config.expectedScriptId),
    scriptMatched: config.currentScriptId === config.expectedScriptId,
    productionIsolationPassed: config.environment === 'PRODUCTION'
      ? config.spreadsheetId === QLBT_PRODUCTION_SPREADSHEET_ID_
      : config.spreadsheetId !== QLBT_PRODUCTION_SPREADSHEET_ID_
  };
}

// ====================================================================
// TỐI ƯU HÓA: BỘ NHỚ ĐỆM CẤP ĐỘ THỰC THI (EXECUTION CACHE)
// ====================================================================
var GLOBAL_SS = null;           // Cache đối tượng Spreadsheet
var GLOBAL_DEEP_SS = null;      // Cache đối tượng Kho lưu trữ sâu
var EXEC_DATA_CACHE = {};       // Cache dữ liệu các Sheet đã đọc
const CONST_ENABLE_LOG = false; // Bật/Tắt Logger.log toàn hệ thống (set false để tăng tốc)

function normalizeExportError_(error) {
  return error && error.stack ? error.stack : (error && error.message ? error.message : String(error));
}

function diagnoseExportToLog() {
  requireAuthenticatedSession_([ROLE_MANAGER, ROLE_OPERATOR]);
  var result = {
    time: new Date().toISOString(),
    spreadsheetConfigured: Boolean(SPREADSHEET_ID),
    directClientDownload: true,
    error: ''
  };
  try {
    result.csvPreview = '\uFEFF"TEST","OK"\n"Time","' + result.time + '"';
    Logger.log('[EXPORT_DIAG_SUCCESS] ' + JSON.stringify(result));
    return result;
  } catch (error) {
    result.error = normalizeExportError_(error);
    Logger.log('[EXPORT_DIAG_ERROR] ' + result.error);
    throw new Error('Chan doan xuat file that bai: ' + (error && error.message ? error.message : error));
  }
}
// File chính giữ tối đa 2 năm dương lịch: năm hiện tại và năm liền trước.
// Ví dụ trong năm 2027, các sheet *_2025 đến hạn chuyển sang kho sâu.
const DEEP_ARCHIVE_RETENTION_YEARS = 2;
const DEEP_ARCHIVE_FIRST_DATA_YEAR = 2025;
const DEEP_ARCHIVE_WARNING_START_MONTH = 9; // Tháng 10 (chỉ số tháng bắt đầu từ 0).

// Tên các sheet trong file QLBT_TBI đã thống nhất
const SHEET_NAMES = {
  NK_SC: 'NK_SC',
  LS_GH: 'LS_GH',
  DM_PT: 'DM_PT',
  DM_NHOM_PT: 'DM_NHOM_PT',
  DM_NV: 'DM_NV',
  PHAN_CONG_PT: 'PHAN_CONG_PT',
  DM_HU_HONG: 'DM_HU_HONG',
  LS_CV_SC: 'LS_CV_SC',
  LS_GIO_HD: 'LS_GIO_HD',
  LS_GIO_DC: 'LS_GIO_DC',
  LS_AUDIT_LOG: 'LS_AUDIT_LOG',
  NDK_HO_SO: 'NDK_HO_SO',
  CHI_TIET_HS: 'Chi_tiet_HS',
  TON_DONG_PT: 'TON_DONG_PT',
  LK_TD_NK_SC: 'LK_TD_NK_SC',
  DM_CAP_BD: 'DM_CAP_BD',
  DM_DAC_TINH_PT: 'DM_DAC_TINH_PT',
  KH_BD_PT: 'KH_BD_PT',
  NK_BD: 'NK_BD',
  LS_PHIEN_BD: 'LS_PHIEN_BD',
  LS_DAI_TU_DC: 'LS_DAI_TU_DC'
};

// Các vai trò người dùng (từ cột Vai_Tro trong DM_NV)
const ROLE_MANAGER = 'Quản lý';
const ROLE_OPERATOR = 'Điều khiển';
const STAFF_STATUS_ACTIVE = 'Đang làm việc';
const STAFF_STATUS_RESIGNED = 'Nghỉ việc';
const STAFF_STATUS_TRANSFERRED = 'Chuyển công tác';
const EQUIPMENT_STATUS_LIQUIDATED = 'Thanh lý';
const EQUIPMENT_STATUS_TRANSFERRED = 'Chuyển đơn vị';

// Định nghĩa các tiền tố cho Mã Phân công dựa trên Nhom_PT
const ASSIGNMENT_PREFIXES = {
  'Xe Nâng': 'XN',
  'Xe Đầu kéo': 'DK',
  'Xe Nâng container': 'NC',
  'Cần cẩu Gantry': 'GC',
  'Cần cẩu bờ di động': 'MB',
  'Cần cẩu RTG': 'RG'
};

function normalizeLifecycleText_(value) {
  return String(value || '')
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd');
}

function getStaffStatus_(staff) {
  const status = String(staff && staff.Trang_Thai || '').trim();
  return status || STAFF_STATUS_ACTIVE;
}

function isStaffAvailable_(staff) {
  const norm = normalizeLifecycleText_(getStaffStatus_(staff));
  return norm !== normalizeLifecycleText_(STAFF_STATUS_RESIGNED) &&
         norm !== normalizeLifecycleText_(STAFF_STATUS_TRANSFERRED);
}

function getEquipmentStatus_(equipment) {
  return String(equipment && equipment.Trang_thai || '').trim();
}

function isEquipmentLiquidated_(equipment) {
  return normalizeLifecycleText_(getEquipmentStatus_(equipment)) === normalizeLifecycleText_(EQUIPMENT_STATUS_LIQUIDATED);
}

function isEquipmentTransferred_(equipment) {
  return normalizeLifecycleText_(getEquipmentStatus_(equipment)) === normalizeLifecycleText_(EQUIPMENT_STATUS_TRANSFERRED);
}

function isEquipmentAssignable_(equipment) {
  return !isEquipmentLiquidated_(equipment) && !isEquipmentTransferred_(equipment);
}

const MASTER_DATA_WRITE_HEADER_CACHE_ = {};
const WRITE_HEADER_CACHE_PREFIX_ = 'write_headers_v1_';
const WRITE_HEADER_CACHE_TTL_SECONDS_ = 21600;

function getWriteHeadersCached_(sheetName) {
  const execKey = String(sheetName) + '|__HEADERS__';
  if (MASTER_DATA_WRITE_HEADER_CACHE_[execKey]) return MASTER_DATA_WRITE_HEADER_CACHE_[execKey];
  const cacheKey = WRITE_HEADER_CACHE_PREFIX_ + String(sheetName || '').replace(/[^A-Za-z0-9_-]/g, '_');
  try {
    const cached = CacheService.getScriptCache().get(cacheKey);
    if (cached) {
      const parsed = JSON.parse(cached);
      if (Array.isArray(parsed) && parsed.length) {
        MASTER_DATA_WRITE_HEADER_CACHE_[execKey] = parsed;
        return parsed;
      }
    }
  } catch (e) {}

  const sheet = getSS_().getSheetByName(sheetName);
  if (!sheet) throw new Error('Không thể ghi dữ liệu: không tìm thấy sheet "' + sheetName + '".');
  const headers = sheet.getRange(3, 1, 1, Math.max(sheet.getLastColumn(), 1)).getValues()[0].map(function(h) {
    return String(h || '').trim();
  });
  MASTER_DATA_WRITE_HEADER_CACHE_[execKey] = headers;
  try { CacheService.getScriptCache().put(cacheKey, JSON.stringify(headers), WRITE_HEADER_CACHE_TTL_SECONDS_); } catch (e) {}
  return headers;
}

function assertSheetColumnsForWrite_(sheetName, requiredColumns) {
  const cacheKey = sheetName + '|' + (requiredColumns || []).join('|');
  if (MASTER_DATA_WRITE_HEADER_CACHE_[cacheKey]) return;
  const headers = getWriteHeadersCached_(sheetName);
  const missing = (requiredColumns || []).filter(function(col) {
    return headers.indexOf(col) === -1;
  });
  if (missing.length > 0) {
    throw new Error('Không thể ghi dữ liệu vào sheet "' + sheetName + '": hàng tiêu đề 3 thiếu cột ' + missing.join(', ') + '.');
  }
  MASTER_DATA_WRITE_HEADER_CACHE_[cacheKey] = true;
}

function assertMasterDataWriteReady_(targets) {
  const requirements = {};
  requirements[SHEET_NAMES.DM_PT] = ['Ma_PT', 'Ten_PT', 'Nhom_PT', 'Model', 'So_Seri', 'Nam_SX', 'Nam_Su_Dung', 'Trang_thai', 'Trang_thai_Truoc_SC'];
  requirements[SHEET_NAMES.DM_NV] = ['Ma_NV', 'Ten_NV', 'Vai_Tro', 'Chuc_Danh', 'Trang_Thai'];
  requirements[SHEET_NAMES.PHAN_CONG_PT] = ['Ma_PC', 'Ma_NV_Ref', 'Ma_PT_Ref']; // Ngay_Phan_Cong is optional; live sheet has four columns including STT.
  (targets || []).forEach(function(sheetName) {
    assertSheetColumnsForWrite_(sheetName, requirements[sheetName] || []);
  });
}
// CẤU HÌNH HỆ SỐ ĐIỀU CHỈNH TUỔI THỌ (fallback khi chưa cấu hình từ UI)
// Dùng maxAge: 99 cho bậc cuối (nhất quán với DEFAULT_AGE_CONFIG và logic client-side)
const AGE_CONFIG = {
    SEGMENTS: [
        { maxAge: 7, label: 'Mới (0-7 năm)', MTTR_Factor: 0.90, MTBF_Factor: 1.10, AVAIL_Factor: 1.10 },
        { maxAge: 12, label: 'Trung bình (8-12 nam)', MTTR_Factor: 1.00, MTBF_Factor: 1.00, AVAIL_Factor: 1.00 },
        { maxAge: 99, label: 'Cũ (> 12 năm)', MTTR_Factor: 1.15, MTBF_Factor: 0.85, AVAIL_Factor: 0.90 }
    ],
    CURRENT_YEAR: new Date().getFullYear()
};
// ====================================================================
// THÊM HẰNG SỐ MỚI CHO CẤU TRÚC MÃ MỚI
// ====================================================================
// Tiền tố cho Mã Nhật ký Sửa chữa (Ma_NK)
const NK_PREFIX_MAP = {
  'Sửa chữa có kế hoạch': 'KH',
  'Đột xuất (Đang hoạt động)': 'DX',
  'Chủ động (Không hoạt động)': 'CD',
  'Kế hoạch từ Chủ động': 'KC', // Dùng cho phiếu mới sau khi chuyển đổi
  'Kế hoạch từ Đột xuất': 'KX'  // Dùng cho phiếu mới sau khi chuyển đổi
};
// Tiền tố cho Mã Lịch sử Gia hạn (Ma_LSGH)
const LSGH_PREFIX = 'GH';
// Tiền tố cho Mã Lịch sử Công việc Sửa chữa (Ma_LS_CV)
const LSCV_PREFIX = 'CV';
const LSGH_HD_PREFIX_MAP = { // THÊM MAP TIỀN TỐ MỚI
    'Cập nhật giờ HD định kỳ':    'GHD',
    'Thay mới đồng hồ giờ HD':    'DHM',
    'Tự động từ checklist':       'AC'
};
// ====================================================================
// THÊM HẰNG SỐ MỚI CHO ÁNH XẠ NHÓM PT -> MÃ HH PREFIX
// ====================================================================
const PHUONG_TIEN_PREFIX_MAP = {
  'Xe Nâng': 'FTR',
  'Xe Đầu kéo': 'FTR',
  'Xe Nâng container': 'FTR',
  'Cần cẩu bờ di động': 'GW.LB',
  'Cần cẩu Gantry': 'QC.RTG',
  'Cần cẩu RTG': 'QC.RTG'
};
// THÊM: HẰNG SỐ CHO CẤU HÌNH HỆ THỐNG
const CONFIG_KEYS = {
    AGE_FACTORS: 'AGE_FACTORS_CONFIG',
    REPAIR_ALERT_HOURS: 'REPAIR_ALERT_HOURS',
    CONVERSION_THRESHOLD_HOURS: 'REPAIR_CONVERSION_THRESHOLD_HOURS',
    EMAIL_RECIPIENTS:          'EMAIL_RECIPIENTS',
    EMAIL_SC_QUA_LAU_HOURS:    'EMAIL_SC_QUA_LAU_HOURS',
    EMAIL_KH_TRUOC_NGAY:       'EMAIL_KH_TRUOC_NGAY',
    EMAIL_DX_NGUONG_PHAN_TRAM: 'EMAIL_DX_NGUONG_PHAN_TRAM',
    EMAIL_ENABLED:             'EMAIL_ENABLED'

};

// THÊM: CẤU HÌNH HỆ SỐ ĐIỀU CHỈNH TUỔI THỌ (mặc định)
const DEFAULT_AGE_CONFIG = [
    { maxAge: 7, label: 'Mới (0-7 năm)', MTTR_Factor: 0.90, MTBF_Factor: 1.10, AVAIL_Factor: 1.10 },
    { maxAge: 12, label: 'Trung bình (8-12 nam)', MTTR_Factor: 1.00, MTBF_Factor: 1.00, AVAIL_Factor: 1.00 },
    { maxAge: 99, label: 'Cũ (> 12 năm)', MTTR_Factor: 1.15, MTBF_Factor: 0.85, AVAIL_Factor: 0.90 }
];

// ====================================================================
// THÊM: HẰNG SỐ QUẢN LÝ PHIÊN HOẠT ĐỘNG
// ====================================================================
//const OPERATOR_IDLE_TIMEOUT_MINUTES = 10;
//const MANAGER_IDLE_TIMEOUT_MINUTES = 30;
const ACTIVE_SESSION_CACHE_KEY = 'active_session_';
//const CACHE_EXPIRATION_SECONDS = 3600; // 1 giờ (thời gian phiên hoạt động tối đa)
const DEFAULT_CONFIG = {
    OPERATOR_IDLE_TIMEOUT: 10,
    MANAGER_IDLE_TIMEOUT: 30,
    CACHE_EXPIRATION_SECONDS: 3600
};
// ====================================================================
// THÊM: MAP ÁNH XẠ NHÓM HH <-> MÃ HỆ THỐNG VÀ LOGIC LỌC
// ====================================================================
const NHOM_HH_TO_MA_HT_MAP = {
    'Hệ thống điện': 'EL',
    'Động cơ': 'EN',
    'Hệ thống di chuyển': 'DR',
    'Hệ thống di chuyển khung lớn': 'DR',
    'Hệ thống thủy lực': 'HY',
    'Hệ thống thắng': 'BR',
    'Hệ thống lái': 'ST',
    'Hộp số': 'TR',
    'Hệ thống nâng hạ': 'LI',
    'Hệ thống nâng hạ boom': 'LI',
    'Hệ thống thụt cần': 'BO',
    'Hệ thống khung chụp': 'SP',
    'Hệ thống khung mặt nạ càng': 'MA',
    'Hệ thống an toàn': 'SA',
    'Hệ thống khung gầm, chassi': 'CH',
    'Hệ thống phụ': 'OT',
    'Hệ thống de/kéo': 'HO',
    'Hệ thống quay cần': 'SL',
    'Hệ thống chân chống': 'SB',
    'Hệ thống di chuyển xe con': 'TL',
    'Hệ thống móc xoay-Cable reel': 'HR'
};
// Map này dùng để lọc Nhom_HH theo Prefix PT mới (GW.LB, FTR, QC.RTG)
// Key là Prefix PT mới, value là danh sách Nhom_HH áp dụng
const NHOM_HH_FILTER_MAP = {
    'FTR': ['Hệ thống điện', 'Động cơ', 'Hệ thống di chuyển', 'Hệ thống thủy lực', 'Hệ thống thắng', 'Hệ thống lái', 'Hộp số', 'Hệ thống nâng hạ', 'Hệ thống thụt cần', 'Hệ thống khung chụp FTR', 'Hệ thống khung mặt nạ càng', 'Hệ thống an toàn', 'Hệ thống khung gầm, chassi', 'Hệ thống phụ'],
    'GW.LB': ['Hệ thống điện', 'Động cơ', 'Hệ thống di chuyển', 'Hệ thống thủy lực', 'Hệ thống nâng hạ boom', 'Hệ thống an toàn', 'Hệ thống khung gầm, chassi', 'Hệ thống phụ', 'Hệ thống de/kéo', 'Hệ thống quay cần', 'Hệ thống chân chống', 'Hệ thống móc xoay-Cable reel'],
    'QC.RTG': ['Hệ thống điện', 'Động cơ', 'Hệ thống di chuyển khung lớn', 'Hệ thống nâng hạ boom', 'Hệ thống khung chụp QC.RTG', 'Hệ thống an toàn', 'Hệ thống khung gầm, chassi', 'Hệ thống phụ', 'Hệ thống de/kéo', 'Hệ thống di chuyển xe con', 'Hệ thống thủy lực']
};
// ====================================================================
// THÊM: Cờ để buộc đăng nhập lại khi tải ứng dụng (chỉ dùng trong phát triển/test)
// Đặt false cho production. Chỉ đặt true khi cần test/debug đăng nhập.
const FORCE_RELOGIN_ON_DO_GET = false;

// ====================================================================
// TỐI ƯU HÓA: HÀM LẤY DỮ LIỆU KHỞI TẠO TẬP TRUNG CHO CLIENT
// ====================================================================
/**
 * Trả về toàn bộ danh mục tĩnh để Client cache một lần duy nhất.
 * @returns {object} { equipment: Array, staff: Array, damageTypes: Array }
 */
function getGlobalInitData(mode = 'full', forceRefresh) {
    const userSession = requireAuthenticatedSession_([ROLE_MANAGER, ROLE_OPERATOR]);
    const userMaNV = userSession.maNv;
    const userRole = userSession.role;
    const loadMode = String(mode || 'full').trim().toLowerCase();
    const isLiteMode = loadMode === 'lite';
    const bypassCache = forceRefresh === true;
    const scriptCache = CacheService.getScriptCache();
    const GLOBAL_INIT_CACHE_VERSION = 'v2_data_versions_20260923';
    const globalInitVersionToken = typeof getSheetVersionToken_ === 'function'
    ? getSheetVersionToken_([SHEET_NAMES.DM_PT, SHEET_NAMES.DM_NV, SHEET_NAMES.DM_HU_HONG, SHEET_NAMES.PHAN_CONG_PT])
    : '0';
    const globalInitCacheKey = `global_init_${GLOBAL_INIT_CACHE_VERSION}_${globalInitVersionToken}_${userRole}_${userMaNV}_${isLiteMode ? 'lite' : 'full'}`;
    const globalInitTtlSeconds = isLiteMode ? 90 : 60;

    if (!bypassCache) {
        const cachedPayload = scriptCache.get(globalInitCacheKey);
        if (cachedPayload) {
            try {
                return JSON.parse(cachedPayload);
            } catch (e) {
                scriptCache.remove(globalInitCacheKey);
            }
        }
    }

    const allPhuongTien = getCachedSheetData_(SHEET_NAMES.DM_PT);
    const nhomPtList = typeof equipmentGroupCatalog_ === 'function' ? equipmentGroupCatalog_().filter(r => r.Trang_Thai === 'DANG_DUNG').map(r => r.Ten_Nhom) : [...new Set(allPhuongTien.map(pt => String(pt.Nhom_PT).trim()).filter(np => np))];
    const assignedPhuongTien = getAssignedPhuongTienForUser_(userMaNV, userRole, allPhuongTien, true);

    const result = {
        equipment: allPhuongTien,
        assignedPhuongTien: assignedPhuongTien,
        nhomPtList: nhomPtList,
        staff: isLiteMode ? [] : getCachedSheetData_(SHEET_NAMES.DM_NV),
        damageTypes: isLiteMode ? [] : getCachedSheetData_(SHEET_NAMES.DM_HU_HONG).map(hh => ({
            maHh: String(hh.Ma_HH).trim(),
            tenHh: `${String(hh.Ma_HH).trim()} - ${String(hh.Ten_HH).trim()}`,
            nhomHh: String(hh.Nhom_HH).trim()
        })),
        damageTypesRaw: isLiteMode ? [] : getCachedSheetData_(SHEET_NAMES.DM_HU_HONG),
        assignmentList: isLiteMode ? [] : getCachedSheetData_(SHEET_NAMES.PHAN_CONG_PT),
        prefixMap: typeof equipmentGroupPrefixMap_ === 'function' ? equipmentGroupPrefixMap_() : PHUONG_TIEN_PREFIX_MAP,
        nhomHhToMaHtMap: NHOM_HH_TO_MA_HT_MAP,
        nhomHhFilterMap: typeof equipmentDamageGroupFilterMap_ === 'function' ? equipmentDamageGroupFilterMap_() : NHOM_HH_FILTER_MAP,
        userRole: userRole,
        userMaNV: userMaNV,
        dataVersions: typeof getClientDataVersions_ === 'function' ? getClientDataVersions_() : {},
        cacheLevel: isLiteMode ? 'lite' : 'full'
    };
    try {
        scriptCache.put(globalInitCacheKey, JSON.stringify(result), globalInitTtlSeconds);
    } catch (e2) {}
    return result;
}

function getAssignedMaPtsForUser_(maNv, useCache = true, tempMaPt = null) {
    const maNvTrimmed = String(maNv || '').trim();
    const cacheKey = `assigned_ma_pts_${maNvTrimmed}_${useCache ? 'cache' : 'fresh'}_${String(tempMaPt || '').trim()}`;
    if (EXEC_DATA_CACHE[cacheKey]) {
        return new Set(EXEC_DATA_CACHE[cacheKey]);
    }

    const assignmentData = useCache
        ? getCachedSheetData_(SHEET_NAMES.PHAN_CONG_PT)
        : getSheetDataOptimized_(SHEET_NAMES.PHAN_CONG_PT);
    const assignedMaPts = new Set();

    for (const pc of assignmentData) {
        if (String(pc.Ma_NV_Ref || '').trim() === maNvTrimmed) {
            assignmentPtCodes_(pc.Ma_PT_Ref).forEach(code => assignedMaPts.add(code));
        }
    }

    const fixedAllowed = new Set(assignmentFilterStaffCodes_(maNvTrimmed, Array.from(assignedMaPts)));
    assignedMaPts.forEach(code=>{if(!fixedAllowed.has(code))assignedMaPts.delete(code);});
    if (tempMaPt) {
        assignedMaPts.add(String(tempMaPt).trim());
    }

    EXEC_DATA_CACHE[cacheKey] = Array.from(assignedMaPts);
    return assignedMaPts;
}

function mapPhuongTienForClient_(phuongTienList) {
    return (phuongTienList || []).map(pt => ({
        maPt: String(pt.Ma_PT || pt.maPt || '').trim(),
        tenPt: `${String(pt.Ma_PT || pt.maPt || '').trim()} - ${String(pt.Ten_PT || pt.tenPt || '').trim()}`,
        nhomPt: String(pt.Nhom_PT || pt.nhomPt || '').trim()
    }));
}

function getAssignedPhuongTienForUser_(maNv, userRole, allPhuongTien, useCache = true, tempMaPt = null) {
    const sourceList = (allPhuongTien || getCachedSheetData_(SHEET_NAMES.DM_PT)).filter(function(pt) {
        return isEquipmentAssignable_(pt) || (tempMaPt && String(pt.Ma_PT || '').trim() === String(tempMaPt).trim());
    });
    if (userRole !== ROLE_OPERATOR) {
        return mapPhuongTienForClient_(sourceList);
    }

    const assignedMaPts = getAssignedMaPtsForUser_(maNv, useCache, tempMaPt);
    return sourceList
        .filter(pt => assignedMaPts.has(String(pt.Ma_PT || '').trim()))
        .map(pt => ({
            maPt: String(pt.Ma_PT || '').trim(),
            tenPt: `${String(pt.Ma_PT || '').trim()} - ${String(pt.Ten_PT || '').trim()}`,
            nhomPt: String(pt.Nhom_PT || '').trim()
        }));
}

function buildNkIndexByMaPt_(nkRows) {
    const nkByPt = {};
    (nkRows || []).forEach(nk => {
        const maPt = String(nk.Ma_PT_Ref || '').trim();
        if (!maPt) return;
        if (!nkByPt[maPt]) nkByPt[maPt] = [];
        nkByPt[maPt].push(nk);
    });
    return nkByPt;
}

function getNkIndexByMaPt_(useCache = true) {
    const cacheKey = `nk_index_by_pt_${useCache ? 'cache' : 'fresh'}`;
    if (EXEC_DATA_CACHE[cacheKey]) {
        return EXEC_DATA_CACHE[cacheKey];
    }

    const nkRows = useCache
        ? getCachedSheetData_(SHEET_NAMES.NK_SC)
        : getSheetDataOptimized_(SHEET_NAMES.NK_SC);
    const nkIndex = buildNkIndexByMaPt_(nkRows);
    EXEC_DATA_CACHE[cacheKey] = nkIndex;
    return nkIndex;
}

function buildOpenRepairMapByMaPt_(nkRows) {
    const openRepairMap = {};
    const nkByPt = buildNkIndexByMaPt_(nkRows);

    Object.keys(nkByPt).forEach(maPt => {
        const openRepair = nkByPt[maPt]
            .filter(nk => typeof isRepairRecordOpen_ === 'function' ? isRepairRecordOpen_(nk) : false)
            .sort((a, b) => parseDateSafe(b.Ngay_Gio_BD).getTime() - parseDateSafe(a.Ngay_Gio_BD).getTime())[0];
        if (openRepair) {
            openRepairMap[maPt] = openRepair;
        }
    });

    return openRepairMap;
}

function getOpenRepairMapByMaPt_(useCache = true) {
    const cacheKey = `open_repair_map_by_pt_${useCache ? 'cache' : 'fresh'}`;
    if (EXEC_DATA_CACHE[cacheKey]) {
        return EXEC_DATA_CACHE[cacheKey];
    }

    const nkRows = useCache
        ? getCachedSheetData_(SHEET_NAMES.NK_SC)
        : getSheetDataOptimized_(SHEET_NAMES.NK_SC);
    const openRepairMap = buildOpenRepairMapByMaPt_(nkRows);
    EXEC_DATA_CACHE[cacheKey] = openRepairMap;
    return openRepairMap;
}

function getOpenRepairsForPt_(maPt, nkRows = null, excludeMaNkSet = null) {
    const maPtTrimmed = String(maPt || '').trim();
    const nkSource = nkRows || getCachedSheetData_(SHEET_NAMES.NK_SC);
    const excluded = excludeMaNkSet instanceof Set ? excludeMaNkSet : new Set();
    const nkByPt = buildNkIndexByMaPt_(nkSource);
    const ptRows = nkByPt[maPtTrimmed] || [];

    return ptRows.filter(nk => {
        const maNk = String(nk.Ma_NK || '').trim();
        return !excluded.has(maNk) && (typeof isRepairRecordOpen_ === 'function' ? isRepairRecordOpen_(nk) : false);
    });
}

// ====================================================================
// THÊM: HÀM SINH MÃ HƯ HỎNG MỚI
// ====================================================================

/**
 * Tìm số thứ tự lớn nhất cho một Mã HH Prefix cụ thể (ví dụ: FTR-EN).
 * @param {string} fullPrefix Tiền tố đầy đủ (ví dụ: 'FTR-EN').
 * @param {number} sequenceLength Độ dài của phần số thứ tự (ví dụ: 3 cho XXX).
 * @returns {number} Số thứ tự lớn nhất tìm thấy.
 */function findMaxSequenceForMaHH(fullPrefix, sequenceLength) {
  const data = getCachedSheetData_(SHEET_NAMES.DM_HU_HONG);
  let maxSequence = 0;
  const prefixLength = fullPrefix.length;

  for (const row of data) {
    const idValue = row.Ma_HH ? String(row.Ma_HH).trim() : '';
    if (idValue.startsWith(fullPrefix) && idValue.length === prefixLength + 1 + sequenceLength) {
      if (idValue[prefixLength] === '-') {
        const sequenceStr = idValue.substring(prefixLength + 1);
        const sequenceNum = parseInt(sequenceStr);
        if (!isNaN(sequenceNum) && sequenceNum > maxSequence) {
          maxSequence = sequenceNum;
        }
      }
    }
  }
  return maxSequence;
}

/**
 * Hàm sinh mã hư hỏng duy nhất theo cấu trúc: [Prefix PT Mới]-[Mã Hệ thống]-[XXX]
 * @param {string} ptPrefix Mã PT Mới (FTR, GW.LB, QC.RTG).
 * @param {string} maHeThong Mã Hệ thống (EL, EN, HY, ...).
 */
function generateNewMaHH(ptPrefix, maHeThong) {
  requireManagerSession_();
  const fullPrefix = `${ptPrefix}-${maHeThong}`;
  const sequenceLength = 3; // Ví d?: 001, 002

  const maxSequence = findMaxSequenceForMaHH(fullPrefix, sequenceLength);
  const nextSequence = String(maxSequence + 1).padStart(sequenceLength, '0');

  const newMaHH = `${fullPrefix}-${nextSequence}`;
  safeLog(`Code.gs: Generated Ma_HH: ${newMaHH}`);
  return newMaHH;
}
// ====================================================================
// HÀM HỖ TRỢ SINH MÃ MỚI (DỰA TRÊN NGÀY)
// ====================================================================

/**
 * Tìm số thứ tự lớn nhất trong ngày cho một tiền tố cụ thể.
 * @param {string} sheetName Tên sheet để tìm kiếm.
 * @param {string} idColumnName Tên cột ID (ví dụ: 'Ma_NK').
 * @param {string} fullPrefix Tiền tố đầy đủ (ví dụ: 'KH251014').
 * @param {number} sequenceLength Độ dài của phần số thứ tự (ví dụ: 3 cho XXX).
 * @returns {number} Số thứ tự lớn nhất tìm thấy.
 */
function findMaxSequenceForDay(sheetName, idColumnName, fullPrefix, sequenceLength) {
  const ss = getSS_();
  const sheet = ss.getSheetByName(sheetName);
  if (!sheet) return 0;

  const lastRow = sheet.getLastRow();
  if (lastRow <= 3) return 0;

  const headers = getSheetHeaders_(sheetName);
  const idColIndex = headers.indexOf(idColumnName);
  if (idColIndex === -1) return 0;

  // TỐI ƯU: Chỉ đọc tối đa 300 hàng cuối cùng thay vì toàn bộ sheet
  const startRow = Math.max(4, lastRow - 300 + 1);
  const numRows = lastRow - startRow + 1;
  const values = sheet.getRange(startRow, idColIndex + 1, numRows, 1).getValues();

  let maxSequence = 0;
  const prefixLength = fullPrefix.length;

  for (let i = 0; i < values.length; i++) {
    const idValue = values[i][0] ? String(values[i][0]).trim() : '';
    if (idValue.startsWith(fullPrefix) && idValue.length === prefixLength + 1 + sequenceLength) {
      if (idValue[prefixLength] === '-') {
        const sequenceStr = idValue.substring(prefixLength + 1);
        const sequenceNum = parseInt(sequenceStr);
        if (!isNaN(sequenceNum) && sequenceNum > maxSequence) {
          maxSequence = sequenceNum;
        }
      }
    }
  }
  return maxSequence;
}

/**
 * Hàm sinh mã nhật ký duy nhất theo cấu trúc: [Tiền tố loại SC]yyMMdd-XXX
 * Dùng LockService để tránh race condition khi nhiều user cùng tạo mã.
 */
function resolveMaNkPrefix_(loaiSC) {
  let prefix = NK_PREFIX_MAP[loaiSC];
  if (!prefix) {
    // Fallback an to n chống l?ch m  h a chu?i ti?ng Vi?t.
    const norm = String(loaiSC || '')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase();
    if (norm.includes('dot xuat') && norm.includes('ke hoach')) prefix = 'KX';
    else if (norm.includes('chu dong') && norm.includes('ke hoach')) prefix = 'KC';
    else if (norm.includes('sua chua') && norm.includes('ke hoach')) prefix = 'KH';
    else if (norm.includes('dot xuat')) prefix = 'DX';
    else if (norm.includes('chu dong')) prefix = 'CD';
  }
  if (!prefix) {
    throw new Error(`Không tìm thấy tiền tố cho Loại SC: ${loaiSC}`);
  }
  return prefix;
}

function generateMaNKBatch_(loaiSC, count) {
  const total = Math.max(0, parseInt(count, 10) || 0);
  if (total === 0) return [];
  const prefix = resolveMaNkPrefix_(loaiSC);

  const buildIds = function() {
    const dateString = Utilities.formatDate(new Date(), Session.getScriptTimeZone(), 'yyMMdd');
    const fullPrefix = prefix + dateString;
    const sequenceLength = 3;
    const maxSequence = findMaxSequenceForDay(SHEET_NAMES.NK_SC, 'Ma_NK', fullPrefix, sequenceLength);
    return Array.from({ length: total }, function(_, index) {
      const nextSequence = String(maxSequence + index + 1).padStart(sequenceLength, '0');
      return `${fullPrefix}-${nextSequence}`;
    });
  };
  if (typeof ACTIVE_SHEET_WRITE_TRANSACTION_ !== 'undefined' && ACTIVE_SHEET_WRITE_TRANSACTION_) return buildIds();
  const lock = LockService.getScriptLock();
  lock.waitLock(10000); // Chờ tối đa 10 giây
  try { return buildIds(); } finally { lock.releaseLock(); }
}

function generateMaNK(loaiSC) {
  const generated = generateMaNKBatch_(loaiSC, 1);
  const newMaNK = generated[0];
  safeLog(`Code.gs: Generated Ma_NK: ${newMaNK}`);
  return newMaNK;
}

/**
 * Hàm sinh mã lịch sử gia hạn duy nhất: GHyyMMdd-XX
 * Dùng LockService để tránh race condition.
 */
function generateMaLSGH() {
  const buildId = function() {
    const prefix = LSGH_PREFIX;
    const dateString = Utilities.formatDate(new Date(), Session.getScriptTimeZone(), 'yyMMdd');
    const fullPrefix = prefix + dateString;
    const sequenceLength = 2;
    const maxSequence = findMaxSequenceForDay(SHEET_NAMES.LS_GH, 'Ma_LSGH', fullPrefix, sequenceLength);
    const nextSequence = String(maxSequence + 1).padStart(sequenceLength, '0');
    const newMaLSGH = `${fullPrefix}-${nextSequence}`;
    safeLog(`Code.gs: Generated Ma_LSGH: ${newMaLSGH}`);
    return newMaLSGH;
  };
  if (typeof ACTIVE_SHEET_WRITE_TRANSACTION_ !== 'undefined' && ACTIVE_SHEET_WRITE_TRANSACTION_) return buildId();
  const lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try { return buildId(); } finally { lock.releaseLock(); }
}

/**
 * Hàm sinh mã lịch sử công việc sửa chữa duy nhất: CVyyMMdd-XX
 * Dùng LockService để tránh race condition.
 */
function generateMaLS_CV() {
  const buildId = function() {
    const prefix = LSCV_PREFIX;
    const dateString = Utilities.formatDate(new Date(), Session.getScriptTimeZone(), 'yyMMdd');
    const fullPrefix = prefix + dateString;
    const sequenceLength = 2;
    const maxSequence = findMaxSequenceForDay(SHEET_NAMES.LS_CV_SC, 'Ma_LS_CV', fullPrefix, sequenceLength);
    const nextSequence = String(maxSequence + 1).padStart(sequenceLength, '0');
    const newMaLS_CV = `${fullPrefix}-${nextSequence}`;
    safeLog(`Code.gs: Generated Ma_LS_CV: ${newMaLS_CV}`);
    return newMaLS_CV;
  };
  if (typeof ACTIVE_SHEET_WRITE_TRANSACTION_ !== 'undefined' && ACTIVE_SHEET_WRITE_TRANSACTION_) return buildId();
  const lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try { return buildId(); } finally { lock.releaseLock(); }
}
// ====================================================================
// HÀM CH?C NANG 3.a: NH?P/C?P NH?T SỬA CHỮA
// ====================================================================

/**
 * Hàm so sánh để sắp xếp mã nhật ký sửa chữa (Ma_NK) tăng dần theo ngày.
 * Cấu trúc Ma_NK: [2 ký tự loại][YYMMDD]["-"][3 số thứ tự]
 * Ví dụ: "ĐX250812-001", "CD251113-005"
 * Sắp xếp theo: phần ngày (index 2-7) → số thứ tự (index 9-11)
 */
function compareMaNK(a, b) {
    const keyA = String(a || '');
    const keyB = String(b || '');
    // Bỏ 2 ký tự tiền tố loại SC, lấy từ ký tự thứ 3 trở đi: "YYMMDD-SSS"
    const dateSeqA = keyA.length >= 9 ? keyA.substring(2) : keyA;
    const dateSeqB = keyB.length >= 9 ? keyB.substring(2) : keyB;
    return dateSeqA.localeCompare(dateSeqB, undefined, { numeric: false });
}
/**
 * Lấy dữ liệu báo cáo hư hỏng trong khoảng thời gian.
 * @param {string} startDateString Ngày bắt đầu (ví dụ: "2023-01-01").
 * @param {string} endDateString Ngày kết thúc.
 * @param {string} filterLevel Cấp độ lọc (GROUP/INDIVIDUAL/ALL).
 * @param {string} filterValue Giá trị lọc (Tên Nhóm hoặc Mã PT).
 * @param {boolean} returnFormattedDates Có trả về chuỗi ngày đã định dạng không (Mặc định: false).
 * @returns {Array<object>} Danh sách các lần hư hỏng.
 */
function getMaintenanceEfficiencyData(startDateString, endDateString, scopeParams) {
    requireManagerSession_();
    scopeParams = scopeParams || {};
    var scopeType = String(scopeParams.scopeType || 'all').trim();
    var scopeNhom = String(scopeParams.maNhom || '').trim();
    var scopeMaPt = String(scopeParams.maPt || '').trim();
    const maintenanceEffCacheEntry = tryGetReportResultCache_(
        'getMaintenanceEfficiencyData',
        {
            startDateString: startDateString,
            endDateString: endDateString,
            scopeType: scopeType,
            maNhom: scopeNhom,
            maPt: scopeMaPt,
            calculationVersion: 'MAINTENANCE_ANALYSIS_V4_BOTH_DEADLINES'
        },
        [SHEET_NAMES.NK_SC, SHEET_NAMES.LS_GH, SHEET_NAMES.DM_PT]
    );
    if (maintenanceEffCacheEntry.hit) return maintenanceEffCacheEntry.value;

    var tz = Session.getScriptTimeZone();
    var today = Utilities.formatDate(new Date(), tz, 'yyyy-MM-dd');
    var PLANNED = ['S\u1eeda ch\u1eefa c\u00f3 k\u1ebf ho\u1ea1ch','K\u1ebf ho\u1ea1ch t\u1eeb Ch\u1ee7 \u0111\u1ed9ng','K\u1ebf ho\u1ea1ch t\u1eeb \u0110\u1ed9t xu\u1ea5t'];
    var CONV    = ['K\u1ebf ho\u1ea1ch t\u1eeb Ch\u1ee7 \u0111\u1ed9ng','K\u1ebf ho\u1ea1ch t\u1eeb \u0110\u1ed9t xu\u1ea5t'];

    var allNk = getCombinedDataByRange_(
        SHEET_NAMES.NK_SC,
        startDateString,
        endDateString,
        'Ngay_Gio_BD',
        [
            'Ma_NK', 'Ma_PT_Ref', 'Loai_SC', 'Trang_Thai', 'Ngay_Gio_BD',
            'Ngay_Gio_HT', 'Mo_Ta_HH', 'Ngay_KH_KT_SC_BD', 'Ma_NK_Goc_Ref',
            'Ket_Qua_SC'
        ]
    );
    var allGh = getCombinedDataByRange_(
        SHEET_NAMES.LS_GH,
        startDateString,
        today,
        'Ngay_Gio_Ghi_Nhan',
        ['Ma_LSGH', 'Ma_NK_Ref', 'Ngay_Gio_Ghi_Nhan', 'Lan_Gia_Han_Thu', 'Ngay_KT_Moi']
    );
    var allPt = getCachedSheetData_(SHEET_NAMES.DM_PT);
    var ptByCode = {};
    allPt.forEach(function(pt) {
        var maPt = String(pt.Ma_PT || '').trim();
        if (maPt) ptByCode[maPt] = pt;
    });
    var statusOf = function(maPt) {
        var pt = ptByCode[String(maPt || '').trim()];
        return pt ? String(pt.Trang_thai || '').trim() : '';
    };
    var isInScope = function(nk) {
        var maPt = String(nk.Ma_PT_Ref || '').trim();
        if (scopeType === 'pt') return !!scopeMaPt && maPt === scopeMaPt;
        if (scopeType === 'nhom') {
            var pt = ptByCode[maPt];
            return !!scopeNhom && !!pt && String(pt.Nhom_PT || '').trim() === scopeNhom;
        }
        return true;
    };

    var sDate = parseDateSafe(startDateString); sDate.setHours(0,0,0,0);
    var eDate = parseDateSafe(endDateString);   eDate.setHours(23,59,59,999);

    var fmtDate = function(v) {
        if (!v) return '';
        var d = v instanceof Date ? v : new Date(v);
        return isNaN(d.getTime()) ? '' : Utilities.formatDate(d, tz, 'dd/MM/yyyy HH:mm');
    };
    var fmtDay = function(v) {
        if (!v) return '';
        var d = v instanceof Date ? v : new Date(v);
        return isNaN(d.getTime()) ? '' : Utilities.formatDate(d, tz, 'dd/MM/yyyy');
    };

    var filtered = allNk.filter(function(nk) {
        if (!nk.Ngay_Gio_BD) return false;
        var bd = parseDateSafe(nk.Ngay_Gio_BD);
        return !isNaN(bd.getTime()) && bd >= sDate && bd <= eDate && isInScope(nk);
    });

    var filteredByMaNk = {};
    filtered.forEach(function(nk) {
        var maNk = String(nk.Ma_NK || '').trim();
        if (maNk && !filteredByMaNk[maNk]) filteredByMaNk[maNk] = nk;
    });

    var total = filtered.length;
    var countDX = 0, countCD = 0, countKH_orig = 0, countKH_conv = 0;
    var allRows = [];
    var mttrMs = 0, mttrCount = 0;

    filtered.forEach(function(nk) {
        var loai = String(nk.Loai_SC || '').trim();
        var row = {
            maNk: String(nk.Ma_NK || '').trim(),
            maPt: String(nk.Ma_PT_Ref || '').trim(),
            loaiSC: loai,
            trangThai: String(nk.Trang_Thai || '').trim(),
            ngayBD: fmtDate(nk.Ngay_Gio_BD),
            ngayKT: nk.Ngay_Gio_HT ? fmtDate(nk.Ngay_Gio_HT) : '',
            moTa: String(nk.Mo_Ta_HH || '').trim(),
            trangThaiPt: statusOf(nk.Ma_PT_Ref)
        };
        allRows.push(row);
        var htForMttr = nk.Ngay_Gio_HT instanceof Date ? nk.Ngay_Gio_HT : new Date(nk.Ngay_Gio_HT || '');
        var bdForMttr = nk.Ngay_Gio_BD instanceof Date ? nk.Ngay_Gio_BD : new Date(nk.Ngay_Gio_BD || '');
        if (String(nk.Trang_Thai || '').trim() === 'Hoàn Thành'
                && !isNaN(bdForMttr.getTime()) && !isNaN(htForMttr.getTime()) && htForMttr > bdForMttr) {
            mttrMs += htForMttr.getTime() - bdForMttr.getTime();
            mttrCount++;
        }
        if (CONV.indexOf(loai) !== -1)                                  countKH_conv++;
        else if (PLANNED.indexOf(loai) !== -1)                          countKH_orig++;
        else if (loai.indexOf('Ch\u1ee7 \u0111\u1ed9ng') !== -1)        countCD++;
        else                                                             countDX++;
    });

    var countKH = countKH_orig + countKH_conv;

    // Ty le KH tre
    var plannedRows = filtered.filter(function(nk) {
        return PLANNED.indexOf(String(nk.Loai_SC||'').trim()) !== -1;
    });
    var extensionHistory = groupPlannedRepairExtensions_(allGh, new Set(plannedRows.map(nk => String(nk.Ma_NK || '').trim())));
    var plannedDone = 0;
    var lateDetails = [], onTimeExtendedDetails = [];
    plannedRows.forEach(function(nk) {
        var maNk = String(nk.Ma_NK || '').trim();
        var extensions = extensionHistory[maNk] || [];
        var timing = plannedRepairTiming_(nk, extensions, today, tz);
        if (!timing.completedAt) return;
        plannedDone++;
        if (timing.onTime && !extensions.length) return;
        var originalDue = parseDateSafe(nk.Ngay_KH_KT_SC_BD);
        var originalDay = isNaN(originalDue.getTime()) ? null : Utilities.formatDate(originalDue, tz, 'yyyy-MM-dd');
        var row = {
            maNk: maNk, maPt: String(nk.Ma_PT_Ref || '').trim(), trangThaiPt: statusOf(nk.Ma_PT_Ref),
            khKt: fmtDay(timing.due), htAt: fmtDate(timing.actualEnd), treLate: timing.daysFromDue,
            originalDue: fmtDay(originalDue), originalDays: plannedRepairDaysFromDue_(originalDay, timing.completedAt.slice(0, 10)),
            extended: extensions.length > 0
        };
        (timing.onTime ? onTimeExtendedDetails : lateDetails).push(row);
    });
    lateDetails.sort((a,b) => (b.treLate ?? -Infinity) - (a.treLate ?? -Infinity));
    var countLate = lateDetails.length;
    var countLateOriginal = countLate + onTimeExtendedDetails.length;
    var ratioLate = plannedDone ? Math.round(countLate / plannedDone * 1000) / 10 : null;
    var ratioLateOriginal = plannedDone ? Math.round(countLateOriginal / plannedDone * 1000) / 10 : null;

    // Gia han
    var plannedMaNks = {};
    plannedRows.forEach(function(nk){ plannedMaNks[String(nk.Ma_NK||'').trim()] = String(nk.Loai_SC||'').trim(); });
    var totalExt = 0;
    var extByNk = {};
    allGh.forEach(function(ls) {
        var maNk = String(ls.Ma_NK_Ref||'').trim();
        if (!plannedMaNks[maNk]) return;
        var recordedAt = getReportRowDateMs_(ls, 'Ngay_Gio_Ghi_Nhan');
        if (!(recordedAt >= sDate.getTime() && recordedAt <= eDate.getTime())) return;
        totalExt++;
        extByNk[maNk] = (extByNk[maNk]||0) + 1;
    });
    var extDetails = Object.keys(extByNk).map(function(maNk) {
        var nkRec = filteredByMaNk[maNk] || null;
        var maPt = nkRec ? String(nkRec.Ma_PT_Ref||'').trim() : '';
        return { maNk: maNk, maPt: maPt, loaiSC: nkRec ? String(nkRec.Loai_SC||'').trim() : '', soLanGH: extByNk[maNk], trangThaiPt: statusOf(maPt) };
    }).sort(function(a,b){return b.soLanGH-a.soLanGH;}).slice(0,10);
    var avgExt = countKH > 0 ? Math.round(totalExt/countKH*100)/100 : null;

    // Chuyen doi
    var convRows = filtered.filter(function(nk){ return CONV.indexOf(String(nk.Loai_SC||'').trim()) !== -1; });
    var countConvert = convRows.length;
    var totalDXCD = countDX + countCD + countConvert; // goc: DX+CD+cac phieu goc cua conv
    var ratioConvert = totalDXCD > 0 ? Math.round(countConvert/totalDXCD*1000)/10 : null;

    var convertDetails = [];
    var totalConvDays = 0, validConvDays = 0;
    var dist = { lt2: 0, range2_7: 0, gt7: 0, unknown: 0 };
    convRows.forEach(function(nk) {
        var maNkGoc = String(nk.Ma_NK_Goc_Ref || '').trim();
        var ngayCD  = nk.Ngay_Gio_BD instanceof Date ? nk.Ngay_Gio_BD : new Date(nk.Ngay_Gio_BD);
        var ngayBDGoc = null;
        if (maNkGoc) {
            var orig = filteredByMaNk[maNkGoc] || null;
            if (orig && orig.Ngay_Gio_BD) ngayBDGoc = orig.Ngay_Gio_BD instanceof Date ? orig.Ngay_Gio_BD : new Date(orig.Ngay_Gio_BD);
        }
        var daysBefore = null;
        if (ngayBDGoc && !isNaN(ngayBDGoc.getTime())) {
            daysBefore = Math.round((ngayCD - ngayBDGoc) / 86400000 * 10) / 10;
        }
        if (daysBefore === null) {
            dist.unknown++;
        } else {
            totalConvDays += daysBefore;
            validConvDays++;
            if (daysBefore < 2) dist.lt2++;
            else if (daysBefore <= 7) dist.range2_7++;
            else dist.gt7++;
        }

        var loai = String(nk.Loai_SC||'').trim();
        var loaiGoc = loai.indexOf('\u0110\u1ed9t') !== -1 ? '\u0110\u1ed9t xu\u1ea5t' : 'Ch\u1ee7 \u0111\u1ed9ng';
        // Lay ly do tu Ket_Qua_SC cua phieu goc (neu co)
        var lyDo = '';
        if (maNkGoc) {
            var origRec = filteredByMaNk[maNkGoc] || null;
            if (origRec && origRec.Ket_Qua_SC) {
                var kq = String(origRec.Ket_Qua_SC);
                var m = kq.match(/L\u00fd do:\s*(.+)$/i);
                if (m) lyDo = m[1].trim();
            }
        }
        var convMaPt = String(nk.Ma_PT_Ref||'').trim();
        convertDetails.push({ maNkGoc: maNkGoc || String(nk.Ma_NK||'').trim(), maPt: convMaPt, loaiGoc: loaiGoc, daysBefore: daysBefore, lyDo: lyDo, trangThaiPt: statusOf(convMaPt) });
    });
    convertDetails.sort(function(a,b){
        if (a.daysBefore === null) return 1;
        if (b.daysBefore === null) return -1;
        return b.daysBefore-a.daysBefore;
    });
    var avgConvDays = validConvDays > 0 ? Math.round(totalConvDays/validConvDays*10)/10 : null;

    // Trend theo thang
    var byMonth = {}, byMonthLabel = {};
    filtered.forEach(function(nk) {
        var bd = nk.Ngay_Gio_BD instanceof Date ? nk.Ngay_Gio_BD : new Date(nk.Ngay_Gio_BD);
        if (isNaN(bd.getTime())) return;
        var key = Utilities.formatDate(bd, tz, 'yyyy-MM');
        var lbl = 'Th.' + Utilities.formatDate(bd, tz, 'MM/yyyy');
        if (!byMonth[key]) { byMonth[key] = {dx:0,cd:0,kh:0,conv:0}; byMonthLabel[key] = lbl; }
        var loai = String(nk.Loai_SC||'').trim();
        if (CONV.indexOf(loai) !== -1)                           byMonth[key].conv++;
        else if (PLANNED.indexOf(loai) !== -1)                   byMonth[key].kh++;
        else if (loai.indexOf('Ch\u1ee7 \u0111\u1ed9ng') !== -1) byMonth[key].cd++;
        else                                                      byMonth[key].dx++;
    });
    var keys = Object.keys(byMonth).sort();
    var statusSummary = {};
    allRows.forEach(function(row) {
        var key = row.trangThaiPt || 'Chưa xác định';
        statusSummary[key] = (statusSummary[key] || 0) + 1;
    });
    return saveReportResultCache_(maintenanceEffCacheEntry, {
        totalSC: total,
        countDX: countDX, countCD: countCD,
        countKH: countKH, countKH_orig: countKH_orig, countKH_conv: countKH_conv,
        plannedDone: plannedDone, countLate: countLate, ratioLate: ratioLate,
        countLateOriginal: countLateOriginal, ratioLateOriginal: ratioLateOriginal,
        pctOnTime: plannedDone > 0 ? Math.round((plannedDone-countLate)/plannedDone*1000)/10 : null,
        pctDX: total > 0 ? Math.round(countDX/total*1000)/10 : null,
        mttr: mttrCount > 0 ? Math.round(mttrMs/mttrCount/3600000*10)/10 : null,
        mttrCount: mttrCount,
        totalExtensions: totalExt, avgExtensions: avgExt,
        countConvert: countConvert, conversionBaseCount: totalDXCD, ratioConvert: ratioConvert,
        avgConvertDays: avgConvDays, validConvertDays: validConvDays,
        lateDetails: lateDetails, onTimeExtendedDetails: onTimeExtendedDetails,
        extDetails: extDetails,
        convertDetails: convertDetails.slice(0,30),
        convertDist: dist,
        statusSummary: statusSummary,
        allRows: allRows,
        trendMonths: keys.map(function(k){return byMonthLabel[k];}),
        trendDX:   keys.map(function(k){return byMonth[k].dx;}),
        trendCD:   keys.map(function(k){return byMonth[k].cd;}),
        trendKH:   keys.map(function(k){return byMonth[k].kh;}),
        trendConv: keys.map(function(k){return byMonth[k].conv;})
    });
}
/**
 * Hàm bundle: Gộp getGeneralStatisticsData + getBreakdownReportData vào 1 request.
 * Đọc NK_SC và LS_GH 1 lần duy nhất, chia sẻ cho cả 2 hàm con.
 * Thay thế 2 lần gọi riêng từ GeneralStatistics.txt.
 * @param {string} startDateString Ngày bắt đầu (yyyy-MM-dd).
 * @param {string} endDateString   Ngày kết thúc (yyyy-MM-dd).
 * @returns {{ statsData: object, rawReportData: object }} Dữ liệu gộp.
 */
function getFailureDetailsByPtAndHh(maPt, maHh, startDateString, endDateString, options) {
    requireManagerSession_();
    options = options || {};
    const recurrenceDays = [7, 30, 90].indexOf(Number(options.recurrenceDays)) >= 0
        ? Number(options.recurrenceDays) : 30;
    const includePlanned = options.includePlanned === true;
    const plannedTypes = ['Sửa chữa có kế hoạch', 'Kế hoạch từ Chủ động', 'Kế hoạch từ Đột xuất'];
    const allNkScData = getCombinedDataByRange_(
        SHEET_NAMES.NK_SC,
        startDateString,
        endDateString,
        'Ngay_Gio_BD',
        [
            'Ma_NK', 'Ma_PT_Ref', 'Ma_HH_Ref', 'Loai_SC', 'Ngay_Gio_BD',
            'Ngay_Gio_HT', 'Trang_Thai', 'Mo_Ta_HH', 'Ket_Qua_SC'
        ]
    );
    const startDate = parseDateSafe(startDateString);
    const endDate = parseDateSafe(endDateString);
    endDate.setHours(23, 59, 59, 999);

    const filteredDetails = allNkScData.filter(nk => {
        const bdDate = parseDateSafe(nk.Ngay_Gio_BD);

        const isPtMatch = String(nk.Ma_PT_Ref || '').trim() === maPt;
        const isHhMatch = String(nk.Ma_HH_Ref || '').trim() === maHh;
        const isInDateRange = !isNaN(bdDate.getTime()) && bdDate >= startDate && bdDate <= endDate;

        const loaiSc = String(nk.Loai_SC || '').trim();
        const isIncludedType = includePlanned || (plannedTypes.indexOf(loaiSc) === -1
            && (loaiSc.indexOf('Đột xuất') === 0 || loaiSc.indexOf('Chủ động') === 0));
        return isPtMatch && isHhMatch && isInDateRange && isIncludedType;
    }).sort((a, b) => parseDateSafe(a.Ngay_Gio_BD) - parseDateSafe(b.Ngay_Gio_BD)).map((nk, index, rows) => {
        const formatVal = (val) => {
            if (!val || val === 'Đang sửa chữa') return val;
            const d = (val instanceof Date) ? val : new Date(val);
            return isNaN(d.getTime()) ? val : Utilities.formatDate(d, Session.getScriptTimeZone(), "yyyy-MM-dd'T'HH:mm:ss");
        };

        const bd = parseDateSafe(nk.Ngay_Gio_BD);
        const ht = nk.Ngay_Gio_HT ? parseDateSafe(nk.Ngay_Gio_HT) : null;
        let gapDays = null;
        let relationCode = index === 0 ? 'FIRST' : 'UNKNOWN';
        if (index > 0) {
            const previousEnd = rows[index - 1].Ngay_Gio_HT ? parseDateSafe(rows[index - 1].Ngay_Gio_HT) : null;
            if (!previousEnd || isNaN(previousEnd.getTime()) || bd < previousEnd) {
                relationCode = 'OVERLAP';
            } else {
                gapDays = Math.round((bd - previousEnd) / 86400000 * 10) / 10;
                relationCode = gapDays <= recurrenceDays ? 'RECURRENT' : 'LATER';
            }
        }
        return {
          maNk: String(nk.Ma_NK || '').trim(),
          ngayGioBD: formatVal(nk.Ngay_Gio_BD),
          ngayGioHT: formatVal(nk.Ngay_Gio_HT) || 'Đang sửa chữa',
          loaiSc: String(nk.Loai_SC || '').trim(),
          trangThai: String(nk.Trang_Thai || '').trim(),
          durationHours: ht && !isNaN(ht.getTime()) && ht >= bd ? Math.round((ht - bd) / 3600000 * 10) / 10 : null,
          gapDays: gapDays,
          relationCode: relationCode,
          recurrenceDays: recurrenceDays,
          moTaHh: String(nk.Mo_Ta_HH || '').trim(),
          ketQuaSc: String(nk.Ket_Qua_SC || '').trim() || 'Chưa hoàn thành'
        };
    });

    Logger.log(`Code.gs: getFailureDetailsByPtAndHh found ${filteredDetails.length} records for ${maPt}-${maHh}.`);
    return filteredDetails;
}

// 3. HÀM CHO PHÂN TÍCH HIỆU SUẤT (MTTR/MTBF)
function getUniqueNhomPtList() {
    requireManagerSession_();
    const dmPtData = getCachedSheetData_(SHEET_NAMES.DM_PT); // Sử DụNG CACHE
    const nhomPtSet = new Set();
    dmPtData.forEach(pt => {
        const nhomPt = pt.Nhom_PT ? String(pt.Nhom_PT).trim() : '';
        if (nhomPt) {
            nhomPtSet.add(nhomPt);
        }
    });
    const nhomPtList = Array.from(nhomPtSet).sort();
    Logger.log(`Code.gs: getUniqueNhomPtList returned: ${JSON.stringify(nhomPtList)}`);
    return nhomPtList; //  ?m b?o tr? v? m?ng, kh ng phụi undefined
}

/**
 * Tính toán MTTR và MTBF cho các thiết bị trong khoảng thời gian.
 * @param {Array<object>} nkScData Dữ liệu NK_SC đã được lọc theo ngày BD.
 * @param {Array<object>} allPhuongTien Dữ liệu DM_PT.
 * @param {Array<object>} allHourLogs Dữ liệu giờ hoạt động thô (LS_GIO_HD). // THAY ĐỔI THAM SỐ
 * @param {string} nhomPtFilter Nhóm PT được chọn (để lọc kết quả trả về).
 * @param {string} analysisLevel Cấp độ phân tích (GROUP/INDIVIDUAL).
 * @returns {object} Chứa MTTR, MTBF tổng thể và chi tiết theo PT.
 */
// Cache ngày theo object chỉ tồn tại trong một request Apps Script.
// Báo cáo hiệu suất dùng lại cùng các mốc thời gian qua nhiều
// bước lọc/tính; memo này loại việc parse lặp mà không ghi
// thêm thuộc tính vào bản ghi hay thay đổi giá trị.
var REPORT_ROW_DATE_MS_CACHE_ = new WeakMap();

function resetReportRowDateCache_() {
    REPORT_ROW_DATE_MS_CACHE_ = new WeakMap();
}

function getReportRowDateMs_(row, fieldName) {
    if (!row || typeof row !== 'object') return NaN;
    let cachedFields = REPORT_ROW_DATE_MS_CACHE_.get(row);
    if (!cachedFields) {
        cachedFields = {};
        REPORT_ROW_DATE_MS_CACHE_.set(row, cachedFields);
    }
    const field = String(fieldName || '');
    if (Object.prototype.hasOwnProperty.call(cachedFields, field)) return cachedFields[field];
    const parsed = parseDateSafe(row[field]);
    const timeMs = parsed.getTime();
    cachedFields[field] = timeMs;
    return timeMs;
}

function calculateMTTR_MTBF_(nkScData, allPhuongTien, allHourLogs, nhomPtFilter, analysisLevel, startDateString, endDateString, options) {
    const calculationOptions = options || {};
    const overlapRepairData = Array.isArray(calculationOptions.overlapRepairData)
        ? calculationOptions.overlapRepairData
        : nkScData;
    const ptDataMap = {};
    const ptGroupMap = {};
    // THAY ĐỔI CỐT LÕI 1: Lấy cấu hình hệ số mới nhất từ ScriptProperties
    const ageConfigSegments = getAgeFactorConfig();
    const CURRENT_YEAR = new Date().getFullYear();

    // Báo cáo gồm PT có sửa chữa HOẶC có ghi đồng hồ giờ trong kỳ.
    // Nhờ đó PT hoạt động ổn định, không phát sinh hư hỏng vẫn được đánh giá.
    const relevantPtIds = new Set();
    nkScData.forEach(nk => relevantPtIds.add(String(nk.Ma_PT_Ref).trim()));
    overlapRepairData.forEach(nk => relevantPtIds.add(String(nk.Ma_PT_Ref).trim()));
    allHourLogs.forEach(log => relevantPtIds.add(String(log.Ma_PT_Ref).trim()));
    allPhuongTien.filter(pt => relevantPtIds.has(String(pt.Ma_PT).trim())).forEach(pt => {
        const maPt = String(pt.Ma_PT).trim();
        const nhomPt = String(pt.Nhom_PT).trim();

        const parsedNamSX = parseInt(pt.Nam_SX);
        const parsedNamSD = parseInt(pt.Nam_Su_Dung);

        const hasValidSX = !isNaN(parsedNamSX) && parsedNamSX > 1900 && parsedNamSX <= CURRENT_YEAR;
        const hasValidSD = !isNaN(parsedNamSD) && parsedNamSD > 1900 && parsedNamSD <= CURRENT_YEAR;

        // Quy tắc tính tuổi:
        // - Nếu (Nam_Su_Dung - Nam_SX) > 3 năm → PT mua cũ đã qua sử dụng
        //   → dùng Nam_SX để phản ánh toàn bộ tích lũy mài mòn từ đầu
        // - Nếu gap <= 3 năm → PT mua mới, chênh lệch là thời gian vận chuyển/lắp đặt
        //   → dùng Nam_Su_Dung (chính xác hơn cho thiết bị mới)
        // - Nếu không có Nam_Su_Dung → fallback về Nam_SX
        // - Nếu không có cả hai → không xác định tuổi; khi đánh giá dùng hệ số
        //   bảo thủ nhất nhưng không đưa PT này vào phân tích xu hướng theo tuổi.
        let namBase = null;
        if (hasValidSD && hasValidSX) {
            const gap = parsedNamSD - parsedNamSX;
            namBase = gap > 3 ? parsedNamSX : parsedNamSD;  // ← quy tắc ngưỡng 3 năm
        } else if (hasValidSX) {
            namBase = parsedNamSX;  //  ← fallback về Nam_SX khi Nam_Su_Dung trống
        }

        const safePtAge = namBase === null ? null : Math.max(0, CURRENT_YEAR - namBase);
        ptDataMap[maPt] = {
            totalRepairTimeMs: 0,
            totalBreakdowns: 0,
            totalUptimeHours: 0,
            tenPt: String(pt.Ten_PT).trim(),
            nhomPt: nhomPt,
            ptAge: safePtAge,
            ageKnown: safePtAge !== null
        };

        if (!ptGroupMap[nhomPt]) {
            ptGroupMap[nhomPt] = { totalRepairTimeMs: 0, totalBreakdowns: 0, totalUptimeHours: 0 };
        }
    });

    // Lấy ngày BĐ và KT từ dữ liệu NK_SC (hoặc dùng tham số)
    const startDate = parseDateSafe(startDateString);
    const endDate = parseDateSafe(endDateString);
    const reportStartDate = parseDateSafe(startDateString);
    const reportEndDate = parseDateSafe(endDateString);
    reportStartDate.setHours(0, 0, 0, 0);
    reportEndDate.setHours(23, 59, 59, 999);

    // THÊM: Mảng để lưu trữ các cảnh báo
    const warnings = [];

    // THAY ĐỔI CỐT LÕI 1: XÁC ĐỊNH DANH SÁCH PT CẦN TÍNH GIỜ HOẠT ĐỘNG
    // Tối ưu: Dùng Map để tìm PT nhanh hơn thay vì find trong loop
    const ptMapFull = {};
    allPhuongTien.forEach(p => ptMapFull[String(p.Ma_PT).trim()] = p);

    const ptListToCalculateUptime = [];
    for (const maPt in ptDataMap) {
        if (ptMapFull[maPt]) ptListToCalculateUptime.push(ptMapFull[maPt]);
    }

    // 1. Áp dụng Giờ Hoạt động (cho MTBF)
    const hoursMap = {};
    const hourStatusMap = {};
    const ptIds = ptListToCalculateUptime.map(p => String(p.Ma_PT).trim());
    const logsBeforeStart = calculationOptions.latestLogsBeforeStart || findLatestLogsBatch(ptIds, reportStartDate, 3);

    // THAY ĐỔI CỐT LÕI: Nhóm log theo PT ngay từ đầu
    const groupedLogs = groupHourLogsByPt(allHourLogs);

     ptListToCalculateUptime.forEach(pt => {
        const maPt = String(pt.Ma_PT).trim();

        const ptLogs = groupedLogs[maPt] || [];

         // Chèn mốc baseline
        const latestLog = logsBeforeStart[maPt];
        if (latestLog) {
            const timeMs = getReportRowDateMs_(latestLog, 'Ngay_Ghi_Nhan');
            if (ptLogs.length === 0 || timeMs < ptLogs[0].Ngay_Ghi_Nhan_Time) {
                ptLogs.unshift({ ...latestLog, Ngay_Ghi_Nhan_Time: timeMs });
            }
        }
        // GỌI HÀM TÍNH TỔNG GIỜ HOẠT ĐỘNG TRONG KỲ (Truyền ptLogs)
        const result = getHourLogForPeriod(maPt, reportStartDate, reportEndDate, ptLogs);

        hoursMap[maPt] = result.hours;
        hourStatusMap[maPt] = {
            isValid: result.isValid === true,
            dataStatus: result.dataStatus || 'INSUFFICIENT_HOUR_LOGS',
            hasMeterChange: result.hasMeterChange === true,
            isPartialCurrentDay: result.isPartialCurrentDay === true,
            usedStartFallback: result.usedStartFallback === true,
            usedEndFallback: result.usedEndFallback === true,
            meterChangeDates: Array.isArray(result.meterChangeDates) ? result.meterChangeDates : [],
            startLog: result.startLog || null,
            endLog: result.endLog || null
        };

        // THU THẬP CẢNH BÁO
        if (result.warning) {
            warnings.push(result.warning);
        }
        if (typeof shouldLogUptimeDebug_ === 'function' && shouldLogUptimeDebug_()) {
            Logger.log(`Code.gs: DEBUG UPTIME - PT: ${maPt}, Uptime Hours (getHourLogForPeriod): ${result.hours}`);
        }
    });

    // 2. Tính toán Thời gian Sửa chữa (MTTR) và Số lần hỏng
    const breakdownCounts = {}; //Đếm số lần hỏng (DX/CD)
    const repairTimeMap = {}; // Tổng thời gian sửa chữa hoàn thành hợp lệ (DX/CD), dùng cho MTTR
    const downtimeMap = {}; // Tổng thời gian dừng DX/CD, gồm cả phiếu đang sửa đến cuối kỳ
    const completedBreakdownCountMap = {}; // Số phiếu DX/CD hoàn thành có thời gian hợp lệ
    const completedCountMap = {}; // Tổng số phiếu hoàn thành, chỉ dùng thông tin bổ sung
    const openBreakdownCountMap = {};
    const groupedNkScByPt = {}; // Lưu trữ NK_SC theo từng PT để dùng ở bước 3

    for (const nk of nkScData) {
        const maPt = String(nk.Ma_PT_Ref).trim();
        const loaiSC = String(nk.Loai_SC).trim();
        const bdTime = getReportRowDateMs_(nk, 'Ngay_Gio_BD');
        const isCompleted = String(nk.Trang_Thai).trim() === 'Hoàn Thành';
        const htTime = nk.Ngay_Gio_HT && isCompleted ? getReportRowDateMs_(nk, 'Ngay_Gio_HT') : null;
        const isBreakdown = loaiSC === 'Đột xuất (Đang hoạt động)' || loaiSC === 'Chủ động (Không hoạt động)';
        const isCompletedByReportEnd = isCompleted && htTime && !isNaN(htTime) && htTime <= reportEndDate.getTime();

        if (!ptDataMap[maPt]) continue; // Bỏ qua PT không có trong DM_PT

        // Nhóm dữ liệu
        if (!groupedNkScByPt[maPt]) groupedNkScByPt[maPt] = [];
        groupedNkScByPt[maPt].push(nk);

        // Đếm số lần hỏng (Chỉ DX/CD)
        if (isBreakdown) {
            breakdownCounts[maPt] = (breakdownCounts[maPt] || 0) + 1;
        }

        // Đếm số phiếu hoàn thành
        if (isCompletedByReportEnd) {
            completedCountMap[maPt] = (completedCountMap[maPt] || 0) + 1;
        }

        // Tính tổng thời gian sửa chữa trọn phiếu cho MTTR.
        if (isBreakdown && isCompletedByReportEnd && !isNaN(bdTime) && htTime >= bdTime) {
            const repairDurationMs = htTime - bdTime;
            repairTimeMap[maPt] = (repairTimeMap[maPt] || 0) + repairDurationMs;
            completedBreakdownCountMap[maPt] = (completedBreakdownCountMap[maPt] || 0) + 1;
        } else if (isBreakdown && !isNaN(bdTime) && bdTime <= reportEndDate.getTime()) {
            openBreakdownCountMap[maPt] = (openBreakdownCountMap[maPt] || 0) + 1;
        }
    }

    // Giờ dừng phục vụ MBI/Availability chỉ lấy phần giao với kỳ A-B.
    // Phiếu bắt đầu trước A không làm tăng số lần hỏng, nhưng phần
    // thời gian dừng kéo dài vào kỳ vẫn phải được tính.
    const reportStartMs = reportStartDate.getTime();
    const reportEndMs = reportEndDate.getTime();
    overlapRepairData.forEach(nk => {
        const maPt = String(nk.Ma_PT_Ref || '').trim();
        if (!ptDataMap[maPt]) return;
        const loaiSC = String(nk.Loai_SC || '').trim();
        const isBreakdown = loaiSC === 'Đột xuất (Đang hoạt động)' || loaiSC === 'Chủ động (Không hoạt động)';
        if (!isBreakdown) return;

        const bdTime = getReportRowDateMs_(nk, 'Ngay_Gio_BD');
        if (isNaN(bdTime) || bdTime > reportEndMs) return;

        const stopStatus = String(nk.Trang_Thai || '').trim().toLowerCase();
        const isCompleted = stopStatus === 'hoàn thành' || stopStatus === 'đã chuyển đổi';
        const parsedHtTime = isCompleted && nk.Ngay_Gio_HT ? getReportRowDateMs_(nk, 'Ngay_Gio_HT') : NaN;
        if (isCompleted && (isNaN(parsedHtTime) || parsedHtTime < bdTime)) {
            throw new Error('Phiếu ' + nk.Ma_NK + ': thiếu hoặc sai giờ kết thúc sửa chữa.');
        }
        const htTime = !isNaN(parsedHtTime) ? parsedHtTime : Math.min(reportEndMs, Date.now());
        const overlapStart = Math.max(reportStartMs, bdTime);
        const overlapEnd = Math.min(reportEndMs, htTime);
        if (overlapEnd > overlapStart) {
            downtimeMap[maPt] = (downtimeMap[maPt] || 0) + (overlapEnd - overlapStart);
        }
    });

    // 3. Tổng hợp kết quả chi tiết (Từng PT)
    let totalRepairTimeMsGlobal = 0;
    let totalDowntimeMsGlobal = 0;
    let totalBreakdownsGlobal = 0;
    let totalUptimeHoursGlobal = 0;
    let totalCompletedBreakdownRepairsGlobal = 0;
    let totalOpAvailSum = 0;
    let totalTechAvailSum = 0;
    let ptCountForOpAvail = 0;
    let ptCountForTechAvail = 0;

    const details = [];

    for (const maPt in ptDataMap) {
        const ptData = ptDataMap[maPt];
        const numBreakdowns = breakdownCounts[maPt] || 0;
        const totalRepairMs = repairTimeMap[maPt] || 0; // Tồng thời gian sửa chữa (CH? DX/Có)
        const totalDowntimeMs = downtimeMap[maPt] || 0;
        const totalUptimeHours = hoursMap[maPt] || 0;
        const totalDowntimeHours_DX_CD = totalDowntimeMs / 36e5;
        const completedCount = completedCountMap[maPt] || 0;
        const completedBreakdownCount = completedBreakdownCountMap[maPt] || 0;
        const openBreakdownCount = openBreakdownCountMap[maPt] || 0;
        const hourStatus = hourStatusMap[maPt] || { isValid: false, dataStatus: 'INSUFFICIENT_HOUR_LOGS', hasMeterChange: false };

        const ptAge = ptData.ptAge; // L?Y TU?I T? ptDataMap (   T NH ? TR N)

        // MTTR chỉ chia cho đúng số phiếu DX/CD hoàn thành có thời gian hợp lệ.
        const mttrMs = completedBreakdownCount > 0 ? (totalRepairMs / completedBreakdownCount) : null;

        // SỬA ĐỔI CỐT LÕI: Xử lý Giờ HĐ = 0
        let totalTimeHours = 0; // Reset cho mỗi PT
        let mtbfHours = 0;
        let mbi = 0;
        let techAvail = 0;
        let opAvail = 0;
        let ptWarning = null; // Cờ cảnh báo cho PT này

        if (hourStatus.isValid && totalUptimeHours > 0) {
            mtbfHours = numBreakdowns > 0 ? (totalUptimeHours / numBreakdowns) : null;
            mbi = totalDowntimeHours_DX_CD / totalUptimeHours;
            const mttrHoursForFormula = mttrMs !== null ? mttrMs / 36e5 : null;

            totalTimeHours = totalUptimeHours + totalDowntimeHours_DX_CD;
            if (numBreakdowns === 0) {
                techAvail = 1;
                opAvail = 1;
            } else {
                techAvail = mttrHoursForFormula !== null && (mtbfHours + mttrHoursForFormula) > 0
                    ? (mtbfHours / (mtbfHours + mttrHoursForFormula))
                    : null;
                opAvail = totalTimeHours > 0 ? (totalUptimeHours / totalTimeHours) : 0;
            }
        } else {
            ptWarning = hourStatus.isValid
                ? `PT ${maPt}: Không phát sinh giờ hoạt động trong kỳ báo cáo.`
                : `PT ${maPt}: Dữ liệu đồng hồ giờ chưa đủ hoặc không hợp lệ.`;
        }

        const mttrHours = mttrMs !== null ? mttrMs / 36e5 : null;
        let evaluationCode = 'READY';
        let evaluationLabel = '';
        if (!hourStatus.isValid) {
            evaluationCode = 'INVALID_HOUR_DATA';
            evaluationLabel = 'Dữ liệu giờ chưa hợp lệ';
        } else if (totalUptimeHours <= 0) {
            evaluationCode = 'ZERO_UPTIME';
            evaluationLabel = 'Không phát sinh giờ hoạt động';
        } else if (numBreakdowns === 0) {
            evaluationCode = 'NO_BREAKDOWN';
            evaluationLabel = 'Tốt – không phát sinh hư hỏng';
        } else if (completedBreakdownCount === 0) {
            evaluationCode = 'NO_COMPLETED_BREAKDOWN';
            evaluationLabel = 'Chưa đủ dữ liệu MTTR';
        }

        details.push({
            maPt: maPt,
            tenPt: ptData.tenPt,
            nhomPt: ptData.nhomPt,
            ptAge: ptAge,
            ageKnown: ptData.ageKnown === true,
            totalBreakdowns: numBreakdowns,
            totalCompletedRepairs: completedCount,
            totalCompletedBreakdownRepairs: completedBreakdownCount,
            openBreakdownCount: openBreakdownCount,
            totalUptimeHoursRaw: totalUptimeHours,
            totalDowntimeHoursRaw: totalDowntimeHours_DX_CD,
            MTTR_Hours: mttrHours !== null ? mttrHours.toFixed(2) : null,
            MTBF_Hours: mtbfHours !== null && mtbfHours > 0 ? mtbfHours.toFixed(2) : null,
            MBI_Ratio: hourStatus.isValid && totalUptimeHours > 0 ? mbi.toFixed(4) : null,
            Tech_Avail: techAvail !== null ? techAvail.toFixed(4) : null,
            Op_Avail: hourStatus.isValid && totalUptimeHours > 0 ? opAvail.toFixed(4) : null,
            hasZeroUptime: totalUptimeHours === 0,
            hourDataValid: hourStatus.isValid,
            hourDataStatus: hourStatus.dataStatus,
            hasMeterChange: hourStatus.hasMeterChange,
            hourDataPartial: hourStatus.isPartialCurrentDay === true,
            hourUsedStartFallback: hourStatus.usedStartFallback === true,
            hourUsedEndFallback: hourStatus.usedEndFallback === true,
            hourMeterChangeDates: hourStatus.meterChangeDates || [],
            hourStartLog: hourStatus.startLog,
            hourEndLog: hourStatus.endLog,
            evaluationCode: evaluationCode,
            evaluationLabel: evaluationLabel,
            ptWarning: ptWarning // Thông báo cảnh báo chi tiết
        });

        /// Cập nhật tổng thể (cho Global Avg)
        // Cập nhật tổng thể (cho Global Avg)
        // MTTR: luôn tích lũy vì không phụ thuộc giờ HĐ
        totalRepairTimeMsGlobal += totalRepairMs;
        totalCompletedBreakdownRepairsGlobal += completedBreakdownCount;
        // MTBF: CHỈ tích lũy khi PT có dữ liệu giờ HĐ hợp lệ
        // Tránh PT thiếu log giờ HĐ làm giảm ảo global MTBF
        if (hourStatus.isValid && totalUptimeHours > 0) {
            totalBreakdownsGlobal += numBreakdowns;
            totalUptimeHoursGlobal += totalUptimeHours;
            totalDowntimeMsGlobal += totalDowntimeMs;
        }

        if (hourStatus.isValid && totalTimeHours > 0) {
            totalOpAvailSum += opAvail;
            ptCountForOpAvail++;
            if (techAvail !== null) {
                totalTechAvailSum += techAvail;
                ptCountForTechAvail++;
            }
        }
    }

    // 4. Tính toán Global Averages
    const globalMttrHours = totalCompletedBreakdownRepairsGlobal > 0
        ? (totalRepairTimeMsGlobal / totalCompletedBreakdownRepairsGlobal) / 36e5
        : 0;
    const globalMtbfHours = totalBreakdownsGlobal > 0 ? (totalUptimeHoursGlobal / totalBreakdownsGlobal) : 0;
    const totalDowntimeHours_DX_CD_Global = totalDowntimeMsGlobal / 36e5;
    const globalMbiRatio = totalUptimeHoursGlobal > 0 ? (totalDowntimeHours_DX_CD_Global / totalUptimeHoursGlobal) : 0;
    const globalOpAvail = ptCountForOpAvail > 0 ? totalOpAvailSum / ptCountForOpAvail : 0;
    const globalTechAvail = ptCountForTechAvail > 0 ? totalTechAvailSum / ptCountForTechAvail : 0;

    // THAY ĐỔI CỐT LÕI 1: TÍNH TOÁN SO SÁNH VỚI CHUẨN ĐIỀU CHỈNH
    const finalDetailsPT = details.map(pt => {
        const ptMttrHours = pt.MTTR_Hours !== null ? parseFloat(pt.MTTR_Hours) : null;
        const ptMtbfHours = pt.MTBF_Hours !== null ? parseFloat(pt.MTBF_Hours) : null;
        const ptMbiRatio  = pt.MBI_Ratio !== null ? parseFloat(pt.MBI_Ratio) : null;
        const ptOpAvail = pt.Op_Avail !== null ? parseFloat(pt.Op_Avail) : null;
        const ptTechAvail = pt.Tech_Avail !== null ? parseFloat(pt.Tech_Avail) : null;

        const ptAge = pt.ptAge; // LẤY TUỔI TỪ pt.ptAge (ĐÃ CÓ)
        // 1. Xác định Age Factor
        let ageFactor = pt.ageKnown === true
            ? ageConfigSegments.find(seg => ptAge <= seg.maxAge)
            : ageConfigSegments[ageConfigSegments.length - 1];
        if (!ageFactor) ageFactor = ageConfigSegments[ageConfigSegments.length - 1];

        // 2. Tính chuẩn điều chỉnh liên kết. MBI phản ánh tương quan giữa
        // thời gian dừng và thời gian hoạt động nên điều chỉnh bằng tỷ lệ
        // hệ số MTTR/MTBF. Hai Availability được suy ra từ các chuẩn gốc,
        // không nhân độc lập để tránh các chuẩn mâu thuẫn toán học.
        const adjMttr = globalMttrHours * ageFactor.MTTR_Factor;
        const adjMtbf = globalMtbfHours * ageFactor.MTBF_Factor;
        const factorRatio = ageFactor.MTBF_Factor > 0
            ? ageFactor.MTTR_Factor / ageFactor.MTBF_Factor
            : 1;
        const adjMbi = globalMbiRatio * factorRatio;
        const adjOpAvail = 1 / (1 + Math.max(0, adjMbi));
        const adjTechAvail = (adjMtbf + adjMttr) > 0
            ? adjMtbf / (adjMtbf + adjMttr)
            : null;

        // 3. Tính Chênh lệch Phần trăm
        const mttrDiffPercent = ptMttrHours !== null && adjMttr > 0
            ? ((ptMttrHours - adjMttr) / adjMttr) * 100
            : null;
        const mtbfDiffPercent = (ptMtbfHours !== null && adjMtbf > 0)
            ? ((ptMtbfHours - adjMtbf) / adjMtbf) * 100
            : null;
        const mbiDiffPercent = ptMbiRatio !== null && adjMbi > 0 ? ((ptMbiRatio - adjMbi) / adjMbi) * 100 : null;
        const opAvailDiffPercent = ptOpAvail !== null && adjOpAvail > 0 ? ((ptOpAvail - adjOpAvail) / adjOpAvail) * 100 : null;
        const techAvailDiffPercent = ptTechAvail !== null && adjTechAvail > 0 ? ((ptTechAvail - adjTechAvail) / adjTechAvail) * 100 : null;

        // 4. Điểm tổng hợp chỉ dùng ba chỉ số gốc để tránh tính trùng MBI và
        // Tech Availability. Điểm từng chỉ số tối đa 120; trọng số còn lại
        // được phân bổ lại khi MTTR không áp dụng (không phát sinh hư hỏng).
        const capPerformanceScore = value => Number.isFinite(value)
            ? Math.max(0, Math.min(120, value))
            : null;
        const mttrScore = ptMttrHours !== null && ptMttrHours > 0 && adjMttr > 0
            ? capPerformanceScore((adjMttr / ptMttrHours) * 100)
            : null;
        const mtbfScore = pt.evaluationCode === 'NO_BREAKDOWN'
            ? 120
            : (ptMtbfHours !== null && adjMtbf > 0
                ? capPerformanceScore((ptMtbfHours / adjMtbf) * 100)
                : null);
        const opAvailScore = ptOpAvail !== null && adjOpAvail > 0
            ? capPerformanceScore((ptOpAvail / adjOpAvail) * 100)
            : null;
        const scoreParts = [
            { score: mttrScore, weight: 0.35 },
            { score: mtbfScore, weight: 0.40 },
            { score: opAvailScore, weight: 0.25 }
        ].filter(part => part.score !== null);
        const availableWeight = scoreParts.reduce((sum, part) => sum + part.weight, 0);
        const performanceScore = availableWeight > 0
            ? scoreParts.reduce((sum, part) => sum + part.score * part.weight, 0) / availableWeight
            : null;

        let evaluationLabel = pt.evaluationLabel;
        if (pt.evaluationCode === 'INVALID_HOUR_DATA') {
            evaluationLabel = 'Dữ liệu giờ cần kiểm tra';
        } else if (pt.evaluationCode === 'ZERO_UPTIME') {
            evaluationLabel = 'Không phát sinh giờ hoạt động';
        } else if (pt.evaluationCode === 'NO_BREAKDOWN') {
            evaluationLabel = 'Tốt';
        } else if (performanceScore !== null) {
            const hasCriticalMetric = scoreParts.some(part => part.score < 80);
            if (hasCriticalMetric || performanceScore < 80) evaluationLabel = 'Cần cải thiện';
            else if (performanceScore < 90) evaluationLabel = 'Theo dõi';
            else if (performanceScore < 100) evaluationLabel = 'Đạt';
            else evaluationLabel = 'Tốt';
            if (pt.evaluationCode === 'NO_COMPLETED_BREAKDOWN' && evaluationLabel === 'Tốt') {
                evaluationLabel = 'Theo dõi';
            }
        }

        return {
            ...pt,
            ptAge: ptAge,
            // THÊM CÁC TRƯỜNG SO SÁNH MỚI
            MTTR_Factor: ageFactor.MTTR_Factor.toFixed(2),
            MTBF_Factor: ageFactor.MTBF_Factor.toFixed(2),
            AVAIL_Factor: ageFactor.AVAIL_Factor.toFixed(2),
            Age_Factor_Label: String(ageFactor.label || ''),
            evaluationLabel: evaluationLabel,
            Performance_Score: performanceScore !== null ? performanceScore.toFixed(2) : null,
            MTTR_Score: mttrScore !== null ? mttrScore.toFixed(2) : null,
            MTBF_Score: mtbfScore !== null ? mtbfScore.toFixed(2) : null,
            Op_Avail_Score: opAvailScore !== null ? opAvailScore.toFixed(2) : null,
            MTTR_Adj_Hours: ptMttrHours !== null && adjMttr > 0 ? adjMttr.toFixed(2) : null,
            MTTR_vs_Adj_Percent: mttrDiffPercent !== null ? mttrDiffPercent.toFixed(2) : null,
            MTBF_Adj_Hours: ptMtbfHours !== null && adjMtbf > 0 ? adjMtbf.toFixed(2) : null,
            MTBF_vs_Adj_Percent: mtbfDiffPercent !== null ? mtbfDiffPercent.toFixed(2) : null,
            MBI_Adj: ptMbiRatio !== null && adjMbi >= 0 ? adjMbi.toFixed(4) : null,
            MBI_vs_Adj_Percent: mbiDiffPercent !== null ? mbiDiffPercent.toFixed(2) : null,
            Op_Avail_Adj: ptOpAvail !== null && adjOpAvail > 0 ? adjOpAvail.toFixed(4) : null,
            Op_Avail_vs_Adj_Percent: opAvailDiffPercent !== null ? opAvailDiffPercent.toFixed(2) : null,
            Tech_Avail_Adj: ptTechAvail !== null && adjTechAvail !== null ? adjTechAvail.toFixed(4) : null,
            Tech_Avail_vs_Adj_Percent: techAvailDiffPercent !== null ? techAvailDiffPercent.toFixed(2) : null
        };
    });

    // 5. LỌC KẾT QUẢ TRẢ VỀ THEO YÊU CẦU CỦA CLIENT

    return {
        MTTR_Global_Hours: globalMttrHours.toFixed(2),
        MTBF_Global_Hours: globalMtbfHours.toFixed(2),
        MBI_Global_Ratio: globalMbiRatio.toFixed(4),
        Details_PT: finalDetailsPT,
        Details_Group: [],
        warnings: warnings
    };
}

/**
 * Hàm sinh mã lịch sử giờ hoạt động duy nhất theo cấu trúc: GHDyyMMdd-XXX
 */
function generateMaLSGH_HD(loaiGhiNhan) {
  const prefix = LSGH_HD_PREFIX_MAP[loaiGhiNhan];
  if (!prefix) {
      throw new Error(`Không tìm thấy tiền tố cho Loại Ghi nhận: ${loaiGhiNhan}`);
  }
  const dateString = Utilities.formatDate(new Date(), Session.getScriptTimeZone(), 'yyMMdd');
  const fullPrefix = prefix + dateString;

  // THAY ĐỔI CỐT LÕI: Nâng cấp lên 3 chữ số
  const sequenceLength = 3;

  // Sử dụng hàm tìm kiếm tuần tự (đã có)
  const maxSequence = findMaxSequenceForDay(SHEET_NAMES.LS_GIO_HD, 'Ma_LSGH', fullPrefix, sequenceLength);
  const nextSequence = String(maxSequence + 1).padStart(sequenceLength, '0');

  const newMaLSGH_HD = `${fullPrefix}-${nextSequence}`;
  Logger.log(`Code.gs: Generated Ma_LSGH_HD: ${newMaLSGH_HD}`);
  return newMaLSGH_HD;
}
// --- THÊM HÀM HỖ TRỢ LỌC PT THEO NHÓM TRONG Code.gs ---
/**
 * Lấy danh sách PT thuộc một nhóm cụ thể.
 * @param {string} nhomPt Tên nhóm PT.
 * @returns {Array<object>} Danh sách PT.
 */
function getEquipmentByGroup_(nhomPt) {
    const allPhuongTien = getSheetDataOptimized_(SHEET_NAMES.DM_PT);
    return allPhuongTien
        .filter(pt => String(pt.Nhom_PT).trim() === String(nhomPt).trim())
        .map(pt => ({
            Ma_PT: String(pt.Ma_PT).trim(),
            Ten_PT: String(pt.Ten_PT).trim()
        }));
}

function startOfDayForHourLimit_(value) {
    const d = parseDateSafe(value);
    if (!d || isNaN(d.getTime())) return null;
    return new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
}

function validateHourIncreaseByDayLimit_(maPt, newDateValue, newHourValue, previousLog) {
    if (!previousLog) return { valid: true };
    const newDayMs = startOfDayForHourLimit_(newDateValue);
    const prevDayMs = startOfDayForHourLimit_(previousLog.ngay);
    const prevHour = parseFloat(previousLog.chiSo);
    const newHour = parseFloat(newHourValue);
    if (newDayMs === null || prevDayMs === null || isNaN(prevHour) || isNaN(newHour)) {
        return { valid: true };
    }
    const dayDiff = Math.floor((newDayMs - prevDayMs) / (24 * 60 * 60 * 1000));
    if (dayDiff < 0) {
        return {
            valid: false,
            reason: `Lỗi: Ngày ghi nhận cho PT ${maPt} phải sau ngày ghi nhận cuối cùng.`
        };
    }
    // Dung sai làm tròn chỉ số đồng hồ; một ngày lịch vẫn có 24 giờ.
    const maxHoursPerDay = 25;
    const maxAllowed = prevHour + (dayDiff * maxHoursPerDay);
    if (newHour > maxAllowed + 0.000001) {
        return {
            valid: false,
            dayDiff: dayDiff,
            maxAllowed: maxAllowed,
            previousHour: prevHour,
            previousDate: previousLog.ngay,
            newHour: newHour,
            reason: `Lỗi: Chỉ số mới (${newHour}) cho PT ${maPt} vượt quá giới hạn ${maxAllowed.toFixed(2)} (= ${prevHour} + ${dayDiff} ngày x ${maxHoursPerDay} giờ).`
        };
    }
    return { valid: true, dayDiff: dayDiff, maxAllowed: maxAllowed };
}

/**
 * Bổ sung cho mỗi PT một mốc gần nhất từ sheet năm trước.
 * Mốc này chỉ phục vụ kiểm tra/tính toán; mọi ghi sửa vẫn thực hiện trên LS_GIO_HD hiện hành.
 */
function mergeHourLogsWithArchiveBaselines_(currentLogs, maPtList, targetDate) {
    const logs = Array.isArray(currentLogs) ? currentLogs.slice() : [];
    const ptList = Array.from(new Set((maPtList || []).map(function(maPt) {
        return String(maPt || '').trim();
    }).filter(Boolean)));
    if (ptList.length === 0) return logs;

    const searchDate = targetDate instanceof Date ? new Date(targetDate) : parseDateSafe(targetDate);
    if (isNaN(searchDate.getTime())) return logs;
    const deepThreshold = typeof DEEP_ARCHIVE_RETENTION_YEARS !== 'undefined' ? Number(DEEP_ARCHIVE_RETENTION_YEARS) : 2;
    const lookBackYears = Math.max(5, (isNaN(deepThreshold) ? 3 : deepThreshold) + 2);
    const baselineMap = findLatestLogsBatch(ptList, searchDate, lookBackYears);
    const existingIds = new Set(logs.map(function(log) { return String(log.Ma_LSGH || '').trim(); }).filter(Boolean));
    ptList.forEach(function(maPt) {
        const baseline = baselineMap[maPt];
        if (!baseline) return;
        const id = String(baseline.Ma_LSGH || '').trim();
        if (id && existingIds.has(id)) return;
        logs.push(baseline);
        if (id) existingIds.add(id);
    });
    logs.sort(function(a, b) {
        return parseDateSafe(a.Ngay_Ghi_Nhan).getTime() - parseDateSafe(b.Ngay_Ghi_Nhan).getTime();
    });
    return logs;
}

// --- THÊM HÀM SUBMIT LOG GIỜ HĐ TRONG Code.gs ---
/**
 * Ghi nhận chỉ số đồng hồ giờ hoạt động cho nhiều PT.
 * @param {Array<object>} logData Mảng các đối tượng {maPt, ngayGhiNhan, chiSoGio}.
 * @returns {object} Kết quả thành công/thất bại.
 */
function submitHourLog(logData) {
    const userSession = requireManagerSession_();
    try {
        return runSheetWriteTransaction_(function() {
            clearExecCache();
            const result=submitHourLogLocked_(logData,userSession);
            if(result && result.success === false)throw new Error(result.message || 'Chưa ghi dữ liệu giờ hoạt động.');
            return result;
        });
    } catch(error) {
        if(typeof QLBT_RECOVERY_WRITE_FAILED_ !== 'undefined' && QLBT_RECOVERY_WRITE_FAILED_)throw error;
        return {success:false,message:error.message};
    }
}

function submitHourLogLocked_(logData,userSession) {

     // LỆNH GIÁM SÁT MỚI: Kiểm tra dữ liệu đầu vào
    Logger.log(`DEBUG SUBMIT: logData received (length): ${logData ? logData.length : 'null'}`);
    if (logData && logData.length > 0) {
        Logger.log(`DEBUG SUBMIT: First item: ${JSON.stringify(logData[0])}`);
    }

    const ss = SpreadsheetApp.openById(SPREADSHEET_ID);
    const logSheet = ss.getSheetByName(SHEET_NAMES.LS_GIO_HD);
    if (!logSheet) return { success: false, message: `Sheet "${SHEET_NAMES.LS_GIO_HD}" not found.` };

    //1. Lấy dữ liệu giờ HĐ hiện tại để kiểm tra ràng buộc
    let existingLogs = getSheetDataOptimized_(SHEET_NAMES.LS_GIO_HD);
    const submittedPtList = (logData || []).map(function(log) { return String(log.maPt || '').trim(); }).filter(Boolean);
    const latestSearchDate = new Date();
    latestSearchDate.setDate(latestSearchDate.getDate() + 1);
    existingLogs = mergeHourLogsWithArchiveBaselines_(existingLogs, submittedPtList, latestSearchDate);
    const lastHourMap = {};

    // Tìm chỉ số cuối cùng đã ghi nhận cho mỗi PT
    existingLogs.sort((a, b) => new Date(b.Ngay_Ghi_Nhan).getTime() - new Date(a.Ngay_Ghi_Nhan).getTime());
    existingLogs.forEach(log => {
        const maPt = String(log.Ma_PT_Ref).trim();
        if (!lastHourMap[maPt]) {
            lastHourMap[maPt] = { chiSo: parseFloat(log.Chi_So_Moi), ngay: parseDateSafe(log.Ngay_Ghi_Nhan) };
        }
    });

    // 2. THAY ĐỔI CỐT LÕI: TÌM MÃ GỐC LỚN NHẤT VÀ KHỞI TẠO BỘ ĐẾM TUẦN TỰ
    if (!logData || logData.length === 0) { // <--- KIỂM TRA NULL/RỖNG AN TOÀN
        return { success: false, message: 'Không có dữ liệu hợp lệ để ghi nhận.' };
    }

    // THÊM RÀNG BUỘC 1: Ngày ghi nhận không được sau ngày hiện tại (Server-side)
    const today = new Date();
    today.setHours(23, 59, 59, 999); // Tính đến hết ngày hôm nay

    // Lấy ngày ghi nhận từ log đầu tiên (giả định tất cả log có cùng ngày)
    const ngayGhiNhanInput = new Date(logData[0].ngayGhiNhan);
    ngayGhiNhanInput.setHours(23, 59, 59, 999);

    if (ngayGhiNhanInput.getTime() > today.getTime()) {
        Logger.log(`Code.gs: submitHourLog - Lỗi: Ngày ghi nhận ${logData[0].ngayGhiNhan} là ngày trong tuong lai.`);
        return { success: false, message: 'Lỗi: Ngày ghi nhận chỉ số không thể là ngày trong tương lai.' };
    }
    if (ngayGhiNhanInput.getFullYear() < today.getFullYear()) {
        return { success: false, message: 'Dữ liệu giờ hoạt động của năm đã kết thúc đang ở chế độ chỉ đọc. Vui lòng dùng chức năng quản trị dữ liệu lưu trữ nếu cần hiệu chỉnh.' };
    }

    const loaiGhiNhanDauTien = String(logData[0].loaiGhiNhan).trim();
    const prefix = LSGH_HD_PREFIX_MAP[loaiGhiNhanDauTien];
    const dateString = Utilities.formatDate(new Date(), Session.getScriptTimeZone(), 'yyMMdd');
    const fullPrefix = prefix + dateString;
    const sequenceLength = 3;

    // Tìm số thứ tự lớn nhất đã tồn tại trong sheet (ví dụ: 235)
    let maxSequence = findMaxSequenceForDay(SHEET_NAMES.LS_GIO_HD, 'Ma_LSGH', fullPrefix, sequenceLength);

    // Khởi tạo bộ đếm tuần tự (ví dụ: 235)
    let currentSequence = maxSequence;

    Logger.log(`DEBUG SUBMIT: Prefix: ${fullPrefix}, Max Sequence Found: ${maxSequence}`);

    const rowsToAdd = [];
    for (const log of logData) {
        if (log.chiSoGio === null || log.chiSoGio === undefined || String(log.maPt).trim() === '' || String(log.ngayGhiNhan).trim() === '') continue;

        const maPt = String(log.maPt).trim();
        const loaiGhiNhan = String(log.loaiGhiNhan).trim();
        const chiSoMoi = parseFloat(log.chiSoGio);
        const chiSoCu = loaiGhiNhan === 'Thay mới đồng hồ giờ HD' ? parseFloat(log.chiSoCu) : null;
        const dNgn = parseDateSafe(log.ngayGhiNhan);
        const ngayGhiNhanTime = dNgn.getTime();

        if (isNaN(ngayGhiNhanTime)) {
             return { success: false, message: `Lỗi: Ngày ghi nhận [${log.ngayGhiNhan}] cho PT ${maPt} không hợp lệ.` };
        }

        const lastLog = lastHourMap[maPt];

        // RÀNG BUỘC 1: Ngày ghi nhận phải sau ngày cuối cùng
        if (lastLog && ngayGhiNhanTime < lastLog.ngay) {
             return { success: false, message: `Lỗi: Ngày ghi nhận ${log.ngayGhiNhan} cho PT ${maPt} phải sau ngày ghi nhận cuối cùng (${Utilities.formatDate(new Date(lastLog.ngay), Session.getScriptTimeZone(), 'yyyy-MM-dd')}).` };
        }

        // RÀNG BUỘC 2: Chỉ số MỚI phải lớn hơn chỉ số cuối cùng (trừ khi thay đồng hồ)
        if (lastLog && loaiGhiNhan === 'Cập nhật giờ HD định kỳ' && chiSoMoi < lastLog.chiSo) {
            return { success: false, message: `Lỗi: Chỉ số MỚI (${chiSoMoi}) cho PT ${maPt} phải lớn hơn hoặc bằng chỉ số cuối cùng (${lastLog.chiSo}).` };
        }
        if (lastLog && loaiGhiNhan === 'Cập nhật giờ HD định kỳ') {
            const limitCheck = validateHourIncreaseByDayLimit_(maPt, dNgn, chiSoMoi, lastLog);
            if (!limitCheck.valid) return { success: false, message: limitCheck.reason };
        }

        // RÀNG BUỘC 3: Chỉ số CŨ phải lớn hơn chỉ số cuối cùng (khi thay đồng hồ)
        if (lastLog && loaiGhiNhan === 'Thay mới đồng hồ giờ HD' && chiSoCu < lastLog.chiSo) {
            return { success: false, message: `Lỗi: Chỉ số CŨ (${chiSoCu}) cho PT ${maPt} phải lớn hơn chỉ số cuối cùng (${lastLog.chiSo}).` };
        }
        if (lastLog && loaiGhiNhan === 'Thay mới đồng hồ giờ HD') {
            const oldMeterLimitCheck = validateHourIncreaseByDayLimit_(maPt, dNgn, chiSoCu, lastLog);
            if (!oldMeterLimitCheck.valid) return { success: false, message: oldMeterLimitCheck.reason.replace('Chỉ số mới', 'Chỉ số cũ') };
        }

        // 3. TẠO MÃ TUẦN TỰ DUY NHẤT TRONG PHẠM VI LẦN THỰC THI
        currentSequence++;
        const nextSequence = String(currentSequence).padStart(sequenceLength, '0');
        const newMaLSGH_HD = `${fullPrefix}-${nextSequence}`;

        rowsToAdd.push({
            Ma_LSGH: newMaLSGH_HD, // SỬ DỤNG MÃ TUẦN TỰ MỚI
            Ma_PT_Ref: maPt,
            Ngay_Ghi_Nhan: dNgn,
            Chi_So_Moi: chiSoMoi,
            Loai_Ghi_Nhan: loaiGhiNhan,
            Chi_So_Cu: chiSoCu,
            Nguoi_Ghi_Nhan_Ref: userSession.maNv
        });
    }

    if (rowsToAdd.length === 0) {
        return { success: false, message: 'Không có dữ liệu hợp lệ để ghi nhận.' };
    }

    try {
        const headers = getSheetHeaders_(SHEET_NAMES.LS_GIO_HD);
        if (headers.length === 0) throw new Error("Không tìm thấy tiêu đề cột trong sheet LS_GIO_HD. Vui lòng kiểm tra cấu trúc sheet.");

        const headerIndex = {};
        headers.forEach((h, i) => { headerIndex[h] = i; });
        const lastRow = logSheet.getLastRow();
        const startStt = lastRow > 3 ? (lastRow - 2 + 1) : 1;
        const rowsValues = [];

        rowsToAdd.forEach((rowData, idx) => {
            const newRowValues = new Array(headers.length).fill('');
            if (headerIndex.STT !== undefined) newRowValues[headerIndex.STT] = startStt + idx;

            for (const key in rowData) {
                const colIndex = headerIndex[key];
                if (colIndex === undefined || colIndex === -1) continue;

                let cellValue = rowData[key];
                if (key === 'Nguoi_Ghi_Nhan_Ref') cellValue = normalizeEmployeeCodeForWrite_(cellValue);
                else if (key === 'Ma_PT_Ref') cellValue = formatAsText(cellValue);
                newRowValues[colIndex] = cellValue;
            }
            rowsValues.push(newRowValues);
        });

        prepareEmployeeCodeColumnsForWrite_(logSheet, headers, lastRow + 1, rowsValues.length);
        if (typeof markDraftSaveWriteStarted_ === 'function') markDraftSaveWriteStarted_();
        if (typeof ACTIVE_SHEET_WRITE_TRANSACTION_ !== 'undefined' && ACTIVE_SHEET_WRITE_TRANSACTION_) {
            rowsValues.forEach((row,index)=>recordTransactionAppend_(logSheet,SHEET_NAMES.LS_GIO_HD,lastRow+index+1));
        }
        logSheet.getRange(lastRow + 1, 1, rowsValues.length, headers.length).setValues(rowsValues);
        invalidateSheetCaches_(SHEET_NAMES.LS_GIO_HD);
        let adjustedMaintenancePlans = 0;
        rowsToAdd.filter(row => row.Loai_Ghi_Nhan === 'Thay mới đồng hồ giờ HD').forEach(row => {
            if (typeof adjustMaintenancePlansForMeterReplacement_ !== 'function') throw new Error('Chưa cập nhật đủ module đồng hồ và bảo dưỡng.');
            const adjusted = adjustMaintenancePlansForMeterReplacement_(
                row.Ma_PT_Ref, row.Chi_So_Cu, row.Chi_So_Moi, row.Ngay_Ghi_Nhan, row.Ma_LSGH
            );
            adjustedMaintenancePlans += Number(adjusted && adjusted.adjustedPlans) || 0;
        });
        // THÊM AUDIT LOG: TẠO (Ghi lại Mã PT và số lượng bản ghi)
        const maPtList = rowsToAdd.map(r => r.Ma_PT_Ref).join(', ');
        logAuditActionToSheet_('CREATE', SHEET_NAMES.LS_GIO_HD, `(${rowsToAdd.length} logs)`, `PTs: ${maPtList}`);

        Logger.log(`Code.gs: Successfully logged ${rowsToAdd.length} hour entries with sequential IDs.`);
        return { success: true, message: `Đã ghi nhận thành công ${rowsToAdd.length} chỉ số đồng hồ giờ.` + (adjustedMaintenancePlans ? ` Đã quy đổi ${adjustedMaintenancePlans} mốc bảo dưỡng.` : '') };
    } catch (e) {
        Logger.log(`Code.gs: Lỗi khi ghi nhận giờ HĐ: ${e.message}`);
        return { success: false, message: 'Lỗi khi ghi nhận giờ HĐ: ' + e.message };
    }
}

/**
 * Import hang loat gio hoat dong tu file CSV/Excel da duoc parse o frontend.
 * @param {Array<object>} rows Mang [{maPt, ngayGhiNhan, chiSoMoi, loaiGhiNhan, chiSoCu}]
 * @returns {object} { success, imported, skipped, errors: [{row, maPt, reason}] }
 */
function importHourLogBatch(rows, requestId) {
    var userSession = requireManagerSession_();
    var write = function() {
        try {
            return runSheetWriteTransaction_(function() {
                clearExecCache();
                return importHourLogBatchLocked_(Array.isArray(rows) ? rows.slice() : [], userSession);
            });
        } catch (error) {
            if (!(typeof QLBT_RECOVERY_WRITE_FAILED_ !== 'undefined' && QLBT_RECOVERY_WRITE_FAILED_)) error.draftRollback=true;
            throw error;
        }
    };
    if (requestId) {
        if (typeof runDraftSaveRequest_ !== 'function') throw new Error('Chưa cập nhật đủ bộ mã nhận diện lượt nhập. Chưa ghi dữ liệu.');
        return runDraftSaveRequest_('importHourLogBatch', [rows], {requestId:String(requestId)}, write);
    }
    return write();
}

function importHourLogBatchLocked_(rows, userSession) {

    // Chuan hoa ten loai: doi 'H ' -> 'HD', cat khoang trang thua
    function normalizeLoai(s) {
        return String(s||'').trim()
            .replace(/H /g, 'HD')
            .replace(/đồng hồ/gi, 'đồng hồ');
    }
    var LOAI_CAP_NHAT = 'Cập nhật giờ HD định kỳ';
    var LOAI_THAY_DH  = 'Thay mới đồng hồ giờ HD';
    var VALID_LOAI_NORM = [normalizeLoai(LOAI_CAP_NHAT), normalizeLoai(LOAI_THAY_DH)];
    var tz = Session.getScriptTimeZone();

    // Lay danh sach Ma_PT hop le
    var dmPt = getCachedSheetData_(SHEET_NAMES.DM_PT);
    var validPtSet = {};
    dmPt.forEach(function(pt) { validPtSet[String(pt.Ma_PT || '').trim()] = true; });

    // Lay log cuoi cung cua toan bo PT (1 lan doc sheet)
    var existingLogs = getSheetDataOptimized_(SHEET_NAMES.LS_GIO_HD);
    var importPtList = (rows || []).map(function(row) { return String(row.maPt || '').trim(); }).filter(Boolean);
    var currentYearStart = new Date(new Date().getFullYear(), 0, 1, 0, 0, 0, 0);
    existingLogs = mergeHourLogsWithArchiveBaselines_(existingLogs, importPtList, currentYearStart);
    var lastHourMap = {};
    for (var i = existingLogs.length - 1; i >= 0; i--) {
        var lg = existingLogs[i];
        var mp = String(lg.Ma_PT_Ref || '').trim();
        if (!lastHourMap[mp]) {
            var ngay = lg.Ngay_Ghi_Nhan instanceof Date ? lg.Ngay_Ghi_Nhan : new Date(lg.Ngay_Ghi_Nhan);
            lastHourMap[mp] = { chiSo: parseFloat(lg.Chi_So_Moi) || 0, ngay: ngay.getTime() };
        }
    }

    var today = new Date(); today.setHours(23, 59, 59, 999);
    var rowsToAdd = [];
    var errors = [];
    var skipped = 0;

    // Build existingLogsByPt: map Ma_PT -> [{ts, chiSo}] tu sheet hien co
    var existingLogsByPt = {};
    existingLogs.forEach(function(lg) {
        var mp = String(lg.Ma_PT_Ref || '').trim();
        if (!existingLogsByPt[mp]) existingLogsByPt[mp] = [];
        var ts = lg.Ngay_Ghi_Nhan instanceof Date ? lg.Ngay_Ghi_Nhan.getTime() : new Date(lg.Ngay_Ghi_Nhan).getTime();
        existingLogsByPt[mp].push({ ts: ts, chiSo: parseFloat(lg.Chi_So_Moi), loai:lg.Loai_Ghi_Nhan, chiSoCu:lg.Chi_So_Cu });
    });
    // batchLogsByPt: theo doi cac dong da duoc accept trong batch nay
    var batchLogsByPt = {};

    // Prefix & sequence
    var dateStr = Utilities.formatDate(new Date(), tz, 'yyMMdd');
    var maxSeq = findMaxSequenceForDay(SHEET_NAMES.LS_GIO_HD, 'Ma_LSGH', 'GHD' + dateStr, 3);

    // Sap xep theo ngay tang dan truoc khi xu ly
    rows.sort(function(a, b) {
        return new Date(a.ngayGhiNhan).getTime() - new Date(b.ngayGhiNhan).getTime();
    });

    for (var idx = 0; idx < rows.length; idx++) {
        var r = rows[idx];
        var rowNum = idx + 2; // row 1 = header
        var maPt = String(r.maPt || '').trim();
        var loaiRaw  = String(r.loaiGhiNhan || LOAI_CAP_NHAT).trim();
        var loai     = normalizeLoai(loaiRaw);  // chuan hoa truoc khi so sanh
        // Phuc hoi ten chuan he thong tu gia tri da chuan hoa
        if (loai === normalizeLoai(LOAI_CAP_NHAT)) loai = LOAI_CAP_NHAT;
        if (loai === normalizeLoai(LOAI_THAY_DH))  loai = LOAI_THAY_DH;
        var chiSoMoi = parseFloat(r.chiSoMoi);
        var chiSoCu = r.chiSoCu !== undefined && r.chiSoCu !== '' ? parseFloat(r.chiSoCu) : null;

        // --- Validate ---
        if (!maPt) { errors.push({ row: rowNum, maPt: maPt, reason: 'Mã PT trống.' }); continue; }
        if (!validPtSet[maPt]) { errors.push({ row: rowNum, maPt: maPt, reason: 'Ma_PT "' + maPt + '" không tồn tại trong DM_PT.' }); continue; }
        if (!r.ngayGhiNhan) { errors.push({ row: rowNum, maPt: maPt, reason: 'Ngày Ghi Nhận trống.' }); continue; }

        var ngayDate = parseDateSafe(r.ngayGhiNhan);
        if (isNaN(ngayDate.getTime())) { errors.push({ row: rowNum, maPt: maPt, reason: 'Ngay_Ghi_Nhan "' + r.ngayGhiNhan + '" không hợp lệ.' }); continue; }
        ngayDate.setHours(12, 0, 0, 0);

        if (ngayDate.getTime() > today.getTime()) { errors.push({ row: rowNum, maPt: maPt, reason: 'Ngày ghi nhận không được là ngày tương lai.' }); continue; }
        if (ngayDate.getFullYear() < today.getFullYear()) {
            errors.push({ row: rowNum, maPt: maPt, reason: 'Dữ liệu của năm đã kết thúc đang ở chế độ chỉ đọc; không import vào sheet hiện hành.' });
            continue;
        }
        if (isNaN(chiSoMoi) || chiSoMoi < 0) { errors.push({ row: rowNum, maPt: maPt, reason: 'Chi_So_Moi "' + r.chiSoMoi + '" không hợp lệ.' }); continue; }
        if (VALID_LOAI_NORM.indexOf(normalizeLoai(loai)) === -1) {
            errors.push({ row: rowNum, maPt: maPt, reason: 'Loại Ghi Nhận "' + loaiRaw + '" không hợp lệ. Chỉ được dùng: "' + LOAI_CAP_NHAT + '" hoặc "' + LOAI_THAY_DH + '"' });
            continue;
        }

        // Lay tat ca ban ghi hien co + batch da xu ly cua PT nay
        // -> Tim ban ghi lien truoc (precede) theo thoi gian
        var allPtLogs = (existingLogsByPt[maPt] || []).concat(batchLogsByPt[maPt] || []);
        allPtLogs.sort(function(a,b){ return a.ts - b.ts; });

        // Kiem tra trung ngay (cung PT cung ngay)
        var ngayStr = Utilities.formatDate(ngayDate, tz, 'yyyy-MM-dd');
        var duplicate = allPtLogs.some(function(lg) {
            return Utilities.formatDate(lg.ts instanceof Date ? lg.ts : new Date(lg.ts), tz, 'yyyy-MM-dd') === ngayStr;
        });
        if (duplicate) {
            errors.push({ row: rowNum, maPt: maPt, reason: 'PT ' + maPt + ' d  c  dữ liệu ng y ' + Utilities.formatDate(ngayDate, tz, 'dd/MM/yyyy') + '. Bỏ qua để tránh trùng lặp.' });
            continue;
        }

        // Tim ban ghi lien truoc va lien sau theo thoi gian
        var prevLog = null, nextLog = null;
        for (var li = 0; li < allPtLogs.length; li++) {
            var lgTs = allPtLogs[li].ts instanceof Date ? allPtLogs[li].ts.getTime() : allPtLogs[li].ts;
            if (lgTs < ngayDate.getTime()) prevLog = allPtLogs[li];
            if (lgTs > ngayDate.getTime() && !nextLog) nextLog = allPtLogs[li];
        }

        // Validate chi so voi ban ghi truoc
        if (prevLog && loai === 'Cập nhật giờ HD định kỳ' && chiSoMoi < prevLog.chiSo) {
            errors.push({ row: rowNum, maPt: maPt, reason: 'Chỉ số mới (' + chiSoMoi + ') phải ≥ bản ghi trước ' + Utilities.formatDate(new Date(prevLog.ts), tz, 'dd/MM/yyyy') + ' (' + prevLog.chiSo + ').' });
            continue;
        }
        if (prevLog && loai === 'Cập nhật giờ HD định kỳ') {
            var importLimitCheck = validateHourIncreaseByDayLimit_(maPt, ngayDate, chiSoMoi, { chiSo: prevLog.chiSo, ngay: new Date(prevLog.ts) });
            if (!importLimitCheck.valid) {
                errors.push({ row: rowNum, maPt: maPt, reason: importLimitCheck.reason });
                continue;
            }
        }
        // Validate chi so voi ban ghi sau (neu co)
        var nextComparison = nextLog ? parseFloat(nextLog.loai === LOAI_THAY_DH ? nextLog.chiSoCu : nextLog.chiSo) : null;
        if (nextLog && (!Number.isFinite(nextComparison) || chiSoMoi > nextComparison)) {
            errors.push({ row: rowNum, maPt: maPt, reason: 'Chỉ số mới (' + chiSoMoi + ') phải ≤ chỉ số nối của bản ghi sau ' + Utilities.formatDate(new Date(nextLog.ts), tz, 'dd/MM/yyyy') + ' (' + nextComparison + ').' });
            continue;
        }
        if (nextLog) {
            var nextLimitCheck=validateHourIncreaseByDayLimit_(maPt,new Date(nextLog.ts),nextComparison,{ngay:ngayDate,chiSo:chiSoMoi});
            if(!nextLimitCheck.valid){errors.push({row:rowNum,maPt:maPt,reason:'Mốc tiếp theo không còn hợp lệ: '+nextLimitCheck.reason});continue;}
        }
        if (prevLog && loai === 'Thay mới đồng hồ giờ HD' && (chiSoCu === null || chiSoCu < prevLog.chiSo)) {
            errors.push({ row: rowNum, maPt: maPt, reason: 'Chỉ số cũ (' + chiSoCu + ') phải ≥ bản ghi trước (' + prevLog.chiSo + ').' });
            continue;
        }
        if (prevLog && loai === 'Thay mới đồng hồ giờ HD') {
            var oldMeterImportLimitCheck = validateHourIncreaseByDayLimit_(maPt, ngayDate, chiSoCu, { chiSo: prevLog.chiSo, ngay: new Date(prevLog.ts) });
            if (!oldMeterImportLimitCheck.valid) {
                errors.push({ row: rowNum, maPt: maPt, reason: oldMeterImportLimitCheck.reason.replace('Chỉ số mới', 'Chỉ số cũ') });
                continue;
            }
        }

        // Tao ma
        maxSeq++;
        var maLsgh = 'GHD' + dateStr + '-' + String(maxSeq).padStart(3, '0');

        rowsToAdd.push({
            Ma_LSGH: maLsgh,
            Ma_PT_Ref: maPt,
            Ngay_Ghi_Nhan: ngayDate,
            Chi_So_Moi: chiSoMoi,
            Loai_Ghi_Nhan: loai,
            Chi_So_Cu: chiSoCu,
            Nguoi_Ghi_Nhan_Ref: userSession.maNv
        });

        // Cap nhat batchLogsByPt de validate cac dong tiep theo trong batch
        if (!batchLogsByPt[maPt]) batchLogsByPt[maPt] = [];
        batchLogsByPt[maPt].push({ ts: ngayDate.getTime(), chiSo: chiSoMoi, loai:loai, chiSoCu:chiSoCu });
    }

    if (rowsToAdd.length === 0) {
        return { success: false, imported: 0, skipped: skipped, errors: errors, message: 'Không có dòng nào hợp lệ để import.' };
    }

    // Ghi vao sheet
    var ss = SpreadsheetApp.openById(SPREADSHEET_ID);
    var logSheet = ss.getSheetByName(SHEET_NAMES.LS_GIO_HD);
    if (!logSheet) return { success: false, imported: 0, skipped: 0, errors: [{ row: 0, reason: 'Không tìm thấy sheet LS_GIO_HD.' }] };

    var headers = getSheetHeaders_(SHEET_NAMES.LS_GIO_HD);
    var headerIndex = {};
    headers.forEach(function(h, i) { headerIndex[h] = i; });
    var lastRow = logSheet.getLastRow();
    var startStt = lastRow > 3 ? lastRow - 2 + 1 : 1;
    var rowsValues = [];
    rowsToAdd.forEach(function(rowData, idx) {
        var newRow = new Array(headers.length).fill('');
        if (headerIndex.STT !== undefined) newRow[headerIndex.STT] = startStt + idx;
        for (var key in rowData) {
            var ci = headerIndex[key];
            if (ci === undefined || ci === -1) continue;
            var val = rowData[key];
            if (key === 'Nguoi_Ghi_Nhan_Ref') val = normalizeEmployeeCodeForWrite_(val);
            else if (key === 'Ma_PT_Ref') val = formatAsText(val);
            newRow[ci] = val;
        }
        rowsValues.push(newRow);
    });
    prepareEmployeeCodeColumnsForWrite_(logSheet, headers, lastRow + 1, rowsValues.length);
    if (typeof markDraftSaveWriteStarted_ === 'function') markDraftSaveWriteStarted_();
    if (typeof ACTIVE_SHEET_WRITE_TRANSACTION_ !== 'undefined' && ACTIVE_SHEET_WRITE_TRANSACTION_) {
        rowsValues.forEach(function(row, index) { recordTransactionAppend_(logSheet, SHEET_NAMES.LS_GIO_HD, lastRow + index + 1); });
    }
    logSheet.getRange(lastRow + 1, 1, rowsValues.length, headers.length).setValues(rowsValues);
    invalidateSheetCaches_(SHEET_NAMES.LS_GIO_HD);

    var adjustedMaintenancePlans = 0;
    rowsToAdd.filter(function(row) { return row.Loai_Ghi_Nhan === LOAI_THAY_DH; }).forEach(function(row) {
        if (typeof adjustMaintenancePlansForMeterReplacement_ !== 'function') throw new Error('Chưa cập nhật đủ module đồng hồ và bảo dưỡng.');
        var adjusted = adjustMaintenancePlansForMeterReplacement_(
            row.Ma_PT_Ref, row.Chi_So_Cu, row.Chi_So_Moi, row.Ngay_Ghi_Nhan, row.Ma_LSGH
        );
        adjustedMaintenancePlans += Number(adjusted && adjusted.adjustedPlans) || 0;
    });

    logAuditActionToSheet_('IMPORT', SHEET_NAMES.LS_GIO_HD, '(' + rowsToAdd.length + ' logs)', 'Import hàng loạt bởi ' + userSession.maNv);

    return {
        success: true,
        imported: rowsToAdd.length,
        skipped: skipped,
        errors: errors,
        message: 'Import thành công ' + rowsToAdd.length + ' dòng.' +
            (adjustedMaintenancePlans ? ' Đã quy đổi ' + adjustedMaintenancePlans + ' mốc bảo dưỡng.' : '') +
            (errors.length > 0 ? ' Có ' + errors.length + ' dòng lỗi.' : '')
    };
}

// ================================================================
// importEquipmentBatch — Import hang loat Phuong tien (DM_PT)
// Chi them moi. Neu Ma_PT ton tai -> bao loi, bo qua.
// @param {Array} rows [{maPt, tenPt, nhomPt, model, soSeri, namSx, trangThai}]
// ================================================================
function importEquipmentBatch(rows) {
    var userSession = getCurrentUserSession();
    if (!userSession.isLoggedIn || userSession.role !== ROLE_MANAGER)
        throw new Error('Bạn cần là Quản lý để thực hiện chức năng này.');
    assertMasterDataWriteReady_([SHEET_NAMES.DM_PT]);

    rows = Array.isArray(rows) ? rows : [];
    var imported = 0, errors = [];
    try {
      runSheetWriteTransaction_(function() {
        var existSet = {};
        getSheetDataOptimized_(SHEET_NAMES.DM_PT).forEach(function(pt) { existSet[String(pt.Ma_PT||'').trim()] = true; });
        var rowsToAdd = [];
        for (var i = 0; i < rows.length; i++) {
            var r = rows[i] || {}, rowNum = i + 2;
            var maPt = String(r.maPt||'').trim();
            if (!maPt)       { errors.push({ row:rowNum, ma:maPt, reason:'Mã PT trống.' }); continue; }
            if (maPt.length > 10) { errors.push({ row:rowNum, ma:maPt, reason:'Mã PT vượt 10 ký tự.' }); continue; }
            if (!r.tenPt)    { errors.push({ row:rowNum, ma:maPt, reason:'Tên PT trống.' }); continue; }
            if (!r.nhomPt)   { errors.push({ row:rowNum, ma:maPt, reason:'Nhóm PT trống.' }); continue; }
            if (typeof assertEquipmentGroupSelectable_ === 'function') { try { r.nhomPt = assertEquipmentGroupSelectable_(r.nhomPt); } catch(e) { errors.push({row:rowNum, ma:maPt, reason:e.message}); continue; } }
            if (!r.trangThai){ errors.push({ row:rowNum, ma:maPt, reason:'Trạng thái trống.' }); continue; }
            if (existSet[maPt]) { errors.push({ row:rowNum, ma:maPt, reason:'Mã PT "'+maPt+'" đã tồn tại, bỏ qua.' }); continue; }
            const validation = validateEquipmentInput_({Ten_PT:r.tenPt, Nhom_PT:r.nhomPt, Trang_thai:r.trangThai, Nam_SX:r.namSx, Nam_Su_Dung:r.namSd});
            if (validation) { errors.push({row:rowNum, ma:maPt, reason:validation}); continue; }

            rowsToAdd.push({
                Ma_PT: maPt,
                Ten_PT: String(r.tenPt||'').trim(),
                Nhom_PT: String(r.nhomPt||'').trim(),
                Model: String(r.model||'').trim(),
                So_Seri: String(r.soSeri||'').trim(),
                Nam_SX: r.namSx ? parseInt(r.namSx) : '',
                Nam_Su_Dung: r.namSd ? parseInt(r.namSd) : '',
                Trang_thai: String(r.trangThai||'Hoạt động').trim(),
                Trang_thai_Truoc_SC: ''
            });
            existSet[maPt] = true;
        }
        if (rowsToAdd.length > 0) {
          appendRowsToSheet_(SHEET_NAMES.DM_PT, rowsToAdd);
          imported = rowsToAdd.length;
          var equipmentCodes = rowsToAdd.map(function(item) { return item.Ma_PT; });
          logAuditActionToSheet_('IMPORT', SHEET_NAMES.DM_PT, imported + ' PT',
            'Ghi lô bởi ' + userSession.maNv + ': ' + equipmentCodes.slice(0, 50).join(', ')
              + (equipmentCodes.length > 50 ? ' ... và ' + (equipmentCodes.length - 50) + ' mã khác' : ''));
        }
      });
    } catch(e) {
      imported = 0;
      errors.push({ row:0, ma:'', reason:'Không ghi dữ liệu vì giao dịch bị hoàn tác: ' + e.message });
    }
    return { success: imported > 0, imported:imported, errors:errors,
             message: 'Import ' + imported + ' phương tiện thành công. Hãy kiểm tra thiết lập Checklist và khai báo đặc tính cho các PT mới.' + (errors.length?' Có '+errors.length+' dòng lỗi.':'') };
}

// ================================================================
// importStaffBatch — Import hang loat Nhan vien (DM_NV)
// @param {Array} rows [{maNv, tenNv, vaiTro, chucDanh}]
// ================================================================
function importStaffBatch(rows) {
    var userSession = getCurrentUserSession();
    if (!userSession.isLoggedIn || userSession.role !== ROLE_MANAGER)
        throw new Error('Bạn cần là Quản lý để thực hiện chức năng này.');
    assertMasterDataWriteReady_([SHEET_NAMES.DM_NV]);

    rows = Array.isArray(rows) ? rows : [];
    var VALID_VAI_TRO = [ROLE_MANAGER, ROLE_OPERATOR, 'Vận hành'];
    var imported = 0, errors = [];
    try {
      runSheetWriteTransaction_(function() {
        var existSet = {};
        getSheetDataOptimized_(SHEET_NAMES.DM_NV).forEach(function(nv){ existSet[String(nv.Ma_NV||'').trim()] = true; });
        var rowsToAdd = [];
        for (var i = 0; i < rows.length; i++) {
            var r = rows[i] || {}, rowNum = i + 2;
            var maNv = String(r.maNv||'').trim();
            if (!maNv)       { errors.push({ row:rowNum, ma:maNv, reason:'Mã NV trống.' }); continue; }
            if (maNv.length > 10) { errors.push({ row:rowNum, ma:maNv, reason:'Mã NV vượt 10 ký tự.' }); continue; }
            if (!r.tenNv)    { errors.push({ row:rowNum, ma:maNv, reason:'Tên NV trống.' }); continue; }
            if (!r.vaiTro || VALID_VAI_TRO.indexOf(String(r.vaiTro).trim()) === -1)
                { errors.push({ row:rowNum, ma:maNv, reason:'Vai trò phải là Quản lý, Điều khiển hoặc Vận hành.' }); continue; }
            if (existSet[maNv]) { errors.push({ row:rowNum, ma:maNv, reason:'Mã NV "'+maNv+'" đã tồn tại, bỏ qua.' }); continue; }
            const validation = validateStaffInput_({Ten_NV:r.tenNv, Vai_Tro:r.vaiTro, Trang_Thai:r.trangThai || STAFF_STATUS_ACTIVE});
            if (validation) { errors.push({row:rowNum, ma:maNv, reason:validation}); continue; }

            rowsToAdd.push({
                Ma_NV: maNv,
                Ten_NV: String(r.tenNv||'').trim(),
                Vai_Tro: String(r.vaiTro||'').trim(),
                Chuc_Danh: String(r.chucDanh||'').trim(),
                Trang_Thai: String(r.trangThai || STAFF_STATUS_ACTIVE).trim()
            });
            existSet[maNv] = true;
        }
        if (rowsToAdd.length > 0) {
          appendRowsToSheet_(SHEET_NAMES.DM_NV, rowsToAdd);
          imported = rowsToAdd.length;
          var staffCodes = rowsToAdd.map(function(item) { return item.Ma_NV; });
          logAuditActionToSheet_('IMPORT', SHEET_NAMES.DM_NV, imported + ' NV',
            'Ghi lô bởi ' + userSession.maNv + ': ' + staffCodes.slice(0, 50).join(', ')
              + (staffCodes.length > 50 ? ' ... và ' + (staffCodes.length - 50) + ' mã khác' : ''));
        }
      });
    } catch(e) {
      imported = 0;
      errors.push({ row:0, ma:'', reason:'Không ghi dữ liệu vì giao dịch bị hoàn tác: ' + e.message });
    }
    return { success: imported > 0, imported:imported, errors:errors,
             message: 'Import ' + imported + ' nhân viên thành công.' + (errors.length?' Có '+errors.length+' dùng lại.':'') };
}

// ================================================================
// importDamageTypeBatch — Import hang loat Ma Hu hong (DM_HU_HONG)
// @param {Array} rows [{maHh, nhomHh, tenHh, moTaChiTiet}]
// ================================================================
function importDamageTypeBatch(rows) {
    var userSession = getCurrentUserSession();
    if (!userSession.isLoggedIn || userSession.role !== ROLE_MANAGER)
        throw new Error('Bạn cần là Quản lý để thực hiện chức năng này.');

    var imported = 0, errors = [];
    try {
      runSheetWriteTransaction_(function() {
        var existSet = {};
        getSheetDataOptimized_(SHEET_NAMES.DM_HU_HONG).forEach(function(hh){ existSet[String(hh.Ma_HH||'').trim()] = true; });
        var rowsToAdd = [];
        for (var i = 0; i < rows.length; i++) {
            var r = rows[i] || {}, rowNum = i + 2;
            var maHh = String(r.maHh||'').trim();
            if (!maHh)   { errors.push({ row:rowNum, ma:maHh, reason:'Mã HH trống.' }); continue; }
            if (!r.nhomHh){ errors.push({ row:rowNum, ma:maHh, reason:'Nhóm HH trống.' }); continue; }
            if (!r.tenHh) { errors.push({ row:rowNum, ma:maHh, reason:'Tên HH trống.' }); continue; }
            if (existSet[maHh]) { errors.push({ row:rowNum, ma:maHh, reason:'Mã HH "'+maHh+'" đã tồn tại, bỏ qua.' }); continue; }

            rowsToAdd.push({
                Ma_HH: maHh,
                Nhom_HH: String(r.nhomHh||'').trim(),
                Ten_HH: String(r.tenHh||'').trim(),
                Mo_Ta_Chi_Tiet: String(r.moTaChiTiet||'').trim()
            });
            existSet[maHh] = true;
        }
        if (rowsToAdd.length > 0) {
          appendRowsToSheet_(SHEET_NAMES.DM_HU_HONG, rowsToAdd);
          imported = rowsToAdd.length;
          var damageCodes = rowsToAdd.map(function(item) { return item.Ma_HH; });
          logAuditActionToSheet_('IMPORT', SHEET_NAMES.DM_HU_HONG, imported + ' mã HH',
            'Ghi lô bởi ' + userSession.maNv + ': ' + damageCodes.slice(0, 50).join(', ')
              + (damageCodes.length > 50 ? ' ... và ' + (damageCodes.length - 50) + ' mã khác' : ''));
        }
      });
    } catch(e) {
      imported = 0;
      errors.push({ row:0, ma:'', reason:'Không ghi dữ liệu vì giao dịch bị hoàn tác: ' + e.message });
    }
    return { success: imported > 0, imported:imported, errors:errors,
             message: 'Import ' + imported + ' mã hư hỏng thành công.' + (errors.length?' Có '+errors.length+' dùng lại.':'') };
}

// ================================================================
// importAssignmentBatch — Import hang loat Phan cong PT (PHAN_CONG_PT)
// @param {Array} rows [{maNvRef, maPtRef}]
// Ma_PC va Ngay_Phan_Cong duoc tao tu dong.
// ================================================================
function importAssignmentBatch(rows) {
    var userSession = getCurrentUserSession();
    if (!userSession.isLoggedIn || userSession.role !== ROLE_MANAGER)
        throw new Error('Bạn cần là Quản lý để thực hiện chức năng này.');
    assertMasterDataWriteReady_([SHEET_NAMES.DM_NV, SHEET_NAMES.DM_PT, SHEET_NAMES.PHAN_CONG_PT]);

    return assignmentImportRows_(rows, userSession);
}

/**
 * Lấy chỉ số đồng hồ giờ cuối cùng đã ghi nhận cho một danh sách PT.
 * @param {Array<string>} maPtList Mảng các Mã PT.
 * @returns {object} Map { Ma_PT: { chiSo: 123, ngay: 'YYYY-MM-DD' }, ... }
 */
function getLastHourLog(maPtList) {
    requireManagerSession_();
    const ptSet = new Set((maPtList || []).map(m => String(m || '').trim()).filter(Boolean));
    if (ptSet.size === 0) return {};

    const currentYear = new Date().getFullYear();
    const versionSheets = [SHEET_NAMES.LS_GIO_HD];
    for (let year = currentYear - 1; year >= currentYear - 5; year--) {
        versionSheets.push(`${SHEET_NAMES.LS_GIO_HD}_${year}`);
    }
    const versionToken = (typeof getSheetVersionToken_ === 'function')
        ? getSheetVersionToken_(versionSheets)
        : '0';
    const cacheKey = `last_hour_map_${versionToken}`;
    let fullLatestMap = EXEC_DATA_CACHE[cacheKey];

    if (!fullLatestMap) {
        const scriptCache = CacheService.getScriptCache();
        const raw = scriptCache.get(cacheKey);
        if (raw) {
            try {
                fullLatestMap = JSON.parse(raw);
            } catch (e1) {
                fullLatestMap = null;
            }
        }
    }

    if (!fullLatestMap) {
        let existingLogs = getCachedSheetData_(SHEET_NAMES.LS_GIO_HD);
        const latestSearchDate = new Date();
        latestSearchDate.setDate(latestSearchDate.getDate() + 1);
        existingLogs = mergeHourLogsWithArchiveBaselines_(existingLogs, Array.from(ptSet), latestSearchDate);
        fullLatestMap = {};
        for (let i = existingLogs.length - 1; i >= 0; i--) {
            const log = existingLogs[i];
            const maPt = String(log.Ma_PT_Ref || '').trim();
            if (!maPt || fullLatestMap[maPt]) continue;
            fullLatestMap[maPt] = {
                chiSo: parseFloat(log.Chi_So_Moi) || 0,
                ngay: log.Ngay_Ghi_Nhan instanceof Date
                    ? Utilities.formatDate(log.Ngay_Ghi_Nhan, Session.getScriptTimeZone(), "yyyy-MM-dd'T'HH:mm:ss")
                    : String(log.Ngay_Ghi_Nhan || '').trim()
            };
        }
        EXEC_DATA_CACHE[cacheKey] = fullLatestMap;
        try {
            CacheService.getScriptCache().put(cacheKey, JSON.stringify(fullLatestMap), 180);
        } catch (e2) {}
    }

    const lastHourMap = {};
    ptSet.forEach(maPt => {
        if (fullLatestMap[maPt]) {
            lastHourMap[maPt] = fullLatestMap[maPt];
        }
    });
    return lastHourMap;
}
// --- THÊM HÀM HỖ TRỢ LẤY GIỜ HĐ (getHourLogForPeriod) TRONG Code.gs ---
/**
 * Nhóm các log giờ hoạt động theo Mã PT và sắp xếp theo thời gian.
 * @param {Array<object>} allHourLogs Danh sách toàn bộ log.
 * @returns {object} Map { Ma_PT: [logs...] }
 */
function groupHourLogsByPt(allHourLogs) {
    const grouped = {};
    for (const log of allHourLogs) {
        const maPt = String(log.Ma_PT_Ref).trim();
        if (!maPt) continue;
        if (!grouped[maPt]) grouped[maPt] = [];

        // Tránh tạo object Date mới quá nhiều lần nếu đã có Ngay_Ghi_Nhan_Time từ bước trước (cache)
        const existingMs = log.Ngay_Ghi_Nhan_Time;
        const timeMs = (typeof existingMs === 'number' && !isNaN(existingMs))
            ? existingMs
            : getReportRowDateMs_(log, 'Ngay_Ghi_Nhan');
        if (!(typeof existingMs === 'number' && !isNaN(existingMs))) {
            log.Ngay_Ghi_Nhan_Time = timeMs;
        }
        grouped[maPt].push(log);
    }
    // Sắp xếp từng nhóm (N nhóm nhỏ sort nhanh hơn 1 mảng cực lớn)
    for (const maPt in grouped) {
        grouped[maPt].sort((a, b) => a.Ngay_Ghi_Nhan_Time - b.Ngay_Ghi_Nhan_Time);
    }
    return grouped;
}

/**
 * Lấy tổng giờ hoạt động cho một PT trong một khoảng thời gian, xử lý sự kiện thay đồng hồ.
 * @param {string} maPt Mã PT.
 * @param {Date} startDate Ngày BĐ tính toán (ví dụ: 2025-10-01).
 * @param {Date} endDate Ngày KT tính toán (ví dụ: 2025-11-01).
 * @param {Array<object>} ptLogs Danh sách log ĐÃ ĐƯỢC LỌC cho PT này (từ groupHourLogsByPt).
 * @returns {object} Kết quả giờ, trạng thái mốc biên và thông tin thay đồng hồ.
 */
function getHourLogForPeriod(maPt, startDate, endDate, ptLogs, options) {
    const opts = options || {};
    const includeCalculationLogs = opts.includeCalculationLogs === true;
    const emptyResult_ = function(status, warning, extra) {
        return Object.assign({
            hours: 0,
            diagnosticHours: 0,
            warning: warning,
            startLog: null,
            endLog: null,
            hasMeterChange: false,
            isValid: false,
            isPartialCurrentDay: false,
            usedStartFallback: false,
            usedEndFallback: false,
            meterChangeDates: [],
            dataStatus: status,
            invalidSegments: [],
            calculationLogs: includeCalculationLogs ? [] : null
        }, extra || {});
    };

    const reportStartDay = parseDateSafe(startDate);
    const reportEndDay = parseDateSafe(endDate);
    if (isNaN(reportStartDay.getTime()) || isNaN(reportEndDay.getTime())) {
        return emptyResult_('INVALID_REPORT_RANGE', `PT ${maPt}: Khoảng ngày báo cáo không hợp lệ.`);
    }
    reportStartDay.setHours(0, 0, 0, 0);
    reportEndDay.setHours(0, 0, 0, 0);
    if (reportStartDay.getTime() > reportEndDay.getTime()) {
        return emptyResult_('INVALID_REPORT_RANGE', `PT ${maPt}: Ngày bắt đầu không được sau ngày kết thúc.`);
    }

    // LS_GIO_HD lưu chỉ số chốt lớn nhất theo ngày. Kỳ A-B vì thế
    // dùng chốt ngày A-1 làm số dư đầu kỳ và chốt ngày B làm mốc cuối.
    const expectedStartCloseDay = new Date(reportStartDay);
    expectedStartCloseDay.setDate(expectedStartCloseDay.getDate() - 1);
    const expectedStartCloseEnd = new Date(expectedStartCloseDay);
    expectedStartCloseEnd.setHours(23, 59, 59, 999);
    const reportEndDate = new Date(reportEndDay);
    reportEndDate.setHours(23, 59, 59, 999);

    const sameLocalDay_ = function(value, expectedDay) {
        const d = value instanceof Date ? value : parseDateSafe(value);
        return !isNaN(d.getTime()) &&
            d.getFullYear() === expectedDay.getFullYear() &&
            d.getMonth() === expectedDay.getMonth() &&
            d.getDate() === expectedDay.getDate();
    };
    const formatDay_ = function(day) {
        return Utilities.formatDate(day, Session.getScriptTimeZone(), 'dd/MM/yyyy');
    };
    const formatDateTime_ = function(value) {
        const date = value instanceof Date ? value : parseDateSafe(value);
        return Utilities.formatDate(date, Session.getScriptTimeZone(), 'dd/MM/yyyy HH:mm');
    };

    // Nếu ptLogs không tồn tại hoặc rỗng, trả về trạng thái thiếu dữ liệu.
    if (!ptLogs || ptLogs.length === 0) {
        return emptyResult_('MISSING_HOUR_LOGS', `PT ${maPt}: Chưa có dữ liệu đồng hồ giờ để tính trong kỳ báo cáo.`);
    }
    const reportStartDateMs = expectedStartCloseEnd.getTime();
    const reportEndDateMs = reportEndDate.getTime();

    // 1. Tìm hai mốc biên theo ngày chốt Checklist.
    const findLastIndexLeq_ = (arr, targetMs) => {
        let lo = 0;
        let hi = arr.length - 1;
        let ans = -1;
        while (lo <= hi) {
            const mid = (lo + hi) >> 1;
            const midVal = arr[mid].Ngay_Ghi_Nhan_Time;
            if (midVal <= targetMs) {
                ans = mid;
                lo = mid + 1;
            } else {
                hi = mid - 1;
            }
        }
        return ans;
    };

    let startIdx = findLastIndexLeq_(ptLogs, reportStartDateMs);
    let startLog = startIdx >= 0 ? ptLogs[startIdx] : null;
    const endIdx = findLastIndexLeq_(ptLogs, reportEndDateMs);
    const endLog = endIdx >= 0 ? ptLogs[endIdx] : null;

    if (!startLog) {
        return emptyResult_(
            'MISSING_START_CLOSE',
            `PT ${maPt}: Thiếu chốt đầu kỳ ngày ${formatDay_(expectedStartCloseDay)}.`,
            { startLog: startLog, endLog: endLog }
        );
    }
    if (!endLog) {
        return emptyResult_(
            'MISSING_END_CLOSE',
            `PT ${maPt}: Thiếu chốt cuối kỳ ngày ${formatDay_(reportEndDay)}.`,
            { startLog: startLog, endLog: endLog }
        );
    }
    const usedStartFallback = !sameLocalDay_(startLog.Ngay_Ghi_Nhan, expectedStartCloseDay);
    const usedEndFallback = !sameLocalDay_(endLog.Ngay_Ghi_Nhan, reportEndDay);
    if (endLog.Ngay_Ghi_Nhan_Time <= startLog.Ngay_Ghi_Nhan_Time) {
        return emptyResult_(
            'INSUFFICIENT_HOUR_LOGS',
            `PT ${maPt}: Hai mốc chốt không đủ thứ tự thời gian để tính.`,
            { startLog: startLog, endLog: endLog }
        );
    }
    const boundaryWarnings = [];
    if (usedStartFallback) {
        boundaryWarnings.push(`Thiếu mốc đầu ${formatDay_(expectedStartCloseDay)}; dùng mốc ${formatDateTime_(startLog.Ngay_Ghi_Nhan)}.`);
    }
    if (usedEndFallback) {
        boundaryWarnings.push(`Thiếu mốc cuối ${formatDay_(reportEndDay)}; dùng mốc ${formatDateTime_(endLog.Ngay_Ghi_Nhan)}.`);
    }
    // 3. Lọc các sự kiện xảy ra giữa Mốc BĐ và Mốc KT
    // Lấy tất cả các log từ startLog đến endLog (bao gồm cả startLog và endLog)
    const safeStartIdx = Math.max(0, startIdx);
    const calculationLogs = ptLogs.slice(safeStartIdx, endIdx + 1);

    // 4. Tính toán Giờ HĐ
    let totalHours = 0;
    let hasMeterChange = false;
    const meterChangeDates = [];
    const invalidSegments = [];

    // Bắt đầu tính từ log thứ 2 (so với log thứ 1))
    for (let i = 1; i < calculationLogs.length; i++) {
        const prevLog = calculationLogs[i - 1];
        const currentLog = calculationLogs[i];

        const prevChiSoMoi = parseFloat(prevLog.Chi_So_Moi);
        const currentChiSoMoi = parseFloat(currentLog.Chi_So_Moi);
        const currentChiSoCu = parseFloat(currentLog.Chi_So_Cu);
        const loaiGhiNhan = String(currentLog.Loai_Ghi_Nhan).trim();
        if (loaiGhiNhan === 'Thay mới đồng hồ giờ HD') {
            hasMeterChange = true;
            const meterDate = formatDay_(parseDateSafe(currentLog.Ngay_Ghi_Nhan));
            if (meterChangeDates.indexOf(meterDate) === -1) meterChangeDates.push(meterDate);
        }

        if (loaiGhiNhan === 'Thay mới đồng hồ giờ HD') {
            // Giờ HĐ Cũ = Chỉ số CŨ (cuối cùng) - Chỉ số MỚI (trước đó)
            if (!Number.isFinite(prevChiSoMoi) || !Number.isFinite(currentChiSoMoi) ||
                !Number.isFinite(currentChiSoCu) || currentChiSoCu < prevChiSoMoi || currentChiSoMoi < 0) {
                invalidSegments.push(currentLog);
                continue;
            }
            totalHours += currentChiSoCu - prevChiSoMoi;
        } else {
            // Giờ HĐ = Chỉ số MỚI - Chỉ số MỚI (trước đó)
            if (!Number.isFinite(prevChiSoMoi) || !Number.isFinite(currentChiSoMoi) || currentChiSoMoi < prevChiSoMoi) {
                invalidSegments.push(currentLog);
                continue;
            }
            totalHours += currentChiSoMoi - prevChiSoMoi;
        }
    }
    if (invalidSegments.length > 0) {
        return {
            hours: 0,
            diagnosticHours: totalHours,
            warning: `PT ${maPt}: Có ${invalidSegments.length} khoảng chỉ số đồng hồ thiếu hoặc giảm bất hợp lệ; vui lòng kiểm tra LS_GIO_HD.`,
            startLog: startLog,
            endLog: endLog,
            hasMeterChange: hasMeterChange,
            isValid: false,
            isPartialCurrentDay: false,
            usedStartFallback: usedStartFallback,
            usedEndFallback: usedEndFallback,
            meterChangeDates: meterChangeDates,
            dataStatus: 'INVALID_HOUR_SEQUENCE',
            invalidSegments: invalidSegments,
            calculationLogs: includeCalculationLogs ? calculationLogs : null
        };
    }
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const isPartialCurrentDay = reportEndDay.getTime() === today.getTime();
    return {
        hours: totalHours,
        diagnosticHours: totalHours,
        warning: boundaryWarnings.length ? `PT ${maPt}: ${boundaryWarnings.join(' ')}` : null,
        startLog: startLog,
        endLog: endLog,
        hasMeterChange: hasMeterChange,
        isValid: true,
        isPartialCurrentDay: isPartialCurrentDay,
        usedStartFallback: usedStartFallback,
        usedEndFallback: usedEndFallback,
        meterChangeDates: meterChangeDates,
        dataStatus: (usedStartFallback || usedEndFallback)
            ? 'FALLBACK_BOUNDARY'
            : (isPartialCurrentDay ? 'PARTIAL_CURRENT_DAY' : (totalHours > 0 ? 'VALID' : 'ZERO_UPTIME')),
        invalidSegments: [],
        calculationLogs: includeCalculationLogs ? calculationLogs : null
    };
}

/**
 * Lấy tất cả chi tiết liên quan đến một Mã NK (NK_SC, LS_GH, LS_CV_SC) để hiển thị trong Context Menu.
 * @param {string} maNk Mã Nhật ký Sửa chữa.
 * @returns {object} Chi tiết phiếu sửa chữa.
 */
function getRepairDetailsForContextMenu(maNk, includePlanStatus) {
    requireManagerSession_();
    const maNkTrimmed = String(maNk).trim();

    const result = findRecordInMainAndArchives_(SHEET_NAMES.NK_SC, 'Ma_NK', maNkTrimmed, true);
    if (!result) {
        throw new Error(`Không tìm thấy Nhật ký Sửa chữa với Mã NK: ${maNk}.`);
    }
    const repairDetail = result.record;

    const formatVal = (val) => {
        if (!val) return null;
        const d = parseDateSafe(val);
        return isNaN(d.getTime()) ? val : Utilities.formatDate(d, Session.getScriptTimeZone(), "yyyy-MM-dd'T'HH:mm:ss");
    };
    const todayStr = Utilities.formatDate(new Date(), Session.getScriptTimeZone(), "yyyy-MM-dd");
    const repairStart = parseDateSafe(repairDetail.Ngay_Gio_BD);
    const historyStart = Number.isFinite(repairStart.getTime()) && repairStart.getFullYear() < 2024
        ? Utilities.formatDate(repairStart, Session.getScriptTimeZone(), 'yyyy-MM-dd') : '2024-01-01';
    const readHistory = (sheet, column) => repairTicketHistory_(sheet, column, historyStart, todayStr, maNkTrimmed);
    const extensionRows = readHistory(SHEET_NAMES.LS_GH, 'Ngay_Gio_Ghi_Nhan').slice()
        .sort((a, b) => getReportRowDateMs_(a, 'Ngay_Gio_Ghi_Nhan') - getReportRowDateMs_(b, 'Ngay_Gio_Ghi_Nhan')
            || Number(a.Lan_Gia_Han_Thu || 0) - Number(b.Lan_Gia_Han_Thu || 0));
    const extensionHistory = extensionRows.map((ls, index, rows) => {
            const previous = rows[index - 1];
            const lan = Number(ls.Lan_Gia_Han_Thu) || index + 1;
            let priorEnd = ls.Ngay_KT_Cu;
            if (!priorEnd && lan === 1) priorEnd = repairDetail.Ngay_KH_KT_SC_BD;
            if (!priorEnd && previous && (Number(previous.Lan_Gia_Han_Thu) || index) === lan - 1) priorEnd = previous.Ngay_KT_Moi;
            return {
                lan: lan,
                ngayKT_Cu: formatVal(priorEnd),
                ngayKT_Moi: formatVal(ls.Ngay_KT_Moi),
                lyDo: ls.Ly_Do_GH
            };
        });

    // 3. Lấy Lịch sử Công việc
    const workHistory = readHistory(SHEET_NAMES.LS_CV_SC, 'Ngay_Ghi_Nhan')
        .map(lscv => ({
            ngay: formatVal(lscv.Ngay_Ghi_Nhan),
            moTa: lscv.Mo_Ta_Cong_Viec,
            nguoi: lscv.Nguoi_Ghi_Nhan_Ref
        }));

    let planStatus;
    if (includePlanStatus === true) {
        const timing = plannedRepairTiming_(repairDetail, extensionRows.slice(-1), todayStr, Session.getScriptTimeZone());
        planStatus = {daysFromDue: timing.daysFromDue, ngayKTHienTai: timing.dueDay, ngayHT: timing.completedAt};
    }
    return {
        ...(planStatus ? {planStatus} : {}),
        main: {
            ...repairDetail,
            // CHUẨN HÓA CÁC TRƯỜNG NGÀY THÁNG TRONG MAIN
            Ngay_Gio_BD: formatVal(repairDetail.Ngay_Gio_BD),
            Ngay_Gio_HT: formatVal(repairDetail.Ngay_Gio_HT),
            Ngay_KH_BD_SC: formatVal(repairDetail.Ngay_KH_BD_SC),
            Ngay_KH_KT_SC_BD: formatVal(repairDetail.Ngay_KH_KT_SC_BD),
            Ngay_Gio_HT_Formatted: formatVal(repairDetail.Ngay_Gio_HT),
            Trang_Thai_Trimmed: String(repairDetail.Trang_Thai).trim()
        },
        extensions: extensionHistory,
        workLog: workHistory
    };
}

/**
 * Tim kiem nhanh phieu sua chua theo 3 tieu chi.
 * @param {string} searchType 'MA_NK' | 'MA_PT' | 'NGAY_SC'
 * @param {string} keyword    Gia tri tim kiem
 * @param {number} days       So ngay tim kiem cho MA_PT (mac dinh 30)
 * @returns {Array<object>}   Danh sach ket qua (toi da 50 ban ghi)
 */
function quickSearchRepair(searchType, keyword, days) {
    requireManagerSession_();
    if (!keyword || !String(keyword).trim()) return [];
    var kw      = String(keyword).trim();
    var tz      = Session.getScriptTimeZone();
    var today   = new Date();
    var numDays = (days && parseInt(days) > 0) ? parseInt(days) : 30;
    var results = [];

    // Cac loai SC co ke hoach
    var PLANNED_TYPES = [
        'S\u1eeda ch\u1eefa c\u00f3 k\u1ebf ho\u1ea1ch',
        'K\u1ebf ho\u1ea1ch t\u1eeb Ch\u1ee7 \u0111\u1ed9ng',
        'K\u1ebf ho\u1ea1ch t\u1eeb \u0110\u1ed9t xu\u1ea5t'
    ];

    var fmtDate = function(val) {
        if (!val) return '';
        var d = (val instanceof Date) ? val : new Date(val);
        if (isNaN(d.getTime())) return '';
        return Utilities.formatDate(d, tz, 'dd/MM/yyyy HH:mm');
    };

    var buildRow = function(r) {
        var loai = String(r.Loai_SC || '').trim();
        return {
            maNk:      String(r.Ma_NK      || '').trim(),
            maPt:      String(r.Ma_PT_Ref  || '').trim(),
            loaiSC:    loai,
            trangThai: String(r.Trang_Thai || '').trim(),
            ngayBD:    fmtDate(r.Ngay_Gio_BD),
            ngayKT:    fmtDate(r.Ngay_Gio_HT),
            moTa:      String(r.Mo_Ta_HH   || '').trim(),
            ketQuaSC:  String(r.Ket_Qua_SC || '').trim(),
            isPlanned: PLANNED_TYPES.indexOf(loai) !== -1
        };
    };

    if (searchType === 'MA_NK') {
        var found = findRecordInMainAndArchives_(SHEET_NAMES.NK_SC, 'Ma_NK', kw);
        if (found && found.record) {
            results.push(buildRow(found.record));
        }
        return results;
    }

    if (searchType === 'MA_PT') {
        var msBack   = numDays * 24 * 3600 * 1000;
        var dateFrom = new Date(today.getTime() - msBack);
        var startStr = Utilities.formatDate(dateFrom, tz, 'yyyy-MM-dd');
        var endStr   = Utilities.formatDate(today,    tz, 'yyyy-MM-dd');
        var allData  = getCombinedDataByRange_(SHEET_NAMES.NK_SC, startStr, endStr, 'Ngay_Gio_BD');
        var kwUpper  = kw.toUpperCase();
        allData.forEach(function(r) {
            var maPt = String(r.Ma_PT_Ref || '').trim().toUpperCase();
            if (maPt === kwUpper || maPt.indexOf(kwUpper) !== -1) {
                results.push(buildRow(r));
            }
        });
        return results.slice(0, 50);
    }

    if (searchType === 'NGAY_SC') {
        var searchDate = parseDateSafe(kw);
        if (isNaN(searchDate.getTime())) return [];
        var dayStart = new Date(searchDate); dayStart.setHours(0,  0,  0,   0);
        var dayEnd   = new Date(searchDate); dayEnd.setHours(23, 59, 59, 999);
        var allData2 = getCombinedDataByRange_(SHEET_NAMES.NK_SC, kw, kw, 'Ngay_Gio_BD');
        allData2.forEach(function(r) {
            if (!r.Ngay_Gio_BD) return;
            var bd = r.Ngay_Gio_BD instanceof Date ? r.Ngay_Gio_BD : new Date(r.Ngay_Gio_BD);
            if (bd >= dayStart && bd <= dayEnd) {
                results.push(buildRow(r));
            }
        });
        return results.slice(0, 50);
    }

    return [];
}
// --- THÊM HÀM setTempViewParams TRONG Code.gs ---
/**
 * Xác thực tham số chuyển trang trong phiên SPA.
 * @param {object} params Tham số.
 */
function setTempViewParams(params) {
    requireAuthenticatedSession_([ROLE_MANAGER, ROLE_OPERATOR]);
    if (!params || Object.prototype.toString.call(params) !== '[object Object]') {
        throw new Error('Tham số chuyển trang không hợp lệ.');
    }
    const serializedParams = JSON.stringify(params);
    if (serializedParams.length > 20000) {
        throw new Error('Tham số chuyển trang vượt quá giới hạn cho phép.');
    }
    // Không ghi User Properties vì vùng này có thể dùng chung khi web app
    // thực thi bằng tài khoản chủ sở hữu. Client đang chuyển trang ngay trong SPA.
    return { success: true };
}

/**
 * Lấy và xóa tham số tạm thời.
 * @returns {object} Tham số.
 */
function getAndClearTempViewParams() {
    requireAuthenticatedSession_([ROLE_MANAGER, ROLE_OPERATOR]);
    return {};
}
// ---  THÊM HÀM SERVER ĐỂ CHUYỂN HƯỚNG AN TOÀN TRONG Code.gs ---
/**
 * Lưu tham số và trả về tên view để Client tự chuyển hướng.
 * @param {string} viewName Tên view đích.
 * @param {object} params Tham số.
 * @returns {string} Tên view đích.
 */
function navigateToView(viewName, params = {}) {
    requireAuthenticatedSession_([ROLE_MANAGER, ROLE_OPERATOR]);
    const safeViewName = String(viewName || '').trim();
    if (!/^[A-Za-z0-9_-]{1,80}$/.test(safeViewName)) {
        throw new Error('Tên màn hình không hợp lệ.');
    }
    //const userProperties = PropertiesService.getUserProperties();
    // userProperties.setProperty('tempViewParams', JSON.stringify(params)); // DDÒNG NÀY GỌI setTempViewParams
     setTempViewParams(params);
     //Logger.log(`Code.gs: Saved tempViewParams and navigating to ${viewName}.`);
    return safeViewName;
}
// ====================================================================
// THÊM: HÀM QUẢN LÝ CẤU HÌNH (CONFIGURATION UTILS)
// ====================================================================

/**
 * Lấy cấu hình hệ số tuổi thọ hiện tại.
 * @returns {Array<object>} Cấu hình hệ số tuổi thọ.
 */
function getAgeFactorConfig() {
    requireManagerSession_();
    const properties = (typeof recoveryProperties_ === 'function' ? recoveryProperties_() : PropertiesService.getScriptProperties());
    const configString = properties.getProperty(CONFIG_KEYS.AGE_FACTORS);

    if (configString) {
        try {
            const config = JSON.parse(configString);
            return config.map(item => ({
                ...item,
                AVAIL_Factor: item.AVAIL_Factor !== undefined ? item.AVAIL_Factor : 1.00 // Mặc định là 1.00 nếu không có
            }));
        } catch (e) {
            Logger.log("Lỗi khi parse c?u hình tuổi thọ: " + e.message);
            return DEFAULT_AGE_CONFIG;
        }
    }
    return DEFAULT_AGE_CONFIG;
}

/**
 * Lưu cấu hình hệ số tuổi thọ mới.
 * @param {Array<object>} newConfig Cấu hình mới từ Client.
 * @returns {object} Kết quả thành công/thất bại.
 */
function saveAgeFactorConfig(newConfig) {
    requireManagerSession_();
    const properties = (typeof recoveryProperties_ === 'function' ? recoveryProperties_() : PropertiesService.getScriptProperties());
    try {
        // THAY ĐỔI CỐT LÕI: Sắp xếp lại theo maxAge để đảm bảo logic phân loại đúng
        newConfig.sort((a, b) => a.maxAge - b.maxAge);

        properties.setProperty(CONFIG_KEYS.AGE_FACTORS, JSON.stringify(newConfig));
        bumpSheetVersion_('CONFIG_AGE_FACTORS');

        Logger.log("Đã lưu cấu hình hệ số tuổi thọ mới.");
        return { success: true, message: 'Đã lưu cấu hình Hệ số Điều chỉnh MTTR/MTBF thành công.' };
    } catch (e) {
        Logger.log("Lỗi khi lưu cấu hình tuổi thọ: " + e.message);
        return { success: false, message: 'Lỗi khi lưu cấu hình: ' + e.message };
    }
}

/**
 * Lấy ngưỡng chuyển đổi sửa chữa.
 */
function getConversionThreshold() {
    requireManagerSession_();
    const properties = (typeof recoveryProperties_ === 'function' ? recoveryProperties_() : PropertiesService.getScriptProperties());
    // PropertiesService luôn trả về string → ép kiểu Number để nhân với 36e5 đúng
    return Number(properties.getProperty(CONFIG_KEYS.CONVERSION_THRESHOLD_HOURS)) || 48;
}

/**
 * Luu ngưỡng chuyển đổi sửa chữa.
 */
function saveConversionThreshold(thresholdHours) {
    const userSession = getCurrentUserSession();
    if (!userSession.isLoggedIn || userSession.role !== ROLE_MANAGER) {
        throw new Error("Bạn không có quyền thực hiện chức năng này.");
    }

    const properties = (typeof recoveryProperties_ === 'function' ? recoveryProperties_() : PropertiesService.getScriptProperties());
    properties.setProperty(CONFIG_KEYS.CONVERSION_THRESHOLD_HOURS, thresholdHours);
    bumpSheetVersion_('CONFIG_CONVERSION_THRESHOLD');

    Logger.log("CONFIG_UPDATE_SUCCESS: New conversion threshold saved.");

    return { success: true, message: `Đã lưu ngưỡng chuyển đổi thành ${thresholdHours} giờ.` };
}

function updateWorkLog(maLsCv, ngayGhiNhan, moTaCongViec, ghiChu) {
    const userSession = getCurrentUserSession();
    if (!userSession.isLoggedIn || userSession.role !== ROLE_MANAGER) {
        throw new Error("Bạn không có quyền thực hiện chức năng này.");
    }

    const updateData = {
        Ngay_Ghi_Nhan: new Date(ngayGhiNhan),
        Mo_Ta_Cong_Viec: String(moTaCongViec).trim(),
        Ghi_Chu: String(ghiChu).trim()
    };

    const result = updateRowInSheet_(SHEET_NAMES.LS_CV_SC, 'Ma_LS_CV', String(maLsCv).trim(), updateData);

    if (result.success) {
        logAuditActionToSheet_('UPDATE', SHEET_NAMES.LS_CV_SC, maLsCv, `MoTa: ${moTaCongViec}`); // THÊM AUDIT LOG: CẬP NHẬT
        return { success: true, message: `Đã cập nhật Công việc ${maLsCv} thành công.` };
    } else {
        throw new Error(`Không tìm thấy hoặc không thể cập nhật Công việc ${maLsCv}.`);
    }
}

/**
 * Xóa một mục Lịch sử Công việc Sửa chữa (LS_CV_SC).
 */
function deleteWorkLog(maLsCv) {
    const userSession = getCurrentUserSession();
    if (!userSession.isLoggedIn || userSession.role !== ROLE_MANAGER) {
        throw new Error("Bạn không có quyền thực hiện chức năng này.");
    }

    const result = deleteRowFromSheet_(SHEET_NAMES.LS_CV_SC, 'Ma_LS_CV', String(maLsCv).trim());

    if (result.success) {
        logAuditActionToSheet_('DELETE', SHEET_NAMES.LS_CV_SC, maLsCv); // THÊM AUDIT LOG: XÓA
        return { success: true, message: `Đã xóa Công việc ${maLsCv} thành công.` };
    } else {
        throw new Error(`Không tìm thấy hoặc không thể xóa Công việc ${maLsCv}.`);
    }
}

/**
 * Tìm bản ghi liền trước và liền sau cho một log giờ hoạt động cụ thể.
 * @param {string} maPt Mã PT.
 * @param {string} maLsGh Mã LSGH (của bản ghi đang thao tác).
 * @param {Date} ngayGhiNhan Date object của bản ghi đang thao tác.
 * @param {Array<object>} allHourLogs Dữ liệu LS_GIO_HD (đã đọc).
 * @returns {object} { prevLog: object | null, nextLog: object | null }
 */
function findAdjacentLogs(maPt, maLsGh, ngayGhiNhan, allHourLogs) {
    const ptLogs = allHourLogs
        .filter(log => String(log.Ma_PT_Ref).trim() === maPt)
        .map(log => ({
            ...log,
            // CHUẨN HÓA: Sử dụng parseDateSafe để lấy mốc thời gian chính xác
            Ngay_Ghi_Nhan_Time: parseDateSafe(log.Ngay_Ghi_Nhan).getTime()
        }))
        .sort((a, b) => a.Ngay_Ghi_Nhan_Time - b.Ngay_Ghi_Nhan_Time);

    const targetTime = ngayGhiNhan.getTime();
    let prevLog = null;
    let nextLog = null;

    // Tìm Log liền trước (Ngay_Ghi_Nhan_Time < targetTime)
    for (let i = ptLogs.length - 1; i >= 0; i--) {
        const log = ptLogs[i];
        // Bỏ qua bản ghi đang thao tác
        if (String(log.Ma_LSGH).trim() === maLsGh) continue;

        if (log.Ngay_Ghi_Nhan_Time < targetTime) {
            prevLog = log;
            break;
        }
    }

    // Tìm Log liền sau (Ngay_Ghi_Nhan_Time > targetTime)
    for (let i = 0; i < ptLogs.length; i++) {
        const log = ptLogs[i];
        // B? qua b?n ghi dang thao t c
        if (String(log.Ma_LSGH).trim() === maLsGh) continue;

        if (log.Ngay_Ghi_Nhan_Time > targetTime) {
            nextLog = log;
            break;
        }
    }

    return { prevLog, nextLog };
}
/**
 * Cập nhật một bản ghi LS_GIO_HD và kiểm tra ràng buộc chuỗi.
 */
function updateHourLog(maLsGh, ngayGhiNhan, chiSoMoi, loaiGhiNhan, chiSoCu, rowNumber = null) {
    return updateHourLogsBatch([{ maLsGh, ngayGhiNhan, chiSoMoi, loaiGhiNhan, chiSoCu, rowNumber }]);
}

/**
 * Cập nhật hàng loạt các bản ghi LS_GIO_HD.
 * @param {Array<object>} changes Mảng các đối tượng thay đổi.
 */
function updateHourLogsBatch(changes) {
    requireManagerSession_();
    if (!changes || changes.length === 0) return { success: true, message: "Không có thay đổi nào." };
    const requestedIds=changes.map(change=>String(change.maLsGh||'').trim());
    if(requestedIds.some(id=>!id)||new Set(requestedIds).size!==requestedIds.length)throw new Error('Mỗi mã ghi nhận chỉ được xuất hiện một lần trong lô sửa.');

    const ss = SpreadsheetApp.openById(SPREADSHEET_ID);
    const sheet = ss.getSheetByName(SHEET_NAMES.LS_GIO_HD);
    if (!sheet) throw new Error('Không tìm thấy sheet LS_GIO_HD.');
    let saved, writesStarted=false;
    try {
    saved = runSheetWriteTransaction_(function() {
        clearExecCache();
        // Không dùng snapshot đọc trước lúc chờ khóa khi đối chiếu chuỗi giờ.
        if (typeof clearExecCache === 'function') clearExecCache(SHEET_NAMES.LS_GIO_HD);
        const allHourLogs = getSheetDataOptimized_(SHEET_NAMES.LS_GIO_HD);
        const changedIds = new Set(changes.map(function(change) { return String(change.maLsGh || '').trim(); }));
        const changedPtList = allHourLogs
            .filter(function(log) { return changedIds.has(String(log.Ma_LSGH || '').trim()); })
            .map(function(log) { return String(log.Ma_PT_Ref || '').trim(); });
        const currentYearStart = new Date(new Date().getFullYear(), 0, 1, 0, 0, 0, 0);
        const headers = getSheetHeaders_(SHEET_NAMES.LS_GIO_HD);
        const headerIndex = {};
        headers.forEach((h, i) => { headerIndex[h] = i; });
        const maLsGhColIndex = headerIndex.Ma_LSGH;
        if (maLsGhColIndex === undefined) throw new Error('Sheet LS_GIO_HD thiếu cột Ma_LSGH.');

        const plannedWrites = [];

        for (const change of changes) {
            const { maLsGh, ngayGhiNhan, chiSoMoi, loaiGhiNhan, chiSoCu, rowNumber } = change;
            const maLsGhTrimmed = String(maLsGh).trim();

            const dNgn = parseDateSafe(ngayGhiNhan);
            if (isNaN(dNgn.getTime())) {
                throw new Error(`[${maLsGh}] Lỗi: Ngày ghi nhận không hợp lệ hoặc bị thiếu.`);
            }
            if (chiSoMoi === null || chiSoMoi === undefined || isNaN(parseFloat(chiSoMoi))) {
                 throw new Error(`[${maLsGh}] Lỗi: Chỉ số mới không hợp lệ hoặc bị thiếu.`);
            }

            const updateData = {
                Ngay_Ghi_Nhan: dNgn,
                Chi_So_Moi: parseFloat(chiSoMoi),
                Loai_Ghi_Nhan: String(loaiGhiNhan || 'Cập nhật giờ HD định kỳ').trim(),
                Chi_So_Cu: chiSoCu ? parseFloat(chiSoCu) : ''
            };

            const currentLog = allHourLogs.find(log => String(log.Ma_LSGH).trim() === maLsGhTrimmed);
            if (!currentLog) throw new Error(`Không tìm thấy bản ghi với Mã LSGH: ${maLsGh}.`);
            const maPt = String(currentLog.Ma_PT_Ref).trim();
            const today = new Date(); today.setHours(23,59,59,999);
            const originalDate = parseDateSafe(currentLog.Ngay_Ghi_Nhan);
            // Ô sửa chỉ chọn ngày. Nếu giữ ngày cũ, giữ cả giờ đã lưu trên Sheet.
            if (/^\d{4}-\d{2}-\d{2}$/.test(ngayGhiNhan) && startOfDayForHourLimit_(originalDate) === startOfDayForHourLimit_(dNgn)) {
                updateData.Ngay_Ghi_Nhan = originalDate;
            }
            if (dNgn > today) throw new Error(`[${maLsGh}] Ngày ghi nhận không được nằm trong tương lai.`);
            if (dNgn.getFullYear() < today.getFullYear() || originalDate.getFullYear() < today.getFullYear()) throw new Error('Dữ liệu giờ hoạt động của năm đã kết thúc đang ở chế độ chỉ đọc.');
            if (!Number.isFinite(updateData.Chi_So_Moi) || updateData.Chi_So_Moi < 0) throw new Error('Chỉ số mới phải là số không âm.');
            if (!['Cập nhật giờ HD định kỳ','Thay mới đồng hồ giờ HD'].includes(updateData.Loai_Ghi_Nhan)) throw new Error('Loại ghi nhận giờ không hợp lệ.');
            if (updateData.Loai_Ghi_Nhan === 'Thay mới đồng hồ giờ HD') {
                const old = Number(chiSoCu);
                if (chiSoCu === '' || chiSoCu == null || !Number.isFinite(old) || old < 0) throw new Error('Vui lòng nhập chỉ số cuối đồng hồ cũ không âm.');
                updateData.Chi_So_Cu=old;
            } else updateData.Chi_So_Cu='';

            // Thực hiện cập nhật trực tiếp vào sheet object đã mở
            let targetRowNum = rowNumber ? parseInt(rowNumber) : -1;
            if (targetRowNum < 4) {
                 // Fallback tìm lại hàng nếu rowNumber không hợp lệ
                 targetRowNum = allHourLogs.findIndex(log => String(log.Ma_LSGH).trim() === maLsGhTrimmed) + 4;
            }

            if (targetRowNum >= 4 && maLsGhColIndex !== undefined) {
                const keyAtRequestedRow = String(sheet.getRange(targetRowNum, maLsGhColIndex + 1).getValue() || '').trim();
                if (keyAtRequestedRow !== maLsGhTrimmed) targetRowNum = -1;
            }
            if (targetRowNum < 4) {
                targetRowNum = allHourLogs.findIndex(log => String(log.Ma_LSGH).trim() === maLsGhTrimmed) + 4;
            }
            if (targetRowNum < 4) throw new Error(`Không xác định được hàng dữ liệu của bản ghi ${maLsGh}.`);

            plannedWrites.push({ maLsGh: maLsGhTrimmed, rowNum: targetRowNum, updateData: updateData, maPt: maPt, before: currentLog });
        }

        // Chỉ bắt đầu ghi sau khi toàn bộ lô đã vượt qua kiểm tra. Nếu một lần ghi lỗi,
        // khôi phục các hàng đã ghi trước đó để tránh trạng thái cập nhật dở dang.
        // Kiểm tra kết quả toàn lô với dữ liệu mới khi đang giữ khóa.
        const finalChanges = new Map(plannedWrites.map(planned => [planned.maLsGh, planned.updateData]));
        const prospectiveHourLogs = allHourLogs.map(log => {
            const patch = finalChanges.get(String(log.Ma_LSGH || '').trim());
            return patch ? Object.assign({}, log, patch) : log;
        });
        const validationHourLogs = typeof mergeHourLogsWithArchiveBaselines_ === 'function'
            ? mergeHourLogsWithArchiveBaselines_(prospectiveHourLogs, changedPtList, currentYearStart)
            : prospectiveHourLogs;
        for (const planned of plannedWrites) {
            const day = startOfDayForHourLimit_(planned.updateData.Ngay_Ghi_Nhan);
            const conflict = validationHourLogs.find(log => String(log.Ma_PT_Ref).trim() === planned.maPt &&
                String(log.Ma_LSGH).trim() !== planned.maLsGh && startOfDayForHourLimit_(log.Ngay_Ghi_Nhan) === day);
            if (conflict) {
                const message = `[${planned.maLsGh}] PT ${planned.maPt} đã có mốc ${conflict.Ma_LSGH} cùng ngày. Không sửa thành hai mốc trùng ngày.`;
                throw Object.assign(new Error(message), {code: 'HOUR_LOG_DUPLICATE_DAY'});
            }
        }
        for (const planned of plannedWrites) {
            const maLsGh = planned.maLsGh, maLsGhTrimmed = planned.maLsGh;
            const updateData = planned.updateData, maPt = planned.maPt;
            const { prevLog, nextLog } = findAdjacentLogs(maPt, maLsGhTrimmed, updateData.Ngay_Ghi_Nhan, validationHourLogs);

            // Kiểm tra ràng buộc
            const newChiSoMoi = updateData.Chi_So_Moi;
            const newNgayGhiNhanTime = updateData.Ngay_Ghi_Nhan.getTime();
            const isMeterChange = updateData.Loai_Ghi_Nhan === 'Thay mới đồng hồ giờ HD';

            if (prevLog) {
                const prevChiSoMoi = parseFloat(prevLog.Chi_So_Moi);
                if(!Number.isFinite(prevChiSoMoi))throw new Error('Chỉ số bản ghi liền trước không hợp lệ; chưa thể sửa chuỗi giờ.');
                if (newNgayGhiNhanTime < prevLog.Ngay_Ghi_Nhan_Time) throw new Error(`[${maLsGh}] Lỗi: Ngày ghi nhận mới không thể trước bản ghi trước đó.`);
                if (isMeterChange) {
                    if (updateData.Chi_So_Cu < prevChiSoMoi) throw new Error(`[${maLsGh}] Lỗi: Chỉ số cũ của đồng hồ mới phải lớn hơn chỉ số cuối cùng của bản ghi trước đó.`);
                } else {
                    if (newChiSoMoi < prevChiSoMoi) throw new Error(`[${maLsGh}] Lỗi: Chỉ số mới (${newChiSoMoi}) phải >= chỉ số trước đó (${prevChiSoMoi}).`);
                }
            }

            if (prevLog) {
                const limit = validateHourIncreaseByDayLimit_(maPt, updateData.Ngay_Ghi_Nhan,
                    isMeterChange ? updateData.Chi_So_Cu : newChiSoMoi,
                    {ngay:prevLog.Ngay_Ghi_Nhan,chiSo:prevLog.Chi_So_Moi});
                if (!limit.valid) throw new Error(`[${maLsGh}] ` + limit.reason);
            }
            if (nextLog) {
                const nextReading = String(nextLog.Loai_Ghi_Nhan).trim() === 'Thay mới đồng hồ giờ HD' ? nextLog.Chi_So_Cu : nextLog.Chi_So_Moi;
                const limit = validateHourIncreaseByDayLimit_(maPt, nextLog.Ngay_Ghi_Nhan, nextReading,
                    {ngay:updateData.Ngay_Ghi_Nhan,chiSo:newChiSoMoi});
                if (!limit.valid) throw new Error(`[${maLsGh}] Mốc tiếp theo không còn hợp lệ: ` + limit.reason);
                if (newNgayGhiNhanTime > nextLog.Ngay_Ghi_Nhan_Time) throw new Error(`[${maLsGh}] Lỗi: Ngày ghi nhận mới không thể sau bản ghi tiếp theo.`);
                const nextIsMeterChange = String(nextLog.Loai_Ghi_Nhan).trim() === 'Thay mới đồng hồ giờ HD';
                if (nextIsMeterChange) {
                    if (parseFloat(nextLog.Chi_So_Cu) < newChiSoMoi) throw new Error(`[${maLsGh}] Lỗi: Chỉ số mới phải nhỏ hơn chỉ số cũ của bản ghi tiếp theo.`);
                } else {
                    if (parseFloat(nextLog.Chi_So_Moi) < newChiSoMoi) throw new Error(`[${maLsGh}] Lỗi: Chỉ số mới phải nhỏ hơn hoặc bằng chỉ số mới của bản ghi tiếp theo.`);
                }
            }

        }

        for (const planned of plannedWrites) {
            const currentKey = String(sheet.getRange(planned.rowNum, maLsGhColIndex + 1).getValue() || '').trim();
            if (currentKey !== planned.maLsGh) {
                throw new Error(`Vị trí bản ghi ${planned.maLsGh} đã thay đổi. Vui lòng tải lại báo cáo rồi thao tác lại.`);
            }
        }
        for (const planned of plannedWrites) {
            const after=Object.assign({},planned.before,planned.updateData);
            if (planned.before.Loai_Ghi_Nhan === 'Thay mới đồng hồ giờ HD' || after.Loai_Ghi_Nhan === 'Thay mới đồng hồ giờ HD') {
                if (typeof maintenanceReconcileMeterReplacementChange_ !== 'function' || typeof maintenanceReplacementEventFromRow_ !== 'function') throw new Error('Chưa cập nhật đủ module đồng hồ và bảo dưỡng. Chưa sửa dữ liệu.');
                maintenanceReconcileMeterReplacementChange_(planned.maPt,maintenanceReplacementEventFromRow_(planned.before,false),maintenanceReplacementEventFromRow_(after,false),false);
            }
        }
        for (const planned of plannedWrites) {
            const rowRange = sheet.getRange(planned.rowNum, 1, 1, headers.length);
            const originalValues = rowRange.getValues();
            const newValues = [originalValues[0].slice()];
            for (const key in planned.updateData) {
                const colIndex = headerIndex[key];
                if (colIndex !== undefined && colIndex !== -1) newValues[0][colIndex] = planned.updateData[key];
            }
            snapshotTransactionRow_(sheet, SHEET_NAMES.LS_GIO_HD, planned.rowNum, headers.length);
            writesStarted=true;
            rowRange.setValues(newValues);

        }
        invalidateSheetCaches_(SHEET_NAMES.LS_GIO_HD);
        return { success: true, message: `Đã cập nhật thành công ${changes.length} bản ghi.` };
    });
    } catch(error) {
        if(writesStarted && !(typeof QLBT_RECOVERY_WRITE_FAILED_ !== 'undefined' && QLBT_RECOVERY_WRITE_FAILED_))throw new Error('Không thể cập nhật trọn lô. Dữ liệu đã được khôi phục. '+error.message);
        throw error;
    }
    logAuditActionToSheet_('UPDATE', SHEET_NAMES.LS_GIO_HD, 'BATCH_EDIT', `Batch Update ${changes.length} logs: ${changes.map(c => c.maLsGh).join(', ')}`);
    return saved;
}

/**
 * Xóa một bản ghi LS_GIO_HD và kiểm tra ràng buộc chuỗi.
 */
function deleteHourLog(maLsGh) {
    requireManagerSession_();
    const maLsGhTrimmed = String(maLsGh).trim();

    runSheetWriteTransaction_(function() {
        // Lấy khóa trước khi đọc; bỏ cache của lượt chạy, kể cả phiên bản/mốc lưu trữ,
        // để không kiểm tra trên dữ liệu đã cũ trong thời gian chờ khóa.
        clearExecCache();
        const allHourLogs = getSheetDataOptimized_(SHEET_NAMES.LS_GIO_HD);
        const currentLog = allHourLogs.find(log => String(log.Ma_LSGH).trim() === maLsGhTrimmed);
        if (!currentLog) {
            throw Object.assign(new Error(`Không tìm thấy bản ghi với Mã LSGH: ${maLsGh}.`), {code: 'HOUR_LOG_DELETE_MISSING'});
        }
        const maPt = String(currentLog.Ma_PT_Ref).trim();
        const validationHourLogs = typeof mergeHourLogsWithArchiveBaselines_ === 'function'
            ? mergeHourLogsWithArchiveBaselines_(allHourLogs, [maPt], parseDateSafe(currentLog.Ngay_Ghi_Nhan))
            : allHourLogs;
        const { prevLog, nextLog } = findAdjacentLogs(maPt, maLsGhTrimmed, parseDateSafe(currentLog.Ngay_Ghi_Nhan), validationHourLogs);

        if (prevLog && nextLog) {
            const prevChiSoMoi = parseFloat(prevLog.Chi_So_Moi);
            const nextIsMeterChange = String(nextLog.Loai_Ghi_Nhan).trim() === 'Thay mới đồng hồ giờ HD';
            // Sau khi xóa, đồng hồ cũ của lần thay kế tiếp phải nối được với mốc trước.
            const nextComparisonReading = parseFloat(nextIsMeterChange ? nextLog.Chi_So_Cu : nextLog.Chi_So_Moi);
            if (!Number.isFinite(prevChiSoMoi) || !Number.isFinite(nextComparisonReading)) {
                throw new Error('Lỗi: Chưa thể xóa vì chỉ số của bản ghi liền trước hoặc liền sau không hợp lệ. Vui lòng kiểm tra lại dữ liệu.');
            }
            if (nextComparisonReading < prevChiSoMoi) {
                if (nextIsMeterChange) {
                    throw new Error(`Lỗi: Không thể xóa bản ghi ${maLsGhTrimmed}. Chỉ số cũ của lần thay đồng hồ tiếp theo (${nextComparisonReading}) nhỏ hơn chỉ số của bản ghi trước đó (${prevChiSoMoi}); xóa sẽ làm hỏng chuỗi giờ hoạt động.`);
                }
                throw new Error('Lỗi: Xóa bản ghi này sẽ làm hỏng chuỗi chỉ số (Chỉ số sau < Chỉ số trước).');
            }
        }

        if (currentLog.Loai_Ghi_Nhan === 'Thay mới đồng hồ giờ HD') {
            if (typeof maintenanceReconcileMeterReplacementChange_ !== 'function' || typeof maintenanceReplacementEventFromRow_ !== 'function') throw new Error('Chưa cập nhật đủ module đồng hồ và bảo dưỡng. Chưa xóa dữ liệu.');
            maintenanceReconcileMeterReplacementChange_(maPt,maintenanceReplacementEventFromRow_(currentLog,false),null,false);
        }
        // Helper dùng lại khóa/giao dịch hiện tại, không nhả khóa giữa kiểm tra và xóa.
        const result = deleteRowFromSheet_(SHEET_NAMES.LS_GIO_HD, 'Ma_LSGH', maLsGhTrimmed);
        if (!result.success) throw new Error(`Xóa thất bại: ${result.message}`);
    });
    logAuditActionToSheet_('DELETE', SHEET_NAMES.LS_GIO_HD, maLsGh); // THÊM AUDIT LOG: XÓA
    return { success: true, message: `Đã xóa bản ghi ${maLsGh} thành công.` };
}

/**
 * Lấy dữ liệu biểu đồ giờ hoạt động theo 3 chế độ (ALL/GROUP/INDIVIDUAL).
 * @param {string} startDateString Ngày BĐ.
 * @param {string} endDateString Ngày KT.
 * @param {string} filterLevel Cấp độ lọc (ALL/GROUP/INDIVIDUAL).
 * @param {string} filterValue Giá trị lọc (Nhom_PT/Ma_PT).
 * @returns {object} Dữ liệu biểu đồ.
 */
function getEquipmentHoursChartData(startDateString, endDateString, filterLevel, filterValue, selectedMaPt) {
    requireManagerSession_();
    const allPhuongTien = getCachedSheetData_(SHEET_NAMES.DM_PT);
    const allHourLogs = getCombinedDataByRange_(
        SHEET_NAMES.LS_GIO_HD,
        startDateString,
        endDateString,
        'Ngay_Ghi_Nhan',
        ['Ma_LSGH', 'Ma_PT_Ref', 'Ngay_Ghi_Nhan', 'Chi_So_Moi', 'Chi_So_Cu', 'Loai_Ghi_Nhan']
    );
    const startDate = parseDateSafe(startDateString);
    const endDate = parseDateSafe(endDateString);
    endDate.setHours(23, 59, 59, 999);
    if (isNaN(startDate.getTime()) || isNaN(endDate.getTime()) || startDate.getTime() > endDate.getTime()) {
        throw new Error('Khoảng thời gian báo cáo không hợp lệ.');
    }

    // 1. Lọc danh sách PT theo bộ lọc
    const groupedLogs = groupHourLogsByPt(allHourLogs);
    const eligiblePhuongTien = allPhuongTien.filter(pt => {
        if (isEquipmentAssignable_(pt)) return true;
        const maPt = String(pt.Ma_PT || '').trim();
        return Array.isArray(groupedLogs[maPt]) && groupedLogs[maPt].length > 0;
    });
    let filteredPtList = eligiblePhuongTien.filter(pt => {
        const maPt = String(pt.Ma_PT).trim();
        const nhomPt = String(pt.Nhom_PT).trim();

        if (filterLevel === 'INDIVIDUAL' && filterValue) return maPt === filterValue;
        if (filterLevel === 'GROUP' && filterValue) return nhomPt === filterValue;
        return true;
    });

    // 2. Tính toán Tổng Giờ HĐ cho từng PT trong kỳ
    const ptHoursMap = {};
    const ptListToCalculate = filteredPtList.map(pt => String(pt.Ma_PT).trim());
    const logsBeforeStart = findLatestLogsBatch(ptListToCalculate, startDate, 3);

    // THAY ĐỔI CỐT LÕI: Nhóm log theo PT ngay từ đầu
    const ptDetailMap = {};
    filteredPtList.forEach(pt => {
        ptDetailMap[String(pt.Ma_PT).trim()] = pt;
    });
    ptListToCalculate.forEach(maPt => {
        const ptDetail = ptDetailMap[maPt] || null;
        const ptLogs = groupedLogs[maPt] || [];

        // Chèn baseline nếu có
        const latestLog = logsBeforeStart[maPt];
        if (latestLog) {
            const timeMs = parseDateSafe(latestLog.Ngay_Ghi_Nhan).getTime();
            if (ptLogs.length === 0 || timeMs < ptLogs[0].Ngay_Ghi_Nhan_Time) {
                ptLogs.unshift({ ...latestLog, Ngay_Ghi_Nhan_Time: timeMs });
            }
        }

        const result = getHourLogForPeriod(maPt, startDate, endDate, ptLogs);
        ptHoursMap[maPt] = {
            totalHours: result.isValid === true ? result.hours : null,
            dataStatus: result.dataStatus,
            isPartialCurrentDay: result.isPartialCurrentDay === true,
            nhomPt: ptDetail ? String(ptDetail.Nhom_PT).trim() : 'Khác',
            tenPt: ptDetail ? String(ptDetail.Ten_PT).trim() : maPt
        };
    });

    const selectedPtCode = String(selectedMaPt || '').trim();
    const selectedPtHours = selectedPtCode && ptHoursMap[selectedPtCode] ? ptHoursMap[selectedPtCode] : null;
    const chartMeta_ = {
        selectedMaPt: selectedPtCode,
        selectedIsValid: Boolean(selectedPtHours && Number.isFinite(selectedPtHours.totalHours)),
        selectedDataStatus: selectedPtHours ? selectedPtHours.dataStatus : 'NOT_IN_SCOPE'
    };
    const buildGroupChartData_ = function(groupName) {
        const rows = Object.keys(ptHoursMap).map(function(maPt) {
            const ptData = ptHoursMap[maPt];
            return { maPt: maPt, ptData: ptData };
        }).filter(function(item) {
            return item.ptData.nhomPt === groupName && Number.isFinite(item.ptData.totalHours);
        }).sort(function(a, b) {
            return b.ptData.totalHours - a.ptData.totalHours || a.maPt.localeCompare(b.maPt);
        });
        const average = rows.length
            ? rows.reduce(function(sum, item) { return sum + item.ptData.totalHours; }, 0) / rows.length
            : 0;
        const data = [['Mã PT', 'Tổng Giờ HĐ', { role: 'tooltip', type: 'string' }, 'TB nhóm']];
        rows.forEach(function(item, index) {
            const hours = Number(item.ptData.totalHours.toFixed(2));
            const difference = hours - average;
            const differenceText = `${difference >= 0 ? '+' : ''}${difference.toFixed(2)} giờ so với TB nhóm`;
            const tooltip = `${item.ptData.tenPt} (${item.maPt}) · ${hours.toFixed(2)} giờ · ${differenceText} · Hạng ${index + 1}/${rows.length}`;
            data.push([item.maPt, hours, tooltip, Number(average.toFixed(2))]);
        });
        return data;
    };

    // 3. Xử lý theo từng chế độ
   if (filterLevel === 'ALL') {
        //  Chế độ ALL: Phân nhóm thành 6 biểu đồ (theo yêu cầu)
        const groupedData = {};
        const uniqueNhomPt = Array.from(new Set(filteredPtList.map(pt => String(pt.Nhom_PT).trim())));

        uniqueNhomPt.forEach(nhomPt => { groupedData[nhomPt] = buildGroupChartData_(nhomPt); });

        // Lọc bỏ các nhóm không có dữ liệu (chỉ có header)
        const finalGroupedData = {};
        for (const nhomPt in groupedData) {
            if (groupedData[nhomPt].length > 1) {
                finalGroupedData[nhomPt] = groupedData[nhomPt];
            }
        }

        return Object.assign({ mode: 'ALL', data: finalGroupedData }, chartMeta_);
    } else if (filterLevel === 'GROUP' && filterValue) {
        return Object.assign({ mode: 'GROUP', data: buildGroupChartData_(filterValue), groupName: filterValue }, chartMeta_);
    }

    return { mode: 'NONE', data: [] };
}
/**
 * Xóa cache dịch vụ cho một sheet tĩnh cụ thể (CacheService + EXEC_DATA_CACHE).
 * @param {string} sheetName Tên sheet cần xóa cache.
 */
function clearStaticCacheForSheet_(sheetName) {
  const isStaticSheet = [SHEET_NAMES.DM_PT, SHEET_NAMES.DM_NV, SHEET_NAMES.DM_HU_HONG].includes(sheetName);

  if (isStaticSheet) {
    invalidateSheetCaches_(sheetName);
    safeLog(`Code.gs: Đã xóa cache tĩnh cho sheet: ${sheetName}`);
  }
}
/**
 * Ép kiểu một giá trị thành Văn bản (Text) trong Google Sheets.
 * Áp dụng dấu nháy đơn (') cho tất cả các chuỗi chỉ chứa số để giữ số 0 đứng đầu.
 * @param {any} value Giá trị cần định dạng.
 * @returns {string} Chuỗi đã được ép kiểu Văn bản (ví dụ: '0494) hoặc chuỗi gốc.
 */
function formatAsText(value) {
    const strValue = String(value).trim();
    // Kiểm tra nếu chuỗi chỉ chứa số (bất kể có số 0 đứng đầu hay không)
    if (strValue.match(/^\d+$/)) {
        return `'${strValue}`; // Thêm dấu nháy đơn để ép kiểu Văn bản
    }
    return strValue;
}
// ====================================================================
// HẠNG MỤC A: TỰ ĐỘNG HÓA ARCHIVING (SCHEDULED ARCHIVING)
// ====================================================================

/**
 * Hàm thông minh tự động tìm và gộp dữ liệu từ các sheet lưu trữ dựa trên khoảng thời gian.
 * @param {string} baseSheetName Tên sheet gốc (ví dụ: NK_SC).
 * @param {Date|string} startDate Ngày bắt đầu.
 * @param {Date|string} endDate Ngày kết thúc.
 * @param {string} dateColumnName Tên cột chứa ngày để lọc (mặc định 'Ngay_Gio_BD' cho NK_SC).
 * @returns {Array<object>} Mảng dữ liệu đã gộp và lọc.
 */
function getCombinedDataByRange_(baseSheetName, startDate, endDate, dateColumnName = 'Ngay_Gio_BD', projectionColumns = null, forceRefresh = false, plannedRepairsOnly = false) {
    const startDateObj = parseDateSafe(startDate);
    const endDateObj = parseDateSafe(endDate);

    if (isNaN(startDateObj.getTime()) || isNaN(endDateObj.getTime())) {
        safeLog('Code.gs: getCombinedDataByRange - ERROR: Invalid dates.');
        return [];
    }

    const startYear = startDateObj.getFullYear();
    const endYear = endDateObj.getFullYear();
    const currentYear = new Date().getFullYear();
    const relatedSheetsForVersion = [baseSheetName];
    for (let y = startYear; y <= endYear; y++) {
        if (y >= currentYear) continue;
        relatedSheetsForVersion.push(baseSheetName + '_' + y);
    }

    const combinedVersionToken = typeof getSheetVersionToken_ === 'function'
        ? getSheetVersionToken_(relatedSheetsForVersion)
        : '0';

    const normalizedProjectionColumns = Array.isArray(projectionColumns)
        ? Array.from(new Set(projectionColumns.map(value => String(value || '').trim()).filter(Boolean)))
        : [];
    if (normalizedProjectionColumns.length > 0 && normalizedProjectionColumns.indexOf(dateColumnName) === -1) {
        normalizedProjectionColumns.push(dateColumnName);
    }
    const projectionToken = normalizedProjectionColumns.length > 0
        ? digestToHex_(normalizedProjectionColumns.join('|'))
        : 'FULL';
    const rangeScope = plannedRepairsOnly ? '_planned' : '';
    const readSheetRows = function(sheetName) {
        return normalizedProjectionColumns.length > 0
            ? getProjectedSheetData_(sheetName, normalizedProjectionColumns)
            : getCachedSheetData_(sheetName);
    };

    // 1) Fast execution cache
    const cacheKey = `combined_complete_v2_${combinedVersionToken}_${baseSheetName}_${startDate}_${endDate}_${dateColumnName}_${projectionToken}${rangeScope}`;
    if (!forceRefresh && EXEC_DATA_CACHE[cacheKey]) {
        safeLog(`Code.gs: getCombinedDataByRange - served from EXEC cache (${baseSheetName}).`);
        return EXEC_DATA_CACHE[cacheKey];
    }

    // 2) Materialized range cache (service cache)
    const scriptCache = CacheService.getScriptCache();
    const serviceCacheKey = `combined_service_complete_v2_${combinedVersionToken}_${baseSheetName}_${startDate}_${endDate}_${dateColumnName}_${projectionToken}${rangeScope}`;
    const serviceCacheStartedAt = Date.now();
    const serviceCachedPayload = forceRefresh || isPerformanceCacheReadBypassed_() ? null : getCachePayload_(scriptCache, serviceCacheKey);
    if (serviceCachedPayload && serviceCachedPayload.raw) {
        const serviceCachedRaw = serviceCachedPayload.raw;
        try {
            const cachedCombined = JSON.parse(serviceCachedRaw, (key, value) => {
                if (typeof value === 'string' && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/.test(value)) {
                    return new Date(value);
                }
                return value;
            });
            EXEC_DATA_CACHE[cacheKey] = cachedCombined;
            recordReportCacheMetric_(
                `RANGE:${baseSheetName}`,
                'serviceHit',
                Date.now() - serviceCacheStartedAt,
                serviceCachedPayload.maxItemBytes,
                serviceCachedPayload.logicalBytes,
                serviceCachedPayload.chunkCount
            );
            return cachedCombined;
        } catch (e) {
            removeCachePayload_(scriptCache, serviceCacheKey);
            recordReportCacheMetric_(
                `RANGE:${baseSheetName}`,
                'parseError',
                Date.now() - serviceCacheStartedAt,
                serviceCachedPayload.maxItemBytes,
                serviceCachedPayload.logicalBytes,
                serviceCachedPayload.chunkCount
            );
        }
    }
    recordReportCacheMetric_(`RANGE:${baseSheetName}`, 'miss', Date.now() - serviceCacheStartedAt);

    const searchDateStart = new Date(startDateObj);
    searchDateStart.setHours(0, 0, 0, 0);

    const searchDateEnd = new Date(endDateObj);
    searchDateEnd.setHours(23, 59, 59, 999);

    const startTime = searchDateStart.getTime();
    const endTime = searchDateEnd.getTime();
    const getRowTime = (row) => {
        if (!row || typeof row !== 'object') return NaN;
        return getReportRowDateMs_(row, dateColumnName);
    };

    // Step 1: load base sheet and filter by range
    let baseData = [];
    try {
        baseData = readSheetRows(baseSheetName);
    } catch (e2) {
        safeLog(`Code.gs: getCombinedDataByRange - error loading ${baseSheetName}: ${e2.message}`);
        throw new Error(`Không đọc được nguồn ${baseSheetName}. Vui lòng thử tải lại báo cáo. ${e2.message}`);
    }

    const filteredBaseData = [];
    const shouldCaptureHourBaseline = baseSheetName === SHEET_NAMES.LS_GIO_HD && dateColumnName === 'Ngay_Ghi_Nhan';
    const hourBaselineByPt = shouldCaptureHourBaseline ? {} : null;
    baseData.forEach(row => {
        const rowTime = getRowTime(row);
        if (isNaN(rowTime)) return;
        if (rowTime >= startTime && rowTime <= endTime) filteredBaseData.push(row);
        if (shouldCaptureHourBaseline && rowTime < startTime) {
            const maPt = String(row.Ma_PT_Ref || '').trim();
            if (maPt && (!hourBaselineByPt[maPt] || rowTime > hourBaselineByPt[maPt].Ngay_Ghi_Nhan_Time)) {
                hourBaselineByPt[maPt] = { ...row, Ngay_Ghi_Nhan_Time: rowTime };
            }
        }
    });
    if (shouldCaptureHourBaseline) {
        const baselineExecKey = `__REPORT_HOUR_BASELINE__${Utilities.formatDate(searchDateStart, Session.getScriptTimeZone(), 'yyyy-MM-dd')}`;
        EXEC_DATA_CACHE[baselineExecKey] = {
            mainSheetScanned: true,
            byPt: hourBaselineByPt
        };
    }

    // Step 2: determine archives to search
    const archivesToSearch = [];
    for (let y2 = startYear; y2 <= endYear; y2++) {
        if (y2 >= currentYear) continue;
        archivesToSearch.push(y2);
    }

    // Step 3: merge archive data
    let allFoundData = filteredBaseData;
    if (archivesToSearch.length > 0) {
        safeLog(`Code.gs: getCombinedDataByRange [${baseSheetName}] searching archives: ${archivesToSearch.join(', ')}`);

        archivesToSearch.forEach(year => {
            const targetSheetName = baseSheetName + '_' + year;
            try {
                const archiveData = readSheetRows(targetSheetName);
                if (archiveData && archiveData.length > 0) {
                    const filteredArchive = archiveData.filter(row => {
                        const rowTime = getRowTime(row);
                        if (isNaN(rowTime)) return false;
                        return rowTime >= startTime && rowTime <= endTime;
                    });
                    if (filteredArchive.length > 0) {
                        allFoundData = allFoundData.concat(filteredArchive);
                    }
                }
            } catch (e3) {
                throw new Error(`Không đọc được nguồn ${targetSheetName}. Vui lòng thử tải lại báo cáo. ${e3.message}`);
            }
        });
    }

    // Step 4: deduplicate and sort
    const uniqueMap = new Map();
    allFoundData.forEach(row => {
        const auditId = baseSheetName === SHEET_NAMES.LS_AUDIT_LOG
            ? [String(row.Ma_NV_Ref || '').trim(), getRowTime(row), String(row.Chi_Tiet || '').trim()].join('|')
            : '';
        const id = row.Ma_NK || row.Ma_LSGH || row.Ma_LS_CV || auditId || (String(row.Ma_PT_Ref || '') + '_' + getRowTime(row));
        if (!uniqueMap.has(id)) uniqueMap.set(id, row);
    });

    // Deduplicate before narrowing so the main sheet still wins over an annual copy.
    const combinedData = Array.from(uniqueMap.values());
    const resultRows = plannedRepairsOnly
        ? combinedData.filter(row => PLANNED_REPORT_TYPES_.has(String(row.Loai_SC).trim()))
        : combinedData;
    resultRows.sort((a, b) => getRowTime(a) - getRowTime(b));

    safeLog(`Code.gs: getCombinedDataByRange [${baseSheetName}] - Total Unique Result: ${resultRows.length} records.`);

    // Step 5: cache materialized result
    EXEC_DATA_CACHE[cacheKey] = resultRows;
    let serializedCombined = null;
    try { serializedCombined = JSON.stringify(resultRows); } catch (e4) {}
    const combinedWriteStartedAt = Date.now();
    const combinedWriteResult = serializedCombined === null
        ? { success: false }
        : putCachePayload_(scriptCache, serviceCacheKey, serializedCombined, REPORT_RESULT_CACHE_TTL_SECONDS);
    recordReportCacheMetric_(
        `RANGE:${baseSheetName}`,
        combinedWriteResult.success ? 'serviceWriteOk' : 'serviceWriteFail',
        Date.now() - combinedWriteStartedAt,
        combinedWriteResult.maxItemBytes,
        combinedWriteResult.logicalBytes,
        combinedWriteResult.chunkCount
    );
    return resultRows;
}
/**
 * Hàm tự động lưu trữ dữ liệu cũ (Scheduled Task).
 * Chạy định kỳ để chuyển dữ liệu các năm trước sang sheet Archive.
 */
function autoArchiveOldData(e) {
     requireInstalledTriggerEvent_('autoArchiveOldData', e);
     return manualArchiveByYear_(null); // Null nghĩa là tự động lưu trữ các năm trước năm hiện tại
}

/**
 * Danh sách dữ liệu lịch sử được phép tách sheet theo năm.
 * Dữ liệu KT_PT đã chuyển sang app riêng và không thuộc lưu trữ của QLBT_TBI.
 */
function getAnnualArchiveSheetNames_() {
    return [
        SHEET_NAMES.NK_SC,
        SHEET_NAMES.LS_GIO_HD,
        SHEET_NAMES.LS_GIO_DC,
        SHEET_NAMES.LS_CV_SC,
        SHEET_NAMES.LS_GH,
        SHEET_NAMES.LS_AUDIT_LOG,
        SHEET_NAMES.LS_PHIEN_BD,
        SHEET_NAMES.NK_BD,
        SHEET_NAMES.LS_DAI_TU_DC,
        SHEET_NAMES.LK_TD_NK_SC,
        SHEET_NAMES.TON_DONG_PT
    ];
}

/** Danh sách nguồn hiện hành + các sheet năm trong file chính/kho sâu. */
var ANNUAL_ARCHIVE_SOURCE_NAMES_ = null;
// Chỉ thu thập thông tin nguồn trong RPC báo cáo yêu cầu; không thêm lượt đọc.
var QLBT_HISTORY_READ_SCOPE_ = null;
function qlbtRecordHistorySource_(sheetName, store) {
    if (!QLBT_HISTORY_READ_SCOPE_) return;
    const key = store + ':' + sheetName;
    if (!QLBT_HISTORY_READ_SCOPE_.sources.some(source => source.key === key)) {
        const year = /_(\d{4})$/.exec(sheetName);
        QLBT_HISTORY_READ_SCOPE_.sources.push({key:key, sheet:sheetName, store:store, year:year ? Number(year[1]) : null});
    }
}
function qlbtRecordReportCacheHit_() {
    if (QLBT_HISTORY_READ_SCOPE_) QLBT_HISTORY_READ_SCOPE_.cachedResult = true;
}
function getAnnualArchiveSources_(baseSheetName, fresh, yearRange, metadataOnly) {
    const names = new Set([baseSheetName]);
    const pattern = new RegExp('^' + String(baseSheetName).replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '_(\\d{4})$');
    // Dùng lại danh sách nguồn trong cùng lượt đọc; fresh vẫn liệt kê lại.
    let catalog = fresh !== true ? ANNUAL_ARCHIVE_SOURCE_NAMES_ : null;
    if (!catalog) {
        catalog = [];
        [getSS_(), getDeepSS_()].forEach(function(ss, index) {
            if (!ss) return;
            ss.getSheets().forEach(function(sheet) { catalog.push({sheetName:sheet.getName(), sheet:sheet, store:index === 0 ? 'main' : 'deep'}); });
        });
        ANNUAL_ARCHIVE_SOURCE_NAMES_ = catalog;
    }
    catalog.forEach(function(entry) { if(pattern.test(entry.sheetName))names.add(entry.sheetName); });
    return Array.from(names).sort(function(a, b) {
        if (a === baseSheetName) return -1;
        if (b === baseSheetName) return 1;
        return a.localeCompare(b);
    }).filter(function(sheetName) {
        // Bộ lọc nội bộ cho báo cáo có đủ khoảng ngày; sheet hiện hành luôn được đọc.
        if (!yearRange || sheetName === baseSheetName) return true;
        const match = pattern.exec(sheetName);
        return !match || Number(match[1]) >= yearRange.fromYear && Number(match[1]) <= yearRange.toYear;
    }).reduce(function(sources, sheetName) {
        const physical = catalog.filter(entry => entry.sheetName === sheetName);
        if (metadataOnly) return sources.concat(physical);
        if (physical.length > 1) {
            // A partly completed deep move can leave the same year in both files.
            // Read both physical sheets; a name-only cache cannot distinguish them.
            physical.forEach(entry => {
                const sheet = entry.sheet, lastRow = sheet.getLastRow(), width = sheet.getLastColumn();
                if (lastRow < 4 || !width) { sources.push({sheetName:sheetName,rows:[]}); qlbtRecordHistorySource_(sheetName, entry.store); return; }
                const values = sheet.getRange(3,1,lastRow-2,width).getValues();
                const headers = values.shift().map(h=>String(h).trim());
                const rows = values.map(cells=>{
                    const row={}; headers.forEach((h,i)=>row[h]=cells[i]==null?'':cells[i]); return row;
                });
                sources.push({sheetName:sheetName,rows:rows});
                qlbtRecordHistorySource_(sheetName, entry.store);
            });
            return sources;
        }
        const rows = fresh === true ? getSheetDataOptimized_(sheetName) : getCachedSheetData_(sheetName);
        sources.push({sheetName:sheetName,rows:Array.isArray(rows)?rows:[]});
        qlbtRecordHistorySource_(sheetName, physical[0] ? physical[0].store : 'main');
        return sources;
    }, []);
}

/** Gộp dữ liệu hiện hành và lưu trữ, loại trùng theo khóa nghiệp vụ. */
function getAnnualArchiveRows_(baseSheetName, fresh, yearRange, repairIds) {
  const invoke=()=>getAnnualArchiveRows_MeasuredImpl_(baseSheetName,fresh,yearRange,repairIds);
  return typeof operationPerformanceStage_==='function'?operationPerformanceStage_("historyReadMs",invoke):invoke();
}

// Read the ID column first. Include duplicate keys so the existing archive conflict
// check still sees both physical records during an incomplete archive move.
function getSelectedRepairSources_(fresh, yearRange, repairIds) {
    const required = new Set(repairIds);
    const seen = new Set();
    const sources = getAnnualArchiveSources_(SHEET_NAMES.NK_SC, fresh, yearRange, true);
    const indexed = sources.map(({sheet, sheetName, store}) => {
        qlbtRecordHistorySource_(sheetName, store);
        const count = sheet.getLastRow() - 3;
        const width = sheet.getLastColumn();
        if (count <= 0 || !width) return {sheetName, keys:[]};
        const headers = sheet.getRange(3, 1, 1, width).getValues()[0].map(h => String(h).trim());
        const keyColumn = headers.indexOf('Ma_NK');
        if (keyColumn < 0) throw new Error('Thiếu cột Ma_NK trong ' + sheetName + '.');
        const keys = sheet.getRange(4, keyColumn + 1, count, 1).getValues().map(([key]) => String(key || '').trim());
        keys.forEach(key => {
            if (key && seen.has(key)) required.add(key);
            seen.add(key);
        });
        return {sheet, sheetName, headers, keyColumn, keys};
    });
    return indexed.map(({sheet, sheetName, headers, keyColumn, keys}) => {
        const rows = [];
        const blocks = [];
        keys.forEach((key, index) => {
            if (!required.has(key)) return;
            const previous = blocks[blocks.length - 1];
            if (previous && previous.end === index) previous.end++;
            else blocks.push({start:index, end:index + 1});
        });
        // A dense selection is cheaper in one read than many isolated ranges.
        if (blocks.length > 12) blocks.splice(0, blocks.length, {start:blocks[0].start, end:blocks[blocks.length - 1].end});
        blocks.forEach(({start, end}) => {
            sheet.getRange(4 + start, 1, end - start, headers.length).getValues().forEach((cells, offset) => {
                if (String(cells[keyColumn] || '').trim() !== keys[start + offset]) {
                    throw new Error('Vị trí phiếu NK_SC đã thay đổi. Vui lòng tải lại.');
                }
                if (!required.has(keys[start + offset])) return;
                const row = {};
                headers.forEach((header, col) => { row[header] = cells[col] == null ? '' : cells[col]; });
                rows.push(row);
            });
        });
        return {sheetName, rows};
    });
}

function getAnnualArchiveRows_MeasuredImpl_(baseSheetName, fresh, yearRange, repairIds) {
    const seen = new Map();
    // Chỉ chuẩn hóa nội dung khi một mã xuất hiện nhiều lần.
    const comparedContents = new Map();
    const content = row => JSON.stringify(Object.keys(row).filter(k=>k!=='STT' && row[k]!=='' && row[k]!=null).sort().map(k=>[k,row[k] instanceof Date?row[k].toISOString():row[k]]));
    const result = [];
    const requested = repairIds && baseSheetName === SHEET_NAMES.NK_SC ? new Set(repairIds) : null;
    const sources = requested
        ? getSelectedRepairSources_(fresh, yearRange, requested) : getAnnualArchiveSources_(baseSheetName, fresh, yearRange);
    sources.forEach(function(source) {
        source.rows.forEach(function(row) {
            const objectKeyMap = {
                NK_SC: row.Ma_NK,
                LS_GIO_HD: row.Ma_LSGH,
                LS_GIO_DC: row.Ma_LSGDC,
                LS_CV_SC: row.Ma_LS_CV,
                LS_GH: row.Ma_LSGH,
                NK_BD: row.Ma_NK_BD,
                LS_PHIEN_BD: row.Ma_Phien_BD,
                LS_DAI_TU_DC: row.Ma_Dai_Tu,
                TON_DONG_PT: row.Ma_TD,
                LK_TD_NK_SC: [row.Ma_TD_Ref, row.Ma_NK_SC_Ref].join('|')
            };
            let key = objectKeyMap[baseSheetName];
            if (baseSheetName === SHEET_NAMES.LS_AUDIT_LOG) {
                key = [row.Ma_NV_Ref, row.Ngay_Gio_IN, row.Chi_Tiet].join('|');
            }
            key = String(key == null ? '' : key).trim();
            if (key && seen.has(key)) {
                if (!comparedContents.has(key)) comparedContents.set(key, content(seen.get(key)));
                if (comparedContents.get(key) !== content(row)) throw new Error('Xung đột dữ liệu lịch sử ' + baseSheetName + ', mã ' + key + ' giữa các nguồn. Hãy đối chiếu trước khi xem kết quả.');
                return;
            }
            if (key) seen.set(key, row);
            if (!requested || requested.has(key)) result.push(row);
        });
    });
    return result;
}

/**
 * Chuẩn bị quan hệ cho các sheet không tự có cột năm độc lập.
 * - NK_BD/LS_PHIEN_BD dùng năm của phiên bắt đầu đầu tiên.
 * - TON_DONG_PT/LK_TD_NK_SC dùng năm Ngay_Bat_Dau của tồn đọng.
 */
function buildAnnualArchiveRelationshipContext_() {
    const maintenanceRecords = getAnnualArchiveRows_(SHEET_NAMES.NK_BD, true);
    const maintenanceSessions = getAnnualArchiveRows_(SHEET_NAMES.LS_PHIEN_BD, true);
    const sessionsByRecord = {};
    maintenanceSessions.forEach(function(session) {
        const recordId = String(session.Ma_NK_BD_Ref || '').trim();
        if (!recordId) return;
        if (!sessionsByRecord[recordId]) sessionsByRecord[recordId] = [];
        sessionsByRecord[recordId].push(session);
    });

    const maintenance = {};
    maintenanceRecords.forEach(function(record) {
        const recordId = String(record.Ma_NK_BD || '').trim();
        if (!recordId) return;
        const status = String(record.Trang_Thai || '').trim().toUpperCase();
        const sessions = sessionsByRecord[recordId] || [];
        const terminal = status === 'HOAN_THANH' || status === 'HUY';
        const allClosed = sessions.length > 0 && sessions.every(function(session) { return Boolean(session.Ngay_Gio_KT); });
        const starts = sessions.map(function(session) { return parseDateSafe(session.Ngay_Gio_BD); })
            .filter(function(date) { return date && !isNaN(date.getTime()); })
            .sort(function(a, b) { return a.getTime() - b.getTime(); });
        maintenance[recordId] = {
            eligible: terminal && allClosed && starts.length > 0,
            date: starts.length ? starts[0] : null
        };
    });

    const backlog = {};
    getAnnualArchiveRows_(SHEET_NAMES.TON_DONG_PT, true).forEach(function(row) {
        const backlogId = String(row.Ma_TD || '').trim();
        if (!backlogId) return;
        const cancelled = String(row.Huy_Ghi_Nhan || '').trim().toLowerCase()
            .normalize('NFD').replace(/[\u0300-\u036f]/g, '') === 'co';
        const date = parseDateSafe(row.Ngay_Bat_Dau);
        backlog[backlogId] = {
            eligible: Boolean(row.Ngay_Ket_Thuc) || cancelled,
            date: date && !isNaN(date.getTime()) ? date : null
        };
    });

    return { maintenance: maintenance, backlog: backlog };
}

/**
 * Hàm lưu trữ thủ công theo năm được chọn.
 * @param {number|null} targetYear Năm cần lưu trữ. Nếu null, mặc định lưu trữ các năm < năm hiện hành.
 * @param {number|null} targetMonth Tháng cần lưu trữ (1-12). Nếu null, lưu trữ toàn bộ năm.
 */
function manualArchiveByYear_(targetYear, targetMonth) {
    const currentYear = new Date().getFullYear();
    const ss = getSS_();
    const dynamicSheets = getAnnualArchiveSheetNames_();
    const lock = LockService.getScriptLock();
    lock.waitLock(30000);

    let totalArchived = 0;
    let totalMovedToDeep = 0;
    let details = [];

    const errors = [];
    let recoveryTracked = false;
    try {
      if (typeof beginRecoveryTrackedWrite_ === 'function') recoveryTracked = beginRecoveryTrackedWrite_();
      const relationshipContext = buildAnnualArchiveRelationshipContext_();
      dynamicSheets.forEach(sheetName => {
        try {
            const result = performArchivingForSheet_(ss, sheetName, currentYear, targetYear, targetMonth, relationshipContext);
            totalArchived += result.archivedCount;
            if (result.archivedCount > 0) {
                details.push(`${sheetName}: ${result.archivedCount} dòng`);
            }
            safeLog(`Archive: Sheet ${sheetName} completed. Archived ${result.archivedCount} rows.`);
        } catch (e) {
            safeLog(`Archive Error: Sheet ${sheetName} failed: ${e.message}`);
            errors.push(`${sheetName}: ${e.message}`);
        }
      });
      try {
          const deepResult = moveDueAnnualArchivesToDeep_(ss, currentYear, targetYear);
          totalMovedToDeep = deepResult.movedRows;
          if (deepResult.movedRows > 0) details.push(`Kho sâu: ${deepResult.movedRows} dòng`);
      } catch (deepError) {
          safeLog(`Deep Archive Error: ${deepError.message}`);
          errors.push(`Kho lưu trữ sâu: ${deepError.message}`);
      }
    } finally {

      try { if (typeof endRecoveryTrackedWrite_ === 'function') endRecoveryTrackedWrite_(recoveryTracked); } catch (e) { safeLog('Dấu mốc DR lưu trữ: ' + e.message); }
      if (lock.hasLock()) lock.releaseLock();
    }

    let timeRangeStr = targetYear ? `cho năm ${targetYear}` : 'của các năm trước';
    if (targetYear && targetMonth) {
        timeRangeStr = `cho Tháng ${targetMonth}/${targetYear}`;
    }

    const totalProcessed = totalArchived + totalMovedToDeep;
    const baseMessage = totalProcessed > 0
        ? `Thành công! Đã xử lý ${totalProcessed} dòng dữ liệu (${details.join(', ')}).`
        : `Không tìm thấy dữ liệu phù hợp để lưu trữ ${timeRangeStr}.`;
    const success = errors.length === 0;
    const partialMessage = totalProcessed > 0
        ? `Đã xử lý ${totalProcessed} dòng nhưng quá trình chưa hoàn tất.`
        : `Chưa hoàn tất lưu trữ ${timeRangeStr}.`;
    const msg = success
        ? baseMessage
        : `${partialMessage} Có ${errors.length} sheet lỗi: ${errors.join('; ')}. Có thể chạy lại an toàn sau khi xử lý lỗi.`;

    try {
        const props = (typeof recoveryProperties_ === 'function' ? recoveryProperties_() : PropertiesService.getScriptProperties());
        props.setProperty('ARCHIVE_LAST_RUN_AT', new Date().toISOString());
        props.setProperty('ARCHIVE_LAST_SUCCESS', String(success));
        props.setProperty('ARCHIVE_LAST_MESSAGE', msg.substring(0, 1500));
    } catch (statusError) {}

    return {
        success: success,
        message: msg,
        archivedCount: totalArchived,
        deepArchivedCount: totalMovedToDeep,
        errors: errors
    };
}

/**
 * API Wrapper cho việc lưu trữ thủ công một năm cụ thể.
 * @param {string|number} year Năm cần lưu trữ (ví dụ: '2025' hoặc 2025).
 * @param {string|number} month Tháng cần lưu trữ (ví dụ: '1' hoặc 1).
 */
function archiveSpecificYear(year, month) {
    requireManagerSession_();
    if (!year) throw new Error("Vui lòng chọn năm để lưu trữ.");
    const targetYear = parseInt(year);
    if (isNaN(targetYear)) throw new Error("Năm không hợp lệ.");

    // Chỉ lưu trữ năm đã kết thúc. Không chuyển một phần dữ liệu năm hiện tại.
    const currentYear = new Date().getFullYear();
    if (targetYear >= currentYear) throw new Error("Chỉ có thể lưu trữ một năm đã kết thúc.");

    return manualArchiveByYear_(targetYear, null);
}

/**
 * Kiểm tra một dòng có đủ điều kiện chuyển sang sheet năm hay không.
 * Phiếu sửa chữa phải kết thúc; phiên Audit phải có giờ OUT để không làm mất
 * khả năng cập nhật khi người dùng vẫn đang đăng nhập.
 */
function isArchiveRowEligible_(sheetName, row, headers, relationshipContext) {
    if (sheetName === SHEET_NAMES.NK_SC) {
        const statusIdx = headers.indexOf('Trang_Thai');
        const status = statusIdx !== -1 ? String(row[statusIdx] || '').trim().toLowerCase() : '';
        return status === 'đã xong' || status === 'finished' || status === 'hoàn thành' || status === 'đã chuyển đổi';
    }
    if (sheetName === SHEET_NAMES.LS_AUDIT_LOG) {
        const outIdx = headers.indexOf('Ngay_Gio_OUT');
        const outValue = outIdx !== -1 ? row[outIdx] : null;
        return Boolean(outValue && String(outValue).trim() !== '' && String(outValue).trim() !== 'Đang hoạt động');
    }
    const valueAt = function(header) {
        const index = headers.indexOf(header);
        return index === -1 ? '' : String(row[index] == null ? '' : row[index]).trim();
    };
    const context = relationshipContext || { maintenance: {}, backlog: {} };
    if (sheetName === SHEET_NAMES.NK_BD) {
        const info = context.maintenance[valueAt('Ma_NK_BD')];
        return Boolean(info && info.eligible);
    }
    if (sheetName === SHEET_NAMES.LS_PHIEN_BD) {
        const info = context.maintenance[valueAt('Ma_NK_BD_Ref')];
        return Boolean(info && info.eligible);
    }
    if (sheetName === SHEET_NAMES.LS_DAI_TU_DC) {
        return Boolean(valueAt('Ngay_Gio_HT_Dai_Tu') || valueAt('Ngay_Gio_Huy'));
    }
    if (sheetName === SHEET_NAMES.TON_DONG_PT) {
        const info = context.backlog[valueAt('Ma_TD')];
        return Boolean(info && info.eligible);
    }
    if (sheetName === SHEET_NAMES.LK_TD_NK_SC) {
        const info = context.backlog[valueAt('Ma_TD_Ref')];
        return Boolean(info && info.eligible);
    }
    return true;
}

/** Ngày phân năm của một dòng, kể cả sheet quan hệ không có cột ngày riêng. */
function getArchiveRowDate_(sheetName, row, headers, relationshipContext) {
    const valueAt = function(header) {
        const index = headers.indexOf(header);
        return index === -1 ? '' : row[index];
    };
    const context = relationshipContext || { maintenance: {}, backlog: {} };
    if (sheetName === SHEET_NAMES.NK_BD) {
        const info = context.maintenance[String(valueAt('Ma_NK_BD') || '').trim()];
        return info && info.date ? info.date : null;
    }
    if (sheetName === SHEET_NAMES.LS_PHIEN_BD) {
        const info = context.maintenance[String(valueAt('Ma_NK_BD_Ref') || '').trim()];
        return info && info.date ? info.date : null;
    }
    if (sheetName === SHEET_NAMES.TON_DONG_PT) return parseDateSafe(valueAt('Ngay_Bat_Dau'));
    if (sheetName === SHEET_NAMES.LK_TD_NK_SC) {
        const info = context.backlog[String(valueAt('Ma_TD_Ref') || '').trim()];
        return info && info.date ? info.date : null;
    }
    if (sheetName === SHEET_NAMES.LS_DAI_TU_DC) return parseDateSafe(valueAt('Ngay_Gio_BD_Dai_Tu'));
    const dateColumnIndex = findArchivingDateColumn_(headers, sheetName);
    return dateColumnIndex === -1 ? null : parseDateSafe(row[dateColumnIndex]);
}

/** Khóa ổn định dùng để chạy lại lưu trữ mà không tạo dòng trùng. */
function getArchiveRowKey_(sheetName, row, headers) {
    const valueAt = function(header) {
        const idx = headers.indexOf(header);
        return idx === -1 ? '' : String(row[idx] === null || row[idx] === undefined ? '' : row[idx]).trim();
    };
    if (sheetName === SHEET_NAMES.NK_SC) return valueAt('Ma_NK');
    if (sheetName === SHEET_NAMES.LS_GIO_HD || sheetName === SHEET_NAMES.LS_GH) return valueAt('Ma_LSGH');
    if (sheetName === SHEET_NAMES.LS_GIO_DC) return valueAt('Ma_LSGDC');
    if (sheetName === SHEET_NAMES.LS_CV_SC) return valueAt('Ma_LS_CV');
    if (sheetName === SHEET_NAMES.NK_BD) return valueAt('Ma_NK_BD');
    if (sheetName === SHEET_NAMES.LS_PHIEN_BD) return valueAt('Ma_Phien_BD');
    if (sheetName === SHEET_NAMES.LS_DAI_TU_DC) return valueAt('Ma_Dai_Tu');
    if (sheetName === SHEET_NAMES.TON_DONG_PT) return valueAt('Ma_TD');
    if (sheetName === SHEET_NAMES.LK_TD_NK_SC) return [valueAt('Ma_TD_Ref'), valueAt('Ma_NK_SC_Ref')].join('|');
    if (sheetName === SHEET_NAMES.LS_AUDIT_LOG) {
        const inValue = valueAt('Ngay_Gio_IN');
        return [valueAt('Ma_NV_Ref'), inValue, valueAt('Chi_Tiet')].join('|');
    }
    return '';
}

/** Xem trước số dòng sẽ được lưu trữ; không ghi hoặc xóa dữ liệu. */
function getArchivePreview(year) {
    requireManagerSession_();
    const targetYear = parseInt(year, 10);
    const currentYear = new Date().getFullYear();
    if (isNaN(targetYear) || targetYear >= currentYear) {
        throw new Error('Chỉ có thể xem trước dữ liệu của một năm đã kết thúc.');
    }

    const ss = getSS_();
    const relationshipContext = buildAnnualArchiveRelationshipContext_();
    const requiresDeepArchive = targetYear <= currentYear - DEEP_ARCHIVE_RETENTION_YEARS;
    const deepArchiveConfigured = Boolean((typeof recoveryProperties_ === 'function' ? recoveryProperties_() : PropertiesService.getScriptProperties()).getProperty('DEEP_ARCHIVE_SS_ID'));
    const details = [];
    let totalRows = 0;
    getAnnualArchiveSheetNames_().forEach(sheetName => {
        const sheet = ss.getSheetByName(sheetName);
        let count = 0;
        if (sheet && sheet.getLastRow() >= 4) {
            const headers = getSheetHeaders_(sheetName);
            const values = sheet.getRange(4, 1, sheet.getLastRow() - 3, sheet.getLastColumn()).getValues();
            values.forEach(row => {
                const dateObj = getArchiveRowDate_(sheetName, row, headers, relationshipContext);
                if (dateObj && !isNaN(dateObj.getTime()) && dateObj.getFullYear() === targetYear && isArchiveRowEligible_(sheetName, row, headers, relationshipContext)) {
                    count++;
                }
            });
        }
        if (requiresDeepArchive) {
            const annualSheet = ss.getSheetByName(`${sheetName}_${targetYear}`);
            if (annualSheet && annualSheet.getLastRow() >= 4) count += annualSheet.getLastRow() - 3;
        }
        details.push({ sheetName: sheetName, count: count });
        totalRows += count;
    });
    return {
        success: true,
        year: targetYear,
        totalRows: totalRows,
        details: details,
        destination: requiresDeepArchive ? 'Kho lưu trữ sâu' : 'QLBT_TBI',
        requiresDeepArchive: requiresDeepArchive,
        deepArchiveConfigured: deepArchiveConfigured,
        canArchive: !requiresDeepArchive || deepArchiveConfigured
    };
}

/** Trạng thái gọn cho màn hình Lưu trữ & Bảo trì. */
function getArchivingStatus() {
    requireManagerSession_();
    const props = (typeof recoveryProperties_ === 'function' ? recoveryProperties_() : PropertiesService.getScriptProperties());
    const triggerEnabled = ScriptApp.getProjectTriggers().some(function(trigger) {
        return trigger.getHandlerFunction() === 'autoArchiveOldData';
    });
    return {
        success: true,
        triggerEnabled: triggerEnabled,
        scheduleLabel: 'Trong khoảng 01:00–02:00 Chủ Nhật hàng tuần',
        lastRunAt: props.getProperty('ARCHIVE_LAST_RUN_AT') || '',
        lastSuccess: props.getProperty('ARCHIVE_LAST_SUCCESS') || '',
        lastMessage: props.getProperty('ARCHIVE_LAST_MESSAGE') || '',
        deepArchiveConfigured: Boolean(props.getProperty('DEEP_ARCHIVE_SS_ID')),
        retentionYears: DEEP_ARCHIVE_RETENTION_YEARS,
        sheetNames: getAnnualArchiveSheetNames_()
    };
}

/**
 * Thực hiện di chuyển dữ liệu cũ cho một sheet cụ thể.
 */
function performArchivingForSheet_(ss, sheetName, currentYear, targetYear, targetMonth, relationshipContext) {
    restoreInterruptedArchive_(ss, sheetName);
    const sheet = ss.getSheetByName(sheetName);
    if (!sheet || sheet.getLastRow() < 4) return { archivedCount: 0 };

    const headers = getSheetHeaders_(sheetName).map(value => String(value || '').trim());
    const lastRow = sheet.getLastRow();
    const lastCol = sheet.getLastColumn();
    const values = archiveReadRows_(sheet, 4, lastRow - 3, lastCol);

    const toArchive = {}; // { year: [rows] }
    const toKeep = [];

    values.forEach(row => {
        const dateObj = getArchiveRowDate_(sheetName, row, headers, relationshipContext);

        if (dateObj && !isNaN(dateObj.getTime())) {
            const rowYear = dateObj.getFullYear();
            const rowMonth = dateObj.getMonth() + 1; // 1-12

            const isCompletable = isArchiveRowEligible_(sheetName, row, headers, relationshipContext);

            // Kiểm tra khớp năm và tháng
            let isYearMatch = targetYear ? (rowYear == targetYear) : (rowYear < currentYear);
            let isMonthMatch = targetMonth ? (rowMonth == targetMonth) : true;

            if (isYearMatch && isMonthMatch && isCompletable) {
                if (!toArchive[rowYear]) toArchive[rowYear] = [];
                toArchive[rowYear].push(row);
                return;
            }
        }
        toKeep.push(row);
    });

    let archivedCount = 0;
    // Thực hiện ghi vào các sheet Archive
    for (const year in toArchive) {
        const targetSheetName = `${sheetName}_${year}`;
        let targetSheet = ss.getSheetByName(targetSheetName);

        if (!targetSheet) {
            targetSheet = ss.insertSheet(targetSheetName);
            sheet.getRange(3, 1, 1, lastCol).copyTo(targetSheet.getRange(3, 1));
            targetSheet.setFrozenRows(3);
        }

        const targetLastRow = targetSheet.getLastRow();
        const rowsToArchive = toArchive[year];
        archiveAssertHeaders_(targetSheet, headers);
        const existingRows = archiveReadRows_(targetSheet, 4, Math.max(0, targetLastRow - 3), lastCol);
        const rowsToWrite = archiveMergeRows_(sheetName, rowsToArchive, existingRows, headers);

        // Cập nhật STT cho dữ liệu archive
        const sttIdx = headers.indexOf('STT');
        if (sttIdx !== -1 && rowsToWrite.length > 0) {
            let nextStt = targetLastRow > 3 ? (parseInt(targetSheet.getRange(targetLastRow, sttIdx + 1).getValue()) || 0) + 1 : 1;
            rowsToWrite.forEach(r => r[sttIdx] = nextStt++);
        }

        if (rowsToWrite.length > 0) {
            targetSheet.getRange(targetLastRow + 1, 1, rowsToWrite.length, lastCol).setValues(rowsToWrite);
        }
        SpreadsheetApp.flush();
        archiveVerifyRows_(sheetName, rowsToArchive, targetSheet, headers);
        invalidateSheetCaches_(targetSheetName);
        // Tính cả dòng đã có ở đích: lần chạy lại sẽ dọn phần nguồn còn sót mà không ghi trùng.
        archivedCount += rowsToArchive.length;
    }

    // Cập nhật lại sheet gốc (Xóa trắng và ghi lỗi toKeep)
    if (archivedCount > 0) {
        const keepRows = toKeep.map(row => row.slice());
        if (toKeep.length > 0) {
            // Sắp xếp lại STT cho sheet hiện hành
            const sttIdx = headers.indexOf('STT');
            if (sttIdx !== -1) {
                let nextStt = 1;
                keepRows.forEach(r => r[sttIdx] = nextStt++);
            }
        }
        compactArchiveSourceSafely_(ss, sheet, headers, values, keepRows);
        // Xóa cache
        clearExecCache(sheetName);
        clearShortTermCacheForSheet_(sheetName);
    }

    return { archivedCount };
}

/** Các năm sheet archive trong file chính đã đến hạn chuyển kho sâu. */
function getDueDeepArchiveYears_(ss, currentYear, targetYear) {
    const allowed = new Set(getAnnualArchiveSheetNames_());
    const years = new Set();
    ss.getSheets().forEach(function(sheet) {
        const match = /^(.*)_(\d{4})$/.exec(sheet.getName());
        if (!match || !allowed.has(match[1])) return;
        const year = parseInt(match[2], 10);
        if (year > currentYear - DEEP_ARCHIVE_RETENTION_YEARS) return;
        if (targetYear && year !== parseInt(targetYear, 10)) return;
        years.add(year);
    });
    return Array.from(years).sort(function(a, b) { return a - b; });
}

/**
 * Ghi và kiểm tra toàn bộ nhóm sheet của một năm trước khi xóa bất kỳ sheet nguồn nào.
 * Lần chạy lại không tạo trùng nhờ khóa nghiệp vụ của từng sheet.
 */
function moveAnnualArchiveYearToDeep_(mainSs, deepSs, year) {
    const prepared = [];
    getAnnualArchiveSheetNames_().forEach(function(baseSheetName) {
        const archiveSheetName = `${baseSheetName}_${year}`;
        const sourceSheet = mainSs.getSheetByName(archiveSheetName);
        if (!sourceSheet) return;
        if (sourceSheet.getLastRow() < 3 || sourceSheet.getLastColumn() < 1) {
            throw new Error(`Sheet ${archiveSheetName} không có tiêu đề hợp lệ.`);
        }
        const lastColumn = sourceSheet.getLastColumn();
        const headers = sourceSheet.getRange(3, 1, 1, lastColumn).getValues()[0].map(function(value) { return String(value || '').trim(); });
        const sourceRows = sourceSheet.getLastRow() >= 4
            ? archiveReadRows_(sourceSheet, 4, sourceSheet.getLastRow() - 3, lastColumn)
            : [];
        let targetSheet = deepSs.getSheetByName(archiveSheetName);
        if (!targetSheet) {
            targetSheet = deepSs.insertSheet(archiveSheetName);
            targetSheet.getRange(3, 1, 1, lastColumn).setValues([headers]);
            targetSheet.setFrozenRows(3);
        } else {
            if (targetSheet.getLastRow() < 3 || targetSheet.getLastColumn() < 1) {
                throw new Error(`Sheet ${archiveSheetName} trong kho sâu chưa có tiêu đề hợp lệ.`);
            }
            const targetHeaders = targetSheet.getRange(3, 1, 1, targetSheet.getLastColumn()).getValues()[0]
                .map(function(value) { return String(value || '').trim(); });
            if (targetHeaders.length !== headers.length || targetHeaders.some(function(value, index) { return value !== headers[index]; })) {
                throw new Error(`Tiêu đề ${archiveSheetName} trong kho sâu không khớp file chính.`);
            }
        }

        const existingRows = archiveReadRows_(targetSheet, 4, Math.max(0, targetSheet.getLastRow() - 3), lastColumn);
        const rowsToWrite = archiveMergeRows_(baseSheetName, sourceRows, existingRows, headers);
        if (rowsToWrite.length) {
            targetSheet.getRange(targetSheet.getLastRow() + 1, 1, rowsToWrite.length, lastColumn).setValues(rowsToWrite);
        }
        SpreadsheetApp.flush();
        archiveVerifyRows_(baseSheetName, sourceRows, targetSheet, headers);
        prepared.push({ sheet: sourceSheet, sheetName: archiveSheetName, rowCount: sourceRows.length });
    });

    let movedRows = 0;
    prepared.forEach(function(item) {
        mainSs.deleteSheet(item.sheet);
        invalidateSheetCaches_(item.sheetName);
        movedRows += item.rowCount;
    });
    return { movedRows: movedRows, movedSheets: prepared.map(function(item) { return item.sheetName; }) };
}

/** Chuyển các sheet năm đã quá thời hạn 2 năm từ file chính sang kho sâu. */
function moveDueAnnualArchivesToDeep_(mainSs, currentYear, targetYear) {
    const dueYears = getDueDeepArchiveYears_(mainSs, currentYear, targetYear);
    if (!dueYears.length) return { movedRows: 0, movedSheets: [], years: [] };
    const deepSs = getDeepSS_();
    if (!deepSs) {
        throw new Error(`Cần cấu hình ID kho sâu trước khi chuyển dữ liệu năm ${dueYears.join(', ')}.`);
    }
    if (deepSs.getId() === mainSs.getId()) throw new Error('Kho lưu trữ sâu phải là một Spreadsheet khác file QLBT_TBI.');

    let movedRows = 0;
    let movedSheets = [];
    dueYears.forEach(function(year) {
        const result = moveAnnualArchiveYearToDeep_(mainSs, deepSs, year);
        movedRows += result.movedRows;
        movedSheets = movedSheets.concat(result.movedSheets);
    });
    return { movedRows: movedRows, movedSheets: movedSheets, years: dueYears };
}

/**
 * API: Lưu cấu hình ID Kho lưu trữ sâu.
 */
function saveDeepArchiveConfig(id) {
    requireManagerSession_();
    if (!id || id.trim() === '') {
        (typeof recoveryProperties_ === 'function' ? recoveryProperties_() : PropertiesService.getScriptProperties()).deleteProperty('DEEP_ARCHIVE_SS_ID');
        bumpSheetVersion_('CONFIG_ARCHIVE');
        return { success: true, message: "Đã xóa cấu hình Kho lưu trữ sâu." };
    }

    try {
        // Kiểm tra xem ID có hợp lệ không bằng cách thử mở nó
        const ss = SpreadsheetApp.openById(id.trim());
        if (ss.getId() === getSS_().getId()) {
            return { success: false, message: "Kho lưu trữ sâu phải là một Spreadsheet khác file QLBT_TBI." };
        }
        (typeof recoveryProperties_ === 'function' ? recoveryProperties_() : PropertiesService.getScriptProperties()).setProperty('DEEP_ARCHIVE_SS_ID', id.trim());
        GLOBAL_DEEP_SS = ss;
        bumpSheetVersion_('CONFIG_ARCHIVE');
        return { success: true, message: `Thành công! Đã kết nối với file: ${ss.getName()}` };
    } catch (e) {
        return { success: false, message: "ID không hợp lệ hoặc bạn không có quyền truy cập file này." };
    }
}

/**
 * API: Lấy cấu hình hiện tại.
 */
function getDeepArchiveConfig() {
    requireManagerSession_();
    return {
        id: (typeof recoveryProperties_ === 'function' ? recoveryProperties_() : PropertiesService.getScriptProperties()).getProperty('DEEP_ARCHIVE_SS_ID') || '',
        threshold: DEEP_ARCHIVE_RETENTION_YEARS
    };
}

/**
 * Tạo cảnh báo cấu hình kho sâu mà không mở Spreadsheet kho sâu.
 * Cảnh báo bắt đầu từ 01/10 của năm trước lần chuyển kho sâu đầu tiên.
 */
function buildDeepArchiveDashboardAlert_(now, configured) {
    const currentDate = now instanceof Date ? now : new Date(now);
    const firstDueYear = DEEP_ARCHIVE_FIRST_DATA_YEAR + DEEP_ARCHIVE_RETENTION_YEARS;
    const warningStart = new Date(firstDueYear - 1, DEEP_ARCHIVE_WARNING_START_MONTH, 1, 0, 0, 0, 0);
    if (configured || isNaN(currentDate.getTime()) || currentDate < warningStart) {
        return { show: false, configured: Boolean(configured), firstDueYear: firstDueYear };
    }
    return {
        show: true,
        configured: false,
        firstDueYear: firstDueYear,
        message: `Chưa cấu hình kho lưu trữ sâu. Hãy thiết lập trước 01/01/${firstDueYear} để lưu dữ liệu năm ${DEEP_ARCHIVE_FIRST_DATA_YEAR}.`,
        targetView: 'ArchivingSettings'
    };
}

/** API Dashboard: chỉ kiểm tra sự hiện diện của ID nên không làm chậm tải dữ liệu. */
function getDeepArchiveDashboardAlert() {
    requireManagerSession_();
    const configured = Boolean(String((typeof recoveryProperties_ === 'function' ? recoveryProperties_() : PropertiesService.getScriptProperties()).getProperty('DEEP_ARCHIVE_SS_ID') || '').trim());
    return buildDeepArchiveDashboardAlert_(new Date(), configured);
}
function findArchivingDateColumn_(headers, sheetName) {
    // NK_SC chỉ được chuyển khi đã hoàn thành, nhưng phải xếp vào năm bắt đầu sửa chữa
    // vì toàn bộ báo cáo NK_SC đang lọc theo Ngay_Gio_BD.
    if (sheetName === SHEET_NAMES.NK_SC) return headers.indexOf('Ngay_Gio_BD');
    if (sheetName === SHEET_NAMES.LS_GIO_HD) return headers.indexOf('Ngay_Ghi_Nhan'); // THAY ĐỔI: Sửa tên cột chính xác
    if (sheetName === SHEET_NAMES.LS_GIO_DC) return headers.indexOf('Ngay_Ghi_Nhan');
    if (sheetName === SHEET_NAMES.LS_DAI_TU_DC) return headers.indexOf('Ngay_Gio_BD_Dai_Tu');
    if (sheetName === SHEET_NAMES.LS_CV_SC) return headers.indexOf('Ngay_Ghi_Nhan'); // THAY ĐỔI: Dùng Ngày Ghi Nhận
    if (sheetName === SHEET_NAMES.LS_GH) return headers.indexOf('Ngay_Gio_Ghi_Nhan'); // THAY ĐỔI: Dùng Ngày Giờ Ghi Nhận
    if (sheetName === SHEET_NAMES.LS_AUDIT_LOG) return headers.indexOf('Ngay_Gio_IN');
    // Tìm kiếm tương đối nếu không khớp chính xác
    const commonDateFields = ['Ngay', 'Date', 'Time', 'Thoi_Gian'];
    for (const field of commonDateFields) {
        const idx = headers.findIndex(h => h.includes(field));
        if (idx !== -1) return idx;
    }
    return -1;
}

/**
 * Hàm thiết lập Trigger định kỳ cho việc lưu trữ.
 */
function setupArchivingTrigger() {
    requireManagerSession_();
    const triggers = ScriptApp.getProjectTriggers();
    triggers.forEach(t => {
        if (t.getHandlerFunction() === 'autoArchiveOldData') ScriptApp.deleteTrigger(t);
    });

    ScriptApp.newTrigger('autoArchiveOldData')
        .timeBased()
        .onWeekDay(ScriptApp.WeekDay.SUNDAY)
        .atHour(1)
        .create();

    return { success: true, message: "Đã thiết lập lịch tự động. Hệ thống sẽ kiểm tra dữ liệu trong khoảng 01:00–02:00 Chủ Nhật hàng tuần." };
}

/**
 * Xóa cache cho các danh mục tĩnh (Sheet DM_PT, DM_NV, DM_HU_HONG).
 */
function clearStaticCache() {
    requireManagerSession_();
    const staticSheets = [SHEET_NAMES.DM_PT, SHEET_NAMES.DM_NV, SHEET_NAMES.DM_HU_HONG, SHEET_NAMES.NK_SC];

    refreshSheetReadCaches_(staticSheets);

    return { success: true, message: "Đã làm mới cache danh mục và phiếu sửa chữa đang mở." };
}

/**
 * Tìm log mới nhất TRƯỚC một thời điểm cụ thể cho danh sách PT.
 * Hỗ trợ tìm ngược về các năm trước (tối đa lookBackYears).
 * Hàm này giúp xác định chỉ số đầu kỳ khi báo cáo chạy ở năm mới (VD: 2026) nhưng log cuối cùng ở năm cũ (VD: 2025).
 */
/**
 * Tìm log mới nhất TRƯỚC một thời điểm cụ thể cho danh sách PT.
 * Luôn tìm trong sheet chính trước, sau đó tìm ngược về các năm archive.
 */
function findLatestLogsBatch(ptList, targetDate, lookBackYears = 2) {
    const targetYear = targetDate.getFullYear();
    const targetTime = targetDate.getTime();
    const targetDateStr = Utilities.formatDate(targetDate, Session.getScriptTimeZone(), 'yyyy-MM-dd');
    const normalizedPtList = Array.from(new Set((ptList || []).map(p => String(p).trim()).filter(Boolean))).sort();
    if (normalizedPtList.length === 0) return {};

    const APP_CACHE_VERSION = "v3_archive_aware";
    const cache = CacheService.getScriptCache();
    const ptListHash = digestToHex_(normalizedPtList.join('|'));
    const versionSheets = [SHEET_NAMES.LS_GIO_HD];
    for (let versionYear = targetYear; versionYear >= targetYear - lookBackYears; versionYear--) {
        versionSheets.push(`${SHEET_NAMES.LS_GIO_HD}_${versionYear}`);
    }
    const sourceVersion = typeof getSheetVersionToken_ === 'function'
        ? getSheetVersionToken_(versionSheets)
        : '0';
    const cacheKey = `latest_logs_batch_${APP_CACHE_VERSION}_${sourceVersion}_${targetDateStr}_${ptListHash}`;
    const latestCacheStartedAt = Date.now();
    const cached = isPerformanceCacheReadBypassed_() ? null : cache.get(cacheKey);
    if (cached) {
        try {
            const cachedResult = JSON.parse(cached);
            const allFound = normalizedPtList.every(maPt => Object.prototype.hasOwnProperty.call(cachedResult, maPt));
            if (allFound) {
                recordReportCacheMetric_('LATEST_LOGS', 'serviceHit', Date.now() - latestCacheStartedAt, getCachePayloadBytesForDiagnostics_(cached));
                return cachedResult;
            }
        } catch(e) {
            recordReportCacheMetric_('LATEST_LOGS', 'parseError', Date.now() - latestCacheStartedAt, getCachePayloadBytesForDiagnostics_(cached));
        }
    }
    recordReportCacheMetric_('LATEST_LOGS', 'miss', Date.now() - latestCacheStartedAt);

    const result = {};
    const ptsToFind = new Set(normalizedPtList);
    const currentYear = new Date().getFullYear();
    const baselineExecKey = `__REPORT_HOUR_BASELINE__${targetDateStr}`;
    const preloadedBaseline = EXEC_DATA_CACHE[baselineExecKey];
    const preloadedBaselineMap = preloadedBaseline && preloadedBaseline.byPt
        ? preloadedBaseline.byPt
        : {};
    normalizedPtList.forEach(maPt => {
        const baseline = preloadedBaselineMap[maPt];
        if (baseline && Number(baseline.Ngay_Ghi_Nhan_Time) < targetTime) {
            result[maPt] = baseline;
        }
    });

    safeLog(`Code.gs: findLatestLogsBatch - targetDate: ${targetDateStr}, targetTime: ${targetTime}`);

    const _processChunk = (data) => {
        if (!data || data.length === 0) return;
        data.forEach(log => {
            const maPt = String(log.Ma_PT_Ref).trim();
            if (ptsToFind.has(maPt)) {
                const timeMs = getReportRowDateMs_(log, 'Ngay_Ghi_Nhan');
                if (!isNaN(timeMs) && timeMs < targetTime) {
                    // Cập nhật n?u chua có hoặc n?u log này m?i hon (g?n targetTime hon)
                    if (!result[maPt] || timeMs > result[maPt].Ngay_Ghi_Nhan_Time) {
                        result[maPt] = { ...log, Ngay_Ghi_Nhan_Time: timeMs };
                    }
                }
            }
        });
    };

    // BƯỚC 1: Tìm trong sheet CHÍNH trước (LS_GIO_HD)
    if (!(preloadedBaseline && preloadedBaseline.mainSheetScanned === true)) {
        try {
            const mainData = getCachedSheetData_(SHEET_NAMES.LS_GIO_HD);
            _processChunk(mainData);
        } catch (e) {
            safeLog(`Code.gs: findLatestLogsBatch - Main sheet load failed: ${e.message}`);
        }
    }
   // BƯỚC 2: Tìm trong các Archive ngược thời gian
    for (let year = targetYear; year >= targetYear - lookBackYears; year--) {
        // Dữ liệu năm hiện tại luôn nằm trong sheet chính theo quy tắc
        // lưu trữ. Không thử mở sheet LS_GIO_HD_<năm hiện tại> không tồn tại.
        if (year >= currentYear) continue;
        // Optimization: N?u PT d  t m th?y log ? nam sau th  kh ng cần t m ? nam cu hon

        for (const maPt of Array.from(ptsToFind)) {
            //if (result[maPt]) {
            if (result[maPt] && result[maPt].Ngay_Ghi_Nhan_Time < targetTime) {
                const foundYear = new Date(result[maPt].Ngay_Ghi_Nhan_Time).getFullYear();
                if (foundYear > year) ptsToFind.delete(maPt);
            }
        }
        if (ptsToFind.size === 0) break;

        const archiveName = `${SHEET_NAMES.LS_GIO_HD}_${year}`;
        try {
            const archiveData = getCachedSheetData_(archiveName);
            if (archiveData && archiveData.length > 0) {
                _processChunk(archiveData);
                safeLog(`Code.gs: findLatestLogsBatch - Added data from ${archiveName}`);
            }
        } catch (e) {
            // Archive not found, ignore
        }
    }

    // Luu vào Cache (15 phút)
    normalizedPtList.forEach(maPt => {
        if (!Object.prototype.hasOwnProperty.call(result, maPt)) {
            result[maPt] = null;
        }
    });

    let serializedLatest = null;
    try { serializedLatest = JSON.stringify(result); } catch (e) {}
    const latestPayloadBytes = getCachePayloadBytesForDiagnostics_(serializedLatest);
    const latestWriteStartedAt = Date.now();
    try {
        if (serializedLatest === null) throw new Error('Không thể chuyển cache chỉ số gần nhất sang JSON.');
        cache.put(cacheKey, serializedLatest, 900);
        recordReportCacheMetric_('LATEST_LOGS', 'serviceWriteOk', Date.now() - latestWriteStartedAt, latestPayloadBytes);
    } catch(e) {
        recordReportCacheMetric_('LATEST_LOGS', 'serviceWriteFail', Date.now() - latestWriteStartedAt, latestPayloadBytes);
    }

    return result;
}
/**
 * Hàm hỗ trợ parse ngày an toàn, xử lý các định dạng Google Sheets (Date object, dd/mm/yyyy string, yyyy-mm-dd ISO).
 */
function parseDateSafe(val) {
    if (!val) return new Date(NaN);
    if (val instanceof Date) {
        // Kiểm tra tính hợp lệ
        if (isNaN(val.getTime())) return new Date(NaN);
        return val;
    }

    // ƯU TIÊN 0: XỬ LÝ SỐ (GAS Date Serial Number)
    // GAS lưu date dưới dạng số nguyên: số ngày kể từ 30/12/1899 (UTC)
    // Xảy ra khi: cell trong Sheet được format "Number" thay vì "Date/DateTime",
    // hoặc dữ liệu được import/paste từ hệ thống cũ.
    // Ví dụ: 45881.1875 = 12/08/2025 11:30:00 VN (UTC+7)
    // Nếu không xử lý, parseDateSafe trả về NaN → record bị loại khỏi báo cáo!
    if (typeof val === 'number') {
        if (isNaN(val)) return new Date(NaN);
        // Phạm vi hợp lý cho năm 1990–2060 (serial ~32874 ? ~58099)
        if (val > 25000 && val < 75000) {
            // Công thức: (serial - 25569) * 86400 * 1000 = ms từ JS epoch (Jan 1, 1970 UTC)
            // 25569 = số ngày từ GAS epoch (30/12/1899) đến JS epoch (01/01/1970)
            const msFromEpoch = Math.round((val - 25569) * 86400 * 1000);
            const d = new Date(msFromEpoch);
            if (!isNaN(d.getTime())) return d;
        }
        return new Date(NaN);
    }

    const str = String(val).trim();
    if (str === '') return new Date(NaN);

    // ƯU TIÊN 1: Kiểm tra định dạng yyyy-MM-dd hoặc yyyy/MM/dd (Format từ Input <date> )
    // Parse THỦ CÔNG để đảm bảo Local Time thay vì UTC
    const yyyymmddRegex = /^(\d{4})[/-](\d{1,2})[/-](\d{1,2})(?:\s+(\d{1,2}):(\d{1,2})(?::(\d{1,2}))?)?$/;
    const matchYMD = str.match(yyyymmddRegex);
    if (matchYMD) {
        const year = parseInt(matchYMD[1], 10);
        const month = parseInt(matchYMD[2], 10) - 1;
        const day = parseInt(matchYMD[3], 10);
        const hours = parseInt(matchYMD[4] || 0, 10);
        const minutes = parseInt(matchYMD[5] || 0, 10);
        const seconds = parseInt(matchYMD[6] || 0, 10);

        const d = new Date(year, month, day, hours, minutes, seconds);
        if (!isNaN(d.getTime())) return d;
    }

    // ƯU TIÊN 2: Kiểm tra định dạng dd/MM/yyyy hoặc dd-MM-yyyy bẳng Regex
    const ddmmyyyyRegex = /^(\d{1,2})[/-](\d{1,2})[/-](\d{4})(?:\s+(\d{1,2}):(\d{1,2})(?::(\d{1,2}))?)?$/;
    const match = str.match(ddmmyyyyRegex);
    if (match) {
        const day = parseInt(match[1], 10);
        const month = parseInt(match[2], 10) - 1;
        const year = parseInt(match[3], 10);
        const hours = parseInt(match[4] || 0, 10);
        const minutes = parseInt(match[5] || 0, 10);
        const seconds = parseInt(match[6] || 0, 10);

        const d = new Date(year, month, day, hours, minutes, seconds);
        if (!isNaN(d.getTime())) return d;
    }

    // ƯU TIÊN 3: Thử parse các định dạng ISO chuẩn (nếu các regex trên không khớp)
    let d = new Date(str);
    if (!isNaN(d.getTime())) return d;

    return new Date(NaN);
}

function readSheetRecordByKey_(sheet, sheetName, idColumnName, idValueTrimmed) {
    const last = sheet && sheet.getLastRow();
    if (!last || last < 4) return null;
    const headers = sheet.getRange(3, 1, 1, sheet.getLastColumn()).getValues()[0].map(h => String(h).trim());
    const keyIndex = headers.indexOf(idColumnName);
    if (keyIndex < 0) throw new Error('Thiếu cột ' + idColumnName + ' trong ' + sheetName);
    const ids = sheet.getRange(4, keyIndex + 1, last - 3, 1).getValues();
    const index = ids.findIndex(row => String(row[0]).trim() === idValueTrimmed);
    if (index < 0) return null;
    const values = sheet.getRange(index + 4, 1, 1, headers.length).getValues()[0];
    if (String(values[keyIndex]).trim() !== idValueTrimmed) throw new Error('Phiếu đã thay đổi vị trí. Vui lòng tải lại.');
    return {record: Object.fromEntries(headers.map((key, i) => [key, values[i]])), rowIndex: index + 4, sheetName};
}

/**
 * Tìm kiếm một bản ghi trong sheet chính và tất cả các sheet archive liên quan.
 * @param {string} baseSheetName Tên sheet chính (ví dụ: NK_SC).
 * @param {string} idColumnName Tên cột định danh (ví dụ: Ma_NK).
 * @param {string} idValue Giá trị cần tìm.
 * @returns {object|null} { record, sheetName, rowIndex } hoặc null nếu không thấy.
 */
function findRecordInMainAndArchives_(baseSheetName, idColumnName, idValue, readByKey) {
    const idValueTrimmed = String(idValue).trim();
    if (!idValueTrimmed) return null;

    const lookup = sheetName => {
        if (readByKey) {
            const sheet = getSS_().getSheetByName(sheetName) || getDeepSS_()?.getSheetByName(sheetName);
            return readSheetRecordByKey_(sheet, sheetName, idColumnName, idValueTrimmed);
        }
        const data = getCachedSheetData_(sheetName);
        const index = data.findIndex(row => String(row[idColumnName]).trim() === idValueTrimmed);
        return index < 0 ? null : {record: data[index], rowIndex: index + 4, sheetName};
    };
    try {
        const main = lookup(baseSheetName);
        if (main) return main;
    } catch (e) {
        if (readByKey) throw e;
        safeLog(e.message);
    }

    // 2. Dự đoán năm từ ID (Ví dụ: KH25... -> 2025)
    let predictedYear = null;
    const yearMatch = idValueTrimmed.match(/\D+(\d{2})/); // Lấy 2 số đầu tiên sau phần chữ
    if (yearMatch) {
        predictedYear = 2000 + parseInt(yearMatch[1], 10);
    }

    // 3. Duyệt archive. Ưu tiên năm dự đoán trước để tăng tốc.
    const currentYear = new Date().getFullYear();
    const yearsToSearch = [];
    if (predictedYear && predictedYear <= currentYear) yearsToSearch.push(predictedYear);
    for (let y = currentYear; y >= 2024; y--) {
        if (y !== predictedYear) yearsToSearch.push(y);
    }

    for (const year of yearsToSearch) {
        const archiveName = baseSheetName + "_" + year;
        if (archiveName === baseSheetName) continue;

        try {
            const found = lookup(archiveName);
            if (found) return found;
        } catch (e) {
            if (readByKey) throw e;
        }
    }

    return null;
}

// ================================================================
// HE THONG EMAIL TU DONG — QLBT
// ================================================================

function getEmailRecipients_() {
  var raw = (typeof recoveryProperties_ === 'function' ? recoveryProperties_() : PropertiesService.getScriptProperties())
              .getProperty(CONFIG_KEYS.EMAIL_RECIPIENTS) || '';
  if (!raw.trim()) return [];
  return raw.split(',')
    .map(function(e){ return e.trim(); })
    .filter(function(e){ return e.indexOf('@') > 0; })
    .slice(0, 5);
}

function isEmailEnabled_() {
  return (typeof recoveryProperties_ === 'function' ? recoveryProperties_() : PropertiesService.getScriptProperties())
           .getProperty(CONFIG_KEYS.EMAIL_ENABLED) === 'true';
}

function getEmailConfig() {
  requireManagerSession_();
  return getEmailConfig_();
}

function getEmailConfig_() {
  var sp = (typeof recoveryProperties_ === 'function' ? recoveryProperties_() : PropertiesService.getScriptProperties());
  return {
    recipients:       sp.getProperty(CONFIG_KEYS.EMAIL_RECIPIENTS) || '',
    scQuaLauHours:    parseInt(sp.getProperty(CONFIG_KEYS.EMAIL_SC_QUA_LAU_HOURS))   || 36,
    khTruocNgay:      parseInt(sp.getProperty(CONFIG_KEYS.EMAIL_KH_TRUOC_NGAY))      || 2,
    dxNguongPhanTram: parseInt(sp.getProperty(CONFIG_KEYS.EMAIL_DX_NGUONG_PHAN_TRAM))|| 50,
    enabled:          sp.getProperty(CONFIG_KEYS.EMAIL_ENABLED) === 'true'
  };
}

function saveEmailConfig(configData) {
  var session = getCurrentUserSession();
  if (!session.isLoggedIn || session.role !== ROLE_MANAGER)
    throw new Error('Ch\u1ec9 Qu\u1ea3n l\u00fd m\u1edbi c\u00f3 th\u1ec3 c\u1eadp nh\u1eadt c\u1ea5u h\u00ecnh email.');
  var sp = (typeof recoveryProperties_ === 'function' ? recoveryProperties_() : PropertiesService.getScriptProperties());
  var emails = String(configData.recipients || '').split(',')
    .map(function(e){ return e.trim(); })
    .filter(function(e){ return e.indexOf('@') > 0; })
    .slice(0, 5);
  sp.setProperties({
    [CONFIG_KEYS.EMAIL_RECIPIENTS]:emails.join(','),
    [CONFIG_KEYS.EMAIL_SC_QUA_LAU_HOURS]:String(parseInt(configData.scQuaLauHours)||36),
    [CONFIG_KEYS.EMAIL_KH_TRUOC_NGAY]:String(parseInt(configData.khTruocNgay)||2),
    [CONFIG_KEYS.EMAIL_DX_NGUONG_PHAN_TRAM]:String(parseInt(configData.dxNguongPhanTram)||50),
    [CONFIG_KEYS.EMAIL_ENABLED]:configData.enabled?'true':'false'
  }, false);
  bumpSheetVersion_('CONFIG_EMAIL');
  return { success: true, message: '\u0110\u00e3 l\u01b0u c\u1ea5u h\u00ecnh email.' };
}

// ---- Helpers chung ----
function tz_() { return Session.getScriptTimeZone(); }
function fmtDT_(d) {
  if (!d) return '';
  var dt = d instanceof Date ? d : new Date(d);
  return isNaN(dt.getTime()) ? '' :
    Utilities.formatDate(dt, tz_(), 'dd/MM/yyyy HH:mm');
}
function fmtD_(d) {
  if (!d) return '';
  var dt = d instanceof Date ? d : new Date(d);
  return isNaN(dt.getTime()) ? '' :
    Utilities.formatDate(dt, tz_(), 'dd/MM/yyyy');
}
function elapsedLabel_(ms) {
  var h = Math.floor(ms / 3600000);
  var d = Math.floor(h / 24);
  return d > 0 ? (d + ' ng\u00e0y ' + (h % 24) + ' gi\u1edd') : (h + ' gi\u1edd');
}

function emailHeader_(title) {
  return '<div style="font-family:Arial,sans-serif;max-width:720px;margin:0 auto;">'
    + '<div style="background:#1a5276;color:#fff;padding:14px 20px;border-radius:6px 6px 0 0;">'
    + '<h2 style="margin:0;font-size:17px;">' + title + '</h2>'
    + '<p style="margin:3px 0 0;font-size:11px;opacity:.8;">H\u1ec7 th\u1ed1ng Qu\u1ea3n l\u00fd B\u1ea3o tr\u00ec Ph\u01b0\u01a1ng ti\u1ec7n &mdash; '
    + Utilities.formatDate(new Date(), tz_(), 'dd/MM/yyyy HH:mm') + '</p>'
    + '</div>'
    + '<div style="border:1px solid #dee2e6;border-top:none;padding:16px 20px;">';
}
function emailFooter_() {
  return '</div>'
    + '<div style="background:#e9ecef;padding:7px 20px;border-radius:0 0 6px 6px;'
    +   'font-size:11px;color:#6c757d;">Email t\u1ef1 \u0111\u1ed9ng &mdash; Kh\u00f4ng c\u1ea7n tr\u1ea3 l\u1eddi.</div>'
    + '</div>';
}

function sectionTitle_(text, color) {
  color = color || '#1a5276';
  return '<h3 style="font-size:14px;font-weight:bold;color:' + color
    + ';margin:18px 0 8px;padding-bottom:5px;border-bottom:2px solid ' + color + ';">'
    + text + '</h3>';
}

function table_(headers, rows, emptyMsg) {
  if (!rows || rows.length === 0) {
    return '<p style="font-size:13px;color:#27ae60;margin:6px 0;"><i>\u2705 ' + (emptyMsg || 'Kh\u00f4ng c\u00f3 m\u1ee5c n\u00e0o.') + '</i></p>';
  }
  var th = headers.map(function(h){
    return '<th style="background:#1a5276;color:#fff;padding:6px 10px;font-size:12px;'
         + 'text-align:left;border:1px solid #154360;white-space:nowrap;">' + h + '</th>';
  }).join('');
  var tbody = rows.map(function(row, idx){
    var bg = idx % 2 ? '#f0f4f8' : '#ffffff';
    var tds = row.map(function(cell){
      return '<td style="padding:5px 10px;font-size:12px;border:1px solid #dee2e6;vertical-align:top;">'
           + (cell !== null && cell !== undefined ? String(cell) : '') + '</td>';
    }).join('');
    return '<tr style="background:' + bg + ';">' + tds + '</tr>';
  }).join('');
  return '<table style="width:100%;border-collapse:collapse;margin:6px 0 14px;">'
    + '<thead><tr>' + th + '</tr></thead><tbody>' + tbody + '</tbody></table>';
}

// ================================================================
// PHAN TICH DU LIEU DUNG CHUNG CHO CA 2 EMAIL
// ================================================================
function buildDailyData_(cfg) {
  var now    = new Date();
  var dmPt   = getCachedSheetData_(SHEET_NAMES.DM_PT);
  var nkList = getCachedSheetData_(SHEET_NAMES.NK_SC);

  var LOAI_DX = 'D\u1ed9t xu\u1ea5t (\u0110ang ho\u1ea1t \u0111\u1ed9ng)';
  var LOAI_CD = 'Ch\u1ee7 \u0111\u1ed9ng (Kh\u00f4ng ho\u1ea1t \u0111\u1ed9ng)';
  var LOAI_KH = ['S\u1eeda ch\u1eefa c\u00f3 k\u1ebf ho\u1ea1ch', 'K\u1ebf ho\u1ea1ch t\u1eeb Ch\u1ee7 \u0111\u1ed9ng', 'K\u1ebf ho\u1ea1ch t\u1eeb \u0110\u1ed9t xu\u1ea5t'];

  // -- Thong ke PT theo nhom --
  var nhomMap = {};
  dmPt.forEach(function(pt) {
    var nhom = String(pt.Nhom_PT || '').trim() || 'Kh\u00e1c';
    if (!nhomMap[nhom]) nhomMap[nhom] = { hoatDong: 0, duPhong: 0, dangSua: 0, total: 0 };
    var tt = String(pt.Trang_thai || '').trim();
    nhomMap[nhom].total++;
    if (tt === 'Ho\u1ea1t \u0111\u1ed9ng') nhomMap[nhom].hoatDong++;
    // Du phong: khong hien thi trong email
    else if (tt === '\u0110ang s\u1eeda ch\u1eefa' || tt === 'H\u01b0 h\u1ecfng') nhomMap[nhom].dangSua++;
  });

  // -- Tao lookup NK dang sua (Trang_Thai = "Dang Sua Chua") --
  var nkMap = {}; // Ma_PT_Ref -> nk record (chi lay ban moi nhat)
  nkList.forEach(function(nk) {
    if (String(nk.Trang_Thai || '').trim() !== '\u0110ang S\u1eeda Ch\u1eefa') return;
    var maPt = String(nk.Ma_PT_Ref || '').trim();
    if (!nkMap[maPt]) nkMap[maPt] = nk; // lay ban dau tien da loc
  });

  // -- PT dang sua: DX/CD --
  var rowsDXCD = [];
  var canhBaoDXCD = [];
  var thresholdMs = cfg.scQuaLauHours * 3600000;

  // -- PT dang sua: KH --
  var rowsKH = [];
  var canhBaoKHQuaHan = [];
  var canhBaoKHSapHan = [];
  var cutoffSap = new Date(now.getTime() + cfg.khTruocNgay * 86400000);

  dmPt.forEach(function(pt) {
    var tt = String(pt.Trang_thai || '').trim();
    if (tt !== '\u0110ang s\u1eeda ch\u1eefa' && tt !== 'H\u01b0 h\u1ecfng') return;
    var maPt  = String(pt.Ma_PT || '').trim();
    var tenPt = maPt + ' - ' + String(pt.Ten_PT || '').trim();
    var nk    = nkMap[maPt];
    if (!nk) return;
    var loai  = String(nk.Loai_SC || '').trim();
    var bd    = nk.Ngay_Gio_BD instanceof Date ? nk.Ngay_Gio_BD : new Date(nk.Ngay_Gio_BD);
    var isKH  = LOAI_KH.indexOf(loai) >= 0;
    var maNk  = String(nk.Ma_NK || '').trim();
    var moTa  = String(nk.Mo_Ta_HH || '').trim();
    var elapsed = now.getTime() - (isNaN(bd.getTime()) ? now.getTime() : bd.getTime());

    if (isKH) {
      var khKt = nk.Ngay_KH_KT_SC_BD instanceof Date
        ? nk.Ngay_KH_KT_SC_BD : new Date(nk.Ngay_KH_KT_SC_BD || '');
      var khStr = !isNaN(khKt.getTime()) ? fmtDT_(khKt) : '\u2014';
      rowsKH.push([maNk, tenPt, loai, fmtDT_(bd), khStr, elapsedLabel_(elapsed), moTa]);
      if (!isNaN(khKt.getTime())) {
        if (khKt < now)           canhBaoKHQuaHan.push(tenPt + ' (h\u1ea1n: ' + fmtDT_(khKt) + ')');
        else if (khKt <= cutoffSap) canhBaoKHSapHan.push(tenPt + ' (h\u1ea1n: ' + fmtDT_(khKt) + ')');
      }
    } else {
      rowsDXCD.push([maNk, tenPt, loai, fmtDT_(bd), elapsedLabel_(elapsed), moTa]);
      if (elapsed >= thresholdMs) {
        canhBaoDXCD.push(tenPt + ' (' + elapsedLabel_(elapsed) + ')');
      }
    }
  });

  return {
    nhomMap: nhomMap,
    rowsDXCD: rowsDXCD, canhBaoDXCD: canhBaoDXCD,
    rowsKH: rowsKH, canhBaoKHQuaHan: canhBaoKHQuaHan, canhBaoKHSapHan: canhBaoKHSapHan,
    totalDang: rowsDXCD.length + rowsKH.length
  };
}

// Xay dung phan noi dung bao cao ngay (dung cho ca email ngay va tuan)
function buildDailySection_(d, cfg) {
  var html = '';

  // 1. Thong ke PT theo nhom
  html += sectionTitle_('I. T\u00ecnh tr\u1ea1ng Ph\u01b0\u01a1ng ti\u1ec7n');
  var nhomRows = Object.keys(d.nhomMap).map(function(nhom) {
    var g = d.nhomMap[nhom];
    return [nhom, g.total, g.hoatDong, g.dangSua];
  });
  // Tinh tong
  var totals = [0,0,0];
  nhomRows.forEach(function(r){ for(var i=0;i<3;i++) totals[i]+=r[i+1]; });
  nhomRows.push(['<strong>T\u1ed5ng c\u1ed9ng</strong>',
    '<strong>'+totals[0]+'</strong>','<strong>'+totals[1]+'</strong>',
    '<strong>'+totals[2]+'</strong>']);
  html += table_(
    ['Nh\u00f3m PT','T\u1ed5ng','Ho\u1ea1t \u0111\u1ed9ng','\u0110ang SC'],
    nhomRows, ''
  );

  // 2. SC Dot xuat / Chu dong
  html += sectionTitle_('II. SC \u0110\u1ed9t xu\u1ea5t / Ch\u1ee7 \u0111\u1ed9ng \u0111ang th\u1ef1c hi\u1ec7n (' + d.rowsDXCD.length + ' phi\u1ebfu)', '#c0392b');
  html += table_(
    ['M\u00e3 NK','Ph\u01b0\u01a1ng ti\u1ec7n','Lo\u1ea1i SC','B\u1eaft \u0111\u1ea7u','Th\u1eddi gian','N\u1ed9i dung HH'],
    d.rowsDXCD, 'Kh\u00f4ng c\u00f3 phi\u1ebfu \u0110X/C\u0110 \u0111ang s\u1eeda.'
  );
  if (d.canhBaoDXCD.length > 0) {
    html += '<div style="background:#fdecea;border-left:4px solid #dc3545;padding:8px 12px;margin:6px 0 12px;border-radius:3px;">'
      + '<p style="margin:0;font-size:13px;color:#842029;font-weight:bold;">\u26a0\ufe0f C\u1ea3nh b\u00e1o: '
      + d.canhBaoDXCD.length + ' SC v\u01b0\u1ee3t ' + cfg.scQuaLauHours + ' gi\u1edd:</p>'
      + '<ul style="margin:4px 0 0 18px;font-size:12px;color:#842029;">'
      + d.canhBaoDXCD.map(function(s){ return '<li>' + s + '</li>'; }).join('')
      + '</ul></div>';
  }

  // 3. SC Ke hoach
  html += sectionTitle_('III. SC K\u1ebf ho\u1ea1ch \u0111ang th\u1ef1c hi\u1ec7n (' + d.rowsKH.length + ' phi\u1ebfu)', '#1a5276');
  html += table_(
    ['M\u00e3 NK','Ph\u01b0\u01a1ng ti\u1ec7n','Lo\u1ea1i SC','B\u1eaft \u0111\u1ea7u','D\u1ef1 ki\u1ebfn KT','Th\u1eddi gian','N\u1ed9i dung HH'],
    d.rowsKH, 'Kh\u00f4ng c\u00f3 phi\u1ebfu KH \u0111ang s\u1eeda.'
  );
  if (d.canhBaoKHQuaHan.length > 0) {
    html += '<div style="background:#fdecea;border-left:4px solid #dc3545;padding:8px 12px;margin:4px 0 8px;border-radius:3px;">'
      + '<p style="margin:0;font-size:13px;color:#842029;font-weight:bold;">\u26a0\ufe0f '
      + d.canhBaoKHQuaHan.length + ' SC KH \u0111\u00e3 QU\u00c1 H\u1ea0N:</p>'
      + '<ul style="margin:4px 0 0 18px;font-size:12px;color:#842029;">'
      + d.canhBaoKHQuaHan.map(function(s){ return '<li>' + s + '</li>'; }).join('')
      + '</ul></div>';
  }
  if (d.canhBaoKHSapHan.length > 0) {
    html += '<div style="background:#fff3cd;border-left:4px solid #ffc107;padding:8px 12px;margin:4px 0 14px;border-radius:3px;">'
      + '<p style="margin:0;font-size:13px;color:#664d03;font-weight:bold;">\u23f0 '
      + d.canhBaoKHSapHan.length + ' SC KH s\u1eafp \u0111\u1ebfn h\u1ea1n (trong ' + cfg.khTruocNgay + ' ng\u00e0y):</p>'
      + '<ul style="margin:4px 0 0 18px;font-size:12px;color:#664d03;">'
      + d.canhBaoKHSapHan.map(function(s){ return '<li>' + s + '</li>'; }).join('')
      + '</ul></div>';
  }
  return html;
}

// ================================================================
// HANDLER TƯƠNG THÍCH — trigger cũ sẽ chuyển sang email tổng hợp.
// setupEmailTriggers() sẽ thay ba trigger cũ bằng một trigger 08:00.
// ================================================================
function sendEmailHangNgay(e) {
  requireInstalledTriggerEvent_('sendEmailHangNgay', e);
  return sendEmailBaoCaoTongHop_({ force: false, testMode: false });
}

function sendEmailHangNgay_() {
  if (!isEmailEnabled_()) return;
  var cfg        = getEmailConfig_();
  var recipients = getEmailRecipients_();
  if (!recipients.length) return;

  var d   = buildDailyData_(cfg);
  var now = Utilities.formatDate(new Date(), tz_(), 'dd/MM/yyyy');

  var html = emailHeader_('B\u00e1o c\u00e1o H\u00e0ng ng\u00e0y &mdash; ' + now);
  html += buildDailySection_(d, cfg);
  html += emailFooter_();

  MailApp.sendEmail({
    to: recipients.join(','),
    subject: '[QLBT] B\u00e1o c\u00e1o ng\u00e0y ' + now
      + ' | \u0110ang SC: ' + d.totalDang
      + (d.canhBaoDXCD.length + d.canhBaoKHQuaHan.length > 0 ? ' | \u26a0\ufe0f C\u1ea3nh b\u00e1o!' : ''),
    htmlBody: html
  });
  Logger.log('Email hang ngay sent -> ' + recipients.join(','));
}

// ================================================================
// HANDLER TƯƠNG THÍCH CHO TRIGGER EMAIL TUẦN CŨ
// ================================================================
function sendEmailHangTuan(e) {
  requireInstalledTriggerEvent_('sendEmailHangTuan', e);
  return sendEmailBaoCaoTongHop_({ force: false, testMode: false });
}

function sendEmailHangTuan_() {
  if (!isEmailEnabled_()) return;
  var cfg        = getEmailConfig_();
  var recipients = getEmailRecipients_();
  if (!recipients.length) return;

  var now   = new Date();
  var day7  = new Date(now.getTime() - 7  * 86400000);
  var day14 = new Date(now.getTime() - 14 * 86400000);

  var nkList = getCachedSheetData_(SHEET_NAMES.NK_SC);

  // Dem so lieu trong tuan
  var cntDX = 0, cntCD = 0, cntKH = 0, cntHT = 0, cntDang = 0, total = 0;
  var cntDX_last = 0, total_last = 0;

  var LOAI_KH_ARR = ['S\u1eeda ch\u1eefa c\u00f3 k\u1ebf ho\u1ea1ch','K\u1ebf ho\u1ea1ch t\u1eeb Ch\u1ee7 \u0111\u1ed9ng','K\u1ebf ho\u1ea1ch t\u1eeb \u0110\u1ed9t xu\u1ea5t'];

  nkList.forEach(function(nk) {
    var bd = nk.Ngay_Gio_BD instanceof Date ? nk.Ngay_Gio_BD : new Date(nk.Ngay_Gio_BD || '');
    if (isNaN(bd.getTime())) return;
    var loai = String(nk.Loai_SC || '').trim();
    var tt   = String(nk.Trang_Thai || '').trim();
    var isDX = loai === '\u0110\u1ed9t xu\u1ea5t (\u0110ang ho\u1ea1t \u0111\u1ed9ng)';
    var isKH = LOAI_KH_ARR.indexOf(loai) >= 0;

    // Tuan nay
    if (bd >= day7 && bd <= now) {
      total++;
      if (isDX) cntDX++;
      else if (loai === 'Ch\u1ee7 \u0111\u1ed9ng (Kh\u00f4ng ho\u1ea1t \u0111\u1ed9ng)') cntCD++;
      else if (isKH) cntKH++;
      if (tt === 'Ho\u00e0n Th\u00e0nh') cntHT++;
      if (tt === '\u0110ang S\u1eeda Ch\u1eefa') cntDang++;
    }
    // Tuan truoc (de so sanh DX)
    if (bd >= day14 && bd < day7) {
      total_last++;
      if (isDX) cntDX_last++;
    }
  });

  // Canh bao DX dot bien
  var pctThis = total > 0 ? Math.round(cntDX / total * 100) : 0;
  var pctLast = total_last > 0 ? Math.round(cntDX_last / total_last * 100) : 0;
  var dxAlert = (pctThis >= cfg.dxNguongPhanTram || pctThis > pctLast + 10);

  // Tong hop tuan
  var fromStr = Utilities.formatDate(day7,  tz_(), 'dd/MM/yyyy');
  var toStr   = Utilities.formatDate(now,   tz_(), 'dd/MM/yyyy');
  var todayStr= Utilities.formatDate(now,   tz_(), 'dd/MM/yyyy');

  var html = emailHeader_('B\u00e1o c\u00e1o H\u00e0ng tu\u1ea7n &mdash; ' + todayStr);

  // Phan 1: Thong ke tuan
  html += sectionTitle_('I. Th\u1ed1ng k\u00ea tu\u1ea7n (' + fromStr + ' \u2014 ' + toStr + ')');
  html += table_(
    ['Ch\u1ec9 ti\u00eau','S\u1ed1 phi\u1ebfu'],
    [
      ['\u0110\u1ed9t xu\u1ea5t (\u0110X)', '<span style="color:#c0392b;font-weight:bold;">' + cntDX + '</span>'],
      ['Ch\u1ee7 \u0111\u1ed9ng (C\u0110)', '<span style="color:#e67e22;font-weight:bold;">' + cntCD + '</span>'],
      ['K\u1ebf ho\u1ea1ch (KH)', '<span style="color:#27ae60;font-weight:bold;">' + cntKH + '</span>'],
      ['<strong>T\u1ed5ng ph\u00e1t sinh</strong>', '<strong>' + total + '</strong>'],
      ['Ho\u00e0n Th\u00e0nh', cntHT],
      ['\u0110ang s\u1eeda t\u1ea1i th\u1eddi \u0111i\u1ec3m b\u00e1o c\u00e1o', cntDang]
    ], ''
  );

  // Canh bao DX dot bien
  if (dxAlert) {
    html += '<div style="background:#fdecea;border-left:4px solid #dc3545;padding:8px 12px;margin:4px 0 14px;border-radius:3px;">'
      + '<p style="margin:0;font-size:13px;color:#842029;font-weight:bold;">\u26a0\ufe0f C\u1ea3nh b\u00e1o \u0110X t\u0103ng \u0111\u1ed9t bi\u1ebfn:</p>'
      + '<p style="margin:4px 0 0;font-size:12px;color:#842029;">'
      + 'Tu\u1ea7n n\u00e0y: <strong>' + pctThis + '%</strong> (' + cntDX + '/' + total + ') &nbsp;|&nbsp; '
      + 'Tu\u1ea7n tr\u01b0\u1edbc: ' + pctLast + '% (' + cntDX_last + '/' + total_last + ') &nbsp;|&nbsp; '
      + 'Ng\u01b0\u1ee1ng: ' + cfg.dxNguongPhanTram + '%</p>'
      + '</div>';
  }

  // Phan 2: Tinh hinh tai thoi diem bao cao (giong email ngay)
  var d = buildDailyData_(cfg);
  html += buildDailySection_(d, cfg);
  html += emailFooter_();

  var subject = '[QLBT] B\u00e1o c\u00e1o tu\u1ea7n ' + fromStr + ' - ' + toStr
    + ' | Ph\u00e1t sinh: ' + total
    + (dxAlert ? ' | \u26a0\ufe0f \u0110X t\u0103ng!' : '');

  MailApp.sendEmail({ to: recipients.join(','), subject: subject, htmlBody: html });
  Logger.log('Email hang tuan sent -> ' + recipients.join(','));
}

// ================================================================
// EMAIL TEST — GUI THANG KHONG KIEM TRA DIEU KIEN
// ================================================================
function testSendEmail() {
  requireManagerSession_();
  var recipients = getEmailRecipients_();
  if (!recipients.length)
    throw new Error('Ch\u01b0a c\u00f3 \u0111\u1ecba ch\u1ec9 email. Vui l\u00f2ng L\u01b0u c\u1ea5u h\u00ecnh tr\u01b0\u1edbc.');
  var result = sendEmailBaoCaoTongHop_({ force: true, testMode: true });
  return {
    success: true,
    message: '\u0110\u00e3 g\u1eedi email ki\u1ec3m tra k\u00e8m file Excel \u0111\u1ebfn: ' + recipients.join(', '),
    fileName: result.fileName,
    sheetLabels: result.sheetLabels
  };
}


// ================================================================
// HANDLER TƯƠNG THÍCH CHO TRIGGER EMAIL THÁNG CŨ
// ================================================================
function sendEmailHangThang(e) {
  requireInstalledTriggerEvent_('sendEmailHangThang', e);
  return sendEmailBaoCaoTongHop_({ force: false, testMode: false });
}

function sendEmailHangThang_() {
  if (!isEmailEnabled_()) return;
  var cfg        = getEmailConfig_();
  var recipients = getEmailRecipients_();
  if (!recipients.length) return;

  var tz    = tz_();
  var now   = new Date();
  // Thang bao cao = thang truoc
  var firstThisMonth = new Date(now.getFullYear(), now.getMonth(), 1);
  var firstLastMonth = new Date(now.getFullYear(), now.getMonth() - 1, 1);
  var lastMonth      = now.getMonth() === 0 ? 12 : now.getMonth();
  var lastMonthYear  = now.getMonth() === 0 ? now.getFullYear() - 1 : now.getFullYear();
  var thangStr = lastMonth + '/' + lastMonthYear;
  // Thang truoc nua (de so sanh)
  var firstPrevMonth = new Date(now.getFullYear(), now.getMonth() - 2, 1);

  var nkList = getCachedSheetData_(SHEET_NAMES.NK_SC);
  var dmPt   = getCachedSheetData_(SHEET_NAMES.DM_PT);

  var ptMap = {};
  dmPt.forEach(function(pt){
    ptMap[String(pt.Ma_PT||'').trim()] = String(pt.Ma_PT||'').trim() + ' - ' + String(pt.Ten_PT||'').trim();
  });

  var LOAI_KH = ['Sửa chữa có kế hoạch','Kế hoạch từ Chủ động','Kế hoạch từ Đột xuất'];

  // -- Dem so lieu thang nay va thang truoc --
  var cur = { dx:0, cd:0, kh:0, ht:0, total:0, tongSCMs:0, countMTTR:0 };
  var prv = { dx:0, cd:0, kh:0, total:0 };
  var ptCount = {};  // dem so lan SC theo PT trong thang
  var khDone = 0, khLate = 0; // KH hoan thanh dung han / tre han

  nkList.forEach(function(nk) {
    var bd = nk.Ngay_Gio_BD instanceof Date ? nk.Ngay_Gio_BD : new Date(nk.Ngay_Gio_BD||'');
    if (isNaN(bd.getTime())) return;
    var loai = String(nk.Loai_SC||'').trim();
    var tt   = String(nk.Trang_Thai||'').trim();
    var isDX = loai === 'Đột xuất (Đang hoạt động)';
    var isCD = loai === 'Chủ động (Không hoạt động)';
    var isKH = LOAI_KH.indexOf(loai) >= 0;
    var maPt = String(nk.Ma_PT_Ref||'').trim();

    // Thang bao cao (thang truoc)
    if (bd >= firstLastMonth && bd < firstThisMonth) {
      cur.total++;
      if (isDX) cur.dx++;
      else if (isCD) cur.cd++;
      else if (isKH) cur.kh++;
      if (tt === 'Hoàn Thành') cur.ht++;
      // MTTR
      var ht = nk.Ngay_Gio_HT instanceof Date ? nk.Ngay_Gio_HT : new Date(nk.Ngay_Gio_HT||'');
      if (tt === 'Hoàn Thành' && !isNaN(ht.getTime())) {
        cur.tongSCMs += (ht.getTime() - bd.getTime());
        cur.countMTTR++;
      }
      // Dem theo PT
      if (!ptCount[maPt]) ptCount[maPt] = 0;
      ptCount[maPt]++;
      // KH dung/tre han
      if (isKH && tt === 'Hoàn Thành') {
        var khKt = nk.Ngay_KH_KT_SC_BD instanceof Date
          ? nk.Ngay_KH_KT_SC_BD : new Date(nk.Ngay_KH_KT_SC_BD||'');
        if (!isNaN(khKt.getTime()) && !isNaN(ht.getTime())) {
          if (ht <= khKt) khDone++; else khLate++;
        }
      }
    }
    // Thang truoc nua (so sanh)
    if (bd >= firstPrevMonth && bd < firstLastMonth) {
      prv.total++;
      if (isDX) prv.dx++;
      else if (isCD) prv.cd++;
      else if (isKH) prv.kh++;
    }
  });

  // Top 5 PT hong nhieu nhat
  var ptArr = Object.keys(ptCount).map(function(mp){
    return { maPt: mp, ten: (ptMap[mp] || mp), count: ptCount[mp] };
  });
  ptArr.sort(function(a,b){ return b.count - a.count; });
  var top5 = ptArr.slice(0, 5);

  // Tinh MTTR trung binh (gio)
  var mttrHours = cur.countMTTR > 0
    ? Math.round(cur.tongSCMs / cur.countMTTR / 3600000 * 10) / 10 : 0;

  // Ty le KH dung han
  var khTotal = khDone + khLate;
  var khPct   = khTotal > 0 ? Math.round(khDone / khTotal * 100) : 100;

  // So sanh voi thang truoc (delta)
  function delta_(cur, prv) {
    if (!prv) return '';
    var d = cur - prv;
    if (d > 0) return ' <span style="color:#c0392b">(+' + d + ')</span>';
    if (d < 0) return ' <span style="color:#27ae60">(' + d + ')</span>';
    return ' <span style="color:#888">(=)</span>';
  }
  function pct_(n, total) {
    return total > 0 ? Math.round(n/total*100) + '%' : '0%';
  }

  // Build HTML
  var html = emailHeader_('B o c o Th ng ' + thangStr);

  // I. Tong quan
  html += sectionTitle_('I. Tồng quan Th ng ' + thangStr);
  html += table_(
    ['Ch? ti u', 'Th ng n y', 'T? l?', 'Th ng tru?c', 'So s nh'],
    [
      [' ?t xu?t ( X)',
        '<span style="color:#c0392b;font-weight:bold">' + cur.dx + '</span>',
        pct_(cur.dx, cur.total),
        prv.dx, delta_(cur.dx, prv.dx)],
      ['Ch? d?ng (Có)',
        '<span style="color:#e67e22;font-weight:bold">' + cur.cd + '</span>',
        pct_(cur.cd, cur.total),
        prv.cd, delta_(cur.cd, prv.cd)],
      ['Kế hoạch (KH)',
        '<span style="color:#27ae60;font-weight:bold">' + cur.kh + '</span>',
        pct_(cur.kh, cur.total),
        prv.kh, delta_(cur.kh, prv.kh)],
      ['<strong>Tồng ph t sinh</strong>',
        '<strong>' + cur.total + '</strong>', '100%',
        '<strong>' + prv.total + '</strong>', delta_(cur.total, prv.total)],
      ['Hoàn Thành', cur.ht, pct_(cur.ht, cur.total), '—', '']
    ], ''
  );

  // II. Hieu qua bao tri
  html += sectionTitle_('II. Hi?u qu? B?o trì');
  var mttrLabel = mttrHours > 0 ? mttrHours + ' giờ/phi?u' : 'Chua có dữ liệu';
  var khLabel   = khTotal > 0
    ? khDone + '/' + khTotal + ' phi?u (' + khPct + '%)'
    : 'Chua có phi?u KH hoàn thành';
  html += table_(
    ['Chệ số', 'K?t qu?', 'Nh?n xét'],
    [
      ['MTTR (thời gian SC trung bình)', mttrLabel,
        mttrHours <= 8 ? '<span style="color:#27ae60">? T?t</span>'
        : mttrHours <= 24 ? '<span style="color:#e67e22">?? Trung bình</span>'
        : '<span style="color:#c0392b">? C?n c?i thi?n</span>'],
      ['KH hoàn thành dúng h?n', khLabel,
        khPct >= 80 ? '<span style="color:#27ae60">?  ?t</span>'
        : khPct >= 60 ? '<span style="color:#e67e22">?? C?n c?i thi?n</span>'
        : '<span style="color:#c0392b">? Y?u</span>'],
      ['T? l?  X', pct_(cur.dx, cur.total),
        cur.total > 0 && cur.dx/cur.total < 0.4
          ? '<span style="color:#27ae60">?  ?t (&lt;40%)</span>'
          : '<span style="color:#c0392b">? Vu?t ngu?ng</span>']
    ], ''
  );

  // III. Top 5 PT hong nhieu nhat
  html += sectionTitle_('III. Top 5 Phương tiện hu h?ng nhi?u nh?t');
  if (top5.length > 0) {
    html += table_(
      ['#','Mã PT','Tên PT','Số lần SC','Nh?n x t'],
      top5.map(function(p, i){
        return [
          i + 1, p.maPt, p.ten,
          '<strong style="color:' + (p.count >= 5 ? '#c0392b' : p.count >= 3 ? '#e67e22' : '#333') + '">' + p.count + '</strong>',
          p.count >= 5 ? '?? Xem xét d?i tu' : p.count >= 3 ? 'Theo dõi' : 'Bình thu?ng'
        ];
      }), 'Không có dữ liệu.'
    );
  }

  // IV. Tinh hinh hien tai
  html += sectionTitle_('IV. Tênh tr?ng hi?n t?i (t?i th?i di?m b o c o)');
  var d = buildDailyData_(cfg);
  html += buildDailySection_(d, cfg);
  html += emailFooter_();

  var subject = '[QLBT] B o c o th ng ' + thangStr
    + ' | Tồng: ' + cur.total + ' phi?u'
    + ' |  X: ' + pct_(cur.dx, cur.total)
    + ' | KH dúng h?n: ' + khPct + '%';

  MailApp.sendEmail({ to: recipients.join(','), subject: subject, htmlBody: html });
  Logger.log('Email hang thang sent -> ' + recipients.join(','));
}

// ================================================================
// THIET LAP TRIGGER
// Chay setupEmailTriggers() 1 lan trong GAS Script Editor
// ================================================================
function setupEmailTriggers() {
  requireManagerSession_();
  ScriptApp.getProjectTriggers().forEach(function(t) {
    var fn = t.getHandlerFunction();
    if (fn === 'sendEmailHangNgay' || fn === 'sendEmailHangTuan' || fn === 'sendEmailHangThang'
        || fn === QLBT_COMBINED_EMAIL_HANDLER_) {
      ScriptApp.deleteTrigger(t);
    }
  });
  ScriptApp.newTrigger(QLBT_COMBINED_EMAIL_HANDLER_)
    .timeBased()
    .everyDays(1)
    .atHour(8)
    .nearMinute(0)
    .inTimezone(QLBT_COMBINED_EMAIL_TIMEZONE_)
    .create();
  Logger.log('Đã thiết lập một trigger email báo cáo tổng hợp quanh 08:00 mỗi ngày.');
  return 'Đã thiết lập một trigger email báo cáo tổng hợp quanh 08:00 mỗi ngày.';
}

function removeEmailTriggers() {
  requireManagerSession_();
  var n = 0;
  ScriptApp.getProjectTriggers().forEach(function(t) {
    var fn = t.getHandlerFunction();
    if (fn === 'sendEmailHangNgay' || fn === 'sendEmailHangTuan' || fn === 'sendEmailHangThang'
        || fn === QLBT_COMBINED_EMAIL_HANDLER_) {
      ScriptApp.deleteTrigger(t); n++;
    }
  });
  return 'Đã xóa ' + n + ' trigger email.';
}
// ================================================================
// HAM LAY DU LIEU XU HUONG THOI GIAN
// params: { period, scopeType, maNhom, maPt }
// period: '1T' | '1Q' | '6T' | '12T'
// scopeType: 'all' | 'nhom' | 'pt'
// ================================================================
// The current month is still open. The forecast target is two steps past the
// last closed month, so each historical trial also skips one month.
function forecastRepairMonth_(counts, target) {
  const forecast = {target, months:counts.length, trials:0, estimate:null};
  if (counts.length < 10 || counts.filter(count => count > 0).length < 3) return forecast;
  const estimates = end => [
    counts[end],
    (counts[end] + counts[end - 1] + counts[end - 2]) / 3
  ];
  const absoluteErrors = [0, 0];
  const residuals = [];
  for (let targetIndex = 4; targetIndex < counts.length; targetIndex++) {
    // At this origin, the immediately preceding month's outcome is still unknown.
    const origin = targetIndex - 2;
    if (origin >= 4) {
      estimates(origin - 2).forEach((estimate, method) => {
        absoluteErrors[method] += Math.abs(counts[origin] - estimate);
      });
    }
    const chosen = absoluteErrors[1] < absoluteErrors[0] ? 1 : 0;
    residuals.push(counts[targetIndex] - estimates(origin)[chosen]);
  }
  // The final origin now knows the last two scored months as well.
  for (let i = Math.max(4, counts.length - 2); i < counts.length; i++) {
    estimates(i - 2).forEach((estimate, method) => {
      absoluteErrors[method] += Math.abs(counts[i] - estimate);
    });
  }
  const method = absoluteErrors[1] < absoluteErrors[0] ? 1 : 0;
  const estimate = estimates(counts.length - 1)[method];
  const mae = residuals.reduce((sum,v) => sum + Math.abs(v), 0) / residuals.length;
  residuals.sort((a,b) => a-b);
  const last = residuals.length - 1;
  return Object.assign(forecast, {
    estimate:Math.round(estimate), method:method ? 'Trung bình 3 tháng gần nhất' : 'Tháng hoàn tất gần nhất',
    trials:residuals.length, mae, baselineMae:absoluteErrors[0] / residuals.length, lastCount:counts[counts.length - 1],
    low:Math.max(0, Math.floor(estimate + Math.min(0, residuals[Math.floor(last * 0.1)]))),
    high:Math.ceil(estimate + Math.max(0, residuals[Math.ceil(last * 0.9)]))
  });
}

function getTrendData(params) {
  requireManagerSession_();
  var period    = params.period    || '6T';
  var scopeType = params.scopeType || 'all';
  var maNhom    = String(params.maNhom || '').trim();
  var maPtFilter= String(params.maPt   || '').trim();

  var tz   = Session.getScriptTimeZone();
  var now  = new Date();
  var today= Utilities.formatDate(now, tz, 'yyyy-MM-dd');

  // Xac dinh danh sach ky (periods) can tinh
  var periods = [];
  var LOAI_KH = ['S\u1eeda ch\u1eefa c\u00f3 k\u1ebf ho\u1ea1ch','K\u1ebf ho\u1ea1ch t\u1eeb Ch\u1ee7 \u0111\u1ed9ng','K\u1ebf ho\u1ea1ch t\u1eeb \u0110\u1ed9t xu\u1ea5t'];
  var isCurrentPartial = false;
  var partialNote = '';

  if (period === '1T') {
    // 6 thang don vi thang
    for (var i = 5; i >= 0; i--) {
      var d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      periods.push({ label: 'T'+(d.getMonth()+1)+'/'+d.getFullYear(), from: new Date(d.getFullYear(),d.getMonth(),1), to: new Date(d.getFullYear(),d.getMonth()+1,0,23,59,59) });
    }
    // Kiem tra thang hien tai co phai partial khong
    if (periods[periods.length-1].to > now) {
      isCurrentPartial = true;
      partialNote = Utilities.formatDate(now, tz, 'dd/MM/yyyy');
      periods[periods.length-1].to = now;
    }

  } else if (period === '1Q') {
    // 4 quy gan nhat
    var curQ = Math.ceil((now.getMonth()+1)/3);
    for (var i = 3; i >= 0; i--) {
      var q = curQ - i;
      var qYear = now.getFullYear();
      while (q <= 0) { q += 4; qYear--; }
      while (q > 4)  { q -= 4; qYear++; }
      var qFrom = new Date(qYear, (q-1)*3, 1);
      var qTo   = new Date(qYear, q*3, 0, 23, 59, 59);
      periods.push({ label: 'Q'+q+'/'+qYear, from: qFrom, to: qTo });
    }
    var lastP = periods[periods.length-1];
    if (lastP.to > now) { isCurrentPartial = true; lastP.to = now; partialNote = Utilities.formatDate(now, tz, 'dd/MM/yyyy'); }

  } else if (period === '6T') {
    // 2 periods: ky nay (6 thang gan nhat) va ky truoc (6 thang lien truoc)
    // Ky truoc: now - 12 thang -> now - 6 thang
    var sixAgo  = new Date(now.getFullYear(), now.getMonth() - 6, now.getDate());
    var twelveAgo= new Date(now.getFullYear(), now.getMonth() - 12, now.getDate());
    var sixAgoStr   = Utilities.formatDate(sixAgo,   tz, 'dd/MM/yyyy');
    var twelveAgoStr= Utilities.formatDate(twelveAgo, tz, 'dd/MM/yyyy');
    var todayStr    = Utilities.formatDate(now, tz, 'dd/MM/yyyy');
    periods.push({ label: twelveAgoStr+' ? '+sixAgoStr,   from: twelveAgo, to: new Date(sixAgo.getTime()-1) });
    periods.push({ label: sixAgoStr+' ? '+todayStr+'*', from: sixAgo,     to: now });
    isCurrentPartial = true;
    partialNote = todayStr;

  } else { // 12T
    // 2 periods: ky nay (12 thang gan nhat) va ky truoc (12 thang lien truoc)
    var twelveAgo2  = new Date(now.getFullYear(), now.getMonth() - 12, now.getDate());
    var twentyFourAgo = new Date(now.getFullYear(), now.getMonth() - 24, now.getDate());
    var twStr  = Utilities.formatDate(twentyFourAgo, tz, 'dd/MM/yyyy');
    var t12Str = Utilities.formatDate(twelveAgo2,    tz, 'dd/MM/yyyy');
    var todStr = Utilities.formatDate(now, tz, 'dd/MM/yyyy');
    periods.push({ label: twStr+' ? '+t12Str,    from: twentyFourAgo, to: new Date(twelveAgo2.getTime()-1) });
    periods.push({ label: t12Str+' ? '+todStr+'*', from: twelveAgo2,    to: now });
    isCurrentPartial = true;
    partialNote = todStr;
  }

  // Cùng một nguồn với báo cáo Đánh giá theo Mục tiêu: đọc cả sheet hiện hành
  // và các sheet NK_SC_YYYY nằm trong đúng khoảng xu hướng. Trước đây chỉ đọc
  // NK_SC hiện hành nên kỳ 6/12 tháng bị thiếu dữ liệu ngay sau khi lưu trữ năm cũ.
  var trendStart = periods[0].from;
  var currentMonth = now.getFullYear() * 12 + now.getMonth();
  var forecastStart = new Date(now.getFullYear(), now.getMonth() - 18, 1);
  var readStart = new Date(Math.min(trendStart.getTime(), forecastStart.getTime()));
  var trendEnd = periods[periods.length - 1].to;
  var trendDependencySheets = [SHEET_NAMES.NK_SC, SHEET_NAMES.DM_PT, SHEET_NAMES.LS_GH];
  for (var year = readStart.getFullYear(); year <= trendEnd.getFullYear(); year++) {
    if (year < now.getFullYear()) trendDependencySheets.push(SHEET_NAMES.NK_SC + '_' + year);
    if (year < now.getFullYear()) trendDependencySheets.push(SHEET_NAMES.LS_GH + '_' + year);
  }
  const trendCacheEntry = tryGetReportResultCache_(
    'getTrendData',
    Object.assign({}, params, {day:today, deadlineVersion:3}),
    trendDependencySheets
  );
  if (trendCacheEntry.hit) return trendCacheEntry.value;

  var trendStartString = Utilities.formatDate(trendStart, tz, 'yyyy-MM-dd');
  var trendEndString = Utilities.formatDate(trendEnd, tz, 'yyyy-MM-dd');
  var nkList = getCombinedDataByRange_(
    SHEET_NAMES.NK_SC,
    Utilities.formatDate(readStart, tz, 'yyyy-MM-dd'),
    trendEndString,
    'Ngay_Gio_BD'
  );
  var dmPt   = getCachedSheetData_(SHEET_NAMES.DM_PT);

  // Loc pham vi
  var validMaPts = null; // null = tat ca
  if (scopeType === 'nhom' && maNhom) {
    validMaPts = {};
    dmPt.forEach(function(pt){
      if (String(pt.Nhom_PT||'').trim() === maNhom) validMaPts[String(pt.Ma_PT||'').trim()] = true;
    });
  } else if (scopeType === 'pt' && maPtFilter) {
    validMaPts = {};
    validMaPts[maPtFilter] = true;
  }

  var groups = new Map(dmPt.map(pt => [String(pt.Ma_PT || '').trim(), String(pt.Nhom_PT || '').trim()]));
  var LOAI_DX = 'Đột xuất (Đang hoạt động)';
  var monthlyDX = Array(18).fill(0);
  var firstObserved = Infinity;
  var scoped = [];
  nkList.forEach(nk => {
    var pt = String(nk.Ma_PT_Ref || '').trim();
    if (validMaPts && !validMaPts[pt]) return;
    var start = parseDateSafe(nk.Ngay_Gio_BD);
    if (!Number.isFinite(start.getTime()) || start > now) return;
    firstObserved = Math.min(firstObserved, start.getTime());
    var index = start.getFullYear() * 12 + start.getMonth() - currentMonth + 18;
    if (index >= 0 && index < 18 && String(nk.Loai_SC || '').trim() === LOAI_DX) monthlyDX[index]++;
    if (start >= trendStart) scoped.push({nk, start});
  });
  var plannedIds = new Set(scoped.filter(row => LOAI_KH.includes(String(row.nk.Loai_SC || '').trim()))
      .map(row => String(row.nk.Ma_NK || '').trim()));
  var extensions = plannedIds.size ? getCombinedDataByRange_(SHEET_NAMES.LS_GH, trendStartString, today,
      'Ngay_Gio_Ghi_Nhan', ['Ma_NK_Ref','Ngay_Gio_Ghi_Nhan','Lan_Gia_Han_Thu','Ngay_KT_Moi']) : [];
  var history = groupPlannedRepairExtensions_(extensions, plannedIds);
  // Tinh chi so tung ky
  var result = {
    periods: periods.map(function(p){ return p.label; }),
    mttr: [], scTotal: [], scDX: [], scCD: [], scKH: [],
    dxPct: [], khPct: [], khOnTime: [], khCompleted: [],
    isCurrentPeriodPartial: isCurrentPartial,
    partialNote: partialNote,
    scopePtStatus: ''
  };
  if (scopeType === 'pt' && maPtFilter) {
    var selectedPt = dmPt.find(function(pt){ return String(pt.Ma_PT || '').trim() === maPtFilter; });
    result.scopePtStatus = selectedPt ? String(selectedPt.Trang_thai || '').trim() : '';
  }

  var LOAI_CD = 'Ch\u1ee7 \u0111\u1ed9ng (Kh\u00f4ng ho\u1ea1t \u0111\u1ed9ng)';
  var targetMonth = new Date(now.getFullYear(), now.getMonth() + 1, 1);
  var coverage = [];
  if (Number.isFinite(firstObserved)) {
    var first = new Date(firstObserved);
    var firstComplete = first.getFullYear() * 12 + first.getMonth() + (first.getDate() > 1 ? 1 : 0);
    coverage = monthlyDX.slice(Math.max(0, firstComplete - currentMonth + 18));
  }
  result.forecast = forecastRepairMonth_(coverage, Utilities.formatDate(targetMonth, tz, 'MM/yyyy'));
  result.forecast.lastMonth = Utilities.formatDate(new Date(now.getFullYear(), now.getMonth()-1, 1), tz, 'MM/yyyy');
  var currentIndex = periods.length - 1 - (isCurrentPartial && (period === '1T' || period === '1Q') ? 1 : 0);
  result.comparison = {indices:[currentIndex - 1, currentIndex], tickets:[[], []]};
  periods.forEach(function(per, periodIndex) {
    var scInPeriod = scoped.filter(row => row.start >= per.from && row.start <= per.to);
    var comparisonSide = result.comparison.indices.indexOf(periodIndex);

    var total = scInPeriod.length;
    var cntDX = 0, cntCD = 0, cntKH = 0;
    var tongMs = 0, cntHT = 0;
    var khDone = 0, khTotal = 0;

    scInPeriod.forEach(function(row) {
      var nk = row.nk;
      var loai = String(nk.Loai_SC||'').trim();
      var tt   = String(nk.Trang_Thai||'').trim();
      var isKH = LOAI_KH.indexOf(loai) >= 0;

      if (loai === LOAI_DX) cntDX++;
      else if (loai === LOAI_CD) cntCD++;
      else if (isKH) cntKH++;

      // MTTR: chi tinh phieu da Hoan Thanh
      var hours = null;
      var late = null;
      if (tt.toLowerCase() === 'hoàn thành') {
        var bd = row.start;
        var ht = parseDateSafe(nk.Ngay_Gio_HT);
        if (!isNaN(bd.getTime()) && !isNaN(ht.getTime()) && ht > bd) {
          tongMs += (ht.getTime() - bd.getTime());
          cntHT++;
          hours = (ht - bd) / 3600000;
        }
      }
      if (isKH) {
        var timing = plannedRepairTiming_(nk, history[String(nk.Ma_NK || '').trim()] || [], today, tz);
        if (timing.completedAt) {
          khTotal++;
          if (timing.onTime) khDone++;
          late = !timing.onTime;
        }
      }
      if (comparisonSide >= 0) {
        var pt = String(nk.Ma_PT_Ref || '').trim();
        result.comparison.tickets[comparisonSide].push({
          id:String(nk.Ma_NK || '').trim(), pt, group:groups.get(pt) || '', fault:String(nk.Ma_HH_Ref || '').trim(),
          hours, dx:loai === LOAI_DX, late
        });
      }
    });

    var mttr = cntHT > 0 ? Math.round(tongMs / cntHT / 3600000 * 10) / 10 : null;
    var dxPct = total > 0 ? Math.round(cntDX / total * 1000) / 10 : null;
    var khPct = khTotal > 0 ? Math.round(khDone / khTotal * 1000) / 10 : null;

    result.mttr.push(mttr);
    result.scTotal.push(total);
    result.scDX.push(cntDX);
    result.scCD.push(cntCD);
    result.scKH.push(cntKH);
    result.dxPct.push(dxPct);
    result.khPct.push(khPct);
    result.khCompleted.push(khTotal);
    result.khOnTime.push(khDone);
  });

  return saveReportResultCache_(trendCacheEntry, result);
}

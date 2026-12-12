// A hidden technical snapshot lets the separate Backup Controller recover
// configuration and business state without reading another project's Properties.
const QLBT_RECOVERY_STATE_SHEET_ = '_QLBT_DR_STATE';
const QLBT_RECOVERY_CONFIG_KEYS_ = Object.freeze([
  'AGE_FACTORS_CONFIG', 'CACHE_EXPIRATION_SECONDS', 'EMAIL_DX_NGUONG_PHAN_TRAM', 'EMAIL_ENABLED',
  'EMAIL_KH_TRUOC_NGAY', 'EMAIL_RECIPIENTS', 'EMAIL_SC_QUA_LAU_HOURS', 'MANAGER_IDLE_TIMEOUT',
  'OPERATOR_IDLE_TIMEOUT', 'REPAIR_CONVERSION_THRESHOLD_HOURS', 'KPI_REGRESSION_BASELINE_V2_JSON',
  'CALC_STATS_BASELINE_V1_JSON', 'REPORT_SUMMARY_BASELINE_V1_JSON', 'DEEP_ARCHIVE_SS_ID',
  'CHECKLIST_PENDING_METER_CONFIRMATIONS_V1', 'AUTO_IMPORT_FILE_STATUS_JSON',
  'AUTO_IMPORT_LAST_RESULT_JSON', 'AUTO_IMPORT_LAST_RUN_AT'
]);
var QLBT_RECOVERY_WRITE_DEPTH_ = 0;
var QLBT_RECOVERY_PROPERTIES_DIRTY_ = false;
var QLBT_RECOVERY_WRITE_FAILED_ = false;
var QLBT_RECOVERY_STATE_SHEET_CACHE_;

function recoveryPropertyAllowed_(key) {
  return QLBT_RECOVERY_CONFIG_KEYS_.includes(key) || /^CHECKLIST_LAST_ROW_/.test(key) || /^AUTO_IMPORT_OPEN_HOUR_ISSUES_V1_/.test(key);
}

function recoveryStateSheet_() {
  if (QLBT_RECOVERY_STATE_SHEET_CACHE_ === undefined) QLBT_RECOVERY_STATE_SHEET_CACHE_ = getSS_().getSheetByName(QLBT_RECOVERY_STATE_SHEET_);
  return QLBT_RECOVERY_STATE_SHEET_CACHE_;
}

function writeRecoveryStateSnapshot_(sheet) {
  const raw = PropertiesService.getScriptProperties().getProperties(), properties = {};
  Object.keys(raw).sort().filter(recoveryPropertyAllowed_).forEach(key => properties[key] = raw[key]);
  const payload = JSON.stringify({schemaVersion:1, capturedAt:new Date().toISOString(), properties:properties});
  const rows = [];
  for (let i = 0; i < payload.length; i += 40000) rows.push([rows.length + 1, payload.slice(i, i + 40000)]);
  const oldRows = Math.max(0, sheet.getLastRow() - 3);
  sheet.getRange(4, 1, rows.length, 2).setValues(rows);
  if (oldRows > rows.length) sheet.getRange(4 + rows.length, 1, oldRows - rows.length, 2).clearContent();
  SpreadsheetApp.flush();
  sheet.getRange(2, 1, 1, 2).setValues([['R' + Date.now() + '-' + Utilities.getUuid(), 'READY']]);
  SpreadsheetApp.flush();
}

function beginRecoveryTrackedWrite_() {
  const sheet = recoveryStateSheet_();
  if (!sheet) return false; // not initialized: backup refuses to certify completeness
  if (!QLBT_RECOVERY_WRITE_DEPTH_) {
    const state = sheet.getRange(2, 1, 1, 2).getValues()[0];
    if (state[1] !== 'READY') throw new Error('Dấu mốc sao lưu chưa sẵn sàng. Hãy kiểm tra giao dịch bị ngắt và chuẩn bị lại trạng thái phục hồi trước khi ghi.');
    sheet.getRange(2, 1, 1, 2).setValues([['W' + Date.now() + '-' + Utilities.getUuid(), 'WRITING']]);
    SpreadsheetApp.flush();
    QLBT_RECOVERY_PROPERTIES_DIRTY_ = false;
    QLBT_RECOVERY_WRITE_FAILED_ = false;
  }
  QLBT_RECOVERY_WRITE_DEPTH_++;
  return true;
}

function endRecoveryTrackedWrite_(tracked) {
  if (!tracked) return;
  QLBT_RECOVERY_WRITE_DEPTH_--;
  if (!QLBT_RECOVERY_WRITE_DEPTH_) {
    const sheet = recoveryStateSheet_();
    // A failed rollback needs review before a new backup can be certified.
    if (QLBT_RECOVERY_WRITE_FAILED_) return;
    if (QLBT_RECOVERY_PROPERTIES_DIRTY_) writeRecoveryStateSnapshot_(sheet);
    else {
      sheet.getRange(2, 1, 1, 2).setValues([['R' + Date.now() + '-' + Utilities.getUuid(), 'READY']]);
      SpreadsheetApp.flush();
    }
  }
}

/** Preserve the Properties API; only restorable mutations update the mirror. */
function recoveryProperties_() {
  const base = PropertiesService.getScriptProperties(), wrapper = {};
  ['getProperty', 'getProperties', 'getKeys'].forEach(name => wrapper[name] = function() { return base[name].apply(base, arguments); });
  ['setProperty', 'setProperties', 'deleteProperty', 'deleteAllProperties'].forEach(name => {
    wrapper[name] = function() {
      const args = arguments;
      const keys = name === 'setProperties' ? Object.keys(args[0] || {}) : name === 'deleteAllProperties' ? base.getKeys() : [String(args[0])];
      const restorable = keys.some(recoveryPropertyAllowed_) || name === 'setProperties' && args[1] === true && base.getKeys().some(recoveryPropertyAllowed_);
      const sharedLock = restorable && !QLBT_RECOVERY_WRITE_DEPTH_ ? LockService.getScriptLock() : null;
      const lock = sharedLock && !(typeof sharedLock.hasLock === 'function' && sharedLock.hasLock()) ? sharedLock : null;
      if (lock) lock.waitLock(30000);
      let tracked = false;
      try {
        tracked = restorable ? beginRecoveryTrackedWrite_() : false;
        if (tracked) QLBT_RECOVERY_PROPERTIES_DIRTY_ = true;
        base[name].apply(base, args);
        return wrapper;
      } finally {
        try { endRecoveryTrackedWrite_(tracked); }
        finally { if (lock) lock.releaseLock(); }
      }
    };
  });
  return wrapper;
}

/** Run explicitly by a manager after installing/upgrading code; no trigger/deployment change. */
function prepareDisasterRecoveryState() {
  requireManagerSession_();
  const lock = LockService.getScriptLock();
  lock.waitLock(30000);
  try {
    const ss = getSS_();
    if (ss.getSheets().some(s => s.getName().indexOf('__QLBT_ARCHIVE_RECOVERY_') === 0)) throw new Error('Còn bản phục hồi lưu trữ; hoàn tất phục hồi trước khi chuẩn bị sao lưu.');
    let sheet = ss.getSheetByName(QLBT_RECOVERY_STATE_SHEET_);
    if (!sheet) sheet = ss.insertSheet(QLBT_RECOVERY_STATE_SHEET_);
    QLBT_RECOVERY_STATE_SHEET_CACHE_ = sheet;
    sheet.getRange(1, 1, 3, 2).setValues([['QLBT_DR_STATE', 1], ['PREPARING', 'WRITING'], ['Chunk', 'JSON']]);
    writeRecoveryStateSnapshot_(sheet);
    sheet.hideSheet();
    return {success:true, message:'Đã chuẩn bị bản cấu hình và trạng thái phục hồi. Backup Controller có thể xác minh bản sao đầy đủ.'};
  } finally { lock.releaseLock(); }
}

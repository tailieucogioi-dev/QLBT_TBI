const DR_CONTROLLER_VERSION = '2026.08.25-LATEST-v2';

const DR_KEYS = Object.freeze({
  ENVIRONMENT: 'DR_ENVIRONMENT',
  EXPECTED_SCRIPT_ID: 'DR_EXPECTED_SCRIPT_ID',
  SOURCE_SPREADSHEET_ID: 'DR_SOURCE_SPREADSHEET_ID',
  SOURCE_SCRIPT_ID: 'DR_SOURCE_SCRIPT_ID',
  RECOVERY_TEMPLATE_SPREADSHEET_ID: 'DR_RECOVERY_TEMPLATE_SPREADSHEET_ID',
  RECOVERY_TEMPLATE_SCRIPT_ID: 'DR_RECOVERY_TEMPLATE_SCRIPT_ID',
  RECOVERY_TARGET_SCRIPT_ID: 'DR_RECOVERY_TARGET_SCRIPT_ID',
  BACKUP_ROOT_FOLDER_ID: 'DR_BACKUP_ROOT_FOLDER_ID',
  ALERT_EMAIL: 'DR_ALERT_EMAIL',
  GIT_TAG: 'DR_SOURCE_GIT_TAG',
  DEPLOYMENT_ID: 'DR_SOURCE_DEPLOYMENT_ID',
  LOG_SPREADSHEET_ID: 'DR_LOG_SPREADSHEET_ID'
});

const DR_ENVIRONMENT = 'BACKUP_CONTROLLER';
const DR_SOURCE_FILE_PREFIX = 'QLBT_TBI_BACKUP_';
const DR_RECOVERY_FILE_PREFIX = 'QLBT_TBI_RECOVERY_';
const DR_METADATA_PREFIX = 'QLBT_DR_METADATA_';
const DR_FOLDER_NAMES = Object.freeze({
  HOURLY: '01_SNAPSHOT_6H',
  DAILY: '02_DAILY_30D',
  WEEKLY: '03_WEEKLY_12W',
  METADATA: '04_METADATA',
  SOURCE: '05_SOURCE',
  RECOVERY: '06_RECOVERY_TEST'
});

const DR_RETENTION_DAYS = Object.freeze({
  HOURLY: 7,
  DAILY: 30,
  WEEKLY: 84,
  METADATA: 90,
  SOURCE: 90
});

const DR_REQUIRED_HEADERS = Object.freeze({
  DM_PT: ['Ma_PT'],
  DM_NV: ['Ma_NV', 'Vai_Tro'],
  DM_HU_HONG: ['Ma_HH'],
  NK_SC: ['Ma_NK', 'Ma_PT_Ref'],
  LS_GH: ['Ma_LSGH', 'Ma_NK_Ref'],
  LS_GIO_HD: ['Ma_LSGH', 'Ma_PT_Ref'],
  PHAN_CONG_PT: ['Ma_PC', 'Ma_NV_Ref', 'Ma_PT_Ref']
});

const DR_TRIGGER_INVENTORY = Object.freeze([
  { handler: 'sendEmailHangNgay', schedule: 'DAILY_07', count: 1, external: true },
  { handler: 'sendEmailHangTuan', schedule: 'SUNDAY_07', count: 1, external: true },
  { handler: 'sendEmailHangThang', schedule: 'MONTH_DAY_1_07', count: 1, external: true },
  { handler: 'autoImportHourLogs', schedule: 'DAILY_09', count: 1, external: true },
  { handler: 'autoArchiveOldData', schedule: 'SUNDAY_01', count: 1, external: true },
]);

const DR_PROPERTY_POLICY = Object.freeze({
  restoreConfig: [
    'AGE_FACTORS_CONFIG',
    'CACHE_EXPIRATION_SECONDS',
    'EMAIL_DX_NGUONG_PHAN_TRAM',
    'EMAIL_ENABLED',
    'EMAIL_KH_TRUOC_NGAY',
    'EMAIL_RECIPIENTS',
    'EMAIL_SC_QUA_LAU_HOURS',
    'MANAGER_IDLE_TIMEOUT',
    'OPERATOR_IDLE_TIMEOUT',
    'REPAIR_CONVERSION_THRESHOLD_HOURS',
    'KPI_REGRESSION_BASELINE_V2_JSON',
    'CALC_STATS_BASELINE_V1_JSON',
    'REPORT_SUMMARY_BASELINE_V1_JSON'
  ],
  optionalRuntime: [
    'AUTO_IMPORT_FILE_STATUS_JSON',
    'AUTO_IMPORT_LAST_RESULT_JSON',
    'AUTO_IMPORT_LAST_RUN_AT'
  ],
  neverRestorePrefixes: ['QLBT_SESSION_', 'CACHE_', 'FORCE_LOGIN_']
});

function DR_getConfig_() {
  var properties = PropertiesService.getScriptProperties();
  var config = {};
  Object.keys(DR_KEYS).forEach(function(name) {
    config[name] = String(properties.getProperty(DR_KEYS[name]) || '').trim();
  });
  var currentScriptId = String(ScriptApp.getScriptId() || '').trim();
  if (config.ENVIRONMENT !== DR_ENVIRONMENT) {
    throw new Error('Backup Controller chưa được cấu hình DR_ENVIRONMENT=BACKUP_CONTROLLER.');
  }
  if (!config.EXPECTED_SCRIPT_ID || config.EXPECTED_SCRIPT_ID !== currentScriptId) {
    throw new Error('Script ID Backup Controller không khớp DR_EXPECTED_SCRIPT_ID.');
  }
  ['SOURCE_SPREADSHEET_ID', 'SOURCE_SCRIPT_ID', 'RECOVERY_TEMPLATE_SPREADSHEET_ID', 'BACKUP_ROOT_FOLDER_ID'].forEach(function(key) {
    if (!config[key]) throw new Error('Thiếu cấu hình bắt buộc ' + DR_KEYS[key] + '.');
  });
  if (config.SOURCE_SPREADSHEET_ID === config.RECOVERY_TEMPLATE_SPREADSHEET_ID) {
    throw new Error('File nguồn Production và file mẫu Recovery phải khác nhau.');
  }
  config.currentScriptId = currentScriptId;
  return config;
}

function DR_timestamp_(date) {
  return Utilities.formatDate(date || new Date(), Session.getScriptTimeZone(), 'yyyyMMdd_HHmmss');
}

function DR_dateKey_(date) {
  return Utilities.formatDate(date || new Date(), Session.getScriptTimeZone(), 'yyyyMMdd');
}

function DR_isoWeekKey_(date) {
  var d = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));
  var day = d.getUTCDay() || 7;
  d.setUTCDate(d.getUTCDate() + 4 - day);
  var yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
  var week = Math.ceil((((d - yearStart) / 86400000) + 1) / 7);
  return d.getUTCFullYear() + 'W' + String(week).padStart(2, '0');
}

function DR_hash_(values) {
  var hash = 2166136261;
  String((values || []).join('\u001f')).split('').forEach(function(ch) {
    hash ^= ch.charCodeAt(0);
    hash = Math.imul(hash, 16777619);
  });
  return ('00000000' + (hash >>> 0).toString(16)).slice(-8);
}

function DR_getOrCreateFolder_(parent, name) {
  var iterator = parent.getFoldersByName(name);
  return iterator.hasNext() ? iterator.next() : parent.createFolder(name);
}

function DR_getFolders_(config) {
  var root = DriveApp.getFolderById(config.BACKUP_ROOT_FOLDER_ID);
  var result = { root: root };
  Object.keys(DR_FOLDER_NAMES).forEach(function(key) {
    result[key] = DR_getOrCreateFolder_(root, DR_FOLDER_NAMES[key]);
  });
  return result;
}

function DR_countFormulas_(sheet, lastRow, lastColumn) {
  if (!lastRow || !lastColumn) return 0;
  var total = 0;
  var chunkSize = 300;
  for (var startRow = 1; startRow <= lastRow; startRow += chunkSize) {
    var rows = Math.min(chunkSize, lastRow - startRow + 1);
    var formulas = sheet.getRange(startRow, 1, rows, lastColumn).getFormulas();
    formulas.forEach(function(row) {
      row.forEach(function(formula) { if (formula) total++; });
    });
  }
  return total;
}

function DR_captureSpreadsheetSummary_(spreadsheetId) {
  var ss = SpreadsheetApp.openById(spreadsheetId);
  var sheets = ss.getSheets().map(function(sheet) {
    var lastRow = sheet.getLastRow();
    var lastColumn = sheet.getLastColumn();
    var headerRow = lastRow >= 3 ? 3 : (lastRow ? 1 : 0);
    var headers = headerRow && lastColumn
      ? sheet.getRange(headerRow, 1, 1, lastColumn).getDisplayValues()[0].map(function(value) { return String(value || '').trim(); })
      : [];
    return {
      name: sheet.getName(),
      lastRow: lastRow,
      lastColumn: lastColumn,
      headerRow: headerRow,
      headerHash: DR_hash_(headers),
      formulaCount: DR_countFormulas_(sheet, lastRow, lastColumn)
    };
  });
  return {
    id: spreadsheetId,
    name: ss.getName(),
    sheetCount: sheets.length,
    sheetNames: sheets.map(function(item) { return item.name; }),
    sheets: sheets
  };
}

function DR_verifyRequiredHeaders_(spreadsheetId) {
  var ss = SpreadsheetApp.openById(spreadsheetId);
  var errors = [];
  Object.keys(DR_REQUIRED_HEADERS).forEach(function(sheetName) {
    var sheet = ss.getSheetByName(sheetName);
    if (!sheet) {
      errors.push('Thiếu sheet ' + sheetName);
      return;
    }
    var headers = sheet.getLastColumn() && sheet.getLastRow() >= 3
      ? sheet.getRange(3, 1, 1, sheet.getLastColumn()).getDisplayValues()[0].map(function(value) { return String(value || '').trim(); })
      : [];
    DR_REQUIRED_HEADERS[sheetName].forEach(function(header) {
      if (headers.indexOf(header) < 0) errors.push(sheetName + ' thiếu cột ' + header);
    });
  });
  return errors;
}

function DR_verifySummaries_(source, target) {
  var errors = [];
  if (source.sheetCount !== target.sheetCount) {
    errors.push('Sai số lượng sheet: nguồn ' + source.sheetCount + ', bản sao ' + target.sheetCount);
  }
  source.sheets.forEach(function(sourceSheet) {
    var targetSheet = target.sheets.filter(function(item) { return item.name === sourceSheet.name; })[0];
    if (!targetSheet) {
      errors.push('Thiếu sheet ' + sourceSheet.name);
      return;
    }
    ['lastRow', 'lastColumn', 'headerHash', 'formulaCount'].forEach(function(field) {
      if (sourceSheet[field] !== targetSheet[field]) {
        errors.push(sourceSheet.name + ' khác ' + field + ': ' + sourceSheet[field] + ' / ' + targetSheet[field]);
      }
    });
  });
  return { passed: errors.length === 0, errors: errors };
}

function DR_writeJson_(folder, name, payload) {
  return folder.createFile(Utilities.newBlob(JSON.stringify(payload, null, 2), 'application/json', name));
}

function DR_hasPeriodCopy_(folder, marker) {
  var iterator = folder.getFiles();
  while (iterator.hasNext()) {
    var file = iterator.next();
    if (!file.isTrashed() && file.getName().indexOf(marker) >= 0) return true;
  }
  return false;
}

function DR_makeSpreadsheetCopy_(sourceFile, folder, name) {
  return sourceFile.makeCopy(name, folder);
}

function DR_trashBackupCopiesExcept_(folders, keepFileId) {
  var removed = 0;
  [folders.HOURLY, folders.DAILY, folders.WEEKLY].forEach(function(folder) {
    var iterator = folder.getFiles();
    while (iterator.hasNext()) {
      var file = iterator.next();
      if (!file.isTrashed() && file.getId() !== keepFileId && file.getName().indexOf(DR_SOURCE_FILE_PREFIX) === 0) {
        file.setTrashed(true);
        removed++;
      }
    }
  });
  return removed;
}

function DR_trashOldGeneratedArtifacts_(folders) {
  var removed = { metadata: 0, source: 0 };
  var metadataFiles = folders.METADATA.getFiles();
  while (metadataFiles.hasNext()) {
    var metadataFile = metadataFiles.next();
    if (!metadataFile.isTrashed() && metadataFile.getName().indexOf(DR_METADATA_PREFIX) === 0) {
      metadataFile.setTrashed(true);
      removed.metadata++;
    }
  }
  var sourceFiles = folders.SOURCE.getFiles();
  while (sourceFiles.hasNext()) {
    var sourceFile = sourceFiles.next();
    if (!sourceFile.isTrashed() && sourceFile.getName().indexOf('QLBT_TBI_SOURCE_') === 0) {
      sourceFile.setTrashed(true);
      removed.source++;
    }
  }
  return removed;
}

function DR_exportSource_(config, folders, timestamp) {
  var result = { exported: false, mode: 'GIT_TAG_FALLBACK', fileId: '', warning: '' };
  try {
    var response = UrlFetchApp.fetch('https://script.googleapis.com/v1/projects/'
      + encodeURIComponent(config.SOURCE_SCRIPT_ID) + '/content', {
      method: 'get',
      headers: { Authorization: 'Bearer ' + ScriptApp.getOAuthToken() },
      muteHttpExceptions: true
    });
    if (response.getResponseCode() >= 200 && response.getResponseCode() < 300) {
      var content = JSON.parse(response.getContentText());
      var blobs = (content.files || []).map(function(file) {
        var extension = String(file.type || '').toUpperCase() === 'HTML' ? '.html' : '.gs';
        return Utilities.newBlob(file.source || '', 'text/plain', file.name + extension);
      });
      blobs.push(Utilities.newBlob(JSON.stringify(content, null, 2), 'application/json', '_project_content.json'));
      var zip = folders.SOURCE.createFile(Utilities.zip(blobs, 'QLBT_TBI_SOURCE_' + timestamp + '.zip'));
      result.exported = true;
      result.mode = 'APPS_SCRIPT_REST_API';
      result.fileId = zip.getId();
      return result;
    }
    result.warning = 'Apps Script API trả mã ' + response.getResponseCode()
      + '; dùng Git tag bất biến làm nguồn phục hồi.';
  } catch (error) {
    result.warning = 'Không export được Apps Script API: ' + String(error && error.message || error);
  }
  var fallback = DR_writeJson_(folders.SOURCE, 'QLBT_TBI_SOURCE_REFERENCE_' + timestamp + '.json', {
    sourceScriptId: config.SOURCE_SCRIPT_ID,
    gitTag: config.GIT_TAG,
    deploymentId: config.DEPLOYMENT_ID,
    capturedAt: new Date().toISOString(),
    warning: result.warning
  });
  result.fileId = fallback.getId();
  return result;
}

function DR_cleanupFolder_(folder, retentionDays, prefix) {
  var threshold = Date.now() - retentionDays * 86400000;
  var removed = 0;
  var iterator = folder.getFiles();
  while (iterator.hasNext()) {
    var file = iterator.next();
    if (!file.isTrashed() && file.getName().indexOf(prefix) === 0 && file.getDateCreated().getTime() < threshold) {
      file.setTrashed(true);
      removed++;
    }
  }
  return removed;
}

function DR_applyRetention_(folders) {
  return {
    hourly: DR_cleanupFolder_(folders.HOURLY, DR_RETENTION_DAYS.HOURLY, DR_SOURCE_FILE_PREFIX),
    daily: DR_cleanupFolder_(folders.DAILY, DR_RETENTION_DAYS.DAILY, DR_SOURCE_FILE_PREFIX),
    weekly: DR_cleanupFolder_(folders.WEEKLY, DR_RETENTION_DAYS.WEEKLY, DR_SOURCE_FILE_PREFIX),
    metadata: DR_cleanupFolder_(folders.METADATA, DR_RETENTION_DAYS.METADATA, DR_METADATA_PREFIX),
    source: DR_cleanupFolder_(folders.SOURCE, DR_RETENTION_DAYS.SOURCE, 'QLBT_TBI_SOURCE_')
  };
}

function DR_getLogSpreadsheet_(config, folders) {
  var properties = PropertiesService.getScriptProperties();
  var id = config.LOG_SPREADSHEET_ID;
  if (id) {
    try { return SpreadsheetApp.openById(id); } catch (ignored) {}
  }
  var ss = SpreadsheetApp.create('QLBT_DR_BACKUP_LOG');
  var file = DriveApp.getFileById(ss.getId());
  folders.root.addFile(file);
  try { DriveApp.getRootFolder().removeFile(file); } catch (ignoredMove) {}
  var sheet = ss.getSheets()[0];
  sheet.setName('BACKUP_LOG');
  sheet.appendRow(['Checked_At', 'Status', 'Reason', 'Snapshot_ID', 'Metadata_ID', 'Sheet_Count', 'Error_Count', 'Message']);
  properties.setProperty(DR_KEYS.LOG_SPREADSHEET_ID, ss.getId());
  return ss;
}

function DR_appendLog_(config, folders, payload) {
  var ss = DR_getLogSpreadsheet_(config, folders);
  ss.getSheetByName('BACKUP_LOG').appendRow([
    payload.checkedAt || new Date().toISOString(),
    payload.status || '',
    payload.reason || '',
    payload.snapshotId || '',
    payload.metadataId || '',
    payload.sheetCount || 0,
    payload.errorCount || 0,
    payload.message || ''
  ]);
}

function DR_sendFailureAlert_(config, error) {
  if (!config.ALERT_EMAIL) return;
  MailApp.sendEmail({
    to: config.ALERT_EMAIL,
    subject: '[QLBT DR] Backup thất bại',
    htmlBody: '<p>Backup Controller gặp lỗi lúc ' + new Date().toISOString() + '.</p><pre>'
      + String(error && error.stack || error && error.message || error).replace(/</g, '&lt;') + '</pre>'
  });
}

function DR_executeBackup_(reason) {
  var lock = LockService.getScriptLock();
  lock.waitLock(30000);
  var config;
  var folders;
  var candidateFile = null;
  var candidateVerified = false;
  try {
    config = DR_getConfig_();
    folders = DR_getFolders_(config);
    var now = new Date();
    var timestamp = DR_timestamp_(now);
    var sourceFile = DriveApp.getFileById(config.SOURCE_SPREADSHEET_ID);
    var sourceSummary = DR_captureSpreadsheetSummary_(config.SOURCE_SPREADSHEET_ID);
    var temporaryName = DR_SOURCE_FILE_PREFIX + 'TEMP_' + timestamp;
    candidateFile = DR_makeSpreadsheetCopy_(sourceFile, folders.HOURLY, temporaryName);
    var candidateSummary = DR_captureSpreadsheetSummary_(candidateFile.getId());
    var verification = DR_verifySummaries_(sourceSummary, candidateSummary);
    verification.errors = verification.errors.concat(DR_verifyRequiredHeaders_(candidateFile.getId()));
    verification.passed = verification.errors.length === 0;
    if (!verification.passed) {
      candidateFile.setTrashed(true);
      throw new Error('Bản backup tạm không đạt xác minh; bản backup hiện tại được giữ nguyên: ' + verification.errors.join(' | '));
    }

    candidateVerified = true;
    candidateFile.setName(DR_SOURCE_FILE_PREFIX + 'LATEST');
    var removedCopies = DR_trashBackupCopiesExcept_(folders, candidateFile.getId());
    var removedArtifacts = DR_trashOldGeneratedArtifacts_(folders);
    var sourceExport = {
      exported: false,
      mode: 'GITHUB_AND_RECOVERY_SCRIPT',
      fileId: '',
      warning: 'Không tạo ZIP mã nguồn lặp lại; sử dụng Git tag và Recovery Script đã cấu hình.'
    };
    DR_appendLog_(config, folders, {
      checkedAt: now.toISOString(),
      status: 'PASS',
      reason: reason,
      snapshotId: candidateFile.getId(),
      metadataId: '',
      sheetCount: candidateSummary.sheetCount,
      errorCount: 0,
      message: 'LATEST đã xác minh; dọn ' + removedCopies + ' bản cũ, '
        + removedArtifacts.metadata + ' metadata và ' + removedArtifacts.source + ' source artifact.'
    });
    return {
      success: true,
      version: DR_CONTROLLER_VERSION,
      snapshotId: candidateFile.getId(),
      snapshotName: candidateFile.getName(),
      metadataId: '',
      dailyId: '',
      weeklyId: '',
      sheetCount: candidateSummary.sheetCount,
      formulaCount: candidateSummary.sheets.reduce(function(sum, item) { return sum + item.formulaCount; }, 0),
      sourceExport: sourceExport,
      removedOldCopies: removedCopies
    };
  } catch (error) {
    try {
      if (candidateFile && !candidateVerified && !candidateFile.isTrashed()) candidateFile.setTrashed(true);
    } catch (ignoredCandidateCleanup) {}
    try {
      if (config && folders) DR_appendLog_(config, folders, { status: 'ERROR', reason: reason, message: String(error && error.message || error), errorCount: 1 });
    } catch (ignoredLog) {}
    try { if (config) DR_sendFailureAlert_(config, error); } catch (ignoredEmail) {}
    throw error;
  } finally {
    lock.releaseLock();
  }
}

function DR_runBackupNow() {
  return DR_executeBackup_('MANUAL');
}

function DR_runScheduledBackup(e) {
  var triggerUid = e && e.triggerUid ? String(e.triggerUid) : '';
  var valid = triggerUid && ScriptApp.getProjectTriggers().some(function(trigger) {
    return trigger.getHandlerFunction() === 'DR_runScheduledBackup' && String(trigger.getUniqueId()) === triggerUid;
  });
  if (!valid) throw new Error('Chỉ trigger Backup Controller đã đăng ký mới được chạy hàm này.');
  return DR_executeBackup_('SCHEDULED_6H');
}

function DR_installBackupTrigger() {
  DR_getConfig_();
  ScriptApp.getProjectTriggers().forEach(function(trigger) {
    if (trigger.getHandlerFunction() === 'DR_runScheduledBackup') ScriptApp.deleteTrigger(trigger);
  });
  ScriptApp.newTrigger('DR_runScheduledBackup').timeBased().everyHours(6).create();
  return { success: true, message: 'Đã cài một trigger backup mỗi 6 giờ.' };
}

function DR_getLatestVerifiedSnapshot_(folders) {
  var candidates = [];
  [folders.HOURLY, folders.DAILY, folders.WEEKLY].forEach(function(folder) {
    var iterator = folder.getFiles();
    while (iterator.hasNext()) {
      var file = iterator.next();
      if (!file.isTrashed() && file.getName().indexOf(DR_SOURCE_FILE_PREFIX) === 0) candidates.push(file);
    }
  });
  candidates.sort(function(a, b) { return b.getDateCreated().getTime() - a.getDateCreated().getTime(); });
  if (!candidates.length) throw new Error('Chưa có snapshot để tạo Recovery.');
  return candidates[0];
}

function DR_copyNamedRanges_(source, target) {
  target.getNamedRanges().forEach(function(item) { item.remove(); });
  source.getNamedRanges().forEach(function(item) {
    var range = item.getRange();
    var targetSheet = target.getSheetByName(range.getSheet().getName());
    if (targetSheet) target.setNamedRange(item.getName(), targetSheet.getRange(range.getA1Notation()));
  });
}

function DR_replaceRecoveryData_(sourceId, recoveryId) {
  var source = SpreadsheetApp.openById(sourceId);
  var recovery = SpreadsheetApp.openById(recoveryId);
  var markerName = '__DR_TEMP_' + Date.now();
  var marker = recovery.insertSheet(markerName);
  recovery.getSheets().forEach(function(sheet) {
    if (sheet.getSheetId() !== marker.getSheetId()) recovery.deleteSheet(sheet);
  });
  source.getSheets().forEach(function(sheet) {
    sheet.copyTo(recovery).setName(sheet.getName());
  });
  recovery.deleteSheet(marker);
  DR_copyNamedRanges_(source, recovery);
  SpreadsheetApp.flush();
}

function DR_createRecoveryFromLatest() {
  var config = DR_getConfig_();
  var folders = DR_getFolders_(config);
  var snapshot = DR_getLatestVerifiedSnapshot_(folders);
  var timestamp = DR_timestamp_(new Date());
  var templateFile = DriveApp.getFileById(config.RECOVERY_TEMPLATE_SPREADSHEET_ID);
  var recoveryFile = templateFile.makeCopy(DR_RECOVERY_FILE_PREFIX + timestamp, folders.RECOVERY);
  DR_replaceRecoveryData_(snapshot.getId(), recoveryFile.getId());
  var sourceSummary = DR_captureSpreadsheetSummary_(snapshot.getId());
  var recoverySummary = DR_captureSpreadsheetSummary_(recoveryFile.getId());
  var verification = DR_verifySummaries_(sourceSummary, recoverySummary);
  verification.errors = verification.errors.concat(DR_verifyRequiredHeaders_(recoveryFile.getId()));
  verification.passed = verification.errors.length === 0;
  var manifest = {
    version: DR_CONTROLLER_VERSION,
    createdAt: new Date().toISOString(),
    snapshotId: snapshot.getId(),
    recoverySpreadsheetId: recoveryFile.getId(),
    verified: verification.passed,
    verification: verification,
    requiredScriptProperties: {
      QLBT_ENVIRONMENT: 'RECOVERY',
      QLBT_DATA_SPREADSHEET_ID: recoveryFile.getId(),
      QLBT_EXPECTED_SCRIPT_ID: '<SCRIPT_ID_CUA_RECOVERY>',
      EMAIL_ENABLED: 'false',
      OPERATOR_IDLE_TIMEOUT: '10',
      MANAGER_IDLE_TIMEOUT: '30',
      CACHE_EXPIRATION_SECONDS: '2400',
      REPAIR_CONVERSION_THRESHOLD_HOURS: '24',
      DR_RECOVERY_TRIGGER_CONFIRMATION: 'ENABLE_RECOVERY_TRIGGERS',
      DR_RECOVERY_EXTERNAL_AUTOMATION: 'DISABLED'
    },
    triggerPlan: DR_TRIGGER_INVENTORY,
    note: 'Chỉ bật external automation sau khi người quản lý xác nhận chuyển đổi vận hành.'
  };
  var manifestFile = DR_writeJson_(folders.METADATA, 'QLBT_DR_RECOVERY_MANIFEST_' + timestamp + '.json', manifest);
  if (!verification.passed) throw new Error('Recovery không đạt xác minh: ' + verification.errors.join(' | '));
  return {
    success: true,
    recoverySpreadsheetId: recoveryFile.getId(),
    snapshotId: snapshot.getId(),
    manifestId: manifestFile.getId(),
    sheetCount: recoverySummary.sheetCount
  };
}

function DR_copyRecoverySource() {
  var config = DR_getConfig_();
  if (!config.RECOVERY_TEMPLATE_SCRIPT_ID) {
    throw new Error('Thiếu cấu hình ' + DR_KEYS.RECOVERY_TEMPLATE_SCRIPT_ID + '.');
  }
  if (!config.RECOVERY_TARGET_SCRIPT_ID) {
    throw new Error('Thiếu cấu hình ' + DR_KEYS.RECOVERY_TARGET_SCRIPT_ID + '.');
  }
  if (config.RECOVERY_TARGET_SCRIPT_ID === config.SOURCE_SCRIPT_ID) {
    throw new Error('Từ chối ghi vào Apps Script Production.');
  }

  var token = ScriptApp.getOAuthToken();
  var sourceUrl = 'https://script.googleapis.com/v1/projects/'
    + encodeURIComponent(config.RECOVERY_TEMPLATE_SCRIPT_ID) + '/content';
  var sourceResponse = UrlFetchApp.fetch(sourceUrl, {
    method: 'get',
    headers: { Authorization: 'Bearer ' + token },
    muteHttpExceptions: true
  });
  if (sourceResponse.getResponseCode() < 200 || sourceResponse.getResponseCode() >= 300) {
    throw new Error('Không đọc được mã nguồn Recovery template: HTTP '
      + sourceResponse.getResponseCode() + ' - ' + sourceResponse.getContentText().slice(0, 300));
  }

  var payload = JSON.parse(sourceResponse.getContentText());
  var files = (payload.files || []).filter(function(file) {
    return file && file.name !== 'appsscript';
  });
  var manifest = (payload.files || []).filter(function(file) {
    return file && file.name === 'appsscript';
  });
  files = files.concat(manifest);
  if (!files.length) throw new Error('Recovery template không có tệp mã nguồn.');

  var targetUrl = 'https://script.googleapis.com/v1/projects/'
    + encodeURIComponent(config.RECOVERY_TARGET_SCRIPT_ID) + '/content';
  var targetResponse = UrlFetchApp.fetch(targetUrl, {
    method: 'put',
    contentType: 'application/json',
    payload: JSON.stringify({ files: files }),
    headers: { Authorization: 'Bearer ' + token },
    muteHttpExceptions: true
  });
  if (targetResponse.getResponseCode() < 200 || targetResponse.getResponseCode() >= 300) {
    throw new Error('Không ghi được mã nguồn vào Recovery: HTTP '
      + targetResponse.getResponseCode() + ' - ' + targetResponse.getContentText().slice(0, 300));
  }

  return {
    success: true,
    sourceScriptId: config.RECOVERY_TEMPLATE_SCRIPT_ID,
    recoveryScriptId: config.RECOVERY_TARGET_SCRIPT_ID,
    fileCount: files.length
  };
}

function DR_getControllerStatus() {
  var config = DR_getConfig_();
  var folders = DR_getFolders_(config);
  return {
    success: true,
    version: DR_CONTROLLER_VERSION,
    environment: config.ENVIRONMENT,
    sourceConfigured: Boolean(config.SOURCE_SPREADSHEET_ID && config.SOURCE_SCRIPT_ID),
    recoveryTemplateConfigured: Boolean(config.RECOVERY_TEMPLATE_SPREADSHEET_ID),
    backupTriggerCount: ScriptApp.getProjectTriggers().filter(function(trigger) { return trigger.getHandlerFunction() === 'DR_runScheduledBackup'; }).length,
    rootFolderName: folders.root.getName()
  };
}

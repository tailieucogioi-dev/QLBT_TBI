const DR_RECOVERY_BOOTSTRAP_VERSION = '2026.08.23-3D-v1';
const DR_RECOVERY_TRIGGER_CONFIRMATION_KEY = 'DR_RECOVERY_TRIGGER_CONFIRMATION';
const DR_RECOVERY_TRIGGER_CONFIRMATION_VALUE = 'ENABLE_RECOVERY_TRIGGERS';
const DR_RECOVERY_EXTERNAL_AUTOMATION_KEY = 'DR_RECOVERY_EXTERNAL_AUTOMATION';
const DR_RECOVERY_EXTERNAL_AUTOMATION_ENABLED = 'ENABLED';

const DR_RECOVERY_MANAGED_HANDLERS = Object.freeze([
  'sendEmailHangNgay',
  'sendEmailHangTuan',
  'sendEmailHangThang',
  'autoImportHourLogs',
  'autoArchiveOldData',
  'KTPT_scanPendingConfirmations',
  'KTPT_scanPendingVesselTimes'
]);

function DR_assertRecoveryEnvironment_() {
  var config = getQlbtEnvironmentConfig_();
  if (!config || config.environment !== 'RECOVERY') {
    throw new Error('Chức năng này chỉ được phép chạy trong môi trường RECOVERY.');
  }
  if (config.spreadsheetId === QLBT_PRODUCTION_SPREADSHEET_ID_) {
    throw new Error('Recovery không được phép trỏ vào dữ liệu Production.');
  }
  return config;
}

function DR_deleteRecoveryManagedTriggers_() {
  var deleted = 0;
  ScriptApp.getProjectTriggers().forEach(function(trigger) {
    if (DR_RECOVERY_MANAGED_HANDLERS.indexOf(trigger.getHandlerFunction()) >= 0) {
      ScriptApp.deleteTrigger(trigger);
      deleted++;
    }
  });
  return deleted;
}

function DR_installRecoveryTriggers() {
  DR_assertRecoveryEnvironment_();
  var properties = PropertiesService.getScriptProperties();
  var confirmation = String(properties.getProperty(DR_RECOVERY_TRIGGER_CONFIRMATION_KEY) || '').trim();
  if (confirmation !== DR_RECOVERY_TRIGGER_CONFIRMATION_VALUE) {
    throw new Error('Chưa có xác nhận cài trigger Recovery trong Script Properties.');
  }

  DR_deleteRecoveryManagedTriggers_();
  [7, 19].forEach(function(hour) {
    ScriptApp.newTrigger('KTPT_scanPendingConfirmations').timeBased().everyDays(1).atHour(hour).nearMinute(0).create();
  });

  var externalEnabled = String(properties.getProperty(DR_RECOVERY_EXTERNAL_AUTOMATION_KEY) || '').trim().toUpperCase()
    === DR_RECOVERY_EXTERNAL_AUTOMATION_ENABLED;
  if (externalEnabled) {
    ScriptApp.newTrigger('sendEmailHangNgay').timeBased().everyDays(1).atHour(7).create();
    ScriptApp.newTrigger('sendEmailHangTuan').timeBased().onWeekDay(ScriptApp.WeekDay.SUNDAY).atHour(7).create();
    ScriptApp.newTrigger('sendEmailHangThang').timeBased().onMonthDay(1).atHour(7).create();
    ScriptApp.newTrigger('autoImportHourLogs').timeBased().everyDays(1).atHour(9).nearMinute(0).create();
    ScriptApp.newTrigger('autoArchiveOldData').timeBased().onWeekDay(ScriptApp.WeekDay.SUNDAY).atHour(1).create();
  }

  return {
    success: true,
    internalTriggerCount: 2,
    externalAutomationEnabled: externalEnabled,
    totalManagedTriggerCount: ScriptApp.getProjectTriggers().filter(function(trigger) {
      return DR_RECOVERY_MANAGED_HANDLERS.indexOf(trigger.getHandlerFunction()) >= 0;
    }).length
  };
}

function DR_disableRecoveryTriggers() {
  DR_assertRecoveryEnvironment_();
  return { success: true, deleted: DR_deleteRecoveryManagedTriggers_() };
}

function DR_testRecoveryChecklistAccess() {
  DR_assertRecoveryEnvironment_();
  var configResult = getChecklistConfigFromSheet_(true);
  var configs = configResult && Array.isArray(configResult.configs) ? configResult.configs : [];
  var details = configs.map(function(config) {
    var result = validateChecklistFileStructure_(config);
    return {
      nhom: config.nhom,
      ssIdSuffix: String(config.ssId || '').slice(-6),
      valid: Boolean(result && result.valid),
      errors: result && result.errors ? result.errors : []
    };
  });
  return {
    success: details.length > 0 && details.every(function(item) { return item.valid; }),
    sourceCount: details.length,
    details: details
  };
}

function DR_assertRecoveryChecklistAccess() {
  var result = DR_testRecoveryChecklistAccess();
  if (!result.success || result.sourceCount !== 8) {
    var invalid = (result.details || []).filter(function(item) { return !item.valid; });
    throw new Error('Checklist Recovery không đạt 8/8. Số nguồn: ' + result.sourceCount
      + '. Lỗi: ' + invalid.map(function(item) {
        return item.nhom + ': ' + (item.errors || []).join(', ');
      }).join(' | '));
  }
  return result;
}

function DR_sendRecoveryTestEmail() {
  DR_assertRecoveryEnvironment_();
  var recipient = String(Session.getEffectiveUser().getEmail() || '').trim();
  if (!recipient) throw new Error('Không xác định được email tài khoản đang chạy Recovery test.');
  MailApp.sendEmail({
    to: recipient,
    subject: '[QLBT RECOVERY TEST] Kiểm tra email',
    htmlBody: '<p>Email thử từ môi trường Recovery.</p><p>Không phải email Production.</p>'
  });
  return { success: true, recipientMasked: recipient.replace(/^(.{2}).*(@.*)$/, '$1***$2') };
}

function DR_getRecoveryReadiness() {
  var config = DR_assertRecoveryEnvironment_();
  var ss = SpreadsheetApp.openById(config.spreadsheetId);
  var requiredSheets = ['DM_PT', 'DM_NV', 'DM_HU_HONG', 'NK_SC', 'LS_GH', 'LS_GIO_HD', 'PHAN_CONG_PT'];
  var missingSheets = requiredSheets.filter(function(name) { return !ss.getSheetByName(name); });
  var properties = PropertiesService.getScriptProperties();
  var triggerCounts = {};
  ScriptApp.getProjectTriggers().forEach(function(trigger) {
    var handler = trigger.getHandlerFunction();
    triggerCounts[handler] = (triggerCounts[handler] || 0) + 1;
  });
  return {
    success: missingSheets.length === 0,
    version: DR_RECOVERY_BOOTSTRAP_VERSION,
    environment: config.environment,
    spreadsheetName: ss.getName(),
    sheetCount: ss.getSheets().length,
    missingSheets: missingSheets,
    emailEnabled: String(properties.getProperty('EMAIL_ENABLED') || '').toLowerCase() === 'true',
    externalAutomationEnabled: String(properties.getProperty(DR_RECOVERY_EXTERNAL_AUTOMATION_KEY) || '').toUpperCase()
      === DR_RECOVERY_EXTERNAL_AUTOMATION_ENABLED,
    triggerCounts: triggerCounts
  };
}

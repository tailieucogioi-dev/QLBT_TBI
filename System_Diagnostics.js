const SYSTEM_DIAGNOSTICS_VERSION = '2026.10.10-data-safety';
const SYSTEM_DIAGNOSTICS_HEADER_ROW = 3;

function parseDiagnosticJson_(raw) {
  if (!raw) return null;
  try { return JSON.parse(raw); } catch (e) { return null; }
}

function getDiagnosticTimestamp_(payload, fields) {
  if (!payload) return null;
  for (var i = 0; i < fields.length; i++) {
    var value = payload[fields[i]];
    if (value) return String(value);
  }
  return null;
}

function getSystemDiagnostics() {
  var userSession = requireManagerSession_();
  var checkedAt = new Date().toISOString();
  var problems = [];
  var warnings = [];
  var properties = PropertiesService.getScriptProperties();
  var config = getSessionConfig_();
  var environmentDiagnostic = getQlbtEnvironmentDiagnostic_();
  var minimumCacheSeconds = Math.max(config.OPERATOR_IDLE_TIMEOUT, config.MANAGER_IDLE_TIMEOUT) * 60 + 60;
  var configValid = config.CACHE_EXPIRATION_SECONDS >= minimumCacheSeconds;
  if (!configValid) {
    problems.push('Thời gian lưu cache phiên phải lớn hơn thời gian chờ lớn nhất ít nhất 60 giây.');
  }

  var requiredSheets = [
    { name: SHEET_NAMES.DM_PT, headers: ['Ma_PT'] },
    { name: SHEET_NAMES.DM_NV, headers: ['Ma_NV', 'Vai_Tro'] },
    { name: SHEET_NAMES.DM_HU_HONG, headers: ['Ma_HH'] },
    { name: SHEET_NAMES.NK_SC, headers: ['Ma_NK', 'Ma_PT_Ref'] },
    { name: SHEET_NAMES.LS_GH, headers: ['Ma_LSGH', 'Ma_NK_Ref'] },
    { name: SHEET_NAMES.LS_GIO_HD, headers: ['Ma_LSGH', 'Ma_PT_Ref'] },
    { name: SHEET_NAMES.PHAN_CONG_PT, headers: ['Ma_PC', 'Ma_NV_Ref', 'Ma_PT_Ref'] }
  ];
  var spreadsheetAccessible = true;
  var sheetChecks = [];

  try {
    var ss = getSS_();
    if (typeof qlbtOptionalSchemaDefinitions_ === 'function') requiredSheets = requiredSheets.concat(qlbtOptionalSchemaDefinitions_(ss));
    let deepStore = null;
    try { deepStore = getDeepSS_(); } catch (deepError) { problems.push(deepError.message); }
    if (typeof qlbtRelationshipDiagnostics_ === 'function') {
      const relationshipCheck = qlbtRelationshipDiagnostics_([ss, deepStore]);
      problems.push(...relationshipCheck.errors);
      warnings.push(...relationshipCheck.warnings);
      if (deepStore) problems.push(...qlbtSchemaErrors_(deepStore, false));
    }
    const drState = ss.getSheetByName('_QLBT_DR_STATE');
    if (!drState) warnings.push('Chưa chuẩn bị bản cấu hình/trạng thái phục hồi cho Backup Controller.');
    else if (drState.getRange(2, 2).getValue() !== 'READY') problems.push('Dấu mốc phục hồi chưa READY; kiểm tra giao dịch bị ngắt trước khi chuẩn bị lại.');
    if (ss.getSheets().some(sheet => sheet.getName().indexOf('__QLBT_ARCHIVE_RECOVERY_') === 0)) problems.push('Còn bản phục hồi lưu trữ: cần chạy lại lưu trữ để khôi phục nguồn trước khi sao lưu.');
    sheetChecks = requiredSheets.map(function(definition) {
      var sheet = ss.getSheetByName(definition.name);
      if (!sheet) {
        problems.push('Thiếu sheet ' + definition.name + '.');
        return { name: definition.name, exists: false, headersOk: false, missingHeaders: definition.headers.slice() };
      }
      var headers = [];
      try {
        var lastColumn = sheet.getLastColumn();
        var lastRow = sheet.getLastRow();
        headers = lastColumn > 0 && lastRow >= SYSTEM_DIAGNOSTICS_HEADER_ROW
          ? sheet.getRange(SYSTEM_DIAGNOSTICS_HEADER_ROW, 1, 1, lastColumn).getValues()[0].map(function(value) { return String(value || '').trim(); })
          : [];
      } catch (headerError) {
        warnings.push('Không đọc được dòng tiêu đề 3 của sheet ' + definition.name + '.');
      }
      var missingHeaders = definition.headers.filter(function(header) { return headers.indexOf(header) < 0; });
      if (missingHeaders.length) {
        problems.push('Sheet ' + definition.name + ' thiếu cột: ' + missingHeaders.join(', ') + '.');
      }
      return {
        name: definition.name,
        exists: true,
        headerRow: SYSTEM_DIAGNOSTICS_HEADER_ROW,
        headersOk: missingHeaders.length === 0,
        missingHeaders: missingHeaders
      };
    });
  } catch (spreadsheetError) {
    spreadsheetAccessible = false;
    problems.push('Không thể kết nối file dữ liệu: ' + String(spreadsheetError && spreadsheetError.message || spreadsheetError));
  }

  var optimizationBenchmark = parseDiagnosticJson_(properties.getProperty(OPT_BENCHMARK_LAST_RESULT_KEY));
  var reportBenchmark = parseDiagnosticJson_(properties.getProperty(REPORT_BENCHMARK_LAST_RESULT_KEY));
  var regression = parseDiagnosticJson_(properties.getProperty(KPI_REGRESSION_LAST_RESULT_KEY));
  var regressionBaseline = parseDiagnosticJson_(properties.getProperty(KPI_REGRESSION_BASELINE_V2_KEY));
  var regressionCompare = parseDiagnosticJson_(properties.getProperty(KPI_REGRESSION_LAST_COMPARE_V2_KEY));
  var persistedCache = parseDiagnosticJson_(properties.getProperty(CACHE_METRICS_PROP_KEY));
  var meterConfirmations = parseDiagnosticJson_(properties.getProperty(
    typeof CHECKLIST_PENDING_METER_KEY !== 'undefined' ? CHECKLIST_PENDING_METER_KEY : 'CHECKLIST_PENDING_METER_CONFIRMATIONS_V1'
  ));
  var pendingMeterCount = Array.isArray(meterConfirmations)
    ? meterConfirmations.filter(function(item) { return item && item.status === 'PENDING'; }).length
    : 0;
  var missingSheetCount = sheetChecks.filter(function(item) { return !item.exists; }).length;
  var invalidHeaderCount = sheetChecks.filter(function(item) { return item.exists && !item.headersOk; }).length;

  return {
    success: problems.length === 0,
    status: problems.length ? 'error' : (warnings.length ? 'warning' : 'ok'),
    checkedAt: checkedAt,
    version: SYSTEM_DIAGNOSTICS_VERSION,
    session: { maNv: userSession.maNv, role: userSession.role },
    environment: environmentDiagnostic,
    spreadsheet: {
      accessible: spreadsheetAccessible,
      requiredSheetCount: requiredSheets.length,
      missingSheetCount: missingSheetCount,
      invalidHeaderCount: invalidHeaderCount,
      sheets: sheetChecks
    },
    sessionConfig: {
      valid: configValid,
      operatorIdleMinutes: config.OPERATOR_IDLE_TIMEOUT,
      managerIdleMinutes: config.MANAGER_IDLE_TIMEOUT,
      cacheExpirationSeconds: config.CACHE_EXPIRATION_SECONDS
    },
    cache: {
      lastCapturedAt: getDiagnosticTimestamp_(persistedCache, ['capturedAt']),
      totals: persistedCache && persistedCache.totals ? persistedCache.totals : null
    },
    lastChecks: {
      optimizationBenchmarkAt: getDiagnosticTimestamp_(optimizationBenchmark, ['benchmarkAt', 'checkedAt']),
      reportBenchmarkAt: getDiagnosticTimestamp_(reportBenchmark, ['benchmarkAt', 'checkedAt']),
      kpiRegressionAt: getDiagnosticTimestamp_(regressionCompare, ['checkedAt'])
        || getDiagnosticTimestamp_(regressionBaseline, ['capturedAt'])
        || getDiagnosticTimestamp_(regression, ['checkedAt', 'benchmarkAt']),
      kpiRegressionPassed: regressionCompare && typeof regressionCompare.passed === 'boolean'
        ? regressionCompare.passed
        : (regressionBaseline ? null : (regression && typeof regression.passed === 'boolean' ? regression.passed : null)),
      kpiBaselineAvailable: Boolean(regressionBaseline && regressionBaseline.range),
      kpiBaselineRange: regressionBaseline && regressionBaseline.range ? regressionBaseline.range : null,
      checklistPendingMeterCount: pendingMeterCount
    },
    problems: problems,
    warnings: warnings
  };
}

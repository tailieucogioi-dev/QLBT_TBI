function benchmarkOptimizationSuite_(iterations, dateString) {
  const userSession = getCurrentUserSession();
  if (!userSession.isLoggedIn || userSession.role !== ROLE_MANAGER) {
    throw new Error('Bạn cần là Quản lý để thực hiện chức năng này.');
  }

  var runs = Math.max(1, parseInt(iterations || 3, 10));
  var tz = Session.getScriptTimeZone();
  var now = new Date();
  var todayKey = dateKey_(now);
  var yesterdayKey = dateKey_(new Date(now.getTime() - 24 * 60 * 60 * 1000));
  var targetDate = parseDateSafe(dateString || Utilities.formatDate(now, tz, 'yyyy-MM-dd'));
  if (isNaN(targetDate.getTime())) targetDate = new Date(now.getTime());
  targetDate.setHours(0, 0, 0, 0);
  var targetDateKey = dateKey_(targetDate);

  var cache = CacheService.getScriptCache();
  var checklistCacheKey = getChecklistEntriesCacheKey_([yesterdayKey, todayKey]);
  var missingCacheKey = 'MISSING_HOUR_DASHBOARD_' + targetDateKey;

  function timeCall_(fn) {
    var t0 = Date.now();
    fn();
    return Date.now() - t0;
  }
  function avg_(arr) {
    if (!arr || arr.length === 0) return 0;
    return Math.round((arr.reduce(function(s, v) { return s + v; }, 0) / arr.length) * 100) / 100;
  }

  var checklistCold = [];
  var checklistWarm = [];
  for (var i = 0; i < runs; i++) {
    try { cache.remove(checklistCacheKey); } catch (e) {}
    checklistCold.push(timeCall_(function() {
      getChecklistEntriesForDateKeys_([yesterdayKey, todayKey]);
    }));
    checklistWarm.push(timeCall_(function() {
      getChecklistEntriesForDateKeys_([yesterdayKey, todayKey]);
    }));
  }

  var missingCold = [];
  var missingWarm = [];
  for (var j = 0; j < runs; j++) {
    try { cache.remove(missingCacheKey); } catch (e2) {}
    missingCold.push(timeCall_(function() {
      getMissingHourLogsDashboardData(targetDateKey);
    }));
    missingWarm.push(timeCall_(function() {
      getMissingHourLogsDashboardData(targetDateKey);
    }));
  }

  var combinedTimes = [];
  for (var k = 0; k < runs; k++) {
    clearExecCache(SHEET_NAMES.NK_SC);
    clearExecCache(SHEET_NAMES.LS_GH);
    var startDate = Utilities.formatDate(new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000), tz, 'yyyy-MM-dd');
    var endDate = Utilities.formatDate(now, tz, 'yyyy-MM-dd');
    combinedTimes.push(timeCall_(function() {
      getCombinedDataByRange_(SHEET_NAMES.NK_SC, startDate, endDate, 'Ngay_Gio_BD');
      getCombinedDataByRange_(SHEET_NAMES.LS_GH, startDate, endDate, 'Ngay_Gio_Ghi_Nhan');
    }));
  }

  var result = {
    benchmarkAt: new Date().toISOString(),
    runs: runs,
    targetDate: targetDateKey,
    checklistReadMs: {
      coldAvg: avg_(checklistCold),
      warmAvg: avg_(checklistWarm),
      coldSamples: checklistCold,
      warmSamples: checklistWarm
    },
    missingDashboardMs: {
      coldAvg: avg_(missingCold),
      warmAvg: avg_(missingWarm),
      coldSamples: missingCold,
      warmSamples: missingWarm
    },
    combinedDataByRangeMs: {
      avg: avg_(combinedTimes),
      samples: combinedTimes
    }
  };
  try {
    (typeof recoveryProperties_ === 'function' ? recoveryProperties_() : PropertiesService.getScriptProperties()).setProperty(OPT_BENCHMARK_LAST_RESULT_KEY, JSON.stringify(result));
  } catch (e3) {}
  appendBenchmarkHistory_('benchmarkOptimizationSuite', result);
  try {
    Logger.log('benchmarkOptimizationSuite => ' + JSON.stringify(result));
  } catch (e4) {}
  return result;
}

function runBenchmarkOptimizationSuiteQuick() {
  var todayStr = Utilities.formatDate(new Date(), Session.getScriptTimeZone(), 'yyyy-MM-dd');
  return benchmarkOptimizationSuite_(5, todayStr);
}

function getLastOptimizationBenchmark() {
  requireManagerSession_();
  var raw = (typeof recoveryProperties_ === 'function' ? recoveryProperties_() : PropertiesService.getScriptProperties()).getProperty(OPT_BENCHMARK_LAST_RESULT_KEY);
  if (!raw) return null;
  try {
    return JSON.parse(raw);
  } catch (e) {
    return null;
  }
}

const BENCHMARK_HISTORY_PROP_KEY = 'BENCHMARK_HISTORY_V1_JSON';
const BENCHMARK_HISTORY_MAX_ITEMS = 80;

function percentile_(arr, q) {
  if (!arr || arr.length === 0) return 0;
  var sorted = arr.slice().sort(function(a, b) { return a - b; });
  var pos = Math.ceil((q / 100) * sorted.length) - 1;
  var idx = Math.max(0, Math.min(sorted.length - 1, pos));
  return sorted[idx];
}

function summarizeSeriesExtended_(arr) {
  if (!arr || arr.length === 0) {
    return { avg: 0, min: 0, max: 0, jitter: 0, median: 0, p95: 0, samples: [] };
  }
  var sum = arr.reduce(function(s, v) { return s + v; }, 0);
  var avg = Math.round((sum / arr.length) * 100) / 100;
  var min = Math.min.apply(null, arr);
  var max = Math.max.apply(null, arr);
  return {
    avg: avg,
    min: min,
    max: max,
    jitter: Math.round((max - min) * 100) / 100,
    median: percentile_(arr, 50),
    p95: percentile_(arr, 95),
    samples: arr
  };
}

function appendBenchmarkHistory_(kind, payload) {
  try {
    var props = (typeof recoveryProperties_ === 'function' ? recoveryProperties_() : PropertiesService.getScriptProperties());
    var raw = props.getProperty(BENCHMARK_HISTORY_PROP_KEY);
    var history = [];
    if (raw) {
      try { history = JSON.parse(raw) || []; } catch (e) { history = []; }
    }
    history.push({
      kind: String(kind || 'unknown'),
      at: new Date().toISOString(),
      data: payload || null
    });
    if (history.length > BENCHMARK_HISTORY_MAX_ITEMS) {
      history = history.slice(history.length - BENCHMARK_HISTORY_MAX_ITEMS);
    }
    props.setProperty(BENCHMARK_HISTORY_PROP_KEY, JSON.stringify(history));
  } catch (e2) {}
}

function getBenchmarkHistory(limit) {
  requireManagerSession_();
  var raw = (typeof recoveryProperties_ === 'function' ? recoveryProperties_() : PropertiesService.getScriptProperties()).getProperty(BENCHMARK_HISTORY_PROP_KEY);
  if (!raw) return [];
  try {
    var history = JSON.parse(raw) || [];
    var size = Math.max(1, parseInt(limit || 20, 10));
    return history.slice(Math.max(0, history.length - size));
  } catch (e) {
    return [];
  }
}

function clearBenchmarkHistory() {
  requireManagerSession_();
  (typeof recoveryProperties_ === 'function' ? recoveryProperties_() : PropertiesService.getScriptProperties()).deleteProperty(BENCHMARK_HISTORY_PROP_KEY);
  return { success: true };
}

function benchmarkLoginExperience_(iterations, targetView) {
  const userSession = getCurrentUserSession();
  if (!userSession.isLoggedIn) {
    throw new Error('Bạn cần đăng nhập để benchmark luồng đăng nhập.');
  }

  var runs = Math.max(1, parseInt(iterations || 3, 10));
  var viewName = String(targetView || 'Dashboard').trim() || 'Dashboard';
  var cache = CacheService.getScriptCache();

  function avg_(arr) {
    if (!arr || arr.length === 0) return 0;
    return Math.round((arr.reduce(function(s, v) { return s + v; }, 0) / arr.length) * 100) / 100;
  }
  function timeCall_(fn) {
    var t0 = Date.now();
    fn();
    return Date.now() - t0;
  }
  function clearGlobalInitCaches_() {
    [SHEET_NAMES.DM_PT, SHEET_NAMES.DM_NV, SHEET_NAMES.DM_HU_HONG, SHEET_NAMES.PHAN_CONG_PT].forEach(function(sheetName) {
      try { removeCachePayload_(cache, 'data_' + sheetName); } catch (e) {}
      try { clearExecCache(sheetName); } catch (e2) {}
    });
  }

  var coldInit = [];
  var warmInit = [];
  var coldLoadView = [];
  var warmLoadView = [];

  for (var i = 0; i < runs; i++) {
    clearGlobalInitCaches_();
    coldInit.push(timeCall_(function() { getGlobalInitData(); }));
    warmInit.push(timeCall_(function() { getGlobalInitData(); }));

    coldLoadView.push(timeCall_(function() { loadView(viewName); }));
    warmLoadView.push(timeCall_(function() { loadView(viewName); }));
  }

  var result = {
    benchmarkAt: new Date().toISOString(),
    runs: runs,
    view: viewName,
    initDataMs: {
      coldAvg: avg_(coldInit),
      warmAvg: avg_(warmInit),
      coldMedian: percentile_(coldInit, 50),
      warmMedian: percentile_(warmInit, 50),
      coldP95: percentile_(coldInit, 95),
      warmP95: percentile_(warmInit, 95),
      coldSamples: coldInit,
      warmSamples: warmInit
    },
    loadViewMs: {
      coldAvg: avg_(coldLoadView),
      warmAvg: avg_(warmLoadView),
      coldMedian: percentile_(coldLoadView, 50),
      warmMedian: percentile_(warmLoadView, 50),
      coldP95: percentile_(coldLoadView, 95),
      warmP95: percentile_(warmLoadView, 95),
      coldSamples: coldLoadView,
      warmSamples: warmLoadView
    }
  };
  appendBenchmarkHistory_('benchmarkLoginExperience', result);
  try {
    Logger.log('benchmarkLoginExperience => ' + JSON.stringify(result));
  } catch (e3) {}
  return result;
}

const LOGIN_DIAG_BENCHMARK_LAST_RESULT_KEY = 'LOGIN_DIAG_BENCHMARK_LAST_RESULT_JSON';

function benchmarkCriticalLoginAndRoleFlows_(iterations, targetView) {
  const userSession = getCurrentUserSession();
  if (!userSession.isLoggedIn) {
    throw new Error('Bạn cần đăng nhập để benchmark luồng đăng nhập và màn hình theo vai trò.');
  }

  var runs = Math.max(1, parseInt(iterations || 5, 10));
  var tz = Session.getScriptTimeZone();
  var today = new Date();
  var startDate = Utilities.formatDate(new Date(today.getTime() - 30 * 24 * 60 * 60 * 1000), tz, 'yyyy-MM-dd');
  var endDate = Utilities.formatDate(today, tz, 'yyyy-MM-dd');
  var viewName = String(targetView || (userSession.role === ROLE_OPERATOR ? 'OperatorStatus' : 'Dashboard')).trim() || 'Dashboard';
  var cache = CacheService.getScriptCache();

  function avg_(arr) {
    if (!arr || arr.length === 0) return 0;
    return Math.round((arr.reduce(function(s, v) { return s + v; }, 0) / arr.length) * 100) / 100;
  }
  function min_(arr) {
    if (!arr || arr.length === 0) return 0;
    return Math.min.apply(null, arr);
  }
  function max_(arr) {
    if (!arr || arr.length === 0) return 0;
    return Math.max.apply(null, arr);
  }
  function jitter_(arr) {
    if (!arr || arr.length === 0) return 0;
    return Math.round((max_(arr) - min_(arr)) * 100) / 100;
  }
  function summarizeSeries_(arr) {
    return summarizeSeriesExtended_(arr);
  }
  function timeCall_(fn) {
    var t0 = Date.now();
    fn();
    return Date.now() - t0;
  }
  function clearSheetCaches_(sheetNames) {
    (sheetNames || []).forEach(function(sheetName) {
      try { removeCachePayload_(cache, 'data_' + sheetName); } catch (e) {}
      try { clearExecCache(sheetName); } catch (e2) {}
    });
    try { EXEC_DATA_CACHE = {}; } catch (e3) {}
  }
  function getViewDataRunner_() {
    if (viewName === 'OperatorStatus') {
      return function() { getOperatorStatusData(); };
    }
    if (viewName === 'Dashboard') {
      return function() { getDashboardData(startDate, endDate); };
    }
    return function() { loadView(viewName); };
  }

  var sessionTimes = [];
  var sessionStatusTimes = [];
  var initLiteCold = [];
  var initLiteWarm = [];
  var initFullCold = [];
  var initFullWarm = [];
  var loadViewCold = [];
  var loadViewWarm = [];
  var viewDataCold = [];
  var viewDataWarm = [];
  var viewDataRunner = getViewDataRunner_();

  for (var i = 0; i < runs; i++) {
    sessionTimes.push(timeCall_(function() { getCurrentUserSession(); }));
    sessionStatusTimes.push(timeCall_(function() { checkSessionStatus(); }));

    clearSheetCaches_([SHEET_NAMES.DM_PT, SHEET_NAMES.DM_NV, SHEET_NAMES.DM_HU_HONG, SHEET_NAMES.PHAN_CONG_PT]);
    initLiteCold.push(timeCall_(function() { getGlobalInitData('lite'); }));
    initLiteWarm.push(timeCall_(function() { getGlobalInitData('lite'); }));

    clearSheetCaches_([SHEET_NAMES.DM_PT, SHEET_NAMES.DM_NV, SHEET_NAMES.DM_HU_HONG, SHEET_NAMES.PHAN_CONG_PT]);
    initFullCold.push(timeCall_(function() { getGlobalInitData('full'); }));
    initFullWarm.push(timeCall_(function() { getGlobalInitData('full'); }));

    loadViewCold.push(timeCall_(function() { loadView(viewName); }));
    loadViewWarm.push(timeCall_(function() { loadView(viewName); }));

    if (viewName === 'OperatorStatus') {
      clearSheetCaches_([SHEET_NAMES.DM_PT, SHEET_NAMES.DM_NV, SHEET_NAMES.NK_SC, SHEET_NAMES.PHAN_CONG_PT]);
    } else if (viewName === 'Dashboard') {
      clearSheetCaches_([SHEET_NAMES.DM_PT, SHEET_NAMES.DM_NV, SHEET_NAMES.DM_HU_HONG, SHEET_NAMES.NK_SC, SHEET_NAMES.LS_GH, SHEET_NAMES.PHAN_CONG_PT]);
    } else {
      clearSheetCaches_([SHEET_NAMES.DM_PT, SHEET_NAMES.DM_NV, SHEET_NAMES.NK_SC]);
    }
    viewDataCold.push(timeCall_(viewDataRunner));
    viewDataWarm.push(timeCall_(viewDataRunner));
  }

  var ranking = [
    { name: 'viewDataCold', avg: avg_(viewDataCold) },
    { name: 'initFullCold', avg: avg_(initFullCold) },
    { name: 'initLiteCold', avg: avg_(initLiteCold) },
    { name: 'loadViewCold', avg: avg_(loadViewCold) },
    { name: 'getCurrentUserSession', avg: avg_(sessionTimes) },
    { name: 'checkSessionStatus', avg: avg_(sessionStatusTimes) }
  ].sort(function(a, b) { return b.avg - a.avg; });

  var notes = [];
  if (avg_(sessionTimes) > 250) {
    notes.push('getCurrentUserSession còn tương đối nặng; cần tiếp tục giảm đọc/ghi session lặp.');
  }
  if (avg_(viewDataCold) > avg_(loadViewCold) * 3) {
    notes.push('Nghẽn chính nằm ở dữ liệu của view sau đăng nhập, không nằm ở phần tải HTML.');
  }
  if (jitter_(viewDataCold) > 1000 || jitter_(initLiteCold) > 1000 || jitter_(initFullCold) > 1000) {
    notes.push('Độ dao động lớn, nghi ngờ cache hoặc RPC nền chen nhau trong cùng giai đoạn đăng nhập.');
  }
  if (viewName === 'OperatorStatus' && avg_(viewDataCold) > 1500) {
    notes.push('OperatorStatus vẫn là điểm nóng ưu tiên cao của vai trò Điều khiển.');
  }
  if (viewName === 'Dashboard' && avg_(viewDataCold) > 3000) {
    notes.push('Dashboard vẫn là điểm nóng ưu tiên cao của vai trò Quản lý.');
  }

  var result = {
    benchmarkAt: new Date().toISOString(),
    role: userSession.role,
    maNv: userSession.maNv,
    runs: runs,
    view: viewName,
    range: {
      startDate: startDate,
      endDate: endDate
    },
    getCurrentUserSessionMs: summarizeSeries_(sessionTimes),
    checkSessionStatusMs: summarizeSeries_(sessionStatusTimes),
    initLiteMs: {
      cold: summarizeSeries_(initLiteCold),
      warm: summarizeSeries_(initLiteWarm)
    },
    initFullMs: {
      cold: summarizeSeries_(initFullCold),
      warm: summarizeSeries_(initFullWarm)
    },
    loadViewMs: {
      cold: summarizeSeries_(loadViewCold),
      warm: summarizeSeries_(loadViewWarm)
    },
    viewDataMs: {
      cold: summarizeSeries_(viewDataCold),
      warm: summarizeSeries_(viewDataWarm)
    },
    ranking: ranking,
    notes: notes
  };

  try {
    (typeof recoveryProperties_ === 'function' ? recoveryProperties_() : PropertiesService.getScriptProperties()).setProperty(LOGIN_DIAG_BENCHMARK_LAST_RESULT_KEY, JSON.stringify(result));
  } catch (e4) {}
  appendBenchmarkHistory_('benchmarkCriticalLoginAndRoleFlows', result);
  try {
    Logger.log('benchmarkCriticalLoginAndRoleFlows => ' + JSON.stringify(result));
  } catch (e5) {}
  return result;
}

function getLastCriticalLoginBenchmark() {
  requireManagerSession_();
  var raw = (typeof recoveryProperties_ === 'function' ? recoveryProperties_() : PropertiesService.getScriptProperties()).getProperty(LOGIN_DIAG_BENCHMARK_LAST_RESULT_KEY);
  if (!raw) return null;
  try {
    return JSON.parse(raw);
  } catch (e) {
    return null;
  }
}

function runManagerBenchStandard() {
  requireManagerSession_();
  var critical = benchmarkCriticalLoginAndRoleFlows_(10, 'Dashboard');
  var loginExp = benchmarkLoginExperience_(10, 'Dashboard');
  Logger.log('MANAGER_CRITICAL_STD=' + JSON.stringify(critical));
  Logger.log('MANAGER_LOGIN_EX_STD=' + JSON.stringify(loginExp));
  return { critical: critical, loginExperience: loginExp };
}

function runOperatorBenchStandard() {
  requireManagerSession_();
  var critical = benchmarkCriticalLoginAndRoleFlows_(10, 'OperatorStatus');
  Logger.log('OPERATOR_CRITICAL_STD=' + JSON.stringify(critical));
  return { critical: critical };
}


function runGetBenchmarkHistory20() {
  requireManagerSession_();
  const data = getBenchmarkHistory(20);
  Logger.log(JSON.stringify(data));
  return data;
}
function runGetCacheMetricsSnapshot() {
  requireManagerSession_();
  const data = getCacheMetricsSnapshot();
  Logger.log(JSON.stringify(data));
  return data;
}

function runPreRefactorReportBaseline() {
  requireManagerSession_();
  const ranges = [
    ['2026-03-01', '2026-03-31'],
    ['2026-03-30', '2026-04-05'],
    ['2026-04-05', '2026-04-05']
  ];

  ranges.forEach(([s, e]) => {
    Logger.log('=== RANGE ' + s + ' -> ' + e + ' ===');

    const d = getDashboardData(s, e);
    Logger.log('Dashboard: ' + JSON.stringify(d));

    const b = getBreakdownReportData(s, e, 'ALL', '');
    Logger.log('Breakdown: ' + JSON.stringify(b));

    const p = getPlannedRepairStatusData(s, e, 'ALL', '', '');
    Logger.log('PlannedRepair: ' + JSON.stringify(p));

    const perf = generatePerformanceSummary(s, e, '');
    Logger.log('Performance: ' + JSON.stringify(perf));
  });
}

const REPORT_BENCHMARK_LAST_RESULT_KEY = 'REPORT_BENCHMARK_LAST_RESULT_JSON';
const REPORT_BENCHMARK_LAST_META_KEY = 'REPORT_BENCHMARK_LAST_META_JSON';
const REPORT_BENCHMARK_LAST_CACHE_KEY = 'report_benchmark_last_full_v1';
const REPORT_BENCHMARK_LAST_CACHE_TTL_SECONDS = 21600;
// Chỉ dùng trong một lượt đo. Báo cáo Audit có phiên đang mở nên
// thời lượng thay đổi theo đồng hồ; cố định mốc này giúp so sánh
// cold/warm theo cùng dữ liệu mà không can thiệp luồng báo cáo thật.
var PERFORMANCE_BENCHMARK_FIXED_NOW_ = null;

function getReportPerformanceDefinitions_(startDate, endDate, groupFilter) {
  return [
    { key: 'breakdownGenerate', label: 'Thời gian sửa chữa', kind: 'Tạo báo cáo', run: function() { return getBreakdownReportData(startDate, endDate, 'ALL', ''); } },
    { key: 'plannedGenerate', label: 'Sửa chữa kế hoạch', kind: 'Tạo báo cáo', run: function() { return getPlannedRepairStatusData(startDate, endDate, 'ALL', '', ''); } },
    { key: 'equipmentStatusGenerate', label: 'Tình trạng phương tiện', kind: 'Tạo báo cáo', run: function() { return getEquipmentStatusReportData('active_reserve', groupFilter); } },
    { key: 'equipmentHoursGenerate', label: 'Giờ hoạt động phương tiện', kind: 'Tạo báo cáo', run: function() { return getEquipmentHoursReportData(startDate, endDate, groupFilter, ''); } },
    { key: 'auditGenerate', label: 'Nhật ký hoạt động', kind: 'Tạo báo cáo', run: function() { return getAuditLogReportData(startDate, endDate, 'ALL', ''); } },
    { key: 'generalStatsGenerate', label: 'Thống kê tổng hợp', kind: 'Phân tích', run: function() { return getGeneralStatisticsBundle(startDate, endDate); } },
    { key: 'recurrentGenerate', label: 'Hư hỏng lặp lại', kind: 'Phân tích', run: function() { return getRecurrentFailureAnalysis(startDate, endDate, 'ALL', ''); } },
    { key: 'performanceGenerate', label: 'Hiệu suất phương tiện', kind: 'Phân tích', run: function() { return generatePerformanceSummary(startDate, endDate, groupFilter); } },
    { key: 'maintenanceGenerate', label: 'Hiệu quả sửa chữa', kind: 'Phân tích', run: function() { return getMaintenanceEfficiencyData(startDate, endDate); } },
    { key: 'trendGenerate', label: 'Xu hướng 6 tháng', kind: 'Phân tích', run: function() { return getTrendData({ period: '6T', scopeType: 'all' }); } },
    { key: 'breakdownExport', label: 'Xuất thời gian sửa chữa', kind: 'Xuất file', run: function() { return exportBreakdownReport(startDate, endDate, 'ALL', '', ''); } },
    { key: 'performanceExport', label: 'Xuất hiệu suất phương tiện', kind: 'Xuất file', run: function() { return exportPerformanceSummary(startDate, endDate, groupFilter); } },
    {
      key: 'equipmentStatusExport',
      label: 'Xuất tình trạng phương tiện',
      kind: 'Xuất file',
      run: function() { return exportEquipmentStatusReport('active_reserve', groupFilter); },
      normalizeForDigest: function(value) {
        return String(value || '').replace(/"Thời điểm báo cáo: [^"]*"/, '"Thời điểm báo cáo: <thời điểm đo>"');
      }
    },
    { key: 'equipmentHoursExport', label: 'Xuất giờ hoạt động', kind: 'Xuất file', run: function() { return exportEquipmentHoursReport(startDate, endDate, groupFilter, ''); } },
    { key: 'auditExport', label: 'Xuất nhật ký hoạt động', kind: 'Xuất file', run: function() { return exportAuditLogReport(startDate, endDate, 'ALL', ''); } }
  ];
}

function resetReportBenchmarkExecutionCache_() {
  var previous = (typeof EXEC_DATA_CACHE === 'object' && EXEC_DATA_CACHE) ? EXEC_DATA_CACHE : {};
  var preserved = {};
  ['__CURRENT_USER_SESSION__', '__SESSION_CONFIG__', '__SESSION_CONFIG_TS__'].forEach(function(key) {
    if (Object.prototype.hasOwnProperty.call(previous, key)) preserved[key] = previous[key];
  });
  EXEC_DATA_CACHE = preserved;
  if (typeof resetReportRowDateCache_ === 'function') resetReportRowDateCache_();
}

function normalizeBenchmarkResultForDigest_(value) {
  if (value === null || value === undefined) return value;
  if (value instanceof Date) return value.toISOString();
  if (Array.isArray(value)) return value.map(normalizeBenchmarkResultForDigest_);
  if (typeof value !== 'object') return value;
  var ignored = {
    diagnostics: true,
    performanceDiagnostics: true,
    serverDurationMs: true,
    cacheState: true,
    generatedAt: true,
    exportedAtIso: true,
    benchmarkAt: true
  };
  var result = {};
  Object.keys(value).sort().forEach(function(key) {
    if (!ignored[key]) result[key] = normalizeBenchmarkResultForDigest_(value[key]);
  });
  return result;
}

function countBenchmarkResultItems_(value) {
  if (Array.isArray(value)) return value.length;
  if (!value || typeof value !== 'object') return value == null ? 0 : 1;
  var preferredKeys = ['rows', 'data', 'details', 'items', 'reportData', 'summaryData'];
  for (var i = 0; i < preferredKeys.length; i++) {
    if (Array.isArray(value[preferredKeys[i]])) return value[preferredKeys[i]].length;
  }
  return Object.keys(value).length;
}

function summarizeBenchmarkCacheMetrics_(snapshot) {
  var bySource = (snapshot && snapshot.bySheet) || {};
  var sourceReadMs = 0;
  var measuredAccessMs = 0;
  var largestItems = [];
  Object.keys(bySource).forEach(function(source) {
    var metric = bySource[source] || {};
    var duration = metric.durationByBucket || {};
    var isDerivedCache = source.indexOf('REPORT:') === 0 || source.indexOf('RANGE:') === 0 || source === 'LATEST_LOGS';
    var readMs = Number(duration.execHit || 0) + Number(duration.serviceHit || 0) + Number(duration.parseError || 0);
    if (!isDerivedCache) {
      readMs += Number(duration.miss || 0);
      sourceReadMs += Number(duration.miss || 0) + Number(duration.serviceHit || 0) + Number(duration.parseError || 0);
    }
    measuredAccessMs += readMs;
    if (Number(metric.largestPayloadBytes || 0) > 0) {
      largestItems.push({
        source: source,
        bytes: Number(metric.largestPayloadBytes || 0),
        logicalBytes: Number(metric.largestLogicalPayloadBytes || metric.largestPayloadBytes || 0),
        chunkCount: Number(metric.chunkCount || 0),
        status: Number(metric.largestPayloadBytes || 0) > CACHE_ITEM_LIMIT_BYTES_
          ? 'Vượt giới hạn'
          : (Number(metric.largestPayloadBytes || 0) >= CACHE_ITEM_WARNING_BYTES_ ? 'Gần giới hạn' : 'Đạt')
      });
    }
  });
  largestItems.sort(function(a, b) { return b.bytes - a.bytes; });
  return {
    totals: (snapshot && snapshot.totals) || createEmptyCacheMetricTotals_(),
    sourceReadMs: sourceReadMs,
    measuredAccessMs: measuredAccessMs,
    largestItems: largestItems.slice(0, 10),
    itemLimitBytes: CACHE_ITEM_LIMIT_BYTES_,
    warningBytes: CACHE_ITEM_WARNING_BYTES_
  };
}

function runReportBenchmarkPhase_(suite, bypassCacheRead) {
  resetReportBenchmarkExecutionCache_();
  resetCacheMetricsStore_();
  var previousBypass = PERFORMANCE_CACHE_READ_BYPASS_;
  var previousPayloadCapture = CACHE_PAYLOAD_DIAGNOSTICS_ENABLED_;
  PERFORMANCE_CACHE_READ_BYPASS_ = bypassCacheRead === true;
  CACHE_PAYLOAD_DIAGNOSTICS_ENABLED_ = true;
  var output;
  var startedAt = Date.now();
  try {
    output = suite.run();
  } finally {
    PERFORMANCE_CACHE_READ_BYPASS_ = previousBypass;
    CACHE_PAYLOAD_DIAGNOSTICS_ENABLED_ = previousPayloadCapture;
  }
  var totalMs = Date.now() - startedAt;
  var serialized = JSON.stringify(output == null ? null : output);
  var normalizedOutput = typeof suite.normalizeForDigest === 'function'
    ? suite.normalizeForDigest(output)
    : normalizeBenchmarkResultForDigest_(output);
  var normalizedSerialized = JSON.stringify(normalizedOutput);
  var cache = summarizeBenchmarkCacheMetrics_(getCacheMetricsSnapshot_());
  return {
    totalMs: totalMs,
    sourceReadMs: cache.sourceReadMs,
    cacheAccessMs: cache.measuredAccessMs,
    processingMs: Math.max(0, totalMs - cache.measuredAccessMs),
    payloadBytes: getUtf8ByteLength_(serialized),
    itemCount: countBenchmarkResultItems_(output),
    resultDigest: digestToHex_(normalizedSerialized),
    cache: cache
  };
}

function measureReportPerformanceCase_(caseKey, startDate, endDate, groupFilter) {
  var suites = getReportPerformanceDefinitions_(startDate, endDate, groupFilter);
  var suite = suites.find(function(item) { return item.key === caseKey; });
  if (!suite) throw new Error('Nội dung đo không hợp lệ: ' + String(caseKey || ''));
  var previousFixedNow = PERFORMANCE_BENCHMARK_FIXED_NOW_;
  PERFORMANCE_BENCHMARK_FIXED_NOW_ = new Date();
  var cold;
  var warm;
  try {
    cold = runReportBenchmarkPhase_(suite, true);
    warm = runReportBenchmarkPhase_(suite, false);
  } finally {
    PERFORMANCE_BENCHMARK_FIXED_NOW_ = previousFixedNow;
  }
  return {
    key: suite.key,
    label: suite.label,
    kind: suite.kind,
    cold: cold,
    warm: warm,
    resultStable: cold.resultDigest === warm.resultDigest,
    speedupPercent: cold.totalMs > 0
      ? Math.round(((cold.totalMs - warm.totalMs) / cold.totalMs) * 10000) / 100
      : 0
  };
}

function measureReportPerformanceCase(caseKey, startDateString, endDateString, nhomPtFilter) {
  requireManagerSession_();
  var tz = Session.getScriptTimeZone();
  var now = new Date();
  var startDate = String(startDateString || Utilities.formatDate(new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000), tz, 'yyyy-MM-dd'));
  var endDate = String(endDateString || Utilities.formatDate(now, tz, 'yyyy-MM-dd'));
  var parsedStart = parseDateSafe(startDate);
  var parsedEnd = parseDateSafe(endDate);
  if (isNaN(parsedStart.getTime()) || isNaN(parsedEnd.getTime()) || parsedStart.getTime() > parsedEnd.getTime()) {
    throw new Error('Khoảng ngày đo không hợp lệ.');
  }
  return measureReportPerformanceCase_(String(caseKey || '').trim(), startDate, endDate, String(nhomPtFilter || '').trim());
}

function mergeBenchmarkCacheTotals_(target, phase) {
  var totals = phase && phase.cache && phase.cache.totals || {};
  Object.keys(target.totals).forEach(function(key) {
    if (key === 'durationByBucket' || key === 'largestPayloadBytes' || key === 'largestLogicalPayloadBytes') return;
    if (typeof target.totals[key] === 'number') target.totals[key] += Number(totals[key] || 0);
  });
  Object.keys(target.totals.durationByBucket || {}).forEach(function(key) {
    target.totals.durationByBucket[key] += Number((totals.durationByBucket || {})[key] || 0);
  });
  target.totals.largestPayloadBytes = Math.max(Number(target.totals.largestPayloadBytes || 0), Number(totals.largestPayloadBytes || 0));
  target.totals.largestLogicalPayloadBytes = Math.max(Number(target.totals.largestLogicalPayloadBytes || 0), Number(totals.largestLogicalPayloadBytes || 0));
  (phase && phase.cache && phase.cache.largestItems || []).forEach(function(item) {
    var current = target.items[item.source];
    if (!current || item.bytes > current.bytes) target.items[item.source] = item;
  });
}

function benchmarkReportPerformanceSuite_(iterations, startDateString, endDateString, nhomPtFilter) {
  var userSession = getCurrentUserSession();
  if (!userSession.isLoggedIn || userSession.role !== ROLE_MANAGER) {
    throw new Error('Bạn cần là Quản lý để benchmark báo cáo.');
  }
  var runs = Math.max(1, parseInt(iterations || 1, 10));
  var tz = Session.getScriptTimeZone();
  var now = new Date();
  var startDate = String(startDateString || Utilities.formatDate(new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000), tz, 'yyyy-MM-dd'));
  var endDate = String(endDateString || Utilities.formatDate(now, tz, 'yyyy-MM-dd'));
  var groupFilter = String(nhomPtFilter || '').trim();
  var suites = getReportPerformanceDefinitions_(startDate, endDate, groupFilter);
  var reportTimings = {};
  var coldCache = { totals: createEmptyCacheMetricTotals_(), items: {} };
  var warmCache = { totals: createEmptyCacheMetricTotals_(), items: {} };

  suites.forEach(function(suite) {
    var coldSamples = [];
    var warmSamples = [];
    var coldReadSamples = [];
    var warmReadSamples = [];
    var coldProcessingSamples = [];
    var warmProcessingSamples = [];
    var lastMeasurement = null;
    for (var i = 0; i < runs; i++) {
      lastMeasurement = measureReportPerformanceCase_(suite.key, startDate, endDate, groupFilter);
      coldSamples.push(lastMeasurement.cold.totalMs);
      warmSamples.push(lastMeasurement.warm.totalMs);
      coldReadSamples.push(lastMeasurement.cold.sourceReadMs);
      warmReadSamples.push(lastMeasurement.warm.sourceReadMs);
      coldProcessingSamples.push(lastMeasurement.cold.processingMs);
      warmProcessingSamples.push(lastMeasurement.warm.processingMs);
      mergeBenchmarkCacheTotals_(coldCache, lastMeasurement.cold);
      mergeBenchmarkCacheTotals_(warmCache, lastMeasurement.warm);
    }
    reportTimings[suite.key] = {
      label: suite.label,
      kind: suite.kind,
      cold: summarizeSeriesExtended_(coldSamples),
      warm: summarizeSeriesExtended_(warmSamples),
      sourceReadCold: summarizeSeriesExtended_(coldReadSamples),
      sourceReadWarm: summarizeSeriesExtended_(warmReadSamples),
      processingCold: summarizeSeriesExtended_(coldProcessingSamples),
      processingWarm: summarizeSeriesExtended_(warmProcessingSamples),
      payloadBytes: lastMeasurement ? lastMeasurement.cold.payloadBytes : 0,
      itemCount: lastMeasurement ? lastMeasurement.cold.itemCount : 0,
      resultStable: lastMeasurement ? lastMeasurement.resultStable : false
    };
  });

  var ranking = Object.keys(reportTimings).map(function(name) {
    return {
      name: name,
      label: reportTimings[name].label,
      kind: reportTimings[name].kind,
      coldAvg: reportTimings[name].cold.avg,
      warmAvg: reportTimings[name].warm.avg,
      payloadBytes: reportTimings[name].payloadBytes,
      resultStable: reportTimings[name].resultStable
    };
  }).sort(function(a, b) { return b.coldAvg - a.coldAvg; });

  var result = {
    benchmarkVersion: 'v3_chunked_cache_stable_audit_20260922',
    benchmarkAt: new Date().toISOString(),
    maNv: userSession.maNv,
    runs: runs,
    range: { startDate: startDate, endDate: endDate, nhomPtFilter: groupFilter },
    reportTimings: reportTimings,
    ranking: ranking,
    cacheDiagnostics: {
      itemLimitBytes: CACHE_ITEM_LIMIT_BYTES_,
      warningBytes: CACHE_ITEM_WARNING_BYTES_,
      cold: { totals: coldCache.totals, largestItems: Object.keys(coldCache.items).map(function(key) { return coldCache.items[key]; }).sort(function(a, b) { return b.bytes - a.bytes; }) },
      warm: { totals: warmCache.totals, largestItems: Object.keys(warmCache.items).map(function(key) { return warmCache.items[key]; }).sort(function(a, b) { return b.bytes - a.bytes; }) }
    }
  };

  var serializedResult = JSON.stringify(result);
  var resultBytes = getUtf8ByteLength_(serializedResult);
  var storedFullResult = false;
  if (resultBytes < CACHE_ITEM_WARNING_BYTES_) {
    try {
      CacheService.getScriptCache().put(REPORT_BENCHMARK_LAST_CACHE_KEY, serializedResult, REPORT_BENCHMARK_LAST_CACHE_TTL_SECONDS);
      storedFullResult = true;
    } catch (e1) {}
  }
  try {
    (typeof recoveryProperties_ === 'function' ? recoveryProperties_() : PropertiesService.getScriptProperties()).setProperty(REPORT_BENCHMARK_LAST_RESULT_KEY, JSON.stringify({
      benchmarkVersion: result.benchmarkVersion,
      benchmarkAt: result.benchmarkAt,
      runs: result.runs,
      range: result.range,
      ranking: result.ranking.slice(0, 5),
      resultBytes: resultBytes,
      cacheDiagnostics: result.cacheDiagnostics
    }));
  } catch (e2) {}
  try {
    (typeof recoveryProperties_ === 'function' ? recoveryProperties_() : PropertiesService.getScriptProperties()).setProperty(REPORT_BENCHMARK_LAST_META_KEY, JSON.stringify({
      benchmarkAt: result.benchmarkAt,
      cacheKey: REPORT_BENCHMARK_LAST_CACHE_KEY,
      resultBytes: resultBytes,
      hasFullResultInCache: storedFullResult
    }));
  } catch (e3) {}
  appendBenchmarkHistory_('benchmarkReportPerformanceSuite', {
    benchmarkVersion: result.benchmarkVersion,
    benchmarkAt: result.benchmarkAt,
    runs: result.runs,
    range: result.range,
    ranking: result.ranking.slice(0, 5),
    resultBytes: resultBytes,
    cacheDiagnostics: result.cacheDiagnostics
  });
  return result;
}

function getLastReportPerformanceBenchmark() {
  requireManagerSession_();
  try {
    var cacheRaw = CacheService.getScriptCache().get(REPORT_BENCHMARK_LAST_CACHE_KEY);
    if (cacheRaw) {
      try { return JSON.parse(cacheRaw); } catch (e1) {}
    }
  } catch (e2) {}

  var raw = (typeof recoveryProperties_ === 'function' ? recoveryProperties_() : PropertiesService.getScriptProperties()).getProperty(REPORT_BENCHMARK_LAST_RESULT_KEY);
  if (!raw) {
    var metaRaw = (typeof recoveryProperties_ === 'function' ? recoveryProperties_() : PropertiesService.getScriptProperties()).getProperty(REPORT_BENCHMARK_LAST_META_KEY);
    if (!metaRaw) return null;
    try {
      var meta = JSON.parse(metaRaw);
      return {
        warning: 'Không tìm thấy payload full trong Script Cache (có thể đã hết hạn).',
        meta: meta
      };
    } catch (e3) {
      return null;
    }
  }
  try {
    return JSON.parse(raw);
  } catch (e4) {
    return null;
  }
}

function runGetLastReportPerformanceBenchmark() {
  requireManagerSession_();
  var data = getLastReportPerformanceBenchmark();
  if (!data) {
    Logger.log('getLastReportPerformanceBenchmark => null');
    return null;
  }
  try {
    Logger.log('getLastReportPerformanceBenchmark => ' + JSON.stringify(data));
  } catch (e) {
    Logger.log('getLastReportPerformanceBenchmark => [payload quá lớn, không thể stringify toàn bộ]');
    try {
      Logger.log('getLastReportPerformanceBenchmark.meta => ' + JSON.stringify({
        benchmarkAt: data.benchmarkAt || null,
        runs: data.runs || null,
        range: data.range || null
      }));
    } catch (e2) {}
  }
  return data;
}

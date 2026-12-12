const KPI_REGRESSION_LAST_RESULT_KEY = 'KPI_REGRESSION_LAST_RESULT_JSON';
const KPI_REGRESSION_BASELINE_V2_KEY = 'KPI_REGRESSION_BASELINE_V2_JSON';
const KPI_REGRESSION_LAST_COMPARE_V2_KEY = 'KPI_REGRESSION_LAST_COMPARE_V2_JSON';
const REPORT_SUMMARY_BASELINE_KEY = 'REPORT_SUMMARY_BASELINE_V1_JSON';
const CALC_STATS_BASELINE_KEY = 'CALC_STATS_BASELINE_V1_JSON';

function stableStringify_(obj) {
  if (obj === null || typeof obj !== 'object') return JSON.stringify(obj);
  if (Array.isArray(obj)) return '[' + obj.map(stableStringify_).join(',') + ']';
  var keys = Object.keys(obj).sort();
  return '{' + keys.map(function(k) { return JSON.stringify(k) + ':' + stableStringify_(obj[k]); }).join(',') + '}';
}

function hashStringSimple_(input) {
  var str = String(input || '');
  var h = 0;
  for (var i = 0; i < str.length; i++) {
    h = ((h << 5) - h) + str.charCodeAt(i);
    h |= 0;
  }
  return String(h >>> 0);
}

function fingerprintDashboardData_(data) {
  var payload = {
    statusSummary: data && data.statusSummary ? data.statusSummary : null,
    statusDetailsCount: data && data.statusDetails ? data.statusDetails.length : 0,
    repairingDetailsCount: data && data.repairingDetails ? data.repairingDetails.length : 0,
    alertCount: data && data.preConversionAlerts && data.preConversionAlerts.alerts ? data.preConversionAlerts.alerts.length : 0,
    topBreakdown: data && data.statistics ? data.statistics.mostFrequentBreakdownMaPt : null,
    longestRepair: data && data.statistics ? data.statistics.longestRepair : null
  };
  return hashStringSimple_(stableStringify_(payload));
}

function fingerprintBreakdownData_(data) {
  var details = (data && data.details) ? data.details : [];
  var top5MaNk = details.slice(0, 5).map(function(x) { return String(x.maNk || x.Ma_NK || '').trim(); });
  var payload = {
    totalDetails: details.length,
    totalSC: data && data.summary ? data.summary.totalSC : 0,
    countDX: data && data.summary ? data.summary.countDX : 0,
    countCD: data && data.summary ? data.summary.countCD : 0,
    countKH: data && data.summary ? data.summary.countKH : 0,
    top5MaNk: top5MaNk
  };
  return hashStringSimple_(stableStringify_(payload));
}

function fingerprintPerformanceSummaryData_(rowsOrResult) {
  var list = Array.isArray(rowsOrResult)
    ? rowsOrResult
    : (rowsOrResult && Array.isArray(rowsOrResult.reportData) ? rowsOrResult.reportData : []);
  var totals = {
    count: list.length,
    totalDxRepairs: 0,
    totalCdRepairs: 0,
    totalKhRepairs: 0
  };
  list.forEach(function(r) {
    totals.totalDxRepairs += parseFloat(r.Lan_sua_DX || 0) || 0;
    totals.totalCdRepairs += parseFloat(r.Lan_sua_CD || 0) || 0;
    totals.totalKhRepairs += parseFloat(r.Lan_sua_KH || 0) || 0;
  });
  return hashStringSimple_(stableStringify_(totals));
}

function runKpiRegressionSuite_(iterations, startDateString, endDateString) {
  var userSession = getCurrentUserSession();
  if (!userSession.isLoggedIn || userSession.role !== ROLE_MANAGER) {
    throw new Error('Bạn cần là Quản lý để chạy regression KPI.');
  }

  var runs = Math.max(2, parseInt(iterations || 3, 10));
  var tz = Session.getScriptTimeZone();
  var today = new Date();
  var startDate = startDateString || Utilities.formatDate(new Date(today.getTime() - 30 * 24 * 60 * 60 * 1000), tz, 'yyyy-MM-dd');
  var endDate = endDateString || Utilities.formatDate(today, tz, 'yyyy-MM-dd');

  var baselineDashboard = getDashboardData(startDate, endDate);
  var baselineBreakdown = getBreakdownReportData(startDate, endDate, 'ALL', '', false);
  var baselinePerf = generatePerformanceSummary(startDate, endDate, '');
  var baseline = {
    dashboard: fingerprintDashboardData_(baselineDashboard),
    breakdown: fingerprintBreakdownData_(baselineBreakdown),
    performance: fingerprintPerformanceSummaryData_(baselinePerf)
  };

  var checks = [];
  for (var i = 1; i < runs; i++) {
    var d = fingerprintDashboardData_(getDashboardData(startDate, endDate));
    var b = fingerprintBreakdownData_(getBreakdownReportData(startDate, endDate, 'ALL', '', false));
    var p = fingerprintPerformanceSummaryData_(generatePerformanceSummary(startDate, endDate, ''));
    checks.push({
      run: i + 1,
      dashboardMatch: d === baseline.dashboard,
      breakdownMatch: b === baseline.breakdown,
      performanceMatch: p === baseline.performance
    });
  }

  var failed = checks.filter(function(c) {
    return !(c.dashboardMatch && c.breakdownMatch && c.performanceMatch);
  });

  var result = {
    checkedAt: new Date().toISOString(),
    role: userSession.role,
    maNv: userSession.maNv,
    runs: runs,
    range: { startDate: startDate, endDate: endDate },
    baseline: baseline,
    checks: checks,
    passed: failed.length === 0,
    failedCount: failed.length
  };

  (typeof recoveryProperties_ === 'function' ? recoveryProperties_() : PropertiesService.getScriptProperties()).setProperty(KPI_REGRESSION_LAST_RESULT_KEY, JSON.stringify(result));
  Logger.log('runKpiRegressionSuite => ' + JSON.stringify(result));
  return result;
}

function getLastKpiRegressionSuiteResult() {
  requireManagerSession_();
  var raw = (typeof recoveryProperties_ === 'function' ? recoveryProperties_() : PropertiesService.getScriptProperties()).getProperty(KPI_REGRESSION_LAST_RESULT_KEY);
  if (!raw) return null;
  try { return JSON.parse(raw); } catch (e) { return null; }
}

function getPreviousCompletedMonthRange_() {
  var now = new Date();
  var firstDayThisMonth = new Date(now.getFullYear(), now.getMonth(), 1);
  var lastDayPreviousMonth = new Date(firstDayThisMonth.getTime() - 1);
  var firstDayPreviousMonth = new Date(lastDayPreviousMonth.getFullYear(), lastDayPreviousMonth.getMonth(), 1);
  var tz = Session.getScriptTimeZone();
  return {
    startDate: Utilities.formatDate(firstDayPreviousMonth, tz, 'yyyy-MM-dd'),
    endDate: Utilities.formatDate(lastDayPreviousMonth, tz, 'yyyy-MM-dd')
  };
}

function buildKpiRegressionBaselineSnapshot_(startDate, endDate) {
  var dashboard = getDashboardData(startDate, endDate);
  var breakdown = getBreakdownReportData(startDate, endDate, 'ALL', '', false);
  var performance = generatePerformanceSummary(startDate, endDate, '');
  var performanceRows = performance && Array.isArray(performance.reportData) ? performance.reportData : [];
  return {
    fingerprints: {
      dashboard: fingerprintDashboardData_(dashboard),
      breakdown: fingerprintBreakdownData_(breakdown),
      performance: fingerprintPerformanceSummaryData_(performance)
    },
    summary: {
      dashboardTotalPt: Number(dashboard && dashboard.statusSummary && dashboard.statusSummary.total || 0),
      breakdownTotalSc: Number(breakdown && breakdown.summary && breakdown.summary.totalSC || 0),
      performanceRowCount: performanceRows.length
    }
  };
}

function captureKpiRegressionBaseline_(userSession, range) {
  var selectedRange = range || getPreviousCompletedMonthRange_();
  var snapshot = buildKpiRegressionBaselineSnapshot_(selectedRange.startDate, selectedRange.endDate);
  var payload = {
    capturedAt: new Date().toISOString(),
    role: userSession.role,
    maNv: userSession.maNv,
    range: selectedRange,
    fingerprints: snapshot.fingerprints,
    summary: snapshot.summary
  };
  var properties = (typeof recoveryProperties_ === 'function' ? recoveryProperties_() : PropertiesService.getScriptProperties());
  properties.setProperty(KPI_REGRESSION_BASELINE_V2_KEY, JSON.stringify(payload));
  properties.deleteProperty(KPI_REGRESSION_LAST_COMPARE_V2_KEY);
  return {
    mode: 'BASELINE_CREATED',
    passed: null,
    capturedAt: payload.capturedAt,
    range: payload.range,
    summary: payload.summary,
    message: 'Đã tạo mốc KPI cho kỳ đã kết thúc gần nhất.'
  };
}

function compareKpiRegressionBaseline_(userSession, baseline) {
  var current = buildKpiRegressionBaselineSnapshot_(baseline.range.startDate, baseline.range.endDate);
  var definitions = [
    { key: 'dashboard', label: 'Dashboard' },
    { key: 'breakdown', label: 'Báo cáo thời gian sửa chữa' },
    { key: 'performance', label: 'Báo cáo hiệu suất phương tiện' }
  ];
  var checks = definitions.map(function(definition) {
    return {
      key: definition.key,
      label: definition.label,
      passed: String((baseline.fingerprints || {})[definition.key] || '') === String(current.fingerprints[definition.key] || '')
    };
  });
  var changedSections = checks.filter(function(item) { return !item.passed; }).map(function(item) { return item.label; });
  var result = {
    mode: 'COMPARED',
    checkedAt: new Date().toISOString(),
    baselineCapturedAt: baseline.capturedAt || null,
    role: userSession.role,
    maNv: userSession.maNv,
    range: baseline.range,
    passed: changedSections.length === 0,
    changedSections: changedSections,
    checks: checks,
    baselineSummary: baseline.summary || null,
    currentSummary: current.summary
  };
  (typeof recoveryProperties_ === 'function' ? recoveryProperties_() : PropertiesService.getScriptProperties()).setProperty(KPI_REGRESSION_LAST_COMPARE_V2_KEY, JSON.stringify(result));
  return result;
}

function runKpiRegressionBaselineCheck() {
  var userSession = requireManagerSession_();
  var properties = (typeof recoveryProperties_ === 'function' ? recoveryProperties_() : PropertiesService.getScriptProperties());
  var raw = properties.getProperty(KPI_REGRESSION_BASELINE_V2_KEY);
  if (!raw) return captureKpiRegressionBaseline_(userSession);
  var baseline;
  try {
    baseline = JSON.parse(raw);
  } catch (e) {
    throw new Error('Mốc KPI đã lưu không hợp lệ. Hãy tạo lại mốc KPI.');
  }
  if (!baseline || !baseline.range || !baseline.range.startDate || !baseline.range.endDate || !baseline.fingerprints) {
    throw new Error('Mốc KPI chưa đủ thông tin. Hãy tạo lại mốc KPI.');
  }
  return compareKpiRegressionBaseline_(userSession, baseline);
}

function refreshKpiRegressionBaseline() {
  var userSession = requireManagerSession_();
  return captureKpiRegressionBaseline_(userSession);
}

function runQuickRegressionToday() {
  requireManagerSession_();
  return runKpiRegressionSuite_(3);
}

function defaultReportRanges_() {
  return [
    { startDate: '2026-03-01', endDate: '2026-03-31' },
    { startDate: '2026-03-30', endDate: '2026-04-05' },
    { startDate: '2026-04-05', endDate: '2026-04-05' }
  ];
}

function buildSummaryOnlySnapshot_(startDate, endDate) {
  var dashboard = getDashboardData(startDate, endDate) || {};
  var breakdown = getBreakdownReportData(startDate, endDate, 'ALL', '', false) || {};
  var planned = getPlannedRepairStatusData(startDate, endDate, 'ALL', '', '') || {};
  var perf = generatePerformanceSummary(startDate, endDate, '') || {};
  var perfRows = Array.isArray(perf.reportData) ? perf.reportData : [];
  var repairing = Array.isArray(dashboard.repairingDetails) ? dashboard.repairingDetails : [];
  var invalidRepairing = repairing.filter(function(r) {
    var maNk = String((r && r.maNk) || '').trim().toUpperCase();
    var loaiSc = String((r && r.loaiSC) || '').trim().toLowerCase();
    return maNk === 'N/A' || loaiSc === 'lỗi dữ liệu';
  }).length;
  var perfTotals = perfRows.reduce(function(acc, row) {
    acc.dx += Number(row.Lan_sua_DX || 0) || 0;
    acc.cd += Number(row.Lan_sua_CD || 0) || 0;
    acc.kh += Number(row.Lan_sua_KH || 0) || 0;
    return acc;
  }, { dx: 0, cd: 0, kh: 0 });

  return {
    range: { startDate: startDate, endDate: endDate },
    dashboard: {
      total: Number((dashboard.statusSummary || {}).total || 0),
      active: Number((dashboard.statusSummary || {}).active || 0),
      reserve: Number((dashboard.statusSummary || {}).reserve || 0),
      repairing: Number((dashboard.statusSummary || {}).repairing || 0),
      damaged: Number((dashboard.statusSummary || {}).damaged || 0),
      repairingDetailsCount: repairing.length,
      invalidRepairingCount: invalidRepairing,
      alertDx: Number((((dashboard.preConversionAlerts || {}).counts || {}).countDX) || 0),
      alertCd: Number((((dashboard.preConversionAlerts || {}).counts || {}).countCD) || 0),
      alertKh: Number((((dashboard.preConversionAlerts || {}).counts || {}).countKH) || 0)
    },
    breakdown: {
      totalDetails: Array.isArray(breakdown.details) ? breakdown.details.length : 0,
      totalSC: Number(((breakdown.summary || {}).totalSC) || 0),
      countDX: Number(((breakdown.summary || {}).countDX) || 0),
      countCD: Number(((breakdown.summary || {}).countCD) || 0),
      countKH: Number(((breakdown.summary || {}).countKH) || 0)
    },
    plannedRepair: {
      total: Number(planned.total || 0),
      onSchedule: Number(planned.onSchedule || 0),
      delayed: Number(planned.delayed || 0),
      currentlyDelayed: Number(planned.currentlyDelayed || 0),
      inProgress: Number(planned.inProgress || 0),
      extended: Number(planned.extended || 0)
    },
    performance: {
      reportRows: perfRows.length,
      totalDxRepairs: perfTotals.dx,
      totalCdRepairs: perfTotals.cd,
      totalKhRepairs: perfTotals.kh
    }
  };
}

function buildSummaryOnlyMatrix_(ranges) {
  var rs = Array.isArray(ranges) && ranges.length ? ranges : defaultReportRanges_();
  return rs.map(function(r) {
    var s = String((r && r.startDate) || '').trim();
    var e = String((r && r.endDate) || '').trim();
    return buildSummaryOnlySnapshot_(s, e);
  });
}

function captureReportSummaryBaselineMuc3_() {
  var userSession = getCurrentUserSession();
  if (!userSession.isLoggedIn || userSession.role !== ROLE_MANAGER) {
    throw new Error('Bạn cần là Quản lý để chụp baseline đối chiếu báo cáo.');
  }
  var matrix = buildSummaryOnlyMatrix_(defaultReportRanges_());
  var payload = {
    capturedAt: new Date().toISOString(),
    role: userSession.role,
    maNv: userSession.maNv,
    ranges: defaultReportRanges_(),
    matrix: matrix
  };
  (typeof recoveryProperties_ === 'function' ? recoveryProperties_() : PropertiesService.getScriptProperties()).setProperty(REPORT_SUMMARY_BASELINE_KEY, JSON.stringify(payload));
  Logger.log('captureReportSummaryBaselineMuc3 => ' + JSON.stringify(payload));
  return payload;
}

function compareReportSummaryAfterMuc3_() {
  var userSession = getCurrentUserSession();
  if (!userSession.isLoggedIn || userSession.role !== ROLE_MANAGER) {
    throw new Error('Bạn cần là Quản lý để so sánh trước/sau báo cáo.');
  }
  var raw = (typeof recoveryProperties_ === 'function' ? recoveryProperties_() : PropertiesService.getScriptProperties()).getProperty(REPORT_SUMMARY_BASELINE_KEY);
  if (!raw) {
    throw new Error('Chưa có baseline. Hãy chạy captureReportSummaryBaselineMuc3_() trước.');
  }
  var baseline = JSON.parse(raw);
  var currentMatrix = buildSummaryOnlyMatrix_(baseline.ranges || defaultReportRanges_());
  var checks = [];
  for (var i = 0; i < currentMatrix.length; i++) {
    var b = baseline.matrix[i] || {};
    var c = currentMatrix[i] || {};
    var dashboardMatch = stableStringify_(b.dashboard || {}) === stableStringify_(c.dashboard || {});
    var breakdownMatch = stableStringify_(b.breakdown || {}) === stableStringify_(c.breakdown || {});
    var plannedMatch = stableStringify_(b.plannedRepair || {}) === stableStringify_(c.plannedRepair || {});
    var performanceMatch = stableStringify_(b.performance || {}) === stableStringify_(c.performance || {});
    checks.push({
      range: c.range || b.range || null,
      dashboardMatch: dashboardMatch,
      breakdownMatch: breakdownMatch,
      plannedRepairMatch: plannedMatch,
      performanceMatch: performanceMatch,
      passed: dashboardMatch && breakdownMatch && plannedMatch && performanceMatch,
      before: b,
      after: c
    });
  }
  var failed = checks.filter(function(x) { return !x.passed; });
  var result = {
    comparedAt: new Date().toISOString(),
    baselineCapturedAt: baseline.capturedAt || null,
    totalRanges: checks.length,
    failedRanges: failed.length,
    passed: failed.length === 0,
    checks: checks
  };
  Logger.log('compareReportSummaryAfterMuc3 => ' + JSON.stringify(result));
  return result;
}

function runCalculateStatisticsCompat_(startDate, endDate, allNkScData, allLsGhData, dmHhData, filteredPhuongTien) {
  if (typeof calculateStatistics !== 'function') {
    throw new Error('Không tìm thấy hàm calculateStatistics để kiểm thử mục 4.');
  }
  // Tương thích cả chữ ký cũ (6 tham số) và chữ ký mới (4 tham số).
  if (calculateStatistics.length >= 6) {
    return calculateStatistics_(startDate, endDate, allNkScData, allLsGhData, dmHhData, filteredPhuongTien);
  }
  return calculateStatistics_(startDate, endDate, allNkScData, filteredPhuongTien);
}

function buildCalcStatsSnapshot_(startDate, endDate) {
  var allNkScData = getCombinedDataByRange_(SHEET_NAMES.NK_SC, startDate, endDate, 'Ngay_Gio_BD');
  var allLsGhData = getCombinedDataByRange_(SHEET_NAMES.LS_GH, startDate, endDate, 'Ngay_Gio_Ghi_Nhan');
  var dmHhData = getCachedSheetData_(SHEET_NAMES.DM_HU_HONG);
  var allPhuongTien = getCachedSheetData_(SHEET_NAMES.DM_PT);
  var stats = runCalculateStatisticsCompat_(startDate, endDate, allNkScData, allLsGhData, dmHhData, allPhuongTien) || {};
  var breakdownChartData = Array.isArray(stats.breakdownChartData) ? stats.breakdownChartData : [];
  var topRows = breakdownChartData.slice(1, 6);
  var payload = {
    range: { startDate: startDate, endDate: endDate },
    mostFrequentBreakdownEquipment: stats.mostFrequentBreakdownEquipment || null,
    mostFrequentBreakdownMaPt: stats.mostFrequentBreakdownMaPt || null,
    longestRepair: stats.longestRepair || null,
    topBreakdownRows: topRows
  };
  return {
    payload: payload,
    hash: hashStringSimple_(stableStringify_(payload))
  };
}

function captureCalculateStatisticsBaselineMuc4_() {
  var userSession = getCurrentUserSession();
  if (!userSession.isLoggedIn || userSession.role !== ROLE_MANAGER) {
    throw new Error('Bạn cần là Quản lý để chụp baseline kiểm thử mục 4.');
  }
  var ranges = defaultReportRanges_();
  var matrix = ranges.map(function(r) {
    return buildCalcStatsSnapshot_(r.startDate, r.endDate);
  });
  var payload = {
    capturedAt: new Date().toISOString(),
    role: userSession.role,
    maNv: userSession.maNv,
    ranges: ranges,
    matrix: matrix
  };
  (typeof recoveryProperties_ === 'function' ? recoveryProperties_() : PropertiesService.getScriptProperties()).setProperty(CALC_STATS_BASELINE_KEY, JSON.stringify(payload));
  Logger.log('captureCalculateStatisticsBaselineMuc4 => ' + JSON.stringify(payload));
  return payload;
}

function compareCalculateStatisticsAfterMuc4_() {
  var userSession = getCurrentUserSession();
  if (!userSession.isLoggedIn || userSession.role !== ROLE_MANAGER) {
    throw new Error('Bạn cần là Quản lý để so sánh kiểm thử mục 4.');
  }
  var raw = (typeof recoveryProperties_ === 'function' ? recoveryProperties_() : PropertiesService.getScriptProperties()).getProperty(CALC_STATS_BASELINE_KEY);
  if (!raw) {
    throw new Error('Chưa có baseline mục 4. Hãy chạy captureCalculateStatisticsBaselineMuc4_() trước.');
  }
  var baseline = JSON.parse(raw);
  var ranges = baseline.ranges || defaultReportRanges_();
  var checks = ranges.map(function(r, idx) {
    var before = baseline.matrix[idx];
    var after = buildCalcStatsSnapshot_(r.startDate, r.endDate);
    var passed = before && before.hash === after.hash;
    return {
      range: { startDate: r.startDate, endDate: r.endDate },
      passed: passed,
      beforeHash: before ? before.hash : null,
      afterHash: after.hash,
      before: before ? before.payload : null,
      after: after.payload
    };
  });
  var failed = checks.filter(function(c) { return !c.passed; });
  var result = {
    comparedAt: new Date().toISOString(),
    baselineCapturedAt: baseline.capturedAt || null,
    totalRanges: checks.length,
    failedRanges: failed.length,
    passed: failed.length === 0,
    checks: checks
  };
  Logger.log('compareCalculateStatisticsAfterMuc4 => ' + JSON.stringify(result));
  return result;
}

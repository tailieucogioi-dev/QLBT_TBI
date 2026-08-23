const assert = require('assert');
const fs = require('fs');
const vm = require('vm');

const source = fs.readFileSync('System_Diagnostics.js', 'utf8');

function createContext(options = {}) {
  const propertyValues = options.properties || {};
  const sheetHeaders = Object.assign({
    DM_PT: ['Ma_PT', 'Ten_PT'],
    DM_NV: ['Ma_NV', 'Vai_Tro'],
    DM_HU_HONG: ['Ma_HH'],
    NK_SC: ['Ma_NK', 'Ma_PT_Ref'],
    LS_GH: ['Ma_LSGH', 'Ma_NK_Ref'],
    LS_GIO_HD: ['Ma_LSGH', 'Ma_PT_Ref'],
    PHAN_CONG_PT: ['Ma_PC', 'Ma_NV_Ref', 'Ma_PT_Ref']
  }, options.sheetHeaders || {});
  let managerGuardCalls = 0;
  let propertyWriteCalls = 0;
  const headerReadRows = [];

  const context = {
    Date,
    JSON,
    Math,
    String,
    Array,
    Object,
    OPT_BENCHMARK_LAST_RESULT_KEY: 'OPT',
    REPORT_BENCHMARK_LAST_RESULT_KEY: 'REPORT',
    KPI_REGRESSION_LAST_RESULT_KEY: 'REGRESSION',
    KPI_REGRESSION_BASELINE_V2_KEY: 'REGRESSION_BASELINE',
    KPI_REGRESSION_LAST_COMPARE_V2_KEY: 'REGRESSION_COMPARE',
    CACHE_METRICS_PROP_KEY: 'CACHE',
    SHEET_NAMES: {
      DM_PT: 'DM_PT', DM_NV: 'DM_NV', DM_HU_HONG: 'DM_HU_HONG',
      NK_SC: 'NK_SC', LS_GH: 'LS_GH', LS_GIO_HD: 'LS_GIO_HD', PHAN_CONG_PT: 'PHAN_CONG_PT'
    },
    requireManagerSession_: () => {
      managerGuardCalls += 1;
      if (options.rejectManager) throw new Error('Bạn không có quyền thực hiện chức năng này.');
      return { isLoggedIn: true, maNv: 'QL01', role: 'Quản lý' };
    },
    getSessionConfig_: () => options.sessionConfig || {
      OPERATOR_IDLE_TIMEOUT: 10,
      MANAGER_IDLE_TIMEOUT: 30,
      CACHE_EXPIRATION_SECONDS: 1860
    },
    getQlbtEnvironmentDiagnostic_: () => ({
      environment: 'TEST',
      configured: true,
      scriptMatched: true,
      productionIsolationPassed: true
    }),
    PropertiesService: {
      getScriptProperties: () => ({
        getProperty: key => Object.prototype.hasOwnProperty.call(propertyValues, key) ? propertyValues[key] : null,
        setProperty: () => { propertyWriteCalls += 1; }
      })
    },
    getSS_: () => ({
      getSheetByName: name => {
        if (!Object.prototype.hasOwnProperty.call(sheetHeaders, name) || sheetHeaders[name] === null) return null;
        const headers = sheetHeaders[name];
        return {
          getLastRow: () => 4,
          getLastColumn: () => headers.length,
          getRange: row => {
            headerReadRows.push({ name, row });
            const values = row === 3 ? headers.slice() : ['TIÊU ĐỀ TRANG'];
            return { getValues: () => [values] };
          }
        };
      }
    })
  };
  vm.createContext(context);
  vm.runInContext(source, context);
  return {
    context,
    getManagerGuardCalls: () => managerGuardCalls,
    getPropertyWriteCalls: () => propertyWriteCalls,
    getHeaderReadRows: () => headerReadRows.slice()
  };
}

{
  const env = createContext({
    properties: {
      REPORT: JSON.stringify({ benchmarkAt: '2026-08-20T01:00:00.000Z' }),
      REGRESSION: JSON.stringify({ checkedAt: '2026-08-20T02:00:00.000Z', passed: true })
    }
  });
  const result = env.context.getSystemDiagnostics();
  assert.strictEqual(result.success, true);
  assert.strictEqual(result.status, 'ok');
  assert.strictEqual(result.environment.environment, 'TEST');
  assert.strictEqual(result.environment.productionIsolationPassed, true);
  assert.strictEqual(result.spreadsheet.requiredSheetCount, 7);
  assert.strictEqual(result.spreadsheet.missingSheetCount, 0);
  assert.strictEqual(result.spreadsheet.invalidHeaderCount, 0);
  assert.ok(result.spreadsheet.sheets.every(item => item.headerRow === 3), 'Ket qua phai ghi nhan header o dong 3.');
  assert.strictEqual(result.lastChecks.kpiRegressionPassed, true);
  assert.ok(env.getHeaderReadRows().every(item => item.row === 3), 'Chan doan dang doc nham dong tieu de khac dong 3.');
  assert.strictEqual(env.getManagerGuardCalls(), 1, 'Chan doan phai kiem tra quyen quan ly dung mot lan.');
  assert.strictEqual(env.getPropertyWriteCalls(), 0, 'Chan doan nhanh khong duoc ghi Script Properties.');
}

{
  const env = createContext({ sheetHeaders: { NK_SC: ['Ma_NK'], LS_GH: null } });
  const result = env.context.getSystemDiagnostics();
  assert.strictEqual(result.success, false);
  assert.strictEqual(result.status, 'error');
  assert.strictEqual(result.spreadsheet.missingSheetCount, 1);
  assert.strictEqual(result.spreadsheet.invalidHeaderCount, 1);
  assert.ok(result.problems.some(item => item.includes('Thiếu sheet LS_GH')));
  assert.ok(result.problems.some(item => item.includes('NK_SC thiếu cột: Ma_PT_Ref')));
}

{
  const env = createContext({
    properties: {
      REGRESSION: JSON.stringify({ checkedAt: '2026-08-01T00:00:00.000Z', passed: true }),
      REGRESSION_BASELINE: JSON.stringify({ capturedAt: '2026-08-20T03:00:00.000Z', range: { startDate: '2026-07-01', endDate: '2026-07-31' } })
    }
  });
  const result = env.context.getSystemDiagnostics();
  assert.strictEqual(result.lastChecks.kpiBaselineAvailable, true);
  assert.strictEqual(result.lastChecks.kpiRegressionPassed, null, 'Moc moi chua doi chieu khong duoc hien nham ket qua cu la Dat.');
  assert.strictEqual(result.lastChecks.kpiRegressionAt, '2026-08-20T03:00:00.000Z');
}

{
  const env = createContext({ rejectManager: true });
  assert.throws(() => env.context.getSystemDiagnostics(), /không có quyền/);
}

const clearCacheHtml = fs.readFileSync('ClearCache.html', 'utf8');
assert.ok(clearCacheHtml.includes("googleScriptRunPromise('getSystemDiagnostics')"));
assert.ok(clearCacheHtml.includes('if (runDiagnosticsBtn.disabled) return;'));
assert.ok(clearCacheHtml.includes('Kiểm tra chỉ chạy khi bấm nút;'), 'Giao dien phai noi ro chan doan khong tu chay.');
assert.ok(!clearCacheHtml.includes('</style>\n    </style>'), 'ClearCache con the dong style bi trung.');

const benchmarkSource = fs.readFileSync('Benchmark_Service.js', 'utf8');
const regressionSource = fs.readFileSync('Regression_Service.js', 'utf8');
const cacheSource = fs.readFileSync('Core_Cache.js', 'utf8');
['getLastOptimizationBenchmark', 'getBenchmarkHistory', 'clearBenchmarkHistory', 'getLastCriticalLoginBenchmark', 'getLastReportPerformanceBenchmark'].forEach(name => {
  const start = benchmarkSource.indexOf('function ' + name + '(');
  assert.ok(start >= 0, 'Khong tim thay ' + name);
  assert.ok(benchmarkSource.slice(start, start + 180).includes('requireManagerSession_();'), name + ' chua chan quyen quan ly.');
});
const regressionGetterStart = regressionSource.indexOf('function getLastKpiRegressionSuiteResult(');
assert.ok(regressionSource.slice(regressionGetterStart, regressionGetterStart + 180).includes('requireManagerSession_();'));
['getCacheMetricsSnapshot', 'getLastPersistedCacheMetrics', 'resetCacheMetrics'].forEach(name => {
  const start = cacheSource.indexOf('function ' + name + '(');
  assert.ok(cacheSource.slice(start, start + 180).includes('requireManagerSession_();'), name + ' chua chan quyen quan ly.');
});

console.log('diagnostics_stage5.test.js: OK');

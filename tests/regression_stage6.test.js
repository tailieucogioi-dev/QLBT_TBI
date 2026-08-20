const assert = require('assert');
const fs = require('fs');
const vm = require('vm');

const source = fs.readFileSync('Regression_Service.js', 'utf8');

function formatDate(date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function createEnvironment() {
  const properties = {};
  const state = {
    dashboardTotal: 12,
    breakdownCount: 4,
    performanceDx: 3
  };
  let managerGuardCalls = 0;

  const context = {
    console,
    Date,
    JSON,
    Math,
    String,
    Number,
    Array,
    Object,
    parseFloat,
    parseInt,
    isNaN,
    ROLE_MANAGER: 'Quản lý',
    Session: { getScriptTimeZone: () => 'Asia/Ho_Chi_Minh' },
    Utilities: { formatDate: date => formatDate(date) },
    Logger: { log: () => {} },
    PropertiesService: {
      getScriptProperties: () => ({
        getProperty: key => Object.prototype.hasOwnProperty.call(properties, key) ? properties[key] : null,
        setProperty: (key, value) => { properties[key] = String(value); },
        deleteProperty: key => { delete properties[key]; }
      })
    },
    requireManagerSession_: () => {
      managerGuardCalls += 1;
      return { isLoggedIn: true, role: 'Quản lý', maNv: 'QL01' };
    },
    getCurrentUserSession: () => ({ isLoggedIn: true, role: 'Quản lý', maNv: 'QL01' }),
    getDashboardData: () => ({
      statusSummary: { total: state.dashboardTotal },
      statusDetails: [],
      repairingDetails: [],
      preConversionAlerts: { alerts: [] },
      statistics: { mostFrequentBreakdownMaPt: 'GW01', longestRepair: null }
    }),
    getBreakdownReportData: () => ({
      details: Array.from({ length: state.breakdownCount }, (_, index) => ({ maNk: 'NK' + index })),
      summary: { totalSC: state.breakdownCount, countDX: state.breakdownCount, countCD: 0, countKH: 0 }
    }),
    generatePerformanceSummary: () => ({
      reportData: [{ Ma_PT: 'GW01', Lan_sua_DX: state.performanceDx, Lan_sua_CD: 0, Lan_sua_KH: 0 }],
      warnings: []
    }),
    getPlannedRepairStatusData: () => ({}),
    getCombinedDataByRange: () => [],
    getCachedSheetData: () => [],
    SHEET_NAMES: { NK_SC: 'NK_SC', LS_GH: 'LS_GH', DM_HU_HONG: 'DM_HU_HONG', DM_PT: 'DM_PT' }
  };
  vm.createContext(context);
  vm.runInContext(source, context);
  return { context, properties, state, getManagerGuardCalls: () => managerGuardCalls };
}

const env = createEnvironment();

const performanceHash1 = env.context.fingerprintPerformanceSummaryData_({
  reportData: [{ Lan_sua_DX: 1, Lan_sua_CD: 0, Lan_sua_KH: 0 }]
});
const performanceHash2 = env.context.fingerprintPerformanceSummaryData_({
  reportData: [{ Lan_sua_DX: 2, Lan_sua_CD: 0, Lan_sua_KH: 0 }]
});
assert.notStrictEqual(performanceHash1, performanceHash2, 'Doi chieu phai doc reportData ben trong ket qua bao cao hieu suat.');

const firstRun = env.context.runKpiRegressionBaselineCheck();
assert.strictEqual(firstRun.mode, 'BASELINE_CREATED');
assert.strictEqual(firstRun.passed, null);
assert.ok(env.properties.KPI_REGRESSION_BASELINE_V2_JSON, 'Lan dau phai luu moc KPI vao Script Properties.');

const secondRun = env.context.runKpiRegressionBaselineCheck();
assert.strictEqual(secondRun.mode, 'COMPARED');
assert.strictEqual(secondRun.passed, true);
assert.deepStrictEqual(Array.from(secondRun.changedSections), []);

env.state.performanceDx = 8;
const changedRun = env.context.runKpiRegressionBaselineCheck();
assert.strictEqual(changedRun.passed, false);
assert.ok(Array.from(changedRun.changedSections).includes('Báo cáo hiệu suất phương tiện'));
assert.ok(changedRun.checks.find(item => item.key === 'performance' && item.passed === false));

const refreshed = env.context.refreshKpiRegressionBaseline();
assert.strictEqual(refreshed.mode, 'BASELINE_CREATED');
assert.strictEqual(env.properties.KPI_REGRESSION_LAST_COMPARE_V2_JSON, undefined, 'Tao lai moc phai xoa ket qua doi chieu cu.');
const afterRefresh = env.context.runKpiRegressionBaselineCheck();
assert.strictEqual(afterRefresh.passed, true);
assert.ok(env.getManagerGuardCalls() >= 5, 'Moi API cong khai phai kiem tra quyen Quan ly.');

const clearCacheHtml = fs.readFileSync('ClearCache.html', 'utf8');
assert.ok(clearCacheHtml.includes("googleScriptRunPromise('runKpiRegressionBaselineCheck')"));
assert.ok(clearCacheHtml.includes("googleScriptRunPromise('refreshKpiRegressionBaseline')"));
assert.ok(clearCacheHtml.includes('Đối chiếu KPI'));
assert.ok(clearCacheHtml.includes('Chỉ tạo lại mốc sau khi bạn đã xác nhận thay đổi số liệu là đúng.'));

console.log('regression_stage6.test.js: OK');

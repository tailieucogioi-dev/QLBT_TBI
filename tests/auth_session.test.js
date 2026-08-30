const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const root = path.resolve(__dirname, '..');
const authSource = fs.readFileSync(path.join(root, 'Auth_Session.js'), 'utf8');
const webUiSource = fs.readFileSync(path.join(root, 'WebAppUI.html'), 'utf8');
const codeSource = fs.readFileSync(path.join(root, 'Code.js'), 'utf8');
const repairSource = fs.readFileSync(path.join(root, 'Repair_StartEnd.js'), 'utf8');
const extensionSource = fs.readFileSync(path.join(root, 'Repair_Extension.js'), 'utf8');
const reportSource = fs.readFileSync(path.join(root, 'Reports_Service.js'), 'utf8');
const dashboardSource = fs.readFileSync(path.join(root, 'Dashboard_Service.js'), 'utf8');
const managerServiceSources = [
  'MasterData_Staff.js',
  'MasterData_Equipment.js',
  'MasterData_DamageType.js',
  'MasterData_Assignment.js'
].map(file => fs.readFileSync(path.join(root, file), 'utf8')).join('\n');

function makePropertyStore(initial = {}) {
  const values = { ...initial };
  return {
    getProperties: () => ({ ...values }),
    getProperty: key => Object.prototype.hasOwnProperty.call(values, key) ? values[key] : null,
    setProperty: (key, value) => { values[key] = String(value); },
    setProperties: entries => Object.keys(entries || {}).forEach(key => { values[key] = String(entries[key]); }),
    deleteProperty: key => { delete values[key]; },
    deleteAllProperties: () => Object.keys(values).forEach(key => delete values[key]),
    _values: values
  };
}

function makeContext() {
  const cacheValues = new Map();
  const scriptCache = {
    get: key => cacheValues.has(key) ? cacheValues.get(key) : null,
    put: (key, value) => cacheValues.set(key, String(value)),
    remove: key => cacheValues.delete(key)
  };
  const userProps = makePropertyStore();
  const scriptProps = makePropertyStore();
  const staff = [
    { Ma_NV: 'NV01', Ten_NV: 'Nguyen Van A', Vai_Tro: 'Quản lý', Trang_Thai: 'Đang làm việc' },
    { Ma_NV: 'NV02', Ten_NV: 'Tran Van B', Vai_Tro: 'Điều khiển', Trang_Thai: 'Đang làm việc' },
    { Ma_NV: 'NV03', Ten_NV: 'Le Van C', Vai_Tro: 'Khac', Trang_Thai: 'Đang làm việc' }
  ];
  let uuidCounter = 0;
  let lockHeld = false;

  const context = {
    console,
    Logger: { log: () => {} },
    SHEET_NAMES: { DM_NV: 'DM_NV' },
    ROLE_MANAGER: 'Quản lý',
    ROLE_OPERATOR: 'Điều khiển',
    ACTIVE_SESSION_CACHE_KEY: 'active_session_',
    DEFAULT_CONFIG: { OPERATOR_IDLE_TIMEOUT: 10, MANAGER_IDLE_TIMEOUT: 30, CACHE_EXPIRATION_SECONDS: 3600 },
    FORCE_RELOGIN_ON_DO_GET: false,
    EXEC_DATA_CACHE: {},
    CacheService: { getScriptCache: () => scriptCache },
    PropertiesService: {
      getUserProperties: () => userProps,
      getScriptProperties: () => scriptProps
    },
    Utilities: {
      getUuid: () => `claim-${++uuidCounter}`,
      formatDate: () => '08:30 ngày 20/08/2026'
    },
    Session: { getScriptTimeZone: () => 'Asia/Ho_Chi_Minh' },
    LockService: {
      getScriptLock: () => ({
        waitLock: () => { lockHeld = true; },
        hasLock: () => lockHeld,
        releaseLock: () => { lockHeld = false; }
      })
    },
    HtmlService: {
      createTemplateFromFile: name => ({
        evaluate: () => ({
          getContent: () => `<section>${name}</section>`,
          setTitle() { return this; }
        })
      })
    },
    getCachedSheetData_: sheet => sheet === 'DM_NV' ? staff : [],
    isStaffAvailable_: row => String(row.Trang_Thai || '') === 'Đang làm việc',
    getStaffStatus_: row => row.Trang_Thai || 'Đang làm việc',
    logAuditActionToSheet_: () => {},
    setTimeout,
    clearTimeout
  };
  vm.createContext(context);
  vm.runInContext(authSource, context, { filename: 'Auth_Session.js' });
  return { context, cacheValues, userProps, scriptProps, staff };
}

(function testLatestLoginWinsAndDifferentUsersRemainIndependent() {
  const { context, scriptProps } = makeContext();
  const first = context.login('NV01');
  assert.strictEqual(first.success, true, 'valid manager must log in');
  assert.ok(first.sessionToken, 'login must issue a browser session token');

  const second = context.login('NV01');
  assert.strictEqual(second.success, true, 'same employee may log in again on another device');
  assert.notStrictEqual(second.sessionToken, first.sessionToken, 'later login must replace the previous token');
  assert.throws(
    () => context.validateBrowserSessionToken_(first.sessionToken, { touch: false }),
    /SESSION_REPLACED/,
    'the older browser token must be rejected'
  );
  assert.strictEqual(context.validateBrowserSessionToken_(second.sessionToken, { touch: false }).maNv, 'NV01');

  const otherUser = context.login('NV02');
  assert.strictEqual(otherUser.success, true, 'a different employee must have an independent session');
  assert.strictEqual(context.validateBrowserSessionToken_(second.sessionToken, { touch: false }).maNv, 'NV01');
  assert.strictEqual(context.validateBrowserSessionToken_(otherUser.sessionToken, { touch: false }).maNv, 'NV02');
  assert.ok(scriptProps.getProperty(context.getSessionPropertyKey_('NV01')));
  assert.ok(scriptProps.getProperty(context.getSessionPropertyKey_('NV02')));
  assert.strictEqual(context.login('NV03').success, false, 'unsupported staff role must not log in');
})();

(function testOlderDeviceCannotLogoutTheLatestSession() {
  const { context } = makeContext();
  const oldLogin = context.login('NV01');
  const latestLogin = context.login('NV01');
  assert.strictEqual(context.logout(oldLogin.sessionToken).success, true);
  assert.strictEqual(
    context.validateBrowserSessionToken_(latestLogin.sessionToken, { touch: false }).maNv,
    'NV01',
    'logging out from an older device must not remove the latest session'
  );
})();

(function testAuthenticatedDispatcherRequiresCurrentTokenAndAllowListedMethod() {
  const { context } = makeContext();
  context.getEquipmentList = () => 'protected-result';
  const oldLogin = context.login('NV01');
  assert.strictEqual(
    context.authenticatedApiCall(oldLogin.sessionToken, 'getEquipmentList', []),
    'protected-result'
  );
  assert.throws(
    () => context.authenticatedApiCall(oldLogin.sessionToken, 'notAnAllowedRpc', []),
    /không hợp lệ|chưa được cấp quyền/
  );
  context.login('NV01');
  assert.throws(
    () => context.authenticatedApiCall(oldLogin.sessionToken, 'getEquipmentList', []),
    /SESSION_REPLACED/
  );
})();

(function testViewAllowListAndRoleBoundary() {
  const { context } = makeContext();
  context.getCurrentUserSession = () => ({ isLoggedIn: true, maNv: 'NV02', role: 'Điều khiển', tenNV: 'Tran Van B' });
  assert.throws(() => context.loadView('Dashboard'), /không có quyền/);
  assert.throws(() => context.loadView('../WebAppUI'), /không hợp lệ/);
  assert.match(context.loadView('OperatorStatus'), /OperatorStatus/);

  context.getCurrentUserSession = () => ({ isLoggedIn: true, maNv: 'NV01', role: 'Quản lý', tenNV: 'Nguyen Van A' });
  assert.match(context.loadView('StartRepair'), /StartRepair/, 'manager keeps access to operator workflows');
  assert.match(context.loadView('DamageGroupReport'), /DamageGroupReport/, 'all current manager menu views stay reachable');
})();

(function testLogoutAlwaysClearsSessionWhenAuditFails() {
  const { context, scriptProps } = makeContext();
  const loginResult = context.login('NV02');
  assert.strictEqual(loginResult.success, true);
  context.logAuditActionToSheet_ = () => { throw new Error('audit unavailable'); };
  assert.strictEqual(context.logout(loginResult.sessionToken).success, true);
  assert.strictEqual(scriptProps.getProperty(context.getSessionPropertyKey_('NV02')), null);
})();

(function testCurrentRoleIsRefreshedFromStaffMaster() {
  const { context, staff, scriptProps } = makeContext();
  const loginResult = context.login('NV01');
  assert.strictEqual(loginResult.role, 'Quản lý');
  staff[0].Vai_Tro = 'Điều khiển';
  context.clearCachedCurrentSessionInExec_();
  const current = context.getCurrentUserSession(loginResult.sessionToken);
  assert.strictEqual(current.role, 'Điều khiển');
  const stored = JSON.parse(scriptProps.getProperty(context.getSessionPropertyKey_('NV01')));
  assert.strictEqual(stored.role, 'Điều khiển');
})();

(function testSessionConfigurationIsManagerOnlyAndValidated() {
  const { context } = makeContext();
  context.getCurrentUserSession = () => ({ isLoggedIn: true, maNv: 'NV02', role: 'Điều khiển' });
  assert.throws(
    () => context.saveSessionConfig({ OPERATOR_IDLE_TIMEOUT: 10, MANAGER_IDLE_TIMEOUT: 30, CACHE_EXPIRATION_SECONDS: 3600 }),
    /không có quyền/
  );
  context.getCurrentUserSession = () => ({ isLoggedIn: true, maNv: 'NV01', role: 'Quản lý' });
  const invalid = context.saveSessionConfig({ OPERATOR_IDLE_TIMEOUT: 10, MANAGER_IDLE_TIMEOUT: 30, CACHE_EXPIRATION_SECONDS: 100 });
  assert.strictEqual(invalid.success, false, 'cache TTL shorter than idle timeout must be rejected');
})();

(function testClientUsesBrowserTokenAndLatestLoginWinsFlow() {
  assert.match(webUiSource, /const CLIENT_SESSION_TOKEN_KEY = 'qlbt_session_token_v2'/);
  assert.match(webUiSource, /\.authenticatedApiCall\(sessionToken, functionName, args\)/);
  assert.match(webUiSource, /sessionStorage\.setItem\(CLIENT_SESSION_TOKEN_KEY, response\.sessionToken\)/);
  assert.match(webUiSource, /\.checkSessionStatus\(sessionToken\)/);
  assert.match(webUiSource, /\.logout\(sessionToken\)/);
  assert.match(webUiSource, /SESSION_REPLACED/);
  assert.doesNotMatch(webUiSource, /renderSessionConflict/);
  assert.doesNotMatch(webUiSource, /\.forceLogoutSession\(/);
  assert.doesNotMatch(webUiSource, /type="email"[^>]*id="ma_nv"/);
  assert.match(webUiSource, /let suppressSessionExpiredMessageUntilNextLogin = false/);
  assert.match(webUiSource, /function handleLogout\(\) \{\s*suppressSessionExpiredMessageUntilNextLogin = true;/);
  assert.match(webUiSource, /function handleLogin\(\) \{\s*suppressSessionExpiredMessageUntilNextLogin = false;/);
  assert.match(webUiSource, /if \(suppressSessionExpiredMessageUntilNextLogin\) return true;/);
})();

(function testEveryLiteralClientRpcIsServerAllowListed() {
  const htmlSources = fs.readdirSync(root)
    .filter(file => file.endsWith('.html') && !file.startsWith('KTPT_'))
    .map(file => fs.readFileSync(path.join(root, file), 'utf8'))
    .join('\n');
  const usedMethods = [...htmlSources.matchAll(/googleScriptRunPromise\(\s*['"]([^'"]+)['"]/g)]
    .map(match => match[1]);
  const allowListBlock = (authSource.match(/const AUTHENTICATED_RPC_METHODS = Object\.freeze\(\[([\s\S]*?)\]\);/) || [])[1] || '';
  const allowedMethods = new Set([...allowListBlock.matchAll(/'([^']+)'/g)].map(match => match[1]));
  const missing = [...new Set(usedMethods)].filter(name => !allowedMethods.has(name));
  assert.deepStrictEqual(missing, [], `client RPC methods missing from authenticated allow-list: ${missing.join(', ')}`);
  assert.ok(![...allowedMethods].some(name => name.startsWith('KTPT_')), 'QLBT_TBI không còn mở RPC KT_PT.');
})();

(function testEverySidebarViewIsServerAllowListed() {
  const menuViews = [...webUiSource.matchAll(/data-view-name="([A-Za-z][A-Za-z0-9_]*)"/g)].map(match => match[1]);
  const managerList = (authSource.match(/const MANAGER_VIEW_NAMES = Object\.freeze\(\[([^;]+)\]\);/) || [])[1] || '';
  const operatorList = (authSource.match(/const OPERATOR_VIEW_NAMES = Object\.freeze\(\[([^;]+)\]\);/) || [])[1] || '';
  const allowedSource = managerList + operatorList;
  const missing = [...new Set(menuViews)].filter(view => !allowedSource.includes(`'${view}'`));
  assert.deepStrictEqual(missing, [], `sidebar views missing from server allow-list: ${missing.join(', ')}`);
  assert.ok(!menuViews.some(view => view.startsWith('KTPT_')), 'Sidebar QLBT_TBI không còn màn hình KT_PT.');
})();

(function testMasterDataMutationsRequireManagerSession() {
  const protectedFunctions = [
    'addStaff', 'updateStaff', 'deleteStaff',
    'addEquipment', 'updateEquipment', 'deleteEquipment', 'restoreEquipmentFromTransfer',
    'addDamageType', 'updateDamageType', 'deleteDamageType',
    'addAssignment', 'updateAssignment', 'deleteAssignment'
  ];
  protectedFunctions.forEach(name => {
    const pattern = new RegExp(`function\\s+${name}\\s*\\([^)]*\\)\\s*\\{\\s*requireManagerSession_\\(\\);`);
    assert.match(managerServiceSources, pattern, `${name} must verify manager role before processing data`);
  });
  assert.match(
    managerServiceSources,
    /function\s+getDamageTypeFilterData\s*\([^)]*\)\s*\{\s*requireAuthenticatedSession_\(\[ROLE_MANAGER, ROLE_OPERATOR\]\);/,
    'operator damage-type fallback must require a valid app session'
  );
})();

(function testSensitiveConfigurationAndArchiveEndpointsRequireManager() {
  const protectedFunctions = [
    'saveAgeFactorConfig', 'archiveSpecificYear', 'saveDeepArchiveConfig',
    'getDeepArchiveConfig', 'setupArchivingTrigger', 'clearStaticCache',
    'setupEmailTriggers', 'removeEmailTriggers'
  ];
  protectedFunctions.forEach(name => {
    const pattern = new RegExp(`function\\s+${name}\\s*\\([^)]*\\)\\s*\\{\\s*requireManagerSession_\\(\\);`);
    assert.match(codeSource, pattern, `${name} must verify manager role before accessing configuration or archive state`);
  });
})();

(function testRepairAndReportEndpointsVerifyRoleBeforeReadingData() {
  const repairBothRoles = [
    'getInitialStartRepairData', 'getInitialEndRepairData', 'getActiveRepairData',
    'submitStartRepair', 'checkEquipmentStatusAndActiveRepair',
    'submitEndRepair', 'submitEndRepairBatch', 'deleteRepairRecord'
  ];
  repairBothRoles.forEach(name => {
    const pattern = new RegExp(`function\\s+${name}\\s*\\([^)]*\\)\\s*\\{[\\s\\S]{0,180}?requireAuthenticatedSession_\\(\\[ROLE_MANAGER, ROLE_OPERATOR\\]\\)`);
    assert.match(repairSource, pattern, `${name} must require a manager/operator session before data access`);
  });

  ['getPlannedRepairsForExtension', 'submitExtendRepair', 'updateExtensionChain'].forEach(name => {
    const pattern = new RegExp(`function\\s+${name}\\s*\\([^)]*\\)\\s*\\{\\s*requireManagerSession_\\(\\);`);
    assert.match(extensionSource, pattern, `${name} must require manager role`);
  });

  const managerReports = [
    'getPlannedRepairStatusData', 'getGeneralStatisticsBundle', 'getGeneralStatisticsPtDetails',
    'getRecurrentFailureAnalysis', 'getEquipmentStatusReportData', 'getFilterDataForAnalysis',
    'getDamageGroupReportInitData', 'getDamageGroupReportData', 'generatePerformanceSummary',
    'getIndividualHoursReportData', 'getEquipmentHoursReportData', 'getAuditLogReportData'
  ];
  managerReports.forEach(name => {
    const pattern = new RegExp(`function\\s+${name}\\s*\\([^)]*\\)\\s*\\{\\s*requireManagerSession_\\(\\);`);
    assert.match(reportSource, pattern, `${name} must require manager role before cache/data access`);
  });
  assert.match(reportSource, /function\s+getBreakdownReportData[\s\S]{0,260}?requireAuthenticatedSession_\(\[ROLE_MANAGER, ROLE_OPERATOR\]\)/);
  assert.match(reportSource, /reportSession\.role === ROLE_OPERATOR[\s\S]{0,420}?getAssignedMaPtsForUser_\(reportSession\.maNv, true, operatorTempMaPt\)/);
  assert.match(reportSource, /function\s+getOperatorBreakdownReportData[\s\S]{0,180}?requireAuthenticatedSession_\(\[ROLE_OPERATOR\]\)/);

  assert.match(dashboardSource, /function\s+getDashboardData\s*\([^)]*\)\s*\{\s*const userSession = requireManagerSession_\(\);/);
  assert.match(dashboardSource, /function\s+getBreakdownDetails\s*\([^)]*\)\s*\{\s*requireManagerSession_\(\);/);
})();

(function testLegacyManagerReportEndpointsAreProtected() {
  const managerFunctions = [
    'getMaintenanceEfficiencyData', 'getFailureDetailsByPtAndHh', 'getUniqueNhomPtList',
    'getRepairDetailsForContextMenu', 'quickSearchRepair', 'getEquipmentHoursChartData', 'getTrendData'
  ];
  managerFunctions.forEach(name => {
    const pattern = new RegExp(`function\\s+${name}\\s*\\([^)]*\\)\\s*\\{\\s*requireManagerSession_\\(\\);`);
    assert.match(codeSource, pattern, `${name} must require manager role before cache/data access`);
  });
})();

(function testGlobalInitAndHourLogEndpointsVerifyRole() {
  assert.match(
    codeSource,
    /function\s+getGlobalInitData\s*\([^)]*\)\s*\{\s*const userSession = requireAuthenticatedSession_\(\[ROLE_MANAGER, ROLE_OPERATOR\]\);/,
    'global initialization must not return master data before authentication'
  );
  ['submitHourLog', 'getLastHourLog', 'updateHourLogsBatch', 'deleteHourLog'].forEach(name => {
    const pattern = new RegExp(`function\\s+${name}\\s*\\([^)]*\\)\\s*\\{[\\s\\S]{0,120}?requireManagerSession_\\(\\)`);
    assert.match(codeSource, pattern, `${name} must require manager role`);
  });
  assert.match(codeSource, /function\s+importHourLogBatch\s*\([^)]*\)\s*\{\s*var userSession = requireManagerSession_\(\);/);
})();

(function testOperatorBreakdownScopeIsRebuiltOnServerBeforeCacheLookup() {
  let capturedParams = null;
  let assignedArgs = null;
  const reportContext = {
    console,
    ROLE_MANAGER: 'Quản lý',
    ROLE_OPERATOR: 'Điều khiển',
    SHEET_NAMES: { NK_SC: 'NK_SC', LS_GH: 'LS_GH', DM_PT: 'DM_PT' },
    requireAuthenticatedSession_: () => ({ isLoggedIn: true, maNv: 'NV02', role: 'Điều khiển' }),
    parseDateSafe: value => value instanceof Date ? new Date(value.getTime()) : new Date(value),
    buildReportDateRange_: (start, end, parser) => {
      const startDate = parser(start); startDate.setHours(0, 0, 0, 0);
      const endDate = parser(end); endDate.setHours(23, 59, 59, 999);
      return { startDate, endDate, startMs: startDate.getTime(), endMs: endDate.getTime() };
    },
    getAssignedMaPtsForUser_: (...args) => {
      assignedArgs = args;
      return new Set(['PT-ASSIGNED']);
    },
    tryGetReportResultCache_: (name, params) => {
      capturedParams = params;
      return { hit: true, value: { marker: 'cached' } };
    }
  };
  vm.createContext(reportContext);
  vm.runInContext(reportSource, reportContext, { filename: 'Reports_Service.js' });
  const result = reportContext.getBreakdownReportData(
    '2026-08-01', '2026-08-20', 'ALL', '', false, null,
    { allowedMaPts: new Set(['PT-NOT-ALLOWED']), operatorTempMaPt: 'PT-TEMP' }
  );
  assert.strictEqual(result.marker, 'cached');
  assert.deepStrictEqual(assignedArgs, ['NV02', true, 'PT-TEMP']);
  assert.deepStrictEqual(Array.from(capturedParams.allowedMaPts), ['PT-ASSIGNED']);
})();

console.log('auth_session.test.js: OK');

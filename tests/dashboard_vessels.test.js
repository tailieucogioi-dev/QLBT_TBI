const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const source = fs.readFileSync(path.resolve(__dirname, '..', 'Dashboard_Service.js'), 'utf8');
const dashboardHtml = fs.readFileSync(path.resolve(__dirname, '..', 'Dashboard.html'), 'utf8');
const reportsServiceSource = fs.readFileSync(path.resolve(__dirname, '..', 'Reports_Service.js'), 'utf8');
const parseDateSafe = value => value instanceof Date ? new Date(value.getTime()) : new Date(value);
const context = {
  console,
  Date,
  String,
  Number,
  Math,
  JSON,
  Set,
  Map,
  parseDateSafe,
  SHEET_NAMES: {},
  Session: { getScriptTimeZone: () => 'Asia/Ho_Chi_Minh' },
  Utilities: {
    base64EncodeWebSafe: value => Buffer.from(String(value)).toString('base64url'),
    formatDate: value => {
      const d = parseDateSafe(value);
      const pad = n => String(n).padStart(2, '0');
      return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
    }
  },
  CacheService: {
    getScriptCache: () => ({ get: () => null, put: () => {}, remove: () => {} })
  },
  getSheetVersionToken_: () => 'test-version',
  isRepairRecordOpen_: row => String(row.Trang_Thai || '').trim() === 'Đang Sửa Chữa',
  buildOpenRepairMapByMaPt_: repairRows => Object.fromEntries(repairRows.map(row => [String(row.Ma_PT_Ref).trim(), row]))
};

vm.createContext(context);
vm.runInContext(source, context, { filename: 'Dashboard_Service.js' });

assert(!source.includes('getActiveVesselsForDashboard_'));
assert(!source.includes('SHEET_NAMES.KH_TAU'));
assert(!dashboardHtml.includes('cardActiveVessels'));

const repairStatus = context.calculateEquipmentStatus_(
  [{ Ma_PT: 'PM02', Ten_PT: 'Xe nâng cont PM02', Nhom_PT: 'Xe Nâng container', Trang_thai: 'Đang sửa chữa' }],
  [{ Ma_NK: 'DX260828-001', Ma_PT_Ref: 'PM02', Loai_SC: 'Đột xuất (Đang hoạt động)', Ma_HH_Ref: 'HH-DC-01', Mo_Ta_HH: 'Lỗi động cơ', Ngay_Gio_BD: new Date('2026-08-28T06:00:00'), Trang_Thai: 'Đang Sửa Chữa', Nguoi_BC_Ref: 'NV01' }],
  [{ Ma_NV: 'NV01', Ten_NV: 'Người báo' }]
);
assert.strictEqual(repairStatus.repairing.length, 1);
assert.strictEqual(repairStatus.repairing[0].maPt, 'PM02');
assert.strictEqual(repairStatus.repairing[0].maHh, 'HH-DC-01');

const twoStatus = context.calculateEquipmentStatus_(
  [
    { Ma_PT: 'T02', Ten_PT: 'T02', Nhom_PT: 'Xe nâng', Trang_thai: 'Hoạt động' },
    { Ma_PT: 'T01', Ten_PT: 'T01', Nhom_PT: 'Xe nâng', Trang_thai: 'Hoạt động' },
    { Ma_PT: 'DP01', Ten_PT: 'DP01', Nhom_PT: 'Xe nâng', Trang_thai: 'Dự phòng' },
    { Ma_PT: 'SC01', Ten_PT: 'SC01', Nhom_PT: 'Đầu kéo', Trang_thai: 'Đang sửa chữa' }
  ],
  [],
  []
);
assert.strictEqual(twoStatus.summary.total, 3);
assert.strictEqual(twoStatus.summary.active, 2);
assert.strictEqual(twoStatus.summary.repairing, 1);
assert.deepStrictEqual(Array.from(twoStatus.activeReserve, row => row.maPt), ['T01', 'T02']);

const ticketStats = context.calculateStatistics_(
  '2026-08-01',
  '2026-08-30',
  [
    { Ma_NK: 'DX01', Ma_PT_Ref: 'PM02', Loai_SC: 'Đột xuất (Đang hoạt động)', Ngay_Gio_BD: new Date('2026-08-10T08:00:00'), Ngay_Gio_HT: new Date('2026-08-10T10:00:00'), Trang_Thai: 'Hoàn Thành' },
    { Ma_NK: 'CD01', Ma_PT_Ref: 'PM02', Loai_SC: 'Chủ động (Không hoạt động)', Ngay_Gio_BD: new Date('2026-08-11T08:00:00'), Ngay_Gio_HT: new Date('2026-08-11T09:00:00'), Trang_Thai: 'Hoàn Thành' },
    { Ma_NK: 'DX02', Ma_PT_Ref: 'TB03', Loai_SC: 'Đột xuất (Đang hoạt động)', Ngay_Gio_BD: new Date('2026-08-12T08:00:00'), Ngay_Gio_HT: new Date('2026-08-12T09:00:00'), Trang_Thai: 'Hoàn Thành' },
    { Ma_NK: 'KH01', Ma_PT_Ref: 'TB03', Loai_SC: 'Sửa chữa có kế hoạch', Ngay_Gio_BD: new Date('2026-08-13T08:00:00'), Ngay_Gio_HT: new Date('2026-08-13T09:00:00'), Trang_Thai: 'Hoàn Thành' }
  ],
  [
    { Ma_PT: 'PM02', Ten_PT: 'PM02' },
    { Ma_PT: 'TB03', Ten_PT: 'TB03' }
  ]
);
assert.strictEqual(ticketStats.totalBreakdownTickets, 3);
assert.strictEqual(ticketStats.mostFrequentBreakdownMaPt, 'PM02');
assert.strictEqual(ticketStats.mostFrequentBreakdownEquipment, 'PM02: 2 phiếu');
assert.deepStrictEqual(Array.from(ticketStats.breakdownChartData[0]), ['Phương tiện', 'Số phiếu HH']);

assert(source.includes('`${mostFrequentMaPt}: ${maxCount} phiếu`'));
assert(source.includes('SHEET_NAMES.DM_PT'));
assert(source.includes('SHEET_NAMES.NK_SC'));
assert(source.includes('SHEET_NAMES.LS_GH'));
assert(source.includes('maHh: r.maHh'));
assert(source.includes('totalBreakdownTickets: stats.totalBreakdownTickets'));
assert(source.includes('const DASHBOARD_CACHE_TTL_SECONDS = 180;'));
assert(source.includes('cache.put(dashboardCacheKey, JSON.stringify(result), DASHBOARD_CACHE_TTL_SECONDS)'));
assert(source.includes('if (cache.get(dashboardCacheKey))'));
assert(source.includes('WARNING: Ghi cache Dashboard thất bại'));

const dashboardCacheStore = new Map();
const dashboardCacheWrites = [];
const dashboardPerfLogs = [];
const dashboardCacheContext = {
  console,
  Date,
  String,
  Number,
  Math,
  JSON,
  Set,
  Map,
  parseDateSafe,
  ROLE_MANAGER: 'Quản lý',
  ROLE_OPERATOR: 'Điều khiển',
  SHEET_NAMES: {
    NK_SC: 'NK_SC', LS_GH: 'LS_GH', DM_HU_HONG: 'DM_HU_HONG', DM_PT: 'DM_PT',
    DM_NV: 'DM_NV', PHAN_CONG_PT: 'PHAN_CONG_PT'
  },
  Session: { getScriptTimeZone: () => 'Asia/Ho_Chi_Minh' },
  Utilities: {
    base64EncodeWebSafe: value => Buffer.from(String(value)).toString('base64url'),
    formatDate: value => value instanceof Date ? value.toISOString().slice(0, 19) : String(value)
  },
  CacheService: {
    getScriptCache: () => ({
      get: key => dashboardCacheStore.get(key) || null,
      put: (key, value, ttl) => {
        dashboardCacheStore.set(key, value);
        dashboardCacheWrites.push({ key, ttl });
      },
      remove: key => dashboardCacheStore.delete(key)
    })
  },
  Logger: { log: message => dashboardPerfLogs.push(String(message)) },
  safeLog: () => {},
  requireManagerSession_: () => ({ maNv: 'NV01', role: 'Quản lý' }),
  getSheetVersionToken_: () => 'test-version',
  getCachedSheetData_: sheetName => sheetName === 'DM_PT'
    ? [{ Ma_PT: 'PM02', Ten_PT: 'PM02', Nhom_PT: 'Xe nâng container', Trang_thai: 'Hoạt động' }]
    : [],
  getCombinedDataByRange_: () => [],
  getConversionThreshold: () => 24,
  invalidateSheetCaches_: () => {},
  isRepairRecordOpen_: () => false,
  buildOpenRepairMapByMaPt_: () => ({})
};
vm.createContext(dashboardCacheContext);
vm.runInContext(source, dashboardCacheContext, { filename: 'Dashboard_Service.cache.test.js' });
const firstCoreDashboard = dashboardCacheContext.getDashboardData('2026-08-01', '2026-08-30', false, 'CORE');
const secondCoreDashboard = dashboardCacheContext.getDashboardData('2026-08-01', '2026-08-30', false, 'CORE');
assert.strictEqual(firstCoreDashboard.statusSummary.active, 1);
assert.strictEqual(secondCoreDashboard.statusSummary.active, 1);
assert.strictEqual(dashboardCacheWrites.length, 1, 'Lần tải CORE thứ hai phải dùng cache đã lưu.');
assert.strictEqual(dashboardCacheWrites[0].ttl, 180, 'Cache Dashboard phải được lưu trong 180 giây.');
assert(dashboardPerfLogs.some(line => line.includes('DASHBOARD_PERF requested=CORE returned=CORE cache=MISS') && line.includes('cacheWrite=OK')));
assert(dashboardPerfLogs.some(line => line.includes('DASHBOARD_PERF requested=CORE returned=CORE cache=HIT')));

const fullCacheKey = 'dashboard_v8_20260830_ktpt_cutover_full_test-version_Quản lý_NV01_2026-08-01_2026-08-30';
const fullDashboardPayload = JSON.parse(JSON.stringify(firstCoreDashboard));
fullDashboardPayload.supplementalPending = false;
dashboardCacheStore.set(fullCacheKey, JSON.stringify(fullDashboardPayload));
const writesBeforeFullHit = dashboardCacheWrites.length;
const fullDashboardFromFirstCall = dashboardCacheContext.getDashboardData('2026-08-01', '2026-08-30', false, 'CORE');
assert.strictEqual(fullDashboardFromFirstCall.supplementalPending, false, 'Yêu cầu CORE phải ưu tiên cache FULL còn hiệu lực.');
assert.strictEqual(fullDashboardFromFirstCall.statusSummary.active, 1);
assert.strictEqual(dashboardCacheWrites.length, writesBeforeFullHit, 'Cache FULL HIT không được tính lại hoặc ghi cache mới.');
assert(dashboardPerfLogs.some(line => line.includes('DASHBOARD_PERF requested=CORE returned=FULL cache=HIT')));

assert(dashboardHtml.includes('Cảnh báo SC quá hạn'));
assert(dashboardHtml.includes('<th>Mã HH</th>'));
assert(dashboardHtml.includes('id="cardActive"'));
assert(dashboardHtml.includes('PT Hoạt động'));
assert(dashboardHtml.includes('id="dashboardStatusModal"'));
assert(dashboardHtml.includes('id="dashboardStatusGroupCards"'));
assert(dashboardHtml.includes("button.onclick = () => renderDashboardStatusList('active', group)"));
assert(dashboardHtml.includes("activeRows.filter(row => !currentDashboardStatusGroup"));
assert(dashboardHtml.includes("[currentDashboardStatusType, currentDashboardStatusGroup]"));
assert(dashboardHtml.includes('showDashboardStatusNotice'));
assert(dashboardHtml.includes('background: none !important'));
assert(dashboardHtml.includes('text-align: right'));
assert(dashboardHtml.includes('background: #0759ad'));
assert(dashboardHtml.includes("openDashboardStatusModal('active')"));
assert(dashboardHtml.includes("openDashboardStatusModal('repairing')"));
assert(!dashboardHtml.includes('Sẵn sàng (Hoạt động + DP)'));
assert(!dashboardHtml.includes("['Dự phòng', summary.reserve]"));
assert(dashboardHtml.includes("loadDashboardData(true)"));
assert(dashboardHtml.includes("fa-sync-alt fa-spin me-1\"></i> Làm mới"));
assert(!dashboardHtml.includes("fa-sync-alt fa-spin me-1\"></i> Đang tải..."));
assert(dashboardHtml.includes('await loadDashboardData(false)'));
assert(dashboardHtml.includes("forceRefresh, 'CORE'"));
assert(dashboardHtml.includes("false, 'FULL'"));
assert(dashboardHtml.includes('if (coreData.supplementalPending !== true)'));
assert(source.includes("String(loadScope || '').toUpperCase() === 'CORE'"));
assert(source.includes('DASHBOARD_PERF requested=${requestedScope} returned=${returnedScope}'));
assert(dashboardHtml.includes('PT có nhiều phiếu HH nhất (30 ngày)'));
assert(dashboardHtml.includes("title: 'Số phiếu HH'"));
assert(dashboardHtml.includes('data-tooltip='));
assert(dashboardHtml.includes('dashboard-quick-search-grid'));
assert(dashboardHtml.includes('id="qsGrid"'));
assert(dashboardHtml.includes("qsGrid.classList.toggle('qs-mode-days', cfg.showDays)"));
assert(dashboardHtml.includes('.dashboard-quick-search-grid.qs-mode-days'));
assert(dashboardHtml.includes('dashboard-list-modal qlbt-scroll-modal'));
assert(dashboardHtml.includes('dashboard-quick-modal qlbt-scroll-modal'));
assert(dashboardHtml.includes('window.__qlbtDashboardResizeHandler'));
assert(!dashboardHtml.includes("document.createElement('style')"));
assert(reportsServiceSource.includes("headers = ['STT', 'Mã PT', 'Tên PT', 'Nhóm PT', 'Mã NK', 'Loại SC', 'Mã hư hỏng', 'Mô tả HH', 'TG BĐ SC', 'Thời gian SC']"));
assert(dashboardHtml.includes('<p class="card-subtitle-dashboard">ĐX / CĐ / KH</p>'));
assert(!dashboardHtml.includes('Cảnh báo SC Quá hạn (ĐX/CĐ/KH)'));
console.log('dashboard_vessels.test.js: OK');

const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const source = fs.readFileSync(path.resolve(__dirname, '..', 'Dashboard_Service.js'), 'utf8');
const dashboardHtml = fs.readFileSync(path.resolve(__dirname, '..', 'Dashboard.html'), 'utf8');
const rows = [
  { Ma_CC: 'CC2', Ten_Tau: 'TAU B', Cau_Cang: 'K12', TG_CC_Du_Kien: '2026-08-18T09:00:00', TG_RC_Du_Kien: '2026-08-18T11:00:00', SL_XD: 200, Don_Vi_SL: 'CONT' },
  { Ma_CC: 'CC1', Ten_Tau: 'TAU A', Cau_Cang: 'K10', TG_CC_Du_Kien: '2026-08-18T07:00:00', TG_RC_Du_Kien: '2026-08-18T12:00:00', TG_CC: '2026-08-18T08:00:00', SL_XD: 1000, Don_Vi_SL: 'TAN' },
  { Ma_CC: 'CC3', Ten_Tau: 'TAU C', Cau_Cang: 'K11', TG_CC_Du_Kien: '2026-08-18T08:00:00', TG_RC_Du_Kien: '2026-08-18T10:00:00' },
  { Ma_CC: 'CC4', Ten_Tau: 'TAU D', Cau_Cang: 'K13', TG_CC_Du_Kien: '2026-08-18T11:00:00', TG_RC_Du_Kien: '2026-08-18T14:00:00' }
];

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
  SHEET_NAMES: { KH_TAU: 'KH_Tau' },
  Session: { getScriptTimeZone: () => 'Asia/Ho_Chi_Minh' },
  Utilities: {
    formatDate: value => {
      const d = parseDateSafe(value);
      const pad = n => String(n).padStart(2, '0');
      return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
    }
  },
  KTPT_reportReadRows_: () => rows,
  KTPT_getTauTgCc_: row => row.TG_CC || row.TG_CC_Du_Kien || '',
  KTPT_getTauTgRc_: row => row.TG_RC || row.TG_RC_Du_Kien || ''
};

vm.createContext(context);
vm.runInContext(source, context, { filename: 'Dashboard_Service.js' });

const result = context.getActiveVesselsForDashboard_(new Date('2026-08-18T10:00:00'));
assert.deepStrictEqual(Array.from(result, row => row.maCc), ['CC1', 'CC2']);
assert.strictEqual(result[0].tgCc, '2026-08-18T08:00:00');
assert.strictEqual(result[0].tgRcDuKien, '2026-08-18T12:00:00');
assert.strictEqual(result[0].slXd, 1000);
assert.strictEqual(result[0].donViSl, 'TAN');

// TG_RC đúng bằng thời điểm hiện tại đã kết thúc khoảng khai thác và không được đếm.
assert(!result.some(row => row.maCc === 'CC3'));
assert(!result.some(row => row.maCc === 'CC4'));

assert(source.includes('`${mostFrequentMaPt}: ${maxCount} lần`'));
assert(dashboardHtml.includes('Cảnh báo SC quá hạn'));
assert(dashboardHtml.includes('<p class="card-subtitle-dashboard">ĐX / CĐ / KH</p>'));
assert(!dashboardHtml.includes('Cảnh báo SC Quá hạn (ĐX/CĐ/KH)'));
console.log('dashboard_vessels.test.js: OK');

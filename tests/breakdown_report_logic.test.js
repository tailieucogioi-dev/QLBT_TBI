const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const source = fs.readFileSync(path.join(__dirname, '..', 'Reports_Service.js'), 'utf8');
const repairs = [
  {
    Ma_NK: 'NK01', Ma_PT_Ref: 'PT01', Ma_HH_Ref: 'FTR-EN-01',
    Ngay_Gio_BD: new Date('2020-08-01T08:00:00'), Ngay_Gio_HT: new Date('2020-08-01T10:00:00'),
    Loai_SC: 'Đột xuất (Đang hoạt động)', Trang_Thai: 'Hoàn Thành', Mo_Ta_HH: 'Đã hoàn thành'
  },
  {
    Ma_NK: 'NK02', Ma_PT_Ref: 'PT01', Ma_HH_Ref: 'FTR-EN-02',
    Ngay_Gio_BD: new Date('2020-08-02T08:00:00'), Ngay_Gio_HT: '',
    Loai_SC: 'Chủ động (Không hoạt động)', Trang_Thai: 'Đang Sửa Chữa', Mo_Ta_HH: 'Đang thực hiện'
  },
  {
    Ma_NK: 'NK03', Ma_PT_Ref: 'PT01', Ma_HH_Ref: 'FTR-EN-03',
    Ngay_Gio_BD: new Date('2020-08-03T10:00:00'), Ngay_Gio_HT: new Date('2020-08-03T09:00:00'),
    Loai_SC: 'Sửa chữa có kế hoạch', Trang_Thai: 'Hoàn Thành', Mo_Ta_HH: 'Sai thứ tự thời gian'
  },
  {
    Ma_NK: 'NK04', Ma_PT_Ref: 'PT01', Ma_HH_Ref: 'FTR-EN-04',
    Ngay_Gio_BD: new Date('2020-08-04T08:00:00'), Ngay_Gio_HT: new Date('2020-08-04T11:00:00'),
    Loai_SC: 'Đột xuất', Trang_Thai: 'Hoàn Thành', Mo_Ta_HH: 'Nhãn lịch sử rút gọn'
  },
  {
    Ma_NK: 'NK05', Ma_PT_Ref: 'PT01', Ma_HH_Ref: 'FTR-EN-05',
    Ngay_Gio_BD: new Date('2020-08-05T08:00:00'), Ngay_Gio_HT: new Date('2020-08-05T12:00:00'),
    Loai_SC: 'Chủ động', Trang_Thai: 'Hoàn Thành', Mo_Ta_HH: 'Nhãn lịch sử rút gọn'
  },
  {
    Ma_NK: 'NK06', Ma_PT_Ref: 'PT01', Ma_HH_Ref: 'FTR-EN-06',
    Ngay_Gio_BD: new Date('2020-08-06T08:00:00'), Ngay_Gio_HT: new Date('2020-08-06T13:00:00'),
    Loai_SC: 'Sửa chữa có KH', Trang_Thai: 'Hoàn Thành', Mo_Ta_HH: 'Nhãn kế hoạch rút gọn'
  },
  {
    Ma_NK: 'NK07', Ma_PT_Ref: 'PT01', Ma_HH_Ref: 'FTR-EN-07',
    Ngay_Gio_BD: new Date('2020-08-07T08:00:00'), Ngay_Gio_HT: new Date('2020-08-07T14:00:00'),
    Loai_SC: 'Kế hoạch từ CĐ', Trang_Thai: 'Hoàn Thành', Mo_Ta_HH: 'Nhãn kế hoạch chuyển đổi'
  },
  {
    Ma_NK: 'NK08', Ma_PT_Ref: 'PT01', Ma_HH_Ref: 'FTR-EN-08',
    Ngay_Gio_BD: new Date('2020-08-08T08:00:00'), Ngay_Gio_HT: new Date('2020-08-08T15:00:00'),
    Loai_SC: 'Loại lịch sử chưa chuẩn hóa', Trang_Thai: 'Hoàn Thành', Mo_Ta_HH: 'Loại khác phải được đối soát'
  }
];

const context = {
  console,
  ROLE_MANAGER: 'Quản lý',
  ROLE_OPERATOR: 'Điều khiển',
  SHEET_NAMES: { NK_SC: 'NK_SC', LS_GH: 'LS_GH', DM_PT: 'DM_PT' },
  requireAuthenticatedSession_: () => ({ role: 'Quản lý', maNv: 'NV01' }),
  parseDateSafe: value => value instanceof Date ? new Date(value.getTime()) : new Date(value),
  tryGetReportResultCache_: () => ({ hit: false }),
  saveReportResultCache_: (_entry, value) => value,
  getCombinedDataByRange_: sheet => sheet === 'NK_SC' ? repairs : [],
  getCachedSheetData_: sheet => sheet === 'DM_PT'
    ? [{ Ma_PT: 'PT01', Ten_PT: 'PT 01', Nhom_PT: 'Xe nâng' }]
    : [],
  compareMaNK: (a, b) => String(a).localeCompare(String(b)),
  Session: { getScriptTimeZone: () => 'Asia/Ho_Chi_Minh' },
  Utilities: { formatDate: date => new Date(date).toISOString() }
};

vm.createContext(context);
vm.runInContext(source, context, { filename: 'Reports_Service.js' });

const report = context.getBreakdownReportData('2020-08-01', '2020-08-31', 'ALL', '', false);
assert.strictEqual(report.summary.totalSC, 8);
assert.strictEqual(report.summary.countDX, 2);
assert.strictEqual(report.summary.hoursDX, '5.00 giờ');
assert.strictEqual(report.summary.countCD, 2);
assert.strictEqual(report.summary.hoursCD, '4.00 giờ');
assert.strictEqual(report.summary.countKH, 3);
assert.strictEqual(report.summary.hoursKH, '11.00 giờ');
assert.strictEqual(report.summary.countOther, 1);
assert.strictEqual(report.summary.hoursOther, '7.00 giờ');
assert.strictEqual(
  report.summary.totalSC,
  report.summary.countDX + report.summary.countCD + report.summary.countKH + report.summary.countOther
);
assert.strictEqual(report.summary.inProgressCount, 1);
assert.strictEqual(report.summary.invalidTimeCount, 1);
assert.strictEqual(report.details.find(row => row.maNk === 'NK02').thoiGianDaSua, 'Đang sửa chữa');
assert.strictEqual(report.details.find(row => row.maNk === 'NK02').durationState, 'IN_PROGRESS');
assert.strictEqual(report.details.find(row => row.maNk === 'NK03').thoiGianDaSua, 'Dữ liệu giờ không hợp lệ');
assert.strictEqual(report.details.find(row => row.maNk === 'NK03').durationState, 'INVALID');

assert.throws(
  () => context.getBreakdownReportData('2020-09-02', '2020-09-01', 'ALL', '', false),
  /Khoảng thời gian báo cáo không hợp lệ/
);
assert.throws(
  () => context.getBreakdownReportData('2999-01-01', '2999-01-02', 'ALL', '', false),
  /không được lớn hơn ngày hiện tại/
);

console.log('breakdown_report_logic.test.js: OK');

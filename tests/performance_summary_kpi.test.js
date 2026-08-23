const assert = require('assert');
const fs = require('fs');
const vm = require('vm');

const codeSource = fs.readFileSync('Code.js', 'utf8');
const reportSource = fs.readFileSync('Reports_Service.js', 'utf8');
const uiSource = fs.readFileSync('PerformanceSummary.html', 'utf8');

function extractFunction(source, name) {
  const start = source.indexOf(`function ${name}(`);
  assert.ok(start >= 0, `Không tìm thấy hàm ${name}`);
  const braceStart = source.indexOf('{', start);
  let depth = 0;
  let quote = null;
  let escaped = false;
  for (let i = braceStart; i < source.length; i += 1) {
    const ch = source[i];
    if (quote) {
      if (escaped) escaped = false;
      else if (ch === '\\') escaped = true;
      else if (ch === quote) quote = null;
      continue;
    }
    if (ch === '"' || ch === "'" || ch === '`') {
      quote = ch;
      continue;
    }
    if (ch === '{') depth += 1;
    if (ch === '}') {
      depth -= 1;
      if (depth === 0) return source.slice(start, i + 1);
    }
  }
  throw new Error(`Hàm ${name} không kết thúc hợp lệ`);
}

const context = {
  console,
  Date,
  Math,
  Number,
  String,
  Array,
  Object,
  Set,
  parseFloat,
  parseInt,
  isNaN,
  Logger: { log: () => {} },
  Session: { getScriptTimeZone: () => 'Asia/Ho_Chi_Minh' },
  Utilities: {
    formatDate: date => `${String(date.getDate()).padStart(2, '0')}/${String(date.getMonth() + 1).padStart(2, '0')}/${date.getFullYear()}`
  },
  parseDateSafe: value => value instanceof Date ? new Date(value.getTime()) : new Date(value),
  findLatestLogsBatch: () => ({}),
  getAgeFactorConfig: () => [{ maxAge: 999, MTTR_Factor: 1, MTBF_Factor: 1, AVAIL_Factor: 1 }],
  shouldLogUptimeDebug_: () => false,
  EQUIPMENT_STATUS_LIQUIDATED: 'Thanh lý',
  EQUIPMENT_STATUS_TRANSFERRED: 'Chuyển đơn vị'
};
vm.createContext(context);
vm.runInContext(extractFunction(codeSource, 'normalizeLifecycleText_'), context);
vm.runInContext(extractFunction(codeSource, 'getEquipmentStatus_'), context);
vm.runInContext(extractFunction(codeSource, 'isEquipmentLiquidated_'), context);
vm.runInContext(extractFunction(codeSource, 'isEquipmentTransferred_'), context);
vm.runInContext(extractFunction(codeSource, 'isEquipmentAssignable_'), context);
vm.runInContext(extractFunction(codeSource, 'groupHourLogsByPt'), context);
vm.runInContext(extractFunction(codeSource, 'getHourLogForPeriod'), context);
vm.runInContext(extractFunction(codeSource, 'calculateMTTR_MTBF_'), context);

assert.strictEqual(context.isEquipmentAssignable_({ Trang_thai: 'Hoạt động' }), true);
assert.strictEqual(context.isEquipmentAssignable_({ Trang_thai: 'Thanh lý' }), false);
assert.strictEqual(context.isEquipmentAssignable_({ Trang_thai: 'Chuyển đơn vị' }), false);
assert.strictEqual(context.isEquipmentAssignable_({ Trang_thai: '  chuyen don vi  ' }), false);

function hourLog(maPt, date, newReading, type = 'Ghi nhận định kỳ', oldReading = '') {
  return {
    Ma_PT_Ref: maPt,
    Ngay_Ghi_Nhan: new Date(date),
    Chi_So_Moi: newReading,
    Chi_So_Cu: oldReading,
    Loai_Ghi_Nhan: type
  };
}

// Thay đồng hồ hợp lệ phải nối được cả phần giờ của đồng hồ cũ và đồng hồ mới.
const meterLogs = context.groupHourLogsByPt([
  hourLog('PT01', '2026-01-01T08:00:00', 9800),
  hourLog('PT01', '2026-01-15T08:00:00', 5, 'Thay mới đồng hồ giờ HD', 10000),
  hourLog('PT01', '2026-01-31T08:00:00', 105)
]).PT01;
const meterResult = context.getHourLogForPeriod(
  'PT01', new Date('2026-01-01'), new Date('2026-01-31'), meterLogs
);
assert.strictEqual(meterResult.isValid, true);
assert.strictEqual(meterResult.hasMeterChange, true);
assert.strictEqual(meterResult.hours, 300);

const invalidMeterLogs = context.groupHourLogsByPt([
  hourLog('PT_BAD', '2026-01-01T08:00:00', 100),
  hourLog('PT_BAD', '2026-01-31T08:00:00', 5, 'Thay mới đồng hồ giờ HD', '')
]).PT_BAD;
const invalidMeterResult = context.getHourLogForPeriod(
  'PT_BAD', new Date('2026-01-01'), new Date('2026-01-31'), invalidMeterLogs
);
assert.strictEqual(invalidMeterResult.isValid, false);
assert.strictEqual(invalidMeterResult.dataStatus, 'INVALID_HOUR_SEQUENCE');

const equipment = [
  { Ma_PT: 'PT01', Ten_PT: 'PT không hư hỏng', Nhom_PT: 'A', Nam_SX: 2020, Nam_Su_Dung: 2020 },
  { Ma_PT: 'PT02', Ten_PT: 'PT có sửa chữa', Nhom_PT: 'A', Nam_SX: 2020, Nam_Su_Dung: 2020 }
];
const hours = [
  hourLog('PT01', '2026-01-01T08:00:00', 0),
  hourLog('PT01', '2026-01-31T08:00:00', 100),
  hourLog('PT02', '2026-01-01T08:00:00', 0),
  hourLog('PT02', '2026-01-31T08:00:00', 100)
];
const repairs = [
  {
    Ma_PT_Ref: 'PT02', Loai_SC: 'Đột xuất (Đang hoạt động)', Trang_Thai: 'Hoàn Thành',
    Ngay_Gio_BD: new Date('2026-01-05T08:00:00'), Ngay_Gio_HT: new Date('2026-01-05T18:00:00')
  },
  {
    Ma_PT_Ref: 'PT02', Loai_SC: 'Chủ động (Không hoạt động)', Trang_Thai: 'Đang sửa chữa',
    Ngay_Gio_BD: new Date('2026-01-30T08:00:00'), Ngay_Gio_HT: ''
  },
  {
    Ma_PT_Ref: 'PT02', Loai_SC: 'Sửa chữa có kế hoạch', Trang_Thai: 'Hoàn Thành',
    Ngay_Gio_BD: new Date('2026-01-10T08:00:00'), Ngay_Gio_HT: new Date('2026-01-10T12:00:00')
  }
];

const result = context.calculateMTTR_MTBF_(repairs, equipment, hours, '', 'GROUP', '2026-01-01', '2026-01-31');
const noBreakdown = result.Details_PT.find(row => row.maPt === 'PT01');
const repaired = result.Details_PT.find(row => row.maPt === 'PT02');

assert.ok(noBreakdown, 'PT có giờ nhưng không có phiếu sửa chữa vẫn phải xuất hiện');
assert.strictEqual(noBreakdown.evaluationCode, 'NO_BREAKDOWN');
assert.strictEqual(noBreakdown.Op_Avail, '1.0000');
assert.strictEqual(noBreakdown.Tech_Avail, '1.0000');
assert.strictEqual(noBreakdown.MBI_Ratio, '0.0000');

assert.strictEqual(repaired.totalBreakdowns, 2);
assert.strictEqual(repaired.totalCompletedBreakdownRepairs, 1);
assert.strictEqual(repaired.MTTR_Hours, '10.00', 'MTTR không được chia thêm cho phiếu đang sửa');
assert.strictEqual(result.MTTR_Global_Hours, '10.00', 'MTTR chuẩn không được chia cho phiếu KH hoàn thành');
assert.ok(parseFloat(repaired.Op_Avail) < 1, 'Phiếu đang sửa phải làm giảm Op Availability');
assert.strictEqual(noBreakdown.evaluationLabel, 'Tốt');
assert.ok(parseFloat(noBreakdown.Performance_Score) >= 100, 'PT không hư hỏng phải có điểm tốt khi giờ hoạt động hợp lệ');
assert.strictEqual(repaired.evaluationLabel, 'Cần cải thiện');
assert.ok(parseFloat(repaired.Performance_Score) < 80, 'điểm tổng hợp phải phản ánh MTBF và Op Availability yếu');

// Các chuẩn phải liên kết toán học, không nhân Availability độc lập.
context.getAgeFactorConfig = () => [{ maxAge: 999, label: 'PT cũ', MTTR_Factor: 1.2, MTBF_Factor: 0.8, AVAIL_Factor: 0.85 }];
const adjustedResult = context.calculateMTTR_MTBF_(repairs, equipment, hours, '', 'GROUP', '2026-01-01', '2026-01-31');
const adjustedPt = adjustedResult.Details_PT.find(row => row.maPt === 'PT02');
assert.strictEqual(adjustedPt.MTTR_Adj_Hours, '12.00');
assert.strictEqual(adjustedPt.MTBF_Adj_Hours, '80.00');
assert.strictEqual(adjustedPt.MBI_Adj, '0.2475', 'MBI chuẩn phải dùng tỷ lệ hệ số MTTR/MTBF');
assert.strictEqual(adjustedPt.Op_Avail_Adj, '0.8016', 'Op Availability chuẩn phải suy ra từ MBI chuẩn');
assert.strictEqual(adjustedPt.Tech_Avail_Adj, '0.8696', 'Tech Availability chuẩn phải suy ra từ MTTR/MTBF chuẩn');

const unknownAgeResult = context.calculateMTTR_MTBF_(
  [],
  [{ Ma_PT: 'PT_UNKNOWN', Ten_PT: 'Thiếu năm', Nhom_PT: 'A', Nam_SX: '', Nam_Su_Dung: '' }],
  [hourLog('PT_UNKNOWN', '2026-01-01T08:00:00', 0), hourLog('PT_UNKNOWN', '2026-01-31T08:00:00', 100)],
  '', 'GROUP', '2026-01-01', '2026-01-31'
);
const unknownAge = unknownAgeResult.Details_PT[0];
assert.strictEqual(unknownAge.ageKnown, false);
assert.strictEqual(unknownAge.ptAge, null, 'PT thiếu năm không được gán về năm 1900');

// Không còn nhánh xuất file mặc định dữ liệu không hợp lệ thành Tốt.
assert.doesNotMatch(reportSource, /var danhGia = 'Tốt';/);
assert.match(reportSource, /row\.Danh_Gia \|\| modalData\.Danh_Gia \|\| 'Chưa đủ dữ liệu'/);
assert.match(reportSource, /calculationVersion: 'PERFORMANCE_V4_EXCLUDE_INACTIVE'/);
assert.match(reportSource, /eligiblePtList = allPhuongTien\.filter\(pt => isEquipmentAssignable_\(pt\)\)/);
assert.doesNotMatch(uiSource, /<span class="text-danger fw-bold">N\/A<\/span>/);
assert.match(uiSource, /Phân tích ảnh hưởng của tuổi PT/);
assert.match(uiSource, /Tổng quan hiệu suất/);
assert.match(uiSource, /Chi tiết sửa chữa/);
assert.match(uiSource, /Điểm tổng hợp = MTTR 35% \+ MTBF 40% \+ Op Avail 25%/);
assert.match(uiSource, /data-ps-filter/);
assert.match(uiSource, /ps-code-button/);
assert.doesNotMatch(uiSource, /class="pt-row-trigger"/);
assert.match(uiSource, /value: '', text: 'Tất cả nhóm PT'/);
assert.doesNotMatch(uiSource, /Hãy chọn một nhóm PT để chuẩn chung có ý nghĩa/);
assert.match(uiSource, /id="ageChartsTab"/);
assert.match(uiSource, /id="ageDataTab"/);
assert.match(uiSource, /setAgePanel\('DATA'\)/);
assert.doesNotMatch(uiSource, /\.ps-age-list \{ max-height:/);
assert.match(uiSource, /id="psMessage" class="message-inline ps-header-message"/);
assert.match(uiSource, /grid-template-columns: repeat\(6, minmax\(96px, 1fr\)\)/);
assert.match(uiSource, /class="btn-group btn-group-sm ps-mode-buttons"/);
assert.match(uiSource, /ageCardFilter === key \? 'active' : ''/);
assert.match(uiSource, /Chú giải màu biểu đồ/);
assert.match(uiSource, /Xu hướng theo tuổi/);
assert.match(uiSource, /MTTR – thời gian sửa chữa trung bình/);
assert.match(uiSource, /MTBF – thời gian hoạt động trung bình giữa hai lần hư hỏng/);
assert.match(uiSource, /MBI – tỷ lệ thời gian dừng do hư hỏng/);
assert.match(uiSource, /Tech Avail – mức sẵn sàng kỹ thuật/);
assert.match(uiSource, /data-performance-help="SCORE"/);
assert.match(uiSource, /data-age-help="GOOD"/);
assert.match(uiSource, /bar: \{ groupWidth: '42%' \}/);
assert.match(uiSource, /detailModal\.classList\.remove\('hidden'\);\s*requestAnimationFrame\(\(\) => drawNormalizedScoreChart\(metrics\)\)/);
assert.doesNotMatch(uiSource, /\(r=\$\{r\.toFixed\(2\)\}, n=\$\{pairs\.length\}\)/);

console.log('performance_summary_kpi.test.js: OK');

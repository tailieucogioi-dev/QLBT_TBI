// ====================================================================
// S3 — TỰ ĐỘNG IMPORT GIỜ HOẠT ĐỘNG TỪ 8 FILE CHECKLIST
// Trigger: 9:00 AM mỗi ngày
// ====================================================================

// ── Cấu hình lưu trạng thái import checklist ───────────────────────
const CHECKLIST_PROP_PREFIX = 'CHECKLIST_LAST_ROW_'; // Mỗi file có 1 checkpoint
const AUTO_IMPORT_LAST_RUN_KEY = 'AUTO_IMPORT_LAST_RUN_AT';
const AUTO_IMPORT_LAST_RESULT_KEY = 'AUTO_IMPORT_LAST_RESULT_JSON';
const AUTO_IMPORT_FILE_STATUS_KEY = 'AUTO_IMPORT_FILE_STATUS_JSON';
const AUTO_IMPORT_OPEN_HOUR_ISSUES_PREFIX = 'AUTO_IMPORT_OPEN_HOUR_ISSUES_V1_';
const AUTO_IMPORT_OPEN_HOUR_ISSUES_COUNT_KEY = 'AUTO_IMPORT_OPEN_HOUR_ISSUES_V1_COUNT';
const AUTO_IMPORT_OPEN_HOUR_ISSUES_BOOTSTRAP_KEY = 'AUTO_IMPORT_OPEN_HOUR_ISSUES_V1_BOOTSTRAPPED';
const CHECKLIST_PENDING_METER_KEY = 'CHECKLIST_PENDING_METER_CONFIRMATIONS_V1';
const CHECKLIST_DELTA_OVERLAP_ROWS = 120;
const CHECKLIST_MAX_HOURS_PER_DAY = 25;
const CHECKLIST_METER_RESET_DECREASE_RATIO = 0.95;
const OPT_BENCHMARK_LAST_RESULT_KEY = 'OPT_BENCHMARK_LAST_RESULT_JSON';
const CONFIG_SHEET_NAME = 'CONFIG_CHECKLIST';
const CONFIG_HISTORY_SHEET_NAME = 'CONFIG_HISTORY';
const CHECKLIST_SOURCE_SHEET_NAME = 'Câu trả lời biểu mẫu 1';
const CHECKLIST_STATE_SHEET_NAME = '_QLBT_STATE';
const CHECKLIST_PENDING_SHEET_NAME = '_QLBT_PENDING';
const CHECKLIST_STATE_RULE_VERSION = '2026.09.12-v3';

// ── Cấu hình 8 file checklist ──────────────────────────────────────
// colMaPT, colGio, colNgay: index 0-based (A=0, B=1, C=2, D=3, F=5, G=6)
// maPtFixed: null nếu đọc từ cột, chuỗi nếu PT cố định (không có cột MaPT)
var CHECKLIST_FILE_CONFIG = [
  {
    nhom:       'Xe Đầu kéo',
    ssId:       '10npuewNVoVdVCHj2ZvstfNaqAZ-DgicEV3Zt5kyD300',
    colMaPT:    1,        // B
    colGio:     2,        // C - Giờ hoạt động động cơ
    colNgay:    3,        // D - Ngày kiểm tra
    maPtFixed:  null,
    sheetName:  'Câu trả lời biểu mẫu 1'
  },
  {
    nhom:       'Xe Nâng',
    ssId:       '1QLSkvIbQ65iNTG9NRU1IC91BWoC8n0EWZ8ZAwmx2xJc',
    colMaPT:    1,        // B
    colGio:     2,        // C - Giờ hoạt động động cơ
    colNgay:    3,        // D - Ngày kiểm tra
    maPtFixed:  null,
    sheetName:  'Câu trả lời biểu mẫu 1'
  },
  {
    nhom:       'Cần cẩu Gantry',
    ssId:       '1MuLQaB30FP6qa_xBK1O9AjJsr2_ttmMW4mFUcJFRchY',
    colMaPT:    1,        // B
    colGio:     2,        // C - Giờ hoạt động
    colNgay:    3,        // D - Ngày kiểm tra
    maPtFixed:  null,
    sheetName:  'Câu trả lời biểu mẫu 1'
  },
  {
    nhom:       'Xe nâng container',
    ssId:       '1ZN4khtQ6yK6jAL3pEozHy79CYXxIGozUzQgokMFhyiE',
    colMaPT:    5,        // F
    colGio:     6,        // G - Giờ hoạt động động cơ
    colNgay:    3,        // D - Ngày kiểm tra
    maPtFixed:  null,
    sheetName:  'Câu trả lời biểu mẫu 1'
  },
  {
    nhom:       'Cần cẩu RTG',
    ssId:       '1zpgdMe8sIXIHL4ttXiH7gN-SA3bY479gF9Ht_vZ6PGA',
    colMaPT:    1,        // B
    colGio:     2,        // C - Giờ hoạt động (giờ tổng)
    colNgay:    3,        // D - Ngày kiểm tra
    maPtFixed:  null,
    sheetName:  'Câu trả lời biểu mẫu 1'
  },
  {
    nhom:       'Cần cẩu bờ di động',
    ssId:       '1yQ2Omil-xT5jg5U_2c0_Q6YY9J6v2TuvPrciX9I6XbM',
    colMaPT:    null,     // không có cột MaPT
    colGio:     1,        // B - Giờ hoạt động
    colNgay:    2,        // C - Ngày kiểm tra
    maPtFixed:  'LB403',  // PT cố định
    sheetName:  'Câu trả lời biểu mẫu 1'
  },
  {
    nhom:       'Cần cẩu bờ di động',
    ssId:       '1gMxaLIHTQsMgc9-fgs1LqNd-neFerpalBX24Epz1DOY',
    colMaPT:    null,     // không có cột MaPT
    colGio:     1,        // B - Giờ hoạt động
    colNgay:    2,        // C - Ngày kiểm tra
    maPtFixed:  'LB01',   // PT cố định
    sheetName:  'Câu trả lời biểu mẫu 1'
  },
  {
    nhom:       'Cần cẩu bờ di động',
    ssId:       '18P8l3sopB8PFaf_1ynV1tG2TZe_n2zF3nxnghST61_k',
    colMaPT:    1,        // B
    colGio:     2,        // C - Giờ hoạt động (giờ tổng)
    colNgay:    3,        // D - Ngày kiểm tra
    maPtFixed:  null,
    sheetName:  'Câu trả lời biểu mẫu 1'
  }
];

// ── Chuẩn hóa Mã PT ────────────────────────────────────────────────
function normalizeMaPt_(v) {
  return String(v || '').trim();
}

// ── Chuẩn hóa số giờ (hỗ trợ dấu phẩy/nghìn) ───────────────────────
function normalizeHourValue_(v) {
  if (v === null || v === undefined || v === '') return NaN;
  var s = String(v).trim();
  if (!s) return NaN;
  // Loại bỏ khoảng trắng
  s = s.replace(/\s+/g, '');
  // Nếu có cả "." và "," -> giả định "." là nghìn và "," là thập phân
  if (s.indexOf('.') !== -1 && s.indexOf(',') !== -1) {
    s = s.replace(/\./g, '').replace(/,/g, '.');
  } else if (s.indexOf(',') !== -1) {
    // Chỉ có "," -> dùng làm thập phân
    s = s.replace(/,/g, '.');
  }
  return parseFloat(s);
}

function checklistMeterConfirmationKey_(item) {
  return [
    normalizeMaPt_(item && item.maPt),
    String(item && item.dateKey || '').trim(),
    String(item && item.chiSoCu),
    String(item && item.chiSoMoi)
  ].join('|');
}

function getChecklistMeterConfirmations_() {
  var raw = (typeof recoveryProperties_ === 'function' ? recoveryProperties_() : PropertiesService.getScriptProperties()).getProperty(CHECKLIST_PENDING_METER_KEY) || '[]';
  try {
    var parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch (e) {
    return [];
  }
}

function isPendingChecklistMeterConfirmation_(item) {
  // Chỉ trường hợp đồng hồ giảm/reset mạnh mới thuộc luồng xác nhận thay đồng hồ.
  // Các bản ghi VUOT_NGUONG_TANG cũ vẫn được giữ trong lịch sử Property nhưng
  // không còn xuất hiện trong danh sách chờ hoặc số đếm trên giao diện.
  return !!(item && item.status === 'PENDING' && item.loaiBienDong === 'RESET_GIAM');
}

function saveChecklistMeterConfirmations_(items) {
  (typeof recoveryProperties_ === 'function' ? recoveryProperties_() : PropertiesService.getScriptProperties()).setProperty(
    CHECKLIST_PENDING_METER_KEY,
    JSON.stringify(Array.isArray(items) ? items : [])
  );
}

function getAutoImportOpenHourIssues_() {
  var props = (typeof recoveryProperties_ === 'function' ? recoveryProperties_() : PropertiesService.getScriptProperties());
  var count = parseInt(props.getProperty(AUTO_IMPORT_OPEN_HOUR_ISSUES_COUNT_KEY) || '0', 10);
  if (isNaN(count) || count < 1) return [];
  var raw = '';
  for (var i = 0; i < count; i++) raw += props.getProperty(AUTO_IMPORT_OPEN_HOUR_ISSUES_PREFIX + i) || '';
  try {
    var parsed = JSON.parse(raw || '[]');
    return Array.isArray(parsed) ? parsed : [];
  } catch (e) {
    safeLog('getAutoImportOpenHourIssues_: Không đọc được danh sách lỗi mở: ' + e.message);
    return [];
  }
}

function saveAutoImportOpenHourIssues_(items) {
  var props = (typeof recoveryProperties_ === 'function' ? recoveryProperties_() : PropertiesService.getScriptProperties());
  var previousCount = parseInt(props.getProperty(AUTO_IMPORT_OPEN_HOUR_ISSUES_COUNT_KEY) || '0', 10);
  if (isNaN(previousCount) || previousCount < 0) previousCount = 0;
  var raw = JSON.stringify(Array.isArray(items) ? items : []);
  var chunkSize = 7000;
  var chunks = [];
  for (var offset = 0; offset < raw.length; offset += chunkSize) chunks.push(raw.slice(offset, offset + chunkSize));
  if (chunks.length === 0) chunks.push('[]');
  var values = {};
  chunks.forEach(function(chunk, index) { values[AUTO_IMPORT_OPEN_HOUR_ISSUES_PREFIX + index] = chunk; });
  values[AUTO_IMPORT_OPEN_HOUR_ISSUES_COUNT_KEY] = String(chunks.length);
  props.setProperties(values, false);
  for (var i = chunks.length; i < previousCount; i++) props.deleteProperty(AUTO_IMPORT_OPEN_HOUR_ISSUES_PREFIX + i);
}

function autoImportOpenHourIssueKey_(maPt, dateKey) {
  return normalizeMaPt_(maPt).toUpperCase() + '|' + String(dateKey || '').trim();
}

function findStaleAutoImportOpenHourIssueKeys_(existingIssues, currentEntries, fileErrors) {
  if (Array.isArray(fileErrors) && fileErrors.length > 0) return [];
  var currentKeys = {};
  (currentEntries || []).forEach(function(entry) {
    var key = autoImportOpenHourIssueKey_(entry && entry.maPt, entry && (entry.dateKey || dateKey_(entry.ngay)));
    if (key && key.indexOf('|') > 0) currentKeys[key] = true;
  });
  return (existingIssues || []).map(function(item) {
    return autoImportOpenHourIssueKey_(item && item.maPt, item && item.dateKey);
  }).filter(function(key) {
    return key && key.indexOf('|') > 0 && !currentKeys[key];
  });
}

function reconcileChecklistMeterConfirmationsWithRows_(items, hourRows) {
  var rowsByPt = {};
  (hourRows || []).forEach(function(row, index) {
    var maPt = normalizeMaPt_(row && row.Ma_PT_Ref);
    var ngay = parseDateSafe(row && row.Ngay_Ghi_Nhan);
    var chiSo = normalizeHourValue_(row && row.Chi_So_Moi);
    if (!maPt || isNaN(ngay.getTime()) || isNaN(chiSo)) return;
    if (!rowsByPt[maPt]) rowsByPt[maPt] = [];
    rowsByPt[maPt].push({
      maLsGh: String(row.Ma_LSGH || '').trim(),
      rowNumber: Number(row._rowNumber) || index + 4,
      ngay: ngay,
      dayMs: startOfDayMs_(ngay),
      chiSo: chiSo,
      loai: String(row.Loai_Ghi_Nhan || '').trim()
    });
  });
  Object.keys(rowsByPt).forEach(function(maPt) {
    rowsByPt[maPt].sort(function(a, b) {
      return a.dayMs - b.dayMs || a.ngay.getTime() - b.ngay.getTime() || a.rowNumber - b.rowNumber;
    });
  });

  var changed = false;
  var nowIso = new Date().toISOString();
  var reconciled = (items || []).map(function(original) {
    var item = Object.assign({}, original || {});
    if (!isPendingChecklistMeterConfirmation_(item)) return item;

    var maPt = normalizeMaPt_(item.maPt);
    var candidateDate = parseDateSafe(item.dateKey || item.ngay);
    var oldValue = normalizeHourValue_(item.chiSoCu);
    var newValue = normalizeHourValue_(item.chiSoMoi);
    if (!maPt || isNaN(candidateDate.getTime()) || isNaN(newValue)) return item;

    var candidateDay = startOfDayMs_(candidateDate);
    var ptRows = rowsByPt[maPt] || [];
    var sameDayRows = ptRows.filter(function(row) { return row.dayMs === candidateDay; });
    var sameDayMatch = sameDayRows.filter(function(row) {
      return Math.abs(row.chiSo - newValue) < 0.000001;
    });
    item.lsHourStatus = sameDayMatch.length > 0 ? 'MATCHED' : (sameDayRows.length > 0 ? 'DIFFERENT' : 'MISSING');
    var exactReplacement = sameDayMatch.some(function(row) {
      return row.loai === 'Thay mới đồng hồ giờ HD';
    });
    if (exactReplacement) {
      item.status = 'CONFIRMED';
      item.resolvedAt = nowIso;
      item.resolvedBy = 'SYSTEM_LS_GIO_HD';
      item.resolutionReason = 'LS_GIO_HD_ALREADY_CONFIRMED';
      changed = true;
      return item;
    }

    var previousRows = ptRows.filter(function(row) { return row.dayMs < candidateDay; });
    var previous = previousRows.length ? previousRows[previousRows.length - 1] : null;
    var replacementBefore = previousRows.filter(function(row) {
      return row.loai === 'Thay mới đồng hồ giờ HD';
    });
    var hasEarlierReplacement = replacementBefore.length > 0;
    var continuesCurrentMeter = sameDayMatch.length > 0 && previous && newValue >= previous.chiSo;
    var pendingComparedWithOldChain = previous && !isNaN(oldValue) && Math.abs(oldValue - previous.chiSo) > 0.000001;
    if (hasEarlierReplacement && continuesCurrentMeter && pendingComparedWithOldChain) {
      item.status = 'RESOLVED_FROM_LS';
      item.resolvedAt = nowIso;
      item.resolvedBy = 'SYSTEM_LS_GIO_HD';
      item.resolutionReason = 'CONTINUES_AFTER_CONFIRMED_REPLACEMENT';
      changed = true;
    }
    return item;
  });
  return { items: reconciled, changed: changed };
}

function reconcileChecklistMeterConfirmations_(items, hourRows) {
  var sourceRows = Array.isArray(hourRows)
    ? hourRows
    : (getSheetDataOptimized_(SHEET_NAMES.LS_GIO_HD) || []);
  var result = reconcileChecklistMeterConfirmationsWithRows_(items, sourceRows);
  if (result.changed) saveChecklistMeterConfirmations_(result.items);
  return result.items;
}

function mergeChecklistMeterConfirmations_(newItems, hourRows) {
  var current = getChecklistMeterConfirmations_();
  var byKey = {};
  current.forEach(function(item) {
    if (item && item.key) byKey[item.key] = item;
  });
  (newItems || []).forEach(function(item) {
    var key = item.key || checklistMeterConfirmationKey_(item);
    if (!key) return;
    var existing = byKey[key];
    if (existing && existing.status && existing.status !== 'PENDING') return;
    byKey[key] = Object.assign({}, existing || {}, item, { key: key, status: 'PENDING' });
  });

  var cutoff = new Date().getTime() - (90 * 24 * 60 * 60 * 1000);
  var merged = Object.keys(byKey).map(function(key) { return byKey[key]; }).filter(function(item) {
    if (item.status === 'PENDING') return true;
    var resolvedAt = item.resolvedAt ? new Date(item.resolvedAt).getTime() : 0;
    return !resolvedAt || resolvedAt >= cutoff;
  });
  merged = reconcileChecklistMeterConfirmations_(merged, hourRows);
  saveChecklistMeterConfirmations_(merged);
  return merged;
}

// ── Lấy key checkpoint theo file checklist ─────────────────────────
function getChecklistPropKey_(cfg) {
  return CHECKLIST_PROP_PREFIX + cfg.ssId;
}

function getChecklistLastRow_(cfg) {
  var props = (typeof recoveryProperties_ === 'function' ? recoveryProperties_() : PropertiesService.getScriptProperties());
  var v = parseInt(props.getProperty(getChecklistPropKey_(cfg)) || '0', 10);
  return isNaN(v) ? 0 : v;
}

function setChecklistLastRow_(cfg, row) {
  var props = (typeof recoveryProperties_ === 'function' ? recoveryProperties_() : PropertiesService.getScriptProperties());
  props.setProperty(getChecklistPropKey_(cfg), String(row));
}

// ── Hàm chuyển đổi ngày dd/mm/yyyy sang Date object ────────────────
function parseDdMmYyyy_(s) {
  if (!s) return null;
  var str = String(s).trim();
  // Nếu đã là Date object (Google Sheets đôi khi trả về Date)
  if (s instanceof Date) return s;
  // dd/mm/yyyy [HH:mm[:ss]]
  var m = str.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})(?:\s+(\d{1,2}):(\d{1,2})(?::(\d{1,2}))?)?$/);
  if (m) {
    var hh = parseInt(m[4] || 0, 10);
    var mm = parseInt(m[5] || 0, 10);
    var ss = parseInt(m[6] || 0, 10);
    return new Date(parseInt(m[3], 10), parseInt(m[2], 10) - 1, parseInt(m[1], 10), hh, mm, ss);
  }
  // yyyy-mm-dd fallback
  var m2 = str.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (m2) return new Date(parseInt(m2[1]), parseInt(m2[2]) - 1, parseInt(m2[3]));
  var d = new Date(str);
  return isNaN(d.getTime()) ? null : d;
}

// ── Hàm lấy dateKey dạng 'yyyy-MM-dd' từ Date ──────────────────────
function dateKey_(d) {
  return Utilities.formatDate(d, Session.getScriptTimeZone(), 'yyyy-MM-dd');
}

function formatDateTimeDisplay_(d) {
  if (!d) return '';
  var date = d instanceof Date ? d : new Date(d);
  if (isNaN(date.getTime())) return '';
  return Utilities.formatDate(date, Session.getScriptTimeZone(), 'dd/MM/yyyy HH:mm:ss');
}

function startOfDayMs_(d) {
  var x = d instanceof Date ? new Date(d.getTime()) : new Date(d);
  x.setHours(0, 0, 0, 0);
  return x.getTime();
}

// ── Hàm phân tích thay đổi chỉ số để phát hiện thay đồng hồ ────────
function analyzeHourMeterChange_(prevHour, newHour) {
  prevHour = parseFloat(prevHour) || 0;
  newHour = parseFloat(newHour) || 0;
  
  if (prevHour === 0) {
    return { type: 'unknown', amount: newHour, ratio: 0 };
  }
  
  var diffAmount = Math.abs(prevHour - newHour);
  var diffRatio = diffAmount / prevHour;
  
  if (newHour > prevHour) {
    return { type: 'increase', amount: diffAmount, ratio: diffRatio };
  } else if (newHour < prevHour) {
    return { type: 'decrease', amount: diffAmount, ratio: diffRatio };
  } else {
    return { type: 'equal', amount: 0, ratio: 0 };
  }
}

function isChecklistHourMeterResetCandidate_(prevHour, newHour) {
  var previous = normalizeHourValue_(prevHour);
  var current = normalizeHourValue_(newHour);
  if (isNaN(previous) || isNaN(current) || current >= previous) return false;
  return analyzeHourMeterChange_(previous, current).ratio > CHECKLIST_METER_RESET_DECREASE_RATIO;
}

function getChecklistMeterResetThresholdPercent_() {
  return CHECKLIST_METER_RESET_DECREASE_RATIO * 100;
}

function validateChecklistHourIncreaseByDayLimit_(maPt, entryDate, entryHour, prevLog, entrySubmittedAt, previousSubmittedAt) {
  if (!prevLog) return { valid: true };
  var entryDayMs = startOfDayMs_(entryDate);
  var prevDayMs = startOfDayMs_(prevLog.ngay);
  var prevHour = parseFloat(prevLog.chiSo);
  var newHour = parseFloat(entryHour);
  if (isNaN(entryDayMs) || isNaN(prevDayMs) || isNaN(prevHour) || isNaN(newHour)) {
    return { valid: true };
  }
  var dayDiff = Math.floor((entryDayMs - prevDayMs) / (24 * 60 * 60 * 1000));
  if (dayDiff < 0) {
    return { valid: false, dayDiff: dayDiff, maxAllowed: prevHour, previousHour: prevHour, previousDate: prevLog.ngay, newHour: newHour };
  }
  var maxIncrease = dayDiff * CHECKLIST_MAX_HOURS_PER_DAY;
  var maxAllowed = prevHour + maxIncrease;
  return {
    valid: newHour <= maxAllowed + 0.000001,
    dayDiff: dayDiff,
    maxAllowed: maxAllowed,
    previousHour: prevHour,
    previousDate: prevLog.ngay,
    newHour: newHour,
    elapsedHours: null,
    validationBasis: 'CALENDAR_DAY'
  };
}

function findChecklistEntryMatchingPreviousLog_(entries, maPt, prevLog) {
  if (!prevLog) return null;
  var normalizedPt = normalizeMaPt_(maPt);
  var previousDay = startOfDayMs_(prevLog.ngay);
  var previousHour = normalizeHourValue_(prevLog.chiSo);
  var matches = (entries || []).filter(function(entry) {
    return normalizeMaPt_(entry && entry.maPt) === normalizedPt
      && startOfDayMs_(entry && entry.ngay) === previousDay
      && Math.abs(normalizeHourValue_(entry && entry.gio) - previousHour) < 0.000001;
  });
  if (!matches.length) return null;
  matches.sort(function(a, b) {
    return parseDateSafe(b.submittedAt).getTime() - parseDateSafe(a.submittedAt).getTime();
  });
  return matches[0];
}

// ── CONFIG_CHECKLIST Strategy - Đọc config từ Sheet thay vì hardcode ────
function parseChecklistIndex_(value, allowNull) {
  if (value === null || value === undefined || String(value).trim() === '') {
    return allowNull ? null : NaN;
  }
  var n = parseInt(value, 10);
  return isNaN(n) ? (allowNull ? null : NaN) : n;
}

function splitChecklistExpectedHeaders_(value, fallback) {
  if (Array.isArray(value)) {
    return value.map(function(item) { return String(item || '').trim(); }).filter(function(item) { return item; });
  }
  var raw = String(value || fallback || '').trim();
  if (!raw) return [];
  return raw.split('|').map(function(item) { return String(item || '').trim(); }).filter(function(item) { return item; });
}

function normalizeChecklistHeaderToken_(value) {
  return String(value || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[đĐ]/g, 'd')
    .toLowerCase()
    .replace(/\s+/g, '')
    .replace(/phuongtien/g, 'pt')
    .replace(/hoatdong/g, 'hd')
    .replace(/kiemtra/g, 'kt')
    .replace(/dongco/g, 'dc')
    .replace(/[^a-z0-9]/g, '');
}

function getChecklistHeaderAliases_(fieldType) {
  if (fieldType === 'maPt') {
    return ['Mã PT', 'Ma PT', 'Mã phương tiện', 'Ma phuong tien', 'MÃ PHƯƠNG TIỆN', 'Mã xe', 'Ma xe'];
  }
  if (fieldType === 'gio') {
    return ['Giờ', 'Gio', 'Giờ hoạt động', 'Gio hoat dong', 'Giờ hoạt động động cơ', 'Gio hoat dong dong co', 'Giờ tổng', 'Gio tong'];
  }
  if (fieldType === 'ngay') {
    return ['Ngày', 'Ngay', 'Ngày kiểm tra', 'Ngay kiem tra', 'Ngày ghi nhận', 'Ngay ghi nhan'];
  }
  return [];
}

function getChecklistTimestampHeaderAliases_() {
  return ['Timestamp', 'Dấu thời gian', 'Dau thoi gian', 'Thời gian gửi', 'Thoi gian gui'];
}

function findChecklistHeaderColumns_(headerRow, cfg, options) {
  options = options || {};
  var expected = (cfg && cfg.expectedHeaders) || {};
  var fields = [
    { key: 'colGio', type: 'gio', label: 'Chỉ số giờ', aliases: expected.gio || [] },
    { key: 'colNgay', type: 'ngay', label: 'Ngày kiểm tra', aliases: expected.ngay || [] }
  ];
  if (!cfg.maPtFixed) {
    fields.unshift({ key: 'colMaPT', type: 'maPt', label: 'Mã PT', aliases: expected.maPt || [] });
  }

  var resolved = {};
  var errors = [];
  fields.forEach(function(field) {
    var candidateTokens = [];
    [].concat(field.aliases || [], getChecklistHeaderAliases_(field.type)).forEach(function(candidate) {
      var token = normalizeChecklistHeaderToken_(candidate);
      if (token && candidateTokens.indexOf(token) === -1) candidateTokens.push(token);
    });
    var bestScore = -1;
    var matches = [];
    for (var i = 0; i < headerRow.length; i++) {
      var actualToken = normalizeChecklistHeaderToken_(headerRow[i]);
      if (!actualToken) continue;
      var score = -1;
      candidateTokens.forEach(function(candidateToken) {
        if (actualToken === candidateToken) score = Math.max(score, 1000 + candidateToken.length);
        else if (candidateToken.length >= 5 && actualToken.indexOf(candidateToken) !== -1) score = Math.max(score, candidateToken.length);
      });
      if (score > bestScore) {
        bestScore = score;
        matches = score >= 0 ? [i] : [];
      } else if (score >= 0 && score === bestScore) {
        matches.push(i);
      }
    }
    if (matches.length === 1) {
      resolved[field.key] = matches[0];
      return;
    }
    if (matches.length === 0) {
      errors.push('Không tìm thấy cột ' + field.label + ' theo tiêu đề');
      return;
    }
    errors.push('Có nhiều cột cùng khớp ' + field.label + ': ' + matches.map(function(index) {
      return String(headerRow[index] || '').trim() + ' (cột ' + (index + 1) + ')';
    }).join(', '));
  });

  var timestampMatches = [];
  var timestampAliases = getChecklistTimestampHeaderAliases_().map(normalizeChecklistHeaderToken_);
  for (var j = 0; j < headerRow.length; j++) {
    var timestampToken = normalizeChecklistHeaderToken_(headerRow[j]);
    if (timestampAliases.indexOf(timestampToken) !== -1 || timestampToken.indexOf('dauthoigian') !== -1 || timestampToken.indexOf('thoigiangui') !== -1) {
      timestampMatches.push(j);
    }
  }
  if (timestampMatches.length === 1) resolved.timestampCol = timestampMatches[0];
  else if (timestampMatches.length === 0 && options.requireTimestamp) errors.push('Không tìm thấy cột Dấu thời gian');
  else if (timestampMatches.length > 1) errors.push('Có nhiều cột cùng khớp Dấu thời gian');
  else resolved.timestampCol = null;

  if (cfg.maPtFixed) resolved.colMaPT = null;
  return { valid: errors.length === 0, columns: resolved, errors: errors };
}

function checklistMonthSheetName_(date) {
  return Utilities.formatDate(date, Session.getScriptTimeZone(), 'MM-yyyy');
}

function addChecklistMonthNamesForRange_(target, startDate, endDate) {
  if (!startDate || !endDate || isNaN(startDate.getTime()) || isNaN(endDate.getTime())) return;
  var cursor = new Date(startDate.getFullYear(), startDate.getMonth(), 1);
  var last = new Date(endDate.getFullYear(), endDate.getMonth(), 1);
  while (cursor.getTime() <= last.getTime()) {
    target[checklistMonthSheetName_(cursor)] = true;
    cursor.setMonth(cursor.getMonth() + 1);
  }
}

function getChecklistSheetsForDateKeys_(ss, cfg, targetKeys) {
  var sheets = [];
  var seen = {};
  function addSheet(sheet) {
    if (!sheet) return;
    var name = typeof sheet.getName === 'function' ? sheet.getName() : (cfg.sheetName || CHECKLIST_SOURCE_SHEET_NAME);
    if (seen[name]) return;
    seen[name] = true;
    sheets.push(sheet);
  }
  addSheet(ss.getSheetByName(cfg.sheetName || CHECKLIST_SOURCE_SHEET_NAME));
  var monthNames = {};
  (targetKeys || []).forEach(function(key) {
    var date = parseDateSafe(key);
    if (date && !isNaN(date.getTime())) monthNames[checklistMonthSheetName_(date)] = true;
  });
  Object.keys(monthNames).forEach(function(name) { addSheet(ss.getSheetByName(name)); });
  return sheets;
}

function getChecklistSheetsForSubmittedRange_(ss, cfg, startDate, endDate) {
  var monthNames = {};
  // Báo cáo bất thường lọc theo Dấu thời gian gửi nhưng dữ liệu tháng được
  // phân theo Ngày Checklist. Chỉ mở đúng các tháng trong khoảng; các dòng
  // lệch ngày đã được giữ riêng trong _QLBT_PENDING để người dùng xác nhận.
  addChecklistMonthNamesForRange_(monthNames, startDate, endDate);
  var sheets = [];
  var seen = {};
  function addSheet(sheet) {
    if (!sheet) return;
    var name = typeof sheet.getName === 'function' ? sheet.getName() : (cfg.sheetName || CHECKLIST_SOURCE_SHEET_NAME);
    if (seen[name]) return;
    seen[name] = true;
    sheets.push(sheet);
  }
  addSheet(ss.getSheetByName(cfg.sheetName || CHECKLIST_SOURCE_SHEET_NAME));
  Object.keys(monthNames).forEach(function(name) { addSheet(ss.getSheetByName(name)); });
  return sheets;
}

function getChecklistHourSheetPlan_(ss, cfg, startDate, cutoffDate) {
  var initial = [];
  var older = [];
  var seen = {};
  function addInitial(sheet) {
    if (!sheet) return;
    var name = typeof sheet.getName === 'function' ? sheet.getName() : (cfg.sheetName || CHECKLIST_SOURCE_SHEET_NAME);
    if (seen[name]) return;
    seen[name] = true;
    initial.push(sheet);
  }

  addInitial(ss.getSheetByName(cfg.sheetName || CHECKLIST_SOURCE_SHEET_NAME));
  var firstMonth = new Date(startDate.getFullYear(), startDate.getMonth() - 1, 1);
  var lastMonth = new Date(cutoffDate.getFullYear(), cutoffDate.getMonth(), 1);
  var monthNames = {};
  addChecklistMonthNamesForRange_(monthNames, firstMonth, lastMonth);
  Object.keys(monthNames).forEach(function(name) { addInitial(ss.getSheetByName(name)); });

  if (typeof ss.getSheets === 'function') {
    (ss.getSheets() || []).forEach(function(sheet) {
      var name = typeof sheet.getName === 'function' ? sheet.getName() : '';
      var match = name.match(/^(0[1-9]|1[0-2])-(\d{4})$/);
      if (!match || seen[name]) return;
      var monthDate = new Date(parseInt(match[2], 10), parseInt(match[1], 10) - 1, 1);
      if (monthDate.getTime() < firstMonth.getTime()) older.push({ sheet: sheet, monthTime: monthDate.getTime() });
    });
  }
  older.sort(function(a, b) { return b.monthTime - a.monthTime; });
  return { initial: initial, older: older.map(function(item) { return item.sheet; }) };
}

function getChecklistSheetsUpToCutoff_(ss, cfg, cutoffDate) {
  var sheets = [];
  var seen = {};
  function addSheet(sheet) {
    if (!sheet) return;
    var name = typeof sheet.getName === 'function' ? sheet.getName() : (cfg.sheetName || CHECKLIST_SOURCE_SHEET_NAME);
    if (seen[name]) return;
    seen[name] = true;
    sheets.push(sheet);
  }
  addSheet(ss.getSheetByName(cfg.sheetName || CHECKLIST_SOURCE_SHEET_NAME));
  if (typeof ss.getSheets !== 'function') return sheets;
  (ss.getSheets() || []).forEach(function(sheet) {
    var name = typeof sheet.getName === 'function' ? sheet.getName() : '';
    var match = name.match(/^(0[1-9]|1[0-2])-(\d{4})$/);
    if (!match) return;
    var monthDate = new Date(parseInt(match[2], 10), parseInt(match[1], 10) - 1, 1);
    var cutoffMonth = new Date(cutoffDate.getFullYear(), cutoffDate.getMonth(), 1);
    if (monthDate.getTime() <= cutoffMonth.getTime()) addSheet(sheet);
  });
  return sheets;
}

function inspectChecklistTechnicalSheets_(ss) {
  var stateSheet = ss.getSheetByName(CHECKLIST_STATE_SHEET_NAME);
  var pendingSheet = ss.getSheetByName(CHECKLIST_PENDING_SHEET_NAME);
  var status = {
    available: !!(stateSheet && pendingSheet),
    valid: false,
    ruleVersion: '',
    stateCount: stateSheet ? Math.max(0, stateSheet.getLastRow() - 1) : 0,
    pendingCount: pendingSheet ? Math.max(0, pendingSheet.getLastRow() - 1) : 0,
    warning: ''
  };
  if (!status.available) {
    status.warning = 'Chưa có đủ ' + CHECKLIST_STATE_SHEET_NAME + ' và ' + CHECKLIST_PENDING_SHEET_NAME + '; QLBT_TBI dùng dữ liệu gốc.';
    return status;
  }
  try {
    if (stateSheet.getLastRow() >= 2 && stateSheet.getLastColumn() >= 1) {
      var headers = stateSheet.getRange(1, 1, 1, stateSheet.getLastColumn()).getDisplayValues()[0];
      var versionCol = -1;
      for (var i = 0; i < headers.length; i++) {
        if (normalizeChecklistHeaderToken_(headers[i]) === normalizeChecklistHeaderToken_('Phiên bản quy tắc')) {
          versionCol = i;
          break;
        }
      }
      if (versionCol >= 0) status.ruleVersion = String(stateSheet.getRange(2, versionCol + 1, 1, 1).getDisplayValues()[0][0] || '').trim();
    }
    status.valid = !status.ruleVersion || status.ruleVersion === CHECKLIST_STATE_RULE_VERSION;
    if (!status.valid) {
      status.warning = 'Phiên bản sheet kỹ thuật là ' + status.ruleVersion + ', QLBT_TBI yêu cầu ' + CHECKLIST_STATE_RULE_VERSION + '; dùng dữ liệu gốc.';
    }
  } catch (error) {
    status.valid = false;
    status.warning = 'Không kiểm tra được sheet kỹ thuật: ' + (error.message || String(error)) + '; dùng dữ liệu gốc.';
  }
  return status;
}

function checklistTechnicalHeaderIndex_(headers, label) {
  var expected = normalizeChecklistHeaderToken_(label);
  for (var i = 0; i < headers.length; i++) {
    if (normalizeChecklistHeaderToken_(headers[i]) === expected) return i;
  }
  return -1;
}

function readChecklistFastHourMarkersFromState_(cfg, reportDate, cutoff, tz) {
  var result = { source: getChecklistGroupLabel_(cfg), rows: [], errors: [], fastAvailable: false, mode: 'RAW' };
  try {
    var ss = SpreadsheetApp.openById(cfg.ssId);
    var sheet = ss.getSheetByName(CHECKLIST_STATE_SHEET_NAME);
    if (!sheet || sheet.getLastRow() < 1 || sheet.getLastColumn() < 1) return result;
    var lastCol = sheet.getLastColumn();
    var headers = sheet.getRange(1, 1, 1, lastCol).getDisplayValues()[0];
    var indexes = {
      maPt: checklistTechnicalHeaderIndex_(headers, 'Mã PT'),
      reportDate: checklistTechnicalHeaderIndex_(headers, 'Báo cáo giờ ngày'),
      currentTime: checklistTechnicalHeaderIndex_(headers, 'Mốc hiện tại - Dấu thời gian'),
      currentDate: checklistTechnicalHeaderIndex_(headers, 'Mốc hiện tại - Ngày Checklist'),
      currentHour: checklistTechnicalHeaderIndex_(headers, 'Mốc hiện tại - Chỉ số'),
      fallbackTime: checklistTechnicalHeaderIndex_(headers, 'Mốc dự phòng trước 06:00 - Dấu thời gian'),
      fallbackDate: checklistTechnicalHeaderIndex_(headers, 'Mốc dự phòng trước 06:00 - Ngày Checklist'),
      fallbackHour: checklistTechnicalHeaderIndex_(headers, 'Mốc dự phòng trước 06:00 - Chỉ số'),
      previousOperationalDate: checklistTechnicalHeaderIndex_(headers, 'Mốc trước - Ngày nghiệp vụ'),
      previousTime: checklistTechnicalHeaderIndex_(headers, 'Mốc trước - Dấu thời gian'),
      previousDate: checklistTechnicalHeaderIndex_(headers, 'Mốc trước - Ngày Checklist'),
      previousHour: checklistTechnicalHeaderIndex_(headers, 'Mốc trước - Chỉ số'),
      version: checklistTechnicalHeaderIndex_(headers, 'Phiên bản quy tắc'),
      updatedAt: checklistTechnicalHeaderIndex_(headers, 'Cập nhật lúc')
    };
    var missing = Object.keys(indexes).filter(function(key) { return indexes[key] < 0; });
    if (missing.length > 0) return result;
    if (sheet.getLastRow() < 2) {
      result.fastAvailable = true;
      result.mode = 'TECHNICAL_STATE';
      return result;
    }
    var values = sheet.getRange(2, 1, sheet.getLastRow() - 1, lastCol).getValues();
    var reportKey = dateKey_(reportDate);
    var todayKey = dateKey_(new Date());
    var validVersion = true;
    var fresh = true;
    var matchingReportRows = 0;
    values.forEach(function(row) {
      if (String(row[indexes.version] || '').trim() !== CHECKLIST_STATE_RULE_VERSION) validVersion = false;
      var stateDate = parseDdMmYyyy_(row[indexes.reportDate]);
      var updatedAt = parseDateSafe(row[indexes.updatedAt]);
      if (!updatedAt || isNaN(updatedAt.getTime()) || dateKey_(updatedAt) !== todayKey) fresh = false;
      if (!stateDate || dateKey_(stateDate) !== reportKey) return;
      matchingReportRows++;
      var maPt = normalizeMaPt_(row[indexes.maPt]);
      var currentTime = parseDateSafe(row[indexes.currentTime]);
      var currentDate = parseDdMmYyyy_(row[indexes.currentDate]);
      var currentHour = normalizeHourValue_(row[indexes.currentHour]);
      if (!currentTime || isNaN(currentTime.getTime()) || currentTime.getTime() > cutoff.getTime() || isNaN(currentHour)) {
        currentTime = parseDateSafe(row[indexes.fallbackTime]);
        currentDate = parseDdMmYyyy_(row[indexes.fallbackDate]);
        currentHour = normalizeHourValue_(row[indexes.fallbackHour]);
      }
      if (!maPt || !currentTime || isNaN(currentTime.getTime()) || currentTime.getTime() > cutoff.getTime() || isNaN(currentHour)) return;
      var currentOperationalDate = checklistOperationalDateAt6_(currentTime);
      result.rows.push({
        maPt: maPt,
        submittedMs: currentTime.getTime(),
        submittedAt: currentTime,
        checklistDate: currentDate || new Date(currentTime.getFullYear(), currentTime.getMonth(), currentTime.getDate()),
        operationalDate: currentOperationalDate,
        operationalDateKey: dateKey_(currentOperationalDate),
        hourValue: currentHour,
        source: getChecklistGroupLabel_(cfg),
        sourceId: cfg.ssId,
        sourceSheetName: CHECKLIST_STATE_SHEET_NAME,
        sourceRow: 0
      });
      var previousTime = parseDateSafe(row[indexes.previousTime]);
      var previousDate = parseDdMmYyyy_(row[indexes.previousDate]);
      var previousOperationalDate = parseDdMmYyyy_(row[indexes.previousOperationalDate]);
      var previousHour = normalizeHourValue_(row[indexes.previousHour]);
      if (previousTime && !isNaN(previousTime.getTime()) && previousTime.getTime() < currentTime.getTime() && !isNaN(previousHour)) {
        var previousOperational = previousOperationalDate || checklistOperationalDateAt6_(previousTime);
        result.rows.push({
          maPt: maPt,
          submittedMs: previousTime.getTime(),
          submittedAt: previousTime,
          checklistDate: previousDate || new Date(previousTime.getFullYear(), previousTime.getMonth(), previousTime.getDate()),
          operationalDate: previousOperational,
          operationalDateKey: dateKey_(previousOperational),
          hourValue: previousHour,
          source: getChecklistGroupLabel_(cfg),
          sourceId: cfg.ssId,
          sourceSheetName: CHECKLIST_STATE_SHEET_NAME,
          sourceRow: 0
        });
      }
    });
    if (!validVersion || !fresh || (values.length > 0 && matchingReportRows === 0)) return result;
    result.fastAvailable = true;
    result.mode = 'TECHNICAL_STATE';
    return result;
  } catch (error) {
    result.errors.push(error.message || String(error));
    return result;
  }
}

function readChecklistFastEntriesFromState_(cfg, targetKeys) {
  var output = {
    result: {}, errors: [], dateWarnings: [], lastRow: 0, readRows: 0,
    fastAvailable: false, mode: 'RAW', technicalStatus: null
  };
  var keySet = {};
  (targetKeys || []).forEach(function(key) { keySet[key] = true; });
  try {
    var ss = SpreadsheetApp.openById(cfg.ssId);
    var stateSheet = ss.getSheetByName(CHECKLIST_STATE_SHEET_NAME);
    var pendingSheet = ss.getSheetByName(CHECKLIST_PENDING_SHEET_NAME);
    output.technicalStatus = inspectChecklistTechnicalSheets_(ss);
    if (!stateSheet || !pendingSheet || !output.technicalStatus.valid) return output;

    // Chỉ quay về dữ liệu gốc khi vấn đề chờ xác nhận thuộc đúng một trong
    // các ngày đang xử lý. Lỗi lịch sử khác ngày không được làm chậm lần chạy.
    if (pendingSheet.getLastRow() > 1 && pendingSheet.getLastColumn() > 0) {
      var pendingLastCol = pendingSheet.getLastColumn();
      var pendingHeaders = pendingSheet.getRange(1, 1, 1, pendingLastCol).getDisplayValues()[0];
      var pendingDateIndex = checklistTechnicalHeaderIndex_(pendingHeaders, 'Ngày Checklist');
      if (pendingDateIndex < 0) return output;
      var pendingRows = pendingSheet.getRange(2, 1, pendingSheet.getLastRow() - 1, pendingLastCol).getValues();
      var hasRelevantPending = pendingRows.some(function(row) {
        var pendingDate = parseDdMmYyyy_(row[pendingDateIndex]);
        return pendingDate && keySet[dateKey_(pendingDate)];
      });
      if (hasRelevantPending) return output;
    }

    var lastCol = stateSheet.getLastColumn();
    if (lastCol < 1) return output;
    var headers = stateSheet.getRange(1, 1, 1, lastCol).getDisplayValues()[0];
    var baseIndexes = {
      maPt: checklistTechnicalHeaderIndex_(headers, 'Mã PT'),
      version: checklistTechnicalHeaderIndex_(headers, 'Phiên bản quy tắc'),
      updatedAt: checklistTechnicalHeaderIndex_(headers, 'Cập nhật lúc')
    };
    var dayGroups = [
      {
        date: checklistTechnicalHeaderIndex_(headers, 'Ngày trước nữa'),
        hour: checklistTechnicalHeaderIndex_(headers, 'Chỉ số cao nhất ngày trước nữa'),
        submittedAt: checklistTechnicalHeaderIndex_(headers, 'Dấu thời gian chỉ số cao nhất ngày trước nữa')
      },
      {
        date: checklistTechnicalHeaderIndex_(headers, 'Ngày trước'),
        hour: checklistTechnicalHeaderIndex_(headers, 'Chỉ số cao nhất ngày trước'),
        submittedAt: checklistTechnicalHeaderIndex_(headers, 'Dấu thời gian chỉ số cao nhất ngày trước')
      },
      {
        date: checklistTechnicalHeaderIndex_(headers, 'Ngày hiện tại'),
        hour: checklistTechnicalHeaderIndex_(headers, 'Chỉ số cao nhất ngày hiện tại'),
        submittedAt: checklistTechnicalHeaderIndex_(headers, 'Dấu thời gian chỉ số cao nhất ngày hiện tại')
      }
    ];
    var missingBase = Object.keys(baseIndexes).some(function(key) { return baseIndexes[key] < 0; });
    var missingDays = dayGroups.some(function(group) { return group.date < 0 || group.hour < 0 || group.submittedAt < 0; });
    if (missingBase || missingDays) return output;

    var values = stateSheet.getLastRow() > 1
      ? stateSheet.getRange(2, 1, stateSheet.getLastRow() - 1, lastCol).getValues()
      : [];
    var todayKey = dateKey_(new Date());
    var valid = true;
    values.forEach(function(row) {
      if (String(row[baseIndexes.version] || '').trim() !== CHECKLIST_STATE_RULE_VERSION) valid = false;
      var updatedAt = parseDateSafe(row[baseIndexes.updatedAt]);
      if (!updatedAt || isNaN(updatedAt.getTime()) || dateKey_(updatedAt) !== todayKey) valid = false;
      var maPt = normalizeMaPt_(row[baseIndexes.maPt]);
      if (!maPt) return;
      dayGroups.forEach(function(group) {
        var day = parseDdMmYyyy_(row[group.date]);
        var hour = normalizeHourValue_(row[group.hour]);
        var submittedAt = parseDateSafe(row[group.submittedAt]);
        if (!day || isNaN(day.getTime()) || isNaN(hour) || hour <= 0) return;
        var dayKey = dateKey_(day);
        if (!keySet[dayKey]) return;
        var entryKey = maPt + '_' + dayKey;
        var existing = output.result[entryKey];
        if (!existing || hour > existing.gio) {
          output.result[entryKey] = {
            maPt: maPt,
            ngay: day,
            dateKey: dayKey,
            gio: hour,
            submittedAt: submittedAt && !isNaN(submittedAt.getTime()) ? submittedAt : null,
            sourceRow: 0,
            sourceSheetName: CHECKLIST_STATE_SHEET_NAME,
            fastStateValidated: true
          };
        }
      });
    });
    if (!valid) {
      output.result = {};
      return output;
    }
    output.fastAvailable = true;
    output.mode = 'TECHNICAL_STATE';
    output.readRows = values.length;
    return output;
  } catch (error) {
    output.errors.push('Lỗi đọc dữ liệu nhanh ' + getChecklistGroupLabel_(cfg) + ': ' + (error.message || String(error)));
    return output;
  }
}

function checklistHeaderMatches_(actualHeader, expectedHeaders, fieldType) {
  var actualToken = normalizeChecklistHeaderToken_(actualHeader);
  if (!actualToken) return false;
  var candidates = []
    .concat(Array.isArray(expectedHeaders) ? expectedHeaders : splitChecklistExpectedHeaders_(expectedHeaders, ''))
    .concat(getChecklistHeaderAliases_(fieldType));
  var seen = {};
  for (var i = 0; i < candidates.length; i++) {
    var token = normalizeChecklistHeaderToken_(candidates[i]);
    if (!token || seen[token]) continue;
    seen[token] = true;
    if (actualToken === token || actualToken.indexOf(token) !== -1) return true;
  }
  return false;
}

function validateChecklistHeaderColumn_(headerRow, colIndex, fieldType, label, expectedHeaders) {
  function indexToLetter(idx) {
    return String.fromCharCode(65 + idx);
  }

  if (colIndex < 0 || colIndex > 25 || isNaN(colIndex)) {
    return {
      valid: false,
      detail: null,
      error: '❌ ' + label + ': Index không hợp lệ (' + colIndex + ')'
    };
  }

  var actualHeader = String(headerRow[colIndex] || '').trim();
  var expectedText = (expectedHeaders && expectedHeaders.length ? expectedHeaders.join(' hoặc ') : getChecklistHeaderAliases_(fieldType).join(' hoặc '));
  if (checklistHeaderMatches_(actualHeader, expectedHeaders, fieldType)) {
    return {
      valid: true,
      detail: '✅ ' + label + ': cột ' + indexToLetter(colIndex) + ' = "' + actualHeader + '" (khớp tương thích)',
      error: null
    };
  }
  return {
    valid: false,
    detail: null,
    error: '⚠️ ' + label + ' (cột ' + indexToLetter(colIndex) + '): header là "' + actualHeader + '", expected tương thích: ' + expectedText
  };
}

function normalizeChecklistConfig_(cfg) {
  var expected = cfg.expectedHeaders || {};
  return {
    stt: cfg.stt || '',
    nhom: cfg.nhom || '',
    ssId: cfg.ssId || cfg.ssid || '',
    ssid: cfg.ssid || cfg.ssId || '',
    sheetName: cfg.sheetName || cfg.sheet_name || 'Câu trả lời biểu mẫu 1',
    colMaPT: parseChecklistIndex_(cfg.colMaPT !== undefined ? cfg.colMaPT : cfg.col_mapt, true),
    colGio: parseChecklistIndex_(cfg.colGio !== undefined ? cfg.colGio : cfg.col_gio, false),
    colNgay: parseChecklistIndex_(cfg.colNgay !== undefined ? cfg.colNgay : cfg.col_ngay, false),
    status: cfg.status || 'ACTIVE',
    maPtFixed: cfg.maPtFixed || null,
    expectedHeaders: {
      maPt: splitChecklistExpectedHeaders_(cfg.expectedHeadersMaPT || cfg.headers_mapt || expected.maPt, 'Mã PT'),
      gio: splitChecklistExpectedHeaders_(cfg.expectedHeadersGio || cfg.headers_gio || expected.gio, 'Giờ'),
      ngay: splitChecklistExpectedHeaders_(cfg.expectedHeadersNgay || cfg.headers_ngay || expected.ngay, 'Ngày')
    }
  };
}

function normalizeSettingsChecklistInput_(input) {
  input = input || {};
  var colMaPT = parseChecklistIndex_(input.col_mapt !== undefined ? input.col_mapt : input.colMaPT, true);
  var colGio = parseChecklistIndex_(input.col_gio !== undefined ? input.col_gio : input.colGio, false);
  var colNgay = parseChecklistIndex_(input.col_ngay !== undefined ? input.col_ngay : input.colNgay, false);
  // FIX LỖI 1: Thêm maPtFixed vào normalize
  var maPtFixed = String(input.ma_pt_fixed || input.maPtFixed || '').trim() || null;
  return {
    nhom: String(input.nhom || '').trim(),
    ssid: String(input.ssid || input.ssId || '').trim(),
    sheetName: String(input.sheet_name || input.sheetName || 'Câu trả lời biểu mẫu 1').trim(),
    colMaPT: colMaPT,
    colGio: colGio,
    colNgay: colNgay,
    status: String(input.status || 'ACTIVE').trim(),
    maPtFixed: maPtFixed,
    headersMaPT: splitChecklistExpectedHeaders_(input.headers_mapt || input.expectedHeadersMaPT, colMaPT === null ? '' : 'Mã PT'),
    headersGio: splitChecklistExpectedHeaders_(input.headers_gio || input.expectedHeadersGio, 'Giờ'),
    headersNgay: splitChecklistExpectedHeaders_(input.headers_ngay || input.expectedHeadersNgay, 'Ngày')
  };
}

function checklistIndexForSheet_(value, allowNull) {
  var parsed = parseChecklistIndex_(value, allowNull);
  if (parsed === null) return 'null';
  return parsed;
}

function findChecklistConfigHeader_(data) {
  var headerAliases = {
    STT: ['STT'],
    Nhom_PT: ['Nhom_PT', 'Nhom PT', 'Nhóm PT'],
    SSID: ['SSID', 'SSId', 'ssId'],
    SheetName: ['SheetName', 'Sheet_Name', 'Sheet Name'],
    Col_MaPT: ['Col_MaPT', 'ColMaPT', 'Col_Ma_PT'],
    Col_Gio: ['Col_Gio', 'ColGio'],
    Col_Ngay: ['Col_Ngay', 'ColNgay'],
    Status: ['Status', 'Trang_Thai', 'Trạng thái'],
    // FIX LỖI 1: Thêm cột MaPT_Fixed để lưu mã PT cố định cho LB01, LB403
    MaPT_Fixed: ['MaPT_Fixed', 'Ma_PT_Fixed', 'MaPtFixed', 'maPtFixed'],
    ExpectedHeaders_MaPT: ['ExpectedHeaders_MaPT', 'Headers_MaPT', 'Headers_Ma_PT'],
    ExpectedHeaders_Gio: ['ExpectedHeaders_Gio', 'Headers_Gio'],
    ExpectedHeaders_Ngay: ['ExpectedHeaders_Ngay', 'Headers_Ngay']
  };
  // MaPT_Fixed là optional, không bắt buộc phải có trong header
  var requiredHeaders = ['STT', 'Nhom_PT', 'SSID', 'SheetName', 'Col_MaPT', 'Col_Gio', 'Col_Ngay', 'Status', 'ExpectedHeaders_MaPT', 'ExpectedHeaders_Gio', 'ExpectedHeaders_Ngay'];
  for (var r = 0; r < Math.min(data.length, 10); r++) {
    var row = data[r].map(function(h) { return String(h || '').trim(); });
    var rawIndexMap = {};
    row.forEach(function(h, i) {
      if (!h) return;
      rawIndexMap[h] = i;
      rawIndexMap[normalizeChecklistHeaderToken_(h)] = i;
    });
    var indexMap = {};
    requiredHeaders.forEach(function(canonicalName) {
      var aliases = headerAliases[canonicalName] || [canonicalName];
      for (var a = 0; a < aliases.length; a++) {
        var alias = aliases[a];
        var normalizedAlias = normalizeChecklistHeaderToken_(alias);
        if (rawIndexMap[alias] !== undefined) {
          indexMap[canonicalName] = rawIndexMap[alias];
          return;
        }
        if (rawIndexMap[normalizedAlias] !== undefined) {
          indexMap[canonicalName] = rawIndexMap[normalizedAlias];
          return;
        }
      }
    });
    var missing = requiredHeaders.filter(function(h) { return indexMap[h] === undefined; });
    if (missing.length === 0) {
      return { rowIndex: r, indexMap: indexMap, missing: [] };
    }
  }
  return { rowIndex: -1, indexMap: {}, missing: requiredHeaders };
}

function getChecklistConfigSheet_() {
  return SpreadsheetApp.openById(SPREADSHEET_ID).getSheetByName(CONFIG_SHEET_NAME);
}

function getChecklistConfigFromSheet_(includeDeprecated) {
  try {
    var ss = SpreadsheetApp.openById(SPREADSHEET_ID);
    // Kiểm tra xem CONFIG_CHECKLIST sheet có tồn tại không
    var configSheet = null;
    try {
      configSheet = getChecklistConfigSheet_();
    } catch (e) {
      safeLog('getChecklistConfigFromSheet_: CONFIG_CHECKLIST sheet không tồn tại. Dùng fallback CHECKLIST_FILE_CONFIG');
      return { configs: CHECKLIST_FILE_CONFIG, fromSheet: false };
    }
    
    if (!configSheet) {
      safeLog('getChecklistConfigFromSheet_: CONFIG_CHECKLIST sheet không tồn tại. Dùng fallback CHECKLIST_FILE_CONFIG');
      return { configs: CHECKLIST_FILE_CONFIG, fromSheet: false };
    }

    var data = configSheet.getDataRange().getValues();
    if (!data || data.length < 2) {
      safeLog('getChecklistConfigFromSheet_: CONFIG_CHECKLIST sheet trống. Dùng fallback CHECKLIST_FILE_CONFIG');
      return { configs: CHECKLIST_FILE_CONFIG, fromSheet: false };
    }

    var headerInfo = findChecklistConfigHeader_(data);
    if (headerInfo.rowIndex === -1) {
      safeLog('getChecklistConfigFromSheet_: CONFIG_CHECKLIST header thiếu: ' + headerInfo.missing.join(', '));
      return { configs: CHECKLIST_FILE_CONFIG, fromSheet: false };
    }

    // Đọc từ dòng 2 trở đi
    var configs = [];
    var idx = headerInfo.indexMap;
    for (var i = headerInfo.rowIndex + 1; i < data.length; i++) {
      var row = data[i];
      var status = String(row[idx.Status] || 'ACTIVE').trim();
      
      // Bỏ qua dòng DEPRECATED
      if (!includeDeprecated && status === 'DEPRECATED') continue;
      
      // Bỏ qua dòng trống
      if (!row[idx.SSID]) continue;
      
      var cfg = normalizeChecklistConfig_({
        stt: row[idx.STT],
        nhom: String(row[idx.Nhom_PT] || '').trim(),
        ssId: String(row[idx.SSID] || '').trim(),
        sheetName: String(row[idx.SheetName] || 'Câu trả lời biểu mẫu 1').trim(),
        colMaPT: row[idx.Col_MaPT],
        colGio: row[idx.Col_Gio],
        colNgay: row[idx.Col_Ngay],
        status: status,
        // FIX LỖI 1: Đọc MaPT_Fixed từ sheet (dùng cho LB01, LB403)
        // Nếu cột MaPT_Fixed không tồn tại trong sheet (idx.MaPT_Fixed undefined), maPtFixed = null
        maPtFixed: (idx.MaPT_Fixed !== undefined && row[idx.MaPT_Fixed])
          ? String(row[idx.MaPT_Fixed]).trim()
          : null,
        expectedHeadersMaPT: row[idx.ExpectedHeaders_MaPT],
        expectedHeadersGio: row[idx.ExpectedHeaders_Gio],
        expectedHeadersNgay: row[idx.ExpectedHeaders_Ngay]
      });
      
      // Validation đơn giản
      if (!cfg.ssId || isNaN(cfg.colGio) || isNaN(cfg.colNgay)) {
        safeLog('getChecklistConfigFromSheet_: Dòng ' + (i+1) + ' config không hợp lệ (thiếu SSID, Col_Gio, hoặc Col_Ngay)');
        continue;
      }
      
      configs.push(cfg);
    }

    if (configs.length === 0) {
      safeLog('getChecklistConfigFromSheet_: Không có config hợp lệ. Dùng fallback CHECKLIST_FILE_CONFIG');
      return { configs: CHECKLIST_FILE_CONFIG, fromSheet: false };
    }

    safeLog('getChecklistConfigFromSheet_: Đã đọc ' + configs.length + ' file config từ CONFIG_CHECKLIST sheet');
    return { configs: configs, fromSheet: true };
  } catch (e) {
    safeLog('getChecklistConfigFromSheet_: Exception - ' + e.message + ' - Dùng fallback CHECKLIST_FILE_CONFIG');
    return { configs: CHECKLIST_FILE_CONFIG, fromSheet: false };
  }
}

// ── Validate cấu trúc file checklist (Header) ──────────────────────
function validateChecklistFileStructure_(cfg) {
  try {
    var ss = SpreadsheetApp.openById(cfg.ssId);
    var sheet = ss.getSheetByName(cfg.sheetName);
    
    if (!sheet) {
      return {
        valid: false,
        errors: ['Sheet "' + cfg.sheetName + '" không tồn tại trong file']
      };
    }

    var lastCol = sheet.getLastColumn ? sheet.getLastColumn() : 26;
    var headerRow = sheet.getRange(1, 1, 1, Math.max(1, lastCol)).getValues()[0];
    if (!headerRow) {
      return {
        valid: false,
        errors: ['Không tìm thấy header row (dòng 1)']
      };
    }

    var resolved = findChecklistHeaderColumns_(headerRow, cfg, { requireTimestamp: false });
    var errors = resolved.errors || [];

    if (errors.length > 0) {
      return { valid: false, errors: errors };
    }

    return { valid: true, errors: [], columns: resolved.columns };
  } catch (e) {
    return {
      valid: false,
      errors: ['Exception: ' + e.message]
    };
  }
}

// ── Gửi alert khi header không khớp ────────────────────────────────
function sendConfigMismatchAlert_(cfg, validation) {
  try {
    var recipients = getEmailRecipients_();
    if (!recipients || recipients.length === 0) return;

    var subject = '[QLBT-TBI] ❌ Lỗi Cấu Hình - File Checklist "' + cfg.nhom + '"';
    
    var html = emailHeader_('Lỗi Cấu Hình File Checklist');
    
    html += '<div style="background:#f8d7da;border-left:4px solid #dc3545;padding:10px 14px;border-radius:4px;margin-bottom:16px;">'
          + '<strong style="color:#721c24;">❌ Cảnh báo cấu hình:</strong> '
          + 'File Checklist "' + cfg.nhom + '" có cấu trúc không khớp với CONFIG_CHECKLIST sheet.'
          + '</div>';

    html += '<h3 style="color:#721c24;border-bottom:2px solid #dc3545;padding-bottom:6px;">Chi tiết lỗi:</h3>';
    html += '<ul style="font-size:13px;color:#721c24;">';
    (validation.errors || []).forEach(function(err) {
      html += '<li>' + err + '</li>';
    });
    html += '</ul>';

    html += '<h3 style="color:#721c24;border-bottom:2px solid #dc3545;padding-bottom:6px;">Hành động cần làm:</h3>';
    html += '<ol style="font-size:13px;">';
    html += '<li>Kiểm tra file Google Forms: <a href="https://docs.google.com/spreadsheets/d/' + cfg.ssId + '" target="_blank">' + cfg.nhom + '</a></li>';
    html += '<li>Kiểm tra tiêu đề Mã PT, Chỉ số giờ, Ngày kiểm tra và Dấu thời gian có bị thiếu hoặc trùng hay không</li>';
    html += '<li>Không cần đổi số thứ tự cột khi các cột chỉ được di chuyển</li>';
    html += '</ol>';

    html += '<p style="font-size:12px;color:#666;margin-top:20px;">Auto Import sẽ SKIP file này cho đến khi cấu hình được sửa.</p>';
    html += emailFooter_();

    GmailApp.sendEmail(recipients.join(','), subject, '', { htmlBody: html });
    safeLog('sendConfigMismatchAlert_: Đã gửi alert cho ' + cfg.nhom);
  } catch (e) {
    safeLog('sendConfigMismatchAlert_: Exception - ' + e.message);
  }
}

function getChecklistFileTypeLabel_(cfg) {
  if (cfg.maPtFixed) return 'PT cố định (' + cfg.maPtFixed + ')';
  return 'Theo cột Ma_PT';
}

function shouldUseChecklistDeltaRead_(targetKeys) {
  var today = new Date();
  var todayKey = dateKey_(today);
  var yesterday = new Date(today.getTime() - 24 * 60 * 60 * 1000);
  var yesterdayKey = dateKey_(yesterday);
  var allowed = {};
  allowed[todayKey] = true;
  allowed[yesterdayKey] = true;

  var keys = (targetKeys || []).filter(function(k) { return !!k; });
  if (keys.length === 0) return false;
  return keys.every(function(k) { return !!allowed[String(k).trim()]; });
}

function getChecklistReadStartRow_(cfg, targetKeys) {
  var start = 2;
  if (!shouldUseChecklistDeltaRead_(targetKeys)) return start;
  var lastRowStored = getChecklistLastRow_(cfg);
  if (!lastRowStored || lastRowStored < 2) return start;
  return Math.max(2, lastRowStored - CHECKLIST_DELTA_OVERLAP_ROWS);
}

function getChecklistGroupLabel_(cfg) {
  if (cfg.nhom === 'Cần cẩu bờ di động') {
    if (cfg.maPtFixed === 'LB403') return 'Cần cẩu bờ di động (LB40)';
    if (cfg.maPtFixed === 'LB01') return 'Cần cẩu bờ di động (LB01)';
    return 'Cần cẩu bờ di động (GW)';
  }
  return cfg.nhom;
}

function buildWorkingHourLogs_(mainLogsRaw, archiveLogsRaw) {
  var all = [];

  (mainLogsRaw || []).forEach(function(log, idx) {
    var maPt = normalizeMaPt_(log.Ma_PT_Ref);
    var ngay = parseDateSafe(log.Ngay_Ghi_Nhan);
    var chiSo = normalizeHourValue_(log.Chi_So_Moi);
    if (!maPt || isNaN(ngay.getTime()) || isNaN(chiSo)) return;
    all.push({
      maLsGh: String(log.Ma_LSGH || '').trim(),
      maPt: maPt,
      ngay: ngay,
      dateKey: dateKey_(ngay),
      ngayMs: ngay.getTime(),
      dayMs: startOfDayMs_(ngay),
      chiSo: chiSo,
      loaiGhiNhan: String(log.Loai_Ghi_Nhan || '').trim(),
      chiSoCu: normalizeHourValue_(log.Chi_So_Cu),
      nguoiGhiNhan: String(log.Nguoi_Ghi_Nhan_Ref || '').trim(),
      rowNumber: idx + 4,
      source: 'main'
    });
  });

  (archiveLogsRaw || []).forEach(function(log, idx) {
    var maPt = normalizeMaPt_(log.Ma_PT_Ref);
    var ngay = parseDateSafe(log.Ngay_Ghi_Nhan);
    var chiSo = normalizeHourValue_(log.Chi_So_Moi);
    if (!maPt || isNaN(ngay.getTime()) || isNaN(chiSo)) return;
    all.push({
      maLsGh: String(log.Ma_LSGH || '').trim(),
      maPt: maPt,
      ngay: ngay,
      dateKey: dateKey_(ngay),
      ngayMs: ngay.getTime(),
      dayMs: startOfDayMs_(ngay),
      chiSo: chiSo,
      loaiGhiNhan: String(log.Loai_Ghi_Nhan || '').trim(),
      chiSoCu: normalizeHourValue_(log.Chi_So_Cu),
      nguoiGhiNhan: String(log.Nguoi_Ghi_Nhan_Ref || '').trim(),
      rowNumber: null,
      archiveOrder: idx,
      source: 'archive'
    });
  });

  var byPt = {};
  all.forEach(function(item) {
    if (!byPt[item.maPt]) byPt[item.maPt] = [];
    byPt[item.maPt].push(item);
  });

  Object.keys(byPt).forEach(function(maPt) {
    byPt[maPt].sort(compareWorkingLog_);
  });

  return byPt;
}

function lowerBoundDayMs_(logs, dayMs) {
  var lo = 0;
  var hi = logs.length;
  while (lo < hi) {
    var mid = Math.floor((lo + hi) / 2);
    if (logs[mid].dayMs < dayMs) lo = mid + 1;
    else hi = mid;
  }
  return lo;
}

function upperBoundDayMs_(logs, dayMs) {
  var lo = 0;
  var hi = logs.length;
  while (lo < hi) {
    var mid = Math.floor((lo + hi) / 2);
    if (logs[mid].dayMs <= dayMs) lo = mid + 1;
    else hi = mid;
  }
  return lo;
}

function findBestSameDayLog_(logsByPt, maPt, dayMs) {
  var logs = logsByPt[maPt] || [];
  if (logs.length === 0) return null;

  var start = lowerBoundDayMs_(logs, dayMs);
  if (start >= logs.length || logs[start].dayMs !== dayMs) return null;
  var end = upperBoundDayMs_(logs, dayMs) - 1;

  var best = null;
  for (var i = start; i <= end; i++) {
    var cur = logs[i];
    if (!best) {
      best = cur;
      continue;
    }
    if (cur.chiSo > best.chiSo) {
      best = cur;
      continue;
    }
    if (cur.chiSo === best.chiSo) {
      if (cur.source !== best.source) {
        if (cur.source === 'main') best = cur;
      } else if (cur.ngayMs > best.ngayMs) {
        best = cur;
      }
    }
  }
  return best;
}

function isChecklistMeterChangeLog_(log) {
  var type = String(log.loaiGhiNhan || '').normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '').replace(/[đĐ]/g, 'd').toLowerCase();
  return type.indexOf('thay moi dong ho gio hd') >= 0;
}

// The manual date picker formerly stored ISO dates at UTC midnight (07:00 in
// Vietnam). Batch import stores dates at noon. Neither supplies a change time.
function checklistMeterChangeTime_(log) {
  var offset = log.ngayMs - log.dayMs;
  if (offset === 0 ||
      (offset === 7 * 3600000 && /^DHM\d{6}-\d+$/.test(log.maLsGh)) ||
      (offset === 12 * 3600000 && /^GHD\d{6}-\d+$/.test(log.maLsGh))) return null;
  return log.ngayMs;
}

function meterChangeOnWorkingDay_(logs, dayMs) {
  var start = lowerBoundDayMs_(logs, dayMs);
  var end = upperBoundDayMs_(logs, dayMs);
  if (end - start === 1 && !isChecklistMeterChangeLog_(logs[start])) return null;
  var changes = logs.slice(start, end).filter(isChecklistMeterChangeLog_);
  if (!changes.length) return null;
  changes.sort(function(a, b) {
    return a.ngayMs - b.ngayMs || Number(a.source === 'main') - Number(b.source === 'main')
      || (a.rowNumber || a.archiveOrder || 0) - (b.rowNumber || b.archiveOrder || 0);
  });
  var first = changes[0], last = changes[changes.length - 1];
  var firstTime = checklistMeterChangeTime_(first), lastTime = checklistMeterChangeTime_(last);
  var opening = first, closing = last;
  var readings = [];
  for (var i = start; i < end; i++) {
    var log = logs[i];
    readings.push(log.chiSo);
    if (isChecklistMeterChangeLog_(log)) readings.push(log.chiSoCu);
    if (firstTime !== null && log.ngayMs < firstTime && (opening === first || log.chiSo < opening.chiSo)) opening = log;
    // A replacement often carries only a date. A timed old-meter reading on
    // that date is not evidence that the old meter was still in use afterwards.
    var afterChange = lastTime !== null
      ? log.ngayMs > lastTime
      : log.source === last.source && (log.rowNumber || log.archiveOrder || 0) > (last.rowNumber || last.archiveOrder || 0);
    if (afterChange && log.chiSo !== last.chiSoCu && log.chiSo > closing.chiSo &&
        log.chiSo <= last.chiSo + CHECKLIST_MAX_HOURS_PER_DAY) closing = log;
  }
  return {opening: opening, closing: closing, readings: readings, changes: changes};
}

// A daily maximum loses the second meter. Only reconcile non-exact readings
// when the raw shifts corroborate both sides of one recorded replacement.
function conflictingChecklistMeterSample_(change, samples, nextLog) {
  var unknown = samples.find(function(s) { return change.readings.indexOf(s.gio) < 0; });
  if (!unknown || change.changes.length !== 1) return unknown;
  var swap = change.changes[0];
  var changeTime = checklistMeterChangeTime_(swap);
  var oldEnd = swap.chiSoCu, newStart = swap.chiSo;
  if (!isFinite(oldEnd) || !isFinite(newStart)) return unknown;
  var firstNew = Infinity, lastOld = -Infinity, minOld = oldEnd, maxNew = newStart;
  var limit = CHECKLIST_MAX_HOURS_PER_DAY;
  var ordered = samples.slice().sort(function(a, b) { return a.submittedAt - b.submittedAt; });
  var previousOld = -Infinity, previousNew = -Infinity;
  for (var i = 0; i < ordered.length; i++) {
    var s = ordered[i], reading = s.gio, when = s.submittedAt;
    if (!when || startOfDayMs_(when) !== swap.dayMs) return unknown;
    var oldMeter = reading <= oldEnd && oldEnd - reading <= limit;
    var newMeter = reading >= newStart && reading - newStart <= limit;
    if (changeTime !== null) {
      if (when < changeTime) newMeter = false;
      if (when > changeTime) oldMeter = false;
    }
    if (oldMeter === newMeter) return s;
    if (oldMeter) {
      if (reading < previousOld || when >= firstNew) return s;
      previousOld = reading;
      minOld = Math.min(minOld, reading);
      lastOld = when;
    } else {
      if (reading < previousNew || when <= lastOld || !validateChecklistHourAgainstNextLog_(reading, nextLog).valid) return s;
      previousNew = reading;
      maxNew = Math.max(maxNew, reading);
      firstNew = Math.min(firstNew, when);
    }
  }
  if (lastOld === -Infinity || firstNew === Infinity || oldEnd - minOld + maxNew - newStart > limit + 0.000001) return unknown;
  return null;
}

function findPreviousLogBeforeDay_(logsByPt, maPt, dayMs) {
  var logs = logsByPt[maPt] || [];
  if (logs.length === 0) return null;
  var idx = lowerBoundDayMs_(logs, dayMs) - 1;
  if (idx < 0) return null;
  var change = meterChangeOnWorkingDay_(logs, logs[idx].dayMs);
  return change ? change.closing : logs[idx];
}

function findNextLogAfterDay_(logsByPt, maPt, dayMs) {
  var logs = logsByPt[maPt] || [];
  if (logs.length === 0) return null;
  var idx = upperBoundDayMs_(logs, dayMs);
  if (idx === logs.length) return null;
  var change = meterChangeOnWorkingDay_(logs, logs[idx].dayMs);
  return change ? change.opening : logs[idx];
}

function validateChecklistHourAgainstNextLog_(entryHour, nextLog) {
  if (!nextLog) return { valid: true };
  var newHour = normalizeHourValue_(entryHour);
  var nextHour = normalizeHourValue_(nextLog.chiSo);
  var upperBound = isChecklistMeterChangeLog_(nextLog) ? normalizeHourValue_(nextLog.chiSoCu) : nextHour;
  if (isNaN(newHour) || isNaN(upperBound)) return { valid: true };
  return { valid: newHour <= upperBound + 0.000001, nextHour: upperBound, nextDate: nextLog.ngay };
}

function compareWorkingLog_(a, b) {
  if (a.dayMs !== b.dayMs) return a.dayMs - b.dayMs;
  if (a.chiSo !== b.chiSo) return a.chiSo - b.chiSo;
  return a.ngayMs - b.ngayMs;
}

function findWorkingLogInsertIndex_(logs, logItem) {
  var lo = 0;
  var hi = logs.length;
  while (lo < hi) {
    var mid = Math.floor((lo + hi) / 2);
    if (compareWorkingLog_(logs[mid], logItem) <= 0) lo = mid + 1;
    else hi = mid;
  }
  return lo;
}

function upsertWorkingLog_(logsByPt, logItem) {
  if (!logsByPt[logItem.maPt]) logsByPt[logItem.maPt] = [];
  var logs = logsByPt[logItem.maPt];
  var replacedIndex = -1;
  for (var i = 0; i < logs.length; i++) {
    if (logs[i].maLsGh && logItem.maLsGh && logs[i].maLsGh === logItem.maLsGh) {
      replacedIndex = i;
      break;
    }
    if (!logItem.maLsGh && logs[i].dayMs === logItem.dayMs && logs[i].source === 'synthetic') {
      replacedIndex = i;
      break;
    }
  }
  if (replacedIndex !== -1) logs.splice(replacedIndex, 1);
  var insertIndex = findWorkingLogInsertIndex_(logs, logItem);
  logs.splice(insertIndex, 0, logItem);
}

// ── Hàm đọc 1 file checklist, trả về Map {maPt_dateKey: maxGio} ────
// startRow: dòng bắt đầu đọc sheet nguồn (>=2). Sheet tháng luôn đọc từ dòng 2.
// targetKeys: chỉ mở thêm các sheet tháng liên quan đến những ngày cần xử lý.
function readChecklistFile_(cfg, startRow, targetKeys, meterSamples) {
  var result = {}; // key: 'MAPT_yyyy-MM-dd', value: maxGio
  var fileErrors = [];
  var dateWarnings = [];
  var lastRow = 0;
  var readRows = 0;
  var technicalStatus = null;
  var actualSourceStartRow = startRow && startRow >= 2 ? startRow : 2;

  try {
    var ss = SpreadsheetApp.openById(cfg.ssId);
    technicalStatus = inspectChecklistTechnicalSheets_(ss);
    var sourceSheet = ss.getSheetByName(cfg.sheetName);
    if (!sourceSheet) {
      fileErrors.push('Không tìm thấy sheet "' + cfg.sheetName + '" trong file ' + cfg.nhom);
      return { result: result, errors: fileErrors, dateWarnings: dateWarnings, lastRow: 0, readRows: 0, technicalStatus: technicalStatus };
    }
    lastRow = sourceSheet.getLastRow();
    var sheets = getChecklistSheetsForDateKeys_(ss, cfg, targetKeys || []);
    sheets.forEach(function(ws) {
      var sheetName = typeof ws.getName === 'function' ? ws.getName() : cfg.sheetName;
      var sheetLastRow = ws.getLastRow();
      var sheetLastCol = ws.getLastColumn ? ws.getLastColumn() : 26;
      if (sheetLastRow < 2 || sheetLastCol < 1) return;
      var headers = ws.getRange(1, 1, 1, sheetLastCol).getValues()[0] || [];
      var resolved = findChecklistHeaderColumns_(headers, cfg, { requireTimestamp: false });
      if (!resolved.valid) {
        fileErrors.push('Sheet "' + sheetName + '" (' + cfg.nhom + '): ' + resolved.errors.join('; '));
        return;
      }
      var columns = resolved.columns;
      var start = sheetName === cfg.sheetName && startRow && startRow >= 2 ? startRow : 2;
      // Sau khi app Checklist chuyển tháng cũ sang sheet lưu trữ, sheet nguồn
      // ngắn lại. Mốc đọc cũ khi đó không còn hợp lệ và phải tự quay về dòng 2.
      if (sheetName === cfg.sheetName && start > 2 && (start > sheetLastRow || getChecklistLastRow_(cfg) > sheetLastRow)) start = 2;
      if (sheetName === cfg.sheetName) actualSourceStartRow = start;
      if (start > sheetLastRow) return;
      var requiredCols = [columns.colGio, columns.colNgay];
      if (columns.colMaPT !== null) requiredCols.push(columns.colMaPT);
      if (columns.timestampCol !== null && columns.timestampCol !== undefined) requiredCols.push(columns.timestampCol);
      var maxCol = Math.max.apply(null, requiredCols) + 1;
      var values = ws.getRange(start, 1, sheetLastRow - start + 1, maxCol).getValues();
      readRows += values.length;

      for (var i = 0; i < values.length; i++) {
        var row = values[i];

        // Lấy Mã PT
        var maPt = cfg.maPtFixed
          ? normalizeMaPt_(cfg.maPtFixed)
          : normalizeMaPt_(row[columns.colMaPT]);
        if (!maPt) continue;

        // Lấy và parse ngày
        var ngayRaw = row[columns.colNgay];
        var ngayDate = parseDdMmYyyy_(ngayRaw);
        if (!ngayDate) continue;
        var dk = dateKey_(ngayDate);
        if (targetKeys && targetKeys.length && targetKeys.indexOf(dk) === -1) continue;

        // Ngày nghiệp vụ luôn lấy từ cột Ngày Checklist. Dấu thời gian gửi chỉ
        // dùng để cảnh báo quản lý nếu hai ngày khác nhau, không đổi ngày import.
        var submittedAt = columns.timestampCol === null || columns.timestampCol === undefined
          ? null
          : parseDdMmYyyy_(row[columns.timestampCol]);
        if (submittedAt && dateKey_(submittedAt) !== dk) {
          dateWarnings.push({
            maPt: maPt,
            ngayChecklist: dk,
            ngayGui: dateKey_(submittedAt),
            sourceRow: start + i,
            sourceSheetName: sheetName,
            sourceLabel: cfg.nhom || ''
          });
        }

        // Lấy chỉ số giờ
        var gio = normalizeHourValue_(row[columns.colGio]);
        var key = maPt + '_' + dk;
        var meterDay = meterSamples && meterSamples[key];
        if (isNaN(gio) || gio < 0 || (gio === 0 && !meterDay)) continue;
        if (meterDay) meterDay.samples.push({gio: gio, submittedAt: submittedAt && submittedAt.getTime(),
          ssId: cfg.ssId, sheetName: sheetName, sourceRow: start + i});

        // Normal imports and reports still use the daily maximum.
        if (!result[key] || gio > result[key].gio) {
          result[key] = {
            maPt: maPt,
            ngay: ngayDate,
            dateKey: dk,
            gio: gio,
            submittedAt: submittedAt,
            sourceRow: start + i,
            sourceSheetName: sheetName
          };
        }
      }
    });
  } catch (e) {
    fileErrors.push('Lỗi đọc file ' + cfg.nhom + ' (' + cfg.ssId + '): ' + e.message);
  }

  return { result: result, errors: fileErrors, dateWarnings: dateWarnings, lastRow: lastRow, readRows: readRows, startRowUsed: actualSourceStartRow, technicalStatus: technicalStatus };
}

// ====================================================================
// BÁO CÁO BẤT THƯỜNG CHECKLIST (KHÔNG LƯU THÊM SHEET)
// - Mỗi lượt checklist được giữ nguyên để không làm mất bất thường đầu ca.
// - Luồng này đọc trực tiếp 8 file nguồn và không thay đổi quy tắc
//   LS_GIO_HD vẫn chỉ nhận chỉ số lớn nhất của mỗi PT trong ngày.
// ====================================================================
function normalizeChecklistAnswerToken_(value) {
  return String(value === null || value === undefined ? '' : value)
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/\s+/g, ' ');
}

function isChecklistNormalAnswer_(value) {
  return normalizeChecklistAnswerToken_(value) === 'binh thuong';
}

function isChecklistNoteQuestion_(header) {
  return normalizeChecklistAnswerToken_(header).indexOf('ghi chu') === 0;
}

function findChecklistTimestampColumn_(headers) {
  for (var i = 0; i < headers.length; i++) {
    var token = normalizeChecklistAnswerToken_(headers[i]);
    if (token === 'timestamp' || token.indexOf('dau thoi gian') !== -1 || token.indexOf('thoi gian gui') !== -1) {
      return i;
    }
  }
  // Google Form mặc định ghi dấu thời gian ở cột A.
  return 0;
}

function parseChecklistReportDateTime_(value, endOfDay) {
  if (value instanceof Date) return new Date(value.getTime());
  var text = String(value || '').trim();
  var dateOnlyMatch = text.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (dateOnlyMatch) {
    return new Date(
      parseInt(dateOnlyMatch[1], 10),
      parseInt(dateOnlyMatch[2], 10) - 1,
      parseInt(dateOnlyMatch[3], 10),
      endOfDay ? 23 : 0,
      endOfDay ? 59 : 0,
      endOfDay ? 59 : 0,
      endOfDay ? 999 : 0
    );
  }
  var match = text.match(/^(\d{4})-(\d{2})-(\d{2})[T\s](\d{2}):(\d{2})(?::(\d{2}))?$/);
  if (match) {
    return new Date(
      parseInt(match[1], 10),
      parseInt(match[2], 10) - 1,
      parseInt(match[3], 10),
      parseInt(match[4], 10),
      parseInt(match[5], 10),
      parseInt(match[6] || '0', 10),
      0
    );
  }
  return parseDateSafe(value);
}

function readChecklistAbnormalRowsFromFile_(cfg, startDateTime, endDateTime, tz) {
  var result = {
    source: getChecklistGroupLabel_(cfg),
    ssId: cfg.ssId,
    scannedSubmissions: 0,
    abnormalSubmissions: 0,
    abnormalAnswers: 0,
    presenceByDate: {},
    rows: [],
    errors: []
  };
  var seenSubmissions = {};

  try {
    var ss = SpreadsheetApp.openById(cfg.ssId);
    var sourceSheet = ss.getSheetByName(cfg.sheetName);
    if (!sourceSheet) throw new Error('Không tìm thấy sheet "' + cfg.sheetName + '"');
    var sheets = getChecklistSheetsForSubmittedRange_(ss, cfg, startDateTime, endDateTime);
    sheets.forEach(function(ws) {
      var sheetName = typeof ws.getName === 'function' ? ws.getName() : cfg.sheetName;
      var lastRow = ws.getLastRow();
      var lastCol = ws.getLastColumn();
      if (lastRow < 2) return;
      if (lastCol < 8) {
        result.errors.push('Sheet "' + sheetName + '": chưa có cột H để đọc câu trả lời Checklist.');
        return;
      }

      var headers = ws.getRange(1, 1, 1, lastCol).getDisplayValues()[0].map(function(v) {
        return String(v || '').trim();
      });
      var resolved = findChecklistHeaderColumns_(headers, cfg, { requireTimestamp: true });
      if (!resolved.valid) {
        result.errors.push('Sheet "' + sheetName + '": ' + resolved.errors.join('; '));
        return;
      }
      var columns = resolved.columns;
      var timestampCol = columns.timestampCol;
      var questionCols = [];
      // Giữ nguyên quy ước nghiệp vụ đã được chấp nhận: câu trả lời bắt đầu từ H.
      for (var questionIndex = 7; questionIndex < headers.length; questionIndex++) {
        if (headers[questionIndex]) questionCols.push(questionIndex);
      }
      if (questionCols.length === 0) {
        result.errors.push('Sheet "' + sheetName + '": không có tiêu đề câu hỏi từ cột H đến cột cuối.');
        return;
      }

      var timestampValues = ws.getRange(2, timestampCol + 1, lastRow - 1, 1).getValues();
      var selectedIndexes = [];
      timestampValues.forEach(function(row, index) {
        var submittedAt = parseDateSafe(row[0]);
        if (!submittedAt || isNaN(submittedAt.getTime())) return;
        var time = submittedAt.getTime();
        if (time >= startDateTime.getTime() && time <= endDateTime.getTime()) selectedIndexes.push(index);
      });
      if (selectedIndexes.length === 0) return;

      var firstIndex = selectedIndexes[0];
      var lastIndex = selectedIndexes[selectedIndexes.length - 1];
      var values = ws.getRange(firstIndex + 2, 1, lastIndex - firstIndex + 1, lastCol).getValues();
      values.forEach(function(row, relativeIndex) {
        var sourceRow = firstIndex + relativeIndex + 2;
        var submittedAt = parseDateSafe(row[timestampCol]);
        if (!submittedAt || isNaN(submittedAt.getTime())) return;
        var submittedTime = submittedAt.getTime();
        if (submittedTime < startDateTime.getTime() || submittedTime > endDateTime.getTime()) return;

        var maPt = cfg.maPtFixed ? normalizeMaPt_(cfg.maPtFixed) : normalizeMaPt_(row[columns.colMaPT]);
        var hourValue = normalizeHourValue_(row[columns.colGio]);
        var checklistDate = parseDdMmYyyy_(row[columns.colNgay]);
        var submissionKey = [submittedTime, maPt, isNaN(hourValue) ? '' : hourValue, checklistDate ? dateKey_(checklistDate) : ''].join('|');
        if (seenSubmissions[submissionKey]) return;
        seenSubmissions[submissionKey] = true;
        result.scannedSubmissions++;
      // Việc PT đã có Checklist không phụ thuộc chỉ số giờ hay câu trả lời có bất thường.
      // Dùng cùng lần quét với báo cáo bất thường để hai danh sách không mâu thuẫn nhau.
      if (maPt && checklistDate && !isNaN(checklistDate.getTime())) {
        var checklistDateKey = Utilities.formatDate(checklistDate, tz, 'yyyy-MM-dd');
        if (!result.presenceByDate[checklistDateKey]) result.presenceByDate[checklistDateKey] = {};
        result.presenceByDate[checklistDateKey][maPt] = true;
      }
      var abnormalities = [];
      questionCols.forEach(function(index) {
        var answer = String(row[index] === null || row[index] === undefined ? '' : row[index]).trim();
        // Cột Ghi chú là trường tự do: để trống là bình thường, có nội dung mới cần xem xét.
        if (isChecklistNoteQuestion_(headers[index])) {
          if (!answer) return;
        } else if (isChecklistNormalAnswer_(answer)) {
          return;
        }
        abnormalities.push({
          question: headers[index],
          answer: answer || 'Không trả lời (ô trống)',
          column: index + 1
        });
      });

      if (abnormalities.length === 0) return;
      result.abnormalSubmissions++;
      result.abnormalAnswers += abnormalities.length;
      abnormalities.forEach(function(item) {
        result.rows.push({
          submittedMs: submittedAt.getTime(),
          submittedAt: Utilities.formatDate(submittedAt, tz, 'dd/MM/yyyy HH:mm'),
          checklistDate: checklistDate ? Utilities.formatDate(checklistDate, tz, 'dd/MM/yyyy') : '',
          maPt: maPt,
          nhomPt: getChecklistGroupLabel_(cfg),
          hourValue: isNaN(hourValue) ? '' : hourValue,
          question: item.question,
          answer: item.answer,
          sourceRow: sourceRow,
            sourceColumn: item.column,
            source: getChecklistGroupLabel_(cfg),
            sourceId: cfg.ssId,
            sourceSheetName: sheetName
          });
        });
      });
    });
  } catch (e) {
    result.errors.push(e.message || String(e));
  }
  return result;
}

function getChecklistAbnormalReport(startDateTimeValue, endDateTimeValue) {
  var diagnosticStartedAtMs = Date.now();
  requireManagerSession_();
  var startDateTime = parseChecklistReportDateTime_(startDateTimeValue, false);
  var endDateTime = parseChecklistReportDateTime_(endDateTimeValue, true);
  if (!startDateTime || !endDateTime || isNaN(startDateTime.getTime()) || isNaN(endDateTime.getTime())) {
    throw new Error('Khoảng thời gian báo cáo không hợp lệ.');
  }
  if (endDateTime.getTime() < startDateTime.getTime()) {
    throw new Error('Thời gian kết thúc phải sau thời gian bắt đầu.');
  }
  var nowForChecklistReport = new Date();
  if (startDateTime.getTime() > nowForChecklistReport.getTime() || endDateTime.getTime() > nowForChecklistReport.getTime()) {
    throw new Error('Không được chọn thời gian báo cáo trong tương lai.');
  }
  var maxRangeMs = 31 * 24 * 60 * 60 * 1000;
  if (endDateTime.getTime() - startDateTime.getTime() > maxRangeMs) {
    throw new Error('Mỗi lần báo cáo tối đa 31 ngày để bảo đảm tốc độ khi đọc 8 file checklist.');
  }

  var tz = Session.getScriptTimeZone();
  var configResult = getChecklistConfigFromSheet_();
  var configs = configResult.configs || [];
  var rows = [];
  var fileStatus = [];
  var totalScanned = 0;
  var abnormalSubmissions = 0;
  var equipmentSet = {};
  var presenceByDate = {};
  var ptMasterMap = getChecklistPtMasterMap_();

  configs.forEach(function(cfg) {
    var fileStartedAtMs = Date.now();
    var fileResult = readChecklistAbnormalRowsFromFile_(cfg, startDateTime, endDateTime, tz);
    totalScanned += fileResult.scannedSubmissions;
    abnormalSubmissions += fileResult.abnormalSubmissions;
    Object.keys(fileResult.presenceByDate || {}).forEach(function(dateKey) {
      if (!presenceByDate[dateKey]) presenceByDate[dateKey] = {};
      Object.keys(fileResult.presenceByDate[dateKey] || {}).forEach(function(maPt) {
        presenceByDate[dateKey][maPt] = true;
      });
    });
    (fileResult.rows || []).forEach(function(row) {
      var masterPt = ptMasterMap[normalizeMaPt_(row.maPt)];
      if (masterPt && masterPt.nhomPt) row.nhomPt = masterPt.nhomPt;
      rows.push(row);
      if (row.maPt) equipmentSet[row.maPt] = true;
    });
    fileStatus.push({
      source: fileResult.source,
      success: fileResult.errors.length === 0,
      scanned: fileResult.scannedSubmissions,
      abnormal: fileResult.abnormalAnswers,
      mode: 'RAW_MONTH',
      durationMs: Date.now() - fileStartedAtMs,
      message: fileResult.errors.join('; ')
    });
  });

  rows.sort(function(a, b) {
    var groupCompare = String(a.nhomPt || a.source || '').localeCompare(String(b.nhomPt || b.source || ''));
    if (groupCompare !== 0) return groupCompare;
    var ptCompare = String(a.maPt || '').localeCompare(String(b.maPt || ''));
    if (ptCompare !== 0) return ptCompare;
    return (b.submittedMs || 0) - (a.submittedMs || 0);
  });
  rows.forEach(function(row) { delete row.submittedMs; });

  var startDate = new Date(startDateTime.getFullYear(), startDateTime.getMonth(), startDateTime.getDate());
  var endDate = new Date(endDateTime.getFullYear(), endDateTime.getMonth(), endDateTime.getDate());
  var dayCount = Math.round((endDate.getTime() - startDate.getTime()) / 86400000) + 1;
  var missingChecklistMap = {};
  for (var dayOffset = 0; dayOffset < dayCount; dayOffset++) {
    var day = new Date(startDate.getFullYear(), startDate.getMonth(), startDate.getDate() + dayOffset);
    var dayKey = Utilities.formatDate(day, tz, 'yyyy-MM-dd');
    var dayText = Utilities.formatDate(day, tz, 'dd/MM/yyyy');
    var checklistSet = presenceByDate[dayKey] || {};
    getChecklistEligiblePtListOnDate_(day).forEach(function(pt) {
      if (!checklistSet[pt.maPt]) addChecklistMissingDate_(missingChecklistMap, pt, dayText);
    });
  }
  var missingChecklist = checklistMissingMapToRows_(missingChecklistMap);

  return {
    startDate: Utilities.formatDate(startDate, tz, 'dd/MM/yyyy'),
    endDate: Utilities.formatDate(endDate, tz, 'dd/MM/yyyy'),
    startDateTime: Utilities.formatDate(startDateTime, tz, 'dd/MM/yyyy HH:mm'),
    endDateTime: Utilities.formatDate(endDateTime, tz, 'dd/MM/yyyy HH:mm'),
    sourceCount: configs.length,
    configSource: configResult.fromSheet ? 'CONFIG_CHECKLIST' : 'Cấu hình dự phòng',
    scannedSubmissions: totalScanned,
    abnormalSubmissions: abnormalSubmissions,
    abnormalAnswers: rows.length,
    abnormalEquipment: Object.keys(equipmentSet).length,
    missingChecklist: missingChecklist,
    counts: { missingChecklist: missingChecklist.length },
    rows: rows,
    fileStatus: fileStatus,
    diagnostics: {
      flow: 'ABNORMAL_REPORT',
      serverMs: Date.now() - diagnosticStartedAtMs,
      fileReadMs: fileStatus.reduce(function(sum, item) { return sum + Number(item.durationMs || 0); }, 0)
    }
  };
}

// ====================================================================
// BÁO CÁO GIỜ HOẠT ĐỘNG CHECKLIST THEO MỐC 06:00
// - Chỉ số cuối: Checklist sớm nhất từ 06:00 ngày báo cáo đến thời điểm chốt.
// - Chỉ số đầu: ưu tiên mốc 06:00 ngày liền trước; nếu thiếu thì lùi về
//   ngày gần nhất có Checklist hợp lệ.
// - Đây là luồng báo cáo chỉ đọc, không thay đổi dữ liệu LS_GIO_HD.
// ====================================================================
function parseChecklistReportDateOnly_(value) {
  var text = String(value || '').trim();
  var match = text.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!match) return null;
  var date = new Date(parseInt(match[1], 10), parseInt(match[2], 10) - 1, parseInt(match[3], 10));
  return isNaN(date.getTime()) ? null : date;
}

function checklistOperationalDateAt6_(date) {
  var operationalDate = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  if (date.getHours() < 6) operationalDate.setDate(operationalDate.getDate() - 1);
  return operationalDate;
}

function readChecklistHourMarkersFromFile_(cfg, cutoffDateTime, tz, startDate) {
  var result = { source: getChecklistGroupLabel_(cfg), rows: [], errors: [], mode: 'RAW_MONTH' };
  var seenMarkers = {};
  try {
    var ss = SpreadsheetApp.openById(cfg.ssId);
    var sourceSheet = ss.getSheetByName(cfg.sheetName);
    if (!sourceSheet) throw new Error('Không tìm thấy sheet "' + cfg.sheetName + '"');
    var effectiveStartDate = startDate && !isNaN(startDate.getTime())
      ? new Date(startDate.getFullYear(), startDate.getMonth(), startDate.getDate())
      : new Date(cutoffDateTime.getFullYear(), cutoffDateTime.getMonth(), cutoffDateTime.getDate());
    var plan = getChecklistHourSheetPlan_(ss, cfg, effectiveStartDate, cutoffDateTime);

    function readSheet(ws) {
      var sheetName = typeof ws.getName === 'function' ? ws.getName() : cfg.sheetName;
      var lastRow = ws.getLastRow();
      var lastCol = ws.getLastColumn();
      if (lastRow < 2 || lastCol < 1) return;
      var headers = ws.getRange(1, 1, 1, lastCol).getDisplayValues()[0];
      var resolved = findChecklistHeaderColumns_(headers, cfg, { requireTimestamp: true });
      if (!resolved.valid) {
        result.errors.push('Sheet "' + sheetName + '": ' + resolved.errors.join('; '));
        return;
      }
      var columns = resolved.columns;
      var requiredCols = [columns.timestampCol, columns.colGio, columns.colNgay];
      if (columns.colMaPT !== null) requiredCols.push(columns.colMaPT);
      var maxCol = Math.max.apply(null, requiredCols) + 1;
      var values = ws.getRange(2, 1, lastRow - 1, maxCol).getValues();

      values.forEach(function(row, index) {
        var submittedAt = parseDateSafe(row[columns.timestampCol]);
        if (!submittedAt || isNaN(submittedAt.getTime()) || submittedAt.getTime() > cutoffDateTime.getTime()) return;
        var maPt = cfg.maPtFixed ? normalizeMaPt_(cfg.maPtFixed) : normalizeMaPt_(row[columns.colMaPT]);
        var hourValue = normalizeHourValue_(row[columns.colGio]);
        if (!maPt || isNaN(hourValue) || hourValue <= 0) return;
        var checklistDate = parseDdMmYyyy_(row[columns.colNgay]);
        var markerKey = [submittedAt.getTime(), maPt, hourValue, checklistDate ? dateKey_(checklistDate) : ''].join('|');
        if (seenMarkers[markerKey]) return;
        seenMarkers[markerKey] = true;
        var operationalDate = checklistOperationalDateAt6_(submittedAt);
        result.rows.push({
          maPt: maPt,
          submittedMs: submittedAt.getTime(),
          submittedAt: submittedAt,
          checklistDate: checklistDate || new Date(submittedAt.getFullYear(), submittedAt.getMonth(), submittedAt.getDate()),
          operationalDate: operationalDate,
          operationalDateKey: dateKey_(operationalDate),
          hourValue: hourValue,
          source: getChecklistGroupLabel_(cfg),
          sourceId: cfg.ssId,
          sourceSheetName: sheetName,
          sourceRow: index + 2
        });
      });
    }

    (plan.initial || []).forEach(readSheet);

    // Chỉ lùi thêm tháng cũ khi một PT có mốc trong kỳ nhưng chưa tìm được
    // bất kỳ mốc nào trước 06:00 ngày bắt đầu. Dừng ngay khi đã đủ mốc trước.
    var startBoundary = new Date(effectiveStartDate.getFullYear(), effectiveStartDate.getMonth(), effectiveStartDate.getDate(), 6, 0, 0, 0).getTime();
    function hasUnresolvedPreviousMarker() {
      var currentPts = {};
      var previousPts = {};
      result.rows.forEach(function(marker) {
        if (marker.submittedMs >= startBoundary && marker.submittedMs <= cutoffDateTime.getTime()) currentPts[marker.maPt] = true;
        if (marker.submittedMs < startBoundary) previousPts[marker.maPt] = true;
      });
      return Object.keys(currentPts).some(function(maPt) { return !previousPts[maPt]; });
    }
    for (var olderIndex = 0; olderIndex < (plan.older || []).length && hasUnresolvedPreviousMarker(); olderIndex++) {
      readSheet(plan.older[olderIndex]);
    }
  } catch (error) {
    result.errors.push(error.message || String(error));
  }
  return result;
}

function normalizeChecklistHourReportCutoff_(reportDate, cutoffDateTimeValue, today) {
  today = today || new Date();
  var todayStart = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  var reportBoundary = new Date(reportDate.getFullYear(), reportDate.getMonth(), reportDate.getDate(), 6, 0, 0, 0);
  var nextBoundary = new Date(reportDate.getFullYear(), reportDate.getMonth(), reportDate.getDate() + 1, 6, 0, 0, 0);
  var requestedCutoff = parseChecklistReportDateTime_(cutoffDateTimeValue, false);
  var maximumCutoff = reportDate.getTime() === todayStart.getTime() ? today : nextBoundary;
  var cutoff = requestedCutoff && !isNaN(requestedCutoff.getTime()) ? requestedCutoff : maximumCutoff;
  if (cutoff.getTime() > maximumCutoff.getTime()) cutoff = maximumCutoff;
  if (cutoff.getTime() > nextBoundary.getTime()) cutoff = nextBoundary;
  return cutoff;
}

function loadChecklistHourMarkerSnapshot_(cutoff, tz, options) {
  options = options || {};
  var configResult = getChecklistConfigFromSheet_();
  var configs = configResult.configs || [];
  var markersByPt = {};
  var fileStatus = [];
  configs.forEach(function(cfg) {
    var fileStartedAtMs = Date.now();
    var fastAttempted = false;
    var fastDurationMs = 0;
    var rawDurationMs = 0;
    var fileResult = null;
    if (options.preferFast && options.reportDate) {
      fastAttempted = true;
      var fastStartedAtMs = Date.now();
      var fastResult = readChecklistFastHourMarkersFromState_(cfg, options.reportDate, cutoff, tz);
      fastDurationMs = Date.now() - fastStartedAtMs;
      if (fastResult.fastAvailable) fileResult = fastResult;
    }
    if (!fileResult) {
      var rawStartedAtMs = Date.now();
      fileResult = readChecklistHourMarkersFromFile_(cfg, cutoff, tz, options.startDate || options.reportDate);
      rawDurationMs = Date.now() - rawStartedAtMs;
    }
    (fileResult.rows || []).forEach(function(marker) {
      if (!markersByPt[marker.maPt]) markersByPt[marker.maPt] = [];
      markersByPt[marker.maPt].push(marker);
    });
    fileStatus.push({
      source: fileResult.source,
      success: fileResult.errors.length === 0,
      message: fileResult.errors.join('; '),
      markerCount: fileResult.rows.length,
      mode: fileResult.mode || 'RAW_MONTH',
      fastAttempted: fastAttempted,
      fallbackUsed: fastAttempted && (fileResult.mode || 'RAW_MONTH') !== 'TECHNICAL_STATE',
      fastDurationMs: fastDurationMs,
      rawDurationMs: rawDurationMs,
      durationMs: Date.now() - fileStartedAtMs
    });
  });
  Object.keys(markersByPt).forEach(function(maPt) {
    markersByPt[maPt].sort(function(a, b) {
      if (a.operationalDateKey !== b.operationalDateKey) return a.operationalDateKey.localeCompare(b.operationalDateKey);
      return a.submittedMs - b.submittedMs;
    });
  });
  return { markersByPt: markersByPt, fileStatus: fileStatus, sourceCount: configs.length };
}

function buildChecklistDailyHourReportFromSnapshot_(reportDate, cutoff, snapshot, tz) {
  var reportBoundary = new Date(reportDate.getFullYear(), reportDate.getMonth(), reportDate.getDate(), 6, 0, 0, 0);
  var reportDayStart = new Date(reportDate.getFullYear(), reportDate.getMonth(), reportDate.getDate());
  var markersByPt = snapshot.markersByPt || {};
  var fileStatus = snapshot.fileStatus || [];

  var reportKey = dateKey_(reportDate);
  var rows = [];
  Object.keys(markersByPt).forEach(function(maPt) {
    var markers = markersByPt[maPt];
    var currentMarker = null;
    var beforeSixMarker = null;
    var previousMarker = null;
    markers.forEach(function(marker) {
      if (marker.operationalDateKey === reportKey && marker.submittedMs >= reportBoundary.getTime() && marker.submittedMs <= cutoff.getTime()) {
        if (!currentMarker || marker.submittedMs < currentMarker.submittedMs) currentMarker = marker;
      } else if (marker.submittedMs >= reportDayStart.getTime()
          && marker.submittedMs < reportBoundary.getTime()
          && marker.submittedMs <= cutoff.getTime()) {
        // Khi không có mốc sau 06:00, lấy mốc gần 06:00 nhất trong cùng ngày dương lịch.
        if (!beforeSixMarker || marker.submittedMs > beforeSixMarker.submittedMs) beforeSixMarker = marker;
      }
    });
    var usedBeforeSix = false;
    if (!currentMarker && beforeSixMarker) {
      currentMarker = beforeSixMarker;
      usedBeforeSix = true;
    }
    if (!currentMarker) return;

    // Mốc đầu phải đứng trước mốc cuối. Trong cùng ngày nghiệp vụ, giữ nguyên
    // nguyên tắc lấy mốc đầu tiên sau 06:00; mốc trước 06:00 chỉ là mốc cuối dự phòng.
    markers.forEach(function(marker) {
      if (marker.submittedMs >= currentMarker.submittedMs) return;
      if (marker.operationalDateKey > currentMarker.operationalDateKey) return;
      if (!previousMarker || marker.operationalDateKey > previousMarker.operationalDateKey ||
          (marker.operationalDateKey === previousMarker.operationalDateKey && marker.submittedMs < previousMarker.submittedMs)) {
        previousMarker = marker;
      }
    });

    var hourDifference = null;
    var statusCode = 'MISSING_PREVIOUS';
    var statusLabel = 'Thiếu chỉ số đầu';
    var dayGap = null;
    if (previousMarker) {
      dayGap = Math.max(1, Math.round((startOfDayMs_(currentMarker.operationalDate) - startOfDayMs_(previousMarker.operationalDate)) / 86400000));
      hourDifference = currentMarker.hourValue - previousMarker.hourValue;
      if (hourDifference < 0) {
        statusCode = 'METER_REVIEW';
        statusLabel = 'Cần xác nhận đồng hồ' + (usedBeforeSix ? ' · mốc trước 06:00' : '');
      } else if (hourDifference > CHECKLIST_MAX_HOURS_PER_DAY) {
        statusCode = 'OVER_25';
        statusLabel = 'Cảnh báo trên 25 giờ' + (usedBeforeSix ? ' · mốc trước 06:00' : '');
      } else if (usedBeforeSix) {
        statusCode = 'BEFORE_6_FALLBACK';
        statusLabel = 'Cảnh báo: dùng mốc trước 06:00';
      } else {
        statusCode = dayGap > 1 ? 'OK_PREVIOUS_OLDER' : 'OK';
        statusLabel = dayGap > 1 ? 'Đủ dữ liệu - dùng mốc cũ hơn' : 'Đủ dữ liệu';
      }
    }

    var operatingReportDate = previousMarker ? previousMarker.operationalDate : reportDate;
    rows.push({
      maPt: maPt,
      reportDate: Utilities.formatDate(operatingReportDate, tz, 'dd/MM/yyyy'),
      reportDateKey: dateKey_(operatingReportDate),
      ngayTinhGioHd: previousMarker ? Utilities.formatDate(previousMarker.operationalDate, tz, 'dd/MM/yyyy') : '',
      currentChecklistTime: Utilities.formatDate(currentMarker.submittedAt, tz, 'dd/MM/yyyy HH:mm'),
      currentChecklistDate: Utilities.formatDate(currentMarker.checklistDate, tz, 'dd/MM/yyyy'),
      currentHour: currentMarker.hourValue,
      previousChecklistTime: previousMarker ? Utilities.formatDate(previousMarker.submittedAt, tz, 'dd/MM/yyyy HH:mm') : '',
      previousHour: previousMarker ? previousMarker.hourValue : '',
      operatingHours: hourDifference,
      dayGap: dayGap,
      usedBeforeSix: usedBeforeSix,
      statusCode: statusCode,
      statusLabel: statusLabel,
      source: currentMarker.source
    });
  });

  rows.sort(function(a, b) { return a.maPt.localeCompare(b.maPt); });
  var summary = { total: rows.length, calculated: 0, over25: 0, missingPrevious: 0, meterReview: 0, beforeSixFallback: 0 };
  rows.forEach(function(row) {
    if (row.operatingHours !== null) summary.calculated++;
    if (row.statusCode === 'OVER_25') summary.over25++;
    if (row.statusCode === 'MISSING_PREVIOUS') summary.missingPrevious++;
    if (row.statusCode === 'METER_REVIEW') summary.meterReview++;
    if (row.usedBeforeSix) summary.beforeSixFallback++;
  });

  return {
    reportDate: Utilities.formatDate(reportDate, tz, 'dd/MM/yyyy'),
    cutoff: Utilities.formatDate(cutoff, tz, 'dd/MM/yyyy HH:mm'),
    boundaryHour: '06:00',
    maxHoursPerDay: CHECKLIST_MAX_HOURS_PER_DAY,
    rows: rows,
    summary: summary,
    fileStatus: fileStatus,
    sourceCount: snapshot.sourceCount || 0
  };
}

function getChecklistDailyHourReport(reportDateValue, cutoffDateTimeValue) {
  requireManagerSession_();
  var reportDate = parseChecklistReportDateOnly_(reportDateValue);
  if (!reportDate) throw new Error('Ngày báo cáo không hợp lệ.');
  var today = new Date();
  var todayStart = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  if (reportDate.getTime() > todayStart.getTime()) throw new Error('Không được chọn ngày báo cáo trong tương lai.');
  var cutoff = normalizeChecklistHourReportCutoff_(reportDate, cutoffDateTimeValue, today);
  var tz = Session.getScriptTimeZone();
  var reportCache = CacheService.getScriptCache();
  var reportCacheKey = 'CHECKLIST_DAILY_HOURS_V4_' + dateKey_(reportDate) + '_'
    + Utilities.formatDate(cutoff, tz, 'yyyyMMdd_HHmm');
  try {
    var cachedReport = reportCache.get(reportCacheKey);
    if (cachedReport) return JSON.parse(cachedReport);
  } catch (ignoredCacheRead) {}
  var isCurrentReportDay = reportDate.getTime() === todayStart.getTime();
  var snapshot = loadChecklistHourMarkerSnapshot_(cutoff, tz, {
    reportDate: reportDate,
    startDate: reportDate,
    preferFast: isCurrentReportDay
  });
  var reportResult = buildChecklistDailyHourReportFromSnapshot_(reportDate, cutoff, snapshot, tz);
  try {
    reportCache.put(reportCacheKey, JSON.stringify(reportResult), reportDate.getTime() === todayStart.getTime() ? 60 : 600);
  } catch (ignoredCacheWrite) {}
  return reportResult;
}

function getChecklistPtMasterMap_() {
  var allPt = getCachedSheetData_(SHEET_NAMES.DM_PT) || [];
  var map = {};
  allPt.forEach(function(pt) {
    var item = {
      maPt: normalizeMaPt_(pt.Ma_PT),
      tenPt: String(pt.Ten_PT || '').trim(),
      nhomPt: String(pt.Nhom_PT || '').trim(),
      trangThai: String(pt.Trang_thai || '').trim()
    };
    if (item.maPt) map[item.maPt] = item;
  });
  return map;
}

function getChecklistEligiblePtListOnDate_(date) {
  var ptMasterMap = getChecklistPtMasterMap_();
  var repairingPtSet = getRepairingPtSetOnDate_(date);
  return Object.keys(ptMasterMap).map(function(maPt) {
    return ptMasterMap[maPt];
  }).filter(function(pt) {
    if (!pt.maPt) return false;
    if (pt.trangThai === 'Thanh lý' || pt.trangThai === 'Chuyển đơn vị') return false;
    return !repairingPtSet[pt.maPt];
  });
}

function addChecklistMissingDate_(target, row, dateText) {
  var maPt = normalizeMaPt_(row.maPt);
  if (!maPt) return;
  if (!target[maPt]) {
    target[maPt] = {
      maPt: maPt,
      tenPt: row.tenPt || '',
      nhomPt: row.nhomPt || '',
      trangThai: row.trangThai || '',
      missingDates: []
    };
  }
  if (target[maPt].missingDates.indexOf(dateText) < 0) target[maPt].missingDates.push(dateText);
}

function checklistMissingMapToRows_(map) {
  return Object.keys(map).sort().map(function(maPt) {
    var row = map[maPt];
    row.missingDateText = row.missingDates.join(', ');
    row.missingDayCount = row.missingDates.length;
    return row;
  });
}

function getChecklistDailyHourReportRange(startDateValue, endDateValue, currentCutoffValue) {
  var diagnosticStartedAtMs = Date.now();
  requireManagerSession_();
  var startDate = parseChecklistReportDateOnly_(startDateValue);
  var endDate = parseChecklistReportDateOnly_(endDateValue);
  if (!startDate || !endDate) throw new Error('Khoảng ngày báo cáo giờ hoạt động không hợp lệ.');
  if (endDate.getTime() < startDate.getTime()) throw new Error('Từ ngày không được sau Đến ngày.');
  var today = new Date();
  var todayStart = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  if (endDate.getTime() > todayStart.getTime()) throw new Error('Không được chọn ngày báo cáo trong tương lai.');
  var dayCount = Math.round((endDate.getTime() - startDate.getTime()) / 86400000) + 1;
  if (dayCount > 31) throw new Error('Mỗi lần báo cáo tối đa 31 ngày.');

  var tz = Session.getScriptTimeZone();
  var rows = [];
  var fileStatus = [];
  var missingHourMap = {};
  var ptMasterMap = getChecklistPtMasterMap_();
  var summary = { total: 0, calculated: 0, over25: 0, missingPrevious: 0, meterReview: 0, beforeSixFallback: 0 };
  var endIsCurrentDay = endDate.getTime() === todayStart.getTime();
  var rangeCutoffValue = endIsCurrentDay
    ? currentCutoffValue
    : Utilities.formatDate(new Date(endDate.getFullYear(), endDate.getMonth(), endDate.getDate() + 1, 6, 0), tz, "yyyy-MM-dd'T'HH:mm");
  var rangeCutoff = normalizeChecklistHourReportCutoff_(endDate, rangeCutoffValue, today);
  // Nạp 8 file đúng một lần cho cả khoảng ngày. Các kỳ sau đó chỉ lọc/tính
  // trên snapshot trong bộ nhớ, không mở lại từng file cho mỗi ngày báo cáo.
  var rangeSnapshot = loadChecklistHourMarkerSnapshot_(rangeCutoff, tz, {
    reportDate: dayCount === 1 ? startDate : null,
    startDate: startDate,
    preferFast: dayCount === 1 && startDate.getTime() === todayStart.getTime()
  });
  fileStatus = rangeSnapshot.fileStatus || [];
  for (var dayOffset = 0; dayOffset < dayCount; dayOffset++) {
    var reportDay = new Date(startDate.getFullYear(), startDate.getMonth(), startDate.getDate() + dayOffset);
    var reportDayValue = Utilities.formatDate(reportDay, tz, 'yyyy-MM-dd');
    var isCurrentDay = reportDay.getTime() === todayStart.getTime();
    var cutoffValue = isCurrentDay
      ? currentCutoffValue
      : Utilities.formatDate(new Date(reportDay.getFullYear(), reportDay.getMonth(), reportDay.getDate() + 1, 6, 0), tz, "yyyy-MM-dd'T'HH:mm");
    var dailyCutoff = normalizeChecklistHourReportCutoff_(reportDay, cutoffValue, today);
    var daily = buildChecklistDailyHourReportFromSnapshot_(reportDay, dailyCutoff, rangeSnapshot, tz);
    var validCurrentMarkerSet = {};
    (daily.rows || []).forEach(function(row) {
      var item = Object.assign({}, row);
      item.reportDate = row.reportDate || daily.reportDate;
      item.reportDateKey = row.reportDateKey || reportDayValue;
      // Giữ riêng ngày kết thúc kỳ để đếm đủ số kỳ được chọn. reportDate ở trên
      // là ngày của chỉ số đầu và có thể lùi xa hơn khi thiếu Checklist liền trước.
      item.periodEndDate = daily.reportDate;
      item.periodEndDateKey = reportDayValue;
      var masterPt = ptMasterMap[normalizeMaPt_(row.maPt)];
      item.tenPt = masterPt ? masterPt.tenPt : '';
      item.nhomPt = masterPt && masterPt.nhomPt ? masterPt.nhomPt : (row.source || 'Chưa xác định nhóm');
      rows.push(item);
      validCurrentMarkerSet[normalizeMaPt_(row.maPt)] = true;
    });
    getChecklistEligiblePtListOnDate_(reportDay).forEach(function(pt) {
      if (!validCurrentMarkerSet[pt.maPt]) {
        addChecklistMissingDate_(missingHourMap, pt, Utilities.formatDate(reportDay, tz, 'dd/MM/yyyy'));
      }
    });
    Object.keys(summary).forEach(function(key) { summary[key] += Number((daily.summary || {})[key] || 0); });
  }
  rows.sort(function(a, b) {
    if (a.reportDateKey !== b.reportDateKey) return a.reportDateKey.localeCompare(b.reportDateKey);
    return a.maPt.localeCompare(b.maPt);
  });
  var missingHour = checklistMissingMapToRows_(missingHourMap);
  return {
    startDate: Utilities.formatDate(startDate, tz, 'dd/MM/yyyy'),
    endDate: Utilities.formatDate(endDate, tz, 'dd/MM/yyyy'),
    cutoff: currentCutoffValue || '',
    rows: rows,
    missingHour: missingHour,
    missingHourCount: missingHour.length,
    summary: summary,
    fileStatus: fileStatus,
    dayCount: dayCount,
    maxHoursPerDay: CHECKLIST_MAX_HOURS_PER_DAY,
    diagnostics: {
      flow: 'DAILY_HOURS_REPORT',
      serverMs: Date.now() - diagnosticStartedAtMs,
      fileReadMs: fileStatus.reduce(function(sum, item) { return sum + Number(item.durationMs || 0); }, 0)
    }
  };
}

function getChecklistMissingSummary(startDateValue, endDateValue) {
  requireManagerSession_();
  var startDate = parseChecklistReportDateOnly_(startDateValue);
  var endDate = parseChecklistReportDateOnly_(endDateValue);
  if (!startDate || !endDate) throw new Error('Khoảng ngày kiểm tra dữ liệu thiếu không hợp lệ.');
  if (endDate.getTime() < startDate.getTime()) throw new Error('Từ ngày không được sau Đến ngày.');
  var today = new Date();
  var todayStart = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  if (endDate.getTime() > todayStart.getTime()) throw new Error('Không được chọn ngày trong tương lai.');
  var dayCount = Math.round((endDate.getTime() - startDate.getTime()) / 86400000) + 1;
  if (dayCount > 31) throw new Error('Mỗi lần tổng hợp dữ liệu thiếu tối đa 31 ngày.');

  var tz = Session.getScriptTimeZone();
  var missingChecklistMap = {};
  for (var offset = 0; offset < dayCount; offset++) {
    var day = new Date(startDate.getFullYear(), startDate.getMonth(), startDate.getDate() + offset);
    var dayText = Utilities.formatDate(day, tz, 'dd/MM/yyyy');
    var checklistDetailsResult = getChecklistDetailsOnDate_(day);
    var checklistSet = {};
    Object.keys(checklistDetailsResult.map || {}).forEach(function(maPt) {
      checklistSet[normalizeMaPt_(maPt)] = true;
    });
    getChecklistEligiblePtListOnDate_(day).forEach(function(pt) {
      if (!checklistSet[pt.maPt]) addChecklistMissingDate_(missingChecklistMap, pt, dayText);
    });
  }
  var missingChecklist = checklistMissingMapToRows_(missingChecklistMap);
  return {
    startDate: Utilities.formatDate(startDate, tz, 'dd/MM/yyyy'),
    endDate: Utilities.formatDate(endDate, tz, 'dd/MM/yyyy'),
    missingChecklist: missingChecklist,
    counts: { missingChecklist: missingChecklist.length }
  };
}

function getChecklistEntriesCacheKey_(targetKeys) {
  var uniq = {};
  (targetKeys || []).forEach(function(k) {
    if (k) uniq[String(k).trim()] = true;
  });
  var sortedKeys = Object.keys(uniq).sort();
  return 'CHECKLIST_ENTRIES_V3_' + sortedKeys.join('_');
}

function hydrateChecklistSnapshot_(raw) {
  var snapshot = raw || {};
  var entries = snapshot.entries || {};
  Object.keys(entries).forEach(function(k) {
    var e = entries[k];
    if (!e) return;
    if (!(e.ngay instanceof Date)) e.ngay = parseDateSafe(e.ngay);
    if (e.submittedAt && !(e.submittedAt instanceof Date)) e.submittedAt = parseDateSafe(e.submittedAt);
  });
  return {
    entries: entries,
    fileErrors: snapshot.fileErrors || [],
    dateWarnings: snapshot.dateWarnings || [],
    fileStatus: snapshot.fileStatus || []
  };
}

function getChecklistEntriesForDateKeys_(targetKeys, forceRefresh, onProgress, meterSamples) {
  var keySet = {};
  (targetKeys || []).forEach(function(k) { keySet[k] = true; });

  var cache = CacheService.getScriptCache();
  var cacheKey = getChecklistEntriesCacheKey_(targetKeys);
  if (!forceRefresh) {
    try {
      var cached = cache.get(cacheKey);
      if (cached) {
        return hydrateChecklistSnapshot_(JSON.parse(cached));
      }
    } catch (e) {}
  }

  var allEntries = {};
  var fileErrors = [];
  var dateWarnings = [];
  var fileStatus = [];

  // Đọc config từ CONFIG_CHECKLIST sheet (hoặc fallback CHECKLIST_FILE_CONFIG)
  var configResult = getChecklistConfigFromSheet_();
  var checklistConfigs = configResult.configs || [];
  var todayStart = new Date();
  todayStart = new Date(todayStart.getFullYear(), todayStart.getMonth(), todayStart.getDate());
  var earliestFastKey = dateKey_(new Date(todayStart.getFullYear(), todayStart.getMonth(), todayStart.getDate() - 2));
  var latestFastKey = dateKey_(todayStart);
  var requestedKeys = Object.keys(keySet);
  var canUseFastState = requestedKeys.length > 0 && requestedKeys.every(function(key) {
    return key >= earliestFastKey && key <= latestFastKey;
  });

  checklistConfigs.forEach(function(cfg) {
    var fileStartedAtMs = Date.now();
    if (onProgress) onProgress('start', cfg, fileStatus);
    var startRow = getChecklistReadStartRow_(cfg, targetKeys);
    var read = canUseFastState ? readChecklistFastEntriesFromState_(cfg, requestedKeys) : null;
    // The technical state stores only the highest reading. For an affected
    // source read all shifts, including ones before the incremental cursor.
    var needsRawShifts = read && read.fastAvailable && meterSamples && Object.keys(meterSamples).some(function(key) {
      var day = meterSamples[key];
      return !!read.result[key] || (day.issueSource === cfg.ssId && keySet[day.dateKey]);
    });
    if (!read || !read.fastAvailable || needsRawShifts) {
      read = readChecklistFile_(cfg, needsRawShifts ? 2 : startRow, requestedKeys, meterSamples);
    }

    if (read.errors && read.errors.length > 0) {
      safeLog('Checklist "' + getChecklistGroupLabel_(cfg)
        + '" có lỗi cấu hình/đọc dữ liệu; lưu trong kết quả kỹ thuật, không gửi email riêng: '
        + read.errors.join(' | '));
    }

    fileStatus.push({
      nhom: getChecklistGroupLabel_(cfg),
      loaiFile: getChecklistFileTypeLabel_(cfg),
      ssId: cfg.ssId,
      sheetName: cfg.sheetName,
      startRowUsed: read.startRowUsed || startRow,
      lastRowStored: getChecklistLastRow_(cfg),
      lastRowInFile: read.lastRow || 0,
        readRows: read.readRows || 0,
        technicalStatus: read.technicalStatus || null,
        mode: read.mode || 'RAW_MONTH',
        fastAttempted: canUseFastState,
        fallbackUsed: canUseFastState && (read.mode || 'RAW_MONTH') !== 'TECHNICAL_STATE',
        durationMs: Date.now() - fileStartedAtMs,
        dateWarnings: read.dateWarnings || [],
        errors: read.errors || []
    });
    if (onProgress) onProgress('done', cfg, fileStatus);

    if (read.errors && read.errors.length > 0) {
      fileErrors = fileErrors.concat(read.errors);
    }
    if (read.dateWarnings && read.dateWarnings.length > 0) {
      dateWarnings = dateWarnings.concat(read.dateWarnings.filter(function(item) {
        return item && keySet[item.ngayChecklist];
      }));
    }

    Object.keys(read.result || {}).forEach(function(key) {
      var entry = read.result[key];
      if (!keySet[entry.dateKey]) return;
      if (!allEntries[key] || entry.gio > allEntries[key].gio) {
        allEntries[key] = {
          maPt: entry.maPt,
          ngay: entry.ngay,
          dateKey: entry.dateKey,
          gio: entry.gio,
          submittedAt: entry.submittedAt,
          loaiFile: getChecklistFileTypeLabel_(cfg),
          nhom: getChecklistGroupLabel_(cfg),
          ssId: cfg.ssId,
          sheetName: entry.sourceSheetName || cfg.sheetName,
          sourceRow: entry.sourceRow,
          fastStateValidated: !!entry.fastStateValidated
        };
      }
    });
  });

  var result = { entries: allEntries, fileErrors: fileErrors, dateWarnings: dateWarnings, fileStatus: fileStatus };
  var todayKey = dateKey_(new Date());
  var hasToday = !!keySet[todayKey];
  var ttlSeconds = hasToday ? 60 : 600;
  try {
    cache.put(cacheKey, JSON.stringify(result), ttlSeconds);
  } catch (e) {}
  return result;
}

function getChecklistEntriesForDate_(targetDate) {
  var targetKey = dateKey_(targetDate);
  var snapshot = getChecklistEntriesForDateKeys_([targetKey]);
  return { entries: snapshot.entries, fileErrors: snapshot.fileErrors };
}

function getPtWithChecklistOnDate_(targetDate) {
  var set = {};
  var checklistData = getChecklistEntriesForDate_(targetDate);
  Object.keys(checklistData.entries).forEach(function(key) {
    var maPt = normalizeMaPt_(checklistData.entries[key].maPt);
    if (maPt) set[maPt] = true;
  });
  return { ptSet: set, fileErrors: checklistData.fileErrors };
}

function groupHistoricalChecklistIssues_(issues, scanDateMap) {
  var groups = {};
  var missingSource = [];
  (issues || []).forEach(function(item) {
    var issueDateKey = String(item && item.dateKey || '').trim();
    if (!issueDateKey || (scanDateMap && scanDateMap[issueDateKey])) return;
    var issueSourceId = String(item && item.sourceSsId || '').trim();
    if (!issueSourceId) {
      missingSource.push(item);
      return;
    }
    if (!groups[issueSourceId]) groups[issueSourceId] = { dateKeys: {}, issues: [] };
    groups[issueSourceId].dateKeys[issueDateKey] = true;
    // Khi kiểm tra lại một lỗi cũ phải đọc cả ngày liền trước. Nếu LS_GIO_HD
    // của ngày trước vẫn đang giữ chỉ số ca Ngày thay vì chỉ số lớn nhất ngày,
    // ngày lỗi sẽ tiếp tục bị so sánh với mốc cũ và cảnh báo sai mãi mãi.
    var issueDate = parseDateSafe(issueDateKey);
    if (issueDate && !isNaN(issueDate.getTime())) {
      groups[issueSourceId].dateKeys[dateKey_(new Date(issueDate.getTime() - 86400000))] = true;
    }
    groups[issueSourceId].issues.push(item);
  });
  return { groups: groups, missingSource: missingSource };
}

// ── Hàm chính: Tự động import giờ hoạt động ─────────────────────────
function autoImportHourLogs(e) {
  requireInstalledTriggerEvent_('autoImportHourLogs', e);
  return autoImportHourLogs_();
}

// Ghi tiến độ riêng; không sửa checkpoint hoặc dữ liệu nhập. Chỉ giữ lượt gần nhất.
function saveChecklistImportDiagnostic_(record) {
  try {
    var props = (typeof recoveryProperties_ === 'function' ? recoveryProperties_() : PropertiesService.getScriptProperties());
    var previous = JSON.parse(props.getProperty('AUTO_IMPORT_DIAGNOSTIC_MANIFEST') || 'null');
    var slot = previous && previous.slot === 'A' ? 'B' : 'A';
    var prefix = 'AUTO_IMPORT_DIAGNOSTIC_' + slot + '_';
    var raw = JSON.stringify(record);
    var count = Math.ceil(raw.length / 2000);
    var values = {};
    for (var i = 0; i < count; i++) values[prefix + i] = raw.slice(i * 2000, (i + 1) * 2000);
    props.setProperties(values, false);
    var oldCount = Number(props.getProperty(prefix + 'COUNT') || 0);
    for (var j = count; j < oldCount; j++) props.deleteProperty(prefix + j);
    props.setProperty(prefix + 'COUNT', String(count));
    // Chỉ chuyển sang snapshot mới sau khi ghi đủ các đoạn; lỗi ghi vẫn giữ snapshot cũ.
    props.setProperty('AUTO_IMPORT_DIAGNOSTIC_MANIFEST', JSON.stringify({ slot: slot, count: count }));
  } catch (error) {
    safeLog('Auto Import: Không lưu được chẩn đoán: ' + error.message);
  }
}

function getChecklistImportDiagnostic_() {
  try {
    var props = (typeof recoveryProperties_ === 'function' ? recoveryProperties_() : PropertiesService.getScriptProperties());
    var manifest = JSON.parse(props.getProperty('AUTO_IMPORT_DIAGNOSTIC_MANIFEST') || 'null');
    if (!manifest || (manifest.slot !== 'A' && manifest.slot !== 'B')) return null;
    var count = Number(manifest.count);
    if (!count || count > 100) return null;
    var raw = '';
    for (var i = 0; i < count; i++) raw += props.getProperty('AUTO_IMPORT_DIAGNOSTIC_' + manifest.slot + '_' + i) || '';
    var record = JSON.parse(raw);
    // Không khẳng định timeout nếu không có lỗi từ Google; chỉ nhận diện tiến độ đã cũ.
    record.displayStatus = record.status === 'RUNNING' && Date.now() - Date.parse(record.startedAt) > 7 * 60000
      ? 'INTERRUPTED' : record.status;
    return record;
  } catch (error) { return null; }
}

function autoImportHourLogs_() {
  var diagnosticStartedAtMs = Date.now();
  var lockStartedAtMs = Date.now();
  var lockMs = 0;
  var checklistReadMs = 0;
  var localDataReadMs = 0;
  var validationMs = 0;
  var writeStartedAtMs = 0;
  var writeMs = 0;
  var stateSaveMs = 0;
  var missingCheckMs = 0;
  var notificationMs = 0;
  var lock = LockService.getScriptLock();
  try {
    lock.waitLock(30000); // đợi tối đa 30s
    lockMs = Date.now() - lockStartedAtMs;
  } catch (e) {
    return {
      success: false,
      message: 'Hệ thống đang bận, vui lòng thử lại sau.',
      diagnostics: { flow: 'AUTO_IMPORT', serverMs: Date.now() - diagnosticStartedAtMs, lockMs: Date.now() - lockStartedAtMs }
    };
  }

  var recoveryTracked = false;
  var diagnostic = { startedAt: new Date().toISOString(), status: 'RUNNING', stage: 'Khởi tạo', files: [], timings: {} };
  var progress = function(stage, currentFile, files) {
    diagnostic.stage = stage;
    diagnostic.currentFile = currentFile ? { nhom: getChecklistGroupLabel_(currentFile), ssId: currentFile.ssId, sheetName: currentFile.sheetName } : null;
    if (files) diagnostic.files = files.map(function(f) {
      return { nhom: f.nhom, ssId: f.ssId, sheetName: f.sheetName, mode: f.mode, durationMs: f.durationMs,
        readRows: f.readRows, errors: (f.errors || []).map(function(e) { return String(e).slice(0, 500); }) };
    });
    diagnostic.updatedAt = new Date().toISOString();
    diagnostic.elapsedMs = Date.now() - diagnosticStartedAtMs;
    diagnostic.timings = { lockMs: lockMs, checklistReadMs: checklistReadMs, localDataReadMs: localDataReadMs,
      validationMs: validationMs, writeMs: writeMs, stateSaveMs: stateSaveMs, missingCheckMs: missingCheckMs };
    saveChecklistImportDiagnostic_(diagnostic);
  };
  progress('Khởi tạo');
  try {
    if (typeof beginRecoveryTrackedWrite_ === 'function') recoveryTracked = beginRecoveryTrackedWrite_();
    var tz  = Session.getScriptTimeZone();
    var now = new Date();
    var todayKey = dateKey_(now);
    var yesterday = new Date(now.getTime() - 24 * 60 * 60 * 1000);
    var yesterdayKey = dateKey_(yesterday);
    var props = (typeof recoveryProperties_ === 'function' ? recoveryProperties_() : PropertiesService.getScriptProperties());
    var fileStatus = [];
    var existingOpenHourIssues = getAutoImportOpenHourIssues_();
    var openHourIssueMap = {};
    existingOpenHourIssues.forEach(function(item) {
      var key = autoImportOpenHourIssueKey_(item.maPt, item.dateKey);
      if (key && key.indexOf('|') > 0) openHourIssueMap[key] = item;
    });

    safeLog('autoImportHourLogs: Bắt đầu lúc ' + Utilities.formatDate(now, tz, 'dd/MM/yyyy HH:mm:ss'));

    var allEntries = {};
    var fileErrors = [];
    var detail = {
      importedRows: [],
      updatedRows: [],
      unchangedRows: [],
      warnLowerSameDayRows: [],
      decreasingRows: [],
      excessiveIncreaseRows: [],
      potentialHourMeterReplaced: [],
      invalidMaPtRows: [],
      missingPtList: { normal: [], warning: [], error: [], suspended: [] },
      dateWarnings: [],
      fileErrors: [],
      writeErrors: [],
      openHourIssues: []
    };

    var targetDateMap = {};
    var regularScanDateMap = {};
    targetDateMap[yesterdayKey] = true;
    targetDateMap[todayKey] = true;
    regularScanDateMap[yesterdayKey] = true;
    regularScanDateMap[todayKey] = true;
    existingOpenHourIssues.forEach(function(item) { if (item && item.dateKey) targetDateMap[item.dateKey] = true; });
    // Lần nâng cấp đầu tiên quét thêm 7 ngày gần nhất để khôi phục các lỗi cũ
    // từng bị mất khỏi báo cáo do kết quả lần chạy sau ghi đè.
    if (props.getProperty(AUTO_IMPORT_OPEN_HOUR_ISSUES_BOOTSTRAP_KEY) !== '1') {
      for (var bootstrapOffset = 2; bootstrapOffset <= 7; bootstrapOffset++) {
        var bootstrapKey = dateKey_(new Date(now.getTime() - bootstrapOffset * 86400000));
        targetDateMap[bootstrapKey] = true;
        regularScanDateMap[bootstrapKey] = true;
      }
    }
    // Auto Import phải đọc lại nguồn thật để nhận ngay dòng Checklist vừa sửa,
    // không giữ kết quả cache tối đa 10 phút của các báo cáo chỉ đọc.
    var scanDateMap = {};
    Object.keys(regularScanDateMap).forEach(function(key) {
      scanDateMap[key] = true;
      var currentDate = parseDateSafe(key);
      if (currentDate && !isNaN(currentDate.getTime())) {
        var previousDateKey = dateKey_(new Date(currentDate.getTime() - 86400000));
        scanDateMap[previousDateKey] = true;
        // Ngày phụ thuộc không chỉ được đọc để tham khảo mà phải được xử lý
        // trước, nhờ đó LS_GIO_HD luôn được nâng lên chỉ số lớn nhất trong ngày.
        targetDateMap[previousDateKey] = true;
      }
    });
    progress('Đọc dữ liệu LS_GIO_HD', null, fileStatus);
    var localDataReadStartedAtMs = Date.now();
    var mainLogsRaw = getSheetDataOptimized_(SHEET_NAMES.LS_GIO_HD) || [];
    var archiveLogsRaw = [];
    try {
      var prevYear = new Date().getFullYear() - 1;
      var prevArchiveName = SHEET_NAMES.LS_GIO_HD + '_' + prevYear;
      archiveLogsRaw = getCachedSheetData_(prevArchiveName) || [];
    } catch (e) {
      safeLog('autoImportHourLogs: Không tìm thấy archive năm trước hoặc lỗi đọc archive: ' + e.message);
    }

    var logsByPt = buildWorkingHourLogs_(mainLogsRaw, archiveLogsRaw);
    var dmPt = getCachedSheetData_(SHEET_NAMES.DM_PT) || [];
    var validPtSet = {};
    dmPt.forEach(function(pt) {
      var mp = normalizeMaPt_(pt.Ma_PT);
      if (mp) validPtSet[mp] = true;
    });
    localDataReadMs = Date.now() - localDataReadStartedAtMs;

    var meterSamples = {};
    Object.keys(logsByPt).forEach(function(maPt) {
      logsByPt[maPt].forEach(function(log) {
        if (isChecklistMeterChangeLog_(log)) meterSamples[maPt + '_' + log.dateKey] = {dateKey: log.dateKey, samples: []};
      });
    });
    existingOpenHourIssues.forEach(function(issue) {
      var day = meterSamples[normalizeMaPt_(issue.maPt) + '_' + issue.dateKey];
      if (day) day.issueSource = issue.sourceSsId;
    });
    var checklistReadStartedAtMs = Date.now();
    progress('Đọc Checklist');
    var checklistSnapshot = getChecklistEntriesForDateKeys_(Object.keys(scanDateMap).sort(), true, function(event, cfg, files) {
      progress(event === 'start' ? 'Đang đọc file Checklist' : 'Đã đọc file Checklist', event === 'start' ? cfg : null, files);
    }, meterSamples);
    checklistReadMs = Date.now() - checklistReadStartedAtMs;
    allEntries = checklistSnapshot.entries || {};
    fileErrors = checklistSnapshot.fileErrors || [];
    fileStatus = checklistSnapshot.fileStatus || [];
    detail.dateWarnings = checklistSnapshot.dateWarnings || [];
    detail.fileErrors = fileErrors.slice();

    // Lỗi giờ lịch sử không được kéo toàn bộ 8 file về chế độ đọc sheet tháng.
    // Chỉ đọc lại đúng file và đúng tháng chứa lỗi để phát hiện dòng đã sửa,
    // sau đó vẫn dùng cơ chế Mã PT + ngày hiện có để đóng lỗi cũ an toàn.
    var historicalIssuePlan = groupHistoricalChecklistIssues_(existingOpenHourIssues, scanDateMap);
    var historicalIssueGroups = historicalIssuePlan.groups;
    historicalIssuePlan.missingSource.forEach(function(item) {
      fileErrors.push('Lỗi giờ lịch sử ' + String(item && item.maPt || '') + ' ngày ' + String(item && item.dateKey || '') + ' thiếu ID file nguồn để đối chiếu.');
    });

    if (Object.keys(historicalIssueGroups).length > 0) {
      var checklistConfigsForIssues = (getChecklistConfigFromSheet_().configs || []);
      var configBySourceId = {};
      checklistConfigsForIssues.forEach(function(cfg) { configBySourceId[String(cfg.ssId || '').trim()] = cfg; });
      Object.keys(historicalIssueGroups).forEach(function(sourceId) {
        var issueGroup = historicalIssueGroups[sourceId];
        var cfg = configBySourceId[sourceId];
        if (!cfg) {
          fileErrors.push('Không tìm thấy cấu hình file Checklist cho lỗi giờ lịch sử: ' + sourceId + '.');
          return;
        }
        var issueReadStartedAtMs = Date.now();
        progress('Đọc lại Checklist có lỗi lịch sử', cfg, fileStatus);
        var issueDateKeys = Object.keys(issueGroup.dateKeys).sort();
        issueDateKeys.forEach(function(dateKey) { targetDateMap[dateKey] = true; });
        var issueRead = readChecklistFile_(cfg, 2, issueDateKeys, meterSamples);
        var issueDurationMs = Date.now() - issueReadStartedAtMs;
        fileStatus.push({
          nhom: getChecklistGroupLabel_(cfg),
          loaiFile: getChecklistFileTypeLabel_(cfg),
          ssId: cfg.ssId,
          sheetName: cfg.sheetName,
          startRowUsed: 2,
          lastRowStored: getChecklistLastRow_(cfg),
          lastRowInFile: issueRead.lastRow || 0,
          readRows: issueRead.readRows || 0,
          technicalStatus: issueRead.technicalStatus || null,
          mode: 'RAW_ISSUE_RECHECK',
          fastAttempted: false,
          fallbackUsed: false,
          durationMs: issueDurationMs,
          dateWarnings: issueRead.dateWarnings || [],
          errors: issueRead.errors || []
        });
        progress('Đã đọc Checklist có lỗi lịch sử', null, fileStatus);
        if (issueRead.errors && issueRead.errors.length > 0) fileErrors = fileErrors.concat(issueRead.errors);
        if (issueRead.dateWarnings && issueRead.dateWarnings.length > 0) {
          detail.dateWarnings = detail.dateWarnings.concat(issueRead.dateWarnings.filter(function(item) {
            return item && issueGroup.dateKeys[item.ngayChecklist];
          }));
        }
        Object.keys(issueRead.result || {}).forEach(function(key) {
          var entry = issueRead.result[key];
          if (!entry || !issueGroup.dateKeys[entry.dateKey]) return;
          if (!allEntries[key] || entry.gio > allEntries[key].gio) {
            allEntries[key] = {
              maPt: entry.maPt,
              ngay: entry.ngay,
              dateKey: entry.dateKey,
              gio: entry.gio,
              submittedAt: entry.submittedAt,
              loaiFile: getChecklistFileTypeLabel_(cfg),
              nhom: getChecklistGroupLabel_(cfg),
              ssId: cfg.ssId,
              sheetName: entry.sourceSheetName || cfg.sheetName,
              sourceRow: entry.sourceRow,
              fastStateValidated: false
            };
          }
        });
      });
      detail.fileErrors = fileErrors.slice();
    }

    var scannedEntries = Object.keys(allEntries).map(function(key) {
      return allEntries[key];
    });
    var candidateEntries = scannedEntries.filter(function(entry) { return !!targetDateMap[entry.dateKey]; });

    candidateEntries.sort(function(a, b) {
      var dayDiff = startOfDayMs_(a.ngay) - startOfDayMs_(b.ngay);
      if (dayDiff !== 0) return dayDiff;
      return normalizeMaPt_(a.maPt).localeCompare(normalizeMaPt_(b.maPt));
    });

    safeLog('autoImportHourLogs: Đọc xong checklist của các ngày cần kiểm tra, tổng ' + candidateEntries.length + ' cặp PT-ngày.');

    var rowsToInsert = [];
    var rowsToUpdate = [];
    var pendingMeterConfirmations = [];
    var imported = 0;
    var updated = 0;
    var resolvedHourIssueKeys = {};
    var insertedHourIssueKeys = {};
    var updatedHourIssueKeys = {};

    function resolveOpenHourIssue_(maPt, dateKey) {
      var key = autoImportOpenHourIssueKey_(maPt, dateKey);
      if (key) resolvedHourIssueKeys[key] = true;
    }

    function upsertOpenHourIssue_(entry, issueType, issueLabel, values) {
      var key = autoImportOpenHourIssueKey_(entry.maPt, entry.dateKey || dateKey_(entry.ngay));
      var current = openHourIssueMap[key] || {};
      delete resolvedHourIssueKeys[key];
      openHourIssueMap[key] = Object.assign({}, current, values || {}, {
        key: key,
        maPt: normalizeMaPt_(entry.maPt),
        dateKey: entry.dateKey || dateKey_(entry.ngay),
        ngay: Utilities.formatDate(entry.ngay, tz, 'dd/MM/yyyy'),
        type: issueType,
        label: issueLabel,
        chiSoChecklist: entry.gio,
        sourceSsId: entry.ssId || current.sourceSsId || '',
        sourceSheetName: entry.sheetName || current.sourceSheetName || '',
        sourceRow: entry.sourceRow || current.sourceRow || '',
        firstDetectedAt: current.firstDetectedAt || new Date().toISOString(),
        lastSeenAt: new Date().toISOString()
      });
    }

    // Khi toàn bộ file đã đọc thành công mà Mã PT + ngày cũ không còn
    // trong nguồn, dòng Checklist đã được sửa/xóa. Đóng lỗi cũ thay vì
    // giữ vĩnh viễn theo Mã PT cũ (ví dụ KM301 đổi thành TCM25).
    findStaleAutoImportOpenHourIssueKeys_(existingOpenHourIssues, candidateEntries, fileErrors).forEach(function(issueKey) {
      resolvedHourIssueKeys[issueKey] = true;
    });

    progress('Đối chiếu và kiểm tra chỉ số');
    var validationStartedAtMs = Date.now();
    candidateEntries.forEach(function(entry) {
      var maPt = normalizeMaPt_(entry.maPt);
      var dayMs = startOfDayMs_(entry.ngay);
      var ngayDisplay = Utilities.formatDate(entry.ngay, tz, 'dd/MM/yyyy');

      if (!validPtSet[maPt]) {
        detail.invalidMaPtRows.push({
          maPt: maPt,
          ngay: ngayDisplay,
          chiSoChecklist: entry.gio,
          loaiFile: entry.loaiFile
        });
        return;
      }

      var sameDayLog = findBestSameDayLog_(logsByPt, maPt, dayMs);
      var changeDay = sameDayLog && meterChangeOnWorkingDay_(logsByPt[maPt], dayMs);
      var prevLog = findPreviousLogBeforeDay_(logsByPt, maPt, dayMs);
      var nextLog = findNextLogAfterDay_(logsByPt, maPt, dayMs);
      if (changeDay) {
        var day = meterSamples[maPt + '_' + entry.dateKey];
        var conflict = conflictingChecklistMeterSample_(changeDay, day && day.samples.length ? day.samples : [entry], nextLog);
        if (conflict) {
          upsertOpenHourIssue_(Object.assign({}, entry, conflict), 'METER_CHANGE_DAY', 'Đối chiếu chỉ số ngày thay đồng hồ', {
            chiSoSheet: changeDay.closing.chiSo
          });
          return;
        }
        // A partial re-read is not proof that a previously reported shift was corrected.
        var priorIssue = openHourIssueMap[autoImportOpenHourIssueKey_(maPt, entry.dateKey)];
        if (priorIssue && fileStatus.some(function(file) {
          return file.errors && file.errors.length && (file.ssId === priorIssue.sourceSsId || file.ssId === entry.ssId);
        })) return;
      }

      if (sameDayLog) {
        if (changeDay || entry.gio === sameDayLog.chiSo) {
          resolveOpenHourIssue_(maPt, entry.dateKey || dateKey_(entry.ngay));
          detail.unchangedRows.push({
            maPt: maPt,
            ngay: ngayDisplay,
            chiSo: entry.gio
          });
          return;
        }

        if (prevLog && entry.gio < prevLog.chiSo) {
          var sameDayDecreasing = {
            maPt: maPt,
            ngay: ngayDisplay,
            chiSoChecklist: entry.gio,
            chiSoTruoc: prevLog.chiSo,
            ngayChiSoTruoc: Utilities.formatDate(prevLog.ngay, tz, 'dd/MM/yyyy')
          };
          detail.decreasingRows.push(sameDayDecreasing);
          upsertOpenHourIssue_(entry, 'DECREASING', 'Chỉ số giảm bất thường', sameDayDecreasing);
          return;
        }

        var sameDayPreviousChecklist = findChecklistEntryMatchingPreviousLog_(scannedEntries, maPt, prevLog);
        var sameDayLimitCheck = validateChecklistHourIncreaseByDayLimit_(
          maPt, entry.ngay, entry.gio, prevLog, entry.submittedAt,
          sameDayPreviousChecklist && sameDayPreviousChecklist.submittedAt
        );
        if (!sameDayLimitCheck.valid) {
          var sameDayExcessive = {
            maPt: maPt,
            ngay: ngayDisplay,
            chiSoChecklist: entry.gio,
            chiSoTruoc: sameDayLimitCheck.previousHour,
            ngayChiSoTruoc: Utilities.formatDate(sameDayLimitCheck.previousDate, tz, 'dd/MM/yyyy'),
            soNgayChenhLech: sameDayLimitCheck.dayDiff,
            gioToiDa: sameDayLimitCheck.maxAllowed
          };
          detail.excessiveIncreaseRows.push(sameDayExcessive);
          upsertOpenHourIssue_(entry, 'EXCESSIVE_INCREASE', 'Tăng vượt giới hạn giờ/ngày', sameDayExcessive);
          return;
        }

        var nextLimitCheck = validateChecklistHourAgainstNextLog_(entry.gio, nextLog);
        if (!nextLimitCheck.valid) {
          var nextConflict = {
            maPt: maPt,
            ngay: ngayDisplay,
            chiSoChecklist: entry.gio,
            chiSoTiepTheo: nextLimitCheck.nextHour,
            ngayChiSoTiepTheo: Utilities.formatDate(nextLimitCheck.nextDate, tz, 'dd/MM/yyyy'),
            phatHien: 'Xung đột với chỉ số ngày sau'
          };
          detail.decreasingRows.push(nextConflict);
          upsertOpenHourIssue_(entry, 'NEXT_LOG_CONFLICT', 'Xung đột với chỉ số ngày sau', nextConflict);
          return;
        }

        if (sameDayLog.source === 'main' && sameDayLog.rowNumber) {
          rowsToUpdate.push({
            maLsGh: sameDayLog.maLsGh,
            rowNumber: sameDayLog.rowNumber,
            ngayGhiNhan: entry.ngay,
            chiSoMoi: entry.gio,
            loaiGhiNhan: 'Cập nhật giờ HD định kỳ',
            chiSoCu: '',
            nguoiGhiNhanCu: sameDayLog.nguoiGhiNhan || ''
          });
          updatedHourIssueKeys[autoImportOpenHourIssueKey_(maPt, entry.dateKey || dateKey_(entry.ngay))] = true;

          detail.updatedRows.push({
            maPt: maPt,
            ngay: ngayDisplay,
            chiSoCu: sameDayLog.chiSo,
            chiSoMoi: entry.gio
          });

          upsertWorkingLog_(logsByPt, {
            maLsGh: sameDayLog.maLsGh,
            maPt: maPt,
            ngay: entry.ngay,
            dateKey: entry.dateKey,
            ngayMs: entry.ngay.getTime(),
            dayMs: dayMs,
            chiSo: entry.gio,
            rowNumber: sameDayLog.rowNumber,
            source: 'main'
          });
        } else {
          detail.writeErrors.push('Không thể cập nhật bản ghi cùng ngày của PT ' + maPt + ' ngày ' + ngayDisplay + ' vì không tìm được dòng trên sheet chính.');
        }
        return;
      }

      if (prevLog && entry.gio < prevLog.chiSo) {
        // Giảm chỉ số: phân biệt THAY ĐỒ vs NHẬP SAI
        var analysis = analyzeHourMeterChange_(prevLog.chiSo, entry.gio);
        if (isChecklistHourMeterResetCandidate_(prevLog.chiSo, entry.gio)) {
          // THAY ĐỒ theo ngưỡng dùng chung.
          detail.potentialHourMeterReplaced.push({
            maPt: maPt,
            ngay: ngayDisplay,
            chiSoMoi: entry.gio,
            chiSoCu: prevLog.chiSo,
            ngayChiSoCu: Utilities.formatDate(prevLog.ngay, tz, 'dd/MM/yyyy'),
            giamAmount: analysis.amount,
            giamRatio: (analysis.ratio * 100).toFixed(1) + '%',
            type: 'decrease',
            phatHien: 'Khả năng thay đồng hồ (Reset)'
          });
          var decreasePending = {
            maPt: maPt,
            dateKey: entry.dateKey || dateKey_(entry.ngay),
            ngay: ngayDisplay,
            chiSoMoi: entry.gio,
            chiSoCu: prevLog.chiSo,
            ngayChiSoCu: Utilities.formatDate(prevLog.ngay, tz, 'dd/MM/yyyy'),
            loaiBienDong: 'RESET_GIAM',
            giamRatio: (analysis.ratio * 100).toFixed(1) + '%',
            sourceLabel: entry.nhom || entry.loaiFile || '',
            detectedAt: new Date().toISOString()
          };
          decreasePending.key = checklistMeterConfirmationKey_(decreasePending);
          pendingMeterConfirmations.push(decreasePending);
          detail.potentialHourMeterReplaced[detail.potentialHourMeterReplaced.length - 1].key = decreasePending.key;
          detail.potentialHourMeterReplaced[detail.potentialHourMeterReplaced.length - 1].trangThaiXacNhan = 'Chờ xác nhận';
          return;
        } else {
          // Không đủ ngưỡng thay đồng hồ: xử lý như Checklist thấp.
          var decreasingIssue = {
            maPt: maPt,
            ngay: ngayDisplay,
            chiSoChecklist: entry.gio,
            chiSoTruoc: prevLog.chiSo,
            ngayChiSoTruoc: Utilities.formatDate(prevLog.ngay, tz, 'dd/MM/yyyy'),
            giamAmount: analysis.amount,
            giamRatio: (analysis.ratio * 100).toFixed(1) + '%',
            phatHien: 'Checklist thấp'
          };
          detail.decreasingRows.push(decreasingIssue);
          upsertOpenHourIssue_(entry, 'LOW_CHECKLIST', 'Checklist thấp', decreasingIssue);
          return;  // SKIP
        }
      }

      var insertPreviousChecklist = findChecklistEntryMatchingPreviousLog_(scannedEntries, maPt, prevLog);
      var insertLimitCheck = validateChecklistHourIncreaseByDayLimit_(
        maPt, entry.ngay, entry.gio, prevLog, entry.submittedAt,
        insertPreviousChecklist && insertPreviousChecklist.submittedAt
      );
      if (!insertLimitCheck.valid) {
        // Tăng vượt giới hạn chỉ là dữ liệu bất thường, không tự suy luận thay đồng hồ.
        var excessiveIssue = {
          maPt: maPt,
          ngay: ngayDisplay,
          chiSoChecklist: entry.gio,
          chiSoTruoc: insertLimitCheck.previousHour,
          ngayChiSoTruoc: Utilities.formatDate(insertLimitCheck.previousDate, tz, 'dd/MM/yyyy'),
          soNgayChenhLech: insertLimitCheck.dayDiff,
          gioToiDa: insertLimitCheck.maxAllowed
        };
        detail.excessiveIncreaseRows.push(excessiveIssue);
        upsertOpenHourIssue_(entry, 'EXCESSIVE_INCREASE', 'Tăng vượt giới hạn giờ/ngày', excessiveIssue);
        return;  // SKIP
      }

      rowsToInsert.push(entry);
      insertedHourIssueKeys[autoImportOpenHourIssueKey_(maPt, entry.dateKey || dateKey_(entry.ngay))] = true;
      detail.importedRows.push({
        maPt: maPt,
        ngay: ngayDisplay,
        chiSoMoi: entry.gio
      });

      upsertWorkingLog_(logsByPt, {
        maLsGh: '',
        maPt: maPt,
        ngay: entry.ngay,
        dateKey: entry.dateKey,
        ngayMs: entry.ngay.getTime(),
        dayMs: dayMs,
        chiSo: entry.gio,
        rowNumber: null,
        source: 'synthetic'
      });
    });

    safeLog('autoImportHourLogs: Cần thêm ' + rowsToInsert.length + ' rows, cập nhật ' + rowsToUpdate.length + ' rows.');

    if (pendingMeterConfirmations.length > 0) {
      mergeChecklistMeterConfirmations_(pendingMeterConfirmations, mainLogsRaw);
    }
    validationMs = Date.now() - validationStartedAtMs;

    progress('Ghi LS_GIO_HD', null, fileStatus);
    var writeErrors = [];
    writeStartedAtMs = Date.now();
    var logSheet = SpreadsheetApp.openById(SPREADSHEET_ID).getSheetByName(SHEET_NAMES.LS_GIO_HD);
    var headers = getSheetHeaders_(SHEET_NAMES.LS_GIO_HD);
    var headerIndex = {};
    headers.forEach(function(h, i) { headerIndex[h] = i; });

    if (rowsToUpdate.length > 0) {
      try {
        // Gộp theo rowNumber để tránh ghi lặp nếu có trùng row.
        var rowUpdateMap = {};
        rowsToUpdate.forEach(function(change) {
          if (change && change.rowNumber) rowUpdateMap[change.rowNumber] = change;
        });
        var updateRows = Object.keys(rowUpdateMap).map(function(k) { return parseInt(k, 10); })
          .filter(function(n) { return !isNaN(n); })
          .sort(function(a, b) { return a - b; });

        if (updateRows.length > 0) {
          var minRow = updateRows[0];
          var maxRow = updateRows[updateRows.length - 1];
          var numRowsToPatch = maxRow - minRow + 1;
          var maLsGhIndex = headerIndex.Ma_LSGH;
          if (maLsGhIndex === undefined || maLsGhIndex === -1) {
            throw new Error('Sheet LS_GIO_HD thiếu cột Ma_LSGH để đối chiếu bản ghi.');
          }
          var currentKeys = logSheet.getRange(minRow, maLsGhIndex + 1, numRowsToPatch, 1).getValues();
          updateRows.forEach(function(rowNumber) {
            var expectedKey = String(rowUpdateMap[rowNumber].maLsGh || '').trim();
            var actualKey = String(currentKeys[rowNumber - minRow][0] || '').trim();
            if (!expectedKey || actualKey !== expectedKey) {
              throw new Error('Dữ liệu LS_GIO_HD đã thay đổi vị trí tại dòng ' + rowNumber + '. Không cập nhật để tránh nhầm bản ghi.');
            }
          });

          var colPatches = [
            { key: 'Ngay_Ghi_Nhan', getValue: function(change) { return change.ngayGhiNhan; } },
            { key: 'Chi_So_Moi', getValue: function(change) { return change.chiSoMoi; } },
            { key: 'Loai_Ghi_Nhan', getValue: function(change) { return change.loaiGhiNhan; } },
            { key: 'Chi_So_Cu', getValue: function() { return ''; } },
            { key: 'Nguoi_Ghi_Nhan_Ref', getValue: function() { return 'AUTO_Checklist'; } }
          ];

          colPatches.forEach(function(patch) {
            var colIndex = headerIndex[patch.key];
            if (colIndex === undefined || colIndex === -1) return;
            var range = logSheet.getRange(minRow, colIndex + 1, numRowsToPatch, 1);
            var values = range.getValues();
            updateRows.forEach(function(rowNumber) {
              var offset = rowNumber - minRow;
              values[offset][0] = patch.getValue(rowUpdateMap[rowNumber]);
            });
            range.setValues(values);
          });
        }

        updated = updateRows.length;
        if (updated > 0) {
          var auditDetails = updateRows.map(function(rowNumber) {
            var change = rowUpdateMap[rowNumber];
            return change.maLsGh + ': ' + change.chiSoCu + ' -> ' + change.chiSoMoi
              + (change.nguoiGhiNhanCu ? ' (trước: ' + change.nguoiGhiNhanCu + ')' : '');
          }).join('; ');
          logAuditActionToSheet_('UPDATE', SHEET_NAMES.LS_GIO_HD, 'AUTO_CHECKLIST_SYNC',
            'Đồng bộ Checklist ' + updated + ' dòng; ' + auditDetails);
        }
      } catch (e) {
        writeErrors.push('Lỗi cập nhật batch: ' + e.message);
      }
    }

    if (rowsToInsert.length > 0) {
      try {
        var dateStr = Utilities.formatDate(now, tz, 'yyMMdd');
        var fullPrefix = 'AC' + dateStr;
        var maxSeq = findMaxSequenceForDay(SHEET_NAMES.LS_GIO_HD, 'Ma_LSGH', fullPrefix, 3);
        var seq = maxSeq;
        var lastRow = logSheet.getLastRow();
        var startStt = lastRow > 3 ? lastRow - 2 + 1 : 1;
        var rowsValues = [];

        rowsToInsert.forEach(function(entry, idx) {
          seq++;
          var maLsgh = fullPrefix + '-' + String(seq).padStart(3, '0');
          var newRow = new Array(headers.length).fill('');
          if (headerIndex.STT !== undefined) newRow[headerIndex.STT] = startStt + idx;
          if (headerIndex.Ma_LSGH !== undefined) newRow[headerIndex.Ma_LSGH] = maLsgh;
          if (headerIndex.Ma_PT_Ref !== undefined) newRow[headerIndex.Ma_PT_Ref] = formatAsText(entry.maPt);
          if (headerIndex.Ngay_Ghi_Nhan !== undefined) newRow[headerIndex.Ngay_Ghi_Nhan] = entry.ngay;
          if (headerIndex.Chi_So_Moi !== undefined) newRow[headerIndex.Chi_So_Moi] = entry.gio;
          if (headerIndex.Loai_Ghi_Nhan !== undefined) newRow[headerIndex.Loai_Ghi_Nhan] = 'Cập nhật giờ HD định kỳ';
          if (headerIndex.Chi_So_Cu !== undefined) newRow[headerIndex.Chi_So_Cu] = '';
          if (headerIndex.Nguoi_Ghi_Nhan_Ref !== undefined) newRow[headerIndex.Nguoi_Ghi_Nhan_Ref] = 'AUTO_Checklist';
          rowsValues.push(newRow);
        });

        logSheet.getRange(lastRow + 1, 1, rowsValues.length, headers.length).setValues(rowsValues);
        imported = rowsValues.length;
      } catch (e) {
        writeErrors.push('Lỗi ghi batch: ' + e.message);
      }
    }
    writeMs = Date.now() - writeStartedAtMs;

    progress('Lưu trạng thái nhập');
    var stateSaveStartedAtMs = Date.now();
    detail.writeErrors = detail.writeErrors.concat(writeErrors);

    if (rowsToInsert.length === imported) {
      Object.keys(insertedHourIssueKeys).forEach(function(key) { resolvedHourIssueKeys[key] = true; });
    }
    if (rowsToUpdate.length === updated) {
      Object.keys(updatedHourIssueKeys).forEach(function(key) { resolvedHourIssueKeys[key] = true; });
    }
    Object.keys(resolvedHourIssueKeys).forEach(function(key) { delete openHourIssueMap[key]; });
    detail.openHourIssues = Object.keys(openHourIssueMap).map(function(key) { return openHourIssueMap[key]; }).sort(function(a, b) {
      return String(a.dateKey || '').localeCompare(String(b.dateKey || '')) || String(a.maPt || '').localeCompare(String(b.maPt || ''));
    });
    saveAutoImportOpenHourIssues_(detail.openHourIssues);
    if (fileErrors.length === 0) props.setProperty(AUTO_IMPORT_OPEN_HOUR_ISSUES_BOOTSTRAP_KEY, '1');

    if (rowsToUpdate.length > 0 || rowsToInsert.length > 0) {
      clearShortTermCacheForSheet_(SHEET_NAMES.LS_GIO_HD);
      clearExecCache(SHEET_NAMES.LS_GIO_HD);
    }

    if (writeErrors.length === 0) {
      fileStatus.forEach(function(item) {
        if (item.lastRowInFile && item.lastRowInFile >= 2) {
          setChecklistLastRow_({ ssId: item.ssId }, item.lastRowInFile);
        }
      });
    }
    stateSaveMs += Date.now() - stateSaveStartedAtMs;

    progress('Kiểm tra PT thiếu giờ hoạt động');
    var missingCheckStartedAtMs = Date.now();
    var missingPtResult = checkMissingHourLogs_(now, allEntries, tz);
    missingCheckMs = Date.now() - missingCheckStartedAtMs;
    detail.missingPtList = missingPtResult;

    // Các lỗi/cảnh báo Auto Import vẫn được lưu đầy đủ trong kết quả kỹ thuật
    // và giao diện quản lý. Theo cấu hình vận hành đã chốt, luồng Auto Import
    // không gửi email riêng; email duy nhất là báo cáo tổng hợp quanh 08:00.
    notificationMs = 0;

    stateSaveStartedAtMs = Date.now();
    try {
      props.setProperty(AUTO_IMPORT_LAST_RUN_KEY, new Date().toISOString());
      props.setProperty(AUTO_IMPORT_LAST_RESULT_KEY, JSON.stringify({
        imported: imported,
        updated: updated,
        fileErrors: fileErrors,
        dateWarnings: detail.dateWarnings,
        totalEntries: candidateEntries.length,
        targetWindowEntries: candidateEntries.length,
        unchanged: detail.unchangedRows.length,
        warnLowerSameDay: detail.warnLowerSameDayRows.length,
        openHourIssues: detail.openHourIssues,
        skippedDecreasing: detail.decreasingRows,
        excessiveIncreaseRows: detail.excessiveIncreaseRows,
        skippedDuplicate: detail.unchangedRows.length,
        invalidMaPt: detail.invalidMaPtRows,
        missingPtResult: detail.missingPtList,
        writeErrors: detail.writeErrors,
        detail: detail
      }));
      props.setProperty(AUTO_IMPORT_FILE_STATUS_KEY, JSON.stringify(fileStatus));
    } catch (e) {
      safeLog('autoImportHourLogs: Lỗi lưu trạng thái: ' + e.message);
      diagnostic.stateError = 'Không lưu được kết quả cuối lượt: ' + String(e.message).slice(0, 500);
    }
    stateSaveMs += Date.now() - stateSaveStartedAtMs;

    var serverMs = Date.now() - diagnosticStartedAtMs;
    var totalFileReadMs = fileStatus.reduce(function(sum, item) { return sum + Number(item.durationMs || 0); }, 0);
    var accountedMs = lockMs + totalFileReadMs + localDataReadMs + validationMs + writeMs
      + stateSaveMs + missingCheckMs + notificationMs;

    diagnostic.status = fileErrors.length || detail.writeErrors.length || diagnostic.stateError ? 'COMPLETED_WITH_ERRORS' : 'COMPLETED';
    diagnostic.errors = fileErrors.concat(detail.writeErrors, diagnostic.stateError ? [diagnostic.stateError] : []).map(function(e) { return String(e).slice(0, 500); });
    diagnostic.result = { imported: imported, updated: updated, openHourIssues: detail.openHourIssues.length };
    diagnostic.finishedAt = new Date().toISOString();
    progress('Hoàn thành', null, fileStatus);
    return {
      success: true,
      imported: imported,
      updated: updated,
      fileErrors: fileErrors.length,
      missingPt: (detail.missingPtList.normal.length + detail.missingPtList.warning.length + detail.missingPtList.error.length),
      potentialMeterReplaced: detail.potentialHourMeterReplaced.length,
      decreasing: detail.decreasingRows.length,
      warnLowerSameDay: detail.warnLowerSameDayRows.length,
      excessiveIncrease: detail.excessiveIncreaseRows.length,
      openHourIssues: detail.openHourIssues.length,
      invalidMaPt: detail.invalidMaPtRows.length,
      diagnostics: {
        flow: 'AUTO_IMPORT',
        serverMs: serverMs,
        lockMs: lockMs,
        checklistReadMs: checklistReadMs,
        fileReadMs: totalFileReadMs,
        localDataReadMs: localDataReadMs,
        validationMs: validationMs,
        writeMs: writeMs,
        stateSaveMs: stateSaveMs,
        missingCheckMs: missingCheckMs,
        notificationMs: notificationMs,
        unaccountedMs: Math.max(0, serverMs - accountedMs),
        fileStatus: fileStatus
      }
    };
  } catch (error) {
    diagnostic.status = 'FAILED';
    diagnostic.error = String(error.message || error).slice(0, 1500);
    diagnostic.finishedAt = new Date().toISOString();
    progress(diagnostic.stage, diagnostic.currentFile ? { nhom: diagnostic.currentFile.nhom, ssId: diagnostic.currentFile.ssId, sheetName: diagnostic.currentFile.sheetName } : null);
    throw error;
  } finally {
    try { if (typeof endRecoveryTrackedWrite_ === 'function') endRecoveryTrackedWrite_(recoveryTracked); } catch (e) { safeLog('Dấu mốc DR import: ' + e.message); }
    try { lock.releaseLock(); } catch (e) {}
  }
}

// Trả về tập PT có thời gian sửa chữa giao với ngày cần kiểm tra.
// Đọc thêm archive của năm mục tiêu và năm liền trước vì một phiếu có thể
// bắt đầu ở năm trước nhưng vẫn sửa chữa sang năm sau.
function getRepairingPtSetOnDate_(targetDate) {
  var target = parseDateSafe(targetDate);
  if (!target || isNaN(target.getTime())) return {};
  var dayStart = new Date(target.getFullYear(), target.getMonth(), target.getDate(), 0, 0, 0, 0);
  var dayEnd = new Date(target.getFullYear(), target.getMonth(), target.getDate(), 23, 59, 59, 999);
  var sheetNames = [SHEET_NAMES.NK_SC];
  var currentYear = new Date().getFullYear();
  [target.getFullYear() - 1, target.getFullYear()].forEach(function(year) {
    if (year < currentYear) sheetNames.push(SHEET_NAMES.NK_SC + '_' + year);
  });

  var seenRepair = {};
  var repairingSet = {};
  sheetNames.forEach(function(sheetName) {
    var rows = [];
    try {
      rows = getCachedSheetData_(sheetName) || [];
    } catch (e) {
      return;
    }
    rows.forEach(function(row) {
      var maNk = String(row.Ma_NK || '').trim();
      var duplicateKey = maNk || [
        normalizeMaPt_(row.Ma_PT_Ref),
        String(row.Ngay_Gio_BD || ''),
        String(row.Ngay_Gio_HT || '')
      ].join('|');
      if (seenRepair[duplicateKey]) return;
      seenRepair[duplicateKey] = true;

      var maPt = normalizeMaPt_(row.Ma_PT_Ref);
      var startedAt = parseDateSafe(row.Ngay_Gio_BD);
      if (!maPt || !startedAt || isNaN(startedAt.getTime())) return;
      var completedRaw = row.Ngay_Gio_HT;
      var completedText = String(completedRaw || '').trim();
      var completedAt = completedText && completedText !== 'Đang sửa chữa'
        ? parseDateSafe(completedRaw)
        : null;
      var overlapsDay = startedAt.getTime() <= dayEnd.getTime()
        && (!completedAt || isNaN(completedAt.getTime()) || completedAt.getTime() >= dayStart.getTime());
      if (overlapsDay) repairingSet[maPt] = true;
    });
  });
  return repairingSet;
}

// ── Kiểm tra PT trong DM_PT chưa có checklist ngày mục tiêu ────────
function checkMissingHourLogs_(targetDate, allEntries, tz) {
  var allPt = getCachedSheetData_(SHEET_NAMES.DM_PT) || [];
  var repairingPtSet = getRepairingPtSetOnDate_(targetDate);
  var result = {
    normal: [],     // Thiếu < 1 ngày: không gửi email
    warning: [],    // Thiếu 1-3 ngày: cảnh báo
    error: [],      // Thiếu >= 3 ngày: lỗi
    suspended: [],  // PT Thanh lý / Chuyển đơn vị: bỏ qua
    repairing: []   // PT đang sửa chữa trong ngày: không yêu cầu checklist
  };
  var targetKey = dateKey_(targetDate);
  var today = new Date();
  today.setHours(0, 0, 0, 0);
  var targetDayMs = startOfDayMs_(targetDate);

  // Tập PT đã có dữ liệu ngày mục tiêu (từ LS_GIO_HD + checklist toàn bộ ngày đó)
  var ptWithDataToday = getPtWithHourLogsOnDate_(targetDate);
  // Auto Import đã truyền snapshot của lần quét hiện tại, vì vậy không
  // đọc lại 8 file Checklist một lần nữa. Các caller cũ không truyền
  // snapshot vẫn giữ nguyên cơ chế đọc nguồn.
  if (!allEntries) {
    var checklistSnapshot = getPtWithChecklistOnDate_(targetDate);
    Object.keys(checklistSnapshot.ptSet).forEach(function(maPt) {
      ptWithDataToday[maPt] = true;
    });
  }
  if (allEntries) {
    for (var key in allEntries) {
      if (key.indexOf('_' + targetKey) !== -1) {
        var maPt = allEntries[key].maPt;
        ptWithDataToday[maPt] = true;
      }
    }
  }

  allPt.forEach(function(pt) {
    var maPt = normalizeMaPt_(pt.Ma_PT);
    var trangThai = String(pt.Trang_thai || '').trim();
    var tenPt = String(pt.Ten_PT || '').trim();
    if (!maPt) return;

    // BƯỚC 1: Kiểm tra xem PT bị suspend (Thanh lý / Chuyển đơn vị)
    var isSuspended = trangThai === 'Thanh lý' || trangThai === 'Chuyển đơn vị';
    
    // Không có dữ liệu checklist/log của ngày mục tiêu
    if (ptWithDataToday[maPt]) return;

    // BƯỚC 2: Nếu PT bị suspend, thêm vào danh sách suspended (không cảnh báo)
    if (isSuspended) {
      result.suspended.push({
        maPt: maPt,
        tenPt: tenPt,
        trangThai: trangThai,
        ngay: Utilities.formatDate(targetDate, tz || Session.getScriptTimeZone(), 'dd/MM/yyyy')
      });
      return;
    }

    if (repairingPtSet[maPt]) {
      result.repairing.push({
        maPt: maPt,
        tenPt: tenPt,
        trangThai: 'Đang sửa chữa',
        ngay: Utilities.formatDate(targetDate, tz || Session.getScriptTimeZone(), 'dd/MM/yyyy')
      });
      return;
    }

    // BƯỚC 3: PT "Đang làm việc" - phân loại theo ngày thiếu
    var missingDays = Math.floor((today.getTime() - targetDayMs) / (24 * 60 * 60 * 1000));
    var itemData = {
      maPt: maPt,
      tenPt: tenPt,
      trangThai: trangThai,
      ngay: Utilities.formatDate(targetDate, tz || Session.getScriptTimeZone(), 'dd/MM/yyyy'),
      missingDays: missingDays
    };

    if (missingDays < 1) {
      result.normal.push(itemData);
    } else if (missingDays < 3) {
      result.warning.push(itemData);
    } else {
      result.error.push(itemData);
    }
  });

  return result;
}

// ── Lấy tập PT đã có log giờ HĐ trong ngày ─────────────────────────
function getPtWithHourLogsOnDate_(targetDate) {
  var set = {};
  var details = getHourLogDetailsOnDate_(targetDate);
  Object.keys(details).forEach(function(maPt) {
    set[maPt] = true;
  });
  return set;
}

function getHourLogDetailsOnDate_(targetDate) {
  var map = {};
  var key = dateKey_(targetDate);
  var logs = getCombinedDataByRange_(
    SHEET_NAMES.LS_GIO_HD,
    key,
    key,
    'Ngay_Ghi_Nhan'
  );
  logs.forEach(function(log) {
    var maPt = normalizeMaPt_(log.Ma_PT_Ref);
    if (!maPt) return;
    var chiSo = normalizeHourValue_(log.Chi_So_Moi);
    if (!map[maPt] || (!isNaN(chiSo) && chiSo > map[maPt].chiSo)) {
      map[maPt] = {
        maPt: maPt,
        maLsGh: String(log.Ma_LSGH || '').trim(),
        ngay: log.Ngay_Ghi_Nhan || targetDate,
        chiSo: isNaN(chiSo) ? '' : chiSo,
        source: log.__sourceSheet || SHEET_NAMES.LS_GIO_HD
      };
    }
  });
  return map;
}

function getChecklistDetailsOnDate_(targetDate) {
  var map = {};
  var data = getChecklistEntriesForDate_(targetDate);
  Object.keys(data.entries || {}).forEach(function(key) {
    var entry = data.entries[key] || {};
    var maPt = normalizeMaPt_(entry.maPt);
    if (!maPt) return;
    if (!map[maPt] || parseFloat(entry.gio) > parseFloat(map[maPt].chiSoChecklist || 0)) {
      map[maPt] = {
        maPt: maPt,
        ngay: entry.ngay || targetDate,
        chiSoChecklist: entry.gio,
        fileChecklist: entry.nhom || entry.loaiFile || '',
        loaiFile: entry.loaiFile || '',
        ssId: entry.ssId || ''
      };
    }
  });
  return {
    map: map,
    fileErrors: data.fileErrors || []
  };
}

// ── Gửi email cảnh báo tổng hợp ─────────────────────────────────────
function sendAutoImportAlertEmail_(data) {
  // Dùng cấu hình email đã có trong hệ thống
  var recipients = getEmailRecipients_();
  if (!recipients || recipients.length === 0) {
    safeLog('autoImportHourLogs: Không có địa chỉ email để gửi cảnh báo.');
    return;
  }

  var subject = '[QLBT-TBI] Cảnh báo Giờ Hoạt động — ' + data.todayStr;

  var html = emailHeader_('Báo cáo Tự động Import Giờ HĐ &mdash; ' + data.todayStr);

  // Kết quả import
  html += '<div style="background:#d1ecf1;border-left:4px solid #0c5460;padding:10px 14px;border-radius:4px;margin-bottom:16px;">'
        + '<strong>Kết quả import:</strong> Đã ghi nhận <strong>' + data.imported + '</strong> chỉ số giờ HĐ mới'
      + ' và cập nhật <strong>' + (data.updated || 0) + '</strong> bản ghi cùng ngày.'
        + '</div>';

  // PT thiếu chỉ số - phân loại theo urgency
  var missingResult = data.missingPtResult || { normal: [], warning: [], error: [], suspended: [], repairing: [] };
  
  // Normal: thiếu < 1 ngày (log only, no email highlight needed)
  if (missingResult.normal && missingResult.normal.length > 0) {
    html += '<h3 style="color:#17a2b8;border-bottom:2px solid #17a2b8;padding-bottom:6px;">'
          + 'ℹ️ Phương tiện chưa có chỉ số (Nhỏ hơn 1 ngày) - Ghi nhận, không cảnh báo (' + missingResult.normal.length + ')</h3>';
    html += table_(
      ['Mã PT', 'Tên PT', 'Ngày', 'Tình trạng'],
      missingResult.normal.map(function(pt) { return [pt.maPt, pt.tenPt, pt.ngay, pt.trangThai || '']; }),
      ''
    );
  }

  // Warning: thiếu 1-3 ngày
  if (missingResult.warning && missingResult.warning.length > 0) {
    html += '<h3 style="color:#856404;border-bottom:2px solid #ffc107;padding-bottom:6px;">'
          + '⚠️ Cảnh báo: Phương tiện chưa có chỉ số (1-3 ngày) (' + missingResult.warning.length + ')</h3>';
    html += table_(
      ['Mã PT', 'Tên PT', 'Ngày Thiếu', 'Số ngày thiếu', 'Tình trạng'],
      missingResult.warning.map(function(pt) { return [pt.maPt, pt.tenPt, pt.ngay, pt.missingDays + ' ng\u00e0y', pt.trangThai || '']; }),
      ''
    );
    html += '<p style="font-size:12px;color:#666;">Vui lòng kiểm tra và cập nhật chỉ số giờ hoạt động trong 3 ngày tới.</p>';
  }

  // Error: thiếu >= 3 ngày
  if (missingResult.error && missingResult.error.length > 0) {
    html += '<h3 style="color:#721c24;border-bottom:2px solid #dc3545;padding-bottom:6px;">'
          + '❌ Lỗi: Phương tiện chưa có chỉ số quá lâu (≥3 ngày) (' + missingResult.error.length + ')</h3>';
    html += table_(
      ['Mã PT', 'Tên PT', 'Ngày Thiếu', 'Số ngày thiếu', 'Tình trạng'],
      missingResult.error.map(function(pt) { return [pt.maPt, pt.tenPt, pt.ngay, pt.missingDays + ' ng\u00e0y', pt.trangThai || '']; }),
      ''
    );
    html += '<p style="font-size:12px;color:#dc3545;"><strong>Cần xử lý ngay phía quản lý!</strong> Phương tiện chưa ghi nhận giờ hoạt động quá lâu.</p>';
  }

  // Suspended: Thanh lý / Chuyển đơn vị (không cảnh báo)
  if (missingResult.suspended && missingResult.suspended.length > 0) {
    html += '<h3 style="color:#6c757d;border-bottom:2px solid #6c757d;padding-bottom:6px;">'
          + '◯ Phương tiện Thanh lý/Chuyển đơn vị (Bỏ qua kiểm tra) (' + missingResult.suspended.length + ')</h3>';
    html += table_(
      ['Mã PT', 'Tên PT', 'Ngày', 'Tình trạng'],
      missingResult.suspended.map(function(pt) { return [pt.maPt, pt.tenPt, pt.ngay, pt.trangThai || '']; }),
      ''
    );
  }

  if (missingResult.repairing && missingResult.repairing.length > 0) {
    html += '<h3 style="color:#6c757d;border-bottom:2px solid #6c757d;padding-bottom:6px;">'
          + '◯ Phương tiện đang sửa chữa (không yêu cầu checklist) (' + missingResult.repairing.length + ')</h3>';
    html += table_(
      ['Mã PT', 'Tên PT', 'Ngày', 'Tình trạng'],
      missingResult.repairing.map(function(pt) { return [pt.maPt, pt.tenPt, pt.ngay, pt.trangThai || 'Đang sửa chữa']; }),
      ''
    );
  }

  var resetThresholdPercent = getChecklistMeterResetThresholdPercent_();
  // Phát hiện thay đồng hồ theo ngưỡng dùng chung của Auto Import.
  if (data.potentialMeterReplaced && data.potentialMeterReplaced.length > 0) {
    html += '<h3 style="color:#ff6b3d;border-bottom:2px solid #ff6b3d;padding-bottom:6px;">'
          + '⚡ CẦN XÁC NHẬN: Phát hiện khả năng đồng hồ giảm/reset mạnh (&gt;' + resetThresholdPercent + '%) (' + data.potentialMeterReplaced.length + ')</h3>';
    html += '<p style="font-size:12px;color:#666;"><strong>Lý do:</strong> Chỉ số Checklist giảm hơn ' + resetThresholdPercent + '% so với chỉ số trước. Cần quản lý kiểm tra thực tế trước cập nhật.</p>';
    html += table_(
      ['Mã PT', 'Ngày', 'Chỉ số Cũ', 'Chỉ số Mới', 'Thay đổi', 'Loại'],
      data.potentialMeterReplaced.map(function(r) {
        var loai = 'Giảm (Reset)';
        var thayDoi = r.giamAmount ? (r.giamAmount.toFixed(1) + ' - ' + r.giamRatio) : '';
        return [r.maPt, r.ngay, r.chiSoCu, r.chiSoMoi, thayDoi, loai];
      }),
      ''
    );
    html += '<p style="font-size:12px;color:#ff6b3d;"><strong>Hành động:</strong> Vào Auto Checklist &amp; Thiếu giờ HĐ, mở Xác nhận thay đồng hồ và chỉ xác nhận sau khi đã kiểm tra thực tế.</p>';
  }

  // Checklist thấp nhưng không đủ ngưỡng thay đồng hồ.
  if (data.skippedDecreasing.length > 0) {
    html += '<h3 style="color:#721c24;border-bottom:2px solid #dc3545;padding-bottom:6px;">'
          + '⚠️ Checklist thấp (' + data.skippedDecreasing.length + ')</h3>';
    html += table_(
      ['Mã PT', 'Ngày', 'Chỉ số Mới', 'Chỉ số Cũ', 'Giảm'],
      data.skippedDecreasing.map(function(r) {
        var giamInfo = r.giamAmount ? (r.giamAmount.toFixed(1) + ' - ' + r.giamRatio) : '';
        return [r.maPt, r.ngay, r.chiSoChecklist, r.chiSoTruoc, giamInfo];
      }),
      ''
    );
    html += '<p style="font-size:12px;color:#666;">Chỉ số giảm không quá ' + resetThresholdPercent + '%, nên không được xem là thay đồng hồ. Hãy sửa dòng Checklist nếu đã nhập sai.</p>';
  }

  if (data.warnLowerSameDayRows && data.warnLowerSameDayRows.length > 0) {
    html += '<h3 style="color:#856404;border-bottom:2px solid #ffc107;padding-bottom:6px;">'
          + '⚠️ Cảnh báo: Checklist nhỏ hơn chỉ số đã có cùng ngày (' + data.warnLowerSameDayRows.length + ')</h3>';
    html += table_(
      ['Mã PT', 'Ngày', 'Checklist', 'Sheet'],
      data.warnLowerSameDayRows.map(function(r) {
        return [r.maPt, r.ngay, r.chiSoChecklist, r.chiSoSheet];
      }),
      ''
    );
    html += '<p style="font-size:12px;color:#666;">Lý do có thể: kiểm tra nhật ký cũ hoặc nhập liệu sai. Không cập nhật, chỉ cảnh báo. Vui lòng kiểm tra thủ công.</p>';
  }

  if (data.excessiveIncreaseRows && data.excessiveIncreaseRows.length > 0) {
    html += '<h3 style="color:#721c24;border-bottom:2px solid #dc3545;padding-bottom:6px;">'
          + '❌ Lỗi: Vượt giới hạn ' + CHECKLIST_MAX_HOURS_PER_DAY + ' giờ/ngày (' + data.excessiveIncreaseRows.length + ')</h3>';
    html += table_(
      ['Mã PT', 'Ngày', 'Checklist', 'Chỉ số Cũ', 'Ngày Cũ', 'Số ngày', 'Giới hạn Max'],
      data.excessiveIncreaseRows.map(function(r) {
        return [r.maPt, r.ngay, r.chiSoChecklist, r.chiSoTruoc, r.ngayChiSoTruoc, r.soNgayChenhLech, r.gioToiDa];
      }),
      ''
    );
    html += '<p style="font-size:12px;color:#666;">Trường hợp tăng vượt giới hạn được cảnh báo để kiểm tra, không tự đưa vào luồng xác nhận thay đồng hồ.</p>';
  }

  if (data.openHourIssues && data.openHourIssues.length > 0) {
    html += '<h3 style="color:#721c24;border-bottom:2px solid #dc3545;padding-bottom:6px;">'
          + '❌ Lỗi chỉ số giờ chưa xử lý (' + data.openHourIssues.length + ')</h3>';
    html += table_(
      ['Mã PT', 'Ngày', 'Loại lỗi', 'Checklist', 'Chỉ số trước', 'Ngày chỉ số trước'],
      data.openHourIssues.map(function(r) {
        return [r.maPt, r.ngay, r.label || r.type || '', r.chiSoChecklist, r.chiSoTruoc, r.ngayChiSoTruoc || ''];
      }),
      ''
    );
    html += '<p style="font-size:12px;color:#721c24;">Lỗi chỉ được đóng khi đúng PT/ngày đã có dữ liệu hợp lệ trong LS_GIO_HD hoặc Checklist sửa đúng được import thành công.</p>';
  }

  if (data.dateWarnings && data.dateWarnings.length > 0) {
    html += '<h3 style="color:#856404;border-bottom:2px solid #ffc107;padding-bottom:6px;">⚠️ Ngày gửi khác Ngày Checklist (' + data.dateWarnings.length + ')</h3>';
    html += table_(
      ['Mã PT', 'Ngày Checklist', 'Ngày gửi', 'Dòng nguồn', 'Nguồn'],
      data.dateWarnings.map(function(r) { return [r.maPt, r.ngayChecklist, r.ngayGui, r.sourceRow, r.sourceLabel || '']; }),
      ''
    );
    html += '<p style="font-size:12px;color:#666;">Hệ thống vẫn dùng Ngày Checklist làm ngày nghiệp vụ và vẫn nhập nếu chỉ số giờ hợp lệ.</p>';
  }

  // Mã PT không hợp lệ
  if (data.invalidMaPt && data.invalidMaPt.length > 0) {
    html += '<h3 style="color:#721c24;border-bottom:2px solid #dc3545;padding-bottom:6px;">'
          + '&#128683; Mã PT không tồn tại trong DM_PT (' + data.invalidMaPt.length + ')</h3>';
    html += table_(
      ['Mã PT', 'Ngày'],
      data.invalidMaPt.map(function(r) { return [r.maPt, r.ngay]; }),
      ''
    );
  }

  // Lỗi đọc file
  if (data.fileErrors.length > 0) {
    html += '<h3 style="color:#721c24;border-bottom:2px solid #dc3545;padding-bottom:6px;">'
          + '🚫 Lỗi đọc file checklist (' + data.fileErrors.length + ')</h3>';
    html += '<ul style="font-size:13px;">';
    data.fileErrors.forEach(function(e) { html += '<li>' + e + '</li>'; });
    html += '</ul>';
  }

  // Lỗi ghi
  if (data.writeErrors.length > 0) {
    html += '<h3 style="color:#721c24;">Lỗi ghi dữ liệu</h3>';
    html += '<ul style="font-size:13px;">';
    data.writeErrors.forEach(function(e) { html += '<li>' + e + '</li>'; });
    html += '</ul>';
  }

  html += emailFooter_();

  try {
    MailApp.sendEmail({
      to:       recipients.join(','),
      subject:  subject,
      htmlBody: html
    });
    safeLog('autoImportHourLogs: Đã gửi email cảnh báo tới ' + recipients.join(','));
  } catch (e) {
    safeLog('autoImportHourLogs: Lỗi gửi email: ' + e.message);
  }
}

// ── Setup trigger 9:00 AM mỗi ngày ──────────────────────────────────
function setupAutoImportTrigger() {
  const userSession = getCurrentUserSession();
  if (!userSession.isLoggedIn || userSession.role !== ROLE_MANAGER) {
    throw new Error('Bạn cần là Quản lý để thực hiện chức năng này.');
  }
  // Xóa trigger cũ nếu có
  ScriptApp.getProjectTriggers().forEach(function(t) {
    if (t.getHandlerFunction() === 'autoImportHourLogs') {
      ScriptApp.deleteTrigger(t);
    }
  });

  // Tạo trigger mới: 9:00 AM mỗi ngày
  ScriptApp.newTrigger('autoImportHourLogs')
    .timeBased()
    .everyDays(1)
    .atHour(9)
    .nearMinute(0)
    .create();

  bumpSheetVersion_('CONFIG_CHECKLIST');
  safeLog('setupAutoImportTrigger: Đã thiết lập trigger 9:00 AM mỗi ngày.');
  return { success: true, message: 'Đã thiết lập trigger tự động import giờ HĐ quanh 09:00 mỗi ngày.' };
}

// ── Xóa trigger auto import ─────────────────────────────────────────
function removeAutoImportTrigger() {
  const userSession = getCurrentUserSession();
  if (!userSession.isLoggedIn || userSession.role !== ROLE_MANAGER) {
    throw new Error('Bạn cần là Quản lý để thực hiện chức năng này.');
  }
  ScriptApp.getProjectTriggers().forEach(function(t) {
    if (t.getHandlerFunction() === 'autoImportHourLogs') {
      ScriptApp.deleteTrigger(t);
    }
  });
  bumpSheetVersion_('CONFIG_CHECKLIST');
  return { success: true, message: 'Đã xóa trigger tự động import giờ HĐ.' };
}

// ── Lấy trạng thái trigger và lần chạy gần nhất ────────────────────
function getAutoImportStatus() {
  const userSession = getCurrentUserSession();
  if (!userSession.isLoggedIn || userSession.role !== ROLE_MANAGER) {
    throw new Error('Bạn cần là Quản lý để thực hiện chức năng này.');
  }
  var triggers = ScriptApp.getProjectTriggers();
  var hasTrigger = triggers.some(function(t) { return t.getHandlerFunction() === 'autoImportHourLogs'; });
  var props = (typeof recoveryProperties_ === 'function' ? recoveryProperties_() : PropertiesService.getScriptProperties());
  var lastRun = props.getProperty(AUTO_IMPORT_LAST_RUN_KEY) || '';
  var lastResult = props.getProperty(AUTO_IMPORT_LAST_RESULT_KEY) || '';
  var fileStatus = props.getProperty(AUTO_IMPORT_FILE_STATUS_KEY) || '';
  var parsedResult = null;
  var parsedFileStatus = [];
  try { parsedResult = lastResult ? JSON.parse(lastResult) : null; } catch (e) { parsedResult = null; }
  try { parsedFileStatus = fileStatus ? JSON.parse(fileStatus) : []; } catch (e) { parsedFileStatus = []; }
  var openHourIssues = getAutoImportOpenHourIssues_();
  if (parsedResult || openHourIssues.length > 0) {
    if (!parsedResult) parsedResult = {};
    parsedResult.openHourIssues = openHourIssues;
    if (!parsedResult.detail) parsedResult.detail = {};
    parsedResult.detail.openHourIssues = openHourIssues;
  }
  var pendingMeterConfirmations = reconcileChecklistMeterConfirmations_(getChecklistMeterConfirmations_()).filter(function(item) {
    return isPendingChecklistMeterConfirmation_(item);
  });
  return {
    hasTrigger: hasTrigger,
    importDiagnostic: getChecklistImportDiagnostic_(),
    schedule: 'Quanh 09:00 hằng ngày',
    lastRun: lastRun,
    lastResult: parsedResult,
    fileStatus: parsedFileStatus,
    pendingMeterConfirmations: pendingMeterConfirmations,
    openHourIssues: openHourIssues
  };
}

function getPendingHourMeterConfirmations() {
  requireManagerSession_();
  return reconcileChecklistMeterConfirmations_(getChecklistMeterConfirmations_()).filter(function(item) {
    return isPendingChecklistMeterConfirmation_(item);
  });
}

function resolveChecklistHourMeterConfirmations(decisions) {
  var userSession = requireManagerSession_();
  if (!Array.isArray(decisions) || decisions.length === 0) {
    return { success: false, message: 'Chưa chọn trường hợp cần xác nhận.' };
  }

  try {
    return runSheetWriteTransaction_(function() {
      var uniqueDecisions = {};
      decisions.forEach(function(decision) {
        var key = String(decision && decision.key || '').trim();
        var action = String(decision && decision.action || '').trim().toUpperCase();
        if (!key || (action !== 'CONFIRM' && action !== 'REJECT')) {
          throw new Error('Dữ liệu xác nhận thay đồng hồ không hợp lệ.');
        }
        uniqueDecisions[key] = action;
      });

      var ss = getSS_();
      var sheet = ss.getSheetByName(SHEET_NAMES.LS_GIO_HD);
      if (!sheet) throw new Error('Không tìm thấy sheet LS_GIO_HD.');
      var data = sheet.getDataRange().getValues();
      if (data.length < 3) throw new Error('Sheet LS_GIO_HD chưa có hàng tiêu đề.');
      var headers = data[2];
      var requiredHeaders = ['Ma_LSGH', 'Ma_PT_Ref', 'Ngay_Ghi_Nhan', 'Chi_So_Moi', 'Loai_Ghi_Nhan', 'Chi_So_Cu'];
      requiredHeaders.forEach(function(header) {
        if (headers.indexOf(header) === -1) throw new Error('Sheet LS_GIO_HD thiếu cột ' + header + '.');
      });
      var idx = {};
      headers.forEach(function(header, index) { idx[header] = index; });
      var rows = data.slice(3);
      var hourRows = rows.map(function(row, index) {
        var mapped = { _rowNumber: index + 4 };
        headers.forEach(function(header, columnIndex) {
          if (header) mapped[header] = row[columnIndex];
        });
        return mapped;
      });
      var queue = reconcileChecklistMeterConfirmationsWithRows_(getChecklistMeterConfirmations_(), hourRows).items;
      var queueByKey = {};
      queue.forEach(function(item) { if (item && item.key) queueByKey[item.key] = item; });
      var automaticallyResolved = 0;
      Object.keys(uniqueDecisions).forEach(function(key) {
        var candidate = queueByKey[key];
        if (!candidate) throw new Error('Không tìm thấy trường hợp cần xác nhận. Vui lòng tải lại danh sách.');
        if (!isPendingChecklistMeterConfirmation_(candidate)) automaticallyResolved++;
      });

      var processedKeys = Object.keys(uniqueDecisions).filter(function(key) {
        return isPendingChecklistMeterConfirmation_(queueByKey[key]);
      });
      var approvals = processedKeys.filter(function(key) {
        return uniqueDecisions[key] === 'CONFIRM';
      }).map(function(key) { return queueByKey[key]; });
      var plannedUpdates = [];
      approvals.forEach(function(candidate) {
        if (!isPendingChecklistMeterConfirmation_(candidate)) return;
        var maPt = normalizeMaPt_(candidate.maPt);
        var candidateDate = parseDateSafe(candidate.dateKey);
        if (!maPt || isNaN(candidateDate.getTime())) throw new Error('Trường hợp xác nhận thiếu Mã PT hoặc ngày ghi nhận.');
        var candidateDay = startOfDayMs_(candidateDate);
        var ptRows = rows.map(function(row, rowIndex) {
          return {
            maPt: normalizeMaPt_(row[idx.Ma_PT_Ref]),
            ngay: parseDateSafe(row[idx.Ngay_Ghi_Nhan]),
            chiSoMoi: parseFloat(row[idx.Chi_So_Moi]),
            loai: String(row[idx.Loai_Ghi_Nhan] || '').trim(),
            maLsGh: String(row[idx.Ma_LSGH] || '').trim(),
            rowNumber: rowIndex + 4
          };
        }).filter(function(row) {
          return row.maPt === maPt && !isNaN(row.ngay.getTime());
        }).sort(function(a, b) { return a.ngay.getTime() - b.ngay.getTime(); });
        var sameDay = ptRows.filter(function(row) { return startOfDayMs_(row.ngay) === candidateDay; });
        var alreadyApplied = sameDay.some(function(row) {
          return row.loai === 'Thay mới đồng hồ giờ HD' && Math.abs(row.chiSoMoi - parseFloat(candidate.chiSoMoi)) < 0.000001;
        });
        if (alreadyApplied) {
          candidate._alreadyApplied = true;
          return;
        }
        var matchingRow = sameDay.filter(function(row) {
          return Math.abs(row.chiSoMoi - parseFloat(candidate.chiSoMoi)) < 0.000001;
        })[0];
        if (!matchingRow) {
          if (sameDay.length > 0) {
            throw new Error('PT ' + maPt + ' đã có chỉ số khác trong LS_GIO_HD ngày ' + candidate.ngay + '. Hãy cập nhật lại dữ liệu đúng trước khi xác nhận.');
          }
          throw new Error('PT ' + maPt + ' chưa có dữ liệu trong LS_GIO_HD ngày ' + candidate.ngay + '. Hãy cập nhật giờ hoạt động trước khi xác nhận thay đồng hồ.');
        }
        var previousRows = ptRows.filter(function(row) { return startOfDayMs_(row.ngay) < candidateDay; });
        var previous = previousRows.length ? previousRows[previousRows.length - 1] : null;
        if (!previous || Math.abs(previous.chiSoMoi - parseFloat(candidate.chiSoCu)) > 0.000001) {
          throw new Error('Chỉ số trước của PT ' + maPt + ' đã thay đổi. Vui lòng chạy lại Checklist để tạo yêu cầu xác nhận mới.');
        }
        if (!matchingRow.maLsGh) throw new Error('Dòng giờ hoạt động của PT ' + maPt + ' thiếu Mã LSGH.');
        plannedUpdates.push({
          key: candidate.key,
          rowNumber: matchingRow.rowNumber,
          maLsGh: matchingRow.maLsGh,
          rowData: {
            Ma_PT_Ref: maPt,
            Ngay_Ghi_Nhan: candidateDate,
            Chi_So_Moi: parseFloat(candidate.chiSoMoi),
            Loai_Ghi_Nhan: 'Thay mới đồng hồ giờ HD',
            Chi_So_Cu: parseFloat(candidate.chiSoCu)
          }
        });
      });

      plannedUpdates.forEach(function(planned) {
        var updateResult = updateRowByNumberChecked_(
          SHEET_NAMES.LS_GIO_HD,
          planned.rowNumber,
          'Ma_LSGH',
          planned.maLsGh,
          { Loai_Ghi_Nhan: planned.rowData.Loai_Ghi_Nhan, Chi_So_Cu: planned.rowData.Chi_So_Cu }
        );
        if (!updateResult || updateResult.success !== true) {
          throw new Error('Dữ liệu LS_GIO_HD đã thay đổi vị trí. Vui lòng tải lại danh sách trước khi xác nhận.');
        }
        if (typeof adjustMaintenancePlansForMeterReplacement_ === 'function') {
          adjustMaintenancePlansForMeterReplacement_(
            planned.rowData.Ma_PT_Ref,
            planned.rowData.Chi_So_Cu,
            planned.rowData.Chi_So_Moi,
            planned.rowData.Ngay_Ghi_Nhan,
            planned.maLsGh
          );
        }
        logAuditActionToSheet_('UPDATE', SHEET_NAMES.LS_GIO_HD, planned.maLsGh,
          'Xác nhận thay đồng hồ từ Checklist, PT: ' + planned.rowData.Ma_PT_Ref);
      });

      var nowIso = new Date().toISOString();
      Object.keys(uniqueDecisions).forEach(function(key) {
        var candidate = queueByKey[key];
        if (!isPendingChecklistMeterConfirmation_(candidate)) return;
        candidate.status = uniqueDecisions[key] === 'CONFIRM' ? 'CONFIRMED' : 'REJECTED';
        candidate.resolvedAt = nowIso;
        candidate.resolvedBy = userSession.maNv;
      });
      saveChecklistMeterConfirmations_(queue);
      invalidateSheetCaches_(SHEET_NAMES.LS_GIO_HD);

      var rejected = processedKeys.filter(function(key) { return uniqueDecisions[key] === 'REJECT'; }).length;
      var confirmed = processedKeys.length - rejected;
      return {
        success: true,
        message: 'Đã xác nhận ' + confirmed + ' trường hợp thay đồng hồ, từ chối ' + rejected + ' trường hợp'
          + (automaticallyResolved ? ' và tự loại ' + automaticallyResolved + ' yêu cầu cũ theo LS_GIO_HD.' : '.'),
        confirmed: confirmed,
        rejected: rejected,
        inserted: 0,
        updated: plannedUpdates.length,
        automaticallyResolved: automaticallyResolved,
        pending: queue.filter(function(item) { return item.status === 'PENDING'; }).length
      };
    });
  } catch (error) {
    return { success: false, message: 'Không cập nhật xác nhận thay đồng hồ: ' + error.message };
  }
}

// ── Trạng thái checklist hiện tại (để hiển thị UI) ──────────────────
function getChecklistImportStatus() {
  const userSession = getCurrentUserSession();
  if (!userSession.isLoggedIn || userSession.role !== ROLE_MANAGER) {
    throw new Error('Bạn cần là Quản lý để thực hiện chức năng này.');
  }
  var cache = CacheService.getScriptCache();
  var cacheKey = 'CHECKLIST_IMPORT_STATUS_V1';
  try {
    var cached = cache.get(cacheKey);
    if (cached) {
      return JSON.parse(cached);
    }
  } catch (e) {}

  var result = [];
  var configResult = getChecklistConfigFromSheet_();
  var checklistConfigs = configResult.configs || [];
  
  checklistConfigs.forEach(function(cfg) {
    var lastRowStored = getChecklistLastRow_(cfg);
    var currentLastRow = 0;
    var error = '';
    try {
      var ss = SpreadsheetApp.openById(cfg.ssId);
      var ws = ss.getSheetByName(cfg.sheetName);
      currentLastRow = ws ? ws.getLastRow() : 0;
      if (!ws) error = 'Không tìm thấy sheet "' + cfg.sheetName + '"';
    } catch (e) {
      error = e.message;
    }
    result.push({
      nhom: getChecklistGroupLabel_(cfg),
      loaiFile: getChecklistFileTypeLabel_(cfg),
      ssId: cfg.ssId,
      sheetName: cfg.sheetName,
      lastRowStored: lastRowStored,
      currentLastRow: currentLastRow,
      pendingRows: Math.max(0, currentLastRow - Math.max(lastRowStored, 1)),
      error: error
    });
  });
  try {
    cache.put(cacheKey, JSON.stringify(result), 60);
  } catch (e) {}
  return result;
}

// ── Reset checkpoint (để đọc lại từ đầu) ────────────────────────────
function resetChecklistImportCheckpoint() {
  const userSession = getCurrentUserSession();
  if (!userSession.isLoggedIn || userSession.role !== ROLE_MANAGER) {
    throw new Error('Bạn cần là Quản lý để thực hiện chức năng này.');
  }
  var props = (typeof recoveryProperties_ === 'function' ? recoveryProperties_() : PropertiesService.getScriptProperties());
  var configResult = getChecklistConfigFromSheet_();
  var checklistConfigs = configResult.configs || [];
  
  checklistConfigs.forEach(function(cfg) {
    props.deleteProperty(getChecklistPropKey_(cfg));
  });
  // Cũng xóa fallback config
  CHECKLIST_FILE_CONFIG.forEach(function(cfg) {
    props.deleteProperty(getChecklistPropKey_(cfg));
  });
  // Không dùng lại snapshot 60 giây của cửa sổ hôm qua/hôm nay sau khi reset.
  try {
    var now = new Date();
    var yesterday = new Date(now.getTime() - 24 * 60 * 60 * 1000);
    CacheService.getScriptCache().remove(getChecklistEntriesCacheKey_([dateKey_(yesterday), dateKey_(now)]));
  } catch (e) {}
  return { success: true, message: 'Đã đặt lại mốc đọc checklist. Lần chạy tiếp theo sẽ đọc từ đầu.' };
}

// ── Dashboard thiếu giờ HĐ theo ngày ───────────────────────────────
function getMissingHourLogsDashboardData(dateString) {
  const userSession = getCurrentUserSession();
  if (!userSession.isLoggedIn || userSession.role !== ROLE_MANAGER) {
    throw new Error('Bạn cần là Quản lý để thực hiện chức năng này.');
  }
  var tz = Session.getScriptTimeZone();
  if (!dateString) {
    throw new Error('Vui lòng nhập ngày kiểm tra.');
  }
  var d = parseDateSafe(dateString);
  if (isNaN(d.getTime())) {
    throw new Error('Ngày kiểm tra không hợp lệ.');
  }
  var today = new Date();
  today.setHours(0, 0, 0, 0);
  d.setHours(0, 0, 0, 0);
  if (d.getTime() > today.getTime()) {
    throw new Error('Ngày kiểm tra không được lớn hơn ngày hiện tại.');
  }
  var key = dateKey_(d);
  var cache = CacheService.getScriptCache();
  var cacheKey = 'MISSING_HOUR_DASHBOARD_V2_' + key;
  try {
    var cached = cache.get(cacheKey);
    if (cached) {
      return JSON.parse(cached);
    }
  } catch (e) {}

  var allPt = getCachedSheetData_(SHEET_NAMES.DM_PT) || [];
  var ptMap = {};
  var ptList = allPt
    .map(function(pt) {
      var item = {
        maPt: normalizeMaPt_(pt.Ma_PT),
        tenPt: String(pt.Ten_PT || '').trim(),
        nhomPt: String(pt.Nhom_PT || '').trim(),
        trangThai: String(pt.Trang_thai || '').trim()
      };
      if (item.maPt) ptMap[item.maPt] = item;
      return item;
    })
    .filter(function(pt) { return pt.maPt; });

  var lsDetails = getHourLogDetailsOnDate_(d);
  var lsSet = {};
  Object.keys(lsDetails).forEach(function(maPt) { lsSet[maPt] = true; });

  var repairingPtSet = getRepairingPtSetOnDate_(d);
  var repairingPtList = [];
  // PT đang sửa chữa trong ngày không có nghĩa vụ thực hiện checklist.
  var activePtList = ptList.filter(function(pt) {
    var isSuspended = pt.trangThai === 'Thanh lý' || pt.trangThai === 'Chuyển đơn vị';
    var isRepairing = !isSuspended && !!repairingPtSet[pt.maPt];
    var available = !isSuspended && !isRepairing;
    if (isRepairing) repairingPtList.push(pt);
    return available;
  });
  var activeEquipmentCount = activePtList.length;

  // Hai nguồn phải được đối chiếu độc lập. Có LS_GIO_HD nhập thủ công không
  // đồng nghĩa PT đã thực hiện checklist.
  var missingResult = checkMissingHourLogs_(d, {}, tz);
  var checklistDetailsResult = getChecklistDetailsOnDate_(d);
  var checklistSet = {};
  Object.keys(checklistDetailsResult.map || {}).forEach(function(maPt) { checklistSet[maPt] = true; });
  var missingInChecklist = activePtList.filter(function(pt) {
    return !checklistSet[pt.maPt];
  }).sort(function(a, b) {
    return a.maPt.localeCompare(b.maPt);
  }).map(function(pt) {
    return {
      maPt: pt.maPt,
      tenPt: pt.tenPt || '',
      nhomPt: pt.nhomPt || '',
      trangThai: pt.trangThai || '',
      ngay: Utilities.formatDate(d, tz, 'dd/MM/yyyy')
    };
  });

  // missingInLs = PT đang HĐ chưa có trong LS_GIO_HD ngày đó
  var missingInLsSheet = activePtList.filter(function(pt) {
    return !lsSet[pt.maPt];
  }).sort(function(a, b) {
    return a.maPt.localeCompare(b.maPt);
  }).map(function(pt) {
    return {
      maPt: pt.maPt,
      tenPt: pt.tenPt || '',
      nhomPt: pt.nhomPt || '',
      trangThai: pt.trangThai || '',
      ngay: Utilities.formatDate(d, tz, 'dd/MM/yyyy'),
      sheetLsGioHd: 'Không có'
    };
  });

  // Đếm PT đang HĐ có trong LS / checklist để hiển thị summary
  var activeLsCount = activePtList.filter(function(pt) { return lsSet[pt.maPt]; }).length;
  var activeChecklistCount = activeEquipmentCount - missingInChecklist.length;

  var result = {
    date: Utilities.formatDate(d, tz, 'yyyy-MM-dd'),
    totalEquipment: ptList.length,
    activeEquipment: activeEquipmentCount,
    missing: {
      normal: missingResult.normal || [],
      warning: missingResult.warning || [],
      error: missingResult.error || [],
      suspended: missingResult.suspended || [],
      repairing: missingResult.repairing || []
    },
    missingInLs: missingInLsSheet,
    missingInChecklist: missingInChecklist,
    fileErrors: checklistDetailsResult.fileErrors || [],
    counts: {
      normal: (missingResult.normal || []).length,
      warning: (missingResult.warning || []).length,
      error: (missingResult.error || []).length,
      suspended: (missingResult.suspended || []).length,
      repairing: repairingPtList.length,
      total: (missingResult.normal || []).length + (missingResult.warning || []).length + (missingResult.error || []).length,
      missingInLs: missingInLsSheet.length,
      missingInChecklist: missingInChecklist.length
    },
    sourceSummary: {
      lsCount: activeLsCount,
      checklistCount: activeChecklistCount,
      activeEquipment: activeEquipmentCount,
      dateKey: key
    }
  };

  // Dữ liệu ngày hiện tại biến động nhanh hơn ngày quá khứ.
  var isToday = key === dateKey_(today);
  var ttlSeconds = isToday ? 60 : 600;
  try {
    cache.put(cacheKey, JSON.stringify(result), ttlSeconds);
  } catch (e) {}
  return result;
}

// ── Chạy import thủ công từ UI ─────────────────────────────────────
function runAutoImportNow() {
  const userSession = getCurrentUserSession();
  if (!userSession.isLoggedIn || userSession.role !== ROLE_MANAGER) {
    throw new Error('Bạn cần là Quản lý để thực hiện chức năng này.');
  }
  return autoImportHourLogs_();
}

// ====================================================================
// ⚙️ SETTINGS FUNCTIONS - Quản lý CONFIG_CHECKLIST Sheet
// ====================================================================

/**
 * Lấy danh sách cấu hình file checklist từ CONFIG_CHECKLIST sheet
 * Dùng cho Settings UI hiển thị bảng danh sách 8 files
 */
function getChecklistConfigList() {
  try {
    const userSession = getCurrentUserSession();
    if (!userSession.isLoggedIn || userSession.role !== ROLE_MANAGER) {
      return {
        success: false,
        message: 'Chỉ Quản lý mới được xem danh sách cấu hình'
      };
    }

    const configResult = getChecklistConfigFromSheet_(true);
    const configs = configResult.configs || [];

    // Format cho hiển thị trong table
    const formattedConfigs = configs.map(function(rawCfg) {
      const cfg = normalizeChecklistConfig_(rawCfg);
      return {
        stt: cfg.stt || '',
        nhom: cfg.nhom || '',
        ssid: cfg.ssId || cfg.ssid || '',
        sheet_name: cfg.sheetName || '',
        col_mapt: cfg.colMaPT,
        col_gio: cfg.colGio,
        col_ngay: cfg.colNgay,
        status: cfg.status || 'ACTIVE',
        // FIX LỖI 1: Trả về ma_pt_fixed để UI hiển thị và cho phép chỉnh sửa
        ma_pt_fixed: cfg.maPtFixed || '',
        headers_mapt: cfg.colMaPT === null ? [] : ((cfg.expectedHeaders && cfg.expectedHeaders.maPt) || []),
        headers_gio: (cfg.expectedHeaders && cfg.expectedHeaders.gio) || [],
        headers_ngay: (cfg.expectedHeaders && cfg.expectedHeaders.ngay) || []
      };
    });

    return {
      success: true,
      configs: formattedConfigs,
      fromSheet: configResult.fromSheet,
      message: 'Tải cấu hình thành công'
    };
  } catch (e) {
    return {
      success: false,
      message: 'Lỗi khi tải cấu hình: ' + e.message
    };
  }
}

/**
 * Lưu cấu hình file checklist đã chỉnh sửa vào CONFIG_CHECKLIST sheet
 */
function saveChecklistConfig(updatedConfig, shouldValidate) {
  try {
    const userSession = getCurrentUserSession();
    if (!userSession.isLoggedIn || userSession.role !== ROLE_MANAGER) {
      return {
        success: false,
        message: 'Chỉ Quản lý mới được lưu cấu hình'
      };
    }

    const normalizedConfig = normalizeSettingsChecklistInput_(updatedConfig);
    if (!normalizedConfig.ssid || !normalizedConfig.sheetName || isNaN(normalizedConfig.colGio) || isNaN(normalizedConfig.colNgay)) {
      return {
        success: false,
        message: 'Cấu hình không hợp lệ: thiếu SSID/Sheet_Name hoặc Col_Gio/Col_Ngay không đúng số'
      };
    }

    // Nếu shouldValidate = true, validate trước khi lưu
    if (shouldValidate) {
      const validation = validateChecklistHeaderForSettings(
        normalizedConfig.ssid,
        normalizedConfig.sheetName,
        normalizedConfig.colMaPT,
        normalizedConfig.colGio,
        normalizedConfig.colNgay,
        normalizedConfig.headersMaPT,
        normalizedConfig.headersGio,
        normalizedConfig.headersNgay
      );

      if (!validation.valid) {
        return {
          success: false,
          message: 'Validate thất bại. Cấu hình không được lưu. ' + validation.errors.join('; ')
        };
      }
    }

    // Lưu vào CONFIG_CHECKLIST sheet
    const configSheet = getChecklistConfigSheet_();
    if (!configSheet) {
      return {
        success: false,
        message: 'Sheet CONFIG_CHECKLIST không tìm thấy'
      };
    }

    // Tìm hàng của config này dựa trên SSID
    const data = configSheet.getDataRange().getValues();
    const headerInfo = findChecklistConfigHeader_(data);
    if (headerInfo.rowIndex === -1) {
      return {
        success: false,
        message: 'CONFIG_CHECKLIST thiếu header: ' + headerInfo.missing.join(', ')
      };
    }
    const idx = headerInfo.indexMap;
    let rowToUpdate = -1;

    for (let i = headerInfo.rowIndex + 1; i < data.length; i++) {
      if (String(data[i][idx.SSID] || '').trim() === normalizedConfig.ssid) {
        rowToUpdate = i + 1; // Google Apps Script dùng 1-based
        break;
      }
    }

    if (rowToUpdate === -1) {
      return {
        success: false,
        message: 'SSID không tìm thấy trong CONFIG_CHECKLIST. Hãy dùng [➕ Thêm File] để thêm mới'
      };
    }

    // Cập nhật cả hàng trong một lệnh để không lưu dở từng ô khi mạng/Apps Script lỗi.
    var configRowWidth = configSheet.getLastColumn();
    var configRowRange = configSheet.getRange(rowToUpdate, 1, 1, configRowWidth);
    var updatedRowValues = configRowRange.getValues()[0];
    var updatedRowFormulas = typeof configRowRange.getFormulas === 'function' ? configRowRange.getFormulas()[0] : [];
    updatedRowValues = updatedRowValues.map(function(value, columnIndex) {
      return updatedRowFormulas[columnIndex] || value;
    });
    updatedRowValues[idx.SheetName] = normalizedConfig.sheetName;
    updatedRowValues[idx.Col_MaPT] = checklistIndexForSheet_(normalizedConfig.colMaPT, true);
    updatedRowValues[idx.Col_Gio] = checklistIndexForSheet_(normalizedConfig.colGio, false);
    updatedRowValues[idx.Col_Ngay] = checklistIndexForSheet_(normalizedConfig.colNgay, false);
    updatedRowValues[idx.Status] = normalizedConfig.status;
    updatedRowValues[idx.ExpectedHeaders_MaPT] = normalizedConfig.headersMaPT.join('|');
    updatedRowValues[idx.ExpectedHeaders_Gio] = normalizedConfig.headersGio.join('|');
    updatedRowValues[idx.ExpectedHeaders_Ngay] = normalizedConfig.headersNgay.join('|');
    if (idx.MaPT_Fixed !== undefined) updatedRowValues[idx.MaPT_Fixed] = normalizedConfig.maPtFixed || '';
    configSheet.getRange(rowToUpdate, 1, 1, updatedRowValues.length).setValues([updatedRowValues]);

    // Log vào CONFIG_HISTORY sheet nếu tồn tại
    logConfigChange_('UPDATE', {
      nhom: normalizedConfig.nhom,
      ssid: normalizedConfig.ssid,
      sheet_name: normalizedConfig.sheetName,
      col_mapt: normalizedConfig.colMaPT,
      col_gio: normalizedConfig.colGio,
      col_ngay: normalizedConfig.colNgay
    }, userSession);

    // Xóa cache để reload config
    CacheService.getUserCache().remove('CHECKLIST_CONFIG_CACHE');
    EXEC_DATA_CACHE = {};
    bumpSheetVersion_('CONFIG_CHECKLIST');

    return {
      success: true,
      message: 'Lưu cấu hình thành công'
    };
  } catch (e) {
    return {
      success: false,
      message: 'Lỗi khi lưu cấu hình: ' + e.message
    };
  }
}

/**
 * Thêm file checklist mới vào CONFIG_CHECKLIST sheet
 */
function addChecklistConfig(newConfig, shouldValidate) {
  try {
    const userSession = getCurrentUserSession();
    if (!userSession.isLoggedIn || userSession.role !== ROLE_MANAGER) {
      return {
        success: false,
        message: 'Chỉ Quản lý mới được thêm cấu hình'
      };
    }

    const normalizedConfig = normalizeSettingsChecklistInput_(newConfig);
    if (!normalizedConfig.nhom || !normalizedConfig.ssid || !normalizedConfig.sheetName || isNaN(normalizedConfig.colGio) || isNaN(normalizedConfig.colNgay)) {
      return {
        success: false,
        message: 'Cấu hình không hợp lệ: thiếu Nhóm PT/SSID/Sheet_Name hoặc Col_Gio/Col_Ngay không đúng số'
      };
    }

    // Validate trước khi thêm
    if (shouldValidate) {
      const validation = validateChecklistHeaderForSettings(
        normalizedConfig.ssid,
        normalizedConfig.sheetName,
        normalizedConfig.colMaPT,
        normalizedConfig.colGio,
        normalizedConfig.colNgay,
        normalizedConfig.headersMaPT,
        normalizedConfig.headersGio,
        normalizedConfig.headersNgay
      );

      if (!validation.valid) {
        return {
          success: false,
          message: 'Validate thất bại: ' + validation.errors.join('; ')
        };
      }
    }

    const configSheet = getChecklistConfigSheet_();
    if (!configSheet) {
      return {
        success: false,
        message: 'Sheet CONFIG_CHECKLIST không tìm thấy'
      };
    }

    // Tìm hàng cuối và STT lớn nhất
    const data = configSheet.getDataRange().getValues();
    const headerInfo = findChecklistConfigHeader_(data);
    if (headerInfo.rowIndex === -1) {
      return {
        success: false,
        message: 'CONFIG_CHECKLIST thiếu header: ' + headerInfo.missing.join(', ')
      };
    }
    const idx = headerInfo.indexMap;
    let maxStt = 0;
    for (let i = headerInfo.rowIndex + 1; i < data.length; i++) {
      const stt = parseInt(data[i][idx.STT]) || 0;
      if (stt > maxStt) maxStt = stt;
    }

    // Thêm hàng mới bằng một lần ghi.
    const newRow = data.length + 1;
    var newRowValues = new Array(Math.max(configSheet.getLastColumn(), data[headerInfo.rowIndex].length)).fill('');
    newRowValues[idx.STT] = maxStt + 1;
    newRowValues[idx.Nhom_PT] = normalizedConfig.nhom;
    newRowValues[idx.SSID] = normalizedConfig.ssid;
    newRowValues[idx.SheetName] = normalizedConfig.sheetName;
    newRowValues[idx.Col_MaPT] = checklistIndexForSheet_(normalizedConfig.colMaPT, true);
    newRowValues[idx.Col_Gio] = checklistIndexForSheet_(normalizedConfig.colGio, false);
    newRowValues[idx.Col_Ngay] = checklistIndexForSheet_(normalizedConfig.colNgay, false);
    newRowValues[idx.Status] = normalizedConfig.status || 'ACTIVE';
    newRowValues[idx.ExpectedHeaders_MaPT] = normalizedConfig.headersMaPT.join('|');
    newRowValues[idx.ExpectedHeaders_Gio] = normalizedConfig.headersGio.join('|');
    newRowValues[idx.ExpectedHeaders_Ngay] = normalizedConfig.headersNgay.join('|');
    if (idx.MaPT_Fixed !== undefined) newRowValues[idx.MaPT_Fixed] = normalizedConfig.maPtFixed || '';
    configSheet.getRange(newRow, 1, 1, newRowValues.length).setValues([newRowValues]);

    // Log vào CONFIG_HISTORY
    logConfigChange_('ADD', {
      nhom: normalizedConfig.nhom,
      ssid: normalizedConfig.ssid,
      sheet_name: normalizedConfig.sheetName,
      col_mapt: normalizedConfig.colMaPT,
      col_gio: normalizedConfig.colGio,
      col_ngay: normalizedConfig.colNgay
    }, userSession);

    // Clear cache
    CacheService.getUserCache().remove('CHECKLIST_CONFIG_CACHE');
    EXEC_DATA_CACHE = {};
    bumpSheetVersion_('CONFIG_CHECKLIST');

    return {
      success: true,
      message: 'Thêm file checklist thành công (STT: ' + (maxStt + 1) + ')'
    };
  } catch (e) {
    return {
      success: false,
      message: 'Lỗi khi thêm file: ' + e.message
    };
  }
}

/**
 * Validate cấu trúc header của file checklist
 * Dùng cho Settings UI khi [🔄 Kiểm tra] button
 */
function validateChecklistHeaderForSettings(ssid, sheetName, colMaPT, colGio, colNgay, headersMaPT, headersGio, headersNgay) {
  requireManagerSession_();
  try {
    // Kết nối đến file checklist
    let checklistFile;
    try {
      checklistFile = SpreadsheetApp.openById(ssid);
    } catch (e) {
      return {
        valid: false,
        errors: ['Không thể mở file Google Forms (SSID không hợp lệ): ' + e.message],
        details: []
      };
    }

    const sheet = checklistFile.getSheetByName(sheetName);
    if (!sheet) {
      return {
        valid: false,
        errors: ['Sheet "' + sheetName + '" không tìm thấy trong file'],
        details: []
      };
    }

    colMaPT = parseChecklistIndex_(colMaPT, true);
    colGio = parseChecklistIndex_(colGio, false);
    colNgay = parseChecklistIndex_(colNgay, false);
    headersMaPT = Array.isArray(headersMaPT) ? headersMaPT : splitChecklistExpectedHeaders_(headersMaPT, 'Mã PT');
    headersGio = Array.isArray(headersGio) ? headersGio : splitChecklistExpectedHeaders_(headersGio, 'Giờ');
    headersNgay = Array.isArray(headersNgay) ? headersNgay : splitChecklistExpectedHeaders_(headersNgay, 'Ngày');

    // Lấy header row (row 1)
    const headerRow = sheet.getRange(1, 1, 1, 26).getValues()[0];
    const errors = [];
    const details = [];

    // Validate Col_MaPT
    if (colMaPT === null) {
      details.push('ℹ️ Col_MaPT: bỏ qua (file dùng mã PT cố định hoặc không có cột Mã PT)');
    } else {
      var maPtCheck = validateChecklistHeaderColumn_(headerRow, colMaPT, 'maPt', 'Col_MaPT', headersMaPT);
      if (maPtCheck.valid) details.push(maPtCheck.detail);
      else errors.push(maPtCheck.error);
    }

    // Validate Col_Gio
    var gioCheck = validateChecklistHeaderColumn_(headerRow, colGio, 'gio', 'Col_Gio', headersGio);
    if (gioCheck.valid) details.push(gioCheck.detail);
    else errors.push(gioCheck.error);

    // Validate Col_Ngay
    var ngayCheck = validateChecklistHeaderColumn_(headerRow, colNgay, 'ngay', 'Col_Ngay', headersNgay);
    if (ngayCheck.valid) details.push(ngayCheck.detail);
    else errors.push(ngayCheck.error);

    return {
      valid: errors.length === 0,
      errors: errors,
      details: details
    };
  } catch (e) {
    return {
      valid: false,
      errors: ['Lỗi khi validate: ' + e.message],
      details: []
    };
  }
}

/**
 * Tải lại config từ sheet (xóa cache)
 */
function reloadChecklistConfig() {
  try {
    const userSession = getCurrentUserSession();
    if (!userSession.isLoggedIn || userSession.role !== ROLE_MANAGER) {
      return {
        success: false,
        message: 'Chỉ Quản lý mới được reload cấu hình'
      };
    }

    // Clear cache
    CacheService.getUserCache().remove('CHECKLIST_CONFIG_CACHE');
    EXEC_DATA_CACHE = {};

    return {
      success: true,
      message: 'Reload cấu hình thành công'
    };
  } catch (e) {
    return {
      success: false,
      message: 'Lỗi: ' + e.message
    };
  }
}

/**
 * Lấy lịch sử thay đổi cấu hình từ CONFIG_HISTORY sheet
 */
function getChecklistConfigHistory() {
  try {
    const userSession = getCurrentUserSession();
    if (!userSession.isLoggedIn || userSession.role !== ROLE_MANAGER) {
      return {
        success: false,
        message: 'Chỉ Quản lý mới được xem lịch sử'
      };
    }

    const historySheet = SpreadsheetApp.openById(SPREADSHEET_ID).getSheetByName(CONFIG_HISTORY_SHEET_NAME);
    if (!historySheet) {
      return {
        success: true,
        history: [],
        message: 'Chưa có lịch sử thay đổi'
      };
    }

    const data = historySheet.getDataRange().getValues();
    const history = [];

    for (let i = 2; i < data.length; i++) { // Bỏ qua header
      history.push({
        date: data[i][0],
        time: data[i][1],
        action: data[i][2],
        nhom: data[i][3],
        ssid: data[i][4],
        user: data[i][5],
        notes: data[i][6]
      });
    }

    return {
      success: true,
      history: history.reverse(), // Mới nhất lên trên
      message: 'Tải lịch sử thành công'
    };
  } catch (e) {
    return {
      success: false,
      message: 'Lỗi khi tải lịch sử: ' + e.message
    };
  }
}

/**
 * Ghi log khi có thay đổi cấu hình
 */
function logConfigChange_(action, config, userSession) {
  try {
    const historySheet = SpreadsheetApp.openById(SPREADSHEET_ID).getSheetByName(CONFIG_HISTORY_SHEET_NAME);
    if (!historySheet) return; // Không có sheet history, skip

    const now = new Date();
    const dateStr = Utilities.formatDate(now, Session.getScriptTimeZone(), 'yyyy-MM-dd');
    const timeStr = Utilities.formatDate(now, Session.getScriptTimeZone(), 'HH:mm:ss');

    const newRow = historySheet.getLastRow() + 1;
    historySheet.getRange(newRow, 1, 1, 7).setValues([[
      dateStr,
      timeStr,
      action,
      config.nhom || config.Nhom_PT || '',
      config.ssid || config.SSID || '',
      userSession ? userSession.email : 'Unknown',
      'Sheet: ' + (config.sheet_name || config.Sheet_Name || '') +
        ' | Col: ' + (config.col_mapt || config.Col_MaPT || '0') + ',' +
        (config.col_gio || config.Col_Gio || '0') + ',' +
        (config.col_ngay || config.Col_Ngay || '0')
    ]]);
  } catch (e) {
    Logger.log('Lỗi khi log config change: ' + e.message);
  }
}

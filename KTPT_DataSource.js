// ====================================================================
// KTPT_DataSource.js - Lop doc/ghi du lieu trung gian cho KT_PT
// ====================================================================

function KTPT_getCurrentYear_() {
  return new Date().getFullYear();
}

function KTPT_normalizeText_(value) {
  return String(value || '')
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd');
}

function KTPT_getDefinitionBySheetName_(baseSheetName) {
  const defs = KTPT_getSheetDefinitions();
  const keys = Object.keys(defs);
  for (let i = 0; i < keys.length; i++) {
    if (defs[keys[i]].sheetName === baseSheetName) return defs[keys[i]];
  }
  return null;
}

function KTPT_resolveOperationalSheetName(baseSheetName, dateOrYear) {
  const year = dateOrYear instanceof Date
    ? dateOrYear.getFullYear()
    : (dateOrYear ? parseInt(dateOrYear, 10) : KTPT_getCurrentYear_());
  if (!year || year >= KTPT_getCurrentYear_()) return baseSheetName;
  return baseSheetName + '_' + year;
}

function KTPT_resolveOperationalSpreadsheetId(baseSheetName, dateOrYear) {
  return SPREADSHEET_ID;
}

function KTPT_getCachedRowsSafe_(sheetName) {
  try {
    return getCachedSheetData(sheetName) || [];
  } catch (e) {
    return [];
  }
}

function KTPT_getOperationalSheetData(baseSheetName, startDate, endDate, dateColumnName) {
  const start = parseDateSafe(startDate);
  const end = parseDateSafe(endDate);
  if (isNaN(start.getTime()) || isNaN(end.getTime())) return [];

  const startBoundary = new Date(start);
  startBoundary.setHours(0, 0, 0, 0);
  const endBoundary = new Date(end);
  endBoundary.setHours(23, 59, 59, 999);

  const def = KTPT_getDefinitionBySheetName_(baseSheetName);
  const idColumn = def && def.idColumn ? def.idColumn : '';
  const dateCol = dateColumnName || (def && def.archiveDateColumn) || 'Ngay';
  const years = [];
  for (let y = startBoundary.getFullYear(); y <= endBoundary.getFullYear(); y++) years.push(y);

  let result = [];
  years.forEach(function(year) {
    const sheetName = KTPT_resolveOperationalSheetName(baseSheetName, year);
    const rows = KTPT_getCachedRowsSafe_(sheetName);
    rows.forEach(function(row) {
      const d = parseDateSafe(row[dateCol]);
      const t = d.getTime();
      if (!isNaN(t) && t >= startBoundary.getTime() && t <= endBoundary.getTime()) {
        result.push(row);
      }
    });
  });

  const unique = new Map();
  result.forEach(function(row, index) {
    const key = idColumn && row[idColumn]
      ? String(row[idColumn]).trim()
      : (baseSheetName + '_' + index + '_' + String(row[dateCol] || ''));
    if (!unique.has(key)) unique.set(key, row);
  });
  return Array.from(unique.values()).sort(function(a, b) {
    return parseDateSafe(a[dateCol]).getTime() - parseDateSafe(b[dateCol]).getTime();
  });
}

function KTPT_appendOperationalRow(baseSheetName, rowData, recordDate) {
  const targetSheetName = KTPT_resolveOperationalSheetName(baseSheetName, recordDate || new Date());
  if (targetSheetName !== baseSheetName) {
    throw new Error('Chỉ ghi mới vào sheet hiện hành: ' + baseSheetName);
  }
  return appendRowToSheet(baseSheetName, rowData);
}

function KTPT_updateOperationalRecord(baseSheetName, idColumn, idValue, updateFields) {
  return updateRowInSheet(baseSheetName, idColumn, idValue, updateFields);
}

function KTPT_parseMaPtList(value) {
  return String(value || '')
    .split(',')
    .map(function(item) { return item.trim(); })
    .filter(Boolean);
}

function KTPT_rangesOverlap_(startA, endA, startB, endB) {
  const aStart = parseDateSafe(startA).getTime();
  const aEnd = parseDateSafe(endA).getTime();
  const bStart = parseDateSafe(startB).getTime();
  const bEnd = parseDateSafe(endB).getTime();
  if ([aStart, aEnd, bStart, bEnd].some(isNaN)) return false;
  return aStart < bEnd && bStart < aEnd;
}

function KTPT_getNhomPtKtConfigMap() {
  const rows = KTPT_getCachedRowsSafe_(SHEET_NAMES.DM_NHOM_PT_KT);
  const map = {};
  rows.forEach(function(row) {
    const key = KTPT_normalizeText_(row.Nhom_PT);
    if (!key) return;
    map[key] = {
      nhomPt: String(row.Nhom_PT || '').trim(),
      kieuChiemDung: String(row.Kieu_Chiem_Dung || '').trim() || KTPT_KIEU_CHIEM_DUNG.SHARED,
      kiemTraTrung: String(row.Kiem_Tra_Trung || '').trim() || KTPT_KIEM_TRA_TRUNG.WARNING,
      ghiChu: String(row.Ghi_Chu || '').trim()
    };
  });
  return map;
}

function KTPT_getNhomPtKtConfig(nhomPt) {
  const map = KTPT_getNhomPtKtConfigMap();
  const key = KTPT_normalizeText_(nhomPt);
  return map[key] || {
    nhomPt: String(nhomPt || '').trim(),
    kieuChiemDung: KTPT_KIEU_CHIEM_DUNG.SHARED,
    kiemTraTrung: KTPT_KIEM_TRA_TRUNG.WARNING,
    ghiChu: 'Cấu hình mặc định khi chưa có trong DM_Nhom_PT_KT'
  };
}

function KTPT_checkAllocationOverlap(candidate) {
  const nhomPtConfig = KTPT_getNhomPtKtConfig(candidate.Nhom_PT);
  if (nhomPtConfig.kiemTraTrung === KTPT_KIEM_TRA_TRUNG.ALLOW) {
    return { level: 'ALLOW', conflicts: [] };
  }

  const maPts = new Set(KTPT_parseMaPtList(candidate.Ma_PT));
  if (maPts.size === 0) return { level: nhomPtConfig.kiemTraTrung, conflicts: [] };

  const start = parseDateSafe(candidate.TG_BD);
  const end = parseDateSafe(candidate.TG_KT);
  if (isNaN(start.getTime()) || isNaN(end.getTime())) {
    return { level: nhomPtConfig.kiemTraTrung, conflicts: [] };
  }

  // Doc ca cac dong bat dau truoc khoang dang kiem tra, vi chung van co the keo dai va giao nhau.
  const sheetNames = [];
  for (let year = start.getFullYear() - 1; year <= end.getFullYear(); year++) {
    const name = KTPT_resolveOperationalSheetName(SHEET_NAMES.BO_TRI_PT, year);
    if (sheetNames.indexOf(name) === -1) sheetNames.push(name);
  }
  const rows = [];
  const seenMaBt = {};
  sheetNames.forEach(function(sheetName) {
    KTPT_getCachedRowsSafe_(sheetName).forEach(function(row) {
      const key = String(row.Ma_BT || '').replace(/^'/, '').trim();
      if (key && seenMaBt[key]) return;
      if (key) seenMaBt[key] = true;
      rows.push(row);
    });
  });
  const conflicts = [];
  rows.forEach(function(row) {
    if (String(row.Trang_Thai_Dong || '').trim() === KTPT_TRANG_THAI_DONG.HUY) return;
    if (candidate.Ma_BT && String(row.Ma_BT || '').trim() === String(candidate.Ma_BT).trim()) return;
    if (!KTPT_rangesOverlap_(candidate.TG_BD, candidate.TG_KT, row.TG_BD, row.TG_KT)) return;
    const rowPts = KTPT_parseMaPtList(row.Ma_PT);
    rowPts.forEach(function(pt) {
      if (maPts.has(pt)) {
        conflicts.push({
          maPt: pt,
          maBt: row.Ma_BT || '',
          maCc: row.Ma_CC || '',
          loaiBoTri: row.Loai_Bo_Tri || '',
          khuVuc: row.Khu_Vuc || '',
          tgBd: row.TG_BD || '',
          tgKt: row.TG_KT || ''
        });
      }
    });
  });
  return { level: nhomPtConfig.kiemTraTrung, conflicts: conflicts };
}

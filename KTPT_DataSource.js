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
    return getCachedSheetData_(sheetName) || [];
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
  return appendRowToSheet_(baseSheetName, rowData);
}

function KTPT_updateOperationalRecord(baseSheetName, idColumn, idValue, updateFields) {
  return updateRowInSheet_(baseSheetName, idColumn, idValue, updateFields);
}

/**
 * Ghi KH_Tau va Bo_Tri_PT trong mot giao dich logic.
 * Tat ca du lieu phai duoc validate truoc khi goi ham nay. Neu mot thao tac ghi
 * bi loi, cac dong vua them va dong KH_Tau vua cap nhat se duoc khoi phuc.
 */
function KTPT_commitPlanEntriesAtomic_(transaction) {
  const tx = transaction || {};
  const boTriRows = tx.boTriRows || [];
  const tauInsert = tx.tauInsert || null;
  const tauUpdate = tx.tauUpdate || null;
  const maCc = String(tx.maCc || (tauInsert && tauInsert.Ma_CC) || '').replace(/^'/, '').trim();
  const lock = LockService.getScriptLock();
  let tauSheet = null;
  let boTriSheet = null;
  let tauStartRow = 0;
  let boTriStartRow = 0;
  let tauInserted = false;
  let boTriInserted = 0;
  let tauUpdatedRow = 0;
  let tauOriginalValues = null;

  function toSheetRow_(headers, rowData, stt) {
    const values = new Array(headers.length).fill('');
    const sttIndex = headers.indexOf('STT');
    if (sttIndex !== -1) values[sttIndex] = stt;
    Object.keys(rowData || {}).forEach(function(key) {
      const index = headers.indexOf(key);
      if (index === -1) return;
      let value = rowData[key];
      if ((String(key).indexOf('Ma_') !== -1 || String(key).indexOf('_Ref') !== -1) && value !== null && value !== undefined) {
        value = formatAsText(value);
      }
      values[index] = value;
    });
    return values;
  }

  function nextStt_(sheet, headers) {
    const sttIndex = headers.indexOf('STT');
    const lastRow = sheet.getLastRow();
    if (lastRow <= 3) return 1;
    if (sttIndex === -1) return lastRow - 2;
    return (parseInt(sheet.getRange(lastRow, sttIndex + 1).getValue(), 10) || 0) + 1;
  }

  try {
    lock.waitLock(30000);
    const ss = getSS_();
    tauSheet = ss.getSheetByName(SHEET_NAMES.KH_TAU);
    boTriSheet = ss.getSheetByName(SHEET_NAMES.BO_TRI_PT);
    if (!tauSheet || !boTriSheet) throw new Error('Khong tim thay sheet KH_Tau hoac Bo_Tri_PT.');

    const tauHeaders = getSheetHeaders_(SHEET_NAMES.KH_TAU);
    const boTriHeaders = getSheetHeaders_(SHEET_NAMES.BO_TRI_PT);
    tauStartRow = tauSheet.getLastRow();
    boTriStartRow = boTriSheet.getLastRow();

    if (tx.planPeriod || tx.sourceImportPeriod) {
      const period = tx.planPeriod || tx.sourceImportPeriod;
      const periodMaCc = String(period.Ma_CC || maCc).replace(/^'/, '').trim();
      const periodShift = String(period.Ca_KH || '').trim().toUpperCase();
      function dateKey_(value) {
        if (!value) return '';
        const date = value instanceof Date ? value : new Date(value);
        if (isNaN(date.getTime())) return String(value).slice(0, 10);
        const pad = function(number) { return String(number).padStart(2, '0'); };
        return date.getFullYear() + '-' + pad(date.getMonth() + 1) + '-' + pad(date.getDate());
      }
      const periodDate = dateKey_(period.Ngay_Ca);
      const existingData = boTriSheet.getDataRange().getValues();
      const indexes = {
        maCc: boTriHeaders.indexOf('Ma_CC'),
        ngayCa: boTriHeaders.indexOf('Ngay_Ca'),
        tgBd: boTriHeaders.indexOf('TG_BD'),
        caKh: boTriHeaders.indexOf('Ca_KH'),
        status: boTriHeaders.indexOf('Trang_Thai_Dong'),
        type: boTriHeaders.indexOf('Loai_Bo_Tri')
      };
      const duplicated = existingData.slice(3).some(function(row) {
        const rowMaCc = indexes.maCc === -1 ? '' : String(row[indexes.maCc] || '').replace(/^'/, '').trim();
        const rowDate = dateKey_(indexes.ngayCa === -1 ? (indexes.tgBd === -1 ? '' : row[indexes.tgBd]) : row[indexes.ngayCa]);
        const rowShift = indexes.caKh === -1 ? '' : String(row[indexes.caKh] || '').trim().toUpperCase();
        const rowStatus = indexes.status === -1 ? '' : String(row[indexes.status] || '').trim().toUpperCase();
        const rowType = indexes.type === -1 ? 'TAU' : String(row[indexes.type] || '').trim().toUpperCase();
        return rowMaCc === periodMaCc && rowDate === periodDate && rowShift === periodShift && rowStatus !== 'HUY' && rowType === 'TAU';
      });
      if (duplicated) throw new Error('Ky ke hoach ' + periodMaCc + ' - ' + periodDate + ' - ' + periodShift + ' da duoc nhap; khong tao them du lieu trung.');
    }

    if (tauInsert) {
      const values = toSheetRow_(tauHeaders, tauInsert, nextStt_(tauSheet, tauHeaders));
      tauSheet.getRange(tauStartRow + 1, 1, 1, values.length).setValues([values]);
      tauInserted = true;
    } else if (tauUpdate) {
      const data = tauSheet.getDataRange().getValues();
      const maCcIndex = tauHeaders.indexOf('Ma_CC');
      if (maCcIndex === -1) throw new Error('Sheet KH_Tau thieu cot Ma_CC.');
      for (let index = 3; index < data.length; index++) {
        if (String(data[index][maCcIndex]).replace(/^'/, '').trim() !== maCc) continue;
        tauUpdatedRow = index + 1;
        tauOriginalValues = data[index].slice();
        const updated = tauOriginalValues.slice();
        Object.keys(tauUpdate).forEach(function(key) {
          const column = tauHeaders.indexOf(key);
          if (column === -1) return;
          let value = tauUpdate[key];
          if ((String(key).indexOf('Ma_') !== -1 || String(key).indexOf('_Ref') !== -1) && value !== null && value !== undefined) value = formatAsText(value);
          updated[column] = value;
        });
        tauSheet.getRange(tauUpdatedRow, 1, 1, updated.length).setValues([updated]);
        break;
      }
      if (!tauUpdatedRow) throw new Error('Khong tim thay KH_Tau can cap nhat: ' + maCc + '.');
    }

    if (boTriRows.length) {
      const firstStt = nextStt_(boTriSheet, boTriHeaders);
      const values = boTriRows.map(function(row, index) {
        return toSheetRow_(boTriHeaders, row, firstStt + index);
      });
      boTriSheet.getRange(boTriStartRow + 1, 1, values.length, boTriHeaders.length).setValues(values);
      boTriInserted = values.length;
    }

    invalidateSheetCaches_(SHEET_NAMES.KH_TAU);
    invalidateSheetCaches_(SHEET_NAMES.BO_TRI_PT);
    return { success: true, tauInserted: tauInserted, boTriInserted: boTriInserted };
  } catch (error) {
    const rollbackErrors = [];
    try {
      if (boTriSheet && boTriInserted > 0) boTriSheet.deleteRows(boTriStartRow + 1, boTriInserted);
    } catch (rollbackBoTriError) {
      rollbackErrors.push('Bo_Tri_PT: ' + rollbackBoTriError.message);
    }
    try {
      if (tauSheet && tauInserted) tauSheet.deleteRow(tauStartRow + 1);
      else if (tauSheet && tauUpdatedRow && tauOriginalValues) tauSheet.getRange(tauUpdatedRow, 1, 1, tauOriginalValues.length).setValues([tauOriginalValues]);
    } catch (rollbackTauError) {
      rollbackErrors.push('KH_Tau: ' + rollbackTauError.message);
    }
    try {
      invalidateSheetCaches_(SHEET_NAMES.KH_TAU);
      invalidateSheetCaches_(SHEET_NAMES.BO_TRI_PT);
    } catch (ignoreCacheError) {}
    const suffix = rollbackErrors.length ? ' Loi hoan tac: ' + rollbackErrors.join('; ') : '';
    throw new Error('Khong luu du lieu vi giao dich bi loi: ' + error.message + suffix);
  } finally {
    if (lock.hasLock()) lock.releaseLock();
  }
}

/** Xoa vat ly nhieu dong theo dieu kien. Chi dung sau khi UI da xac nhan ro pham vi. */
function KTPT_deleteOperationalRows_(baseSheetName, predicate) {
  if (typeof predicate !== 'function') throw new Error('Dieu kien xoa khong hop le.');
  const lock = LockService.getScriptLock();
  lock.waitLock(30000);
  try {
    const sheet = getSS_().getSheetByName(baseSheetName);
    if (!sheet) throw new Error('Khong tim thay sheet: ' + baseSheetName + '.');
    const lastRow = sheet.getLastRow();
    const lastColumn = sheet.getLastColumn();
    if (lastRow < 4 || lastColumn < 1) return { success: true, deleted: 0 };
    const headers = sheet.getRange(3, 1, 1, lastColumn).getValues()[0].map(function(x) { return String(x || '').trim(); });
    const values = sheet.getRange(4, 1, lastRow - 3, lastColumn).getValues();
    const rowsToDelete = [];
    values.forEach(function(valuesRow, index) {
      const record = {};
      headers.forEach(function(header, columnIndex) { if (header) record[header] = valuesRow[columnIndex]; });
      if (predicate(record)) rowsToDelete.push(index + 4);
    });
    rowsToDelete.sort(function(a, b) { return b - a; }).forEach(function(rowNumber) { sheet.deleteRow(rowNumber); });
    if (rowsToDelete.length && typeof invalidateSheetCaches === 'function') invalidateSheetCaches_(baseSheetName);
    return { success: true, deleted: rowsToDelete.length };
  } finally {
    lock.releaseLock();
  }
}

function KTPT_parseMaPtList(value) {
  return String(value || '')
    .split(',')
    .map(function(item) { return item.replace(/^'/, '').trim(); })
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

  const maPts = new Set(KTPT_parseMaPtList(candidate.Ma_PT).map(function(code) { return code.toUpperCase(); }));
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
      if (maPts.has(pt.toUpperCase())) {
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

/**
 * Kiem tra lich sua chua tai Thoi_Diem_Lap_KH.
 * TG_BD/TG_KT chi dung cho kiem tra trung lich bo tri, khong dung de suy doan
 * trang thai PT trong tuong lai.
 */
function KTPT_checkEquipmentRepairOverlap(candidate) {
  if (!SHEET_NAMES.NK_SC) return { conflicts: [] };
  const maPts = new Set(KTPT_parseMaPtList(candidate && candidate.Ma_PT).map(function(code) { return code.toUpperCase(); }));
  const plannedAt = parseDateSafe(candidate && candidate.Thoi_Diem_Lap_KH);
  if (!maPts.size || isNaN(plannedAt.getTime())) {
    return { mode: 'PLANNED_AT', checkAt: '', conflicts: [] };
  }
  const checkAt = plannedAt;
  const sheetNames = [];
  for (let year = plannedAt.getFullYear() - 1; year <= plannedAt.getFullYear(); year++) {
    const name = KTPT_resolveOperationalSheetName(SHEET_NAMES.NK_SC, year);
    if (sheetNames.indexOf(name) === -1) sheetNames.push(name);
  }
  const conflicts = [];
  const seen = {};
  sheetNames.forEach(function(sheetName) {
    KTPT_getCachedRowsSafe_(sheetName).forEach(function(row) {
      const maPt = String(row.Ma_PT_Ref || '').replace(/^'/, '').trim();
      const maNk = String(row.Ma_NK || '').replace(/^'/, '').trim();
      if (!maPts.has(maPt.toUpperCase())) return;
      if (KTPT_normalizeText_(row.Trang_Thai).indexOf('huy') !== -1) return;
      const repairStart = parseDateSafe(row.Ngay_Gio_BD);
      const repairEnd = parseDateSafe(row.Ngay_Gio_HT);
      if (isNaN(repairStart.getTime())) return;
      const overlaps = repairStart.getTime() <= checkAt.getTime()
        && (isNaN(repairEnd.getTime()) || repairEnd.getTime() > checkAt.getTime());
      const key = maNk || [maPt, repairStart.getTime(), repairEnd.getTime()].join('|');
      if (!overlaps || seen[key]) return;
      seen[key] = true;
      conflicts.push({
        maPt: maPt,
        maNk: maNk,
        tgBd: row.Ngay_Gio_BD || '',
        tgKt: row.Ngay_Gio_HT || '',
        moTa: row.Mo_Ta_HH || ''
      });
    });
  });
  return {
    mode: 'PLANNED_AT',
    checkAt: plannedAt,
    conflicts: conflicts
  };
}

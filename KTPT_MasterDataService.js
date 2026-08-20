// ====================================================================
// KTPT_MasterDataService.js - Setup va danh muc KT_PT
// ====================================================================

function KTPT_migrateBoTriHeader_(sheet) {
  if (!sheet || sheet.getLastRow() < KTPT_HEADER_ROW) return false;
  const lastCol = Math.max(sheet.getLastColumn(), 1);
  const headers = sheet.getRange(KTPT_HEADER_ROW, 1, 1, lastCol).getValues()[0].map(function(h) {
    return String(h || '').trim();
  });
  const oldIndex = headers.indexOf('Ngay');
  const newIndex = headers.indexOf('Ngay_Ca');
  if (oldIndex !== -1 && newIndex === -1) {
    sheet.getRange(KTPT_HEADER_ROW, oldIndex + 1).setValue('Ngay_Ca');
    invalidateSheetCaches_(SHEET_NAMES.BO_TRI_PT);
    return true;
  }
  return false;
}

function KTPT_inferCaKh_(tgBd, ghiChu) {
  const note = KTPT_normalizeText_(ghiChu || '');
  if (note.indexOf('ca: dem') !== -1 || note.indexOf('ca dem') !== -1) return 'DEM';
  if (note.indexOf('ca: ngay') !== -1 || note.indexOf('ca ngay') !== -1) return 'NGAY';
  const d = parseDateSafe(tgBd);
  if (isNaN(d.getTime())) return '';
  return d.getHours() >= 18 || d.getHours() < 6 ? 'DEM' : 'NGAY';
}

function KTPT_inferNgayCa_(value, tgBd, ca) {
  let d = parseDateSafe(value || tgBd);
  if (isNaN(d.getTime())) return '';
  d = new Date(d.getFullYear(), d.getMonth(), d.getDate());
  const start = parseDateSafe(tgBd);
  if (ca === 'DEM' && !isNaN(start.getTime()) && start.getHours() < 6 && !value) d.setDate(d.getDate() - 1);
  return d;
}

function KTPT_inferThoiDiemLapKh_(ngayCa, ca) {
  const d = parseDateSafe(ngayCa);
  if (isNaN(d.getTime())) return '';
  const result = new Date(d.getFullYear(), d.getMonth(), d.getDate(), 14, 0, 0, 0);
  if (ca === 'NGAY') result.setDate(result.getDate() - 1);
  return result;
}

function KTPT_inferLoaiDieuChinh_(reason) {
  const value = String(reason || '').trim();
  if (value === 'HU_HONG_THAY_THE') return 'THAY_THE_PT';
  if (value === 'DIEU_CHUYEN_HO_TRO') return 'CHUYEN_PT';
  if (value === 'BO_SUNG_DAP_UNG_NHU_CAU') return 'BO_SUNG_PT';
  if (value === 'DIEU_CHINH_NHU_CAU') return 'DIEU_CHINH_NHU_CAU';
  if (value === 'HET_NHU_CAU') return 'RUT_PT';
  return '';
}

function KTPT_backfillBoTriPlanningMeta_(sheet) {
  if (!sheet || sheet.getLastRow() < KTPT_DATA_START_ROW) return { updatedRows: 0, reassignedMaBt: 0 };
  const range = sheet.getDataRange();
  const values = range.getValues();
  const headers = values[KTPT_HEADER_ROW - 1].map(function(h) { return String(h || '').trim(); });
  const col = function(name) { return headers.indexOf(name); };
  const required = ['Ma_BT', 'Ma_KH_Ca', 'Ma_CC', 'Thoi_Diem_Lap_KH', 'Ngay_Ca', 'Ca_KH', 'Nhom_PT', 'Loai_Bo_Tri', 'Khu_Vuc', 'TG_BD', 'Ly_Do_Dieu_Chinh', 'Loai_Dieu_Chinh', 'Ghi_Chu'];
  if (required.some(function(name) { return col(name) === -1; })) return { updatedRows: 0, reassignedMaBt: 0 };

  const usedMaBt = {};
  const usedMaKh = {};
  const groupMaKh = {};
  const seenMaBt = {};
  let updatedRows = 0;
  let reassignedMaBt = 0;

  for (let i = KTPT_DATA_START_ROW - 1; i < values.length; i++) {
    const row = values[i];
    const oldMaBt = String(row[col('Ma_BT')] || '').replace(/^'/, '').trim();
    const oldMaKh = String(row[col('Ma_KH_Ca')] || '').replace(/^'/, '').trim();
    if (oldMaBt) usedMaBt[oldMaBt] = true;
    if (oldMaKh) usedMaKh[oldMaKh] = true;
  }

  for (let i = KTPT_DATA_START_ROW - 1; i < values.length; i++) {
    const row = values[i];
    let changed = false;
    let ca = String(row[col('Ca_KH')] || '').trim().toUpperCase();
    if (!ca) {
      ca = KTPT_inferCaKh_(row[col('TG_BD')], row[col('Ghi_Chu')]);
      if (ca) { row[col('Ca_KH')] = ca; changed = true; }
    }
    let ngayCa = row[col('Ngay_Ca')];
    if (!ngayCa) {
      ngayCa = KTPT_inferNgayCa_(ngayCa, row[col('TG_BD')], ca);
      if (ngayCa) { row[col('Ngay_Ca')] = ngayCa; changed = true; }
    }
    if (!row[col('Thoi_Diem_Lap_KH')]) {
      const plannedAt = KTPT_inferThoiDiemLapKh_(ngayCa, ca);
      if (plannedAt) { row[col('Thoi_Diem_Lap_KH')] = plannedAt; changed = true; }
    }
    if (!String(row[col('Loai_Dieu_Chinh')] || '').trim() && String(row[col('Ly_Do_Dieu_Chinh')] || '').trim()) {
      row[col('Loai_Dieu_Chinh')] = KTPT_inferLoaiDieuChinh_(row[col('Ly_Do_Dieu_Chinh')]);
      changed = true;
    }
    if (!String(row[col('Ma_KH_Ca')] || '').replace(/^'/, '').trim() && ca && ngayCa) {
      const owner = String(row[col('Ma_CC')] || row[col('Khu_Vuc')] || row[col('Loai_Bo_Tri')] || '').replace(/^'/, '').trim();
      const dateKey = Utilities.formatDate(parseDateSafe(ngayCa), Session.getScriptTimeZone(), 'yyyyMMdd');
      const groupKey = [owner, dateKey, ca].join('||');
      if (!groupMaKh[groupKey]) {
        groupMaKh[groupKey] = KTPT_generateMaKHC({
          Loai_Bo_Tri: row[col('Loai_Bo_Tri')],
          Ngay_Ca: ngayCa,
          Ca_KH: ca
        }, usedMaKh);
      }
      row[col('Ma_KH_Ca')] = groupMaKh[groupKey];
      changed = true;
    }

    const maBt = String(row[col('Ma_BT')] || '').replace(/^'/, '').trim();
    if (maBt) {
      if (seenMaBt[maBt]) {
        const maLoai = KTPT_getMaLoaiBoTri_(row[col('Loai_Bo_Tri')]);
        const datePart = KTPT_formatYYMMDD_(ngayCa || row[col('TG_BD')]);
        row[col('Ma_BT')] = KTPT_nextIdFromUsed_('BT-' + maLoai + '-' + datePart + '-', 3, usedMaBt);
        reassignedMaBt += 1;
        changed = true;
      } else {
        seenMaBt[maBt] = true;
      }
    }
    if (changed) updatedRows += 1;
  }

  if (updatedRows) {
    range.setValues(values);
    invalidateSheetCaches_(SHEET_NAMES.BO_TRI_PT);
  }
  return { updatedRows: updatedRows, reassignedMaBt: reassignedMaBt };
}

function KTPT_createSheetIfMissing_(definition) {
  const ss = getSS_();
  let sheet = ss.getSheetByName(definition.sheetName);
  if (!sheet) {
    sheet = ss.insertSheet(definition.sheetName);
    sheet.setFrozenRows(KTPT_HEADER_ROW);
  }

  const lastCol = Math.max(sheet.getLastColumn(), 1);
  const existingHeaders = sheet.getLastRow() >= KTPT_HEADER_ROW
    ? sheet.getRange(KTPT_HEADER_ROW, 1, 1, lastCol).getValues()[0].map(function(h) { return String(h || '').trim(); })
    : [];

  if (existingHeaders.filter(Boolean).length === 0) {
    sheet.getRange(KTPT_HEADER_ROW, 1, 1, definition.headers.length).setValues([definition.headers]);
    invalidateSheetCaches_(definition.sheetName);
    return { sheetName: definition.sheetName, created: true, addedColumns: definition.headers };
  }

  if (definition.sheetName === SHEET_NAMES.BO_TRI_PT) KTPT_migrateBoTriHeader_(sheet);

  const result = ensureSheetColumns_(definition.sheetName, definition.headers);
  return { sheetName: definition.sheetName, created: false, addedColumns: result.missing || [] };
}

function KTPT_seedDefaultsIfEmpty_(definitionKey, definition) {
  const defaults = KTPT_getDefaultMasterRows_()[definitionKey] || [];
  if (!defaults.length) return 0;
  const sheet = getSS_().getSheetByName(definition.sheetName);
  if (!sheet) return 0;
  if (sheet.getLastRow() >= KTPT_DATA_START_ROW) return 0;
  defaults.forEach(function(row) {
    appendRowToSheet_(definition.sheetName, row);
  });
  return defaults.length;
}

function KTPT_migrateTauPlannedTimes_() {
  const sheet = getSS_().getSheetByName(SHEET_NAMES.KH_TAU);
  if (!sheet || sheet.getLastRow() < KTPT_DATA_START_ROW) return { updatedRows: 0 };
  const headers = getSheetHeaders_(SHEET_NAMES.KH_TAU).map(function(h) { return String(h || '').trim(); });
  const indexes = {};
  ['TG_CC', 'TG_RC', 'TG_CC_Du_Kien', 'TG_RC_Du_Kien', 'Thoi_Diem_Xac_Nhan'].forEach(function(name) {
    indexes[name] = headers.indexOf(name);
  });
  if (Object.keys(indexes).some(function(name) { return indexes[name] < 0; })) return { updatedRows: 0 };
  const rowCount = sheet.getLastRow() - KTPT_DATA_START_ROW + 1;
  const range = sheet.getRange(KTPT_DATA_START_ROW, 1, rowCount, headers.length);
  const values = range.getValues();
  const migratedAt = new Date();
  let updatedRows = 0;
  values.forEach(function(row) {
    let changed = false;
    if (row[indexes.TG_CC] && !row[indexes.TG_CC_Du_Kien]) { row[indexes.TG_CC_Du_Kien] = row[indexes.TG_CC]; changed = true; }
    if (row[indexes.TG_RC] && !row[indexes.TG_RC_Du_Kien]) { row[indexes.TG_RC_Du_Kien] = row[indexes.TG_RC]; changed = true; }
    if ((row[indexes.TG_CC] || row[indexes.TG_RC]) && !row[indexes.Thoi_Diem_Xac_Nhan]) {
      row[indexes.Thoi_Diem_Xac_Nhan] = migratedAt;
      changed = true;
    }
    if (changed) updatedRows++;
  });
  if (updatedRows) {
    range.setValues(values);
    invalidateSheetCaches_(SHEET_NAMES.KH_TAU);
  }
  return { updatedRows: updatedRows };
}

function KTPT_migrateBoTriConfirmation_() {
  const sheet = getSS_().getSheetByName(SHEET_NAMES.BO_TRI_PT);
  if (!sheet || sheet.getLastRow() < KTPT_DATA_START_ROW) return { updatedRows: 0 };
  const headers = getSheetHeaders_(SHEET_NAMES.BO_TRI_PT).map(function(h) { return String(h || '').trim(); });
  const statusIndex = headers.indexOf('Trang_Thai_Xac_Nhan');
  const timeIndex = headers.indexOf('Thoi_Diem_Xac_Nhan_Thuc_Te');
  if (statusIndex < 0 || timeIndex < 0) return { updatedRows: 0 };
  const rowCount = sheet.getLastRow() - KTPT_DATA_START_ROW + 1;
  const range = sheet.getRange(KTPT_DATA_START_ROW, 1, rowCount, headers.length);
  const values = range.getValues();
  const migratedAt = new Date();
  let updatedRows = 0;
  values.forEach(function(row) {
    if (!String(row[statusIndex] || '').trim()) {
      row[statusIndex] = 'DA_XAC_NHAN';
      if (!row[timeIndex]) row[timeIndex] = migratedAt;
      updatedRows++;
    }
  });
  if (updatedRows) {
    range.setValues(values);
    invalidateSheetCaches_(SHEET_NAMES.BO_TRI_PT);
  }
  return { updatedRows: updatedRows };
}

// Container productivity is measured by completed container moves, not TEU.
// Keep existing non-container units untouched and migrate only rows that are
// explicitly identified as Container/Cont.
function KTPT_migrateContainerUnit_() {
  const targets = [
    { sheetName: SHEET_NAMES.DM_LOAI_HANG_HOA, goodsColumn: 'Loai_Hang_Hoa', unitColumn: 'Don_Vi_SL_Mac_Dinh' },
    { sheetName: SHEET_NAMES.KH_TAU, goodsColumn: 'Loai_Hang_Hoa', unitColumn: 'Don_Vi_SL' }
  ];
  let updatedRows = 0;
  targets.forEach(function(target) {
    const sheet = getSS_().getSheetByName(target.sheetName);
    if (!sheet || sheet.getLastRow() < KTPT_DATA_START_ROW) return;
    const headers = getSheetHeaders_(target.sheetName).map(function(h) { return String(h || '').trim(); });
    const goodsIndex = headers.indexOf(target.goodsColumn);
    const unitIndex = headers.indexOf(target.unitColumn);
    if (goodsIndex < 0 || unitIndex < 0) return;
    const rowCount = sheet.getLastRow() - KTPT_DATA_START_ROW + 1;
    const range = sheet.getRange(KTPT_DATA_START_ROW, 1, rowCount, headers.length);
    const values = range.getValues();
    let changed = false;
    values.forEach(function(row) {
      const goods = KTPT_normalizeText_(row[goodsIndex]);
      const unit = String(row[unitIndex] || '').trim().toUpperCase();
      if ((goods === 'container' || goods === 'cont') && unit === 'TEU') {
        row[unitIndex] = 'CONT';
        updatedRows += 1;
        changed = true;
      }
    });
    if (changed) {
      range.setValues(values);
      invalidateSheetCaches_(target.sheetName);
    }
  });
  return { updatedRows: updatedRows };
}

function KTPT_setupFoundationSheets() {
  const confirmationMigration = typeof KTPT_migrateUnifiedConfirmationQueue_ === 'function'
    ? KTPT_migrateUnifiedConfirmationQueue_()
    : { migratedRows: 0 };
  const defs = KTPT_getSheetDefinitions();
  const result = [];
  Object.keys(defs).forEach(function(key) {
    const setup = KTPT_createSheetIfMissing_(defs[key]);
    const seeded = KTPT_seedDefaultsIfEmpty_(key, defs[key]);
    setup.seededRows = seeded;
    result.push(setup);
  });
  const boTriSheet = getSS_().getSheetByName(SHEET_NAMES.BO_TRI_PT);
  const migration = KTPT_backfillBoTriPlanningMeta_(boTriSheet);
  const tauTimeMigration = KTPT_migrateTauPlannedTimes_();
  const allocationConfirmationMigration = KTPT_migrateBoTriConfirmation_();
  const containerUnitMigration = KTPT_migrateContainerUnit_();
  return {
    success: true,
    message: 'Đã kiểm tra/tạo các sheet nền KT_PT.',
    sheets: result,
    boTriMigration: migration,
    tauTimeMigration: tauTimeMigration,
    confirmationMigration: confirmationMigration,
    allocationConfirmationMigration: allocationConfirmationMigration,
    containerUnitMigration: containerUnitMigration
  };
}

function KTPT_getFoundationStatus() {
  const defs = KTPT_getSheetDefinitions();
  const ss = getSS_();
  return Object.keys(defs).map(function(key) {
    const def = defs[key];
    const sheet = ss.getSheetByName(def.sheetName);
    const headers = sheet ? getSheetHeaders_(def.sheetName).map(function(h) { return String(h || '').trim(); }) : [];
    const missing = def.headers.filter(function(h) { return headers.indexOf(h) === -1; });
    return {
      key: key,
      sheetName: def.sheetName,
      exists: !!sheet,
      missingColumns: missing,
      rowCount: sheet ? Math.max(sheet.getLastRow() - KTPT_HEADER_ROW, 0) : 0
    };
  });
}

function KTPT_getMasterDataInit() {
  const equipmentRows = KTPT_getCachedRowsSafe_(SHEET_NAMES.DM_PT);
  return {
    cauCang: KTPT_getCachedRowsSafe_(SHEET_NAMES.DM_CAU_CANG),
    loaiHangHoa: KTPT_getCachedRowsSafe_(SHEET_NAMES.DM_LOAI_HANG_HOA),
    loaiBoTri: KTPT_getCachedRowsSafe_(SHEET_NAMES.DM_LOAI_BO_TRI),
    nhomPtKt: KTPT_getCachedRowsSafe_(SHEET_NAMES.DM_NHOM_PT_KT),
    equipmentList: equipmentRows.map(function(pt) {
      return {
        Ma_PT: String(pt.Ma_PT || '').replace(/^'/, '').trim(),
        Ten_PT: String(pt.Ten_PT || '').trim(),
        Nhom_PT: String(pt.Nhom_PT || '').trim(),
        Trang_thai: String(pt.Trang_thai || '').trim(),
        Co_The_Bo_Tri: typeof isEquipmentAssignable_ === 'function' ? isEquipmentAssignable_(pt) : true
      };
    }).filter(function(pt) {
      return !!pt.Ma_PT;
    }),
    equipmentGroups: Array.from(new Set(equipmentRows.map(function(pt) {
      return String(pt.Nhom_PT || '').trim();
    }).filter(Boolean))).sort()
  };
}

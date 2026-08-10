// ====================================================================
// KTPT_MasterDataService.js - Setup va danh muc KT_PT
// ====================================================================

function KTPT_createSheetIfMissing_(definition) {
  const ss = getSS();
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
    invalidateSheetCaches(definition.sheetName);
    return { sheetName: definition.sheetName, created: true, addedColumns: definition.headers };
  }

  const result = ensureSheetColumns_(definition.sheetName, definition.headers);
  return { sheetName: definition.sheetName, created: false, addedColumns: result.missing || [] };
}

function KTPT_seedDefaultsIfEmpty_(definitionKey, definition) {
  const defaults = KTPT_getDefaultMasterRows_()[definitionKey] || [];
  if (!defaults.length) return 0;
  const sheet = getSS().getSheetByName(definition.sheetName);
  if (!sheet) return 0;
  if (sheet.getLastRow() >= KTPT_DATA_START_ROW) return 0;
  defaults.forEach(function(row) {
    appendRowToSheet(definition.sheetName, row);
  });
  return defaults.length;
}

function KTPT_setupFoundationSheets() {
  const defs = KTPT_getSheetDefinitions();
  const result = [];
  Object.keys(defs).forEach(function(key) {
    const setup = KTPT_createSheetIfMissing_(defs[key]);
    const seeded = KTPT_seedDefaultsIfEmpty_(key, defs[key]);
    setup.seededRows = seeded;
    result.push(setup);
  });
  return {
    success: true,
    message: 'Đã kiểm tra/tạo các sheet nền KT_PT.',
    sheets: result
  };
}

function KTPT_getFoundationStatus() {
  const defs = KTPT_getSheetDefinitions();
  const ss = getSS();
  return Object.keys(defs).map(function(key) {
    const def = defs[key];
    const sheet = ss.getSheetByName(def.sheetName);
    const headers = sheet ? getSheetHeaders(def.sheetName).map(function(h) { return String(h || '').trim(); }) : [];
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
        Trang_thai: String(pt.Trang_thai || '').trim()
      };
    }).filter(function(pt) {
      return !!pt.Ma_PT;
    }),
    equipmentGroups: Array.from(new Set(equipmentRows.map(function(pt) {
      return String(pt.Nhom_PT || '').trim();
    }).filter(Boolean))).sort()
  };
}

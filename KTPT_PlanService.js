// ====================================================================
// KTPT_PlanService.js - Nen service cho Ke hoach KT_PT
// ====================================================================

function KTPT_getPlanInitData() {
  return {
    success: true,
    masterData: KTPT_getMasterDataInit(),
    foundationStatus: KTPT_getFoundationStatus(),
    tauList: KTPT_getCurrentTauList_(),
    boTriList: KTPT_getCurrentBoTriList_(30)
  };
}

function KTPT_normalizeDateTimeInput_(value) {
  if (value instanceof Date) return value;
  const raw = String(value || '').trim();
  if (!raw) return '';
  const normalized = raw.replace('T', ' ');
  const hasSeconds = /\d{1,2}:\d{2}:\d{2}$/.test(normalized);
  const hasMinutes = /\d{1,2}:\d{2}$/.test(normalized);
  return hasMinutes && !hasSeconds ? normalized + ':00' : normalized;
}

function KTPT_parseRequiredDate_(value, fieldName) {
  const normalized = KTPT_normalizeDateTimeInput_(value);
  const date = parseDateSafe(normalized);
  if (isNaN(date.getTime())) throw new Error(fieldName + ' khÃ´ng há»£p lá»‡.');
  return date;
}

function KTPT_formatDateForInput_(dateValue) {
  const date = parseDateSafe(dateValue);
  if (isNaN(date.getTime())) return '';
  return [
    date.getFullYear(),
    KTPT_padNumber_(date.getMonth() + 1, 2),
    KTPT_padNumber_(date.getDate(), 2)
  ].join('-');
}

function KTPT_getCurrentTauList_() {
  return KTPT_getCachedRowsSafe_(SHEET_NAMES.KH_TAU)
    .map(function(row) {
      return {
        Ma_CC: String(row.Ma_CC || '').replace(/^'/, '').trim(),
        Ten_Tau: row.Ten_Tau || '',
        Loai_Hang_Hoa: row.Loai_Hang_Hoa || '',
        TG_CC: KTPT_getTauTgCc_(row),
        TG_RC: KTPT_getTauTgRc_(row),
        TG_CC_Thuc_Te: row.TG_CC || '',
        TG_RC_Thuc_Te: row.TG_RC || '',
        TG_CC_Du_Kien: row.TG_CC_Du_Kien || '',
        TG_RC_Du_Kien: row.TG_RC_Du_Kien || '',
        SL_XD: row.SL_XD || '',
        Don_Vi_SL: row.Don_Vi_SL || '',
        Cau_Cang: row.Cau_Cang || '',
        Ghi_Chu: row.Ghi_Chu || ''
      };
    })
    .filter(function(row) { return !!row.Ma_CC; })
    .sort(function(a, b) {
      return parseDateSafe(b.TG_CC).getTime() - parseDateSafe(a.TG_CC).getTime();
    });
}

function KTPT_getCurrentBoTriList_(limit) {
  const maxRows = limit || 30;
  return KTPT_getCachedRowsSafe_(SHEET_NAMES.BO_TRI_PT)
    .map(function(row) {
      return {
        Ma_BT: String(row.Ma_BT || '').replace(/^'/, '').trim(),
        Ma_CC: String(row.Ma_CC || '').replace(/^'/, '').trim(),
        Ngay: row.Ngay || '',
        Ma_PT: String(row.Ma_PT || '').replace(/^'/, '').trim(),
        Nhom_PT: row.Nhom_PT || '',
        Loai_Bo_Tri: row.Loai_Bo_Tri || '',
        Khu_Vuc: row.Khu_Vuc || '',
        TG_BD: row.TG_BD || '',
        TG_KT: row.TG_KT || '',
        Nhu_Cau_Khai_Thac: row.Nhu_Cau_Khai_Thac || '',
        Loai_Dong: row.Loai_Dong || '',
        Trang_Thai_Dong: row.Trang_Thai_Dong || '',
        Ghi_Chu: row.Ghi_Chu || ''
      };
    })
    .filter(function(row) { return !!row.Ma_BT; })
    .sort(function(a, b) {
      return parseDateSafe(b.TG_BD || b.Ngay).getTime() - parseDateSafe(a.TG_BD || a.Ngay).getTime();
    })
    .slice(0, maxRows);
}

function KTPT_resolveBoTriLoaiDong_(row) {
  const payload = row || {};
  const requestedType = String(payload.Loai_Dong || '').trim();
  if (requestedType === KTPT_LOAI_DONG.DIEU_CHINH) {
    return KTPT_LOAI_DONG.DIEU_CHINH;
  }

  const hasMaPt = KTPT_parseMaPtList(payload.Ma_PT).length > 0;
  return hasMaPt ? KTPT_LOAI_DONG.PHAN_CONG : KTPT_LOAI_DONG.KE_HOACH;
}

function KTPT_prepareBoTriPtDraft(draft) {
  const row = Object.assign({}, draft || {});
  row.Loai_Dong = KTPT_resolveBoTriLoaiDong_(row);
  if (!String(row.Trang_Thai_Dong || '').trim()) {
    row.Trang_Thai_Dong = KTPT_TRANG_THAI_DONG.HIEU_LUC;
  }
  return {
    success: true,
    row: row,
    message: row.Loai_Dong === KTPT_LOAI_DONG.KE_HOACH
      ? 'DÃ²ng chÆ°a cÃ³ Ma_PT nÃªn Ä‘Æ°á»£c xem lÃ  KE_HOACH.'
      : 'DÃ²ng Ä‘Ã£ cÃ³ Ma_PT nÃªn Ä‘Æ°á»£c xem lÃ  PHAN_CONG.'
  };
}

function KTPT_previewCodeGeneration(input) {
  const payload = input || {};
  return {
    maCc: payload.Loai_Bo_Tri === KTPT_LOAI_BO_TRI.TAU ? KTPT_generateMaCC(payload) : '',
    maBt: KTPT_generateMaBT(payload)
  };
}

function KTPT_validateAllocationDraft(draft) {
  const prepared = KTPT_prepareBoTriPtDraft(draft);
  const row = prepared.row;
  return {
    success: true,
    normalizedRow: row,
    normalizedLoaiDong: row.Loai_Dong,
    overlap: KTPT_checkAllocationOverlap(row)
  };
}

function KTPT_calculateShiftRange_(ngay, ca) {
  const day = KTPT_parseRequiredDate_(ngay, 'NgÃ y bá»‘ trÃ­');
  const caCode = String(ca || '').trim().toUpperCase();
  if (caCode === KTPT_CA_BAI.NGAY.code) {
    const start = new Date(day.getFullYear(), day.getMonth(), day.getDate(), KTPT_CA_BAI.NGAY.startHour, 0, 0);
    const end = new Date(day.getFullYear(), day.getMonth(), day.getDate(), KTPT_CA_BAI.NGAY.endHour, 0, 0);
    return { start: start, end: end, note: 'Ca: NGAY' };
  }
  if (caCode === KTPT_CA_BAI.DEM.code) {
    const start = new Date(day.getFullYear(), day.getMonth(), day.getDate(), KTPT_CA_BAI.DEM.startHour, 0, 0);
    const end = new Date(day.getFullYear(), day.getMonth(), day.getDate() + 1, KTPT_CA_BAI.DEM.endHour, 0, 0);
    return { start: start, end: end, note: 'Ca: DEM' };
  }
  throw new Error('Ca bÃ£i khÃ´ng há»£p lá»‡.');
}

function KTPT_getExistingTauByMaCc_(maCc) {
  const target = String(maCc || '').replace(/^'/, '').trim();
  if (!target) return null;
  const rows = KTPT_getCachedRowsSafe_(SHEET_NAMES.KH_TAU);
  return rows.find(function(row) {
    return String(row.Ma_CC || '').replace(/^'/, '').trim() === target;
  }) || null;
}

function KTPT_buildKhTauRow_(input) {
  const payload = input || {};
  const tgCc = KTPT_parseRequiredDate_(payload.TG_CC, 'Thá»i gian cáº­p cáº§u');
  const tgRc = KTPT_parseRequiredDate_(payload.TG_RC, 'Thá»i gian rá»i cáº§u');
  if (tgRc.getTime() <= tgCc.getTime()) {
    throw new Error('Thá»i gian rá»i cáº§u pháº£i sau thá»i gian cáº­p cáº§u.');
  }
  if (!String(payload.Loai_Hang_Hoa || '').trim()) throw new Error('Vui lÃ²ng chá»n loáº¡i hÃ ng hÃ³a.');
  if (!String(payload.Cau_Cang || '').trim()) throw new Error('Vui lÃ²ng chá»n cáº§u cáº£ng.');

  const hangInfo = KTPT_getLoaiHangInfo_(payload.Loai_Hang_Hoa);
  const row = {
    Ma_CC: String(payload.Ma_CC || '').trim(),
    Ma_Ke_Hoach: String(payload.Ma_Ke_Hoach || '').replace(/^'/, '').trim(),
    Trang_Thai_Ke_Hoach: String(payload.Trang_Thai_Ke_Hoach || '').trim().toUpperCase(),
    Ten_Tau: String(payload.Ten_Tau || '').trim(),
    Loai_Hang_Hoa: String(payload.Loai_Hang_Hoa || '').trim(),
    TG_CC_Du_Kien: tgCc,
    TG_RC_Du_Kien: tgRc,
    TG_CC: '',
    TG_RC: '',
    SL_XD: payload.SL_XD === '' || payload.SL_XD === null || payload.SL_XD === undefined ? '' : Number(payload.SL_XD),
    Don_Vi_SL: String(payload.Don_Vi_SL || hangInfo.donViSlMacDinh || '').trim(),
    Cau_Cang: String(payload.Cau_Cang || '').trim(),
    Ghi_Chu: String(payload.Ghi_Chu || '').trim()
  };
  if (!row.Ma_CC) row.Ma_CC = KTPT_generateMaCC(row);
  return row;
}

function KTPT_buildBoTriPtRow_(input, tauRow) {
  const payload = input || {};
  const loaiBoTri = String(payload.Loai_Bo_Tri || '').trim().toUpperCase();
  if (!loaiBoTri) throw new Error('Vui lÃ²ng chá»n loáº¡i bá»‘ trÃ­.');
  if (!String(payload.Nhom_PT || '').trim()) throw new Error('Vui lÃ²ng chá»n nhÃ³m phÆ°Æ¡ng tiá»‡n.');

  let tgBd;
  let tgKt;
  let ngay = payload.Ngay;
  let khuVuc = String(payload.Khu_Vuc || '').trim();
  let maCc = String(payload.Ma_CC || '').replace(/^'/, '').trim();
  let ghiChu = String(payload.Ghi_Chu || '').trim();

  if (loaiBoTri === KTPT_LOAI_BO_TRI.TAU) {
    maCc = maCc || (tauRow && tauRow.Ma_CC) || '';
    if (!maCc) throw new Error('Vui lÃ²ng chá»n hoáº·c táº¡o mÃ£ cáº­p cáº§u.');
    const tau = tauRow || KTPT_getExistingTauByMaCc_(maCc);
    if (!tau) throw new Error('KhÃ´ng tÃ¬m tháº¥y thÃ´ng tin tÃ u theo Ma_CC.');
    tgBd = payload.TG_BD ? KTPT_parseRequiredDate_(payload.TG_BD, 'Thá»i gian báº¯t Ä‘áº§u bá»‘ trÃ­') : KTPT_parseRequiredDate_(tau.TG_CC, 'Thá»i gian cáº­p cáº§u');
    tgKt = payload.TG_KT ? KTPT_parseRequiredDate_(payload.TG_KT, 'Thá»i gian káº¿t thÃºc bá»‘ trÃ­') : KTPT_parseRequiredDate_(tau.TG_RC, 'Thá»i gian rá»i cáº§u');
    ngay = ngay || KTPT_formatDateForInput_(tgBd);
    khuVuc = khuVuc || String(tau.Cau_Cang || '').trim();
  } else if (loaiBoTri === KTPT_LOAI_BO_TRI.BAI) {
    const range = KTPT_calculateShiftRange_(payload.Ngay, payload.Ca);
    tgBd = range.start;
    tgKt = range.end;
    ngay = KTPT_formatDateForInput_(tgBd);
    ghiChu = ghiChu ? (range.note + '; ' + ghiChu) : range.note;
    if (!khuVuc) throw new Error('Vui lÃ²ng nháº­p khu vá»±c/bÃ£i.');
  } else {
    tgBd = KTPT_parseRequiredDate_(payload.TG_BD, 'Thá»i gian báº¯t Ä‘áº§u bá»‘ trÃ­');
    tgKt = KTPT_parseRequiredDate_(payload.TG_KT, 'Thá»i gian káº¿t thÃºc bá»‘ trÃ­');
    ngay = ngay || KTPT_formatDateForInput_(tgBd);
    if (!khuVuc) throw new Error('Vui lÃ²ng nháº­p khu vá»±c/cÃ´ng viá»‡c.');
  }

  if (tgKt.getTime() <= tgBd.getTime()) throw new Error('Thá»i gian káº¿t thÃºc bá»‘ trÃ­ pháº£i sau thá»i gian báº¯t Ä‘áº§u.');

  const nhuCau = Number(payload.Nhu_Cau_Khai_Thac);
  if (!isFinite(nhuCau) || nhuCau <= 0) throw new Error('Nhu cáº§u khai thÃ¡c pháº£i lá»›n hÆ¡n 0.');
  const maPtText = KTPT_parseMaPtList(payload.Ma_PT).join(',');
  KTPT_validateMaPtListForGroup_(maPtText, payload.Nhom_PT);

  const row = {
    Ma_BT: String(payload.Ma_BT || '').trim(),
    Ma_CC: maCc,
    Ngay: KTPT_parseRequiredDate_(ngay, 'NgÃ y bá»‘ trÃ­'),
    Ma_PT: maPtText,
    Nhom_PT: String(payload.Nhom_PT || '').trim(),
    Loai_Bo_Tri: loaiBoTri,
    Khu_Vuc: khuVuc,
    TG_BD: tgBd,
    TG_KT: tgKt,
    Nhu_Cau_Khai_Thac: nhuCau,
    Loai_Dong: payload.Loai_Dong || '',
    Ma_BT_Goc: String(payload.Ma_BT_Goc || '').trim(),
    Thoi_Diem_Dieu_Chinh: payload.Thoi_Diem_Dieu_Chinh ? KTPT_parseRequiredDate_(payload.Thoi_Diem_Dieu_Chinh, 'Thá»i Ä‘iá»ƒm Ä‘iá»u chá»‰nh') : '',
    Ly_Do_Dieu_Chinh: String(payload.Ly_Do_Dieu_Chinh || '').trim(),
    Ma_BT_Lien_Quan: String(payload.Ma_BT_Lien_Quan || '').trim(),
    Trang_Thai_Dong: String(payload.Trang_Thai_Dong || '').trim(),
    Ghi_Chu: ghiChu
  };

  const prepared = KTPT_prepareBoTriPtDraft(row).row;
  if (!prepared.Ma_BT) prepared.Ma_BT = KTPT_generateMaBT(prepared);
  return prepared;
}

function KTPT_validateMaPtListForGroup_(maPtText, nhomPt) {
  const maPts = KTPT_parseMaPtList(maPtText);
  if (!maPts.length) return;

  const targetGroup = KTPT_normalizeText_(nhomPt);
  const equipmentMap = {};
  KTPT_getCachedRowsSafe_(SHEET_NAMES.DM_PT).forEach(function(pt) {
    const maPt = String(pt.Ma_PT || '').replace(/^'/, '').trim();
    if (!maPt) return;
    equipmentMap[maPt.toUpperCase()] = {
      maPt: maPt,
      nhomPt: String(pt.Nhom_PT || '').trim()
    };
  });

  const missing = [];
  const wrongGroup = [];
  maPts.forEach(function(maPt) {
    const found = equipmentMap[String(maPt || '').toUpperCase()];
    if (!found) {
      missing.push(maPt);
      return;
    }
    if (targetGroup && KTPT_normalizeText_(found.nhomPt) !== targetGroup) {
      wrongGroup.push(maPt + ' (' + found.nhomPt + ')');
    }
  });

  if (missing.length) throw new Error('MÃ£ PT khÃ´ng tá»“n táº¡i trong DM_PT: ' + missing.join(', '));
  if (wrongGroup.length) throw new Error('MÃ£ PT khÃ´ng thuá»™c Ä‘Ãºng nhÃ³m Ä‘Ã£ chá»n: ' + wrongGroup.join(', '));
}

function KTPT_savePlanEntry(payload) {
  KTPT_setupFoundationSheets();
  const input = payload || {};
  const loaiBoTri = String(input.Loai_Bo_Tri || '').trim().toUpperCase();
  let tauRow = null;
  let tauCreated = false;

  if (loaiBoTri === KTPT_LOAI_BO_TRI.TAU) {
    const tauMode = String(input.Tau_Mode || 'NEW').trim().toUpperCase();
    if (tauMode === 'EXISTING') {
      const maCc = String(input.Ma_CC || '').replace(/^'/, '').trim();
      tauRow = KTPT_getExistingTauByMaCc_(maCc);
      if (!tauRow) throw new Error('KhÃ´ng tÃ¬m tháº¥y mÃ£ cáº­p cáº§u Ä‘Ã£ chá»n.');
    } else {
      tauRow = KTPT_buildKhTauRow_(input.Tau || input);
      const existing = KTPT_getExistingTauByMaCc_(tauRow.Ma_CC);
      if (!existing) {
        KTPT_appendOperationalRow(SHEET_NAMES.KH_TAU, tauRow, KTPT_getTauTgCc_(tauRow));
        tauCreated = true;
      } else {
        tauRow = existing;
      }
    }
  }

  const boTriInput = Object.assign({}, input.Bo_Tri || input, {
    Loai_Bo_Tri: loaiBoTri,
    Ma_CC: loaiBoTri === KTPT_LOAI_BO_TRI.TAU ? ((tauRow && tauRow.Ma_CC) || input.Ma_CC) : ''
  });
  const boTriRow = KTPT_buildBoTriPtRow_(boTriInput, tauRow);
  const overlap = KTPT_checkAllocationOverlap(boTriRow);
  if (overlap.level === KTPT_KIEM_TRA_TRUNG.STRICT && overlap.conflicts.length) {
    return {
      success: false,
      message: 'PhÆ°Æ¡ng tiá»‡n bá»‹ trÃ¹ng lá»‹ch bá»‘ trÃ­, khÃ´ng thá»ƒ lÆ°u.',
      overlap: overlap,
      tauRow: tauRow,
      boTriRow: boTriRow
    };
  }

  KTPT_appendOperationalRow(SHEET_NAMES.BO_TRI_PT, boTriRow, boTriRow.TG_BD);
  return {
    success: true,
    message: 'ÄÃ£ lÆ°u káº¿ hoáº¡ch/bá»‘ trÃ­ phÆ°Æ¡ng tiá»‡n.',
    tauCreated: tauCreated,
    tauRow: tauRow,
    boTriRow: boTriRow,
    overlap: overlap,
    tauList: KTPT_getCurrentTauList_(),
    boTriList: KTPT_getCurrentBoTriList_(30)
  };
}


// 03/08/2026: Client responses must never contain Apps Script Date objects.
function KTPT_toClientValue_(value) {
  if (value instanceof Date) return Utilities.formatDate(value, Session.getScriptTimeZone(), 'yyyy-MM-dd HH:mm:ss');
  if (Array.isArray(value)) return value.map(KTPT_toClientValue_);
  if (value && typeof value === 'object') {
    const result = {};
    Object.keys(value).forEach(function(key) { result[key] = KTPT_toClientValue_(value[key]); });
    return result;
  }
  return value;
}

function KTPT_getPlanInitData() {
  return KTPT_toClientValue_({
    success: true,
    masterData: KTPT_getMasterDataInit(),
    foundationStatus: KTPT_getFoundationStatus(),
    tauList: KTPT_getCurrentTauList_(),
    boTriList: KTPT_getCurrentBoTriList_(30)
  });
}

function KTPT_prepareShiftedTauBoTri_(draft, tauRow) {
  const row = Object.assign({}, draft || {});
  const shiftDate = row.Ngay || KTPT_formatDateForInput_(KTPT_getTauTgCc_(tauRow));
  const range = KTPT_calculateShiftRange_(shiftDate, row.Ca || KTPT_CA_BAI.NGAY.code);
  const tauStart = KTPT_parseRequiredDate_(KTPT_getTauTgCc_(tauRow), 'Thoi gian cap cau');
  const tauEnd = KTPT_parseRequiredDate_(KTPT_getTauTgRc_(tauRow), 'Thoi gian roi cau');
  const start = new Date(Math.max(range.start.getTime(), tauStart.getTime()));
  const end = new Date(Math.min(range.end.getTime(), tauEnd.getTime()));
  if (end.getTime() <= start.getTime()) {
    throw new Error('Ca duoc chon khong giao voi thoi gian tau lam hang.');
  }
  row.Ngay = KTPT_formatDateForInput_(start);
  row.TG_BD = start;
  row.TG_KT = end;
  row.Khu_Vuc = String(tauRow.Cau_Cang || '').trim();
  const note = 'Ca: ' + String(row.Ca || KTPT_CA_BAI.NGAY.code).toUpperCase();
  row.Ghi_Chu = row.Ghi_Chu ? note + '; ' + row.Ghi_Chu : note;
  return row;
}

function KTPT_savePlanEntries(payload) {
  KTPT_setupFoundationSheets();
  const input = payload || {};
  const loaiBoTri = String(input.Loai_Bo_Tri || '').trim().toUpperCase();
  const drafts = (input.Bo_Tris || []).filter(function(row) {
    return String(row.Nhom_PT || '').trim() && (String(row.Ma_PT || '').trim() || Number(row.Nhu_Cau_Khai_Thac) > 0);
  });
  if (!drafts.length) throw new Error('Vui long nhap it nhat mot dong bo tri co nhu cau hoac ma PT.');

  let tauRow = null;
  let tauCreated = false;
  if (loaiBoTri === KTPT_LOAI_BO_TRI.TAU) {
    const tauMode = String(input.Tau_Mode || 'NEW').trim().toUpperCase();
    if (tauMode === 'EXISTING') {
      tauRow = KTPT_getExistingTauByMaCc_(input.Ma_CC);
      if (!tauRow) throw new Error('Khong tim thay ma cap cau da chon.');
    } else {
      tauRow = KTPT_buildKhTauRow_(input.Tau || input);
      const existing = KTPT_getExistingTauByMaCc_(tauRow.Ma_CC);
      if (existing) tauRow = existing;
      else { KTPT_appendOperationalRow(SHEET_NAMES.KH_TAU, tauRow, KTPT_getTauTgCc_(tauRow)); tauCreated = true; }
    }
  }

  const rows = drafts.map(function(draft) {
    let rowInput = Object.assign({}, draft, { Loai_Bo_Tri: loaiBoTri });
    if (loaiBoTri === KTPT_LOAI_BO_TRI.TAU) {
      rowInput = KTPT_prepareShiftedTauBoTri_(rowInput, tauRow);
      rowInput.Ma_CC = tauRow.Ma_CC;
    }
    return KTPT_buildBoTriPtRow_(rowInput, tauRow);
  });
  rows.forEach(function(row) {
    const overlap = KTPT_checkAllocationOverlap(row);
    if (overlap.level === KTPT_KIEM_TRA_TRUNG.STRICT && overlap.conflicts.length) {
      throw new Error('Phuong tien bi trung lich bo tri, khong the luu: ' + overlap.conflicts.map(function(item) { return item.maPt; }).join(', '));
    }
  });
  rows.forEach(function(row) { KTPT_appendOperationalRow(SHEET_NAMES.BO_TRI_PT, row, row.TG_BD); });
  return KTPT_toClientValue_({
    success: true,
    message: 'Da luu ' + rows.length + ' dong ke hoach/bo tri phuong tien.',
    tauCreated: tauCreated,
    tauRow: tauRow,
    boTriRows: rows,
    tauList: KTPT_getCurrentTauList_(),
    boTriList: KTPT_getCurrentBoTriList_(30)
  });
}

function KTPT_savePlanEntry(payload) {
  const input = payload || {};
  input.Bo_Tris = [input.Bo_Tri || input];
  return KTPT_savePlanEntries(input);
}


// 05/08/2026: Override luu ke hoach theo TGBD/TGKT, khong dung Ca.
function KTPT_clampTauBoTriByWindow_(draft, tauRow) {
  const row = Object.assign({}, draft || {});
  const tauStart = KTPT_parseRequiredDate_(KTPT_getTauTgCc_(tauRow), 'Thoi gian cap cau');
  const tauEnd = KTPT_parseRequiredDate_(KTPT_getTauTgRc_(tauRow), 'Thoi gian roi cau');
  const inputStart = KTPT_parseRequiredDate_(row.TG_BD, 'TGBD');
  const inputEnd = KTPT_parseRequiredDate_(row.TG_KT, 'TGKT');
  const start = new Date(Math.max(inputStart.getTime(), tauStart.getTime()));
  const end = new Date(Math.min(inputEnd.getTime(), tauEnd.getTime()));
  if (end.getTime() <= start.getTime()) {
    throw new Error('Khoang TGBD/TGKT khong giao voi thoi gian tau o cau.');
  }
  row.TG_BD = start;
  row.TG_KT = end;
  row.Ngay_Ca = row.Ngay_Ca || row.Ngay || KTPT_formatDateForInput_(start);
  row.Ngay = row.Ngay_Ca;
  row.Khu_Vuc = String(tauRow.Cau_Cang || '').trim();
  return row;
}

function KTPT_buildBoTriPtRow_(input, tauRow) {
  const payload = input || {};
  const loaiBoTri = String(payload.Loai_Bo_Tri || '').trim().toUpperCase();
  if (!loaiBoTri) throw new Error('Vui long chon P/A khai thac.');
  if (!String(payload.Nhom_PT || '').trim()) throw new Error('Vui long chon nhom phuong tien.');

  let maCc = String(payload.Ma_CC || '').replace(/^'/, '').trim();
  let khuVuc = String(payload.Khu_Vuc || '').trim();
  let tgBd;
  let tgKt;
  let ngayCa;

  if (loaiBoTri === KTPT_LOAI_BO_TRI.TAU) {
    maCc = maCc || (tauRow && tauRow.Ma_CC) || '';
    if (!maCc) throw new Error('Vui long chon hoac tao ma cap cau.');
    const tau = tauRow || KTPT_getExistingTauByMaCc_(maCc);
    if (!tau) throw new Error('Khong tim thay thong tin tau theo Ma_CC.');
    if (payload.Giu_Nguyen_Thoi_Gian) {
      tgBd = KTPT_parseRequiredDate_(payload.TG_BD, 'TGBD');
      tgKt = KTPT_parseRequiredDate_(payload.TG_KT, 'TGKT');
      const tauStart = KTPT_parseRequiredDate_(KTPT_getTauTgCc_(tau), 'TG cap cau');
      const tauEnd = KTPT_parseRequiredDate_(KTPT_getTauTgRc_(tau), 'TG roi cau');
      if (tgBd.getTime() < tauStart.getTime() || tgKt.getTime() > tauEnd.getTime()) {
        throw new Error('TGBD/TGKT da nhap phai nam trong thoi gian tau o cau.');
      }
      ngayCa = payload.Ngay_Ca || payload.Ngay || KTPT_formatDateForInput_(tgBd);
      khuVuc = String(payload.Khu_Vuc || tau.Cau_Cang || '').trim();
    } else {
      const clamped = KTPT_clampTauBoTriByWindow_(payload, tau);
      tgBd = clamped.TG_BD;
      tgKt = clamped.TG_KT;
      ngayCa = payload.Ngay_Ca || payload.Ngay || clamped.Ngay_Ca || clamped.Ngay;
      khuVuc = String(payload.Khu_Vuc || clamped.Khu_Vuc || tau.Cau_Cang || '').trim();
    }
  } else {
    tgBd = KTPT_parseRequiredDate_(payload.TG_BD, 'TGBD');
    tgKt = KTPT_parseRequiredDate_(payload.TG_KT, 'TGKT');
    ngayCa = payload.Ngay_Ca || payload.Ngay || KTPT_formatDateForInput_(tgBd);
    if (!khuVuc) throw new Error(loaiBoTri === KTPT_LOAI_BO_TRI.BAI ? 'Vui long nhap khu vuc/bai.' : 'Vui long nhap khu vuc/cong viec.');
  }

  if (tgKt.getTime() <= tgBd.getTime()) throw new Error('TGKT phai sau TGBD.');

  const caKh = String(payload.Ca_KH || KTPT_inferCaKh_(tgBd, payload.Ghi_Chu) || '').trim().toUpperCase();
  if (caKh !== 'DEM' && caKh !== 'NGAY') throw new Error('Vui long chon ca ke hoach DEM hoac NGAY.');
  const parsedNgayCa = KTPT_parseRequiredDate_(ngayCa, 'Ngay ca');
  const thoiDiemLapKh = payload.Thoi_Diem_Lap_KH
    ? KTPT_parseRequiredDate_(payload.Thoi_Diem_Lap_KH, 'Thoi diem lap ke hoach')
    : KTPT_inferThoiDiemLapKh_(parsedNgayCa, caKh);

  const maPtList = KTPT_parseMaPtList(payload.Ma_PT);
  const maPtText = maPtList.join(',');
  const maPtBoSungList = KTPT_parseMaPtList(payload.Ma_PT_Bo_Sung);
  const maPtSet = {};
  maPtList.forEach(function(code) { maPtSet[String(code).toUpperCase()] = true; });
  maPtBoSungList.forEach(function(code) {
    if (!maPtSet[String(code).toUpperCase()]) throw new Error('Ma_PT bổ sung ' + code + ' phải nằm trong danh sách Ma_PT của dòng bố trí.');
  });
  KTPT_validateMaPtListForGroup_(maPtText, payload.Nhom_PT);

  let nhuCau = Number(payload.Nhu_Cau_Khai_Thac);
  if ((!isFinite(nhuCau) || nhuCau <= 0) && maPtList.length > 0) nhuCau = maPtList.length;
  if (!isFinite(nhuCau) || nhuCau <= 0) throw new Error('Nhu cau khai thac phai lon hon 0.');
  if (maPtList.length > nhuCau) {
    throw new Error('So Ma_PT da chon (' + maPtList.length + ') vuot nhu cau khai thac (' + nhuCau + ') cua nhom ' + String(payload.Nhom_PT || '').trim() + '.');
  }

  const row = {
    Ma_BT: String(payload.Ma_BT || '').trim(),
    Ma_KH_Ca: String(payload.Ma_KH_Ca || '').trim(),
    Ma_CC: loaiBoTri === KTPT_LOAI_BO_TRI.TAU ? maCc : '',
    Ma_Ke_Hoach: String(payload.Ma_Ke_Hoach || '').replace(/^'/, '').trim(),
    Trang_Thai_Ke_Hoach: String(payload.Trang_Thai_Ke_Hoach || '').trim().toUpperCase(),
    Thoi_Diem_Lap_KH: thoiDiemLapKh,
    Ngay_Ca: parsedNgayCa,
    Ca_KH: caKh,
    Ma_PT: maPtText,
    Ma_PT_Bo_Sung: maPtBoSungList.join(','),
    Nhom_PT: String(payload.Nhom_PT || '').trim(),
    Loai_Bo_Tri: loaiBoTri,
    Khu_Vuc: khuVuc,
    TG_BD: tgBd,
    TG_KT: tgKt,
    Nhu_Cau_Khai_Thac: nhuCau,
    Loai_Dong: payload.Loai_Dong || '',
    Loai_Dieu_Chinh: String(payload.Loai_Dieu_Chinh || '').trim(),
    Ma_BT_Goc: String(payload.Ma_BT_Goc || '').trim(),
    Thoi_Diem_Dieu_Chinh: payload.Thoi_Diem_Dieu_Chinh ? KTPT_parseRequiredDate_(payload.Thoi_Diem_Dieu_Chinh, 'Thoi diem dieu chinh') : '',
    Ly_Do_Dieu_Chinh: String(payload.Ly_Do_Dieu_Chinh || '').trim(),
    Ma_BT_Lien_Quan: String(payload.Ma_BT_Lien_Quan || '').trim(),
    Trang_Thai_Dong: String(payload.Trang_Thai_Dong || '').trim(),
    Trang_Thai_Xac_Nhan: String(payload.Trang_Thai_Xac_Nhan || 'CHO_XAC_NHAN').trim().toUpperCase(),
    Thoi_Diem_Xac_Nhan_Thuc_Te: payload.Thoi_Diem_Xac_Nhan_Thuc_Te
      ? KTPT_parseRequiredDate_(payload.Thoi_Diem_Xac_Nhan_Thuc_Te, 'Thoi diem xac nhan thuc te') : '',
    Ghi_Chu: String(payload.Ghi_Chu || '').trim()
  };

  const prepared = KTPT_prepareBoTriPtDraft(row).row;
  if (!prepared.Ma_BT) prepared.Ma_BT = KTPT_generateMaBT(prepared);
  return prepared;
}

function KTPT_savePlanEntries(payload) {
  KTPT_setupFoundationSheets();
  const input = payload || {};
  const loaiBoTri = String(input.Loai_Bo_Tri || '').trim().toUpperCase();
  const drafts = (input.Bo_Tris || []).filter(function(row) {
    return String(row.Nhom_PT || '').trim() && (String(row.Ma_PT || '').trim() || Number(row.Nhu_Cau_Khai_Thac) > 0);
  });
  if (!drafts.length) throw new Error('Vui long nhap it nhat mot dong bo tri co nhu cau hoac ma PT.');

  let tauRow = null;
  let tauCreated = false;
  if (loaiBoTri === KTPT_LOAI_BO_TRI.TAU) {
    const tauMode = String(input.Tau_Mode || 'NEW').trim().toUpperCase();
    if (tauMode === 'EXISTING') {
      tauRow = KTPT_getExistingTauByMaCc_(input.Ma_CC);
      if (!tauRow) throw new Error('Khong tim thay ma cap cau da chon.');
    } else {
      tauRow = KTPT_buildKhTauRow_(input.Tau || input);
      if (!tauRow.Ma_Ke_Hoach && input.Auto_Ma_Ke_Hoach) {
        tauRow.Ma_Ke_Hoach = tauRow.Ma_CC;
        tauRow.Trang_Thai_Ke_Hoach = String(input.Trang_Thai_Ke_Hoach || 'DANG_THUC_HIEN').trim().toUpperCase();
      }
      const existing = KTPT_getExistingTauByMaCc_(tauRow.Ma_CC);
      if (existing) tauRow = existing;
      else tauCreated = true;
    }
  }

  const planningInput = {
    Loai_Bo_Tri: loaiBoTri,
    Ma_CC: loaiBoTri === KTPT_LOAI_BO_TRI.TAU ? ((tauRow && tauRow.Ma_CC) || input.Ma_CC) : '',
    Thoi_Diem_Lap_KH: input.Thoi_Diem_Lap_KH || new Date(),
    Ngay_Ca: input.Ngay_Ca || input.Ngay || (drafts[0] && (drafts[0].Ngay_Ca || drafts[0].Ngay || drafts[0].TG_BD)),
    Ca_KH: input.Ca_KH || (drafts[0] && drafts[0].Ca_KH)
  };
  const maKhCa = String(input.Ma_KH_Ca || '').replace(/^'/, '').trim() || KTPT_generateMaKHC(planningInput);
  const rows = drafts.map(function(draft) {
    const rowInput = Object.assign({}, draft, {
      Loai_Bo_Tri: loaiBoTri,
      Ma_CC: loaiBoTri === KTPT_LOAI_BO_TRI.TAU ? ((tauRow && tauRow.Ma_CC) || input.Ma_CC) : '',
      Khu_Vuc: loaiBoTri === KTPT_LOAI_BO_TRI.TAU ? '' : (draft.Khu_Vuc || input.Khu_Vuc || ''),
      Ma_KH_Ca: maKhCa,
      Thoi_Diem_Lap_KH: planningInput.Thoi_Diem_Lap_KH,
      Ngay_Ca: planningInput.Ngay_Ca,
      Ca_KH: planningInput.Ca_KH
    });
    return KTPT_buildBoTriPtRow_(rowInput, tauRow);
  });
  KTPT_assignUniqueMaBTs(rows);

  rows.forEach(function(row) {
    const overlap = KTPT_checkAllocationOverlap(row);
    if (overlap.level === KTPT_KIEM_TRA_TRUNG.STRICT && overlap.conflicts.length) {
      throw new Error('Phuong tien bi trung lich bo tri, khong the luu: ' + overlap.conflicts.map(function(item) { return item.maPt; }).join(', '));
    }
  });
  rows.forEach(function(row) { KTPT_appendOperationalRow(SHEET_NAMES.BO_TRI_PT, row, row.TG_BD); });

  return KTPT_toClientValue_({
    success: true,
    message: 'Da luu ' + rows.length + ' dong ke hoach/bo tri phuong tien.',
    tauCreated: tauCreated,
    tauRow: tauRow,
    boTriRows: rows,
    Ma_KH_Ca: maKhCa,
    tauList: KTPT_getCurrentTauList_(),
    boTriList: KTPT_getCurrentBoTriList_(30)
  });
}

function KTPT_savePlanEntry(payload) {
  const input = payload || {};
  input.Bo_Tris = [input.Bo_Tri || input];
  return KTPT_savePlanEntries(input);
}

// 06/08/2026: Danh sach ke hoach ngay hom qua de tao nhanh ke hoach hom nay.
function KTPT_isDateInRange_(dateValue, start, end) {
  const date = parseDateSafe(dateValue);
  if (isNaN(date.getTime())) return false;
  return date.getTime() >= start.getTime() && date.getTime() < end.getTime();
}

function KTPT_getYesterdayPlanList_() {
  const now = new Date();
  const start = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1, 0, 0, 0);
  const end = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, 0, 0);
  const tauRows = KTPT_getCurrentTauList_();
  const boTriRows = KTPT_getCachedRowsSafe_(SHEET_NAMES.BO_TRI_PT);
  const demandByMaCc = {};
  boTriRows.forEach(function(row) {
    const maCc = String(row.Ma_CC || '').replace(/^'/, '').trim();
    if (!maCc) return;
    if (!KTPT_isDateInRange_(row.TG_BD || row.Ngay, start, end)) return;
    const demand = Number(row.Nhu_Cau_Khai_Thac || 0);
    demandByMaCc[maCc] = (demandByMaCc[maCc] || 0) + (isFinite(demand) ? demand : 0);
  });
  return tauRows.filter(function(tau) {
    return KTPT_isDateInRange_(KTPT_getTauTgCc_(tau), start, end) || KTPT_isDateInRange_(KTPT_getTauTgRc_(tau), start, end) || demandByMaCc[tau.Ma_CC] > 0;
  }).map(function(tau) {
    return {
      Ma_CC: tau.Ma_CC,
      Ten_Tau: tau.Ten_Tau,
      Loai_Hang_Hoa: tau.Loai_Hang_Hoa,
      Cau_Cang: tau.Cau_Cang,
      TG_CC: KTPT_getTauTgCc_(tau),
      TG_RC: KTPT_getTauTgRc_(tau),
      SL_XD: tau.SL_XD,
      Don_Vi_SL: tau.Don_Vi_SL,
      Ghi_Chu: tau.Ghi_Chu,
      Nhu_Cau: demandByMaCc[tau.Ma_CC] || 0
    };
  });
}

// ====================================================================
// 10/08/2026 - Ban chot ky ke hoach, quan ly/sua/xoa va ho tro nhap lieu.
// Cac ham override nay dat cuoi file de thay the cac ban tuong thich cu.
// ====================================================================

function KTPT_savePlanEntriesV3_(payload) {
  KTPT_setupFoundationSheets();
  const input = payload || {};
  const loaiBoTri = String(input.Loai_Bo_Tri || '').trim().toUpperCase();
  const drafts = (input.Bo_Tris || []).filter(function(row) {
    return String(row.Nhom_PT || '').trim() && (String(row.Ma_PT || '').trim() || Number(row.Nhu_Cau_Khai_Thac) > 0);
  });
  if (!drafts.length) throw new Error('Vui long nhap it nhat mot dong bo tri co nhu cau hoac ma PT.');

  let tauRow = null;
  let tauCreated = false;
  let pendingTauUpdate = null;
  if (loaiBoTri === KTPT_LOAI_BO_TRI.TAU) {
    const tauMode = String(input.Tau_Mode || 'NEW').trim().toUpperCase();
    if (tauMode === 'EXISTING') {
      tauRow = KTPT_getExistingTauByMaCc_(input.Ma_CC);
      if (!tauRow) throw new Error('Khong tim thay tau da chon. Hay tim theo ten tau, ngay cap hoac Ma_CC.');
      if (input.Update_Existing_Tau && input.Tau) {
        const editedTau = KTPT_buildKhTauRow_(Object.assign({}, input.Tau, { Ma_CC: tauRow.Ma_CC }));
        pendingTauUpdate = {
          Ten_Tau: editedTau.Ten_Tau,
          Loai_Hang_Hoa: editedTau.Loai_Hang_Hoa,
          TG_CC_Du_Kien: editedTau.TG_CC_Du_Kien,
          TG_RC_Du_Kien: editedTau.TG_RC_Du_Kien,
          SL_XD: editedTau.SL_XD,
          Don_Vi_SL: editedTau.Don_Vi_SL,
          Cau_Cang: editedTau.Cau_Cang,
          Ghi_Chu: editedTau.Ghi_Chu
        };
        tauRow = Object.assign({}, tauRow, pendingTauUpdate);
      }
    } else {
      tauRow = KTPT_buildKhTauRow_(input.Tau || input);
      const existing = KTPT_getExistingTauByMaCc_(tauRow.Ma_CC);
      if (existing) tauRow = existing;
      else tauCreated = true;
    }
  }

  const planningInput = {
    Loai_Bo_Tri: loaiBoTri,
    Ma_CC: tauRow ? tauRow.Ma_CC : '',
    Ma_Ke_Hoach: String(input.Ma_Ke_Hoach || (tauRow && tauRow.Ma_Ke_Hoach) || '').replace(/^'/, '').trim(),
    Trang_Thai_Ke_Hoach: String(input.Trang_Thai_Ke_Hoach || '').trim().toUpperCase(),
    Thoi_Diem_Lap_KH: input.Thoi_Diem_Lap_KH || new Date(),
    Ngay_Ca: input.Ngay_Ca || input.Ngay || drafts[0].Ngay_Ca || drafts[0].Ngay || drafts[0].TG_BD,
    Ca_KH: input.Ca_KH || drafts[0].Ca_KH
  };
  const maKhCa = String(input.Ma_KH_Ca || '').replace(/^'/, '').trim() || KTPT_generateMaKHC(planningInput);
  const rows = drafts.map(function(draft) {
    return KTPT_buildBoTriPtRow_(Object.assign({}, draft, planningInput, {
      Ma_KH_Ca: maKhCa,
      Khu_Vuc: draft.Khu_Vuc || input.Khu_Vuc || (tauRow && tauRow.Cau_Cang) || ''
    }), tauRow);
  });
  KTPT_assignUniqueMaBTs(rows);
  function formatPlanDateTime_(value) {
    const date = parseDateSafe(value);
    if (isNaN(date.getTime())) return String(value || 'không rõ');
    if (typeof Utilities !== 'undefined' && Utilities.formatDate && typeof Session !== 'undefined') {
      return Utilities.formatDate(date, Session.getScriptTimeZone(), 'dd/MM/yyyy HH:mm');
    }
    const pad = function(number) { return String(number).padStart(2, '0'); };
    return pad(date.getDate()) + '/' + pad(date.getMonth() + 1) + '/' + date.getFullYear() + ' ' + pad(date.getHours()) + ':' + pad(date.getMinutes());
  }
  rows.forEach(function(row) {
    const overlap = KTPT_checkAllocationOverlap(row);
    if (overlap.level === KTPT_KIEM_TRA_TRUNG.STRICT && overlap.conflicts.length) {
      throw new Error('Phương tiện trùng lịch bố trí: ' + overlap.conflicts.map(function(item) {
        const owner = item.loaiBoTri === KTPT_LOAI_BO_TRI.TAU
          ? ('tàu ' + (item.maCc || 'không rõ Ma_CC'))
          : ((item.loaiBoTri || 'công việc') + ' ' + (item.khuVuc || 'không rõ khu vực'));
        return item.maPt + ' trùng Ma_BT ' + (String(item.maBt || '').replace(/^'/, '') || 'không rõ') + ' (' + owner + ', ' + formatPlanDateTime_(item.tgBd) + ' - ' + formatPlanDateTime_(item.tgKt) + ')';
      }).join('; ') + '.');
    }
    const supplemental = {};
    KTPT_parseMaPtList(row.Ma_PT_Bo_Sung).forEach(function(code) { supplemental[String(code).toUpperCase()] = true; });
    const repairCheckRow = Object.assign({}, row, {
      Ma_PT: KTPT_parseMaPtList(row.Ma_PT).filter(function(code) {
        return !supplemental[String(code).toUpperCase()];
      }).join(',')
    });
    const repairOverlap = typeof KTPT_checkEquipmentRepairOverlap === 'function'
      ? KTPT_checkEquipmentRepairOverlap(repairCheckRow)
      : { conflicts: [] };
    if (repairOverlap.conflicts.length) {
      const repairContext = ' tại thời điểm lập kế hoạch ' + formatPlanDateTime_(repairOverlap.checkAt);
      throw new Error('Phương tiện đang sửa chữa' + repairContext + ': ' + repairOverlap.conflicts.map(function(item) {
        return item.maPt + ' trùng Mã NK ' + (item.maNk || 'không rõ') + ' (' + formatPlanDateTime_(item.tgBd) + ' - ' + (item.tgKt ? formatPlanDateTime_(item.tgKt) : 'chưa hoàn thành') + ')';
      }).join('; ') + '.');
    }
  });
  let finalTauUpdate = pendingTauUpdate ? Object.assign({}, pendingTauUpdate) : null;
  if (tauRow && planningInput.Ma_Ke_Hoach) {
    finalTauUpdate = Object.assign({}, finalTauUpdate || {}, {
      Ma_Ke_Hoach: planningInput.Ma_Ke_Hoach,
      Trang_Thai_Ke_Hoach: planningInput.Trang_Thai_Ke_Hoach || 'DANG_THUC_HIEN'
    });
    tauRow = Object.assign({}, tauRow, finalTauUpdate);
  }
  KTPT_commitPlanEntriesAtomic_({
    maCc: tauRow ? tauRow.Ma_CC : '',
    tauInsert: tauCreated ? tauRow : null,
    tauUpdate: tauCreated ? null : finalTauUpdate,
    boTriRows: rows,
    planPeriod: tauRow ? {
      Ma_CC: tauRow.Ma_CC,
      Ngay_Ca: planningInput.Ngay_Ca,
      Ca_KH: planningInput.Ca_KH
    } : null
  });
  return KTPT_toClientValue_({
    success: true,
    message: 'Da luu ' + rows.length + ' dong bo tri cho ky ' + maKhCa + '.',
    Ma_KH_Ca: maKhCa,
    tauCreated: tauCreated,
    tauRow: tauRow,
    boTriRows: rows,
    tauList: KTPT_getCurrentTauList_(),
    boTriList: KTPT_getCurrentBoTriList_(30),
    yesterdayPlanList: KTPT_getYesterdayPlanList_()
  });
}

function KTPT_savePlanEntryV3_(payload) {
  const input = payload || {};
  input.Bo_Tris = [input.Bo_Tri || input];
  return KTPT_savePlanEntriesV3_(input);
}

function KTPT_toBoTriClientRow_(row) {
  return {
    Ma_BT: String(row.Ma_BT || '').replace(/^'/, '').trim(),
    Ma_KH_Ca: String(row.Ma_KH_Ca || '').replace(/^'/, '').trim(),
    Ma_CC: String(row.Ma_CC || '').replace(/^'/, '').trim(),
    Thoi_Diem_Lap_KH: row.Thoi_Diem_Lap_KH || '',
    Ngay_Ca: row.Ngay_Ca || row.Ngay || '',
    Ca_KH: row.Ca_KH || '',
    Ma_PT: String(row.Ma_PT || '').replace(/^'/, '').trim(),
    Ma_PT_Bo_Sung: String(row.Ma_PT_Bo_Sung || '').replace(/^'/, '').trim(),
    Nhom_PT: row.Nhom_PT || '',
    Loai_Bo_Tri: row.Loai_Bo_Tri || '',
    Khu_Vuc: row.Khu_Vuc || '',
    TG_BD: row.TG_BD || '',
    TG_KT: row.TG_KT || '',
    Nhu_Cau_Khai_Thac: row.Nhu_Cau_Khai_Thac || 0,
    Loai_Dong: row.Loai_Dong || KTPT_LOAI_DONG.KE_HOACH,
    Loai_Dieu_Chinh: row.Loai_Dieu_Chinh || '',
    Ma_BT_Goc: row.Ma_BT_Goc || '',
    Thoi_Diem_Dieu_Chinh: row.Thoi_Diem_Dieu_Chinh || '',
    Ly_Do_Dieu_Chinh: row.Ly_Do_Dieu_Chinh || '',
    Ma_BT_Lien_Quan: row.Ma_BT_Lien_Quan || '',
    Trang_Thai_Dong: row.Trang_Thai_Dong || KTPT_TRANG_THAI_DONG.HIEU_LUC,
    Ghi_Chu: row.Ghi_Chu || ''
  };
}

function KTPT_getYesterdayPlanListV3_() {
  const now = new Date();
  const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, 0, 0);
  const yesterdayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1, 0, 0, 0);
  const boTriRows = KTPT_getCachedRowsSafe_(SHEET_NAMES.BO_TRI_PT).filter(function(row) {
    return String(row.Trang_Thai_Dong || KTPT_TRANG_THAI_DONG.HIEU_LUC).trim() !== KTPT_TRANG_THAI_DONG.HUY;
  });
  const touched = {};
  const latest = {};
  boTriRows.forEach(function(row) {
    const maCc = String(row.Ma_CC || '').replace(/^'/, '').trim();
    const group = String(row.Nhom_PT || '').trim();
    if (!maCc || !group) return;
    if (KTPT_intervalOverlaps_(row.TG_BD || row.Ngay_Ca || row.Ngay, row.TG_KT || row.TG_BD, yesterdayStart, todayStart)) touched[maCc] = true;
    const key = maCc + '||' + group;
    const currentTime = parseDateSafe(row.TG_BD || row.Ngay_Ca || row.Ngay).getTime();
    const oldTime = latest[key] ? parseDateSafe(latest[key].TG_BD || latest[key].Ngay_Ca).getTime() : -Infinity;
    if (!latest[key] || currentTime >= oldTime) latest[key] = KTPT_toBoTriClientRow_(row);
  });
  const grouped = {};
  Object.keys(latest).forEach(function(key) {
    const row = latest[key];
    if (!grouped[row.Ma_CC]) grouped[row.Ma_CC] = [];
    grouped[row.Ma_CC].push(row);
  });
  return KTPT_getCachedRowsSafe_(SHEET_NAMES.KH_TAU).map(function(row) {
    return Object.assign({}, row, { Ma_CC: String(row.Ma_CC || '').replace(/^'/, '').trim() });
  }).filter(function(tau) {
    return tau.Ma_CC && (KTPT_intervalOverlaps_(KTPT_getTauTgCc_(tau), KTPT_getTauTgRc_(tau), yesterdayStart, todayStart) || touched[tau.Ma_CC]);
  }).sort(function(a, b) { return parseDateSafe(b.TG_CC).getTime() - parseDateSafe(a.TG_CC).getTime(); }).map(function(tau) {
    const allocations = grouped[tau.Ma_CC] || [];
    return Object.assign({}, tau, {
      Nhu_Cau: allocations.reduce(function(total, row) { return total + Number(row.Nhu_Cau_Khai_Thac || 0); }, 0),
      Bo_Tris: allocations
    });
  });
}

function KTPT_getPlanManagementDataV3_(filters) {
  KTPT_setupFoundationSheets();
  const input = filters || {};
  const start = input.Tu_Ngay ? KTPT_parseRequiredDate_(input.Tu_Ngay, 'Tu ngay') : new Date(new Date().setHours(0, 0, 0, 0));
  const end = input.Den_Ngay ? KTPT_parseRequiredDate_(input.Den_Ngay, 'Den ngay') : new Date(new Date().setHours(23, 59, 59, 999));
  if (input.Den_Ngay && /^\d{4}-\d{2}-\d{2}$/.test(String(input.Den_Ngay))) end.setHours(23, 59, 59, 999);
  if (end.getTime() < start.getTime()) throw new Error('Den ngay phai lon hon hoac bang Tu ngay.');
  const keyword = KTPT_normalizeText_(input.Tu_Khoa || '');
  const loai = String(input.Loai_Bo_Tri || '').trim().toUpperCase();
  const tauMap = {};
  KTPT_getCachedRowsSafe_(SHEET_NAMES.KH_TAU).forEach(function(row) {
    const key = String(row.Ma_CC || '').replace(/^'/, '').trim();
    if (key) tauMap[key] = row;
  });
  const allBoTri = KTPT_getCachedRowsSafe_(SHEET_NAMES.BO_TRI_PT).map(KTPT_toBoTriClientRow_);
  const boTriRows = allBoTri.filter(function(row) {
    if (loai && String(row.Loai_Bo_Tri || '').toUpperCase() !== loai) return false;
    const tgBd = parseDateSafe(row.TG_BD || row.Ngay_Ca).getTime();
    const tgKt = parseDateSafe(row.TG_KT || row.TG_BD || row.Ngay_Ca).getTime();
    if (isNaN(tgBd) || isNaN(tgKt) || tgBd > end.getTime() || tgKt < start.getTime()) return false;
    if (!keyword) return true;
    const tau = tauMap[row.Ma_CC] || {};
    return KTPT_normalizeText_([row.Ma_KH_Ca, row.Ma_BT, row.Ma_CC, tau.Ten_Tau, tau.TG_CC, tau.Cau_Cang, row.Ma_PT, row.Nhom_PT, row.Khu_Vuc].join(' ')).indexOf(keyword) !== -1;
  }).sort(function(a, b) { return parseDateSafe(b.TG_BD || b.Ngay_Ca).getTime() - parseDateSafe(a.TG_BD || a.Ngay_Ca).getTime(); });

  const boTriByMaCc = {};
  const nonTauMap = {};
  boTriRows.forEach(function(row) {
    if (row.Ma_CC) {
      if (!boTriByMaCc[row.Ma_CC]) boTriByMaCc[row.Ma_CC] = [];
      boTriByMaCc[row.Ma_CC].push(row);
    } else {
      const key = row.Ma_KH_Ca || row.Ma_BT;
      if (!nonTauMap[key]) nonTauMap[key] = { Ma_KH_Ca: key, Loai_Bo_Tri: row.Loai_Bo_Tri, Khu_Vuc: row.Khu_Vuc, Ngay_Ca: row.Ngay_Ca, Ca_KH: row.Ca_KH, Bo_Tris: [] };
      nonTauMap[key].Bo_Tris.push(row);
    }
  });
  const tauKeys = {};
  Object.keys(boTriByMaCc).forEach(function(maCc) { tauKeys[maCc] = true; });
  if (!loai || loai === KTPT_LOAI_BO_TRI.TAU) {
    Object.keys(tauMap).forEach(function(maCc) {
      const tau = tauMap[maCc];
      const tgCc = parseDateSafe(KTPT_getTauTgCc_(tau)).getTime();
      const tgRc = parseDateSafe(KTPT_getTauTgRc_(tau)).getTime();
      const inRange = !isNaN(tgCc) && !isNaN(tgRc) && tgCc <= end.getTime() && tgRc >= start.getTime();
      const matches = !keyword || KTPT_normalizeText_([tau.Ma_CC, tau.Ten_Tau, tau.TG_CC, tau.Cau_Cang].join(' ')).indexOf(keyword) !== -1;
      if (inRange && matches) tauKeys[maCc] = true;
    });
  }
  const tauRows = Object.keys(tauKeys).map(function(maCc) {
    const tau = tauMap[maCc] || { Ma_CC: maCc };
    return Object.assign({}, tau, { Ma_CC: maCc, Bo_Tris: boTriByMaCc[maCc] || [] });
  }).filter(function(tau) {
    if (!keyword) return true;
    return KTPT_normalizeText_([tau.Ma_CC, tau.Ten_Tau, tau.TG_CC, tau.Cau_Cang].join(' ')).indexOf(keyword) !== -1 || tau.Bo_Tris.length > 0;
  }).map(function(row) {
    return Object.assign({}, row, { TG_CC: KTPT_getTauTgCc_(row), TG_RC: KTPT_getTauTgRc_(row) });
  }).sort(function(a, b) { return parseDateSafe(b.TG_CC).getTime() - parseDateSafe(a.TG_CC).getTime(); });
  const destinationOptions = allBoTri.filter(function(row) {
    return row.Trang_Thai_Dong === KTPT_TRANG_THAI_DONG.HIEU_LUC;
  }).map(function(row) {
    const tau = tauMap[row.Ma_CC] || {};
    return {
      value: row.Ma_BT,
      text: row.Ma_CC ? [tau.Ten_Tau || row.Ma_CC, tau.TG_CC || '', tau.Cau_Cang || '', row.Nhom_PT, row.Ma_BT].join(' | ') : [row.Khu_Vuc || row.Loai_Bo_Tri, row.Ngay_Ca || '', row.Nhom_PT, row.Ma_BT].join(' | '),
      Nhom_PT: row.Nhom_PT,
      TG_BD: row.TG_BD,
      TG_KT: row.TG_KT
    };
  });
  return KTPT_toClientValue_({
    success: true,
    tauRows: tauRows.slice(0, 200),
    nonTauPlans: Object.keys(nonTauMap).map(function(key) { return nonTauMap[key]; }).slice(0, 200),
    boTriRows: boTriRows.slice(0, 500),
    adjustmentReasons: KTPT_getAllocationAdjustmentReasons(),
    adjustmentTypes: typeof KTPT_getAllocationAdjustmentTypes === 'function' ? KTPT_getAllocationAdjustmentTypes() : [],
    destinationOptions: destinationOptions.slice(0, 500),
    serverNow: new Date()
  });
}

function KTPT_getPlanDeletePreview(payload) {
  const input = payload || {};
  const loai = String(input.Loai_Bo_Tri || '').trim().toUpperCase();
  const maCc = String(input.Ma_CC || '').replace(/^'/, '').trim();
  const maKhCa = String(input.Ma_KH_Ca || '').replace(/^'/, '').trim();
  const tau = maCc ? KTPT_getExistingTauByMaCc_(maCc) : null;
  const allocations = KTPT_getCachedRowsSafe_(SHEET_NAMES.BO_TRI_PT).filter(function(row) {
    if (maCc) return String(row.Ma_CC || '').replace(/^'/, '').trim() === maCc;
    return maKhCa && String(row.Ma_KH_Ca || '').replace(/^'/, '').trim() === maKhCa;
  }).map(KTPT_toBoTriClientRow_);
  if (!tau && !allocations.length) throw new Error('Khong tim thay ke hoach can xoa.');
  const confirmText = maCc || maKhCa;
  return KTPT_toClientValue_({
    success: true,
    Loai_Bo_Tri: loai || (maCc ? KTPT_LOAI_BO_TRI.TAU : (allocations[0] && allocations[0].Loai_Bo_Tri)),
    Ma_CC: maCc,
    Ma_KH_Ca: maKhCa,
    Ten_Tau: tau ? tau.Ten_Tau : '',
    TG_CC: tau ? KTPT_getTauTgCc_(tau) : '',
    Cau_Cang: tau ? tau.Cau_Cang : '',
    allocationCount: allocations.length,
    allocations: allocations,
    confirmText: confirmText,
    warning: maCc ? 'Xoa vat ly thong tin tau va toan bo bo tri PT lien quan.' : 'Xoa vat ly toan bo bo tri PT cua ky ke hoach.'
  });
}

function KTPT_deletePlan(payload) {
  const preview = KTPT_getPlanDeletePreview(payload);
  const input = payload || {};
  if (String(input.Confirm_Text || '').trim() !== String(preview.confirmText || '').trim()) {
    throw new Error('Noi dung xac nhan khong dung. Vui long nhap chinh xac: ' + preview.confirmText);
  }
  const maCc = String(preview.Ma_CC || '').trim();
  const maKhCa = String(preview.Ma_KH_Ca || '').trim();
  const boTriResult = KTPT_deleteOperationalRows_(SHEET_NAMES.BO_TRI_PT, function(row) {
    return maCc
      ? String(row.Ma_CC || '').replace(/^'/, '').trim() === maCc
      : String(row.Ma_KH_Ca || '').replace(/^'/, '').trim() === maKhCa;
  });
  let tauDeleted = 0;
  if (maCc) {
    tauDeleted = KTPT_deleteOperationalRows_(SHEET_NAMES.KH_TAU, function(row) {
      return String(row.Ma_CC || '').replace(/^'/, '').trim() === maCc;
    }).deleted;
  }
  return KTPT_toClientValue_({
    success: true,
    message: 'Da xoa vat ly ke hoach ' + (maCc || maKhCa) + ': ' + tauDeleted + ' dong KH_Tau, ' + boTriResult.deleted + ' dong Bo_Tri_PT.',
    deletedTauRows: tauDeleted,
    deletedBoTriRows: boTriResult.deleted
  });
}

function KTPT_getPlanInitDataV3_() {
  const setup = KTPT_setupFoundationSheets();
  return KTPT_toClientValue_({
    success: true,
    serverVersion: 'KTPT_CONFIRMATION_QUEUE_V30_20260814',
    serverCapabilities: {
      planManagement: true,
      planningPeriod: true,
      updateTauPlan: true,
      updateBoTriPlan: true,
      adjustAllocation: true,
      cancelBoTriPlan: true,
      deletePlan: true,
      adjustmentType: true,
      fileImport: true,
      fileImportV2: false,
      sourcePlanImport: true,
      sourcePlanPdf: true,
      sourcePlanExcel: true,
      equipmentAvailability: true,
      unifiedConfirmationQueue: true,
      allocationDispatchConfirmation: true
    },
    setupResult: setup,
    masterData: KTPT_getMasterDataInit(),
    foundationStatus: KTPT_getFoundationStatus(),
    tauList: KTPT_getCurrentTauList_(),
    boTriList: KTPT_getCurrentBoTriList_(30),
    yesterdayPlanList: KTPT_getYesterdayPlanList_()
  });
}

/** Tra danh sach PT phu hop cung dung logic NK_SC nhu buoc luu. */
function KTPT_getEquipmentAvailabilityForPlan(payload) {
  const input = payload || {};
  const plannedAt = KTPT_parseRequiredDate_(input.Thoi_Diem_Lap_KH, 'Thoi diem lap ke hoach');
  const masterData = KTPT_getMasterDataInit();
  const equipment = (masterData.equipmentList || []).filter(function(pt) {
    const status = KTPT_normalizeText_(pt.Trang_thai || '');
    return status !== KTPT_normalizeText_('Thanh lý')
      && status !== KTPT_normalizeText_('Chuyển đơn vị');
  });
  const check = KTPT_checkEquipmentRepairOverlap({
    Ma_PT: equipment.map(function(pt) { return pt.Ma_PT; }).join(','),
    TG_BD: input.TG_BD,
    TG_KT: input.TG_KT,
    Thoi_Diem_Lap_KH: plannedAt
  });
  const unavailable = {};
  (check.conflicts || []).forEach(function(item) {
    unavailable[String(item.maPt || '').toUpperCase()] = true;
  });
  return KTPT_toClientValue_({
    success: true,
    mode: check.mode || 'INTERVAL',
    checkAt: check.checkAt || '',
    availableCodes: equipment.filter(function(pt) {
      return !unavailable[String(pt.Ma_PT || '').toUpperCase()];
    }).map(function(pt) { return pt.Ma_PT; }),
    unavailable: check.conflicts || []
  });
}

// 10/08/2026: Quan ly du lieu da nhap - sua tai cho, khong tao dong moi.
function KTPT_getPlanManagementData(filters) {
  const input = filters || {};
  const start = input.Tu_Ngay ? KTPT_parseRequiredDate_(input.Tu_Ngay, 'Tu ngay') : new Date(new Date().setHours(0, 0, 0, 0));
  const end = input.Den_Ngay ? KTPT_parseRequiredDate_(input.Den_Ngay, 'Den ngay') : new Date(new Date().setHours(23, 59, 59, 999));
  if (input.Den_Ngay && /^\d{4}-\d{2}-\d{2}$/.test(String(input.Den_Ngay))) end.setHours(23, 59, 59, 999);
  if (end.getTime() < start.getTime()) throw new Error('Den ngay phai lon hon hoac bang Tu ngay.');
  const keyword = KTPT_normalizeText_(input.Tu_Khoa || '');
  const loai = String(input.Loai_Bo_Tri || '').trim().toUpperCase();

  const tauRows = KTPT_getCachedRowsSafe_(SHEET_NAMES.KH_TAU).filter(function(row) {
    const tgCc = parseDateSafe(KTPT_getTauTgCc_(row)).getTime();
    const tgRc = parseDateSafe(KTPT_getTauTgRc_(row)).getTime();
    const overlap = !isNaN(tgCc) && !isNaN(tgRc) && tgCc <= end.getTime() && tgRc >= start.getTime();
    if (!overlap) return false;
    if (!keyword) return true;
    return KTPT_normalizeText_([row.Ma_CC, row.Ten_Tau, row.Cau_Cang].join(' ')).indexOf(keyword) !== -1;
  }).map(function(row) {
    return Object.assign({}, row, { TG_CC: KTPT_getTauTgCc_(row), TG_RC: KTPT_getTauTgRc_(row) });
  }).sort(function(a, b) { return parseDateSafe(b.TG_CC).getTime() - parseDateSafe(a.TG_CC).getTime(); });

  const boTriRows = KTPT_getCachedRowsSafe_(SHEET_NAMES.BO_TRI_PT).filter(function(row) {
    if (loai && String(row.Loai_Bo_Tri || '').trim().toUpperCase() !== loai) return false;
    const tgBd = parseDateSafe(row.TG_BD || row.Ngay).getTime();
    const tgKt = parseDateSafe(row.TG_KT || row.TG_BD || row.Ngay).getTime();
    const overlap = !isNaN(tgBd) && !isNaN(tgKt) && tgBd <= end.getTime() && tgKt >= start.getTime();
    if (!overlap) return false;
    if (!keyword) return true;
    return KTPT_normalizeText_([row.Ma_BT, row.Ma_CC, row.Ma_PT, row.Nhom_PT, row.Khu_Vuc].join(' ')).indexOf(keyword) !== -1;
  }).sort(function(a, b) { return parseDateSafe(b.TG_BD || b.Ngay).getTime() - parseDateSafe(a.TG_BD || a.Ngay).getTime(); });

  return KTPT_toClientValue_({
    success: true,
    tauRows: tauRows.slice(0, 200),
    boTriRows: boTriRows.slice(0, 500),
    adjustmentReasons: KTPT_getAllocationAdjustmentReasons()
  });
}

function KTPT_updateTauPlan(payload) {
  const input = payload || {};
  const maCc = String(input.Ma_CC || '').replace(/^'/, '').trim();
  const original = KTPT_getExistingTauByMaCc_(maCc);
  if (!original) throw new Error('Khong tim thay ke hoach tau ' + maCc + '.');
  const tgCc = KTPT_parseRequiredDate_(input.TG_CC, 'TG cap cau');
  const tgRc = KTPT_parseRequiredDate_(input.TG_RC, 'TG roi cau');
  if (tgRc.getTime() <= tgCc.getTime()) throw new Error('TG roi cau phai sau TG cap cau.');
  if (!String(input.Ten_Tau || '').trim()) throw new Error('Vui long nhap ten tau.');
  if (!String(input.Loai_Hang_Hoa || '').trim()) throw new Error('Vui long chon loai hang hoa.');
  if (!String(input.Cau_Cang || '').trim()) throw new Error('Vui long chon cau cang.');

  const linked = KTPT_getCachedRowsSafe_(SHEET_NAMES.BO_TRI_PT).filter(function(row) {
    return String(row.Ma_CC || '').replace(/^'/, '').trim() === maCc &&
      String(row.Trang_Thai_Dong || '').trim() !== KTPT_TRANG_THAI_DONG.HUY;
  });
  const outside = linked.filter(function(row) {
    const bd = parseDateSafe(row.TG_BD).getTime();
    const kt = parseDateSafe(row.TG_KT).getTime();
    return isNaN(bd) || isNaN(kt) || bd < tgCc.getTime() || kt > tgRc.getTime();
  });
  if (outside.length) {
    throw new Error('Khong the thu hep thoi gian tau: co ' + outside.length + ' dong Bo_Tri_PT nam ngoai khoang moi. Hay sua/huy cac dong bo tri truoc.');
  }

  const update = {
    Ten_Tau: String(input.Ten_Tau || '').trim(),
    Loai_Hang_Hoa: String(input.Loai_Hang_Hoa || '').trim(),
    TG_CC_Du_Kien: tgCc,
    TG_RC_Du_Kien: tgRc,
    SL_XD: Number(input.SL_XD || 0),
    Don_Vi_SL: String(input.Don_Vi_SL || '').trim(),
    Cau_Cang: String(input.Cau_Cang || '').trim(),
    Ghi_Chu: String(input.Ghi_Chu || '').trim()
  };
  const result = KTPT_updateOperationalRecord(SHEET_NAMES.KH_TAU, 'Ma_CC', maCc, update);
  if (!result || !result.success) throw new Error('Khong cap nhat duoc ke hoach tau ' + maCc + '.');
  if (String(original.Cau_Cang || '').trim() !== update.Cau_Cang) {
    linked.forEach(function(row) {
      KTPT_updateOperationalRecord(SHEET_NAMES.BO_TRI_PT, 'Ma_BT', row.Ma_BT, { Khu_Vuc: update.Cau_Cang });
    });
  }
  return KTPT_toClientValue_({ success: true, message: 'Da sua ke hoach tau ' + maCc + '.', row: Object.assign({}, original, update) });
}

function KTPT_getPlanInitData() {
  return KTPT_toClientValue_({
    success: true,
    serverVersion: 'KTPT_PHASE2_20260810',
    serverCapabilities: {
      planManagement: true,
      updateTauPlan: true,
      updateBoTriPlan: true,
      adjustAllocation: true,
      cancelBoTriPlan: true
    },
    masterData: KTPT_getMasterDataInit(),
    foundationStatus: KTPT_getFoundationStatus(),
    tauList: KTPT_getCurrentTauList_(),
    boTriList: KTPT_getCurrentBoTriList_(30),
    yesterdayPlanList: KTPT_getYesterdayPlanList_()
  });
}

// 06/08/2026: Override ket qua luu de tra lai bang ke hoach ngay hom qua.
function KTPT_savePlanEntries(payload) {
  KTPT_setupFoundationSheets();
  const input = payload || {};
  const loaiBoTri = String(input.Loai_Bo_Tri || '').trim().toUpperCase();
  const drafts = (input.Bo_Tris || []).filter(function(row) {
    return String(row.Nhom_PT || '').trim() && (String(row.Ma_PT || '').trim() || Number(row.Nhu_Cau_Khai_Thac) > 0);
  });
  if (!drafts.length) throw new Error('Vui long nhap it nhat mot dong bo tri co nhu cau hoac ma PT.');

  let tauRow = null;
  let tauCreated = false;
  if (loaiBoTri === KTPT_LOAI_BO_TRI.TAU) {
    const tauMode = String(input.Tau_Mode || 'NEW').trim().toUpperCase();
    if (tauMode === 'EXISTING') {
      tauRow = KTPT_getExistingTauByMaCc_(input.Ma_CC);
      if (!tauRow) throw new Error('Khong tim thay ma cap cau da chon.');
    } else {
      tauRow = KTPT_buildKhTauRow_(input.Tau || input);
      const existing = KTPT_getExistingTauByMaCc_(tauRow.Ma_CC);
      if (existing) tauRow = existing;
      else {
        KTPT_appendOperationalRow(SHEET_NAMES.KH_TAU, tauRow, KTPT_getTauTgCc_(tauRow));
        tauCreated = true;
      }
    }
  }

  const rows = drafts.map(function(draft) {
    const rowInput = Object.assign({}, draft, {
      Loai_Bo_Tri: loaiBoTri,
      Ma_CC: loaiBoTri === KTPT_LOAI_BO_TRI.TAU ? ((tauRow && tauRow.Ma_CC) || input.Ma_CC) : '',
      Khu_Vuc: loaiBoTri === KTPT_LOAI_BO_TRI.TAU ? '' : (draft.Khu_Vuc || input.Khu_Vuc || '')
    });
    return KTPT_buildBoTriPtRow_(rowInput, tauRow);
  });

  rows.forEach(function(row) {
    const overlap = KTPT_checkAllocationOverlap(row);
    if (overlap.level === KTPT_KIEM_TRA_TRUNG.STRICT && overlap.conflicts.length) {
      throw new Error('Phuong tien bi trung lich bo tri, khong the luu: ' + overlap.conflicts.map(function(item) { return item.maPt; }).join(', '));
    }
  });
  rows.forEach(function(row) { KTPT_appendOperationalRow(SHEET_NAMES.BO_TRI_PT, row, row.TG_BD); });

  return KTPT_toClientValue_({
    success: true,
    message: 'Da luu ' + rows.length + ' dong ke hoach/bo tri phuong tien.',
    tauCreated: tauCreated,
    tauRow: tauRow,
    boTriRows: rows,
    tauList: KTPT_getCurrentTauList_(),
    boTriList: KTPT_getCurrentBoTriList_(30),
    yesterdayPlanList: KTPT_getYesterdayPlanList_()
  });
}

function KTPT_savePlanEntry(payload) {
  const input = payload || {};
  input.Bo_Tris = [input.Bo_Tri || input];
  return KTPT_savePlanEntries(input);
}

// 06/08/2026: Override nhanh hon, kem danh sach Bo_Tri_PT hien co theo Ma_CC.
function KTPT_getYesterdayPlanList_() {
  const now = new Date();
  const start = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1, 0, 0, 0);
  const end = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, 0, 0);
  const tauRows = KTPT_getCachedRowsSafe_(SHEET_NAMES.KH_TAU).map(function(row) {
    return {
      Ma_CC: String(row.Ma_CC || '').replace(/^'/, '').trim(),
      Ten_Tau: row.Ten_Tau || '',
      Loai_Hang_Hoa: row.Loai_Hang_Hoa || '',
      TG_CC: row.TG_CC || '',
      TG_RC: row.TG_RC || '',
      SL_XD: row.SL_XD || '',
      Don_Vi_SL: row.Don_Vi_SL || '',
      Cau_Cang: row.Cau_Cang || '',
      Ghi_Chu: row.Ghi_Chu || ''
    };
  }).filter(function(row) { return !!row.Ma_CC; });
  const boTriRows = KTPT_getCachedRowsSafe_(SHEET_NAMES.BO_TRI_PT);
  const demandByMaCc = {};
  const boTriByMaCc = {};
  boTriRows.forEach(function(row) {
    const maCc = String(row.Ma_CC || '').replace(/^'/, '').trim();
    if (!maCc) return;
    if (!boTriByMaCc[maCc]) boTriByMaCc[maCc] = [];
    boTriByMaCc[maCc].push({
      Ma_BT: String(row.Ma_BT || '').replace(/^'/, '').trim(),
      Ma_CC: maCc,
      Ngay: row.Ngay || '',
      Ma_PT: String(row.Ma_PT || '').replace(/^'/, '').trim(),
      Nhom_PT: row.Nhom_PT || '',
      TG_BD: row.TG_BD || '',
      TG_KT: row.TG_KT || '',
      Nhu_Cau_Khai_Thac: row.Nhu_Cau_Khai_Thac || '',
      Ghi_Chu: row.Ghi_Chu || ''
    });
    if (KTPT_isDateInRange_(row.TG_BD || row.Ngay, start, end)) {
      const demand = Number(row.Nhu_Cau_Khai_Thac || 0);
      demandByMaCc[maCc] = (demandByMaCc[maCc] || 0) + (isFinite(demand) ? demand : 0);
    }
  });
  return tauRows.filter(function(tau) {
    return KTPT_isDateInRange_(KTPT_getTauTgCc_(tau), start, end) || KTPT_isDateInRange_(KTPT_getTauTgRc_(tau), start, end) || demandByMaCc[tau.Ma_CC] > 0;
  }).sort(function(a, b) {
    return parseDateSafe(b.TG_CC).getTime() - parseDateSafe(a.TG_CC).getTime();
  }).map(function(tau) {
    const rows = (boTriByMaCc[tau.Ma_CC] || []).sort(function(a, b) {
      return parseDateSafe(b.TG_BD || b.Ngay).getTime() - parseDateSafe(a.TG_BD || a.Ngay).getTime();
    });
    const latestByGroup = {};
    rows.forEach(function(row) {
      const groupKey = String(row.Nhom_PT || '').trim();
      if (groupKey && !latestByGroup[groupKey]) latestByGroup[groupKey] = row;
    });
    return {
      Ma_CC: tau.Ma_CC,
      Ten_Tau: tau.Ten_Tau,
      Loai_Hang_Hoa: tau.Loai_Hang_Hoa,
      Cau_Cang: tau.Cau_Cang,
      TG_CC: KTPT_getTauTgCc_(tau),
      TG_RC: KTPT_getTauTgRc_(tau),
      SL_XD: tau.SL_XD,
      Don_Vi_SL: tau.Don_Vi_SL,
      Ghi_Chu: tau.Ghi_Chu,
      Nhu_Cau: demandByMaCc[tau.Ma_CC] || 0,
      Bo_Tris: Object.keys(latestByGroup).map(function(key) { return latestByGroup[key]; })
    };
  });
}

// 06/08/2026: Override tinh Nhu_Cau khong cong lap cac lan cap nhat cung nhom PT.
function KTPT_getYesterdayPlanList_() {
  const now = new Date();
  const start = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1, 0, 0, 0);
  const end = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, 0, 0);
  const tauRows = KTPT_getCachedRowsSafe_(SHEET_NAMES.KH_TAU).map(function(row) {
    return {
      Ma_CC: String(row.Ma_CC || '').replace(/^'/, '').trim(),
      Ten_Tau: row.Ten_Tau || '',
      Loai_Hang_Hoa: row.Loai_Hang_Hoa || '',
      TG_CC: row.TG_CC || '',
      TG_RC: row.TG_RC || '',
      SL_XD: row.SL_XD || '',
      Don_Vi_SL: row.Don_Vi_SL || '',
      Cau_Cang: row.Cau_Cang || '',
      Ghi_Chu: row.Ghi_Chu || ''
    };
  }).filter(function(row) { return !!row.Ma_CC; });

  const latestByMaCcGroup = {};
  KTPT_getCachedRowsSafe_(SHEET_NAMES.BO_TRI_PT).forEach(function(row) {
    const maCc = String(row.Ma_CC || '').replace(/^'/, '').trim();
    const group = String(row.Nhom_PT || '').trim();
    if (!maCc || !group) return;
    if (!KTPT_isDateInRange_(row.TG_BD || row.Ngay, start, end)) return;
    const key = maCc + '||' + group;
    const currentTime = parseDateSafe(row.TG_BD || row.Ngay).getTime();
    const oldTime = latestByMaCcGroup[key] ? parseDateSafe(latestByMaCcGroup[key].TG_BD || latestByMaCcGroup[key].Ngay).getTime() : -Infinity;
    if (!latestByMaCcGroup[key] || currentTime >= oldTime) {
      latestByMaCcGroup[key] = {
        Ma_BT: String(row.Ma_BT || '').replace(/^'/, '').trim(),
        Ma_CC: maCc,
        Ngay: row.Ngay || '',
        Ma_PT: String(row.Ma_PT || '').replace(/^'/, '').trim(),
        Nhom_PT: group,
        TG_BD: row.TG_BD || '',
        TG_KT: row.TG_KT || '',
        Nhu_Cau_Khai_Thac: row.Nhu_Cau_Khai_Thac || '',
        Ghi_Chu: row.Ghi_Chu || ''
      };
    }
  });

  const boTriByMaCc = {};
  const demandByMaCc = {};
  Object.keys(latestByMaCcGroup).forEach(function(key) {
    const row = latestByMaCcGroup[key];
    if (!boTriByMaCc[row.Ma_CC]) boTriByMaCc[row.Ma_CC] = [];
    boTriByMaCc[row.Ma_CC].push(row);
    const demand = Number(row.Nhu_Cau_Khai_Thac || 0);
    demandByMaCc[row.Ma_CC] = (demandByMaCc[row.Ma_CC] || 0) + (isFinite(demand) ? demand : 0);
  });

  return tauRows.filter(function(tau) {
    return KTPT_isDateInRange_(KTPT_getTauTgCc_(tau), start, end) || KTPT_isDateInRange_(KTPT_getTauTgRc_(tau), start, end) || demandByMaCc[tau.Ma_CC] > 0;
  }).sort(function(a, b) {
    return parseDateSafe(b.TG_CC).getTime() - parseDateSafe(a.TG_CC).getTime();
  }).map(function(tau) {
    return {
      Ma_CC: tau.Ma_CC,
      Ten_Tau: tau.Ten_Tau,
      Loai_Hang_Hoa: tau.Loai_Hang_Hoa,
      Cau_Cang: tau.Cau_Cang,
      TG_CC: KTPT_getTauTgCc_(tau),
      TG_RC: KTPT_getTauTgRc_(tau),
      SL_XD: tau.SL_XD,
      Don_Vi_SL: tau.Don_Vi_SL,
      Ghi_Chu: tau.Ghi_Chu,
      Nhu_Cau: demandByMaCc[tau.Ma_CC] || 0,
      Bo_Tris: boTriByMaCc[tau.Ma_CC] || []
    };
  });
}

// Public API Phase 3: wrappers dat cuoi file de cac ban override cu khong che lap.
function KTPT_savePlanEntries(payload) { return KTPT_savePlanEntriesV3_(payload); }
function KTPT_savePlanEntry(payload) { return KTPT_savePlanEntryV3_(payload); }
function KTPT_getYesterdayPlanList_() { return KTPT_getYesterdayPlanListV3_(); }
function KTPT_getPlanManagementData(filters) { return KTPT_getPlanManagementDataV3_(filters); }
function KTPT_getPlanInitData() { return KTPT_getPlanInitDataV3_(); }

// 08/08/2026: Ban tuong thich cu - lay PT/nhu cau gan nhat theo Ma_CC.
function KTPT_intervalOverlaps_(startValue, endValue, rangeStart, rangeEnd) {
  const start = parseDateSafe(startValue);
  const end = parseDateSafe(endValue || startValue);
  if (isNaN(start.getTime())) return false;
  const safeEnd = isNaN(end.getTime()) ? start : end;
  return start.getTime() < rangeEnd.getTime() && safeEnd.getTime() > rangeStart.getTime();
}

function KTPT_toBoTriClientRow_(row) {
  return {
    Ma_BT: String(row.Ma_BT || '').replace(/^'/, '').trim(),
    Ma_CC: String(row.Ma_CC || '').replace(/^'/, '').trim(),
    Ngay: row.Ngay || '',
    Ma_PT: String(row.Ma_PT || '').replace(/^'/, '').trim(),
    Nhom_PT: row.Nhom_PT || '',
    TG_BD: row.TG_BD || '',
    TG_KT: row.TG_KT || '',
    Nhu_Cau_Khai_Thac: row.Nhu_Cau_Khai_Thac || '',
    Ghi_Chu: row.Ghi_Chu || ''
  };
}

function KTPT_getYesterdayPlanListLegacy20260808_() {
  const now = new Date();
  const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, 0, 0);
  const yesterdayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1, 0, 0, 0);
  const yesterdayEnd = todayStart;

  const tauRows = KTPT_getCachedRowsSafe_(SHEET_NAMES.KH_TAU).map(function(row) {
    return {
      Ma_CC: String(row.Ma_CC || '').replace(/^'/, '').trim(),
      Ten_Tau: row.Ten_Tau || '',
      Loai_Hang_Hoa: row.Loai_Hang_Hoa || '',
      TG_CC: row.TG_CC || '',
      TG_RC: row.TG_RC || '',
      SL_XD: row.SL_XD || '',
      Don_Vi_SL: row.Don_Vi_SL || '',
      Cau_Cang: row.Cau_Cang || '',
      Ghi_Chu: row.Ghi_Chu || ''
    };
  }).filter(function(row) { return !!row.Ma_CC; });

  const latestByMaCcGroup = {};
  const touchedYesterday = {};
  KTPT_getCachedRowsSafe_(SHEET_NAMES.BO_TRI_PT).forEach(function(row) {
    const maCc = String(row.Ma_CC || '').replace(/^'/, '').trim();
    const group = String(row.Nhom_PT || '').trim();
    if (!maCc || !group) return;
    if (KTPT_intervalOverlaps_(row.TG_BD || row.Ngay, row.TG_KT || row.Ngay, yesterdayStart, yesterdayEnd)) {
      touchedYesterday[maCc] = true;
    }
    const key = maCc + '||' + group;
    const currentTime = parseDateSafe(row.TG_BD || row.Ngay).getTime();
    const oldTime = latestByMaCcGroup[key] ? parseDateSafe(latestByMaCcGroup[key].TG_BD || latestByMaCcGroup[key].Ngay).getTime() : -Infinity;
    if (!latestByMaCcGroup[key] || currentTime >= oldTime) {
      latestByMaCcGroup[key] = KTPT_toBoTriClientRow_(row);
    }
  });

  const boTriByMaCc = {};
  const demandByMaCc = {};
  Object.keys(latestByMaCcGroup).forEach(function(key) {
    const row = latestByMaCcGroup[key];
    if (!boTriByMaCc[row.Ma_CC]) boTriByMaCc[row.Ma_CC] = [];
    boTriByMaCc[row.Ma_CC].push(row);
    const demand = Number(row.Nhu_Cau_Khai_Thac || 0);
    demandByMaCc[row.Ma_CC] = (demandByMaCc[row.Ma_CC] || 0) + (isFinite(demand) ? demand : 0);
  });

  return tauRows.filter(function(tau) {
    return KTPT_intervalOverlaps_(KTPT_getTauTgCc_(tau), KTPT_getTauTgRc_(tau), yesterdayStart, yesterdayEnd) || touchedYesterday[tau.Ma_CC];
  }).sort(function(a, b) {
    return parseDateSafe(b.TG_CC).getTime() - parseDateSafe(a.TG_CC).getTime();
  }).map(function(tau) {
    return {
      Ma_CC: tau.Ma_CC,
      Ten_Tau: tau.Ten_Tau,
      Loai_Hang_Hoa: tau.Loai_Hang_Hoa,
      Cau_Cang: tau.Cau_Cang,
      TG_CC: KTPT_getTauTgCc_(tau),
      TG_RC: KTPT_getTauTgRc_(tau),
      SL_XD: tau.SL_XD,
      Don_Vi_SL: tau.Don_Vi_SL,
      Ghi_Chu: tau.Ghi_Chu,
      Nhu_Cau: demandByMaCc[tau.Ma_CC] || 0,
      Bo_Tris: boTriByMaCc[tau.Ma_CC] || []
    };
  });
}

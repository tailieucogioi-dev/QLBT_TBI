// ====================================================================
// KTPT_AllocationService.js - Sua, huy va dieu chinh bo tri PT
// ====================================================================

function KTPT_getAllocationAdjustmentReasons() {
  return [
    { value: 'HU_HONG_THAY_THE', text: 'Phuong tien hu hong, thay phuong tien khac' },
    { value: 'HET_NHU_CAU', text: 'Het nhu cau khai thac' },
    { value: 'DIEU_CHUYEN_HO_TRO', text: 'Dieu chuyen ho tro tau/bai khac' },
    { value: 'BO_SUNG_DAP_UNG_NHU_CAU', text: 'Bo sung dap ung nhu cau khai thac' },
    { value: 'DIEU_CHINH_NHU_CAU', text: 'Dieu chinh nhu cau khai thac' },
    { value: 'KHAC', text: 'Ly do khac' }
  ];
}

function KTPT_getBoTriByMaBt_(maBt) {
  const key = String(maBt || '').replace(/^'/, '').trim();
  if (!key) return null;
  return KTPT_getCachedRowsSafe_(SHEET_NAMES.BO_TRI_PT).find(function(row) {
    return String(row.Ma_BT || '').replace(/^'/, '').trim() === key;
  }) || null;
}

function KTPT_nextRelatedMaBt_(maBt) {
  const match = String(maBt || '').match(/^(.*-)(\d+)$/);
  if (!match) throw new Error('Khong the sinh Ma_BT lien quan tu ' + maBt + '.');
  const width = match[2].length;
  let number = Number(match[2]);
  let candidate = '';
  do {
    number += 1;
    candidate = match[1] + String(number).padStart(width, '0');
  } while (KTPT_getBoTriByMaBt_(candidate));
  return candidate;
}

function KTPT_previewAllocationAdjustment(draft) {
  const input = draft || {};
  const original = input.Ma_BT ? KTPT_getBoTriByMaBt_(input.Ma_BT) : null;
  return KTPT_toClientValue_({
    success: true,
    original: original,
    overlap: KTPT_checkAllocationOverlap(input),
    reasons: KTPT_getAllocationAdjustmentReasons()
  });
}

function KTPT_updateBoTriPlan(payload) {
  const input = payload || {};
  const maBt = String(input.Ma_BT || '').replace(/^'/, '').trim();
  const original = KTPT_getBoTriByMaBt_(maBt);
  if (!original) throw new Error('Khong tim thay dong bo tri ' + maBt + '.');
  if (String(original.Trang_Thai_Dong || '').trim() === KTPT_TRANG_THAI_DONG.HUY) {
    throw new Error('Dong bo tri da huy, khong the sua.');
  }

  const tau = original.Ma_CC ? KTPT_getExistingTauByMaCc_(original.Ma_CC) : null;
  const built = KTPT_buildBoTriPtRow_(Object.assign({}, original, input, {
    Ma_BT: maBt,
    Ma_CC: original.Ma_CC || '',
    Loai_Bo_Tri: original.Loai_Bo_Tri,
    Trang_Thai_Dong: original.Trang_Thai_Dong || KTPT_TRANG_THAI_DONG.HIEU_LUC
  }), tau);
  const overlap = KTPT_checkAllocationOverlap(built);
  if (overlap.level === KTPT_KIEM_TRA_TRUNG.STRICT && overlap.conflicts.length) {
    throw new Error('Phuong tien bi trung lich bo tri: ' + overlap.conflicts.map(function(x) { return x.maPt; }).join(', '));
  }
  const result = KTPT_updateOperationalRecord(SHEET_NAMES.BO_TRI_PT, 'Ma_BT', maBt, built);
  if (!result || !result.success) throw new Error('Khong cap nhat duoc dong bo tri ' + maBt + '.');
  return KTPT_toClientValue_({ success: true, message: 'Da sua dong bo tri ' + maBt + '.', row: built });
}

function KTPT_cancelBoTriPlan(maBt, ghiChu) {
  const original = KTPT_getBoTriByMaBt_(maBt);
  if (!original) throw new Error('Khong tim thay dong bo tri ' + maBt + '.');
  const note = [String(original.Ghi_Chu || '').trim(), String(ghiChu || '').trim()].filter(Boolean).join(' | ');
  const result = KTPT_updateOperationalRecord(SHEET_NAMES.BO_TRI_PT, 'Ma_BT', maBt, {
    Trang_Thai_Dong: KTPT_TRANG_THAI_DONG.HUY,
    Ghi_Chu: note
  });
  if (!result || !result.success) throw new Error('Khong huy duoc dong bo tri ' + maBt + '.');
  return { success: true, message: 'Da huy dong bo tri ' + maBt + '.' };
}

function KTPT_adjustAllocation(payload) {
  const input = payload || {};
  const maBt = String(input.Ma_BT || '').replace(/^'/, '').trim();
  const original = KTPT_getBoTriByMaBt_(maBt);
  if (!original) throw new Error('Khong tim thay dong bo tri ' + maBt + '.');
  if (String(original.Trang_Thai_Dong || KTPT_TRANG_THAI_DONG.HIEU_LUC).trim() !== KTPT_TRANG_THAI_DONG.HIEU_LUC) {
    throw new Error('Chi duoc dieu chinh dong dang HIEU_LUC.');
  }

  const adjustAt = KTPT_parseRequiredDate_(input.Thoi_Diem_Dieu_Chinh, 'Thoi diem dieu chinh');
  const oldStart = KTPT_parseRequiredDate_(original.TG_BD, 'TGBD cu');
  const oldEnd = KTPT_parseRequiredDate_(original.TG_KT, 'TGKT cu');
  if (adjustAt.getTime() <= oldStart.getTime() || adjustAt.getTime() >= oldEnd.getTime()) {
    throw new Error('Thoi diem dieu chinh phai nam trong khoang hieu luc cua dong cu.');
  }
  const reason = String(input.Ly_Do_Dieu_Chinh || '').trim();
  if (!KTPT_getAllocationAdjustmentReasons().some(function(x) { return x.value === reason; })) {
    throw new Error('Vui long chon ly do dieu chinh hop le.');
  }

  const oldCodes = KTPT_parseMaPtList(original.Ma_PT);
  const removeSet = new Set(KTPT_parseMaPtList(input.PT_Rut).map(function(x) { return x.toUpperCase(); }));
  const addCodes = KTPT_parseMaPtList(input.PT_Bo_Sung);
  const nextCodes = [];
  oldCodes.forEach(function(code) { if (!removeSet.has(code.toUpperCase())) nextCodes.push(code); });
  addCodes.forEach(function(code) {
    if (!nextCodes.some(function(x) { return x.toUpperCase() === code.toUpperCase(); })) nextCodes.push(code);
  });

  const tau = original.Ma_CC ? KTPT_getExistingTauByMaCc_(original.Ma_CC) : null;
  const rootMaBt = String(original.Ma_BT_Goc || original.Ma_BT || '').replace(/^'/, '').trim();
  const newDraft = Object.assign({}, original, {
    Ma_BT: '',
    Ma_PT: nextCodes.join(','),
    TG_BD: adjustAt,
    TG_KT: oldEnd,
    Nhu_Cau_Khai_Thac: input.Nhu_Cau_Khai_Thac === '' || input.Nhu_Cau_Khai_Thac === undefined
      ? original.Nhu_Cau_Khai_Thac : input.Nhu_Cau_Khai_Thac,
    Loai_Dong: KTPT_LOAI_DONG.DIEU_CHINH,
    Ma_BT_Goc: rootMaBt,
    Thoi_Diem_Dieu_Chinh: adjustAt,
    Ly_Do_Dieu_Chinh: reason,
    Ma_BT_Lien_Quan: '',
    Trang_Thai_Dong: KTPT_TRANG_THAI_DONG.HIEU_LUC,
    Ghi_Chu: String(input.Ghi_Chu || original.Ghi_Chu || '').trim()
  });
  const nextRow = KTPT_buildBoTriPtRow_(newDraft, tau);
  let relatedRow = null;
  let targetOriginal = null;
  if (reason === 'DIEU_CHUYEN_HO_TRO') {
    const targetMaBt = String(input.Ma_BT_Nhan || '').replace(/^'/, '').trim();
    targetOriginal = KTPT_getBoTriByMaBt_(targetMaBt);
    if (!targetOriginal || targetMaBt === maBt) throw new Error('Vui long chon Ma_BT noi nhan hop le.');
    if (String(targetOriginal.Trang_Thai_Dong || KTPT_TRANG_THAI_DONG.HIEU_LUC).trim() !== KTPT_TRANG_THAI_DONG.HIEU_LUC) {
      throw new Error('Dong bo tri noi nhan phai dang HIEU_LUC.');
    }
    const targetStart = KTPT_parseRequiredDate_(targetOriginal.TG_BD, 'TGBD noi nhan');
    const targetEnd = KTPT_parseRequiredDate_(targetOriginal.TG_KT, 'TGKT noi nhan');
    if (adjustAt.getTime() <= targetStart.getTime() || adjustAt.getTime() >= targetEnd.getTime()) {
      throw new Error('Thoi diem dieu chinh phai nam trong khoang hieu luc cua noi nhan.');
    }
    const movedCodes = oldCodes.filter(function(code) { return removeSet.has(code.toUpperCase()); });
    if (!movedCodes.length) throw new Error('PT rut phai co it nhat mot ma de chuyen sang noi nhan.');
    const targetCodes = KTPT_parseMaPtList(targetOriginal.Ma_PT);
    movedCodes.forEach(function(code) {
      if (!targetCodes.some(function(x) { return x.toUpperCase() === code.toUpperCase(); })) targetCodes.push(code);
    });
    const targetTau = targetOriginal.Ma_CC ? KTPT_getExistingTauByMaCc_(targetOriginal.Ma_CC) : null;
    relatedRow = KTPT_buildBoTriPtRow_(Object.assign({}, targetOriginal, {
      Ma_BT: KTPT_nextRelatedMaBt_(nextRow.Ma_BT),
      Ma_PT: targetCodes.join(','),
      TG_BD: adjustAt,
      TG_KT: targetEnd,
      Loai_Dong: KTPT_LOAI_DONG.DIEU_CHINH,
      Ma_BT_Goc: String(targetOriginal.Ma_BT_Goc || targetOriginal.Ma_BT || '').replace(/^'/, '').trim(),
      Thoi_Diem_Dieu_Chinh: adjustAt,
      Ly_Do_Dieu_Chinh: reason,
      Ma_BT_Lien_Quan: nextRow.Ma_BT,
      Trang_Thai_Dong: KTPT_TRANG_THAI_DONG.HIEU_LUC,
      Ghi_Chu: String(input.Ghi_Chu_Noi_Nhan || input.Ghi_Chu || targetOriginal.Ghi_Chu || '').trim()
    }), targetTau);
    nextRow.Ma_BT_Lien_Quan = relatedRow.Ma_BT;
  }
  // Bo qua chinh dong goc trong luc preview; dong nay se duoc cat tai adjustAt truoc khi ghi dong moi.
  const overlap = KTPT_checkAllocationOverlap(Object.assign({}, nextRow, { Ma_BT: maBt }));
  const sourceConflicts = overlap.conflicts.filter(function(x) {
    return !targetOriginal || String(x.maBt || '') !== String(targetOriginal.Ma_BT || '');
  });
  if (overlap.level === KTPT_KIEM_TRA_TRUNG.STRICT && sourceConflicts.length) {
    throw new Error('Phuong tien sau dieu chinh bi trung lich: ' + sourceConflicts.map(function(x) { return x.maPt; }).join(', '));
  }
  if (relatedRow) {
    const targetOverlap = KTPT_checkAllocationOverlap(Object.assign({}, relatedRow, { Ma_BT: targetOriginal.Ma_BT }));
    const targetConflicts = targetOverlap.conflicts.filter(function(x) { return String(x.maBt || '') !== maBt; });
    if (targetOverlap.level === KTPT_KIEM_TRA_TRUNG.STRICT && targetConflicts.length) {
      throw new Error('Phuong tien tai noi nhan bi trung lich: ' + targetConflicts.map(function(x) { return x.maPt; }).join(', '));
    }
  }

  const cutResult = KTPT_updateOperationalRecord(SHEET_NAMES.BO_TRI_PT, 'Ma_BT', maBt, {
    TG_KT: adjustAt,
    Trang_Thai_Dong: KTPT_TRANG_THAI_DONG.HET_HIEU_LUC
  });
  if (!cutResult || !cutResult.success) throw new Error('Khong cat duoc dong bo tri cu.');
  if (targetOriginal) {
    const targetCut = KTPT_updateOperationalRecord(SHEET_NAMES.BO_TRI_PT, 'Ma_BT', targetOriginal.Ma_BT, {
      TG_KT: adjustAt,
      Trang_Thai_Dong: KTPT_TRANG_THAI_DONG.HET_HIEU_LUC
    });
    if (!targetCut || !targetCut.success) throw new Error('Khong cat duoc dong bo tri noi nhan.');
  }
  KTPT_appendOperationalRow(SHEET_NAMES.BO_TRI_PT, nextRow, nextRow.TG_BD);
  if (relatedRow) KTPT_appendOperationalRow(SHEET_NAMES.BO_TRI_PT, relatedRow, relatedRow.TG_BD);
  return KTPT_toClientValue_({
    success: true,
    message: 'Da cat dong ' + maBt + ' va tao dong dieu chinh ' + nextRow.Ma_BT + '.',
    oldMaBt: maBt,
    newRow: nextRow,
    relatedRow: relatedRow
  });
}

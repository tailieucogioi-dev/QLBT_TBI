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

function KTPT_getAllocationAdjustmentTypes() {
  return [
    { value: KTPT_LOAI_DIEU_CHINH.RUT_PT, text: 'Rut bot phuong tien' },
    { value: KTPT_LOAI_DIEU_CHINH.BO_SUNG_PT, text: 'Bo sung phuong tien' },
    { value: KTPT_LOAI_DIEU_CHINH.THAY_THE_PT, text: 'Thay the phuong tien' },
    { value: KTPT_LOAI_DIEU_CHINH.CHUYEN_PT, text: 'Chuyen phuong tien sang ke hoach khac' },
    { value: KTPT_LOAI_DIEU_CHINH.DIEU_CHINH_NHU_CAU, text: 'Dieu chinh nhu cau' }
  ];
}

function KTPT_inferAllocationAdjustmentType_(input, reason) {
  const requested = String((input || {}).Loai_Dieu_Chinh || '').trim().toUpperCase();
  if (reason === 'HU_HONG_THAY_THE') return KTPT_LOAI_DIEU_CHINH.THAY_THE_PT;
  if (reason === 'HET_NHU_CAU') return KTPT_LOAI_DIEU_CHINH.RUT_PT;
  if (reason === 'DIEU_CHUYEN_HO_TRO') return KTPT_LOAI_DIEU_CHINH.CHUYEN_PT;
  if (reason === 'BO_SUNG_DAP_UNG_NHU_CAU') return KTPT_LOAI_DIEU_CHINH.BO_SUNG_PT;
  if (reason === 'DIEU_CHINH_NHU_CAU') return KTPT_LOAI_DIEU_CHINH.DIEU_CHINH_NHU_CAU;
  if (KTPT_getAllocationAdjustmentTypes().some(function(item) { return item.value === requested; })) return requested;
  return KTPT_LOAI_DIEU_CHINH.DIEU_CHINH_NHU_CAU;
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
    Trang_Thai_Dong: original.Trang_Thai_Dong || KTPT_TRANG_THAI_DONG.HIEU_LUC,
    Trang_Thai_Xac_Nhan: 'CHO_XAC_NHAN',
    Thoi_Diem_Xac_Nhan_Thuc_Te: ''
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
  const originalEndValue = original.TG_KT;
  const originalStatusValue = original.Trang_Thai_Dong || KTPT_TRANG_THAI_DONG.HIEU_LUC;
  const originalConfirmStatusValue = original.Trang_Thai_Xac_Nhan || '';
  const originalConfirmTimeValue = original.Thoi_Diem_Xac_Nhan_Thuc_Te || '';
  if (new Date().getTime() < oldStart.getTime()) {
    throw new Error('Ke hoach chua bat dau. Hay dung chuc nang Sua bo tri phuong tien.');
  }
  if (adjustAt.getTime() <= oldStart.getTime() || adjustAt.getTime() >= oldEnd.getTime()) {
    throw new Error('Thoi diem dieu chinh phai nam trong khoang hieu luc cua dong cu.');
  }
  const reason = String(input.Ly_Do_Dieu_Chinh || '').trim();
  if (!KTPT_getAllocationAdjustmentReasons().some(function(x) { return x.value === reason; })) {
    throw new Error('Vui long chon ly do dieu chinh hop le.');
  }
  const adjustmentType = KTPT_inferAllocationAdjustmentType_(input, reason);

  const oldCodes = KTPT_parseMaPtList(original.Ma_PT);
  const removeSet = new Set(KTPT_parseMaPtList(input.PT_Rut).map(function(x) { return x.toUpperCase(); }));
  const addCodes = KTPT_parseMaPtList(input.PT_Bo_Sung);
  const missingRemove = Array.from(removeSet).filter(function(code) { return !oldCodes.some(function(oldCode) { return oldCode.toUpperCase() === code; }); });
  if (missingRemove.length) throw new Error('PT rut khong co trong dong hien tai: ' + missingRemove.join(', ') + '.');
  if ((adjustmentType === KTPT_LOAI_DIEU_CHINH.RUT_PT || adjustmentType === KTPT_LOAI_DIEU_CHINH.THAY_THE_PT || adjustmentType === KTPT_LOAI_DIEU_CHINH.CHUYEN_PT) && !removeSet.size) {
    throw new Error('Vui long nhap it nhat mot PT rut cho loai dieu chinh da chon.');
  }
  if ((adjustmentType === KTPT_LOAI_DIEU_CHINH.BO_SUNG_PT || adjustmentType === KTPT_LOAI_DIEU_CHINH.THAY_THE_PT) && !addCodes.length) {
    throw new Error('Vui long nhap it nhat mot PT bo sung cho loai dieu chinh da chon.');
  }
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
    Loai_Dieu_Chinh: adjustmentType,
    Ma_BT_Goc: rootMaBt,
    Thoi_Diem_Dieu_Chinh: adjustAt,
    Ly_Do_Dieu_Chinh: reason,
    Ma_BT_Lien_Quan: '',
    Trang_Thai_Dong: KTPT_TRANG_THAI_DONG.HIEU_LUC,
    Trang_Thai_Xac_Nhan: 'CHO_XAC_NHAN',
    Thoi_Diem_Xac_Nhan_Thuc_Te: '',
    Ghi_Chu: String(input.Ghi_Chu || original.Ghi_Chu || '').trim()
  });
  const nextRow = KTPT_buildBoTriPtRow_(newDraft, tau);
  let relatedRow = null;
  let targetOriginal = null;
  let targetEndValue = null;
  let targetStatusValue = null;
  let targetConfirmStatusValue = null;
  let targetConfirmTimeValue = null;
  if (reason === 'DIEU_CHUYEN_HO_TRO') {
    const targetMaBt = String(input.Ma_BT_Nhan || '').replace(/^'/, '').trim();
    targetOriginal = KTPT_getBoTriByMaBt_(targetMaBt);
    if (!targetOriginal || targetMaBt === maBt) throw new Error('Vui long chon Ma_BT noi nhan hop le.');
    if (String(targetOriginal.Trang_Thai_Dong || KTPT_TRANG_THAI_DONG.HIEU_LUC).trim() !== KTPT_TRANG_THAI_DONG.HIEU_LUC) {
      throw new Error('Dong bo tri noi nhan phai dang HIEU_LUC.');
    }
    const targetStart = KTPT_parseRequiredDate_(targetOriginal.TG_BD, 'TGBD noi nhan');
    const targetEnd = KTPT_parseRequiredDate_(targetOriginal.TG_KT, 'TGKT noi nhan');
    targetEndValue = targetOriginal.TG_KT;
    targetStatusValue = targetOriginal.Trang_Thai_Dong || KTPT_TRANG_THAI_DONG.HIEU_LUC;
    targetConfirmStatusValue = targetOriginal.Trang_Thai_Xac_Nhan || '';
    targetConfirmTimeValue = targetOriginal.Thoi_Diem_Xac_Nhan_Thuc_Te || '';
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
      Loai_Dieu_Chinh: adjustmentType,
      Ma_BT_Goc: String(targetOriginal.Ma_BT_Goc || targetOriginal.Ma_BT || '').replace(/^'/, '').trim(),
      Thoi_Diem_Dieu_Chinh: adjustAt,
      Ly_Do_Dieu_Chinh: reason,
      Ma_BT_Lien_Quan: nextRow.Ma_BT,
      Trang_Thai_Dong: KTPT_TRANG_THAI_DONG.HIEU_LUC,
      Trang_Thai_Xac_Nhan: 'CHO_XAC_NHAN',
      Thoi_Diem_Xac_Nhan_Thuc_Te: '',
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

  let sourceCut = false, targetCutDone = false, nextAppended = false, relatedAppended = false;
  try {
    const cutResult = KTPT_updateOperationalRecord(SHEET_NAMES.BO_TRI_PT, 'Ma_BT', maBt, {
      TG_KT: adjustAt,
      Trang_Thai_Dong: KTPT_TRANG_THAI_DONG.HET_HIEU_LUC,
      Trang_Thai_Xac_Nhan: 'CHO_XAC_NHAN',
      Thoi_Diem_Xac_Nhan_Thuc_Te: ''
    });
    if (!cutResult || !cutResult.success) throw new Error('Khong cat duoc dong bo tri cu.');
    sourceCut = true;
    if (targetOriginal) {
      const targetCut = KTPT_updateOperationalRecord(SHEET_NAMES.BO_TRI_PT, 'Ma_BT', targetOriginal.Ma_BT, {
        TG_KT: adjustAt,
        Trang_Thai_Dong: KTPT_TRANG_THAI_DONG.HET_HIEU_LUC,
        Trang_Thai_Xac_Nhan: 'CHO_XAC_NHAN',
        Thoi_Diem_Xac_Nhan_Thuc_Te: ''
      });
      if (!targetCut || !targetCut.success) throw new Error('Khong cat duoc dong bo tri noi nhan.');
      targetCutDone = true;
    }
    const appendNext = KTPT_appendOperationalRow(SHEET_NAMES.BO_TRI_PT, nextRow, nextRow.TG_BD);
    if (appendNext && appendNext.success === false) throw new Error('Khong tao duoc dong dieu chinh moi.');
    nextAppended = true;
    if (relatedRow) {
      const appendRelated = KTPT_appendOperationalRow(SHEET_NAMES.BO_TRI_PT, relatedRow, relatedRow.TG_BD);
      if (appendRelated && appendRelated.success === false) throw new Error('Khong tao duoc dong dieu chinh noi nhan.');
      relatedAppended = true;
    }
  } catch (error) {
    if (nextAppended) KTPT_updateOperationalRecord(SHEET_NAMES.BO_TRI_PT, 'Ma_BT', nextRow.Ma_BT, { Trang_Thai_Dong: KTPT_TRANG_THAI_DONG.HUY, Ghi_Chu: 'HUY do rollback dieu chinh: ' + String(error.message || error) });
    if (relatedAppended && relatedRow) KTPT_updateOperationalRecord(SHEET_NAMES.BO_TRI_PT, 'Ma_BT', relatedRow.Ma_BT, { Trang_Thai_Dong: KTPT_TRANG_THAI_DONG.HUY, Ghi_Chu: 'HUY do rollback dieu chinh: ' + String(error.message || error) });
    if (targetCutDone && targetOriginal) KTPT_updateOperationalRecord(SHEET_NAMES.BO_TRI_PT, 'Ma_BT', targetOriginal.Ma_BT, { TG_KT: targetEndValue, Trang_Thai_Dong: targetStatusValue, Trang_Thai_Xac_Nhan: targetConfirmStatusValue, Thoi_Diem_Xac_Nhan_Thuc_Te: targetConfirmTimeValue });
    if (sourceCut) KTPT_updateOperationalRecord(SHEET_NAMES.BO_TRI_PT, 'Ma_BT', maBt, { TG_KT: originalEndValue, Trang_Thai_Dong: originalStatusValue, Trang_Thai_Xac_Nhan: originalConfirmStatusValue, Thoi_Diem_Xac_Nhan_Thuc_Te: originalConfirmTimeValue });
    throw new Error('Khong luu duoc dieu chinh; du lieu cu da duoc khoi phuc. ' + String(error.message || error));
  }
  return KTPT_toClientValue_({
    success: true,
    message: 'Da cat dong ' + maBt + ' va tao dong dieu chinh ' + nextRow.Ma_BT + '.',
    oldMaBt: maBt,
    newRow: nextRow,
    relatedRow: relatedRow
  });
}

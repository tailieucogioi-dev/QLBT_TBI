// ====================================================================
// KTPT_VesselTimeService.js - Hang doi xac nhan chung KT_PT
// ====================================================================

const KTPT_CONFIRMATION_QUEUE_SHEET_ = 'KTPT_Xac_Nhan_KTPT';
const KTPT_LEGACY_VESSEL_QUEUE_SHEET_ = 'KTPT_Xac_Nhan_Thoi_Gian_Tau';
const KTPT_CONFIRMATION_TYPE_ = {
  VESSEL_TIME: 'THOI_GIAN_TAU',
  ALLOCATION: 'DIEU_DONG_PT'
};
const KTPT_CONFIRMATION_STATUS_ = { PENDING: 'CHO_XAC_NHAN', CONFIRMED: 'DA_XAC_NHAN' };

function KTPT_confirmationObjectKey_(type, objectId) {
  return String(type || '').trim().toUpperCase() + '|' + String(objectId || '').replace(/^'/, '').trim();
}

function KTPT_confirmationRawObjectId_(row) {
  const value = String(row && row.Ma_Doi_Tuong || '').replace(/^'/, '').trim();
  const separator = value.indexOf('|');
  return separator >= 0 ? value.substring(separator + 1) : value;
}

function KTPT_isContainerVessel_(row) {
  const cargo = String(row && row.Loai_Hang_Hoa || '').trim().toLowerCase();
  const unit = String(row && row.Don_Vi_SL || '').trim().toUpperCase();
  return cargo.indexOf('container') >= 0 || cargo === 'cont' || unit === 'CONT';
}

function KTPT_migrateUnifiedConfirmationQueue_() {
  const ss = getSS_();
  const legacy = ss.getSheetByName(KTPT_LEGACY_VESSEL_QUEUE_SHEET_);
  if (!legacy) return { migratedRows: 0, removedLegacySheet: false };
  const definition = KTPT_getSheetDefinitions().XAC_NHAN_KTPT;
  KTPT_createSheetIfMissing_(definition);
  const existing = {};
  KTPT_getCachedRowsSafe_(definition.sheetName).forEach(function(row) {
    existing[String(row.Ma_Doi_Tuong || '').replace(/^'/, '').trim()] = true;
  });
  const headers = legacy.getLastRow() >= KTPT_HEADER_ROW
    ? legacy.getRange(KTPT_HEADER_ROW, 1, 1, Math.max(legacy.getLastColumn(), 1)).getValues()[0].map(function(value) { return String(value || '').trim(); })
    : [];
  const maCcIndex = headers.indexOf('Ma_CC');
  const missingIndex = headers.indexOf('Noi_Dung_Thieu');
  const firstIndex = headers.indexOf('Lan_Dau_Phat_Hien');
  const lastIndex = headers.indexOf('Lan_Quet_Gan_Nhat');
  const statusIndex = headers.indexOf('Trang_Thai');
  let migratedRows = 0;
  if (maCcIndex >= 0 && legacy.getLastRow() >= KTPT_DATA_START_ROW) {
    const values = legacy.getRange(KTPT_DATA_START_ROW, 1, legacy.getLastRow() - KTPT_DATA_START_ROW + 1, headers.length).getValues();
    values.forEach(function(valuesRow) {
      const maCc = String(valuesRow[maCcIndex] || '').replace(/^'/, '').trim();
      const objectKey = KTPT_confirmationObjectKey_(KTPT_CONFIRMATION_TYPE_.VESSEL_TIME, maCc);
      if (!maCc || existing[objectKey]) return;
      appendRowToSheet_(definition.sheetName, {
        Loai_Xac_Nhan: KTPT_CONFIRMATION_TYPE_.VESSEL_TIME,
        Ma_Doi_Tuong: objectKey,
        Noi_Dung_Can_Xac_Nhan: missingIndex >= 0 ? valuesRow[missingIndex] : '',
        Lan_Dau_Phat_Hien: firstIndex >= 0 ? valuesRow[firstIndex] : new Date(),
        Lan_Quet_Gan_Nhat: lastIndex >= 0 ? valuesRow[lastIndex] : new Date(),
        Trang_Thai: statusIndex >= 0 ? valuesRow[statusIndex] : KTPT_CONFIRMATION_STATUS_.PENDING
      });
      existing[objectKey] = true;
      migratedRows++;
    });
  }
  invalidateSheetCaches_(definition.sheetName);
  ss.deleteSheet(legacy);
  return { migratedRows: migratedRows, removedLegacySheet: true };
}

function KTPT_ensureUnifiedConfirmationQueue_() {
  KTPT_migrateUnifiedConfirmationQueue_();
  return KTPT_createSheetIfMissing_(KTPT_getSheetDefinitions().XAC_NHAN_KTPT);
}

function KTPT_upsertConfirmation_(type, objectId, content, now, status) {
  const objectKey = KTPT_confirmationObjectKey_(type, objectId);
  const rows = KTPT_getCachedRowsSafe_(KTPT_CONFIRMATION_QUEUE_SHEET_);
  const existingRows = rows.filter(function(row) {
    return String(row.Ma_Doi_Tuong || '').replace(/^'/, '').trim() === objectKey;
  });
  const existing = existingRows[0];
  const fields = {
    Loai_Xac_Nhan: type,
    Ma_Doi_Tuong: objectKey,
    Noi_Dung_Can_Xac_Nhan: content || '',
    Lan_Quet_Gan_Nhat: now || new Date(),
    Trang_Thai: status || KTPT_CONFIRMATION_STATUS_.PENDING
  };
  if (existing) {
    // Cac ban quet cu co the da chen trung khi hai request chay dong thoi.
    // Cap nhat tat ca ban sao de dong da xac nhan khong xuat hien lai.
    const updatedDuplicates = existingRows.length > 1
      ? KTPT_updateAllConfirmationRows_(objectKey, fields)
      : 0;
    if (!updatedDuplicates) KTPT_updateOperationalRecord(KTPT_CONFIRMATION_QUEUE_SHEET_, 'Ma_Doi_Tuong', objectKey, fields);
  } else {
    fields.Lan_Dau_Phat_Hien = now || new Date();
    appendRowToSheet_(KTPT_CONFIRMATION_QUEUE_SHEET_, fields);
  }
  invalidateSheetCaches_(KTPT_CONFIRMATION_QUEUE_SHEET_);
}

function KTPT_updateAllConfirmationRows_(objectKey, fields) {
  try {
    const sheet = getSS_().getSheetByName(KTPT_CONFIRMATION_QUEUE_SHEET_);
    if (!sheet || sheet.getLastRow() < KTPT_DATA_START_ROW) return 0;
    const columnCount = Math.max(sheet.getLastColumn(), 1);
    const headers = sheet.getRange(KTPT_HEADER_ROW, 1, 1, columnCount).getValues()[0].map(function(value) {
      return String(value || '').trim();
    });
    const objectIndex = headers.indexOf('Ma_Doi_Tuong');
    if (objectIndex < 0) return 0;
    const rowCount = sheet.getLastRow() - KTPT_DATA_START_ROW + 1;
    const range = sheet.getRange(KTPT_DATA_START_ROW, 1, rowCount, columnCount);
    const values = range.getValues();
    let updated = 0;
    values.forEach(function(row) {
      if (String(row[objectIndex] || '').replace(/^'/, '').trim() !== objectKey) return;
      Object.keys(fields || {}).forEach(function(field) {
        const index = headers.indexOf(field);
        if (index >= 0) row[index] = fields[field];
      });
      updated++;
    });
    if (updated > 1) range.setValues(values);
    return updated > 1 ? updated : 0;
  } catch (ignored) {
    // Van giu duong cap nhat mot dong o ham goi neu sheet dang duoc khoi tao.
    return 0;
  }
}

function KTPT_uniquePendingConfirmationRows_(type) {
  const unique = {};
  KTPT_getCachedRowsSafe_(KTPT_CONFIRMATION_QUEUE_SHEET_).forEach(function(row) {
    if (String(row.Loai_Xac_Nhan || '').toUpperCase() !== type ||
        String(row.Trang_Thai || '').toUpperCase() !== KTPT_CONFIRMATION_STATUS_.PENDING) return;
    const objectId = KTPT_confirmationRawObjectId_(row);
    if (!objectId) return;
    if (!unique[objectId]) {
      unique[objectId] = row;
      return;
    }
    const kept = unique[objectId];
    const firstKept = parseDateSafe(kept.Lan_Dau_Phat_Hien).getTime();
    const firstCurrent = parseDateSafe(row.Lan_Dau_Phat_Hien).getTime();
    if (!isNaN(firstCurrent) && (isNaN(firstKept) || firstCurrent < firstKept)) kept.Lan_Dau_Phat_Hien = row.Lan_Dau_Phat_Hien;
    const lastKept = parseDateSafe(kept.Lan_Quet_Gan_Nhat).getTime();
    const lastCurrent = parseDateSafe(row.Lan_Quet_Gan_Nhat).getTime();
    if (!isNaN(lastCurrent) && (isNaN(lastKept) || lastCurrent > lastKept)) kept.Lan_Quet_Gan_Nhat = row.Lan_Quet_Gan_Nhat;
    if (!kept.Noi_Dung_Can_Xac_Nhan && row.Noi_Dung_Can_Xac_Nhan) kept.Noi_Dung_Can_Xac_Nhan = row.Noi_Dung_Can_Xac_Nhan;
  });
  return Object.keys(unique).map(function(key) { return unique[key]; });
}

function KTPT_scanVesselTimeConfirmations_(now) {
  const pending = {};
  KTPT_getCachedRowsSafe_(SHEET_NAMES.KH_TAU).forEach(function(row) {
    const maCc = String(row.Ma_CC || '').replace(/^'/, '').trim();
    if (!maCc) return;
    const missing = [];
    const plannedCc = parseDateSafe(row.TG_CC_Du_Kien);
    const plannedRc = parseDateSafe(row.TG_RC_Du_Kien);
    if (!row.TG_CC && !isNaN(plannedCc.getTime()) && plannedCc.getTime() <= now.getTime()) missing.push('TG_CC');
    if (!row.TG_RC && !isNaN(plannedRc.getTime()) && plannedRc.getTime() <= now.getTime()) missing.push('TG_RC');
    if (missing.length) pending[maCc] = missing.join(',');
  });
  Object.keys(pending).forEach(function(maCc) {
    KTPT_upsertConfirmation_(KTPT_CONFIRMATION_TYPE_.VESSEL_TIME, maCc, pending[maCc], now, KTPT_CONFIRMATION_STATUS_.PENDING);
  });
  KTPT_getCachedRowsSafe_(KTPT_CONFIRMATION_QUEUE_SHEET_).forEach(function(row) {
    if (String(row.Loai_Xac_Nhan || '').toUpperCase() !== KTPT_CONFIRMATION_TYPE_.VESSEL_TIME) return;
    const maCc = KTPT_confirmationRawObjectId_(row);
    if (!pending[maCc] && String(row.Trang_Thai || '').toUpperCase() === KTPT_CONFIRMATION_STATUS_.PENDING) {
      KTPT_upsertConfirmation_(KTPT_CONFIRMATION_TYPE_.VESSEL_TIME, maCc, '', now, KTPT_CONFIRMATION_STATUS_.CONFIRMED);
    }
  });
  return Object.keys(pending).length;
}

function KTPT_allocationRoot_(row) {
  return String(row && (row.Ma_BT_Goc || row.Ma_BT) || '').replace(/^'/, '').trim();
}

function KTPT_allocationChains_() {
  const chains = {};
  KTPT_getCachedRowsSafe_(SHEET_NAMES.BO_TRI_PT).forEach(function(row) {
    if (String(row.Trang_Thai_Dong || '').toUpperCase() === 'HUY') return;
    const root = KTPT_allocationRoot_(row);
    if (!root) return;
    if (!chains[root]) chains[root] = [];
    chains[root].push(row);
  });
  Object.keys(chains).forEach(function(root) {
    chains[root].sort(function(a, b) { return parseDateSafe(a.TG_BD).getTime() - parseDateSafe(b.TG_BD).getTime(); });
  });
  return chains;
}

function KTPT_latestAllocationRow_(chain) {
  return (chain || []).slice().sort(function(a, b) {
    return parseDateSafe(b.TG_BD).getTime() - parseDateSafe(a.TG_BD).getTime();
  })[0] || null;
}

function KTPT_scanAllocationConfirmations_(now) {
  const pending = {};
  const queuedByRoot = {};
  KTPT_getCachedRowsSafe_(KTPT_CONFIRMATION_QUEUE_SHEET_).forEach(function(row) {
    if (String(row.Loai_Xac_Nhan || '').toUpperCase() !== KTPT_CONFIRMATION_TYPE_.ALLOCATION) return;
    queuedByRoot[KTPT_confirmationRawObjectId_(row)] = row;
  });
  const chains = KTPT_allocationChains_();
  Object.keys(chains).forEach(function(root) {
    const chain = chains[root];
    const endTimes = chain.map(function(row) { return parseDateSafe(row.TG_KT).getTime(); }).filter(function(value) { return !isNaN(value); });
    if (!endTimes.length || Math.max.apply(Math, endTimes) > now.getTime()) return;
    const unconfirmed = chain.some(function(row) { return KTPT_isAllocationProvisional_(row); });
    if (!unconfirmed) return;
    const latest = KTPT_latestAllocationRow_(chain) || {};
    const demand = Number(latest.Nhu_Cau_Khai_Thac || 0);
    const assigned = KTPT_parseMaPtList(latest.Ma_PT).length;
    const contents = [];
    if (!assigned) contents.push('CHO_DIEU_DONG');
    else contents.push('PHAN_CONG_GIA_DINH');
    if (demand > assigned) contents.push('THIEU_' + (demand - assigned) + '_PT');
    pending[root] = contents.join(',');
    const queued = queuedByRoot[root];
    if (queued && String(queued.Trang_Thai || '').toUpperCase() === KTPT_CONFIRMATION_STATUS_.PENDING && /^TDR_KHAC_CAU\|/.test(String(queued.Noi_Dung_Can_Xac_Nhan || ''))) {
      pending[root] = String(queued.Noi_Dung_Can_Xac_Nhan || '');
    }
    KTPT_upsertConfirmation_(KTPT_CONFIRMATION_TYPE_.ALLOCATION, root, pending[root], now, KTPT_CONFIRMATION_STATUS_.PENDING);
  });
  KTPT_getCachedRowsSafe_(KTPT_CONFIRMATION_QUEUE_SHEET_).forEach(function(row) {
    if (String(row.Loai_Xac_Nhan || '').toUpperCase() !== KTPT_CONFIRMATION_TYPE_.ALLOCATION) return;
    const root = KTPT_confirmationRawObjectId_(row);
    if (!pending[root] && String(row.Trang_Thai || '').toUpperCase() === KTPT_CONFIRMATION_STATUS_.PENDING) {
      KTPT_upsertConfirmation_(KTPT_CONFIRMATION_TYPE_.ALLOCATION, root, '', now, KTPT_CONFIRMATION_STATUS_.CONFIRMED);
    }
  });
  return Object.keys(pending).length;
}

function KTPT_scanPendingConfirmations() {
  const lock = LockService.getScriptLock();
  lock.waitLock(30000);
  try {
    KTPT_ensureUnifiedConfirmationQueue_();
    const now = new Date();
    const vesselCount = KTPT_scanVesselTimeConfirmations_(now);
    const allocationCount = KTPT_scanAllocationConfirmations_(now);
    return KTPT_toClientValue_({ success: true, scannedAt: now, vesselPendingCount: vesselCount, allocationPendingCount: allocationCount, pendingCount: vesselCount + allocationCount });
  } finally {
    lock.releaseLock();
  }
}

// Giu ten cu de cac trigger da cai truoc day khong bi hong.
function KTPT_scanPendingVesselTimes() {
  return KTPT_scanPendingConfirmations();
}

function KTPT_getPendingVesselTimeConfirmations() {
  KTPT_ensureVesselTimeScanTriggers_();
  KTPT_scanPendingConfirmations();
  const tauMap = {};
  KTPT_getCachedRowsSafe_(SHEET_NAMES.KH_TAU).forEach(function(row) {
    const key = String(row.Ma_CC || '').replace(/^'/, '').trim();
    if (key) tauMap[key] = row;
  });
  const rows = KTPT_uniquePendingConfirmationRows_(KTPT_CONFIRMATION_TYPE_.VESSEL_TIME).map(function(queue) {
    const maCc = KTPT_confirmationRawObjectId_(queue);
    const tau = tauMap[maCc] || {};
    return {
      Ma_CC: maCc, Ten_Tau: tau.Ten_Tau || '', Cau_Cang: tau.Cau_Cang || '',
      Loai_Hang_Hoa: tau.Loai_Hang_Hoa || '', Don_Vi_SL: tau.Don_Vi_SL || '', La_Tau_Container: KTPT_isContainerVessel_(tau),
      TG_CC_Du_Kien: tau.TG_CC_Du_Kien || '', TG_RC_Du_Kien: tau.TG_RC_Du_Kien || '',
      TG_CC: tau.TG_CC || '', TG_RC: tau.TG_RC || '', Noi_Dung_Thieu: queue.Noi_Dung_Can_Xac_Nhan || '',
      Lan_Dau_Phat_Hien: queue.Lan_Dau_Phat_Hien || '', Lan_Quet_Gan_Nhat: queue.Lan_Quet_Gan_Nhat || ''
    };
  });
  return KTPT_toClientValue_({ success: true, rows: rows });
}

function KTPT_getPendingAllocationConfirmations() {
  KTPT_ensureVesselTimeScanTriggers_();
  KTPT_scanPendingConfirmations();
  const chains = KTPT_allocationChains_();
  const tauMap = {};
  KTPT_getCachedRowsSafe_(SHEET_NAMES.KH_TAU).forEach(function(row) {
    const key = String(row.Ma_CC || '').replace(/^'/, '').trim();
    if (key) tauMap[key] = row;
  });
  const rows = KTPT_uniquePendingConfirmationRows_(KTPT_CONFIRMATION_TYPE_.ALLOCATION).map(function(queue) {
    const root = KTPT_confirmationRawObjectId_(queue);
    const chain = chains[root] || [];
    const latest = KTPT_latestAllocationRow_(chain) || {};
    const tau = tauMap[String(latest.Ma_CC || '').replace(/^'/, '').trim()] || {};
    return {
      Ma_BT_Goc: root, Ma_BT_Hien_Tai: latest.Ma_BT || '', Ma_CC: latest.Ma_CC || '', Ten_Tau: tau.Ten_Tau || '',
      Khu_Vuc: latest.Khu_Vuc || '', Nhom_PT: latest.Nhom_PT || '', Ma_PT: latest.Ma_PT || '',
      Nhu_Cau_Khai_Thac: latest.Nhu_Cau_Khai_Thac || 0, TG_BD: chain[0] && chain[0].TG_BD || latest.TG_BD || '',
      TG_KT: latest.TG_KT || '', Noi_Dung_Can_Xac_Nhan: queue.Noi_Dung_Can_Xac_Nhan || '',
      Lan_Dau_Phat_Hien: queue.Lan_Dau_Phat_Hien || '', Lich_Su: chain
    };
  });
  const destinations = Object.keys(chains).map(function(root) {
    const latest = KTPT_latestAllocationRow_(chains[root]) || {};
    const tau = tauMap[String(latest.Ma_CC || '').replace(/^'/, '').trim()] || {};
    return { Ma_BT_Goc: root, Ma_BT: latest.Ma_BT || '', label: [tau.Ten_Tau || latest.Khu_Vuc || latest.Ma_CC, latest.Nhom_PT, root].filter(Boolean).join(' - ') };
  });
  return KTPT_toClientValue_({
    success: true,
    rows: rows,
    destinations: destinations,
    adjustmentTypes: KTPT_getAllocationAdjustmentTypes(),
    adjustmentReasons: KTPT_getAllocationAdjustmentReasons()
  });
}

function KTPT_findActiveChainRowAt_(root, at) {
  const time = parseDateSafe(at);
  if (isNaN(time.getTime())) return null;
  return (KTPT_allocationChains_()[root] || []).find(function(row) {
    const start = parseDateSafe(row.TG_BD), end = parseDateSafe(row.TG_KT);
    return String(row.Trang_Thai_Dong || '').toUpperCase() === 'HIEU_LUC' &&
      !isNaN(start.getTime()) && !isNaN(end.getTime()) && time.getTime() > start.getTime() && time.getTime() < end.getTime();
  }) || null;
}

function KTPT_markAllocationChainConfirmed_(root, outcome) {
  const confirmedAt = new Date();
  const chain = KTPT_allocationChains_()[root] || [];
  if (!chain.length) throw new Error('Khong tim thay chuoi bo tri ' + root + '.');
  chain.forEach(function(row) {
    const update = { Trang_Thai_Xac_Nhan: 'DA_XAC_NHAN', Thoi_Diem_Xac_Nhan_Thuc_Te: confirmedAt };
    if (outcome === 'KHONG_DUOC_DIEU_DONG') {
      const note = 'Xac nhan sau ca: khong duoc dieu dong bo sung';
      update.Ghi_Chu = [String(row.Ghi_Chu || '').trim(), note].filter(Boolean).join(' | ');
    }
    KTPT_updateOperationalRecord(SHEET_NAMES.BO_TRI_PT, 'Ma_BT', row.Ma_BT, update);
  });
  KTPT_upsertConfirmation_(KTPT_CONFIRMATION_TYPE_.ALLOCATION, root, '', confirmedAt, KTPT_CONFIRMATION_STATUS_.CONFIRMED);
  invalidateSheetCaches_(SHEET_NAMES.BO_TRI_PT);
}

function KTPT_confirmAllocationDispatch(input) {
  input = input || {};
  const root = String(input.Ma_BT_Goc || '').replace(/^'/, '').trim();
  if (!root) throw new Error('Thieu Ma_BT_Goc can xac nhan.');
  const outcome = String(input.Ket_Qua || '').trim().toUpperCase();
  if (outcome === 'GIU_NGUYEN' || outcome === 'KHONG_DUOC_DIEU_DONG') {
    KTPT_markAllocationChainConfirmed_(root, outcome);
    return KTPT_toClientValue_({ success: true, message: outcome === 'GIU_NGUYEN' ? 'Da xac nhan giu nguyen phan cong.' : 'Da xac nhan khong duoc dieu dong bo sung.', adjustedEvents: 0 });
  }
  if (outcome !== 'CAP_NHAT_DIEU_CHUYEN') throw new Error('Vui long chon ket qua xac nhan hop le.');
  const events = (input.Su_Kien || []).slice().sort(function(a, b) {
    return parseDateSafe(a.Thoi_Diem_Dieu_Chinh).getTime() - parseDateSafe(b.Thoi_Diem_Dieu_Chinh).getTime();
  });
  if (!events.length) throw new Error('Vui long nhap it nhat mot su kien dieu dong.');

  const lock = LockService.getScriptLock();
  lock.waitLock(30000);
  const sheet = getSS_().getSheetByName(SHEET_NAMES.BO_TRI_PT);
  const beforeRows = sheet.getLastRow();
  const beforeCols = sheet.getLastColumn();
  const snapshot = sheet.getRange(1, 1, beforeRows, beforeCols).getValues();
  try {
    events.forEach(function(event) {
      const source = KTPT_findActiveChainRowAt_(root, event.Thoi_Diem_Dieu_Chinh);
      if (!source) throw new Error('Khong tim thay dong nguon dang hieu luc tai ' + event.Thoi_Diem_Dieu_Chinh + '. Hay nhap su kien theo dung thu tu thoi gian.');
      let target = null;
      const targetRoot = String(event.Ma_BT_Goc_Nhan || '').replace(/^'/, '').trim();
      if (String(event.Ly_Do_Dieu_Chinh || '').toUpperCase() === 'DIEU_CHUYEN_HO_TRO') {
        target = KTPT_findActiveChainRowAt_(targetRoot, event.Thoi_Diem_Dieu_Chinh);
        if (!target) throw new Error('Khong tim thay dong noi nhan dang hieu luc tai thoi diem dieu chuyen.');
      }
      KTPT_adjustAllocation({
        Ma_BT: source.Ma_BT,
        Thoi_Diem_Dieu_Chinh: event.Thoi_Diem_Dieu_Chinh,
        Loai_Dieu_Chinh: event.Loai_Dieu_Chinh,
        Ly_Do_Dieu_Chinh: event.Ly_Do_Dieu_Chinh,
        PT_Rut: event.PT_Rut || '', PT_Bo_Sung: event.PT_Bo_Sung || '',
        Ma_BT_Nhan: target && target.Ma_BT || '',
        Nhu_Cau_Khai_Thac: event.Nhu_Cau_Khai_Thac,
        Ghi_Chu: event.Ghi_Chu || 'Cap nhat tu hang doi xac nhan sau ca'
      });
      invalidateSheetCaches_(SHEET_NAMES.BO_TRI_PT);
    });
    KTPT_markAllocationChainConfirmed_(root, 'CAP_NHAT_DIEU_CHUYEN');
  } catch (error) {
    const currentRows = Math.max(sheet.getLastRow(), beforeRows);
    const currentCols = Math.max(sheet.getLastColumn(), beforeCols);
    sheet.getRange(1, 1, currentRows, currentCols).clearContent();
    sheet.getRange(1, 1, beforeRows, beforeCols).setValues(snapshot);
    invalidateSheetCaches_(SHEET_NAMES.BO_TRI_PT);
    throw new Error('Khong luu duoc chuoi dieu dong; du lieu cu da duoc khoi phuc. ' + String(error.message || error));
  } finally {
    lock.releaseLock();
  }
  KTPT_scanPendingConfirmations();
  return KTPT_toClientValue_({ success: true, message: 'Da cap nhat va xac nhan ' + events.length + ' su kien dieu dong.', adjustedEvents: events.length });
}

function KTPT_ensureVesselTimeScanTriggers_() {
  const triggers = ScriptApp.getProjectTriggers().filter(function(trigger) {
    return trigger.getHandlerFunction() === 'KTPT_scanPendingConfirmations';
  });
  const legacy = ScriptApp.getProjectTriggers().some(function(trigger) { return trigger.getHandlerFunction() === 'KTPT_scanPendingVesselTimes'; });
  if (triggers.length >= 2 && !legacy) return;
  KTPT_setupVesselTimeScanTriggers();
}

function KTPT_setupVesselTimeScanTriggers() {
  ScriptApp.getProjectTriggers().forEach(function(trigger) {
    if (trigger.getHandlerFunction() === 'KTPT_scanPendingVesselTimes' || trigger.getHandlerFunction() === 'KTPT_scanPendingConfirmations') ScriptApp.deleteTrigger(trigger);
  });
  [7, 19].forEach(function(hour) {
    ScriptApp.newTrigger('KTPT_scanPendingConfirmations').timeBased().everyDays(1).atHour(hour).nearMinute(0).create();
  });
  return { success: true, message: 'Da tao lich quet xac nhan chung luc 07:00 va 19:00.' };
}

function KTPT_confirmVesselTimes(input) {
  input = input || {};
  const maCc = String(input.Ma_CC || '').replace(/^'/, '').trim();
  if (!maCc) throw new Error('Thieu Ma_CC can xac nhan.');
  const tau = KTPT_getCachedRowsSafe_(SHEET_NAMES.KH_TAU).find(function(row) {
    return String(row.Ma_CC || '').replace(/^'/, '').trim() === maCc;
  });
  if (!tau) throw new Error('Khong tim thay tau ' + maCc + '.');

  const cc = input.TG_CC ? parseDateSafe(input.TG_CC) : parseDateSafe(tau.TG_CC);
  const rc = input.TG_RC ? parseDateSafe(input.TG_RC) : parseDateSafe(tau.TG_RC);
  const effectiveCc = isNaN(cc.getTime()) ? parseDateSafe(tau.TG_CC_Du_Kien) : cc;
  const effectiveRc = isNaN(rc.getTime()) ? parseDateSafe(tau.TG_RC_Du_Kien) : rc;
  if (isNaN(effectiveCc.getTime()) || isNaN(effectiveRc.getTime()) || effectiveRc.getTime() <= effectiveCc.getTime()) throw new Error('TG roi phai sau TG cap.');

  const linked = KTPT_getCachedRowsSafe_(SHEET_NAMES.BO_TRI_PT).filter(function(row) {
    return String(row.Ma_CC || '').replace(/^'/, '').trim() === maCc && String(row.Loai_Bo_Tri || '').toUpperCase() === 'TAU' && String(row.Trang_Thai_Dong || '').toUpperCase() !== 'HUY';
  });
  const starts = linked.map(function(row) { return parseDateSafe(row.TG_BD).getTime(); }).filter(function(value) { return !isNaN(value); });
  const ends = linked.map(function(row) { return parseDateSafe(row.TG_KT).getTime(); }).filter(function(value) { return !isNaN(value); });
  const minStart = starts.length ? Math.min.apply(Math, starts) : NaN;
  const maxEnd = ends.length ? Math.max.apply(Math, ends) : NaN;
  const adjustEarlyCc = String(input.Xu_Ly_CC || '').toUpperCase() === 'DIEU_CHINH';
  const adjustLateRc = String(input.Xu_Ly_RC || '').toUpperCase() === 'DIEU_CHINH';
  const changes = [];
  linked.forEach(function(row) {
    const oldStart = parseDateSafe(row.TG_BD), oldEnd = parseDateSafe(row.TG_KT);
    if (isNaN(oldStart.getTime()) || isNaN(oldEnd.getTime())) return;
    let newStart = new Date(oldStart.getTime()), newEnd = new Date(oldEnd.getTime());
    if (input.TG_CC && cc.getTime() > oldStart.getTime()) newStart = new Date(cc.getTime());
    else if (input.TG_CC && adjustEarlyCc && cc.getTime() < oldStart.getTime() && oldStart.getTime() === minStart) newStart = new Date(cc.getTime());
    if (input.TG_RC && rc.getTime() < oldEnd.getTime()) newEnd = new Date(rc.getTime());
    else if (input.TG_RC && adjustLateRc && rc.getTime() > oldEnd.getTime() && oldEnd.getTime() === maxEnd) newEnd = new Date(rc.getTime());
    if (newStart.getTime() === oldStart.getTime() && newEnd.getTime() === oldEnd.getTime()) return;
    const update = newEnd.getTime() <= newStart.getTime()
      ? { Trang_Thai_Dong: 'HUY', Thoi_Diem_Dieu_Chinh: new Date(), Ly_Do_Dieu_Chinh: 'Khong con khoang bo tri sau khi xac nhan gio tau' }
      : {
          TG_BD: newStart,
          TG_KT: newEnd,
          Thoi_Diem_Dieu_Chinh: new Date(),
          Ly_Do_Dieu_Chinh: 'Dieu chinh theo TG_CC/TG_RC thuc te',
          Trang_Thai_Xac_Nhan: 'CHO_XAC_NHAN',
          Thoi_Diem_Xac_Nhan_Thuc_Te: ''
        };
    if (!update.Trang_Thai_Dong) {
      const check = KTPT_checkAllocationOverlap(Object.assign({}, row, update));
      if (check.level === KTPT_KIEM_TRA_TRUNG.STRICT && check.conflicts.length) throw new Error('Khong the dieu chinh ' + row.Ma_BT + ': ' + check.conflicts.map(function(item) { return item.maPt + ' trung Ma_BT ' + item.maBt; }).join('; ') + '.');
    }
    changes.push({ maBt: row.Ma_BT, before: row, update: update });
  });

  const lock = LockService.getScriptLock();
  lock.waitLock(30000);
  const completed = [];
  try {
    changes.forEach(function(change) { KTPT_updateOperationalRecord(SHEET_NAMES.BO_TRI_PT, 'Ma_BT', change.maBt, change.update); completed.push(change); });
    const tauUpdate = { Thoi_Diem_Xac_Nhan: new Date() };
    if (input.TG_CC) tauUpdate.TG_CC = cc;
    if (input.TG_RC) tauUpdate.TG_RC = rc;
    KTPT_updateOperationalRecord(SHEET_NAMES.KH_TAU, 'Ma_CC', maCc, tauUpdate);
  } catch (error) {
    completed.reverse().forEach(function(change) {
      try {
        KTPT_updateOperationalRecord(SHEET_NAMES.BO_TRI_PT, 'Ma_BT', change.maBt, {
          TG_BD: change.before.TG_BD,
          TG_KT: change.before.TG_KT,
          Trang_Thai_Dong: change.before.Trang_Thai_Dong,
          Thoi_Diem_Dieu_Chinh: change.before.Thoi_Diem_Dieu_Chinh,
          Ly_Do_Dieu_Chinh: change.before.Ly_Do_Dieu_Chinh,
          Trang_Thai_Xac_Nhan: change.before.Trang_Thai_Xac_Nhan,
          Thoi_Diem_Xac_Nhan_Thuc_Te: change.before.Thoi_Diem_Xac_Nhan_Thuc_Te
        });
      } catch (ignored) {}
    });
    throw error;
  } finally { lock.releaseLock(); }
  KTPT_scanPendingConfirmations();
  return KTPT_toClientValue_({ success: true, message: 'Da xac nhan thoi gian tau.', adjustedAllocations: changes.length });
}

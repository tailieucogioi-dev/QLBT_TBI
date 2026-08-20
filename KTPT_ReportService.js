// ====================================================================
// KTPT_ReportService.js - Bao cao khai thac va bo tri phuong tien
// ====================================================================

const KTPT_REPORT_VERSION = 'KTPT_REPORT_V2_1_20260818';
const KTPT_TDR_MIDNIGHT_TOLERANCE_MS_ = 3 * 3600000;
const KTPT_TDR_VESSEL_ALIASES_ = {
  'db mariner': 'bien dong mariner'
};

const KTPT_REPORT_TYPES = {
  DAP_UNG_KHAI_THAC: 'DAP_UNG_KHAI_THAC',
  SC_PT_LAM_TAU: 'SC_PT_LAM_TAU',
  PT_KHONG_BO_TRI: 'PT_KHONG_BO_TRI',
  NANG_SUAT_KHAI_THAC: 'NANG_SUAT_KHAI_THAC'
};

function KTPT_getReportInitData() {
  return {
    success: true,
    serverVersion: KTPT_REPORT_VERSION,
    serverCapabilities: {
      foundationReports: true,
      productivityReport: true,
      terminalDepartureReport: true,
      waitingTimeImportPreview: false,
      effectiveRangeHistory: true,
      deferredFilterData: true
    },
    reportTypes: [
      { value: KTPT_REPORT_TYPES.DAP_UNG_KHAI_THAC, text: 'Đáp ứng nhu cầu', tone: 'success' },
      { value: KTPT_REPORT_TYPES.SC_PT_LAM_TAU, text: 'Sửa chữa PT khi làm tàu', tone: 'danger' },
      { value: KTPT_REPORT_TYPES.PT_KHONG_BO_TRI, text: 'PT không bố trí vào tàu', tone: 'warning' },
      { value: KTPT_REPORT_TYPES.NANG_SUAT_KHAI_THAC, text: 'Năng suất khai thác tàu', tone: 'info' }
    ],
    // Giu object rong de client cu khong loi trong luc cache trinh duyet chua duoc lam moi.
    masterData: { cauCang: [], equipmentList: [], equipmentGroups: [] }
  };
}

function KTPT_getReportFilterData(params) {
  const startedAt = Date.now();
  const cacheEntry = typeof tryGetReportResultCache_ === 'function' ? tryGetReportResultCache_('KTPT_REPORT_FILTER_DATA', {}, [SHEET_NAMES.DM_PT]) : { hit: false, key: null, value: null };
  let base = cacheEntry.hit && cacheEntry.value ? cacheEntry.value : null;
  if (!base) {
    const equipmentList = KTPT_getCachedRowsSafe_(SHEET_NAMES.DM_PT).map(function(pt) {
      return { Ma_PT: String(pt.Ma_PT || '').replace(/^'/, '').trim(), Ten_PT: String(pt.Ten_PT || '').trim(), Nhom_PT: String(pt.Nhom_PT || '').trim(), Trang_thai: String(pt.Trang_thai || '').trim() };
    }).filter(function(pt) { return !!pt.Ma_PT; });
    base = { success: true, serverVersion: KTPT_REPORT_VERSION, masterData: { equipmentList: equipmentList, equipmentGroups: Array.from(new Set(equipmentList.map(function(pt) { return pt.Nhom_PT; }).filter(Boolean))).sort() } };
    if (typeof saveReportResultCache_ === 'function') saveReportResultCache_(cacheEntry, base, 3600);
  }
  let vessels = [];
  if (params && params.Tu_Ngay && params.Den_Ngay) {
    const range = KTPT_reportBuildRange_(params), seen = {};
    vessels = KTPT_reportReadRows_(SHEET_NAMES.KH_TAU, range.start, range.end, 'Ma_CC').filter(function(row) { return KTPT_reportRangesOverlap_(KTPT_getTauTgCc_(row), KTPT_getTauTgRc_(row), range.start, range.end); }).map(function(row) { return { Ma_CC:String(row.Ma_CC||'').replace(/^'/,'').trim(), Ten_Tau:String(row.Ten_Tau||'').trim(), TG_CC:KTPT_reportClientDate_(KTPT_getTauTgCc_(row)) }; }).filter(function(item) { if(!item.Ma_CC||seen[item.Ma_CC])return false;seen[item.Ma_CC]=true;return true; }).sort(function(a,b){return KTPT_reportTime_(a.TG_CC)-KTPT_reportTime_(b.TG_CC)||a.Ten_Tau.localeCompare(b.Ten_Tau,'vi');});
  }
  return { success: true, serverVersion: KTPT_REPORT_VERSION, cacheHit: !!(cacheEntry.hit && cacheEntry.value), loadMs: Date.now() - startedAt, masterData: { equipmentList: (base.masterData.equipmentList || []).slice(), equipmentGroups: (base.masterData.equipmentGroups || []).slice(), vessels: vessels } };
}
function KTPT_reportNormalize_(value) { return String(value || '').trim().toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/g, 'd'); }
function KTPT_reportFilterList_(value) {
  const source = Array.isArray(value) ? value : String(value || '').split(','), seen = {};
  return source.map(function(item) { return KTPT_reportNormalize_(item); }).filter(function(item) { if (!item || seen[item]) return false; seen[item] = true; return true; });
}
function KTPT_reportMatchesFilter_(value, filters) { return !filters.length || filters.indexOf(KTPT_reportNormalize_(value)) !== -1; }

function KTPT_reportRequiredDate_(value, label) {
  const date = parseDateSafe(value);
  if (isNaN(date.getTime())) throw new Error((label || 'Ngày') + ' không hợp lệ.');
  return date;
}

function KTPT_reportTime_(value) {
  if (value instanceof Date) return value.getTime();
  if (typeof value === 'number' && isFinite(value) && Math.abs(value) > 100000000000) return value;
  return parseDateSafe(value).getTime();
}

function KTPT_reportBuildRange_(params) {
  const start = KTPT_reportRequiredDate_(params && params.Tu_Ngay, 'Từ ngày'), end = KTPT_reportRequiredDate_(params && params.Den_Ngay, 'Đến ngày');
  start.setHours(0, 0, 0, 0); end.setHours(23, 59, 59, 999);
  const todayEnd = new Date(); todayEnd.setHours(23, 59, 59, 999);
  if (start.getTime() > todayEnd.getTime()) throw new Error('Từ ngày không được vượt ngày hiện tại.');
  if (end.getTime() > todayEnd.getTime()) throw new Error('Đến ngày không được vượt ngày hiện tại.');
  if (end.getTime() < start.getTime()) throw new Error('Đến ngày phải bằng hoặc sau Từ ngày.');
  if (end.getTime() - start.getTime() > 366 * 86400000) throw new Error('Khoảng báo cáo tối đa là 366 ngày.');
  return { start: start, end: end };
}

function KTPT_reportRangesOverlap_(startA, endA, startB, endB) {
  const aStart = KTPT_reportTime_(startA);
  const aEnd = KTPT_reportTime_(endA);
  const bStart = KTPT_reportTime_(startB);
  const bEnd = KTPT_reportTime_(endB);
  if ([aStart, aEnd, bStart, bEnd].some(isNaN)) return false;
  return aStart < bEnd && bStart < aEnd;
}

function KTPT_reportClipRange_(start, end, minStart, maxEnd) {
  const clippedStart = Math.max(KTPT_reportTime_(start), KTPT_reportTime_(minStart));
  const clippedEnd = Math.min(KTPT_reportTime_(end), KTPT_reportTime_(maxEnd));
  return clippedEnd > clippedStart ? [clippedStart, clippedEnd] : null;
}

function KTPT_reportReadRows_(baseSheetName, start, end, idColumn) {
  const names = [];
  // Vessel/allocation ranges need the previous archive only around New Year.
  // Open repairs can span much longer, so NK_SC still includes the prior year.
  const needsPreviousArchive = baseSheetName === SHEET_NAMES.NK_SC || start.getMonth() === 0;
  const firstYear = needsPreviousArchive ? start.getFullYear() - 1 : start.getFullYear();
  for (let year = firstYear; year <= end.getFullYear(); year++) {
    const name = KTPT_resolveOperationalSheetName(baseSheetName, year);
    if (names.indexOf(name) === -1) names.push(name);
  }
  const seen = {};
  const rows = [];
  names.forEach(function(name) {
    KTPT_getCachedRowsSafe_(name).forEach(function(row, index) {
      const id = idColumn ? String(row[idColumn] || '').replace(/^'/, '').trim() : '';
      const key = id || name + ':' + index;
      if (seen[key]) return;
      seen[key] = true;
      rows.push(row);
    });
  });
  return rows;
}

function KTPT_reportIsAssignableEquipment_(equipment) {
  if (typeof isEquipmentAssignable_ === 'function') return isEquipmentAssignable_(equipment);
  const status = KTPT_reportNormalize_(equipment && equipment.Trang_thai);
  return status !== 'thanh ly' && status !== 'chuyen don vi';
}

function KTPT_reportIsRepairingStatus_(equipment) {
  const status = KTPT_reportNormalize_(equipment && equipment.Trang_thai);
  return status.indexOf('sua chua') !== -1 || status.indexOf('hu hong') !== -1;
}

function KTPT_reportRepairRange_(repair, reportEnd) {
  const start = parseDateSafe(repair && repair.Ngay_Gio_BD);
  const rawEnd = repair && repair.Ngay_Gio_HT ? parseDateSafe(repair.Ngay_Gio_HT) : new Date(reportEnd);
  if (isNaN(start.getTime()) || isNaN(rawEnd.getTime()) || rawEnd.getTime() <= start.getTime()) return null;
  return [start.getTime(), rawEnd.getTime()];
}

function KTPT_reportMaPtList_(value) {
  const list = typeof KTPT_parseMaPtList === 'function'
    ? KTPT_parseMaPtList(value)
    : String(value || '').split(',').map(function(code) { return code.trim(); }).filter(Boolean);
  const seen = {};
  return list.filter(function(code) {
    const key = String(code || '').trim();
    if (!key || seen[key]) return false;
    seen[key] = true;
    return true;
  });
}

function KTPT_reportClientDate_(value) {
  const millis = KTPT_reportTime_(value);
  const date = new Date(millis);
  return isNaN(date.getTime()) ? '' : date.toISOString();
}

function KTPT_reportUniqueCodes_(rows, groupName) {
  const group = KTPT_reportNormalize_(groupName);
  const codes = {};
  (rows || []).forEach(function(row) {
    if (group && KTPT_reportNormalize_(row.Nhom_PT) !== group) return;
    KTPT_reportMaPtList_(row.Ma_PT).forEach(function(code) { codes[code] = true; });
  });
  return Object.keys(codes);
}

function KTPT_reportGroupNames_(context) {
  const names = {};
  context.equipment.concat(context.allAllocations).forEach(function(row) { const name = String(row.Nhom_PT || '').trim(); if (name) names[KTPT_reportNormalize_(name)] = name; });
  return Object.keys(names).sort().map(function(key) { return names[key]; }).filter(function(name) { return KTPT_reportMatchesFilter_(name, context.groupFilters); });
}

function KTPT_reportMergeAdjacent_(rows, metricKeys) {
  const merged = [];
  rows.forEach(function(row) {
    const previous = merged.length ? merged[merged.length - 1] : null;
    const same = previous && previous.Nhom_PT === row.Nhom_PT && metricKeys.every(function(key) {
      return String(previous[key]) === String(row[key]);
    }) && new Date(previous.Den_Thoi_Diem).getTime() === new Date(row.Tu_Thoi_Diem).getTime();
    if (same) previous.Den_Thoi_Diem = row.Den_Thoi_Diem;
    else merged.push(row);
  });
  return merged;
}

function KTPT_reportDemand_(context) {
  const points = {};
  points[context.start.getTime()] = true;
  points[context.end.getTime()] = true;
  context.allAllocations.concat(context.allocations).forEach(function(row) {
    const clip = KTPT_reportClipRange_(row.TG_BD, row.TG_KT, context.start, context.end);
    if (clip) { points[clip[0]] = true; points[clip[1]] = true; }
  });
  context.repairs.forEach(function(row) {
    const repairRange = KTPT_reportRepairRange_(row, context.end);
    const clip = repairRange && KTPT_reportClipRange_(repairRange[0], repairRange[1], context.start, context.end);
    if (clip) { points[clip[0]] = true; points[clip[1]] = true; }
  });
  const timeline = Object.keys(points).map(Number).sort(function(a, b) { return a - b; });
  const groupNames = KTPT_reportGroupNames_(context);
  let rows = [];

  for (let index = 0; index < timeline.length - 1; index++) {
    const start = timeline[index];
    const end = timeline[index + 1];
    if (end <= start) continue;
    const targetActive = context.allocations.filter(function(row) {
      return KTPT_reportRangesOverlap_(row.TG_BD, row.TG_KT, start, end);
    });
    const allActive = context.allAllocations.filter(function(row) {
      return KTPT_reportRangesOverlap_(row.TG_BD, row.TG_KT, start, end);
    });
    const repairPts = {};
    context.repairs.forEach(function(repair) {
      const repairRange = KTPT_reportRepairRange_(repair, context.end);
      if (repairRange && KTPT_reportRangesOverlap_(repairRange[0], repairRange[1], start, end)) {
        repairPts[String(repair.Ma_PT_Ref || '').trim()] = true;
      }
    });

    groupNames.forEach(function(groupName) {
      const groupKey = KTPT_reportNormalize_(groupName);
      const groupTarget = targetActive.filter(function(row) { return KTPT_reportNormalize_(row.Nhom_PT) === groupKey; });
      const groupAll = allActive.filter(function(row) { return KTPT_reportNormalize_(row.Nhom_PT) === groupKey; });
      const totalCodes = context.equipment.filter(function(pt) {
        return KTPT_reportNormalize_(pt.Nhom_PT) === groupKey && (!context.maPtFilter || String(pt.Ma_PT || '').trim() === context.maPtFilter);
      }).map(function(pt) { return String(pt.Ma_PT || '').trim(); });
      const assignedCodes = KTPT_reportUniqueCodes_(groupTarget, groupName);
      const allAllocatedCodes = KTPT_reportUniqueCodes_(groupAll, groupName);
      const baiKhacCodes = KTPT_reportUniqueCodes_(groupAll.filter(function(row) {
        const type = String(row.Loai_Bo_Tri || '').trim().toUpperCase();
        return type === 'BAI' || type === 'KHAC';
      }), groupName);
      const repairCodes = totalCodes.filter(function(code) { return repairPts[code]; });
      const assignedAvailable = assignedCodes.filter(function(code) { return !repairPts[code]; }).length;
      const mobilizable = totalCodes.filter(function(code) {
        return !repairPts[code] && allAllocatedCodes.indexOf(code) === -1;
      }).length;
      const demand = groupTarget.reduce(function(sum, row) {
        return sum + Math.max(Number(row.Nhu_Cau_Khai_Thac || 0), 0);
      }, 0);
      const difference = assignedAvailable + mobilizable - demand;
      const config = context.groupConfig[groupKey] || {};
      const provisionalAllocation = groupTarget.some(function(row) { return KTPT_isAllocationProvisional_(row); });
      rows.push({
        Tu_Thoi_Diem: KTPT_reportClientDate_(start),
        Den_Thoi_Diem: KTPT_reportClientDate_(end),
        Nhom_PT: groupName,
        Kieu_Chiem_Dung: config.kieuChiemDung || '',
        Tong_PT_Hien_Co: totalCodes.length,
        Nhu_Cau_Khai_Thac: demand,
        So_PT_Phan_Cong: assignedCodes.length,
        So_PT_Phan_Cong_Kha_Dung: assignedAvailable,
        So_PT_Dang_Sua_Chua: repairCodes.length,
        So_PT_Bo_Tri_Bai_Khac: baiKhacCodes.length,
        So_PT_Co_The_Huy_Dong: mobilizable,
        Chenh_Lech_So_Voi_Nhu_Cau: difference,
        Tinh_Trang_Dap_Ung: difference >= 0 ? 'ĐỦ' : 'THIẾU',
        Trang_Thai_Xac_Nhan_PT: provisionalAllocation ? 'Tạm tính: chưa xác nhận điều động' : 'Đã xác nhận'
      });
    });
  }

  rows = KTPT_reportMergeAdjacent_(rows, [
    'Kieu_Chiem_Dung', 'Tong_PT_Hien_Co', 'Nhu_Cau_Khai_Thac', 'So_PT_Phan_Cong',
    'So_PT_Phan_Cong_Kha_Dung', 'So_PT_Dang_Sua_Chua', 'So_PT_Bo_Tri_Bai_Khac',
    'So_PT_Co_The_Huy_Dong', 'Chenh_Lech_So_Voi_Nhu_Cau', 'Tinh_Trang_Dap_Ung', 'Trang_Thai_Xac_Nhan_PT'
  ]);
  const shortageRows = rows.filter(function(row) { return row.Chenh_Lech_So_Voi_Nhu_Cau < 0; });
  return {
    columns: [
      { key: 'Tu_Thoi_Diem', label: 'Từ thời điểm', type: 'datetime' },
      { key: 'Den_Thoi_Diem', label: 'Đến thời điểm', type: 'datetime' },
      { key: 'Nhom_PT', label: 'Nhóm PT' },
      { key: 'Kieu_Chiem_Dung', label: 'Kiểu sử dụng' },
      { key: 'Tong_PT_Hien_Co', label: 'Tổng PT' },
      { key: 'Nhu_Cau_Khai_Thac', label: 'Nhu cầu' },
      { key: 'So_PT_Phan_Cong', label: 'Đã phân công' },
      { key: 'So_PT_Phan_Cong_Kha_Dung', label: 'Phân công khả dụng' },
      { key: 'So_PT_Dang_Sua_Chua', label: 'Đang sửa chữa' },
      { key: 'So_PT_Bo_Tri_Bai_Khac', label: 'Bố trí bãi/khác' },
      { key: 'So_PT_Co_The_Huy_Dong', label: 'Có thể huy động' },
      { key: 'Chenh_Lech_So_Voi_Nhu_Cau', label: 'Chênh lệch' },
      { key: 'Tinh_Trang_Dap_Ung', label: 'Tình trạng', type: 'status' },
      { key: 'Trang_Thai_Xac_Nhan_PT', label: 'Xác nhận điều động', type: 'status' }
    ],
    rows: rows,
    summary: [
      { label: 'Khoảng đánh giá', value: rows.length, tone: 'info' },
      { label: 'Khoảng thiếu PT', value: shortageRows.length, tone: shortageRows.length ? 'danger' : 'success' },
      { label: 'Nhóm PT', value: groupNames.length, tone: 'warning' }
    ]
  };
}

function KTPT_reportRepairDetail_(repair, damage, reportEnd) {
  const range = KTPT_reportRepairRange_(repair, reportEnd);
  const actualStart = parseDateSafe(repair && repair.Ngay_Gio_BD);
  const actualEnd = repair && repair.Ngay_Gio_HT ? parseDateSafe(repair.Ngay_Gio_HT) : null;
  const completed = actualEnd && !isNaN(actualStart.getTime()) && !isNaN(actualEnd.getTime()) && actualEnd.getTime() > actualStart.getTime();
  damage = damage || {};
  return {
    Ma_NK: String(repair.Ma_NK || '').replace(/^'/, '').trim(),
    HD_Truoc_SC: String(repair.HD_Truoc_SC || '').trim(),
    Ma_HH: String(repair.Ma_HH_Ref || '').trim(),
    Mo_Ta_HH: String(repair.Mo_Ta_HH || damage.Ten_HH || damage.Mo_Ta_Chi_Tiet || '').trim(),
    TGBD_SC: range ? KTPT_reportClientDate_(range[0]) : '',
    TGHT_SC: completed ? KTPT_reportClientDate_(actualEnd) : '',
    Thoi_Gian_SC_Gio: completed ? Number(((actualEnd.getTime() - actualStart.getTime()) / 3600000).toFixed(2)) : ''
  };
}

function KTPT_reportRepairImpact_(context) {
  const grouped = {};
  const seen = {};
  const allocations = context.allocations.filter(function(row) {
    const type = String(row.Loai_Bo_Tri || '').trim().toUpperCase();
    const lineType = String(row.Loai_Dong || '').trim().toUpperCase();
    return type === 'TAU' && (lineType === 'PHAN_CONG' || lineType === 'DIEU_CHINH') && KTPT_reportMaPtList_(row.Ma_PT).length;
  });
  allocations.forEach(function(allocation) {
    const tau = context.tauMap[String(allocation.Ma_CC || '').replace(/^'/, '').trim()] || {};
    const allocationClip = KTPT_reportClipRange_(allocation.TG_BD, allocation.TG_KT, context.start, context.end);
    if (!allocationClip) return;
    KTPT_reportMaPtList_(allocation.Ma_PT).forEach(function(code) {
      context.repairs.forEach(function(repair) {
        if (String(repair.Ma_PT_Ref || '').trim() !== code) return;
        const repairRange = KTPT_reportRepairRange_(repair, context.end);
        const overlap = repairRange && KTPT_reportClipRange_(repairRange[0], repairRange[1], allocationClip[0], allocationClip[1]);
        if (!overlap) return;
        const key = String(allocation.Ma_BT || '') + '|' + code + '|' + String(repair.Ma_NK || '') + '|' + overlap.join('|');
        if (seen[key]) return;
        seen[key] = true;
        const durationHours = (allocationClip[1] - allocationClip[0]) / 3600000;
        const repairHours = (overlap[1] - overlap[0]) / 3600000;
        const damage = context.damageMap[String(repair.Ma_HH_Ref || '').trim()] || {};
        const repairStart = parseDateSafe(repair.Ngay_Gio_BD).getTime();
        const tauStart = parseDateSafe(KTPT_getTauTgCc_(tau)).getTime();
        const tauEnd = parseDateSafe(KTPT_getTauTgRc_(tau)).getTime();
        const maCc = String(allocation.Ma_CC || '').replace(/^'/, '').trim();
        const groupKey = maCc + '|' + code;
        if (!grouped[groupKey]) grouped[groupKey] = {
          Ma_CC: maCc, Ten_Tau: tau.Ten_Tau || '', Ma_PT: code, Nhom_PT: allocation.Nhom_PT || '',
          So_Luot_SC: 0, SC_Phat_Sinh_Khi_Lam_Tau: 'KHÔNG', TG_SC_Anh_Huong_Gio: 0,
          Ty_Le_Anh_Huong: 0, Repair_Details: [], _durationHours: 0, _allocationSeen: {}, _repairSeen: {}
        };
        const item = grouped[groupKey];
        const allocationKey = String(allocation.Ma_BT || '') + '|' + allocationClip.join('|');
        if (!item._allocationSeen[allocationKey]) { item._allocationSeen[allocationKey] = true; item._durationHours += durationHours; }
        item.TG_SC_Anh_Huong_Gio += repairHours;
        if (!item._repairSeen[String(repair.Ma_NK || '')]) {
          item._repairSeen[String(repair.Ma_NK || '')] = true;
          item.So_Luot_SC += 1;
          item.Repair_Details.push(KTPT_reportRepairDetail_(repair, damage, context.end));
        }
        if (!isNaN(tauStart) && !isNaN(tauEnd) && repairStart >= tauStart && repairStart <= tauEnd) item.SC_Phat_Sinh_Khi_Lam_Tau = 'CÓ';
      });
    });
  });
  const rows = Object.keys(grouped).map(function(key) {
    const row = grouped[key];
    row.TG_SC_Anh_Huong_Gio = Number(row.TG_SC_Anh_Huong_Gio.toFixed(2));
    row.Ty_Le_Anh_Huong = row._durationHours > 0 ? Number((row.TG_SC_Anh_Huong_Gio * 100 / row._durationHours).toFixed(2)) : 0;
    delete row._durationHours; delete row._allocationSeen; delete row._repairSeen;
    return row;
  }).sort(function(a,b){return String(a.Ten_Tau).localeCompare(String(b.Ten_Tau),'vi')||String(a.Ma_PT).localeCompare(String(b.Ma_PT),'vi')});
  const uniquePt = {};
  const uniqueTau = {};
  rows.forEach(function(row) { uniquePt[row.Ma_PT] = true; uniqueTau[row.Ma_CC] = true; });
  return {
    columns: [
      { key: 'Ma_CC', label: 'Mã cập cầu', type: 'code' },
      { key: 'Ten_Tau', label: 'Tên tàu' },
      { key: 'Ma_PT', label: 'Mã PT', type: 'code' },
      { key: 'Nhom_PT', label: 'Nhóm PT' },
      { key: 'So_Luot_SC', label: 'Số lượt sửa chữa' },
      { key: 'SC_Phat_Sinh_Khi_Lam_Tau', label: 'Phát sinh khi làm tàu', type: 'status' },
      { key: 'TG_SC_Anh_Huong_Gio', label: 'Giờ ảnh hưởng' },
      { key: 'Ty_Le_Anh_Huong', label: 'Tỷ lệ ảnh hưởng (%)' }
    ],
    rows: rows,
    summary: [
      { label: 'Lượt ảnh hưởng', value: rows.length, tone: rows.length ? 'danger' : 'success' },
      { label: 'Phương tiện', value: Object.keys(uniquePt).length, tone: 'warning' },
      { label: 'Tàu bị ảnh hưởng', value: Object.keys(uniqueTau).length, tone: 'info' },
      { label: 'Tổng giờ ảnh hưởng', value: Number(rows.reduce(function(sum, row) { return sum + row.TG_SC_Anh_Huong_Gio; }, 0).toFixed(2)), tone: 'danger' }
    ]
  };
}

function KTPT_reportEquipmentNotAllocated_(context) {
  const tauAllocated = {};
  context.allAllocations.forEach(function(row) { if (String(row.Loai_Bo_Tri || '').trim().toUpperCase() === 'TAU') KTPT_reportMaPtList_(row.Ma_PT).forEach(function(code) { tauAllocated[code] = true; }); });
  const rows = [];
  context.equipment.filter(function(pt) { const code=String(pt.Ma_PT||'').trim(); return KTPT_reportMatchesFilter_(pt.Nhom_PT,context.groupFilters)&&(!context.maPtFilter||code===context.maPtFilter)&&!tauAllocated[code]; }).forEach(function(pt) {
    const code=String(pt.Ma_PT||'').trim(), repairs=context.repairs.filter(function(x){return String(x.Ma_PT_Ref||'').trim()===code}), yards=context.allAllocations.filter(function(x){return String(x.Loai_Bo_Tri||'').trim().toUpperCase()==='BAI'&&KTPT_reportMaPtList_(x.Ma_PT).indexOf(code)!==-1}), other=context.allAllocations.some(function(x){return String(x.Loai_Bo_Tri||'').trim().toUpperCase()==='KHAC'&&KTPT_reportMaPtList_(x.Ma_PT).indexOf(code)!==-1});
    if(!repairs.length&&!yards.length&&other)return;
    let status='Sẵn sàng chưa bố trí',start=null,end=null,note='';
    if(repairs.length||KTPT_reportIsRepairingStatus_(pt)){status='Sửa chữa';const details=[];repairs.forEach(function(x){const rr=KTPT_reportRepairRange_(x,context.end);if(!rr)return;start=start===null?rr[0]:Math.min(start,rr[0]);end=end===null?rr[1]:Math.max(end,rr[1]);details.push('Phiếu '+String(x.Ma_NK||'')+(x.Ma_HH_Ref?', hư hỏng '+x.Ma_HH_Ref:''))});note=details.length?details.join('; '):'Trạng thái danh mục phương tiện đang sửa chữa/hư hỏng.'}
    else if(yards.length){status='Bố trí làm bãi';note=yards.map(function(x){const rr=KTPT_reportClipRange_(x.TG_BD,x.TG_KT,context.start,context.end);if(rr){start=start===null?rr[0]:Math.min(start,rr[0]);end=end===null?rr[1]:Math.max(end,rr[1])}return'Mã bố trí '+String(x.Ma_BT||'')+(x.Khu_Vuc?', vị trí '+x.Khu_Vuc:'')}).join('; ')}
    rows.push({Ma_PT:code,Nhom_PT:pt.Nhom_PT||'',Trang_Thai:status,Tu_Thoi_Diem:start===null?'':KTPT_reportClientDate_(start),Den_Thoi_Diem:end===null?'':KTPT_reportClientDate_(end),Ghi_Chu:note,Repair_Details:repairs.map(function(x){return KTPT_reportRepairDetail_(x,context.damageMap[String(x.Ma_HH_Ref||'').trim()]||{},context.end)}),Yard_Details:yards.map(function(x){return{Ma_BT:String(x.Ma_BT||'').replace(/^'/,'').trim(),Khu_Vuc:x.Khu_Vuc||'',TG_BD:x.TG_BD?KTPT_reportClientDate_(x.TG_BD):'',TG_KT:x.TG_KT?KTPT_reportClientDate_(x.TG_KT):'',Ghi_Chu:x.Ghi_Chu||''}})});
  });
  rows.sort(function(a,b){return String(a.Nhom_PT).localeCompare(String(b.Nhom_PT),'vi')||String(a.Ma_PT).localeCompare(String(b.Ma_PT),'vi')});
  const count=function(s){return rows.filter(function(r){return r.Trang_Thai===s}).length};
  return {columns:[{key:'Ma_PT',label:'Mã PT',type:'code'},{key:'Nhom_PT',label:'Nhóm PT'},{key:'Trang_Thai',label:'Trạng thái',type:'status'},{key:'Tu_Thoi_Diem',label:'Từ thời điểm',type:'datetime'},{key:'Den_Thoi_Diem',label:'Đến thời điểm',type:'datetime'},{key:'Ghi_Chu',label:'Ghi chú'}],rows:rows,summary:[{label:'Sẵn sàng chưa bố trí',value:count('Sẵn sàng chưa bố trí'),tone:'success'},{label:'Bố trí làm bãi',value:count('Bố trí làm bãi'),tone:'warning'},{label:'Sửa chữa',value:count('Sửa chữa'),tone:'danger'}]};
}
function KTPT_reportUnionIntervals_(intervals) {
  const sorted = (intervals || []).filter(Boolean).map(function(item) { return [Number(item[0]), Number(item[1])]; })
    .filter(function(item) { return item[1] > item[0]; }).sort(function(a, b) { return a[0] - b[0]; });
  const result = [];
  sorted.forEach(function(item) {
    const previous = result.length ? result[result.length - 1] : null;
    if (previous && item[0] <= previous[1]) previous[1] = Math.max(previous[1], item[1]);
    else result.push(item.slice());
  });
  return result;
}

function KTPT_reportIntervalHours_(intervals) {
  return KTPT_reportUnionIntervals_(intervals).reduce(function(sum, item) { return sum + (item[1] - item[0]) / 3600000; }, 0);
}

function KTPT_reportTdrColumnNumber_(letters) {
  return String(letters || '').toUpperCase().split('').reduce(function(result, letter) {
    return result * 26 + letter.charCodeAt(0) - 64;
  }, 0);
}

function KTPT_reportTdrColumnLetters_(number) {
  let value = Number(number) || 0;
  let result = '';
  while (value > 0) {
    value -= 1;
    result = String.fromCharCode(65 + value % 26) + result;
    value = Math.floor(value / 26);
  }
  return result;
}

function KTPT_reportTdrAddress_(address) {
  const match = String(address || '').toUpperCase().match(/^([A-Z]+)(\d+)$/);
  return match ? { column: KTPT_reportTdrColumnNumber_(match[1]), row: Number(match[2]) } : null;
}

function KTPT_reportTdrCell_(cells, column, row) {
  return KTPT_importCell_(cells, KTPT_reportTdrColumnLetters_(column) + row);
}

function KTPT_reportTdrFindLabel_(cells, label) {
  const expected = KTPT_reportWaitingTimeHeader_(label).replace(/\s*:\s*$/, '');
  const addresses = Object.keys(cells || {});
  for (let index = 0; index < addresses.length; index += 1) {
    const value = KTPT_reportWaitingTimeHeader_(cells[addresses[index]]).replace(/\s*:\s*$/, '');
    if (value === expected) return KTPT_reportTdrAddress_(addresses[index]);
  }
  return null;
}

function KTPT_reportTdrLabelValue_(cells, label, columnOffset) {
  const location = KTPT_reportTdrFindLabel_(cells, label);
  return location ? KTPT_reportTdrCell_(cells, location.column + Number(columnOffset || 0), location.row) : '';
}

function KTPT_reportTdrDurationHours_(value) {
  if (typeof value === 'number' && isFinite(value)) return value * 24;
  const match = String(value || '').trim().match(/^(\d+):(\d{2})(?::(\d{2}))?$/);
  return match ? Number(match[1]) + Number(match[2]) / 60 + Number(match[3] || 0) / 3600 : 0;
}

function KTPT_reportTdrStopHours_(cells, stopNumber) {
  const start = KTPT_reportTdrFindLabel_(cells, 'Stop - ' + stopNumber);
  if (!start) return 0;
  let totalRow = 0;
  for (let row = start.row + 1; row <= start.row + 12; row += 1) {
    if (KTPT_reportWaitingTimeHeader_(KTPT_reportTdrCell_(cells, start.column, row)) === 'total stop') {
      totalRow = row;
      break;
    }
  }
  if (!totalRow) return 0;
  let hours = 0;
  for (let column = 1; column <= 20; column += 1) hours += KTPT_reportTdrDurationHours_(KTPT_reportTdrCell_(cells, column, totalRow));
  return hours;
}

function KTPT_reportTdrCraneGroup_(code) {
  const normalized = String(code || '').replace(/^'/, '').trim().toUpperCase();
  if (/^(?:GC|QC)/.test(normalized)) return 'Cần cẩu Gantry';
  if (/^(?:GW|LB)/.test(normalized)) return 'Cần cẩu bờ di động';
  return '';
}

function KTPT_reportTdrCraneGroups_(cells) {
  const header = KTPT_reportTdrFindLabel_(cells, 'QC No.');
  if (!header) return [];
  const groups = {};
  for (let row = header.row + 1; row <= header.row + 15; row += 1) {
    const code = String(KTPT_reportTdrCell_(cells, header.column, row) || '').replace(/^'/, '').trim().toUpperCase();
    const groupName = KTPT_reportTdrCraneGroup_(code);
    if (!groupName) continue;
    let start = null, end = null;
    try { start = KTPT_importExcelDate_(KTPT_reportTdrCell_(cells, header.column + 1, row), 'Start của ' + code); } catch (ignore) {}
    try { end = KTPT_importExcelDate_(KTPT_reportTdrCell_(cells, header.column + 2, row), 'End của ' + code); } catch (ignore) {}
    if (!start || !end || isNaN(start.getTime()) || isNaN(end.getTime()) || end.getTime() <= start.getTime()) continue;
    groups[groupName] = groups[groupName] || { Nhom_PT: groupName, Ma_PT: [], TG_BD: start, TG_KT: end };
    groups[groupName].Ma_PT.push(code);
    if (start.getTime() < groups[groupName].TG_BD.getTime()) groups[groupName].TG_BD = start;
    if (end.getTime() > groups[groupName].TG_KT.getTime()) groups[groupName].TG_KT = end;
  }
  return Object.keys(groups).map(function(key) {
    const item = groups[key];
    item.Ma_PT = Array.from(new Set(item.Ma_PT)).sort();
    return item;
  });
}

function KTPT_reportTdrSameCodes_(left, right) {
  const normalize = function(value) { return KTPT_reportMaPtList_(value).map(function(code) { return code.toUpperCase(); }).sort().join('|'); };
  return normalize(left) === normalize(right);
}

function KTPT_reportTdrNameWords_(value) {
  return KTPT_reportNormalize_(value).replace(/[^a-z0-9]+/g, ' ').trim().split(/\s+/).filter(Boolean);
}

function KTPT_reportTdrNameKey_(value) {
  return KTPT_reportTdrNameWords_(value).join(' ');
}

function KTPT_reportTdrIsAbbreviation_(shortName, longName) {
  const shortWords = KTPT_reportTdrNameWords_(shortName);
  const longWords = KTPT_reportTdrNameWords_(longName);
  if (shortWords.length < 2 || longWords.length < 2) return false;
  if (shortWords[shortWords.length - 1] !== longWords[longWords.length - 1]) return false;
  const shortPrefix = shortWords.slice(0, -1).join('');
  const longInitials = longWords.slice(0, -1).map(function(word) { return word.charAt(0); }).join('');
  if (shortPrefix && shortPrefix === longInitials) return true;
  if (shortWords.length !== longWords.length) return false;
  return shortWords.slice(0, -1).every(function(word, index) {
    return word === longWords[index] || (word.length === 1 && word === longWords[index].charAt(0));
  });
}

function KTPT_reportTdrVesselNameMatch_(planName, tdrName) {
  const planKey = KTPT_reportTdrNameKey_(planName);
  const tdrKey = KTPT_reportTdrNameKey_(tdrName);
  if (!planKey || !tdrKey) return { matched: false, method: 'KHONG_KHOP', label: 'Không khớp' };
  if (planKey === tdrKey) return { matched: true, method: 'CHINH_XAC', label: 'Khớp chính xác' };
  if (KTPT_reportTdrIsAbbreviation_(planKey, tdrKey) || KTPT_reportTdrIsAbbreviation_(tdrKey, planKey)) {
    return { matched: true, method: 'VIET_TAT', label: 'Khớp viết tắt' };
  }
  const canonicalPlan = KTPT_TDR_VESSEL_ALIASES_[planKey] || planKey;
  const canonicalTdr = KTPT_TDR_VESSEL_ALIASES_[tdrKey] || tdrKey;
  if (canonicalPlan === canonicalTdr) return { matched: true, method: 'BI_DANH', label: 'Khớp bí danh' };
  return { matched: false, method: 'KHONG_KHOP', label: 'Không khớp' };
}

function KTPT_reportTdrDateKey_(value) {
  const date = value instanceof Date ? value : new Date(value);
  if (isNaN(date.getTime())) return '';
  const pad = function(number) { return String(number).padStart(2, '0'); };
  return date.getFullYear() + '-' + pad(date.getMonth() + 1) + '-' + pad(date.getDate());
}

function KTPT_reportTdrTimeMatch_(plan, parsed) {
  const plannedAtb = parseDateSafe(plan && (plan.TG_CC_Du_Kien || plan.TG_CC));
  const plannedAtd = parseDateSafe(plan && (plan.TG_RC_Du_Kien || plan.TG_RC));
  if (isNaN(plannedAtb.getTime())) throw new Error('Lượt tàu đã chọn thiếu TG cập dự kiến để đối chiếu TDR.');
  const atbDifferenceMs = parsed.TG_CC.getTime() - plannedAtb.getTime();
  const sameArrivalDate = KTPT_reportTdrDateKey_(plannedAtb) === KTPT_reportTdrDateKey_(parsed.TG_CC);
  const midnightException = !sameArrivalDate && Math.abs(atbDifferenceMs) <= KTPT_TDR_MIDNIGHT_TOLERANCE_MS_;
  if (!sameArrivalDate && !midnightException) {
    throw new Error('Ngày ATB trong TDR không khớp ngày TG cập dự kiến; chỉ chấp nhận khác ngày khi chênh không quá 3 giờ qua nửa đêm.');
  }
  const atdDifferenceMs = isNaN(plannedAtd.getTime()) ? NaN : parsed.TG_RC.getTime() - plannedAtd.getTime();
  const atbDifferenceMinutes = Math.round(atbDifferenceMs / 60000);
  const atdDifferenceMinutes = isNaN(atdDifferenceMs) ? null : Math.round(atdDifferenceMs / 60000);
  return {
    plannedAtb: plannedAtb,
    plannedAtd: isNaN(plannedAtd.getTime()) ? null : plannedAtd,
    arrivalRule: sameArrivalDate ? 'CUNG_NGAY' : 'QUA_NUA_DEM_TRONG_3_GIO',
    arrivalRuleLabel: sameArrivalDate ? 'ATB cùng ngày kế hoạch' : 'ATB qua nửa đêm, chênh không quá 3 giờ',
    atbDifferenceMinutes: atbDifferenceMinutes,
    atdDifferenceMinutes: atdDifferenceMinutes,
    needsConfirmation: atbDifferenceMinutes !== 0 || (atdDifferenceMinutes !== null && atdDifferenceMinutes !== 0)
  };
}

function KTPT_reportParseTerminalDeparture_(payload) {
  if (typeof KTPT_importReadXlsx_ !== 'function' || typeof KTPT_importExcelDate_ !== 'function') {
    throw new Error('Máy chủ chưa nạp bộ đọc tệp Excel KT_PT.');
  }
  const workbook = KTPT_importReadXlsx_(payload || {});
  const sheetName = Object.keys(workbook.sheets || {}).find(function(name) {
    const cells = workbook.sheets[name];
    return !!KTPT_reportTdrFindLabel_(cells, 'Vessel') && !!KTPT_reportTdrFindLabel_(cells, 'ATB');
  });
  if (!sheetName) throw new Error('Không tìm thấy sheet Terminal Departure Report có Vessel và ATB.');
  const cells = workbook.sheets[sheetName];
  const vesselName = String(KTPT_reportTdrLabelValue_(cells, 'Vessel', 3) || '').trim();
  if (!vesselName) throw new Error('Terminal Departure Report thiếu tên tàu.');
  const readDate = function(label, offset) {
    return KTPT_importExcelDate_(KTPT_reportTdrLabelValue_(cells, label, offset), label);
  };
  const atb = readDate('ATB', 3);
  const atd = readDate('ATD', 3);
  const firstContainer = readDate('Commenced discharge', 3);
  const lastContainer = readDate('Completed loading', 3);
  if (atd.getTime() <= atb.getTime()) throw new Error('ATD phải sau ATB.');
  if (lastContainer.getTime() <= firstContainer.getTime()) throw new Error('Completed loading phải sau Commenced discharge.');
  const grandTotal = KTPT_reportTdrFindLabel_(cells, 'Grand Total');
  const totalContsHeader = KTPT_reportTdrFindLabel_(cells, 'Total (conts)');
  const quantity = grandTotal && totalContsHeader ? Number(KTPT_reportTdrCell_(cells, totalContsHeader.column, grandTotal.row)) : NaN;
  if (!isFinite(quantity) || quantity < 0) throw new Error('Không đọc được Grand Total - Total (conts) trong Terminal Departure Report.');
  return {
    fileName: workbook.fileName || '', sheetName: sheetName, Ten_Tau: vesselName,
    TG_CC: atb, TG_RC: atd, TG_Cont_Dau_Tien: firstContainer, TG_Cont_Cuoi_Cung: lastContainer,
    SL_XD: quantity, Don_Vi_SL: 'CONT',
    TG_Cho_Hu_Hong_PT_Gio: KTPT_reportTdrStopHours_(cells, 1),
    TG_Cho_Ly_Do_Khac_Gio: KTPT_reportTdrStopHours_(cells, 2) + KTPT_reportTdrStopHours_(cells, 3),
    craneGroups: KTPT_reportTdrCraneGroups_(cells)
  };
}

function KTPT_reportTdrMatchPlan_(parsed, requestedMaCc) {
  const requested = String(requestedMaCc || '').replace(/^'/, '').trim();
  const start = new Date(parsed.TG_CC.getTime() - 7 * 86400000);
  const end = new Date(parsed.TG_RC.getTime() + 7 * 86400000);
  const plans = KTPT_reportReadRows_(SHEET_NAMES.KH_TAU, start, end, 'Ma_CC');
  if (requested) {
    const selected = plans.filter(function(row) { return String(row.Ma_CC || '').replace(/^'/, '').trim() === requested; });
    if (selected.length !== 1) throw new Error('Không tìm thấy Ma_CC đã chọn trong KH_Tau.');
    const nameMatch = KTPT_reportTdrVesselNameMatch_(selected[0].Ten_Tau, parsed.Ten_Tau);
    if (!nameMatch.matched) throw new Error('Tên tàu kế hoạch "' + selected[0].Ten_Tau + '" không khớp tên trong TDR "' + parsed.Ten_Tau + '".');
    return { plan: selected[0], nameMatch: nameMatch, timeMatch: KTPT_reportTdrTimeMatch_(selected[0], parsed) };
  }
  const matches = [];
  plans.forEach(function(row) {
    const nameMatch = KTPT_reportTdrVesselNameMatch_(row.Ten_Tau, parsed.Ten_Tau);
    if (!nameMatch.matched) return;
    try { matches.push({ plan: row, nameMatch: nameMatch, timeMatch: KTPT_reportTdrTimeMatch_(row, parsed) }); } catch (ignored) {}
  });
  if (matches.length !== 1) throw new Error(matches.length ? 'Khớp nhiều lần tàu; hãy chọn đúng một Ma_CC trước khi đọc file.' : 'Không khớp lần tàu trong KH_Tau; hãy chọn Ma_CC trước khi đọc file.');
  return matches[0];
}

function KTPT_reportTdrAllocationPreview_(parsed, plan) {
  const maCc = String(plan.Ma_CC || '').replace(/^'/, '').trim();
  const allocations = KTPT_reportReadRows_(SHEET_NAMES.BO_TRI_PT, parsed.TG_CC, parsed.TG_RC, 'Ma_BT').filter(function(row) {
    const lineType = String(row.Loai_Dong || '').trim().toUpperCase();
    return String(row.Ma_CC || '').replace(/^'/, '').trim() === maCc &&
      String(row.Trang_Thai_Dong || 'HIEU_LUC').trim().toUpperCase() !== 'HUY' &&
      (lineType === 'PHAN_CONG' || lineType === 'DIEU_CHINH');
  });
  return parsed.craneGroups.map(function(group) {
    const matches = allocations.filter(function(row) { return KTPT_reportNormalize_(row.Nhom_PT) === KTPT_reportNormalize_(group.Nhom_PT); });
    const result = {
      Nhom_PT: group.Nhom_PT, Ma_PT_File: group.Ma_PT.join(','), TG_BD_File: KTPT_reportClientDate_(group.TG_BD), TG_KT_File: KTPT_reportClientDate_(group.TG_KT),
      Ma_BT: '', Ma_BT_Goc: '', Ma_PT_App: '', Trang_Thai: '', Can_Dieu_Chinh: true, Xung_Dot: []
    };
    if (matches.length !== 1) {
      if (matches.length) {
        const latest = matches.slice().sort(function(a, b) { return KTPT_reportTime_(b.TG_KT) - KTPT_reportTime_(a.TG_KT); })[0];
        result.Ma_BT = String(latest.Ma_BT || '').replace(/^'/, '').trim();
        result.Ma_BT_Goc = String(latest.Ma_BT_Goc || latest.Ma_BT || '').replace(/^'/, '').trim();
        result.Ma_PT_App = Array.from(new Set(matches.reduce(function(codes, item) { return codes.concat(KTPT_reportMaPtList_(item.Ma_PT)); }, []))).sort().join(',');
      }
      result.Trang_Thai = matches.length ? 'NHIỀU DÒNG BỐ TRÍ - CẦN ĐIỀU CHỈNH' : 'CHƯA CÓ NHÓM TRONG APP';
      return result;
    }
    const row = matches[0];
    result.Ma_BT = String(row.Ma_BT || '').replace(/^'/, '').trim();
    result.Ma_BT_Goc = String(row.Ma_BT_Goc || row.Ma_BT || '').replace(/^'/, '').trim();
    result.Ma_PT_App = String(row.Ma_PT || '').trim();
    if (!KTPT_reportTdrSameCodes_(row.Ma_PT, group.Ma_PT)) {
      result.Trang_Thai = 'KHÁC DANH SÁCH CẨU - CẦN ĐIỀU CHỈNH PT';
      return result;
    }
    const overlap = typeof KTPT_checkAllocationOverlap === 'function' ? KTPT_checkAllocationOverlap(Object.assign({}, row, { TG_BD: group.TG_BD, TG_KT: group.TG_KT })) : { conflicts: [] };
    result.Xung_Dot = (overlap.conflicts || []).filter(function(item) { return String(item.maBt || '') !== result.Ma_BT; });
    if (result.Xung_Dot.length) {
      result.Trang_Thai = 'ẢNH HƯỞNG BỐ TRÍ KHÁC - CẦN XÁC NHẬN ĐIỀU CHUYỂN';
      return result;
    }
    result.Trang_Thai = 'KHỚP - SẼ CẬP NHẬT THỜI GIAN NHÓM';
    result.Can_Dieu_Chinh = false;
    return result;
  });
}

function KTPT_previewTerminalDepartureReport(payload) {
  const parsed = KTPT_reportParseTerminalDeparture_(payload || {});
  const match = KTPT_reportTdrMatchPlan_(parsed, payload && payload.Ma_CC);
  const plan = match.plan;
  const craneGroups = KTPT_reportTdrAllocationPreview_(parsed, plan);
  return KTPT_toClientValue_({
    success: true, previewOnly: true, serverVersion: KTPT_REPORT_VERSION,
    fileName: parsed.fileName, sheetName: parsed.sheetName, Ma_CC: plan.Ma_CC,
    Ten_Tau: parsed.Ten_Tau, Ten_Tau_Ke_Hoach: plan.Ten_Tau || '', Ten_Tau_TDR: parsed.Ten_Tau,
    Cach_Khop_Ten: match.nameMatch.label, Ma_Cach_Khop_Ten: match.nameMatch.method,
    TG_CC_Ke_Hoach: match.timeMatch.plannedAtb, TG_RC_Ke_Hoach: match.timeMatch.plannedAtd || '',
    TG_CC: parsed.TG_CC, TG_RC: parsed.TG_RC,
    Chenh_Lech_ATB_Phut: match.timeMatch.atbDifferenceMinutes, Chenh_Lech_ATD_Phut: match.timeMatch.atdDifferenceMinutes,
    Quy_Tac_Ngay_ATB: match.timeMatch.arrivalRuleLabel,
    TG_Cont_Dau_Tien: parsed.TG_Cont_Dau_Tien, TG_Cont_Cuoi_Cung: parsed.TG_Cont_Cuoi_Cung,
    SL_XD: parsed.SL_XD, Don_Vi_SL: parsed.Don_Vi_SL,
    TG_Cho_Hu_Hong_PT_Gio: Number(parsed.TG_Cho_Hu_Hong_PT_Gio.toFixed(2)),
    TG_Cho_Ly_Do_Khac_Gio: Number(parsed.TG_Cho_Ly_Do_Khac_Gio.toFixed(2)),
    craneGroups: craneGroups,
    needsVesselTimeConfirmation: match.timeMatch.needsConfirmation,
    needsAllocationConfirmation: craneGroups.some(function(group) { return group.Can_Dieu_Chinh; }),
    message: 'Đã đọc Terminal Departure Report. Hãy kiểm tra các thông số trước khi xác nhận cập nhật.'
  });
}

function KTPT_confirmTerminalDepartureReportUnlocked_(payload) {
  KTPT_setupFoundationSheets();
  const parsed = KTPT_reportParseTerminalDeparture_(payload || {});
  const match = KTPT_reportTdrMatchPlan_(parsed, payload && payload.Ma_CC);
  const plan = match.plan;
  const craneGroups = KTPT_reportTdrAllocationPreview_(parsed, plan);
  const pendingGroups = craneGroups.filter(function(group) { return group.Can_Dieu_Chinh; });
  if (match.timeMatch.needsConfirmation && !(payload && payload.Xac_Nhan_Thoi_Gian_TDR === true)) {
    throw new Error('ATB/ATD trong TDR khác giờ kế hoạch. Hãy tích xác nhận thời gian thực tế trước khi cập nhật.');
  }
  if (pendingGroups.length && !(payload && payload.Xac_Nhan_Khac_Biet_PT === true)) {
    throw new Error('Có khác biệt hoặc xung đột bố trí cẩu. Hãy tích xác nhận để đưa các nhóm này vào quy trình điều chỉnh PT.');
  }
  const maCc = String(plan.Ma_CC || '').replace(/^'/, '').trim();
  const confirmedAt = new Date();
  const tauUpdate = {
    TG_CC: parsed.TG_CC, TG_RC: parsed.TG_RC,
    TG_Cont_Dau_Tien: parsed.TG_Cont_Dau_Tien, TG_Cont_Cuoi_Cung: parsed.TG_Cont_Cuoi_Cung,
    TG_Cho_Hu_Hong_PT_Gio: Number(parsed.TG_Cho_Hu_Hong_PT_Gio.toFixed(4)),
    TG_Cho_Ly_Do_Khac_Gio: Number(parsed.TG_Cho_Ly_Do_Khac_Gio.toFixed(4)),
    SL_XD: parsed.SL_XD, Don_Vi_SL: 'CONT', Thoi_Diem_Xac_Nhan: confirmedAt
  };
  const updatedAllocations = [];
  const rollbackAllocations = [];
  let tauUpdated = false;
  try {
    const tauResult = KTPT_updateOperationalRecord(SHEET_NAMES.KH_TAU, 'Ma_CC', maCc, tauUpdate);
    if (!tauResult || !tauResult.success) throw new Error('Không cập nhật được KH_Tau.');
    tauUpdated = true;
    craneGroups.filter(function(group) { return !group.Can_Dieu_Chinh; }).forEach(function(group) {
      const original = KTPT_getCachedRowsSafe_(SHEET_NAMES.BO_TRI_PT).find(function(row) { return String(row.Ma_BT || '').replace(/^'/, '').trim() === group.Ma_BT; });
      if (!original) throw new Error('Không tìm thấy bố trí ' + group.Ma_BT + ' để cập nhật.');
      rollbackAllocations.push({ Ma_BT: group.Ma_BT, TG_BD: original.TG_BD, TG_KT: original.TG_KT, Trang_Thai_Xac_Nhan: original.Trang_Thai_Xac_Nhan, Thoi_Diem_Xac_Nhan_Thuc_Te: original.Thoi_Diem_Xac_Nhan_Thuc_Te });
      const result = KTPT_updateOperationalRecord(SHEET_NAMES.BO_TRI_PT, 'Ma_BT', group.Ma_BT, {
        TG_BD: group.TG_BD_File, TG_KT: group.TG_KT_File,
        Trang_Thai_Xac_Nhan: 'DA_XAC_NHAN', Thoi_Diem_Xac_Nhan_Thuc_Te: confirmedAt
      });
      if (!result || !result.success) throw new Error('Không cập nhật được bố trí ' + group.Ma_BT + '.');
      updatedAllocations.push(group.Ma_BT);
    });
    pendingGroups.forEach(function(group) {
      if (!(group.Ma_BT_Goc || group.Ma_BT) || typeof KTPT_upsertConfirmation_ !== 'function') return;
      if (group.Ma_BT) {
        const original = KTPT_getCachedRowsSafe_(SHEET_NAMES.BO_TRI_PT).find(function(row) { return String(row.Ma_BT || '').replace(/^'/, '').trim() === group.Ma_BT; });
        if (original) {
          rollbackAllocations.push({ Ma_BT: group.Ma_BT, Trang_Thai_Xac_Nhan: original.Trang_Thai_Xac_Nhan, Thoi_Diem_Xac_Nhan_Thuc_Te: original.Thoi_Diem_Xac_Nhan_Thuc_Te });
          KTPT_updateOperationalRecord(SHEET_NAMES.BO_TRI_PT, 'Ma_BT', group.Ma_BT, { Trang_Thai_Xac_Nhan: 'CHO_XAC_NHAN', Thoi_Diem_Xac_Nhan_Thuc_Te: '' });
        }
      }
      const content = 'TDR_KHAC_CAU|' + group.Nhom_PT + '|APP=' + group.Ma_PT_App + '|TDR=' + group.Ma_PT_File + '|TG=' + group.TG_BD_File + '..' + group.TG_KT_File;
      KTPT_upsertConfirmation_('DIEU_DONG_PT', group.Ma_BT_Goc || group.Ma_BT, content, confirmedAt, 'CHO_XAC_NHAN');
    });
  } catch (error) {
    rollbackAllocations.reverse().forEach(function(row) {
      KTPT_updateOperationalRecord(SHEET_NAMES.BO_TRI_PT, 'Ma_BT', row.Ma_BT, row);
    });
    if (tauUpdated) {
      KTPT_updateOperationalRecord(SHEET_NAMES.KH_TAU, 'Ma_CC', maCc, {
        TG_CC: plan.TG_CC || '', TG_RC: plan.TG_RC || '', TG_Cont_Dau_Tien: plan.TG_Cont_Dau_Tien || '', TG_Cont_Cuoi_Cung: plan.TG_Cont_Cuoi_Cung || '',
        TG_Cho_Hu_Hong_PT_Gio: plan.TG_Cho_Hu_Hong_PT_Gio || '', TG_Cho_Ly_Do_Khac_Gio: plan.TG_Cho_Ly_Do_Khac_Gio || '',
        SL_XD: plan.SL_XD || '', Don_Vi_SL: plan.Don_Vi_SL || '', Thoi_Diem_Xac_Nhan: plan.Thoi_Diem_Xac_Nhan || ''
      });
    }
    throw new Error('Không cập nhật được Terminal Departure Report; dữ liệu cũ đã được khôi phục. ' + String(error.message || error));
  }
  return KTPT_toClientValue_({ success: true, Ma_CC: maCc, updatedAllocations: updatedAllocations, pendingAllocationGroups: pendingGroups.length, message: 'Đã cập nhật KH_Tau từ Terminal Departure Report' + (pendingGroups.length ? '; ' + pendingGroups.length + ' nhóm cẩu đã đưa vào công việc chờ điều chỉnh.' : '.') });
}

function KTPT_confirmTerminalDepartureReport(payload) {
  const lock = typeof LockService !== 'undefined' && LockService.getScriptLock ? LockService.getScriptLock() : null;
  if (lock) lock.waitLock(30000);
  try {
    return KTPT_confirmTerminalDepartureReportUnlocked_(payload);
  } finally {
    if (lock) lock.releaseLock();
  }
}

function KTPT_reportWaitingTimeHeader_(value) {
  return KTPT_reportNormalize_(value).replace(/\s+/g, ' ');
}

function KTPT_reportWaitingTimeCell_(cells, column, row) {
  return KTPT_importCell_(cells, column + row);
}

/**
 * Reads and validates the waiting-time workbook without writing any sheet.
 * A separate approval is required before a persistent schema/write endpoint is added.
 */
function KTPT_previewWaitingTimeImport(payload) {
  if (typeof KTPT_importReadXlsx_ !== 'function' || typeof KTPT_importExcelDate_ !== 'function') {
    throw new Error('Máy chủ chưa nạp bộ đọc tệp Excel KT_PT.');
  }
  const workbook = KTPT_importReadXlsx_(payload || {});
  const cells = workbook.sheets && workbook.sheets.THOI_GIAN_CHO;
  if (!cells) throw new Error('Tệp phải có sheet THOI_GIAN_CHO.');

  const expectedHeaders = ['Tên tàu', 'Thời gian cập cầu', 'Thời gian rời cầu', 'Tổng thời gian chờ (giờ)', 'Ghi chú'];
  expectedHeaders.forEach(function(header, index) {
    const actual = KTPT_reportWaitingTimeCell_(cells, String.fromCharCode(65 + index), 4);
    if (KTPT_reportWaitingTimeHeader_(actual) !== KTPT_reportWaitingTimeHeader_(header)) {
      throw new Error('Sai tiêu đề cột ' + String.fromCharCode(65 + index) + '4. Cần đúng: ' + header + '.');
    }
  });

  const parsed = [];
  for (let rowNumber = 5; rowNumber <= 1004; rowNumber += 1) {
    const raw = ['A', 'B', 'C', 'D', 'E'].map(function(column) { return KTPT_reportWaitingTimeCell_(cells, column, rowNumber); });
    if (raw.every(function(value) { return value === '' || value === null || value === undefined; })) continue;
    const errors = [];
    const vesselName = String(raw[0] || '').trim();
    const waitingRaw = raw[3];
    let arrival = null, departure = null, waitingHours = Number(waitingRaw);
    if (!vesselName) errors.push('Thiếu Tên tàu');
    try { arrival = KTPT_importExcelDate_(raw[1], 'Thời gian cập cầu'); } catch (error) { errors.push(error.message); }
    if (raw[2] !== '' && raw[2] !== null && raw[2] !== undefined) {
      try { departure = KTPT_importExcelDate_(raw[2], 'Thời gian rời cầu'); } catch (error) { errors.push(error.message); }
    }
    if (waitingRaw === '' || waitingRaw === null || waitingRaw === undefined || !isFinite(waitingHours) || waitingHours < 0) errors.push('Tổng thời gian chờ phải là số không âm');
    if (arrival && departure && departure.getTime() < arrival.getTime()) errors.push('Thời gian rời cầu không được trước thời gian cập cầu');
    parsed.push({ rowNumber: rowNumber, vesselName: vesselName, arrival: arrival, departure: departure, waitingHours: waitingHours, note: String(raw[4] || '').trim(), errors: errors });
  }
  if (!parsed.length) throw new Error('Tệp không có dòng dữ liệu để xem trước.');

  const arrivals = parsed.filter(function(row) { return row.arrival && !isNaN(row.arrival.getTime()); }).map(function(row) { return row.arrival.getTime(); });
  const plans = arrivals.length ? KTPT_reportReadRows_(SHEET_NAMES.KH_TAU, new Date(Math.min.apply(null, arrivals) - 60000), new Date(Math.max.apply(null, arrivals) + 60000), 'Ma_CC') : [];
  const seen = {};
  const rows = parsed.map(function(row) {
    const key = KTPT_reportNormalize_(row.vesselName) + '|' + (row.arrival ? row.arrival.getTime() : '');
    if (seen[key]) row.errors.push('Trùng khóa Tên tàu + Thời gian cập cầu trong tệp');
    seen[key] = true;
    const matches = row.arrival ? plans.filter(function(plan) {
      return KTPT_reportNormalize_(plan.Ten_Tau) === KTPT_reportNormalize_(row.vesselName) && KTPT_reportTime_(KTPT_getTauTgCc_(plan)) === row.arrival.getTime();
    }) : [];
    if (row.arrival && matches.length === 0) row.errors.push('Không khớp lần tàu cập cầu trong KH_Tau');
    if (matches.length > 1) row.errors.push('Khớp nhiều dòng KH_Tau; cần rà soát dữ liệu nguồn');
    const plan = matches.length === 1 ? matches[0] : null;
    if (plan && row.departure && Math.abs(KTPT_reportTime_(KTPT_getTauTgRc_(plan)) - row.departure.getTime()) >= 60000) row.errors.push('TG rời trong tệp khác KH_Tau (chỉ dùng để rà soát)');
    if (plan && isFinite(row.waitingHours)) {
      const totalHours = (KTPT_reportTime_(KTPT_getTauTgRc_(plan)) - KTPT_reportTime_(KTPT_getTauTgCc_(plan))) / 3600000;
      if (totalHours <= 0 || row.waitingHours >= totalHours) row.errors.push('Tổng giờ chờ phải nhỏ hơn toàn bộ thời gian cập/rời');
    }
    return {
      Dong: row.rowNumber,
      Ma_CC: plan ? String(plan.Ma_CC || '') : '',
      Ten_Tau: row.vesselName,
      TG_CC: row.arrival ? row.arrival.toISOString() : '',
      TG_RC_File: row.departure ? row.departure.toISOString() : '',
      TG_RC_He_Thong: plan && KTPT_getTauTgRc_(plan) ? new Date(KTPT_reportTime_(KTPT_getTauTgRc_(plan))).toISOString() : '',
      Tong_Gio_Cho: isFinite(row.waitingHours) ? row.waitingHours : '',
      Ghi_Chu: row.note,
      Trang_Thai: row.errors.length ? 'CẦN KIỂM TRA' : 'KHỚP',
      Loi: row.errors.join('; ')
    };
  });
  const matched = rows.filter(function(row) { return row.Trang_Thai === 'KHỚP'; }).length;
  return {
    success: true,
    serverVersion: KTPT_REPORT_VERSION,
    previewOnly: true,
    fileName: workbook.fileName || '',
    rows: rows,
    summary: { total: rows.length, matched: matched, needsReview: rows.length - matched },
    proposedSchema: {
      sheetName: 'KTPT_Thoi_Gian_Cho_Tau',
      uniqueKey: ['Ten_Tau_Chuan_Hoa', 'TG_CC'],
      columns: ['Ma_CC', 'Ten_Tau', 'Ten_Tau_Chuan_Hoa', 'TG_CC', 'TG_RC_Tham_Chieu', 'Tong_Gio_Cho', 'Ghi_Chu', 'Nguoi_Cap_Nhat', 'Thoi_Diem_Cap_Nhat']
    },
    message: 'Chỉ xem trước; chưa ghi dữ liệu. Cần xác nhận schema và quy tắc cập nhật/trùng trước khi lưu.'
  };
}

function KTPT_reportProductivity_(context) {
  const tauRows = context.tauRows.slice();
  const tauIds = {};
  let fullStart = null;
  let fullEnd = null;
  tauRows.forEach(function(tau) {
    const id = String(tau.Ma_CC || '').replace(/^'/, '').trim();
    if (!id) return;
    tauIds[id] = true;
    const start = KTPT_reportTime_(KTPT_getTauTgCc_(tau)), end = KTPT_reportTime_(KTPT_getTauTgRc_(tau));
    if (!isNaN(start)) fullStart = fullStart === null ? start : Math.min(fullStart, start);
    if (!isNaN(end)) fullEnd = fullEnd === null ? end : Math.max(fullEnd, end);
  });
  const callStart = fullStart === null ? context.start : new Date(fullStart);
  const callEnd = fullEnd === null ? context.end : new Date(fullEnd);
  const fullAllocations = KTPT_reportReadRows_(SHEET_NAMES.BO_TRI_PT, callStart, callEnd, 'Ma_BT').filter(function(row) {
    if (String(row.Trang_Thai_Dong || 'HIEU_LUC').trim() === 'HUY') return false;
    const type = String(row.Loai_Bo_Tri || '').trim().toUpperCase();
    const lineType = String(row.Loai_Dong || '').trim().toUpperCase();
    const tauId = String(row.Ma_CC || '').replace(/^'/, '').trim();
    return tauIds[tauId] && type === 'TAU' && (lineType === 'PHAN_CONG' || lineType === 'DIEU_CHINH');
  });
  const fullRepairs = KTPT_reportReadRows_(SHEET_NAMES.NK_SC, callStart, callEnd, 'Ma_NK');
  const rows = tauRows.map(function(tau) {
    const tauId = String(tau.Ma_CC || '').replace(/^'/, '').trim();
    const tauStart = KTPT_reportTime_(KTPT_getTauTgCc_(tau)), tauEnd = KTPT_reportTime_(KTPT_getTauTgRc_(tau));
    const allocations = fullAllocations.filter(function(row) {
      return String(row.Ma_CC || '').replace(/^'/, '').trim() === tauId && KTPT_reportRangesOverlap_(row.TG_BD, row.TG_KT, tauStart, tauEnd);
    });
    const groups = {}, intervalsByPt = {};
    allocations.forEach(function(row) {
      if (row.Nhom_PT) groups[String(row.Nhom_PT)] = true;
      const clip = KTPT_reportClipRange_(row.TG_BD, row.TG_KT, tauStart, tauEnd);
      if (!clip) return;
      KTPT_reportMaPtList_(row.Ma_PT).forEach(function(code) {
        intervalsByPt[code] = intervalsByPt[code] || [];
        intervalsByPt[code].push(clip);
      });
    });
    let equipmentHours = 0, repairHours = 0;
    Object.keys(intervalsByPt).forEach(function(code) {
      const intervals = KTPT_reportUnionIntervals_(intervalsByPt[code]);
      equipmentHours += KTPT_reportIntervalHours_(intervals);
      const overlaps = [];
      fullRepairs.forEach(function(repair) {
        if (String(repair.Ma_PT_Ref || '').trim() !== code) return;
        const repairRange = KTPT_reportRepairRange_(repair, callEnd);
        if (!repairRange) return;
        intervals.forEach(function(interval) { const clip = KTPT_reportClipRange_(repairRange[0], repairRange[1], interval[0], interval[1]); if (clip) overlaps.push(clip); });
      });
      repairHours += KTPT_reportIntervalHours_(overlaps);
    });
    const vesselHours = tauEnd > tauStart ? (tauEnd - tauStart) / 3600000 : 0;
    const firstContainer = KTPT_reportTime_(tau.TG_Cont_Dau_Tien);
    const lastContainer = KTPT_reportTime_(tau.TG_Cont_Cuoi_Cung);
    const containerHours = lastContainer > firstContainer ? (lastContainer - firstContainer) / 3600000 : 0;
    const breakdownWait = Math.max(0, Number(tau.TG_Cho_Hu_Hong_PT_Gio || 0));
    const otherWait = Math.max(0, Number(tau.TG_Cho_Ly_Do_Khac_Gio || 0));
    const allWait = breakdownWait + otherWait;
    const quantity = Number(tau.SL_XD || 0);
    const productivity = function(hours, waitingHours) {
      const netHours = hours - waitingHours;
      return hours > 0 && netHours > 0 ? Number((quantity / netHours).toFixed(2)) : '';
    };
    const provisionalAllocation = allocations.some(function(row) { return KTPT_isAllocationProvisional_(row); });
    const normalizedGoods = KTPT_reportNormalize_(tau.Loai_Hang_Hoa);
    const rawUnit = String(tau.Don_Vi_SL || '').trim().toUpperCase();
    const reportUnit = (normalizedGoods === 'container' || normalizedGoods === 'cont') && rawUnit === 'TEU' ? 'CONT' : rawUnit;
    return {
      Ma_CC: tauId,
      Ten_Tau: tau.Ten_Tau || '',
      Cau_Cang: tau.Cau_Cang || '',
      Loai_Hang_Hoa: tau.Loai_Hang_Hoa || '',
      TG_CC: KTPT_reportClientDate_(tauStart),
      TG_RC: KTPT_reportClientDate_(tauEnd),
      TG_Cont_Dau_Tien: isNaN(firstContainer) ? '' : KTPT_reportClientDate_(firstContainer),
      TG_Cont_Cuoi_Cung: isNaN(lastContainer) ? '' : KTPT_reportClientDate_(lastContainer),
      SL_XD: quantity,
      Don_Vi_SL: reportUnit,
      Gio_CC_RC: vesselHours > 0 ? Number(vesselHours.toFixed(2)) : '',
      Gio_Cont_Dau_Cuoi: containerHours > 0 ? Number(containerHours.toFixed(2)) : '',
      TG_Cho_Hu_Hong_PT_Gio: Number(breakdownWait.toFixed(2)),
      TG_Cho_Ly_Do_Khac_Gio: Number(otherWait.toFixed(2)),
      Tong_Gio_Cho: Number(allWait.toFixed(2)),
      NS_CC_RC_Khong_Tru_Cho: productivity(vesselHours, 0),
      NS_CC_RC_Tru_Hu_Hong_PT: productivity(vesselHours, breakdownWait),
      NS_CC_RC_Tru_Tat_Ca_Cho: productivity(vesselHours, allWait),
      NS_Cont_Khong_Tru_Cho: productivity(containerHours, 0),
      NS_Cont_Tru_Hu_Hong_PT: productivity(containerHours, breakdownWait),
      NS_Cont_Tru_Tat_Ca_Cho: productivity(containerHours, allWait),
      Trang_Thai_Du_Lieu_NS: containerHours > 0 ? 'Đủ dữ liệu' : 'Chưa đủ thời gian cont đầu/cuối',
      So_Nhom_PT: Object.keys(groups).length,
      So_PT: Object.keys(intervalsByPt).length,
      Tong_PT_Gio: Number(equipmentHours.toFixed(2)),
      TG_SC_Anh_Huong_Gio: Number(repairHours.toFixed(2))
      ,Thoi_Gian_Tam_Tinh: KTPT_isTauTimeProvisional_(tau)
      ,Trang_Thai_Thoi_Gian: KTPT_isTauTimeProvisional_(tau) ? ((!tau.TG_CC && !tau.TG_RC) ? 'Tạm tính: TG_CC và TG_RC chưa xác nhận' : (!tau.TG_CC ? 'Tạm tính: TG_CC chưa xác nhận' : 'Tạm tính: TG_RC chưa xác nhận')) : 'Đã xác nhận'
      ,Trang_Thai_Xac_Nhan_PT: provisionalAllocation ? 'Tạm tính: chưa xác nhận điều động' : 'Đã xác nhận'
    };
  });
  const quantityByUnit = {};
  rows.forEach(function(row) { const unit = String(row.Don_Vi_SL || 'KHÁC').toUpperCase(); quantityByUnit[unit] = (quantityByUnit[unit] || 0) + Number(row.SL_XD || 0); });
  const summary = [
    { label: 'Lần cập tàu', value: rows.length, tone: 'info' },
    { label: 'Tổng giờ CC-RC', value: Number(rows.reduce(function(sum,row){return sum + Number(row.Gio_CC_RC || 0);},0).toFixed(2)), tone: 'success' },
    { label: 'Tổng giờ cont đầu-cuối', value: Number(rows.reduce(function(sum,row){return sum + Number(row.Gio_Cont_Dau_Cuoi || 0);},0).toFixed(2)), tone: 'info' },
    { label: 'Tổng giờ chờ', value: Number(rows.reduce(function(sum,row){return sum + Number(row.Tong_Gio_Cho || 0);},0).toFixed(2)), tone: 'warning' },
    { label: 'Tổng PT-giờ', value: Number(rows.reduce(function(sum,row){return sum + row.Tong_PT_Gio;},0).toFixed(2)), tone: 'warning' }
  ];
  Object.keys(quantityByUnit).sort().forEach(function(unit) { summary.push({ label: 'Sản lượng ' + unit, value: Number(quantityByUnit[unit].toFixed(2)), tone: unit === 'CONT' ? 'info' : 'warning' }); });
  return {
    columns: [
      { key: 'Ma_CC', label: 'Mã cập cầu', type: 'code' },
      { key: 'Ten_Tau', label: 'Tên tàu' },
      { key: 'Cau_Cang', label: 'Cầu cảng' },
      { key: 'Loai_Hang_Hoa', label: 'Loại hàng' },
      { key: 'TG_CC', label: 'TG cập', type: 'datetime' },
      { key: 'TG_RC', label: 'TG rời', type: 'datetime' },
      { key: 'TG_Cont_Dau_Tien', label: 'Cont đầu tiên', type: 'datetime' },
      { key: 'TG_Cont_Cuoi_Cung', label: 'Cont cuối cùng', type: 'datetime' },
      { key: 'Trang_Thai_Thoi_Gian', label: 'Trạng thái thời gian', type: 'status' },
      { key: 'Trang_Thai_Xac_Nhan_PT', label: 'Xác nhận điều động', type: 'status' },
      { key: 'SL_XD', label: 'SL_XD toàn tàu' },
      { key: 'Don_Vi_SL', label: 'Đơn vị' },
      { key: 'Gio_CC_RC', label: 'Giờ CC-RC' },
      { key: 'Gio_Cont_Dau_Cuoi', label: 'Giờ cont đầu-cuối' },
      { key: 'TG_Cho_Hu_Hong_PT_Gio', label: 'Chờ hỏng PT (giờ)' },
      { key: 'TG_Cho_Ly_Do_Khac_Gio', label: 'Chờ lý do khác (giờ)' },
      { key: 'Tong_Gio_Cho', label: 'Tổng giờ chờ' },
      { key: 'NS_CC_RC_Khong_Tru_Cho', label: 'NS CC-RC không trừ chờ' },
      { key: 'NS_CC_RC_Tru_Hu_Hong_PT', label: 'NS CC-RC trừ hỏng PT' },
      { key: 'NS_CC_RC_Tru_Tat_Ca_Cho', label: 'NS CC-RC trừ toàn bộ chờ' },
      { key: 'NS_Cont_Khong_Tru_Cho', label: 'NS cont không trừ chờ' },
      { key: 'NS_Cont_Tru_Hu_Hong_PT', label: 'NS cont trừ hỏng PT' },
      { key: 'NS_Cont_Tru_Tat_Ca_Cho', label: 'NS cont trừ toàn bộ chờ' },
      { key: 'Trang_Thai_Du_Lieu_NS', label: 'Dữ liệu năng suất', type: 'status' },
      { key: 'So_Nhom_PT', label: 'Số nhóm PT' },
      { key: 'So_PT', label: 'Số PT' },
      { key: 'Tong_PT_Gio', label: 'Tổng PT-giờ' },
      { key: 'TG_SC_Anh_Huong_Gio', label: 'Giờ SC ảnh hưởng' }
    ],
    rows: rows,
    summary: summary
  };
}

// Build only the datasets required by the selected report. The previous generic
// context loaded every KT_PT/repair/master sheet even for vessel productivity.
function KTPT_reportContext_(params) {
  const range = KTPT_reportBuildRange_(params || {});
  const type = String(params && params.Report_Type || '').trim().toUpperCase();
  const needsTau = type !== KTPT_REPORT_TYPES.PT_KHONG_BO_TRI;
  const needsAllocations = type !== KTPT_REPORT_TYPES.NANG_SUAT_KHAI_THAC;
  const needsEquipment = type === KTPT_REPORT_TYPES.DAP_UNG_KHAI_THAC || type === KTPT_REPORT_TYPES.PT_KHONG_BO_TRI;
  const needsRepairs = type !== KTPT_REPORT_TYPES.NANG_SUAT_KHAI_THAC;
  const needsDamage = type === KTPT_REPORT_TYPES.SC_PT_LAM_TAU || type === KTPT_REPORT_TYPES.PT_KHONG_BO_TRI;
  const allTauRows = needsTau ? KTPT_reportReadRows_(SHEET_NAMES.KH_TAU, range.start, range.end, 'Ma_CC') : [];
  const tauMap = {};
  allTauRows.forEach(function(row) { const id = String(row.Ma_CC || '').replace(/^'/, '').trim(); if (id) tauMap[id] = row; });
  const allAllocations = needsAllocations ? KTPT_reportReadRows_(SHEET_NAMES.BO_TRI_PT, range.start, range.end, 'Ma_BT').filter(function(row) {
    return String(row.Trang_Thai_Dong || 'HIEU_LUC').trim() !== 'HUY' && KTPT_reportRangesOverlap_(row.TG_BD, row.TG_KT, range.start, range.end);
  }) : [];
  const vesselFilters = KTPT_reportFilterList_(params && params.Ten_Tau);
  const vesselCallFilters = KTPT_reportFilterList_(params && params.Ma_CC);
  const groupFilters = KTPT_reportFilterList_(params && params.Nhom_PT);
  const maPtFilter = String(params && params.Ma_PT || '').trim();
  const typeFilter = String(params && params.Loai_Bo_Tri || '').trim().toUpperCase();
  const allocations = allAllocations.filter(function(row) {
    if (typeFilter && String(row.Loai_Bo_Tri || '').trim().toUpperCase() !== typeFilter) return false;
    if (!KTPT_reportMatchesFilter_(row.Nhom_PT, groupFilters)) return false;
    if (maPtFilter && KTPT_reportMaPtList_(row.Ma_PT).indexOf(maPtFilter) === -1) return false;
    const maCc=String(row.Ma_CC||'').replace(/^'/,'').trim();
    return KTPT_reportMatchesFilter_(maCc,vesselCallFilters)&&KTPT_reportMatchesFilter_((tauMap[maCc]||{}).Ten_Tau,vesselFilters);
  });
  const equipment = needsEquipment ? KTPT_getCachedRowsSafe_(SHEET_NAMES.DM_PT).filter(KTPT_reportIsAssignableEquipment_) : [];
  const equipmentMap = {};
  equipment.forEach(function(row) { const id = String(row.Ma_PT || '').replace(/^'/, '').trim(); if (id) equipmentMap[id] = row; });
  const repairs = needsRepairs ? KTPT_reportReadRows_(SHEET_NAMES.NK_SC, range.start, range.end, 'Ma_NK').filter(function(row) {
    const repairRange = KTPT_reportRepairRange_(row, range.end);
    return repairRange && KTPT_reportRangesOverlap_(repairRange[0], repairRange[1], range.start, range.end);
  }) : [];
  const damageMap = {};
  if (needsDamage) KTPT_getCachedRowsSafe_(SHEET_NAMES.DM_HU_HONG).forEach(function(row) { const id = String(row.Ma_HH || '').trim(); if (id) damageMap[id] = row; });
  return {
    params: params || {}, start: range.start, end: range.end,
    tauRows: allTauRows.filter(function(row) { return KTPT_reportRangesOverlap_(KTPT_getTauTgCc_(row),KTPT_getTauTgRc_(row),range.start,range.end)&&KTPT_reportMatchesFilter_(String(row.Ma_CC||'').replace(/^'/,'').trim(),vesselCallFilters)&&KTPT_reportMatchesFilter_(row.Ten_Tau,vesselFilters); }),
    tauMap: tauMap, allAllocations: allAllocations, allocations: allocations,
    equipment: equipment, equipmentMap: equipmentMap, repairs: repairs, damageMap: damageMap,
    groupConfig: type === KTPT_REPORT_TYPES.DAP_UNG_KHAI_THAC && typeof KTPT_getNhomPtKtConfigMap === 'function' ? KTPT_getNhomPtKtConfigMap() : {},
    groupFilters: groupFilters, groupFilter: groupFilters.length === 1 ? groupFilters[0] : '',
    maPtFilter: maPtFilter, vesselFilters: vesselFilters, vesselFilter: vesselFilters.length === 1 ? vesselFilters[0] : '', vesselCallFilters:vesselCallFilters
  };
}

function KTPT_reportSanitizeParams_(type, params) {
  const source=params||{},clean={Report_Type:type,Tu_Ngay:source.Tu_Ngay,Den_Ngay:source.Den_Ngay,Loai_Bo_Tri:'TAU'};
  const vessel=type===KTPT_REPORT_TYPES.DAP_UNG_KHAI_THAC||type===KTPT_REPORT_TYPES.SC_PT_LAM_TAU||type===KTPT_REPORT_TYPES.NANG_SUAT_KHAI_THAC, group=type!==KTPT_REPORT_TYPES.NANG_SUAT_KHAI_THAC, equipment=type===KTPT_REPORT_TYPES.SC_PT_LAM_TAU||type===KTPT_REPORT_TYPES.PT_KHONG_BO_TRI;
  if(vessel&&source.Ma_CC)clean.Ma_CC=Array.isArray(source.Ma_CC)?source.Ma_CC.slice():source.Ma_CC;
  else if(vessel&&source.Ten_Tau)clean.Ten_Tau=Array.isArray(source.Ten_Tau)?source.Ten_Tau.slice():source.Ten_Tau;
  if(group&&source.Nhom_PT)clean.Nhom_PT=Array.isArray(source.Nhom_PT)?source.Nhom_PT.slice():source.Nhom_PT;
  if(equipment&&source.Ma_PT){if(KTPT_reportFilterList_(clean.Nhom_PT).length!==1)throw new Error('Chỉ được lọc Mã PT khi chọn đúng một Nhóm PT.');clean.Ma_PT=String(source.Ma_PT).trim()}
  return clean;
}
function KTPT_reportTypeName_(type){const n={};n[KTPT_REPORT_TYPES.DAP_UNG_KHAI_THAC]='Đáp ứng nhu cầu';n[KTPT_REPORT_TYPES.SC_PT_LAM_TAU]='Sửa chữa PT khi làm tàu';n[KTPT_REPORT_TYPES.PT_KHONG_BO_TRI]='Phương tiện không bố trí vào tàu';n[KTPT_REPORT_TYPES.NANG_SUAT_KHAI_THAC]='Năng suất khai thác tàu';return n[type]||type}
function KTPT_getReportData(params) {
  const startedAt = Date.now();
  const type=String(params&&params.Report_Type||'').trim().toUpperCase();
  if(!Object.keys(KTPT_REPORT_TYPES).some(function(k){return KTPT_REPORT_TYPES[k]===type}))throw new Error('Hãy chọn loại báo cáo hợp lệ.');
  const clean=KTPT_reportSanitizeParams_(type,params),context=KTPT_reportContext_(clean);let result;
  if(type===KTPT_REPORT_TYPES.DAP_UNG_KHAI_THAC)result=KTPT_reportDemand_(context);else if(type===KTPT_REPORT_TYPES.SC_PT_LAM_TAU)result=KTPT_reportRepairImpact_(context);else if(type===KTPT_REPORT_TYPES.PT_KHONG_BO_TRI)result=KTPT_reportEquipmentNotAllocated_(context);else result=KTPT_reportProductivity_(context);
  const conditions=[],v=Array.isArray(clean.Ten_Tau)?clean.Ten_Tau:(clean.Ten_Tau?[clean.Ten_Tau]:[]),calls=Array.isArray(clean.Ma_CC)?clean.Ma_CC:(clean.Ma_CC?[clean.Ma_CC]:[]),g=Array.isArray(clean.Nhom_PT)?clean.Nhom_PT:(clean.Nhom_PT?[clean.Nhom_PT]:[]);
  if(calls.length)conditions.push('Lượt tàu: '+calls.map(function(id){const tau=context.tauMap[id]||{},arrival=KTPT_reportClientDate_(KTPT_getTauTgCc_(tau));return (tau.Ten_Tau?tau.Ten_Tau+' - ':'')+(arrival?arrival+' - ':'')+id}).join(', '));else if(v.length)conditions.push('Tên tàu: '+v.join(', '));if(g.length)conditions.push('Nhóm PT: '+g.join(', '));if(clean.Ma_PT)conditions.push('Mã PT: '+clean.Ma_PT);
  result.success=true;result.serverVersion=KTPT_REPORT_VERSION;result.reportType=type;result.generatedAt=new Date().toISOString();result.loadMs=Date.now()-startedAt;result.meta={reportName:KTPT_reportTypeName_(type),from:KTPT_reportClientDate_(context.start),to:KTPT_reportClientDate_(context.end),filterSummary:conditions.length?conditions.join('; '):'Tất cả',rowCount:result.rows.length,note:type===KTPT_REPORT_TYPES.NANG_SUAT_KHAI_THAC?'Năng suất gồm 6 chỉ tiêu: theo CC-RC và cont đầu-cuối; mỗi khoảng có không trừ chờ, trừ hỏng PT và trừ toàn bộ chờ. Sản lượng container dùng CONT (moves).':'Báo cáo tính theo khoảng hiệu lực và bỏ các dòng HỦY.'};return result;
}

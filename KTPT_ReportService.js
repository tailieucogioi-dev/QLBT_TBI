// ====================================================================
// KTPT_ReportService.js - Bao cao khai thac va bo tri phuong tien
// ====================================================================

const KTPT_REPORT_VERSION = 'KTPT_REPORT_V1_4_20260812';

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
      waitingTimeImportPreview: true,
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
    vessels = KTPT_reportReadRows_(SHEET_NAMES.KH_TAU, range.start, range.end, 'Ma_CC').filter(function(row) { return KTPT_reportRangesOverlap_(row.TG_CC, row.TG_RC, range.start, range.end); }).map(function(row) { return String(row.Ten_Tau || '').trim(); }).filter(function(name) { const key = KTPT_reportNormalize_(name); if (!key || seen[key]) return false; seen[key] = true; return true; }).sort(function(a, b) { return a.localeCompare(b, 'vi'); });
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
  const date = value instanceof Date ? value : new Date(Number(value));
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
        Tinh_Trang_Dap_Ung: difference >= 0 ? 'ĐỦ' : 'THIẾU'
      });
    });
  }

  rows = KTPT_reportMergeAdjacent_(rows, [
    'Kieu_Chiem_Dung', 'Tong_PT_Hien_Co', 'Nhu_Cau_Khai_Thac', 'So_PT_Phan_Cong',
    'So_PT_Phan_Cong_Kha_Dung', 'So_PT_Dang_Sua_Chua', 'So_PT_Bo_Tri_Bai_Khac',
    'So_PT_Co_The_Huy_Dong', 'Chenh_Lech_So_Voi_Nhu_Cau', 'Tinh_Trang_Dap_Ung'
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
      { key: 'Tinh_Trang_Dap_Ung', label: 'Tình trạng', type: 'status' }
    ],
    rows: rows,
    summary: [
      { label: 'Khoảng đánh giá', value: rows.length, tone: 'info' },
      { label: 'Khoảng thiếu PT', value: shortageRows.length, tone: shortageRows.length ? 'danger' : 'success' },
      { label: 'Nhóm PT', value: groupNames.length, tone: 'warning' }
    ]
  };
}

function KTPT_reportRepairImpact_(context) {
  const rows = [];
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
        const tauStart = parseDateSafe(tau.TG_CC).getTime();
        const tauEnd = parseDateSafe(tau.TG_RC).getTime();
        rows.push({
          Ma_CC: String(allocation.Ma_CC || '').replace(/^'/, '').trim(),
          Ten_Tau: tau.Ten_Tau || '',
          Cau_Cang: tau.Cau_Cang || '',
          Loai_Hang_Hoa: tau.Loai_Hang_Hoa || '',
          Ma_BT: String(allocation.Ma_BT || '').replace(/^'/, '').trim(),
          Ma_PT: code,
          Nhom_PT: allocation.Nhom_PT || '',
          Ma_NK: repair.Ma_NK || '',
          Ma_HH: repair.Ma_HH_Ref || '',
          Nhom_HH: damage.Nhom_HH || '',
          TGBD_SC: KTPT_reportClientDate_(repairRange[0]),
          TGHT_SC: repair.Ngay_Gio_HT ? KTPT_reportClientDate_(repairRange[1]) : '',
          SC_Phat_Sinh_Khi_Lam_Tau: !isNaN(tauStart) && !isNaN(tauEnd) && repairStart >= tauStart && repairStart <= tauEnd ? 'CÓ' : 'KHÔNG',
          TG_SC_Anh_Huong_Gio: Number(repairHours.toFixed(2)),
          Ty_Le_Anh_Huong: durationHours > 0 ? Number((repairHours * 100 / durationHours).toFixed(2)) : 0
        });
      });
    });
  });
  const uniquePt = {};
  const uniqueTau = {};
  rows.forEach(function(row) { uniquePt[row.Ma_PT] = true; uniqueTau[row.Ma_CC] = true; });
  return {
    columns: [
      { key: 'Ma_CC', label: 'Mã cập cầu', type: 'code' },
      { key: 'Ten_Tau', label: 'Tên tàu' },
      { key: 'Cau_Cang', label: 'Cầu cảng' },
      { key: 'Ma_PT', label: 'Mã PT', type: 'code' },
      { key: 'Nhom_PT', label: 'Nhóm PT' },
      { key: 'Ma_NK', label: 'Mã sửa chữa', type: 'code' },
      { key: 'Ma_HH', label: 'Mã hư hỏng' },
      { key: 'Nhom_HH', label: 'Nhóm hư hỏng' },
      { key: 'TGBD_SC', label: 'Bắt đầu sửa chữa', type: 'datetime' },
      { key: 'TGHT_SC', label: 'Hoàn thành sửa chữa', type: 'datetime' },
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
    rows.push({Ma_PT:code,Nhom_PT:pt.Nhom_PT||'',Trang_Thai:status,Tu_Thoi_Diem:start===null?'':KTPT_reportClientDate_(start),Den_Thoi_Diem:end===null?'':KTPT_reportClientDate_(end),Ghi_Chu:note});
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
      return KTPT_reportNormalize_(plan.Ten_Tau) === KTPT_reportNormalize_(row.vesselName) && KTPT_reportTime_(plan.TG_CC) === row.arrival.getTime();
    }) : [];
    if (row.arrival && matches.length === 0) row.errors.push('Không khớp lần tàu cập cầu trong KH_Tau');
    if (matches.length > 1) row.errors.push('Khớp nhiều dòng KH_Tau; cần rà soát dữ liệu nguồn');
    const plan = matches.length === 1 ? matches[0] : null;
    if (plan && row.departure && Math.abs(KTPT_reportTime_(plan.TG_RC) - row.departure.getTime()) >= 60000) row.errors.push('TG rời trong tệp khác KH_Tau (chỉ dùng để rà soát)');
    if (plan && isFinite(row.waitingHours)) {
      const totalHours = (KTPT_reportTime_(plan.TG_RC) - KTPT_reportTime_(plan.TG_CC)) / 3600000;
      if (totalHours <= 0 || row.waitingHours >= totalHours) row.errors.push('Tổng giờ chờ phải nhỏ hơn toàn bộ thời gian cập/rời');
    }
    return {
      Dong: row.rowNumber,
      Ma_CC: plan ? String(plan.Ma_CC || '') : '',
      Ten_Tau: row.vesselName,
      TG_CC: row.arrival ? row.arrival.toISOString() : '',
      TG_RC_File: row.departure ? row.departure.toISOString() : '',
      TG_RC_He_Thong: plan && plan.TG_RC ? new Date(KTPT_reportTime_(plan.TG_RC)).toISOString() : '',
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
    const start = KTPT_reportTime_(tau.TG_CC), end = KTPT_reportTime_(tau.TG_RC);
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
    const tauStart = KTPT_reportTime_(tau.TG_CC), tauEnd = KTPT_reportTime_(tau.TG_RC);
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
    const quantity = Number(tau.SL_XD || 0);
    return {
      Ma_CC: tauId,
      Ten_Tau: tau.Ten_Tau || '',
      Cau_Cang: tau.Cau_Cang || '',
      Loai_Hang_Hoa: tau.Loai_Hang_Hoa || '',
      TG_CC: KTPT_reportClientDate_(tauStart),
      TG_RC: KTPT_reportClientDate_(tauEnd),
      SL_XD: quantity,
      Don_Vi_SL: tau.Don_Vi_SL || '',
      Gio_Khai_Thac_Tau: Number(vesselHours.toFixed(2)),
      Nang_Suat_Tau: vesselHours > 0 ? Number((quantity / vesselHours).toFixed(2)) : 0,
      Nguon_Thoi_Gian: 'TG_RC - TG_CC; chưa có dữ liệu thời gian chờ độc lập',
      So_Nhom_PT: Object.keys(groups).length,
      So_PT: Object.keys(intervalsByPt).length,
      Tong_PT_Gio: Number(equipmentHours.toFixed(2)),
      TG_SC_Anh_Huong_Gio: Number(repairHours.toFixed(2))
    };
  });
  const quantityByUnit = {};
  rows.forEach(function(row) { const unit = String(row.Don_Vi_SL || 'KHÁC').toUpperCase(); quantityByUnit[unit] = (quantityByUnit[unit] || 0) + Number(row.SL_XD || 0); });
  const summary = [
    { label: 'Lần cập tàu', value: rows.length, tone: 'info' },
    { label: 'Tổng giờ khai thác', value: Number(rows.reduce(function(sum,row){return sum + row.Gio_Khai_Thac_Tau;},0).toFixed(2)), tone: 'success' },
    { label: 'Tổng PT-giờ', value: Number(rows.reduce(function(sum,row){return sum + row.Tong_PT_Gio;},0).toFixed(2)), tone: 'warning' }
  ];
  Object.keys(quantityByUnit).sort().forEach(function(unit) { summary.push({ label: 'Sản lượng ' + unit, value: Number(quantityByUnit[unit].toFixed(2)), tone: unit === 'TEU' ? 'info' : 'warning' }); });
  return {
    columns: [
      { key: 'Ma_CC', label: 'Mã cập cầu', type: 'code' },
      { key: 'Ten_Tau', label: 'Tên tàu' },
      { key: 'Cau_Cang', label: 'Cầu cảng' },
      { key: 'Loai_Hang_Hoa', label: 'Loại hàng' },
      { key: 'TG_CC', label: 'TG cập', type: 'datetime' },
      { key: 'TG_RC', label: 'TG rời', type: 'datetime' },
      { key: 'SL_XD', label: 'SL_XD toàn tàu' },
      { key: 'Don_Vi_SL', label: 'Đơn vị' },
      { key: 'Gio_Khai_Thac_Tau', label: 'Giờ khai thác tàu' },
      { key: 'Nang_Suat_Tau', label: 'Năng suất toàn tàu' },
      { key: 'Nguon_Thoi_Gian', label: 'Nguồn thời gian' },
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
  const needsDamage = type === KTPT_REPORT_TYPES.SC_PT_LAM_TAU;
  const allTauRows = needsTau ? KTPT_reportReadRows_(SHEET_NAMES.KH_TAU, range.start, range.end, 'Ma_CC') : [];
  const tauMap = {};
  allTauRows.forEach(function(row) { const id = String(row.Ma_CC || '').replace(/^'/, '').trim(); if (id) tauMap[id] = row; });
  const allAllocations = needsAllocations ? KTPT_reportReadRows_(SHEET_NAMES.BO_TRI_PT, range.start, range.end, 'Ma_BT').filter(function(row) {
    return String(row.Trang_Thai_Dong || 'HIEU_LUC').trim() !== 'HUY' && KTPT_reportRangesOverlap_(row.TG_BD, row.TG_KT, range.start, range.end);
  }) : [];
  const vesselFilters = KTPT_reportFilterList_(params && params.Ten_Tau);
  const groupFilters = KTPT_reportFilterList_(params && params.Nhom_PT);
  const maPtFilter = String(params && params.Ma_PT || '').trim();
  const typeFilter = String(params && params.Loai_Bo_Tri || '').trim().toUpperCase();
  const allocations = allAllocations.filter(function(row) {
    if (typeFilter && String(row.Loai_Bo_Tri || '').trim().toUpperCase() !== typeFilter) return false;
    if (!KTPT_reportMatchesFilter_(row.Nhom_PT, groupFilters)) return false;
    if (maPtFilter && KTPT_reportMaPtList_(row.Ma_PT).indexOf(maPtFilter) === -1) return false;
    return KTPT_reportMatchesFilter_((tauMap[String(row.Ma_CC || '').replace(/^'/, '').trim()] || {}).Ten_Tau, vesselFilters);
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
    tauRows: allTauRows.filter(function(row) { return KTPT_reportRangesOverlap_(row.TG_CC, row.TG_RC, range.start, range.end) && KTPT_reportMatchesFilter_(row.Ten_Tau, vesselFilters); }),
    tauMap: tauMap, allAllocations: allAllocations, allocations: allocations,
    equipment: equipment, equipmentMap: equipmentMap, repairs: repairs, damageMap: damageMap,
    groupConfig: type === KTPT_REPORT_TYPES.DAP_UNG_KHAI_THAC && typeof KTPT_getNhomPtKtConfigMap === 'function' ? KTPT_getNhomPtKtConfigMap() : {},
    groupFilters: groupFilters, groupFilter: groupFilters.length === 1 ? groupFilters[0] : '',
    maPtFilter: maPtFilter, vesselFilters: vesselFilters, vesselFilter: vesselFilters.length === 1 ? vesselFilters[0] : ''
  };
}

function KTPT_reportSanitizeParams_(type, params) {
  const source=params||{},clean={Report_Type:type,Tu_Ngay:source.Tu_Ngay,Den_Ngay:source.Den_Ngay,Loai_Bo_Tri:'TAU'};
  const vessel=type===KTPT_REPORT_TYPES.DAP_UNG_KHAI_THAC||type===KTPT_REPORT_TYPES.SC_PT_LAM_TAU||type===KTPT_REPORT_TYPES.NANG_SUAT_KHAI_THAC, group=type!==KTPT_REPORT_TYPES.NANG_SUAT_KHAI_THAC, equipment=type===KTPT_REPORT_TYPES.SC_PT_LAM_TAU||type===KTPT_REPORT_TYPES.PT_KHONG_BO_TRI;
  if(vessel&&source.Ten_Tau)clean.Ten_Tau=Array.isArray(source.Ten_Tau)?source.Ten_Tau.slice():source.Ten_Tau;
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
  const conditions=[],v=Array.isArray(clean.Ten_Tau)?clean.Ten_Tau:(clean.Ten_Tau?[clean.Ten_Tau]:[]),g=Array.isArray(clean.Nhom_PT)?clean.Nhom_PT:(clean.Nhom_PT?[clean.Nhom_PT]:[]);
  if(v.length)conditions.push('Tên tàu: '+v.join(', '));if(g.length)conditions.push('Nhóm PT: '+g.join(', '));if(clean.Ma_PT)conditions.push('Mã PT: '+clean.Ma_PT);
  result.success=true;result.serverVersion=KTPT_REPORT_VERSION;result.reportType=type;result.generatedAt=new Date().toISOString();result.loadMs=Date.now()-startedAt;result.meta={reportName:KTPT_reportTypeName_(type),from:KTPT_reportClientDate_(context.start),to:KTPT_reportClientDate_(context.end),filterSummary:conditions.length?conditions.join('; '):'Tất cả',rowCount:result.rows.length,note:type===KTPT_REPORT_TYPES.NANG_SUAT_KHAI_THAC?'Năng suất tính một dòng cho toàn bộ lần cập: SL_XD / (TG_RC - TG_CC). Không tự suy đoán thời gian chờ; TAN và TEU không cộng chung.':'Báo cáo tính theo khoảng hiệu lực và bỏ các dòng HỦY.'};return result;
}

/**
 * Reports service - tách từ Code.gs
 * Nguyên tắc: giữ nguyên logic và nguyên văn thông báo/cảnh báo/báo lổi.
 */
const OPERATOR_STATUS_CACHE_VERSION = 'v1_20260404';
const OPERATOR_STATUS_CACHE_TTL_SECONDS = 90;
const REPORT_VERBOSE_LOG = false;

function reportLog_(message) {
  if (REPORT_VERBOSE_LOG) Logger.log(message);
}

function buildReportDateRange_(startDateString, endDateString, parser) {
  var parse = (typeof parser === 'function') ? parser : function(v) { return new Date(v); };
  var startDate = parse(startDateString);
  var endDate = parse(endDateString);
  if (startDate && !isNaN(startDate.getTime())) {
    startDate.setHours(0, 0, 0, 0);
  }
  if (endDate && !isNaN(endDate.getTime())) {
    endDate.setHours(23, 59, 59, 999);
  }
  return {
    startDate: startDate,
    endDate: endDate,
    startMs: startDate ? startDate.getTime() : NaN,
    endMs: endDate ? endDate.getTime() : NaN
  };
}

function isWithinReportDateRange_(dateValue, range, parser) {
  if (!range || !dateValue) return false;
  var parse = (typeof parser === 'function') ? parser : function(v) { return new Date(v); };
  var d = parse(dateValue);
  var ms = d ? d.getTime() : NaN;
  if (isNaN(ms)) return false;
  return ms >= range.startMs && ms <= range.endMs;
}

// Hình chiếu dữ liệu dùng chung cho các báo cáo còn lại.
// Các mảng này chỉ giới hạn cột đọc; không thay đổi bản ghi,
// phạm vi ngày, thứ tự khử trùng hay công thức tính.
const BREAKDOWN_REPORT_REPAIR_COLUMNS_ = Object.freeze([
  'Ma_NK', 'Ma_PT_Ref', 'Ma_HH_Ref', 'Loai_SC', 'Ngay_Gio_BD', 'Ngay_Gio_HT',
  'Trang_Thai', 'Ngay_KH_KT_SC_BD', 'HD_Truoc_SC', 'Mo_Ta_HH'
]);
const PLANNED_REPORT_REPAIR_COLUMNS_ = Object.freeze(
  ['Ma_NK', 'Ma_PT_Ref', 'Ma_HH_Ref', 'Loai_SC', 'Ngay_Gio_BD', 'Ngay_Gio_HT', 'Ngay_KH_KT_SC_BD', 'Ngay_KH_BD_SC']
);
const RECURRENT_REPORT_REPAIR_COLUMNS_ = Object.freeze(
  BREAKDOWN_REPORT_REPAIR_COLUMNS_.concat(['Ket_Qua_SC'])
);
const REPORT_EXTENSION_COLUMNS_ = Object.freeze([
  'Ma_LSGH', 'Ma_NK_Ref', 'Ngay_Gio_Ghi_Nhan', 'Ngay_KT_Cu', 'Ngay_KT_Moi',
  'Lan_Gia_Han_Thu', 'Ly_Do_GH'
]);
const AUDIT_REPORT_COLUMNS_ = Object.freeze([
  'Ma_NV_Ref', 'Vai_Tro', 'Ngay_Gio_IN', 'Ngay_Gio_OUT',
  'Sheet_Bi_Anh_Huong', 'Chi_Tiet'
]);
const HOUR_REPORT_DETAIL_COLUMNS_ = Object.freeze([
  'Ma_LSGH', 'Ma_PT_Ref', 'Ngay_Ghi_Nhan', 'Chi_So_Moi', 'Chi_So_Cu',
  'Loai_Ghi_Nhan', 'Ghi_Chu'
]);

function reportRepairToken_(value) {
  return String(value || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .replace(/[đĐ]/g, 'd').toLowerCase().replace(/[^a-z0-9]/g, '');
}

function reportRepairCategory_(value) {
  const token = reportRepairToken_(value);
  if (token.includes('kehoach') || token === 'suachuacokh') return 'KH';
  if (token.startsWith('dotxuat')) return 'DX';
  if (token.startsWith('chudong')) return 'CD';
  return 'OTHER';
}

function getBreakdownReportData(startDateString, endDateString, filterLevel, filterValue, returnFormattedDates = false, preLoadedData = null, options = null) {
  const reportSession = requireAuthenticatedSession_([ROLE_MANAGER, ROLE_OPERATOR]);
  options = options || {};
  const skipResultCache = options.skipResultCache === true;
  const dateRange = buildReportDateRange_(startDateString, endDateString, parseDateSafe);
  const todayEnd = new Date();
  todayEnd.setHours(23, 59, 59, 999);
  if (isNaN(dateRange.startMs) || isNaN(dateRange.endMs) || dateRange.startMs > dateRange.endMs) {
    throw new Error('Khoảng thời gian báo cáo không hợp lệ.');
  }
  if (dateRange.endMs > todayEnd.getTime()) {
    throw new Error('Ngày báo cáo không được lớn hơn ngày hiện tại.');
  }
  if (['ALL', 'GROUP', 'INDIVIDUAL'].indexOf(String(filterLevel || '')) === -1) {
    throw new Error('Phạm vi lọc phương tiện không hợp lệ.');
  }
  if ((filterLevel === 'GROUP' || filterLevel === 'INDIVIDUAL') && !String(filterValue || '').trim()) {
    throw new Error('Vui lòng chọn đầy đủ phạm vi phương tiện.');
  }
  if (reportSession.role === ROLE_OPERATOR) {
    const operatorTempMaPt = String(options.operatorTempMaPt || '').trim() || null;
    options = Object.assign({}, options, {
      allowedMaPts: typeof getAssignedMaPtsForUser_ === 'function'
        ? getAssignedMaPtsForUser_(reportSession.maNv, true, operatorTempMaPt)
        : new Set()
    });
  }
  const breakdownCacheEntry = skipResultCache ? null : tryGetReportResultCache_(
      'getBreakdownReportData',
      {
        startDateString: startDateString,
        endDateString: endDateString,
        filterLevel: filterLevel,
        filterValue: filterValue,
        returnFormattedDates: returnFormattedDates,
        calculationVersion: 'BREAKDOWN_TIME_VALIDATION_V4_HD_BEFORE_AND_CARD_EXPORT',
        allowedMaPts: (options && options.allowedMaPts) ? Array.from(options.allowedMaPts).map(v => String(v)).sort() : []
      },
      [SHEET_NAMES.NK_SC, SHEET_NAMES.LS_GH, SHEET_NAMES.DM_PT]
    );
  if (breakdownCacheEntry && breakdownCacheEntry.hit) return breakdownCacheEntry.value;
  const finalizeBreakdownResult = value => skipResultCache
      ? value
      : saveReportResultCache_(breakdownCacheEntry, value);
  // TỐI ƯU: Nếu đã nạp sẵn dữ liệu (từ Dashboard), dùng luôn để tránh gọi lại getCombinedDataByRange
  const nkScData = (preLoadedData && preLoadedData.nkScData) ? preLoadedData.nkScData : getCombinedDataByRange_(
      SHEET_NAMES.NK_SC,
      startDateString,
      endDateString,
      'Ngay_Gio_BD',
      BREAKDOWN_REPORT_REPAIR_COLUMNS_
  );
  const lsGhData = (preLoadedData && preLoadedData.lsGhData) ? preLoadedData.lsGhData : getCombinedDataByRange_(
      SHEET_NAMES.LS_GH,
      startDateString,
      endDateString,
      'Ngay_Gio_Ghi_Nhan',
      REPORT_EXTENSION_COLUMNS_
  );
  if (nkScData.length === 0) return finalizeBreakdownResult({ details: [], summary: { totalSC: 0, countDX: 0, hoursDX: '0.00 giờ', countCD: 0, hoursCD: '0.00 giờ', countKH: 0, hoursKH: '0.00 giờ', countOther: 0, hoursOther: '0.00 giờ', inProgressCount: 0, invalidTimeCount: 0 } });

  const reportData = [];
  // FIX: Dùng parseDateSafe thay new Date() để nhất quán với getCombinedDataByRange.
  // new Date("2025-07-01") = UTC midnight = 07:00 giờ VN (UTC+7) → bỏ sót bản ghi
  // 00:00→06:59 ngày đầu tiên (đã được getCombinedDataByRange lấy đúng nhưng bị loại sai).
  const now = new Date();
  const QUICK_EDIT_24H_MS = 24 * 60 * 60 * 1000;
  const isDxOrCdQuickEditType = (loaiSc) => {
    const token = reportRepairToken_(loaiSc);
    const isPlanned = token.includes('kehoach');
    const isDx = token.includes('dotxuat');
    const isCd = token.includes('chudong');
    return !isPlanned && (isDx || isCd);
  };
  let monitorQuickEditableCount = 0;

  const lsGhMap = {};
  lsGhData.forEach(ls => {
      const ghiNhanDate = parseDateSafe(ls.Ngay_Gio_Ghi_Nhan); // FIX: parseDateSafe, nhất quán
      if (!lsGhMap[String(ls.Ma_NK_Ref).trim()] || ghiNhanDate > parseDateSafe(lsGhMap[String(ls.Ma_NK_Ref).trim()].Ngay_Gio_Ghi_Nhan)) {
          lsGhMap[String(ls.Ma_NK_Ref).trim()] = {
              Ngay_KT_Moi: ls.Ngay_KT_Moi,
              Ngay_Gio_Ghi_Nhan: ls.Ngay_Gio_Ghi_Nhan
          };
      }
  });
  
  const allPhuongTien = getCachedSheetData_(SHEET_NAMES.DM_PT);
  const ptMap = {}; 
  allPhuongTien.forEach(pt => ptMap[String(pt.Ma_PT).trim()] = { tenPt: String(pt.Ten_PT).trim(), nhomPt: String(pt.Nhom_PT).trim() });
  // THAY ĐỔI CỐT LÕI: LỌC DỮ LIỆU ĐẦU VÀO (SERVER-SIDE FILTERING)
  let filteredNkScData = nkScData;
  const fValue = String(filterValue || '').trim();
  
  const allowedMaPts = options && options.allowedMaPts ? new Set(Array.from(options.allowedMaPts)) : null;
  if (allowedMaPts) {
      filteredNkScData = filteredNkScData.filter(nk => allowedMaPts.has(String(nk.Ma_PT_Ref).trim()));
  }

  if (filterLevel === 'GROUP' && fValue) {
      filteredNkScData = nkScData.filter(nk => {
          const maPt = String(nk.Ma_PT_Ref).trim();
          const info = ptMap[maPt];
          return info && String(info.nhomPt) === fValue;
      });
  } else if (filterLevel === 'INDIVIDUAL' && fValue) {
      filteredNkScData = nkScData.filter(nk => String(nk.Ma_PT_Ref).trim() === fValue);
  }
  if (allowedMaPts) {
      filteredNkScData = filteredNkScData.filter(nk => allowedMaPts.has(String(nk.Ma_PT_Ref).trim()));
  }

  // THAY ĐỔI CỐT LÕI 5: KHỞI TẠO BIẾN TÓM TẮT
  let summary = {
      totalSC: 0,
      countDX: 0,
      totalHoursDX: 0, // Tổng giờ (thô)
      countCD: 0,
      totalHoursCD: 0, // Tổng giờ (thô)
      countKH: 0,
      totalHoursKH: 0,  // Tổng giờ (thô)
      countOther: 0,
      totalHoursOther: 0,
      inProgressCount: 0,
      invalidTimeCount: 0
  }; 
  // Hàm tiện ích định dạng giờ
  const formatHours = (hours) => {
      const days = Math.floor(hours / 24);
      const remainingHours = (hours % 24).toFixed(2);
      return days > 0 ? `${days} ngày ${remainingHours} giờ` : `${remainingHours} giờ`;
  };
  const formatDateForReport = (val) => {
      if (!val) return val;
      const d = parseDateSafe(val);
      if (isNaN(d.getTime())) return val;
      return Utilities.formatDate(d, Session.getScriptTimeZone(), "dd/MM/yyyy HH:mm:ss");
  };

  for (const row of filteredNkScData) {
    const bdDate = parseDateSafe(row.Ngay_Gio_BD); // SỬ DỤNG parseDateSafe
    const htDate = row.Ngay_Gio_HT && row.Ngay_Gio_HT !== 'Đang sửa chữa' ? parseDateSafe(row.Ngay_Gio_HT) : null;
    const loaiSC = String(row.Loai_SC).trim();
    const repairCategory = reportRepairCategory_(loaiSC);
    const trangThai = String(row.Trang_Thai).trim();

    if (isWithinReportDateRange_(bdDate, dateRange, parseDateSafe)) {
      let durationHours = null;
      let durationDisplay = '';
      let durationState = 'IN_PROGRESS';
      let expectedCompletionDate = '';
      // 1. 1. Tính Tổng thời gian Dừng máy (timeDiffMs)
      const statusToken = reportRepairToken_(trangThai);
      const isClosedRepair = statusToken === 'hoanthanh' || statusToken === 'dachuyendoi';
      const hasValidStart = bdDate && !isNaN(bdDate.getTime());
      const hasValidEnd = htDate && !isNaN(htDate.getTime());
      if (!isClosedRepair) {
          durationState = 'IN_PROGRESS';
          durationDisplay = 'Đang sửa chữa';
          summary.inProgressCount++;
      } else if (!hasValidStart || !hasValidEnd || htDate.getTime() < bdDate.getTime()) {
          durationState = 'INVALID';
          durationDisplay = 'Dữ liệu giờ không hợp lệ';
          summary.invalidTimeCount++;
      } else {
          durationState = 'VALID';
          durationHours = (htDate.getTime() - bdDate.getTime()) / (1000 * 60 * 60);
          durationDisplay = formatHours(durationHours);
      }
      
      // THAY ĐỔI CỐT LÕI 6: CẬP NHẬT TÓM TẮT
      summary.totalSC++;
      if (repairCategory === 'DX') {
          summary.countDX++;
          if (durationState === 'VALID') summary.totalHoursDX += durationHours;
      } else if (repairCategory === 'CD') {
          summary.countCD++;
          if (durationState === 'VALID') summary.totalHoursCD += durationHours;
      } else if (repairCategory === 'KH') {
          summary.countKH++;
          if (durationState === 'VALID') summary.totalHoursKH += durationHours;
      } else {
          summary.countOther++;
          if (durationState === 'VALID') summary.totalHoursOther += durationHours;
      }
      // 3. Tính Thời gian DK HT (Chỉ cho SC Kế hoạch)
      if (repairCategory === 'KH') {
          let plannedEndDate = row.Ngay_KH_KT_SC_BD ? parseDateSafe(row.Ngay_KH_KT_SC_BD) : null;
          if (lsGhMap[String(row.Ma_NK).trim()]) {
              const lastExtension = lsGhMap[String(row.Ma_NK).trim()];
              const latestExtensionDate = parseDateSafe(lastExtension.Ngay_KT_Moi);
              if (!isNaN(latestExtensionDate.getTime())) {
                  plannedEndDate = latestExtensionDate;
              }
          }
          if (plannedEndDate && !isNaN(plannedEndDate.getTime())) {
          expectedCompletionDate = Utilities.formatDate(plannedEndDate, Session.getScriptTimeZone(), "yyyy-MM-dd'T'HH:mm:ss");
      }
    } 
    const maPt = String(row.Ma_PT_Ref).trim();
    const ptDetails = ptMap[maPt] || { tenPt: maPt, nhomPt: 'N/A' };
    // TỐI ƯU: Chỉ định dạng ngày ở đầu ra cuối cùng
    const bdDateValue = !isNaN(bdDate.getTime()) ? bdDate : null;
    const htDateValue = htDate && !isNaN(htDate.getTime()) ? htDate : null;
    const expectedCompletionValue = expectedCompletionDate ? formatDateForReport(expectedCompletionDate) : '';
      reportData.push({
        maNk: String(row.Ma_NK).trim(),
        maPt: maPt,
        maHh: String(row.Ma_HH_Ref || '').trim(),
        tenPt: ptDetails.tenPt,
        nhomPt: ptDetails.nhomPt,
        loaiSC: loaiSC,
        repairCategory: repairCategory,
        hdTruocSc: row.HD_Truoc_SC === null || row.HD_Truoc_SC === undefined ? '' : String(row.HD_Truoc_SC).trim(),
        ngayGioBD: returnFormattedDates ? formatDateForReport(bdDateValue) : (bdDateValue ? bdDateValue.getTime() : null),
        ngayGioHT: returnFormattedDates
          ? (htDateValue ? formatDateForReport(htDateValue) : (durationState === 'IN_PROGRESS' ? 'Đang sửa chữa' : 'Không hợp lệ'))
          : (htDateValue ? htDateValue.getTime() : (durationState === 'IN_PROGRESS' ? 'Đang sửa chữa' : 'Không hợp lệ')),
        thoiGianDaSua: durationDisplay,
        durationHours: durationState === 'VALID' ? durationHours : null,
        durationState: durationState,
        moTaHh: String(row.Mo_Ta_HH).trim(),
        trangThai: trangThai,
        thoiGianDKHT: returnFormattedDates ? expectedCompletionValue : (expectedCompletionDate ? new Date(expectedCompletionDate).getTime() : null),
        isQuickEditable: (() => {
          const bdDateForQuickEdit = bdDate;
          const bdAgeMs = now.getTime() - bdDateForQuickEdit.getTime();
          const isWithin24h = !isNaN(bdDateForQuickEdit.getTime()) && bdAgeMs >= 0 && bdAgeMs <= QUICK_EDIT_24H_MS;
          const statusToken = reportRepairToken_(trangThai);
          const isRepairing = statusToken === 'dangsuachua' || (typeof isNkRepairingStatus_ === 'function' && isNkRepairingStatus_(trangThai));
          const isCompleted = statusToken === 'hoanthanh' || (typeof isNkCompletedStatus_ === 'function' && isNkCompletedStatus_(trangThai));
          const allowedType = isDxOrCdQuickEditType(loaiSC);
          const isEditable = allowedType && (isRepairing || isCompleted) && isWithin24h;
          if (isEditable) monitorQuickEditableCount++;
          return isEditable;
        })()
      });
    }
  }
  // Sắp xếp theo Ma_NK tăng dần (YYMMDD-SSS từ ký tự thứ 3)
  reportData.sort((a, b) => compareMaNK(a.maNk, b.maNk));
  reportLog_(`MONITOR_BREAKDOWN_REPORT: totalRows=${reportData.length}, quickEditableRows=${monitorQuickEditableCount}, start=${startDateString}, end=${endDateString}`);
  reportLog_("Code.gs: getBreakdownReportData returned data.");
  return finalizeBreakdownResult({
      details: reportData,
      summary: {
          totalSC: summary.totalSC,
          countDX: summary.countDX,
          hoursDX: formatHours(summary.totalHoursDX),
          countCD: summary.countCD,
          hoursCD: formatHours(summary.totalHoursCD),
          countKH: summary.countKH,
          hoursKH: formatHours(summary.totalHoursKH),
          countOther: summary.countOther,
          hoursOther: formatHours(summary.totalHoursOther),
          inProgressCount: summary.inProgressCount,
          invalidTimeCount: summary.invalidTimeCount
      }
  });
}

/**
 * Lấy dữ liệu báo cáo hư hỏng cho người điều khiển (chỉ PT được phân công).
 * @param {string} startDateString Ngày bắt đầu.
 * @param {string} endDateString Ngày kết thúc.
 * @returns {Array<object>} Danh sách các lần hư hỏng của PT được phân công.
 */

function getOperatorBreakdownReportData(startDateString, endDateString, tempMaPt = null) {
    const operatorSession = requireAuthenticatedSession_([ROLE_OPERATOR]);
    reportLog_(`Code.gs: getOperatorBreakdownReportData - User ${operatorSession.maNv}`);
    const reportData = getBreakdownReportData(
        startDateString,
        endDateString,
        'ALL',
        '',
        false,
        null,
        { operatorTempMaPt: tempMaPt }
    );
    reportLog_(`Code.gs: getOperatorBreakdownReportData returned ${reportData.details.length} filtered data rows.`);
    return reportData.details;
}

/**
 * Lấy các phiếu sửa chữa đột xuất theo tàu trong kỳ.
 * Tên tàu được lấy từ HD_Truoc_SC; thời gian tàu cập/rời cầu chỉ là dữ liệu tạm ở giao diện.
 * @param {string} startDateString Ngày bắt đầu kỳ báo cáo.
 * @param {string} endDateString Ngày kết thúc kỳ báo cáo.
 * @returns {{vessels:Array<object>, details:Array<object>, summary:object}}
 */
function getVesselRepairReportData(startDateString, endDateString) {
  requireManagerSession_();
  const baseReport = getBreakdownReportData(
    startDateString,
    endDateString,
    'ALL',
    '',
    false,
    null,
    { skipResultCache: true }
  );
  const normalizeVesselKey = value => String(value || '')
    .trim()
    .replace(/\s+/g, ' ')
    .toLocaleLowerCase('vi-VN');
  const vesselMap = {};
  const details = (baseReport.details || [])
    .filter(row => row.repairCategory === 'DX' && String(row.hdTruocSc || '').trim())
    .map(row => {
      const vesselName = String(row.hdTruocSc || '').trim().replace(/\s+/g, ' ');
      const vesselKey = normalizeVesselKey(vesselName);
      if (!vesselMap[vesselKey]) vesselMap[vesselKey] = { key: vesselKey, name: vesselName, count: 0 };
      vesselMap[vesselKey].count++;
      return Object.assign({}, row, { vesselKey: vesselKey, vesselName: vesselMap[vesselKey].name });
    });
  details.sort((a, b) => {
    const vesselCompare = String(a.vesselName).localeCompare(String(b.vesselName), 'vi', { sensitivity: 'base' });
    if (vesselCompare !== 0) return vesselCompare;
    const startCompare = Number(a.ngayGioBD || 0) - Number(b.ngayGioBD || 0);
    return startCompare !== 0 ? startCompare : compareMaNK(a.maNk, b.maNk);
  });
  const vessels = Object.keys(vesselMap)
    .map(key => vesselMap[key])
    .sort((a, b) => a.name.localeCompare(b.name, 'vi', { sensitivity: 'base' }));
  return {
    vessels: vessels,
    details: details,
    summary: { totalRepairs: details.length, totalVessels: vessels.length }
  };
}

// --- HÀM CHỨC NĂNG 3.g: THỐNG KÊ & PHÂN TÍCH ---

/**
 * Sinh các số liệu thống kê và phân tích trong khoảng thời gian.
 * @param {string} startDateString Ngày bắt đầu (ví dụ: "2023-01-01").
 * @param {string} endDateString Ngày kết thúc.
 * @returns {object} Đối tượng chứa các số liệu thống kê.
 */
// 1. HÀM CHO BÁO CÁO TÌNH TRẠNG SC KẾ HOẠCH

const PLANNED_REPAIR_CARDS_ = [
    {key:'total', filter:'ALL', label:'Tổng số SC-KH', hint:'Tất cả phiếu SC kế hoạch có ngày bắt đầu sửa chữa trong khoảng đã chọn.'},
    {key:'onSchedule', filter:'onschedule', label:'Đúng KH', hint:'Đã hoàn thành đúng hoặc trước hạn ban đầu hoặc hạn sau gia hạn.'},
    {key:'delayed', filter:'delayed', label:'Trễ KH', hint:'Đã hoàn thành sau hạn ban đầu hoặc hạn sau gia hạn.'},
    {key:'inProgress', filter:'inprogress', label:'KH đang TH', hint:'Chưa hoàn thành và chưa quá hạn hiện hành.'},
    {key:'currentlyDelayed', filter:'currentlydelayed', label:'Đang trễ KH', hint:'Chưa hoàn thành và hôm nay đã qua hạn hiện hành.'},
    {key:'extended', filter:'extended', label:'KH có GH', hint:'Phiếu đã hoặc chưa hoàn thành, có ít nhất một lần gia hạn. Mỗi phiếu tính một lần.'},
    {key:'onScheduleExtended', filter:'onscheduleextended', label:'Đúng KH có GH', hint:'Trong nhóm Đúng KH, số phiếu đã gia hạn và hoàn thành trong hạn mới.'},
    {key:'delayedExtended', filter:'delayedextended', label:'Trễ KH có GH', hint:'Trong nhóm Trễ KH, số phiếu đã gia hạn và hoàn thành sau hạn mới.'}
];

// Hai ngày ISO đã quy về múi giờ ứng dụng. Bằng ngày đến hạn vẫn được tính đúng hạn.
function plannedRepairDaysFromDue_(dueDay, referenceDay) {
    if (!dueDay || !referenceDay) return null;
    return (Date.parse(referenceDay) - Date.parse(dueDay)) / 86400000;
}

function groupPlannedRepairExtensions_(allLsGhData, recordIds) {
    const lsGhMap = Object.create(null);
    for (const ls of allLsGhData) {
        const maNkRef = String(ls.Ma_NK_Ref).trim();
        if (!recordIds.has(maNkRef)) continue;
        if (!lsGhMap[maNkRef]) lsGhMap[maNkRef] = [];
        lsGhMap[maNkRef].push(ls);
    }
    for (const maNk in lsGhMap) {
        lsGhMap[maNk].sort((a, b) => getReportRowDateMs_(b, 'Ngay_Gio_Ghi_Nhan') - getReportRowDateMs_(a, 'Ngay_Gio_Ghi_Nhan')
            || Number(b.Lan_Gia_Han_Thu || 0) - Number(a.Lan_Gia_Han_Thu || 0));
    }
    return lsGhMap;
}

function plannedRepairTimestamp_(value, timeZone) {
    const date = parseDateSafe(value);
    return Number.isFinite(date.getTime()) ? Utilities.formatDate(date, timeZone, "yyyy-MM-dd'T'HH:mm:ss") : null;
}

function plannedRepairTiming_(record, extensions, today, timeZone) {
    const actualEnd = parseDateSafe(record.Ngay_Gio_HT);
    const due = parseDateSafe(extensions[0]?.Ngay_KT_Moi || record.Ngay_KH_KT_SC_BD);
    const dueDay = Number.isFinite(due.getTime()) ? Utilities.formatDate(due, timeZone, 'yyyy-MM-dd') : null;
    const completedAt = Number.isFinite(actualEnd.getTime()) ? Utilities.formatDate(actualEnd, timeZone, 'yyyy-MM-dd HH:mm') : null;
    const daysFromDue = plannedRepairDaysFromDue_(dueDay, completedAt ? completedAt.slice(0, 10) : today);
    return {due, actualEnd, dueDay, completedAt, daysFromDue, onTime: daysFromDue !== null && daysFromDue <= 0};
}

function plannedRepairRates_(data) {
    const completed = data.onSchedule + data.delayed;
    const rates = [
        ['delayed','Trễ theo hạn KH cuối cùng',data.delayed,completed,'phiếu KH đã hoàn thành'],
        ['delayed','Trễ KH ban đầu',data.delayed + data.onScheduleExtended,completed,'phiếu KH đã hoàn thành'],
        ['extended','KH có gia hạn',data.extended,data.total,'tất cả phiếu KH'],
        ['onSchedule','Đúng KH ban đầu',data.onSchedule - data.onScheduleExtended,completed,'phiếu KH đã hoàn thành'],
        ['onSchedule','Đúng KH có gia hạn',data.onScheduleExtended,completed,'phiếu KH đã hoàn thành']
    ];
    return rates.map(([card,label,count,total,basis]) => ({
        card,label,count,total,basis,percent:total ? Math.round(count / total * 1000) / 10 : null
    }));
}

function repairReportSources_(sheet, firstDay, lastDay) {
    const names = [sheet];
    const lastYear = Math.min(parseDateSafe(lastDay).getFullYear(), new Date().getFullYear() - 1);
    for (let year = parseDateSafe(firstDay).getFullYear(); year >= 1 && year <= lastYear; year++) names.push(sheet + '_' + year);
    return names;
}

// Cache the histories independently so opening the edit form can reuse the extension history.
// The combined reader retains main/archive precedence, date bounds and legacy row identities.
function repairTicketHistory_(sheet, dateColumn, from, to, id, fresh = false) {
    const entry = tryGetReportResultCache_('repairTicketHistory', {sheet, from, to, id}, repairReportSources_(sheet, from, to), fresh);
    if (entry.hit) return entry.value;
    const fields = sheet === SHEET_NAMES.LS_GH ? REPORT_EXTENSION_COLUMNS_
        : ['Ma_LS_CV', 'Ma_NK_Ref', 'Ngay_Ghi_Nhan', 'Mo_Ta_Cong_Viec', 'Nguoi_Ghi_Nhan_Ref'];
    const columns = fields.concat(['Ma_NK', 'Ma_PT_Ref', sheet === SHEET_NAMES.LS_GH ? 'Ma_LS_CV' : 'Ma_LSGH']);
    const rows = getCombinedDataByRange_(sheet, from, to, dateColumn, columns, fresh)
        .filter(row => String(row.Ma_NK_Ref).trim() === id);
    return saveReportResultCache_(entry, rows);
}

const PLANNED_REPORT_TYPES_ = new Set(["Sửa chữa có kế hoạch", "Kế hoạch từ Chủ động", "Kế hoạch từ Đột xuất"]);

function getPlannedRepairStatusData(startDateString, endDateString, filterLevel, nhomPtFilter, maPtFilter) {
    requireManagerSession_();
    const timeZone = Session.getScriptTimeZone();
    const today = Utilities.formatDate(new Date(), timeZone, 'yyyy-MM-dd');
    const plannedCacheEntry = tryGetReportResultCache_(
        'getPlannedRepairStatusData',
        {
            day: today, schema: 5,
            startDateString: startDateString,
            endDateString: endDateString,
            filterLevel: filterLevel,
            nhomPtFilter: nhomPtFilter,
            maPtFilter: maPtFilter
        },
        repairReportSources_(SHEET_NAMES.NK_SC, startDateString, endDateString)
            .concat(repairReportSources_(SHEET_NAMES.LS_GH, startDateString, today),
                filterLevel === 'GROUP' && nhomPtFilter ? [SHEET_NAMES.DM_PT] : [])
    );
    if (plannedCacheEntry.hit) return plannedCacheEntry.value;
    const allNkScData = getCombinedDataByRange_(
        SHEET_NAMES.NK_SC,
        startDateString,
        endDateString,
        'Ngay_Gio_BD',
        PLANNED_REPORT_REPAIR_COLUMNS_, false, true
    );
    const dateRange = buildReportDateRange_(startDateString, endDateString);

    const group = filterLevel === 'GROUP' && nhomPtFilter ? String(nhomPtFilter).trim() : null;
    const vehicle = filterLevel === 'INDIVIDUAL' && maPtFilter ? String(maPtFilter).trim() : null;
    const groupsByVehicle = new Map();
    if (group !== null) {
        for (const pt of getCachedSheetData_(SHEET_NAMES.DM_PT)) {
            groupsByVehicle.set(String(pt.Ma_PT).trim(), String(pt.Nhom_PT).trim());
        }
    }
    const nkScData = allNkScData.filter(nk => {
        if (!PLANNED_REPORT_TYPES_.has(String(nk.Loai_SC).trim())) return false;
        const maPt = String(nk.Ma_PT_Ref).trim();
        if (group !== null && groupsByVehicle.get(maPt) !== group) return false;
        if (vehicle !== null && maPt !== vehicle) return false;
        return isWithinReportDateRange_(nk.Ngay_Gio_BD, dateRange, parseDateSafe);
    });

    const plannedRepairStatus = {
        cards: PLANNED_REPAIR_CARDS_, total: 0, onSchedule: 0, delayed: 0, currentlyDelayed: 0,
        inProgress: 0, extended: 0, onScheduleExtended: 0, delayedExtended: 0, details: []
    };
    
    if (nkScData.length === 0) {
        plannedRepairStatus.rates = plannedRepairRates_(plannedRepairStatus);
        return saveReportResultCache_(plannedCacheEntry, plannedRepairStatus); 
    }
    
    // Khoảng báo cáo chọn phiếu theo ngày bắt đầu. Hạn của phiếu gồm cả lần gia hạn sau kỳ báo cáo.
    const allLsGhData = getCombinedDataByRange_(SHEET_NAMES.LS_GH, startDateString, today,
        'Ngay_Gio_Ghi_Nhan', REPORT_EXTENSION_COLUMNS_);
    const recordIds = new Set(nkScData.map(row => String(row.Ma_NK).trim()));
    
    const lsGhMap = groupPlannedRepairExtensions_(allLsGhData, recordIds);

    for (const nk of nkScData) {
        plannedRepairStatus.total++;
        const maNk = String(nk.Ma_NK).trim();
        const extensions = lsGhMap[maNk] || [];
        if (extensions.length) plannedRepairStatus.extended++;
        const {due, dueDay, completedAt, daysFromDue, onTime} = plannedRepairTiming_(nk, extensions, today, timeZone);
        let status = '';
        if (completedAt) {
            if (onTime) {
                status = 'Đúng kế hoạch'; plannedRepairStatus.onSchedule++;
                if (extensions.length) plannedRepairStatus.onScheduleExtended++;
            } else {
                status = 'Trễ kế hoạch'; plannedRepairStatus.delayed++;
                if (extensions.length) plannedRepairStatus.delayedExtended++;
            }
        } else {
            if (daysFromDue !== null && daysFromDue > 0) {
                status = 'Đang trễ kế hoạch'; plannedRepairStatus.currentlyDelayed++;
            } else {
                status = 'Đang thực hiện'; plannedRepairStatus.inProgress++;
            }
        }

        const originalEnd = plannedRepairTimestamp_(nk.Ngay_KH_KT_SC_BD, timeZone);
        plannedRepairStatus.details.push({
            maNk: maNk, maPt: String(nk.Ma_PT_Ref).trim(), maHH: String(nk.Ma_HH_Ref).trim(),
            ngayKHBD: plannedRepairTimestamp_(nk.Ngay_KH_BD_SC, timeZone),
            ngayKTBanDau: originalEnd,
            hanHienTaiLuc: extensions.length ? plannedRepairTimestamp_(due, timeZone) : originalEnd,
            ngayKTHienTai: dueDay, ngayHT: completedAt, daysFromDue: daysFromDue,
            trangThai: status, soLanGH: extensions.length,
            lichSuGH: extensions.map(ls => ({ 
                lan: ls.Lan_Gia_Han_Thu, 
                cu: ls.Ngay_KT_Cu ? (ls.Ngay_KT_Cu instanceof Date ? Utilities.formatDate(ls.Ngay_KT_Cu, timeZone, 'dd/MM/yyyy') : String(ls.Ngay_KT_Cu)) : 'N/A', 
                moi: ls.Ngay_KT_Moi ? (ls.Ngay_KT_Moi instanceof Date ? Utilities.formatDate(ls.Ngay_KT_Moi, timeZone, 'dd/MM/yyyy') : String(ls.Ngay_KT_Moi)) : 'N/A', 
                lydo: ls.Ly_Do_GH 
            }))
        });
    }
    // Sắp xếp theo Ma_NK tăng dần (YYMMDD-SSS từ ký tự thứ 3)
    plannedRepairStatus.details.sort((a, b) => compareMaNK(a.maNk, b.maNk));
    plannedRepairStatus.rates = plannedRepairRates_(plannedRepairStatus);
    return saveReportResultCache_(plannedCacheEntry, plannedRepairStatus);
}


// --- THÊM HÀM generateMTTRAnalysis ---

function generateMTTRAnalysis_(startDateString, endDateString, analysisLevel, filterValue) {
    const allNkScData = getCombinedDataByRange_(
        SHEET_NAMES.NK_SC,
        startDateString,
        endDateString,
        'Ngay_Gio_BD',
        BREAKDOWN_REPORT_REPAIR_COLUMNS_
    );
    const allPhuongTien = getCachedSheetData_(SHEET_NAMES.DM_PT); // SỬ DỤNG CACHE
    const dateRange = buildReportDateRange_(startDateString, endDateString);

    const nkScData = allNkScData.filter(nk => {
        return isWithinReportDateRange_(nk.Ngay_Gio_BD, dateRange);
    });
    
    // Lọc theo cấp độ
    let filteredNkScData = nkScData;
    if (analysisLevel === 'GROUP') {
        const ptInGroup = allPhuongTien.filter(pt => String(pt.Nhom_PT).trim() === filterValue).map(pt => String(pt.Ma_PT).trim());
        filteredNkScData = nkScData.filter(nk => ptInGroup.includes(String(nk.Ma_PT_Ref).trim()));
    } else if (analysisLevel === 'INDIVIDUAL') {
        filteredNkScData = nkScData.filter(nk => String(nk.Ma_PT_Ref).trim() === filterValue);
    }

    // Tính toán MTTR
    const completedRepairs = filteredNkScData.filter(nk => String(nk.Trang_Thai).trim() === 'Hoàn Thành');
    let totalRepairTimeMs = 0;
    completedRepairs.forEach(nk => {
        const bdTime = new Date(nk.Ngay_Gio_BD).getTime();
        const htTime = new Date(nk.Ngay_Gio_HT).getTime();
        if (!isNaN(bdTime) && !isNaN(htTime) && htTime >= bdTime) {
            totalRepairTimeMs += (htTime - bdTime);
        }
    });

    const mttrGlobal = completedRepairs.length > 0 ? (totalRepairTimeMs / completedRepairs.length) : 0;
    
    // Tính MTTR chi tiết
    const ptMttrMap = {}; // { Ma_PT: { totalMs, count } }
    filteredNkScData.forEach(nk => {
        if (String(nk.Trang_Thai).trim() === 'Hoàn Thành') {
            const maPt = String(nk.Ma_PT_Ref).trim();
            const durationMs = new Date(nk.Ngay_Gio_HT).getTime() - new Date(nk.Ngay_Gio_BD).getTime();
            if (!ptMttrMap[maPt]) ptMttrMap[maPt] = { totalMs: 0, count: 0 };
            ptMttrMap[maPt].totalMs += durationMs;
            ptMttrMap[maPt].count++;
        }
    });
    
    const ptDetails = [];
    const ptNameMap = {};
    allPhuongTien.forEach(pt => ptNameMap[String(pt.Ma_PT).trim()] = String(pt.Ten_PT).trim());

    for (const maPt in ptMttrMap) {
        const data = ptMttrMap[maPt];
        const mttrMs = data.count > 0 ? (data.totalMs / data.count) : 0;
        ptDetails.push({
            maPt: maPt,
            tenPt: ptNameMap[maPt] || maPt,
            MTTR_Hours: (mttrMs / 36e5).toFixed(2)
        });
    }
    
    return {
        MTTR_Global_Hours: (mttrGlobal / 36e5).toFixed(2),
        Details_PT: ptDetails
    };
}

// --- THÊM HÀM generateMTBFAnalysis ---

function generateMTBFAnalysis_(startDateString, endDateString, ptHoursData) {
    const allNkScData = getCombinedDataByRange_(
        SHEET_NAMES.NK_SC,
        startDateString,
        endDateString,
        'Ngay_Gio_BD',
        RECURRENT_REPORT_REPAIR_COLUMNS_
    );
    const allPhuongTien = getCachedSheetData_(SHEET_NAMES.DM_PT); // S? D?NG CACHE
    const dateRange = buildReportDateRange_(startDateString, endDateString);

    const nkScData = allNkScData.filter(nk => {
        return isWithinReportDateRange_(nk.Ngay_Gio_BD, dateRange);
    });

    // SỬ DỤNG LẠI HÀM TÍNH TOÁN ĐÃ CÓ (calculateMTTR_MTBF)
    return calculateMTTR_MTBF_(
        nkScData, 
        allPhuongTien, 
        ptHoursData, 
        null, // nhomPtFilter
        null, // analysisLevel
        startDateString, 
        endDateString
    );
}

// 2. HÀM CHO THỐNG KÊ TỔNG QUAN & PHÂN TÍCH HƯ HỎNG

function getGeneralStatisticsData_(startDateString, endDateString, options) {
    options = options || {};
    const skipResultCache = options.skipResultCache === true;
    const generalStatsCacheEntry = skipResultCache ? null : tryGetReportResultCache_(
        'getGeneralStatisticsData',
        {
            startDateString: startDateString,
            endDateString: endDateString,
            calculationVersion: 'GENERAL_STATS_V2_EXPLAINABLE_UI'
        },
        [SHEET_NAMES.NK_SC, SHEET_NAMES.DM_HU_HONG, SHEET_NAMES.DM_PT]
    );
    if (generalStatsCacheEntry && generalStatsCacheEntry.hit) return generalStatsCacheEntry.value;
    const allNkScData = getCombinedDataByRange_(
        SHEET_NAMES.NK_SC,
        startDateString,
        endDateString,
        'Ngay_Gio_BD',
        BREAKDOWN_REPORT_REPAIR_COLUMNS_
    );
    const dmHhData = getCachedSheetData_(SHEET_NAMES.DM_HU_HONG);
    const dmPtData = getCachedSheetData_(SHEET_NAMES.DM_PT); // THÊM: để lấy prefix PT
    const dateRange = buildReportDateRange_(startDateString, endDateString);

    // Build map: maPt → prefix (FTR / GW.LB / QC.RTG)
    // prefixMap: { Nhom_PT: prefix } vd: { 'Xe Nâng container': 'FTR', 'Cần cẩu RTG': 'QC.RTG', ... }
    // Dùng DM_PT để tra Nhom_PT của từng maPt, rồi map sang prefix
    const prefixMap = (typeof equipmentGroupPrefixMap_ === 'function' ? equipmentGroupPrefixMap_() : PHUONG_TIEN_PREFIX_MAP);
    const maPtToPrefixMap = {};
    const equipmentStatusByMaPt = {};
    dmPtData.forEach(pt => {
        const maPt   = String(pt.Ma_PT   || '').trim();
        const nhomPt = String(pt.Nhom_PT || '').trim();
        if (!maPt) return;
        equipmentStatusByMaPt[maPt] = String(pt.Trang_thai || '').trim() || 'Không xác định';
        if (!nhomPt) return;
        // Tra trực tiếp từ prefixMap (key = Nhom_PT)
        let prefix = (typeof prefixMap === 'object' && prefixMap[nhomPt])
            ? prefixMap[nhomPt]
            : null;
        // Fallback hardcode nếu prefixMap không có key nhomPt
        if (!prefix) {
            const nhomLower = nhomPt.toLowerCase();
            if (nhomLower.includes('rtg') || nhomLower.includes('gantry')) prefix = 'QC.RTG';
            else if (nhomLower.includes('cần cẩu') || nhomLower.includes('liebherr') || nhomLower.includes('gw')) prefix = 'GW.LB';
            else prefix = 'FTR'; // Xe nâng, đầu kéo, các loại còn lại
        }
        maPtToPrefixMap[maPt] = prefix;
    });

    const nkScData = allNkScData.filter(nk => {
        if (!nk.Ngay_Gio_BD) return false;
        const bdDate = parseDateSafe(nk.Ngay_Gio_BD);
        // CHỈ ĐẾM SỬA CHỮA ĐỘT XUẤT VÀ CHỦ ĐỘNG CHO THỐNG KÊ HƯ HỎNG
        const loaiSC = nk.Loai_SC ? String(nk.Loai_SC).trim() : '';
        const isBreakdown = (loaiSC === "Đột xuất (Đang hoạt động)" || loaiSC === "Chủ động (Không hoạt động)");
        
        return isBreakdown && isWithinReportDateRange_(bdDate, dateRange, parseDateSafe);
    });

    const breakdownCounts = {};
    const repairDurations = []; // { maPt, maNk, duration: hours }
    const damageTypeCounts = {};
    // THÊM MỚI: đếm số lần theo (NhomHH, PrefixPT) để hiển thị chi tiết khi click vào nhóm
    const damageTypeByPrefix = {}; // { 'Hệ thống khung chụp': { 'FTR': 10, 'GW.LB': 5, 'QC.RTG': 3 } }
    const dmHhMap = {};
    dmHhData.forEach(hh => dmHhMap[String(hh.Ma_HH).trim()] = String(hh.Nhom_HH).trim());

    for (const nk of nkScData) {
        const maPt = nk.Ma_PT_Ref ? String(nk.Ma_PT_Ref).trim() : '';
        const maNk = nk.Ma_NK ? String(nk.Ma_NK).trim() : '';
        
        if (maPt) breakdownCounts[maPt] = (breakdownCounts[maPt] || 0) + 1;
        
        const ngayHT = nk.Ngay_Gio_HT && nk.Ngay_Gio_HT !== 'Đang sửa chữa' ? new Date(nk.Ngay_Gio_HT) : null;
        if (ngayHT) {
            const durationMs = ngayHT.getTime() - new Date(nk.Ngay_Gio_BD).getTime();
            const durationHours = durationMs / 36e5; // Chuyển sang giờ
            repairDurations.push({ maPt: maPt, maNk: maNk, duration: durationHours });
        }
        
        const maHh = nk.Ma_HH_Ref ? String(nk.Ma_HH_Ref).trim() : '';
        if (maHh && dmHhMap[maHh]) {
            const nhomHh = dmHhMap[maHh];
            damageTypeCounts[nhomHh] = (damageTypeCounts[nhomHh] || 0) + 1;
            // THÊM MỚI: đếm theo prefix PT
            const prefix = maPtToPrefixMap[maPt] || '';
            if (prefix) {
                if (!damageTypeByPrefix[nhomHh]) damageTypeByPrefix[nhomHh] = {};
                damageTypeByPrefix[nhomHh][prefix] = (damageTypeByPrefix[nhomHh][prefix] || 0) + 1;
            }
        }
    }

    // 1. Phương tiện hư hỏng nhiều nhất
    const sortedBreakdowns = Object.entries(breakdownCounts).sort(([,a],[,b]) => b-a);
    const mostFrequentMaPt = sortedBreakdowns.length > 0 ? sortedBreakdowns[0][0] : null;
    const mostFrequentCount = sortedBreakdowns.length > 0 ? sortedBreakdowns[0][1] : 0;
    const mostFrequent = mostFrequentMaPt ? `${mostFrequentMaPt} (${mostFrequentCount} lần)` : 'N/A';
    
    // 2. Sửa chữa lâu nhất
    let longestRepair = { maPt: '', maNk: '', duration: 0 };
    repairDurations.sort((a,b) => b.duration - a.duration);
    if (repairDurations.length > 0) {
        longestRepair = repairDurations[0];
    }
    
    // THAY ĐỔI CỐT LÕI: Định dạng lại chuỗi longestRepair (Logic mới)
    let longestRepairDisplay = 'Chưa có dữ liệu';
    if (longestRepair.maPt) {
        const durationHours = longestRepair.duration;
        const days = Math.floor(durationHours / 24);
        const hours = Math.round(durationHours % 24);
        
        let timeDisplay = '';
        if (days > 0) {
            timeDisplay = `${days} ngày ${hours} giờ`;
        } else {
            timeDisplay = `${durationHours.toFixed(2)} giờ`;
        }
        // Định dạng mới: Ma_PT: Ma_NK (X ngày Y giờ)
        longestRepairDisplay = `${longestRepair.maPt}: ${longestRepair.maNk} (${timeDisplay})`;
    }

    const result = {
        mostFrequent: mostFrequent, 
        longestRepair: longestRepairDisplay, // SỬ DỤNG CHUỖI ĐÃ ĐỊNH DẠNG
        totalBreakdowns: nkScData.length,
        affectedEquipmentCount: sortedBreakdowns.length,
        damageGroupCount: Object.keys(damageTypeCounts).length,
        inProgressCount: nkScData.filter(nk => !nk.Ngay_Gio_HT || String(nk.Ngay_Gio_HT).trim() === 'Đang sửa chữa').length,
        breakdownChart: [['Phương tiện', 'Số lần']].concat(sortedBreakdowns.slice(0, 5)),
        damageChart: [['Nhóm HH', 'Số lần']].concat(Object.entries(damageTypeCounts).sort((a, b) => b[1] - a[1])),
        damageTypeByPrefix: damageTypeByPrefix,
        equipmentStatusByMaPt: equipmentStatusByMaPt
    };
    return skipResultCache ? result : saveReportResultCache_(generalStatsCacheEntry, result);
}


function getGeneralStatisticsBundle(startDateString, endDateString, includeRawReportData) {
    requireManagerSession_();
    var includeRaw = includeRawReportData !== false;
    const bundleCacheEntry = tryGetReportResultCache_(
        'getGeneralStatisticsBundle',
        {
            startDateString: startDateString,
            endDateString: endDateString,
            includeRawReportData: includeRaw,
            calculationVersion: 'GENERAL_STATS_BUNDLE_V2'
        },
        includeRaw
            ? [SHEET_NAMES.NK_SC, SHEET_NAMES.LS_GH, SHEET_NAMES.DM_HU_HONG, SHEET_NAMES.DM_PT]
            : [SHEET_NAMES.NK_SC, SHEET_NAMES.DM_HU_HONG, SHEET_NAMES.DM_PT]
    );
    if (bundleCacheEntry.hit) return bundleCacheEntry.value;

    // Luôn tính phần tổng quan trước; phần chi tiết lớn chỉ tải khi cần.
    const statsData = getGeneralStatisticsData_(startDateString, endDateString, { skipResultCache: true });
    var rawReportData = null;

    if (includeRaw) {
        // Đọc NK_SC và LS_GH 1 lần duy nhất — EXEC_DATA_CACHE giúp 2 hàm con dùng lại
        const preLoadedData = {
            nkScData: getCombinedDataByRange_(
                SHEET_NAMES.NK_SC,
                startDateString,
                endDateString,
                'Ngay_Gio_BD',
                BREAKDOWN_REPORT_REPAIR_COLUMNS_
            ),
            lsGhData: getCombinedDataByRange_(
                SHEET_NAMES.LS_GH,
                startDateString,
                endDateString,
                'Ngay_Gio_Ghi_Nhan',
                REPORT_EXTENSION_COLUMNS_
            )
        };
        rawReportData = getBreakdownReportData(
            startDateString,
            endDateString,
            'ALL',
            '',
            false,
            preLoadedData,
            { skipResultCache: true }
        );
    }

    return saveReportResultCache_(bundleCacheEntry, {
        statsData:      statsData,
        rawReportData:  rawReportData
    });
}

function getGeneralStatisticsPtDetails(startDateString, endDateString, maPt) {
    requireManagerSession_();
    var maPtTrimmed = String(maPt || '').trim();
    if (!maPtTrimmed) return [];

    const detailsCacheEntry = tryGetReportResultCache_(
        'getGeneralStatisticsPtDetails',
        {
            startDateString: startDateString,
            endDateString: endDateString,
            maPt: maPtTrimmed
        },
        [SHEET_NAMES.NK_SC, SHEET_NAMES.LS_GH, SHEET_NAMES.DM_PT]
    );
    if (detailsCacheEntry.hit) return detailsCacheEntry.value;

    const breakdown = getBreakdownReportData(startDateString, endDateString, 'INDIVIDUAL', maPtTrimmed, false);
    var details = (breakdown && breakdown.details) ? breakdown.details : [];
    return saveReportResultCache_(detailsCacheEntry, details);
}
// ====================================================================
// THÊM: HÀM CHỨC NĂNG MỚI: PHÂN TÍCH LỖI LẶP LẠI (RECURRENT FAILURE ANALYSIS)
// ====================================================================
/**
 * Lấy dữ liệu phân tích hư hỏng lặp lại (Top 5 cặp Ma_PT - Ma_HH).
 * @param {string} startDateString Ngày bắt đầu (YYYY-MM-DD).
 * @param {string} endDateString Ngày kết thúc (YYYY-MM-DD).
 * @returns {Array<object>} Danh sách các cặp (Ma_PT, Ma_HH) lặp lại.
 */

function getRecurrentFailureAnalysis(startDateString, endDateString, filterLevel, filterValue, options) {
    requireManagerSession_();
    options = options || {};
    const recurrenceDays = [7, 30, 90].indexOf(Number(options.recurrenceDays)) >= 0
        ? Number(options.recurrenceDays) : 30;
    const includePlanned = options.includePlanned === true;
    const recurrentCacheEntry = tryGetReportResultCache_(
        'getRecurrentFailureAnalysis',
        {
            startDateString: startDateString,
            endDateString: endDateString,
            filterLevel: filterLevel,
            filterValue: filterValue,
            recurrenceDays: recurrenceDays,
            includePlanned: includePlanned,
            calculationVersion: 'RECURRENT_FAILURE_V3_PRIORITY'
        },
        [SHEET_NAMES.NK_SC, SHEET_NAMES.DM_PT]
    );
    if (recurrentCacheEntry.hit) return recurrentCacheEntry.value;
    const allNkScData = getCombinedDataByRange_(
        SHEET_NAMES.NK_SC,
        startDateString,
        endDateString,
        'Ngay_Gio_BD',
        RECURRENT_REPORT_REPAIR_COLUMNS_
    );
    const allPhuongTien = getCachedSheetData_(SHEET_NAMES.DM_PT);
    const dateRange = buildReportDateRange_(startDateString, endDateString, parseDateSafe);
    const timeZone = Session.getScriptTimeZone();

    if (isNaN(dateRange.startMs) || isNaN(dateRange.endMs)) {
        reportLog_("Code.gs: Lỗi: Ngày bắt đầu hoặc kết thúc không hợp lệ.");
        return saveReportResultCache_(recurrentCacheEntry, []);
    }

    const ptMap = {};
    allPhuongTien.forEach(pt => {
        const maPt = String(pt.Ma_PT || '').trim();
        if (maPt) ptMap[maPt] = pt;
    });

    let filteredMaPts = new Set();
    const filterValueTrimmed = String(filterValue || '').trim();

    if (filterLevel === 'ALL') {
        // ALL giữ cả dữ liệu lịch sử của PT không còn trong DM_PT.
        allNkScData.forEach(nk => {
            const maPt = String(nk.Ma_PT_Ref || '').trim();
            if (maPt) filteredMaPts.add(maPt);
        });
    } else if (filterLevel === 'GROUP' && filterValueTrimmed !== '') { 
        // Chế độ GROUP: Lọc các PT thuộc Nhóm PT đã chọn
        allPhuongTien.filter(pt => String(pt.Nhom_PT).trim() === filterValueTrimmed).forEach(pt => filteredMaPts.add(String(pt.Ma_PT).trim()));
    } else if (filterLevel === 'INDIVIDUAL' && filterValueTrimmed !== '') { 
        // Chế độ INDIVIDUAL: Chỉ bao gồm Mã PT đã chọn
        filteredMaPts.add(filterValueTrimmed);
    } else {
        // Trường hợp không hợp lệ: GROUP/INDIVIDUAL được chọn nhưng giá trị lọc rỗng
        if (filterLevel !== 'ALL') {
            return saveReportResultCache_(recurrentCacheEntry, []);
        }
    }

    const plannedTypes = ['Sửa chữa có kế hoạch', 'Kế hoạch từ Chủ động', 'Kế hoạch từ Đột xuất'];
    const isFailureType = loai => {
        const value = String(loai || '').trim();
        if (includePlanned) return true;
        return plannedTypes.indexOf(value) === -1
            && (value.indexOf('Đột xuất') === 0 || value.indexOf('Chủ động') === 0);
    };

    // Lọc theo ngày, PT, Mã HH và loại sửa chữa.
    const nkScDataFiltered = allNkScData.filter(nk => { 
        if (!nk.Ngay_Gio_BD) return false;
        
        const bdDate = parseDateSafe(nk.Ngay_Gio_BD);
        const maPt = nk.Ma_PT_Ref ? String(nk.Ma_PT_Ref).trim() : '';
        const maHh = nk.Ma_HH_Ref ? String(nk.Ma_HH_Ref).trim() : '';
        
        const isRelevant = maHh !== '' && isFailureType(nk.Loai_SC);
        const isPtMatch = filteredMaPts.has(maPt);
        
        return isRelevant && isPtMatch && 
               !isNaN(bdDate.getTime()) && 
               bdDate.getTime() >= dateRange.startMs && 
               bdDate.getTime() <= dateRange.endMs;
    });

    const failureCounts = {}; 
    nkScDataFiltered.forEach(nk => {
        const maPt = nk.Ma_PT_Ref ? String(nk.Ma_PT_Ref).trim() : '';
        const maHh = nk.Ma_HH_Ref ? String(nk.Ma_HH_Ref).trim() : '';
        if (maPt && maHh) {
            const key = `${maPt}|${maHh}`;
            if (!failureCounts[key]) {
                failureCounts[key] = { maPt: maPt, maHh: maHh, count: 0, details: [] };
            }
            failureCounts[key].count++;
            failureCounts[key].details.push({
                maNk: String(nk.Ma_NK || '').trim(),
                ngayGioBD: new Date(nk.Ngay_Gio_BD),
                ngayGioHT: nk.Ngay_Gio_HT ? parseDateSafe(nk.Ngay_Gio_HT) : null,
                loaiSc: String(nk.Loai_SC || '').trim(),
                trangThai: String(nk.Trang_Thai || '').trim(),
                moTaHh: String(nk.Mo_Ta_HH || '').trim(),
                ketQuaSc: String(nk.Ket_Qua_SC || '').trim()
            });
        }
    });

    const recurrentFailures = Object.values(failureCounts).filter(f => f.count >= 2);
    const detailedTopFailures = recurrentFailures.map(top => {
        top.details.sort((a, b) => a.ngayGioBD.getTime() - b.ngayGioBD.getTime());
        const firstDetail = top.details[0]; 
        const lastDetail = top.details[top.details.length - 1]; 
        let recurrentCount = 0;
        let recurrentWithin7 = 0;
        let overlapCount = 0;
        let unresolvedCount = 0;
        let totalDowntimeHours = 0;
        const confirmedGaps = [];

        top.details.forEach((detail, index) => {
            const ht = detail.ngayGioHT instanceof Date ? detail.ngayGioHT : null;
            if (!ht || isNaN(ht.getTime())) unresolvedCount++;
            else if (ht >= detail.ngayGioBD) totalDowntimeHours += (ht - detail.ngayGioBD) / 36e5;
            if (index === 0) return;
            const previous = top.details[index - 1];
            const previousEnd = previous.ngayGioHT instanceof Date ? previous.ngayGioHT : null;
            if (!previousEnd || isNaN(previousEnd.getTime()) || detail.ngayGioBD < previousEnd) {
                overlapCount++;
                return;
            }
            const gapDays = Math.round((detail.ngayGioBD - previousEnd) / 86400000 * 10) / 10;
            confirmedGaps.push(gapDays);
            if (gapDays <= recurrenceDays) recurrentCount++;
            if (gapDays <= 7) recurrentWithin7++;
        });

        const shortestGapDays = confirmedGaps.length ? Math.min.apply(null, confirmedGaps) : null;
        const avgGapDays = confirmedGaps.length
            ? Math.round(confirmedGaps.reduce((sum, value) => sum + value, 0) / confirmedGaps.length * 10) / 10
            : null;
        let priority = 'Chưa xác nhận';
        let priorityCode = 'REVIEW';
        if (recurrentWithin7 > 0 || recurrentCount >= 2) {
            priority = 'Cần ưu tiên'; priorityCode = 'HIGH';
        } else if (recurrentCount > 0) {
            priority = 'Theo dõi'; priorityCode = 'WATCH';
        }
        const pt = ptMap[top.maPt];
        const ptStatus = pt ? String(pt.Trang_thai || '').trim() : 'Không còn trong danh mục';

        return {
            maPt: top.maPt,
            maHh: top.maHh,
            count: top.count,
            recurrenceCount: recurrentCount,
            recurrenceDays: recurrenceDays,
            recurrentWithin7: recurrentWithin7,
            overlapCount: overlapCount,
            unresolvedCount: unresolvedCount,
            shortestGapDays: shortestGapDays,
            avgGapDays: avgGapDays,
            totalDowntimeHours: Math.round(totalDowntimeHours * 10) / 10,
            priority: priority,
            priorityCode: priorityCode,
            ptStatus: ptStatus,
            ngayGioBD: firstDetail.ngayGioBD ? Utilities.formatDate(firstDetail.ngayGioBD, timeZone, "yyyy-MM-dd'T'HH:mm:ss") : '', 
            ngayGioBDCuoi: lastDetail.ngayGioBD ? Utilities.formatDate(lastDetail.ngayGioBD, timeZone, "yyyy-MM-dd'T'HH:mm:ss") : '',
            moTaHh: lastDetail.moTaHh || '', 
            ketQuaSc: lastDetail.ketQuaSc || 'Chưa hoàn thành',
        };
    });

    const priorityWeight = { HIGH: 3, WATCH: 2, REVIEW: 1 };
    detailedTopFailures.sort((a, b) =>
        (priorityWeight[b.priorityCode] - priorityWeight[a.priorityCode])
        || (b.recurrenceCount - a.recurrenceCount)
        || (b.count - a.count)
        || a.maPt.localeCompare(b.maPt)
        || a.maHh.localeCompare(b.maHh)
    );

    reportLog_(`Code.gs: getRecurrentFailureAnalysis returning ${detailedTopFailures.length} detailed top failures.`);
    return saveReportResultCache_(recurrentCacheEntry, detailedTopFailures);
}
// 3. HÀM CHO PHÂN TÍCH HIỆU SUẤT (MTTR/MTBF)

function getPerformanceAnalysisData_(startDateString, endDateString, ptHoursData, nhomPtFilter, analysisLevel) {
    const allNkScData = getCombinedDataByRange_(
        SHEET_NAMES.NK_SC,
        startDateString,
        endDateString,
        'Ngay_Gio_BD',
        PERFORMANCE_REPAIR_COLUMNS_
    );
    const allPhuongTien = getSheetDataOptimized_(SHEET_NAMES.DM_PT); // đọc nóng để trạng thái đổi ngay sau thao tác sửa chữa
    const dateRange = buildReportDateRange_(startDateString, endDateString, parseDateSafe);

    const nkScData = allNkScData.filter(nk => {
        return isWithinReportDateRange_(nk.Ngay_Gio_BD, dateRange, parseDateSafe);
    });
    
    // LỌC DỮ LIỆU NK_SC THEO NHÓM/PT ĐÃ CHỌN
    let filteredNkScData = nkScData;
    if (nhomPtFilter) {
        const ptInFilter = allPhuongTien
            .filter(pt => String(pt.Nhom_PT).trim() === nhomPtFilter)
            .map(pt => String(pt.Ma_PT).trim());
            
        filteredNkScData = nkScData.filter(nk => ptInFilter.includes(String(nk.Ma_PT_Ref).trim()));
    }
    
    // LỌC DỮ LIỆU PT HOURS DATA THEO NHÓM/PT ĐÃ CHỌN
    let filteredPtHoursData = ptHoursData;
    if (nhomPtFilter) {
        const ptInFilter = allPhuongTien
            .filter(pt => String(pt.Nhom_PT).trim() === nhomPtFilter)
            .map(pt => String(pt.Ma_PT).trim());
            
        filteredPtHoursData = ptHoursData.filter(h => ptInFilter.includes(String(h.maPt).trim()));
    }

    // SỬ DỤNG LẠI HÀM TÍNH TOÁN ĐÃ CÓ (calculateMTTR_MTBF)
    return calculateMTTR_MTBF_(
        filteredNkScData, 
        allPhuongTien, 
        filteredPtHoursData, // allHourLogs
        nhomPtFilter, 
        analysisLevel,
        startDateString, 
        endDateString
    );
}

/**
 * Lấy dữ liệu cho báo cáo trạng thái phương tiện tổng hợp.
 * @param {string} reportType Loại báo cáo ('active', 'repairing').
 * @param {string} nhomPtFilter Nhóm phương tiện để lọc (hoặc rỗng cho tất cả).
 * @returns {object} Dữ liệu báo cáo.
 */


function getEquipmentStatusReportData(reportType, nhomPtFilter) {
  requireManagerSession_();
  const statusCacheEntry = tryGetReportResultCache_(
      'getEquipmentStatusReportData',
      {
          reportType: reportType,
          nhomPtFilter: nhomPtFilter,
          calculationVersion: 'TWO_STATUS_V1'
      },
      [SHEET_NAMES.DM_PT, SHEET_NAMES.NK_SC, SHEET_NAMES.DM_NV]
  );
  if (statusCacheEntry.hit) return statusCacheEntry.value;
  reportLog_(`Code.gs: getEquipmentStatusReportData called for reportType: '${reportType}', nhomPtFilter: '${nhomPtFilter}'`);

  const allPhuongTien = getCachedSheetData_(SHEET_NAMES.DM_PT); // SỬ DỤNG CACHE
  // Báo cáo trạng thái chỉ cần phiếu đang mở. Cache nhỏ này được
  // gắn phiên bản NK_SC và được cập nhật sau mọi thao tác ghi qua app.
  const activeRepairRows = getActiveRepairRowsCached_();
  const openRepairMap = buildOpenRepairMapByMaPt_(activeRepairRows);
  const dmNvData = getCachedSheetData_(SHEET_NAMES.DM_NV); // SỬ DỤNG CACHE

  const filteredPhuongTien = allPhuongTien.filter(pt => {
    if (!isEquipmentAssignable_(pt)) return false;
    const ptNhomPt = pt.Nhom_PT ? String(pt.Nhom_PT).trim() : '';
    return !nhomPtFilter || ptNhomPt === String(nhomPtFilter).trim();
  });

  // SỬ DỤNG HÀM TÍNH TOÁN MỚI
  const reportData = calculateEquipmentStatus_(
      filteredPhuongTien,
      activeRepairRows,
      dmNvData,
      openRepairMap
  );

  reportLog_(`Code.gs: getEquipmentStatusReportData finished for reportType: '${reportType}'. Summary: ${JSON.stringify(reportData.summary)}`);
  const formatDateTime = (val) => {
      if (!val || !(val instanceof Date)) return val;
      return Utilities.formatDate(val, Session.getScriptTimeZone(), "yyyy-MM-dd'T'HH:mm:ss");
  };

  const statusResults = {
      summary: reportData.summary,
      active: reportData.activeReserve,
      activeReserve: reportData.activeReserve,
      repairing: reportData.repairing.map(r => ({
          ...r,
          tgBdSc: formatDateTime(r.tgBdSc) // FORMAT DATE HERE
      }))
  };

  return saveReportResultCache_(statusCacheEntry, statusResults);
}

// ====================================================================
// HÀM LẤY TRẠNG THÁI PT CHO NGƯỜI ĐIỀU KHIỂN
// ====================================================================

/**
 * Lấy danh sách trạng thái chi tiết của các PT được phân công cho người dùng hiện tại.
 * @returns {Array<object>} Danh sách PT và trạng thái chi tiết.
 */

function getOperatorStatusData(forceRefresh) {
    const userSession = getCurrentUserSession();
    const userMaNV = userSession.maNv;
    const userRole = userSession.role;
    const bypassCache = forceRefresh === true;
    let pcPtData = null;
    
    if (!userSession.isLoggedIn || userRole !== ROLE_OPERATOR) {
        throw new Error("Bạn không có quyền truy cập chức năng này.");
    }

    const scriptCache = CacheService.getScriptCache();
    const operatorVersionToken = typeof getSheetVersionToken_ === 'function'
        ? getSheetVersionToken_([SHEET_NAMES.NK_SC, SHEET_NAMES.DM_PT, SHEET_NAMES.DM_NV, SHEET_NAMES.PHAN_CONG_PT])
        : '0';
    const operatorStatusCacheKey = `operator_status_${OPERATOR_STATUS_CACHE_VERSION}_${operatorVersionToken}_${userMaNV}`;
    if (!bypassCache) {
        const cachedPayload = scriptCache.get(operatorStatusCacheKey);
        if (cachedPayload) {
            try {
                const parsed = JSON.parse(cachedPayload);
                reportLog_(`Code.gs: getOperatorStatusData served from cache for ${userMaNV}.`);
                return parsed;
            } catch (e) {
                scriptCache.remove(operatorStatusCacheKey);
            }
        }
    }

    // 1.Đọc dữ liệu cần thiết
    const allPhuongTien = getCachedSheetData_(SHEET_NAMES.DM_PT); // SỬ DỤNG CACHE
    const allNkScData = getCachedSheetData_(SHEET_NAMES.NK_SC);
    const dmNvData = getCachedSheetData_(SHEET_NAMES.DM_NV);
    const openRepairMap = typeof getOpenRepairMapByMaPt_ === 'function'
        ? getOpenRepairMapByMaPt_(true)
        : {};

    // 2. Lọc danh sách PT được phân công cố định
    const assignedMaPts = typeof getAssignedMaPtsForUser_ === 'function'
        ? getAssignedMaPtsForUser_(userMaNV, true)
        : (() => {
            pcPtData = pcPtData || getSheetDataOptimized_(SHEET_NAMES.PHAN_CONG_PT);
            const assigned = new Set();
            for (const pc of pcPtData) {
                if (String(pc.Ma_NV_Ref).trim() === String(userMaNV).trim()) {
                    assignmentPtCodes_(pc.Ma_PT_Ref).forEach(code => assigned.add(code));
                }
            }
            return assigned;
        })();
    const fixedPhuongTien = allPhuongTien.filter(pt => assignedMaPts.has(String(pt.Ma_PT).trim())); // Đổi tên biến

    // 3. Tính toán trạng thái chi tiết (sử dụng hàm đã có)
    const statusReport = calculateEquipmentStatus_(fixedPhuongTien, allNkScData, dmNvData, openRepairMap); // Dùng fixedPhuongTien
    
    // FORMAT DATE HERE FOR OPERATOR
    const formatDateTime = (val) => {
        if (!val || !(val instanceof Date)) return val;
        return Utilities.formatDate(val, Session.getScriptTimeZone(), "yyyy-MM-dd'T'HH:mm:ss");
    };
    // Override raw dates with formatted strings string map
    statusReport.repairing = statusReport.repairing.map(r => ({
        ...r,
        tgBdSc: formatDateTime(r.tgBdSc)
    }));
    // 4. Lấy danh sách PT khả dụng (cùng nhóm, chưa được phân công cố định)
    // THAY ĐỔI CỐT LÕI 1: Xử lý trường hợp không có PT cố định (userNhomPts sẽ rỗng)
    const userNhomPts = new Set(fixedPhuongTien.map(p => String(p.Nhom_PT).trim()));
    
    const availableOtherPhuongTien = allPhuongTien
        .filter(pt => {
            const maPt = String(pt.Ma_PT).trim();
            const nhomPt = String(pt.Nhom_PT).trim();
            const isAlreadyAssigned = assignedMaPts.has(maPt);
            
            // PT khả dụng: Cùng nhóm với PT cố định VÀ chưa được phân công cố định
            // THAY ĐỔI CỐT LÕI 2: Chỉ lọc nếu userNhomPts có dữ liệu
            const isSameGroup = userNhomPts.size > 0 ? userNhomPts.has(nhomPt) : false; 
            
            return isSameGroup && !isAlreadyAssigned;
        })
        .map(pt => {
            const maPt = String(pt.Ma_PT).trim();
            const trangThai = String(pt.Trang_thai).trim();
            let moTaHh = '---';
            const activeRepair = openRepairMap[maPt] || null;
            
            // THAY ĐỔI CỐT LÕI 1: TÌM MÔ TẢ HH CHO PT KHẢ DỤNG NẾU ĐANG HỎNG
            const normalizedTrangThai = String(trangThai || '')
                .normalize('NFD')
                .replace(/[\u0300-\u036f]/g, '')
                .replace(/đ/g, 'd')
                .toLowerCase()
                .trim();
            if (activeRepair) {
                moTaHh = String(activeRepair.Mo_Ta_HH).trim();
            }
            if (!activeRepair && (normalizedTrangThai === 'dang sua chua' || normalizedTrangThai === 'hu hong')) {
                const activeRepairLegacy = allNkScData
                    .filter(nk => String(nk.Ma_PT_Ref).trim() === maPt)
                    .find(nk => String(nk.Trang_Thai || '')
                        .normalize('NFD')
                        .replace(/[\u0300-\u036f]/g, '')
                        .replace(/đ/g, 'd')
                        .toLowerCase()
                        .trim() === 'dang sua chua'); // Tìm phiếu đang sửa chữa
                
                if (activeRepair || activeRepairLegacy) {
                    moTaHh = String((activeRepair || activeRepairLegacy).Mo_Ta_HH).trim();
                } else if (normalizedTrangThai === 'hu hong') {
                    moTaHh = 'Cần báo cáo sửa chữa';
                }
            }
            
            return {
                Ma_PT: maPt,
                Ten_PT: String(pt.Ten_PT).trim(),
                Nhom_PT: String(pt.Nhom_PT).trim(),
                Trang_thai: trangThai,
                Mo_Ta_HH: moTaHh // THÊM: Mô tả hư hỏng
            };
        });

    // 5. Kết hợp tất cả các trạng thái vào một mảng duy nhất
    const allDetails = [
        ...statusReport.activeReserve, 
        ...statusReport.repairing, 
        ...statusReport.damaged
    ];
    
    reportLog_(`Code.gs: getOperatorStatusData found ${allDetails.length} PTs for ${userMaNV}. Available others: ${availableOtherPhuongTien.length}`);
    
    // THAY ĐỔI CỐT LÕI: Buộc trả về một Đối tượng
    const result = {
        allDetails: allDetails,
        availableOtherPhuongTien: availableOtherPhuongTien
    };
    try {
        scriptCache.put(operatorStatusCacheKey, JSON.stringify(result), OPERATOR_STATUS_CACHE_TTL_SECONDS);
    } catch (e) {}
    return result;
}
/**
 * Lấy dữ liệu cần thiết cho bộ lọc (Nhóm PT và Mã PT) để tránh lỗi DEADLINE_EXCEEDED.
 * @returns {object} Chứa nhomPtList và equipmentList.
 */
function getFilterDataForAnalysis() {
    requireManagerSession_();
    const equipmentList = getCachedSheetData_(SHEET_NAMES.DM_PT); // SỬ DỤNG CACHE
    
    // Lấy danh sách nhóm PT duy nhất
    const nhomPtSet = new Set();
    equipmentList.forEach(pt => {
        const nhomPt = pt.Nhom_PT ? String(pt.Nhom_PT).trim() : '';
        if (nhomPt) nhomPtSet.add(nhomPt);
    });
    const nhomPtList = Array.from(nhomPtSet).sort();
    
    // Chỉ trả về các trường cần thiết cho dropdown
    const ptListForFilter = equipmentList.map(pt => ({
        Ma_PT: String(pt.Ma_PT).trim(),
        Ten_PT: String(pt.Ten_PT).trim(),
        Nhom_PT: String(pt.Nhom_PT).trim(),
        Trang_thai: String(pt.Trang_thai || '').trim()
    }));
    
    reportLog_("Code.gs: getFilterDataForAnalysis executed successfully.");
    return {
        equipmentList: ptListForFilter,
        nhomPtList: nhomPtList
    };
}

function getDamageGroupReportInitData(forceRefresh) {
    requireManagerSession_();
    if (forceRefresh === true) {
        clearSheetReadCaches_(SHEET_NAMES.DM_PT);
        clearSheetReadCaches_(SHEET_NAMES.DM_HU_HONG);
    }
    const base = getFilterDataForAnalysis();
    const damageTypes = getCachedSheetData_(SHEET_NAMES.DM_HU_HONG).map(hh => ({
        maHh: String(hh.Ma_HH || '').trim(),
        tenHh: String(hh.Ten_HH || '').trim(),
        nhomHh: String(hh.Nhom_HH || '').trim()
    })).filter(hh => hh.maHh);

    return {
        equipmentList: base.equipmentList,
        nhomPtList: base.nhomPtList,
        damageTypes: damageTypes,
        phuongTienPrefixMap: (typeof equipmentGroupPrefixMap_ === 'function' ? equipmentGroupPrefixMap_() : PHUONG_TIEN_PREFIX_MAP),
        nhomHhToMaHtMap: NHOM_HH_TO_MA_HT_MAP
    };
}

function resolveDamageReportPrefixForNhomPt_(nhomPt) {
    const prefixMap = (typeof equipmentGroupPrefixMap_ === 'function' ? equipmentGroupPrefixMap_() : PHUONG_TIEN_PREFIX_MAP);
    const raw = String(nhomPt || '').trim();
    if (!raw) return '';
    if (prefixMap && prefixMap[raw]) {
        return String(prefixMap[raw]).trim();
    }
    const normalize = function(value) {
        return String(value || '')
            .normalize('NFD')
            .replace(/[\u0300-\u036f]/g, '')
            .replace(/[đĐ]/g, 'd')
            .replace(/[^a-zA-Z0-9. ]/g, '')
            .toLowerCase()
            .replace(/\s+/g, ' ')
            .trim();
    };
    const alias = {
        'xe nang': 'FTR',
        'xe dau keo': 'FTR',
        'xe nang container': 'FTR',
        'can cau bo di dong': 'GW.LB',
        'can cau gantry': 'QC.RTG',
        'can cau rtg': 'QC.RTG'
    };
    const normalized = normalize(raw);
    const matchedKey = Object.keys(prefixMap || {}).find(k => normalize(k) === normalized);
    if (matchedKey) return String(prefixMap[matchedKey]).trim();
    return alias[normalized] || '';
}

function getDamageReportGroupCode_(maHh) {
    const parts = String(maHh || '').trim().split('-');
    return parts.length >= 3 ? parts.slice(0, parts.length - 1).join('-') : String(maHh || '').trim();
}

function getDamageReportSystemCode_(maHhOrGroup) {
    const parts = String(maHhOrGroup || '').trim().split('-');
    return parts.length >= 2 ? parts[parts.length - 1 === 0 ? 0 : parts.length - 1] : '';
}

function getDamageReportSystemFromGroup_(groupCode) {
    const parts = String(groupCode || '').trim().split('-');
    return parts.length >= 2 ? parts[parts.length - 1] : '';
}

function getDamageReportShortCode_(code) {
    const parts = String(code || '').trim().split('-');
    if (parts.length <= 2) return String(code || '').trim();
    return parts.slice(parts.length - 2).join('-');
}

function getDamageGroupReportData(params) {
    requireManagerSession_();
    params = params || {};
    const forceRefresh = params.forceRefresh === true;
    const startDateString = String(params.startDate || '').trim();
    const endDateString = String(params.endDate || '').trim();
    const ptMode = String(params.ptMode || '').trim(); // ALL | INDIVIDUAL | GROUP
    const ptValue = String(params.ptValue || '').trim();
    const damageMode = String(params.damageMode || '').trim(); // CODE | GROUP | ALL
    const damageValue = String(params.damageValue || '').trim();

    const cacheEntry = tryGetReportResultCache_(
        'getDamageGroupReportData',
        { startDateString, endDateString, ptMode, ptValue, damageMode, damageValue, detailVersion: 2 },
        [SHEET_NAMES.NK_SC, SHEET_NAMES.DM_PT, SHEET_NAMES.DM_HU_HONG],
        forceRefresh
    );
    if (cacheEntry.hit) return cacheEntry.value;

    const dateRange = buildReportDateRange_(startDateString, endDateString, parseDateSafe);
    if (isNaN(dateRange.startMs) || isNaN(dateRange.endMs)) {
        return saveReportResultCache_(cacheEntry, { success: false, message: 'Ngày báo cáo không hợp lệ.', mode: '', rows: [], details: [], legend: [] });
    }
    if (!ptMode || (ptMode !== 'ALL' && !ptValue) || !damageMode) {
        return saveReportResultCache_(cacheEntry, { success: false, message: 'Vui lòng chọn đầy đủ bộ lọc báo cáo.', mode: '', rows: [], details: [], legend: [] });
    }
    if (ptMode === 'ALL' && damageMode !== 'ALL') {
        return saveReportResultCache_(cacheEntry, { success: false, message: 'Khi xem Tất cả phương tiện, chỉ áp dụng Tất cả nhóm hư hỏng.', mode: '', rows: [], details: [], legend: [] });
    }

    if (forceRefresh) {
        clearSheetReadCaches_(SHEET_NAMES.NK_SC);
        clearSheetReadCaches_(SHEET_NAMES.DM_PT);
        clearSheetReadCaches_(SHEET_NAMES.DM_HU_HONG);
    }
    const dmPtData = getCachedSheetData_(SHEET_NAMES.DM_PT);
    const dmHhData = getCachedSheetData_(SHEET_NAMES.DM_HU_HONG);
    const ptMap = {};
    dmPtData.forEach(pt => {
        const maPt = String(pt.Ma_PT || '').trim();
        if (!maPt) return;
        ptMap[maPt] = {
            maPt: maPt,
            tenPt: String(pt.Ten_PT || '').trim(),
            nhomPt: String(pt.Nhom_PT || '').trim(),
            prefix: resolveDamageReportPrefixForNhomPt_(pt.Nhom_PT)
        };
    });

    const hhMap = {};
    const systemNameByCode = {};
    dmHhData.forEach(hh => {
        const maHh = String(hh.Ma_HH || '').trim();
        if (!maHh) return;
        const groupCode = getDamageReportGroupCode_(maHh);
        const systemCode = getDamageReportSystemFromGroup_(groupCode);
        const nhomHh = String(hh.Nhom_HH || '').trim();
        hhMap[maHh] = {
            maHh: maHh,
            tenHh: String(hh.Ten_HH || '').trim(),
            nhomHh: nhomHh,
            groupCode: groupCode,
            systemCode: systemCode
        };
        if (systemCode && nhomHh && !systemNameByCode[systemCode]) {
            systemNameByCode[systemCode] = nhomHh;
        }
    });

    const selectedPts = dmPtData
        .map(pt => String(pt.Ma_PT || '').trim())
        .filter(maPt => {
            const info = ptMap[maPt];
            if (!info) return false;
            if (ptMode === 'ALL') return true;
            if (ptMode === 'INDIVIDUAL') return maPt === ptValue;
            if (ptMode === 'GROUP') return info.nhomPt === ptValue;
            return false;
        });
    const selectedPtSet = new Set(selectedPts);

    let mode = '';
    if (ptMode === 'INDIVIDUAL' && damageMode === 'CODE') mode = 'PT_CODE';
    else if (ptMode === 'INDIVIDUAL' && damageMode === 'GROUP') mode = 'PT_GROUP';
    else if (ptMode === 'INDIVIDUAL' && damageMode === 'ALL') mode = 'PT_ALL';
    else if (ptMode === 'GROUP' && damageMode === 'CODE') mode = 'GROUP_CODE';
    else if (ptMode === 'GROUP' && damageMode === 'GROUP') mode = 'GROUP_GROUP';
    else if (ptMode === 'GROUP' && damageMode === 'ALL') mode = 'GROUP_ALL';
    else if (ptMode === 'ALL' && damageMode === 'CODE') mode = 'ALL_CODE';
    else if (ptMode === 'ALL' && damageMode === 'GROUP') mode = 'ALL_GROUP';
    else if (ptMode === 'ALL' && damageMode === 'ALL') mode = 'ALL_ALL';

    const allNk = getCombinedDataByRange_(
        SHEET_NAMES.NK_SC,
        startDateString,
        endDateString,
        'Ngay_Gio_BD',
        RECURRENT_REPORT_REPAIR_COLUMNS_,
        forceRefresh
    );
    const matched = [];
    allNk.forEach(nk => {
        const maPt = String(nk.Ma_PT_Ref || '').trim();
        if (!selectedPtSet.has(maPt)) return;
        const maHh = String(nk.Ma_HH_Ref || '').trim();
        const hhInfo = hhMap[maHh] || { maHh: maHh, tenHh: '', nhomHh: '', groupCode: getDamageReportGroupCode_(maHh), systemCode: getDamageReportSystemFromGroup_(getDamageReportGroupCode_(maHh)) };
        const bdDate = parseDateSafe(nk.Ngay_Gio_BD);
        if (!isWithinReportDateRange_(bdDate, dateRange, parseDateSafe)) return;
        if (damageMode === 'CODE' && maHh !== damageValue) return;
        if (damageMode === 'GROUP' && hhInfo.groupCode !== damageValue) return;
        matched.push({ nk, maPt, maHh, hhInfo, ptInfo: ptMap[maPt] || {} });
    });

    const formatDate = function(value) {
        if (!value) return '';
        const d = parseDateSafe(value);
        return isNaN(d.getTime()) ? '' : Utilities.formatDate(d, Session.getScriptTimeZone(), 'dd/MM/yyyy HH:mm:ss');
    };
    const details = matched
        .map((item, index) => ({
            stt: index + 1,
            maNk: String(item.nk.Ma_NK || '').trim(),
            repairCategory: reportRepairCategory_(item.nk.Loai_SC),
            maPt: item.maPt,
            tenPt: item.ptInfo.tenPt || '',
            nhomPt: item.ptInfo.nhomPt || '',
            maHh: item.maHh,
            tenHh: item.hhInfo.tenHh || '',
            nhomMaHh: item.hhInfo.groupCode,
            hdTruocSc: String(item.nk.HD_Truoc_SC || '').trim(),
            ngayGioBD: formatDate(item.nk.Ngay_Gio_BD),
            ngayGioHT: item.nk.Ngay_Gio_HT ? formatDate(item.nk.Ngay_Gio_HT) : '',
            moTaHh: String(item.nk.Mo_Ta_HH || '').trim(),
            ketQuaSc: String(item.nk.Ket_Qua_SC || '').trim(),
            trangThai: String(item.nk.Trang_Thai || '').trim()
        }))
        .sort((a, b) => compareMaNK(a.maNk, b.maNk));

    const incCount = function(map, key, label, shortLabel, extra) {
        if (!key) return;
        if (!map[key]) map[key] = Object.assign({ key: key, label: label || key, shortLabel: shortLabel || label || key, count: 0 }, extra || {});
        map[key].count += 1;
    };

    let rows = [];
    if (mode === 'PT_CODE') {
        rows = details;
    } else if (mode === 'PT_GROUP') {
        const map = {};
        matched.forEach(item => incCount(map, item.maHh, item.maHh, getDamageReportShortCode_(item.maHh), { maHh: item.maHh, tenHh: item.hhInfo.tenHh, nhomMaHh: item.hhInfo.groupCode }));
        rows = Object.values(map).sort((a, b) => b.count - a.count || a.key.localeCompare(b.key));
    } else if (mode === 'PT_ALL') {
        const map = {};
        matched.forEach(item => incCount(map, item.hhInfo.groupCode, item.hhInfo.groupCode, getDamageReportSystemFromGroup_(item.hhInfo.groupCode), { nhomMaHh: item.hhInfo.groupCode }));
        rows = Object.values(map).sort((a, b) => b.count - a.count || a.key.localeCompare(b.key));
    } else if (mode === 'GROUP_CODE' || mode === 'GROUP_GROUP' || mode === 'ALL_CODE' || mode === 'ALL_GROUP') {
        const map = {};
        matched.forEach(item => incCount(map, item.maPt, item.maPt, item.maPt, { maPt: item.maPt, tenPt: item.ptInfo.tenPt || '' }));
        rows = Object.values(map).sort((a, b) => b.count - a.count || a.key.localeCompare(b.key));
    } else if (mode === 'GROUP_ALL' || mode === 'ALL_ALL') {
        const groupSet = {};
        matched.forEach(item => { if (item.hhInfo.groupCode) groupSet[item.hhInfo.groupCode] = true; });
        const groups = Object.keys(groupSet).sort();
        const matrix = {};
        selectedPts.forEach(maPt => {
            const matrixKey = mode === 'ALL_ALL' ? ((ptMap[maPt] && ptMap[maPt].nhomPt) || 'Chưa xác định') : maPt;
            if (!matrix[matrixKey]) {
                matrix[matrixKey] = mode === 'ALL_ALL'
                    ? { nhomPt: matrixKey, total: 0, counts: {} }
                    : { maPt: maPt, tenPt: (ptMap[maPt] && ptMap[maPt].tenPt) || '', total: 0, counts: {} };
                groups.forEach(g => matrix[matrixKey].counts[g] = 0);
            }
        });
        matched.forEach(item => {
            const matrixKey = mode === 'ALL_ALL' ? (item.ptInfo.nhomPt || 'Chưa xác định') : item.maPt;
            if (!matrix[matrixKey] || !item.hhInfo.groupCode) return;
            matrix[matrixKey].counts[item.hhInfo.groupCode] = (matrix[matrixKey].counts[item.hhInfo.groupCode] || 0) + 1;
            matrix[matrixKey].total += 1;
        });
        rows = Object.values(matrix).filter(row => row.total > 0).sort((a, b) => b.total - a.total || String(a.maPt || a.nhomPt).localeCompare(String(b.maPt || b.nhomPt)));
        rows.groups = groups;
    }

    const usedSystemCodes = {};
    matched.forEach(item => {
        if (item.hhInfo.systemCode) usedSystemCodes[item.hhInfo.systemCode] = systemNameByCode[item.hhInfo.systemCode] || item.hhInfo.nhomHh || item.hhInfo.systemCode;
    });
    const legend = Object.keys(usedSystemCodes).sort().map(code => ({ code: code, name: usedSystemCodes[code] }));

    return saveReportResultCache_(cacheEntry, {
        success: true,
        mode: mode,
        filters: { startDate: startDateString, endDate: endDateString, ptMode: ptMode, ptValue: ptValue, damageMode: damageMode, damageValue: damageValue },
        rows: rows,
        details: details,
        legend: legend,
        groups: rows.groups || [],
        total: details.length
    });
}

/**
 * Xuất báo cáo Nhóm hư hỏng theo đúng bộ lọc và dữ liệu server.
 * File gồm bảng tổng hợp đang hiển thị và danh sách phiếu chi tiết để đối chiếu.
 * @param {Object} params Bộ lọc của getDamageGroupReportData.
 * @returns {string} CSV UTF-8 có BOM; client có thể tải CSV hoặc chuyển thành XLSX.
 */
function exportDamageGroupReport(params) {
    requireManagerSession_();
    params = params || {};
    const result = getDamageGroupReportData(params);
    if (!result || result.success !== true) {
        throw new Error((result && result.message) || 'Không tạo được dữ liệu báo cáo nhóm hư hỏng.');
    }
    if (!Array.isArray(result.details) || result.details.length === 0) return '';

    const esc = function(value) {
        return '"' + String(value === null || value === undefined ? '' : value).replace(/"/g, '""') + '"';
    };
    const csvLine = function(values) {
        return values.map(esc).join(',');
    };
    const formatFilterDate = function(value) {
        const date = parseDateSafe(value);
        return date && !isNaN(date.getTime())
            ? Utilities.formatDate(date, Session.getScriptTimeZone(), 'dd/MM/yyyy')
            : String(value || '');
    };
    const filters = result.filters || {};
    const lines = [
        csvLine(['BÁO CÁO NHÓM MÃ HƯ HỎNG']),
        csvLine(['Thời gian báo cáo', formatFilterDate(filters.startDate), 'đến', formatFilterDate(filters.endDate)]),
        csvLine(['Phạm vi phương tiện', filters.ptMode === 'ALL' ? 'Tất cả phương tiện' : (filters.ptMode === 'GROUP' ? 'Nhóm phương tiện' : 'Từng phương tiện'), filters.ptValue || '']),
        csvLine(['Phạm vi hư hỏng', filters.damageMode === 'ALL' ? 'Tất cả' : (filters.damageMode === 'GROUP' ? 'Nhóm hư hỏng' : 'Từng mã hư hỏng'), filters.damageValue || '']),
        ''
    ];

    if (result.mode === 'ALL_ALL') {
        const groups = Array.isArray(result.groups) ? result.groups : [];
        const equipmentGroups = Array.isArray(result.rows) ? result.rows : [];
        lines.push(csvLine(['BẢNG TỔNG HỢP']));
        lines.push(csvLine(['Nhóm hư hỏng'].concat(equipmentGroups.map(function(row) {
            return row.nhomPt || '';
        })).concat(['Tổng số lần'])));
        groups.forEach(function(group) {
            const counts = equipmentGroups.map(function(row) {
                return row.counts && row.counts[group] ? row.counts[group] : 0;
            });
            lines.push(csvLine([group].concat(counts).concat([counts.reduce(function(sum, value) { return sum + Number(value || 0); }, 0)])));
        });
        lines.push(csvLine(['Tổng'].concat(equipmentGroups.map(function(row) {
            return row.total || 0;
        })).concat([equipmentGroups.reduce(function(sum, row) { return sum + Number(row.total || 0); }, 0)])));
        lines.push('');
    } else if (result.mode === 'GROUP_ALL') {
        const groups = Array.isArray(result.groups) ? result.groups : [];
        lines.push(csvLine(['BẢNG TỔNG HỢP']));
        lines.push(csvLine(['Mã PT', 'Tên PT'].concat(groups).concat(['Tổng số lần'])));
        (result.rows || []).forEach(function(row) {
            const identity = [row.maPt || '', row.tenPt || ''];
            lines.push(csvLine(identity.concat(groups.map(function(group) {
                return row.counts && row.counts[group] ? row.counts[group] : 0;
            })).concat([row.total || 0])));
        });
        lines.push('');
    } else if (result.mode !== 'PT_CODE') {
        const labelHeader = result.mode === 'PT_GROUP'
            ? 'Mã hư hỏng'
            : (result.mode === 'PT_ALL' ? 'Nhóm mã hư hỏng' : 'Mã PT');
        lines.push(csvLine(['BẢNG TỔNG HỢP']));
        lines.push(csvLine(['STT', labelHeader, 'Tên/diễn giải', 'Số lần']));
        (result.rows || []).forEach(function(row, index) {
            const label = row.maHh || row.nhomMaHh || row.maPt || row.key || '';
            const description = row.tenHh || row.tenPt || row.label || '';
            lines.push(csvLine([index + 1, label, description, row.count || 0]));
        });
        lines.push('');
    }

    lines.push(csvLine(['DANH SÁCH PHIẾU CHI TIẾT']));
    lines.push(csvLine([
        'STT', 'Mã NK', 'Mã PT', 'Tên PT', 'Nhóm PT', 'Mã hư hỏng', 'Tên hư hỏng', 'Nhóm mã hư hỏng',
        'Hoạt động trước sửa chữa', 'Bắt đầu', 'Hoàn thành', 'Mô tả hư hỏng',
        'Kết quả sửa chữa', 'Trạng thái'
    ]));
    result.details.forEach(function(row, index) {
        lines.push(csvLine([
            index + 1,
            row.maNk,
            row.maPt,
            row.tenPt,
            row.nhomPt,
            row.maHh,
            row.tenHh,
            row.nhomMaHh,
            row.hdTruocSc,
            row.ngayGioBD,
            row.ngayGioHT,
            row.moTaHh,
            row.ketQuaSc,
            row.trangThai
        ]));
    });

    return '\uFEFF' + lines.join('\n');
}
// --- THÊM HÀM TÍNH TOÁN TỔNG HỢP (generatePerformanceSummary) TRONG Code.gs ---
function getReportSheetNames_() {
    const cacheKey = '__REPORT_AVAILABLE_SHEET_NAMES__';
    if (Array.isArray(EXEC_DATA_CACHE[cacheKey])) return EXEC_DATA_CACHE[cacheKey];
    let names = [];
    try {
        names = getSS_().getSheets().map(function(sheet) { return sheet.getName(); });
    } catch (e) {}
    EXEC_DATA_CACHE[cacheKey] = names;
    return names;
}

function getPerformanceRepairSheetNames_() {
    const names = [SHEET_NAMES.NK_SC];
    getReportSheetNames_().forEach(function(name) {
        if (/^NK_SC_\d{4}$/.test(name) && names.indexOf(name) === -1) names.push(name);
    });
    return names;
}

function getHourReportDependencySheetNames_() {
    const names = [SHEET_NAMES.LS_GIO_HD];
    getReportSheetNames_().forEach(function(name) {
        if (/^LS_GIO_HD_\d{4}$/.test(name) && names.indexOf(name) === -1) names.push(name);
    });
    return names;
}

/**
 * Chuyển mốc giờ sang chuỗi trước khi trả về giao diện.
 * google.script.run không thể tuần tự hóa đối tượng Date trong payload.
 */
function formatPerformanceHourBoundaryForClient_(value) {
    if (value === null || value === undefined || value === '') return null;
    const date = parseDateSafe(value);
    if (isNaN(date.getTime())) return null;
    return Utilities.formatDate(date, Session.getScriptTimeZone(), 'dd/MM/yyyy HH:mm');
}

// Các báo cáo hiệu suất chỉ dùng những trường này. Đọc hình chiếu
// nhỏ giảm dung lượng truyền từ Google Sheets mà không thay đổi công thức.
const PERFORMANCE_REPAIR_COLUMNS_ = Object.freeze([
    'Ma_NK',
    'Ma_PT_Ref',
    'Loai_SC',
    'Ngay_Gio_BD',
    'Ngay_Gio_HT',
    'Trang_Thai'
]);
const PERFORMANCE_HOUR_COLUMNS_ = Object.freeze([
    'Ma_LSGH',
    'Ma_PT_Ref',
    'Ngay_Ghi_Nhan',
    'Chi_So_Moi',
    'Chi_So_Cu',
    'Loai_Ghi_Nhan'
]);

/**
 * Lấy các phiếu hư hỏng có thời gian dừng giao với kỳ báo cáo.
 * Cần đọc cả phiếu bắt đầu trước kỳ vì phần dừng kéo dài
 * vào kỳ vẫn làm giảm Availability.
 */
function getPerformanceOverlapRepairData_(startDateString, endDateString, repairSheetNames, includePlanned) {
    const startDate = parseDateSafe(startDateString);
    const endDate = parseDateSafe(endDateString);
    startDate.setHours(0, 0, 0, 0);
    endDate.setHours(23, 59, 59, 999);
    if (isNaN(startDate.getTime()) || isNaN(endDate.getTime()) || startDate > endDate) {
        throw new Error('Khoảng thời gian báo cáo không hợp lệ.');
    }

    const uniqueRows = new Map();
    (repairSheetNames || getPerformanceRepairSheetNames_()).forEach(function(sheetName) {
        let rows = [];
        rows = getProjectedSheetData_(sheetName, PERFORMANCE_REPAIR_COLUMNS_) || [];
        rows.forEach(function(row) {
            const loaiSC = String(row.Loai_SC || '').trim();
            const isBreakdown = loaiSC === 'Đột xuất (Đang hoạt động)' || loaiSC === 'Chủ động (Không hoạt động)';
            const isPlanned = loaiSC === 'Sửa chữa có kế hoạch' || loaiSC === 'Kế hoạch từ Đột xuất' || loaiSC === 'Kế hoạch từ Chủ động';
            if (!isBreakdown && !(includePlanned && isPlanned)) return;
            const bdTime = getReportRowDateMs_(row, 'Ngay_Gio_BD');
            if (isNaN(bdTime) || bdTime > endDate.getTime()) return;

            const status = String(row.Trang_Thai || '').trim().toLowerCase();
            const completed = status === 'hoàn thành' || status === 'đã chuyển đổi';
            const parsedHtTime = completed && row.Ngay_Gio_HT ? getReportRowDateMs_(row, 'Ngay_Gio_HT') : NaN;
            const htTime = !isNaN(parsedHtTime) ? parsedHtTime : Math.min(endDate.getTime(), Date.now());
            if (htTime < startDate.getTime()) return;

            const key = String(row.Ma_NK || '').trim() || [
                String(row.Ma_PT_Ref || '').trim(),
                String(row.Ngay_Gio_BD || ''),
                loaiSC
            ].join('|');
            if (!uniqueRows.has(key)) uniqueRows.set(key, row);
        });
    });
    return Array.from(uniqueRows.values());
}

/**
 * Tính toán Báo cáo Tổng hợp Hiệu suất (OEE/Availability) theo yêu cầu.
 * @param {string} startDateString Ngày BĐ.
 * @param {string} endDateString Ngày KT.
 * @param {string} filterLevel Cấp độ lọc (GROUP/INDIVIDUAL).
 * @param {string} filterValue Giá trị lọc (Nhom_PT/Ma_PT).
 * @returns {Array<object>} Bảng báo cáo tổng hợp.
 */

function generatePerformanceSummary(startDateString, endDateString, nhomPtFilter, options) {
    requireManagerSession_();
    const includeRawAvailability = options && options.includeRawAvailability === true;
    const performanceStart = parseDateSafe(startDateString);
    const performanceEnd = parseDateSafe(endDateString);
    if (isNaN(performanceStart.getTime()) || isNaN(performanceEnd.getTime()) || performanceStart.getTime() > performanceEnd.getTime()) {
        throw new Error('Khoảng thời gian báo cáo không hợp lệ.');
    }
    const performanceRepairSheets = getPerformanceRepairSheetNames_();
    const perfSummaryCacheEntry = tryGetReportResultCache_(
        'generatePerformanceSummary',
        {
            startDateString: startDateString,
            endDateString: endDateString,
            nhomPtFilter: nhomPtFilter,
            includeRawAvailability: includeRawAvailability,
            calculationVersion: 'PERFORMANCE_V7_PERIOD_REPAIR_HOURS_20261013',
            currentMinute: performanceEnd.getTime() >= new Date().setHours(0, 0, 0, 0) ? Math.floor(Date.now() / 60000) : null
        },
        performanceRepairSheets.concat([SHEET_NAMES.DM_PT]).concat(getHourReportDependencySheetNames_())
    );
    if (perfSummaryCacheEntry.hit) return perfSummaryCacheEntry.value;
    const allNkScData = getCombinedDataByRange_(
        SHEET_NAMES.NK_SC,
        startDateString,
        endDateString,
        'Ngay_Gio_BD',
        PERFORMANCE_REPAIR_COLUMNS_
    );
    const overlapRepairData = getPerformanceOverlapRepairData_(startDateString, endDateString, performanceRepairSheets, true);
    const allPhuongTien = getCachedSheetData_(SHEET_NAMES.DM_PT);
    let allHourLogs = getCombinedDataByRange_(
        SHEET_NAMES.LS_GIO_HD,
        startDateString,
        endDateString,
        'Ngay_Ghi_Nhan',
        PERFORMANCE_HOUR_COLUMNS_
    );
    
    const endDate = parseDateSafe(endDateString);
    endDate.setHours(23, 59, 59, 999);
    const nhomPtName = nhomPtFilter || 'Tất cả Phương tiện'; // THAY ĐỔI CỐT LÕI 1: KHAI BÁO NHOM_PT_NAME
    // THAY ĐỔI CỐT LÕI 1: Lọc dữ liệu theo Nhóm PT
    // Báo cáo hiệu suất chỉ đánh giá đội phương tiện còn thuộc đơn vị.
    // PT đã Thanh lý/Chuyển đơn vị bị loại ngay từ danh mục để dữ liệu
    // sửa chữa hoặc đồng hồ lịch sử không đưa PT trở lại báo cáo.
    const eligiblePtList = allPhuongTien.filter(pt => isEquipmentAssignable_(pt));
    let filteredPtList = eligiblePtList;
    // ĐẢM BẢO LỌC CHỈ KHI CÓ GIÁ TRỊ VÀ KHÔNG PHẢI LÀ CHUỖI RỖNG
    const filterValue = String(nhomPtFilter).trim();
    
    if (filterValue !== '') { 
        filteredPtList = eligiblePtList.filter(pt => {
            const ptNhomPt = String(pt.Nhom_PT).trim();
            return ptNhomPt === filterValue;
        });
    }
    
    // Lấy danh sách Mã PT đã lọc
    const maPtList = filteredPtList.map(pt => String(pt.Ma_PT).trim());
    const maPtSet = new Set(maPtList);
    
    // Lọc dữ liệu NK_SC và Giờ HĐ theo danh sách PT đã lọc
    const filteredNkScData = allNkScData.filter(nk => maPtSet.has(String(nk.Ma_PT_Ref).trim()));
    const filteredOverlapRepairs = overlapRepairData.filter(nk => maPtSet.has(String(nk.Ma_PT_Ref).trim()));
    const periodRepairHours = repairHoursByPtInPeriod_(filteredOverlapRepairs, startDateString, endDateString);
    const filteredHourLogs = allHourLogs.filter(log => maPtSet.has(String(log.Ma_PT_Ref).trim()));
        
    // THAY ĐỔI CỐT LÕI 2: Gọi hàm tính toán MTTR/MTBF/Availl
    const analysisResult = calculateMTTR_MTBF_(
        filteredNkScData, 
        filteredPtList,
        filteredHourLogs,
        filterValue, 
        'GROUP',
        startDateString,
        endDateString,
        { overlapRepairData: filteredOverlapRepairs }
    );
    
    const ptNameMap = {};
    allPhuongTien.forEach(pt => ptNameMap[String(pt.Ma_PT).trim()] = String(pt.Ten_PT).trim());

    // TỐI ƯU: Nhóm filteredNkScData theo Ma_PT_Ref trước khi map
    const repairsByPt = {};
    filteredNkScData.forEach(nk => {
        if (String(nk.Trang_Thai).trim() !== 'Hoàn Thành') return;
        const completedAtMs = getReportRowDateMs_(nk, 'Ngay_Gio_HT');
        if (isNaN(completedAtMs) || completedAtMs > endDate.getTime()) return;
        const maPt = String(nk.Ma_PT_Ref).trim();
        if (!repairsByPt[maPt]) repairsByPt[maPt] = [];
        repairsByPt[maPt].push(nk);
    });

    // THAY ĐỔI CỐT LÕI 3: Ánh xạ kết quả vào cấu trúc báo cáo mới (Hình 2)
    const reportData = analysisResult.Details_PT.map(pt => {
        
         // Lấy chi tiết sửa chữa từ Map đã nhóm (O(1))
        const ptRepairs = repairsByPt[pt.maPt] || [];
        
        const periodHours = periodRepairHours[pt.maPt] || { DX: 0, CD: 0, KH: 0 };
        let gioSuaDX = periodHours.DX, lanSuaDX = 0;
        let gioSuaCD = periodHours.CD, lanSuaCD = 0;
        let gioSuaKH = periodHours.KH, lanSuaKH = 0;
        
        ptRepairs.forEach(nk => {
            const loaiSC = String(nk.Loai_SC).trim();
            
            if (loaiSC === 'Đột xuất (Đang hoạt động)') {
                lanSuaDX++;
            } else if (loaiSC === 'Chủ động (Không hoạt động)') {
                lanSuaCD++;
            } else if (loaiSC === 'Sửa chữa có kế hoạch' ||
                       loaiSC === 'Kế hoạch từ Đột xuất'  ||
                       loaiSC === 'Kế hoạch từ Chủ động') {
                lanSuaKH++;
            }
        });
        
        // Lấy tổng giờ hoạt động trực tiếp từ calculation
        const gioHoatDong = pt.totalUptimeHoursRaw || 0;
        const hasBreakdown = pt.totalBreakdowns > 0;
        const hasCompletedBreakdown = pt.totalCompletedBreakdownRepairs > 0;
        const hourDataValid = pt.hourDataValid === true;
        const hasUptime = hourDataValid && gioHoatDong > 0;

        const mttrDisplay = hasBreakdown
            ? (hasCompletedBreakdown ? pt.MTTR_Hours : 'Chưa có phiếu hoàn thành')
            : 'Không phát sinh sửa chữa';
        const mtbfDisplay = !hourDataValid
            ? 'Dữ liệu giờ chưa hợp lệ'
            : (!hasUptime
                ? 'Không phát sinh giờ HĐ'
                : (hasBreakdown ? pt.MTBF_Hours : 'Không phát sinh hư hỏng'));
        const mbiDisplay = hasUptime && pt.MBI_Ratio !== null
            ? (parseFloat(pt.MBI_Ratio) * 100).toFixed(2) + '%'
            : (!hourDataValid ? 'Dữ liệu giờ chưa hợp lệ' : 'Không phát sinh giờ HĐ');
        const opAvailDisplay = hasUptime && pt.Op_Avail !== null
            ? (parseFloat(pt.Op_Avail) * 100).toFixed(2) + '%'
            : (!hourDataValid ? 'Dữ liệu giờ chưa hợp lệ' : 'Không phát sinh giờ HĐ');
        const techAvailDisplay = hasUptime && pt.Tech_Avail !== null
            ? (parseFloat(pt.Tech_Avail) * 100).toFixed(2) + '%'
            : (!hourDataValid
                ? 'Dữ liệu giờ chưa hợp lệ'
                : (!hasUptime ? 'Không phát sinh giờ HĐ' : 'Chưa đủ dữ liệu MTTR'));
        if (!maPtSet.has(pt.maPt)) return null;
        return {
            Ma_PT: pt.maPt,
            Ten_PT: ptNameMap[pt.maPt] || pt.maPt,
            Tuoi_PT: pt.ageKnown === true ? pt.ptAge : 'Chưa xác định',
            Thang_bao_cao: Utilities.formatDate(endDate, Session.getScriptTimeZone(), 'MM/yyyy'), 
            
            // Cột Hình 2
            Gio_sua_DX: gioSuaDX.toFixed(2),
            Lan_sua_DX: lanSuaDX,
            Gio_sua_CD: gioSuaCD.toFixed(2),
            Lan_sua_CD: lanSuaCD,
            Gio_sua_KH: gioSuaKH.toFixed(2),
            Lan_sua_KH: lanSuaKH,
            Gio_hoat_dong: hourDataValid ? gioHoatDong.toFixed(2) : 'Dữ liệu giờ chưa hợp lệ',

            // Dữ liệu số thô dùng lại cho các báo cáo kết hợp. Không hiển thị
            // và không thay đổi công thức/điểm của Báo cáo hiệu suất tổng hợp.
            Gio_hoat_dong_raw: hourDataValid ? gioHoatDong : null,
            Gio_dung_SC_DX_CD_raw: hourDataValid ? Number(pt.totalDowntimeHoursRaw || 0) : null,
            Op_Avail_raw: hourDataValid && pt.Op_Avail !== null ? Number(pt.Op_Avail) : null,
            
            MTTR: mttrDisplay,
            MTBF: mtbfDisplay,
            MBI: mbiDisplay,
            Tech_Avail: techAvailDisplay,
            Op_Avail: opAvailDisplay,
            Diem_Hieu_Suat: pt.Performance_Score !== null ? pt.Performance_Score : 'Chưa đủ dữ liệu',
            Danh_Gia: pt.evaluationLabel,
            Trang_Thai_Du_Lieu: pt.evaluationCode,
            
            // Dữ liệu ẨN cho Modal
            Modal_Data: {
                ptAge: pt.ptAge, 
                Co_Tuoi_Hop_Le: pt.ageKnown === true,
                Nhom_He_So_Tuoi: pt.Age_Factor_Label,
                Danh_Gia: pt.evaluationLabel,
                Diem_Hieu_Suat: pt.Performance_Score,
                Trang_Thai_Du_Lieu: pt.evaluationCode,
                Co_Thay_Dong_Ho: pt.hasMeterChange,
                Gio_HĐ_Tam_Tinh: pt.hourDataPartial === true,
                Dung_Moc_Dau_Thay_The: pt.hourUsedStartFallback === true,
                Dung_Moc_Cuoi_Thay_The: pt.hourUsedEndFallback === true,
                Ngay_Thay_Dong_Ho: pt.hourMeterChangeDates || [],
                Trang_Thai_Gio: pt.hourDataStatus,
                Moc_Dau_Gio: pt.hourStartLog ? formatPerformanceHourBoundaryForClient_(pt.hourStartLog.Ngay_Ghi_Nhan) : null,
                Moc_Cuoi_Gio: pt.hourEndLog ? formatPerformanceHourBoundaryForClient_(pt.hourEndLog.Ngay_Ghi_Nhan) : null,
               // --- THỰC TẾ & CHUẨN (MTTR/MTBF) ---
                MTTR_Thuc_Te: mttrDisplay,
                MTTR_Chuan: pt.MTTR_Adj_Hours,
                MTTR_Phan_Tram: pt.MTTR_vs_Adj_Percent,
                MTTR_Diem: pt.MTTR_Score,
                MTBF_Thuc_Te: mtbfDisplay,
                MTBF_Chuan: pt.MTBF_Adj_Hours,
                MTBF_Phan_Tram: pt.MTBF_vs_Adj_Percent,
                MTBF_Diem: pt.MTBF_Score,
                
                // --- THỰC TẾ & CHUẨN (AVAIL) ---
                Op_Avail_Thuc_Te: pt.Op_Avail !== null ? (parseFloat(pt.Op_Avail) * 100).toFixed(2) : opAvailDisplay,
                Op_Avail_Chuan: pt.Op_Avail_Adj !== null ? (parseFloat(pt.Op_Avail_Adj) * 100).toFixed(2) : null,
                Op_Avail_Phan_Tram: pt.Op_Avail_vs_Adj_Percent,
                Op_Avail_Diem: pt.Op_Avail_Score,
                Tech_Avail_Thuc_Te: pt.Tech_Avail !== null ? (parseFloat(pt.Tech_Avail) * 100).toFixed(2) : techAvailDisplay,
                Tech_Avail_Chuan: pt.Tech_Avail_Adj !== null ? (parseFloat(pt.Tech_Avail_Adj) * 100).toFixed(2) : null,
                Tech_Avail_Phan_Tram: pt.Tech_Avail_vs_Adj_Percent,

                // THAY ĐỔI CỐT LÕI 5: THÊM DỮ LIỆU MBI VÀO MODAL
                MBI_Thuc_Te: pt.MBI_Ratio !== null ? (parseFloat(pt.MBI_Ratio) * 100).toFixed(2) : mbiDisplay,
                MBI_Chuan: pt.MBI_Adj !== null ? (parseFloat(pt.MBI_Adj) * 100).toFixed(2) : null,
                MBI_Phan_Tram: pt.MBI_vs_Adj_Percent,
                MBI_He_So: (parseFloat(pt.MTTR_Factor) / parseFloat(pt.MTBF_Factor)).toFixed(2),
                
                // --- HỆ SỐ ĐIỀU CHỈNH (CHUẨN HÓA) ---
                MTTR_He_So: pt.MTTR_Factor, 
                MTBF_He_So: pt.MTBF_Factor,
                AVAIL_He_So: pt.AVAIL_Factor, // SỬ DỤNG TÊN CHUẨN HÓA CHO AVAIL
                
            }
        };
    }).filter(row => row !== null); // LỌC BỎ CÁC GIÁ TRỊ NULL

    // Giữ gói dữ liệu của Báo cáo hiệu suất hiện hành gọn như trước. Ba
    // trường số thô chỉ trả cho báo cáo kết hợp khi được yêu cầu rõ ràng.
    if (!includeRawAvailability) {
        reportData.forEach(row => {
            delete row.Gio_hoat_dong_raw;
            delete row.Gio_dung_SC_DX_CD_raw;
            delete row.Op_Avail_raw;
        });
    }

    return saveReportResultCache_(perfSummaryCacheEntry, {
        reportData: reportData, // Dữ liệu báo cáo chính
        warnings: analysisResult.warnings, // Mảng cảnh báo
        nhomPtName: nhomPtName
    });
}
/**
 * Xuất Báo cáo Hiệu suất ra chuỗi CSV.
 * Server tự tính toán lại từ tham số — KHÔNG nhận reportData từ client
 * để tránh giới hạn 50KB của GAS khi truyền dữ liệu lớn.
 * @param {string} startDateString Ngày bắt đầu (yyyy-MM-dd).
 * @param {string} endDateString Ngày kết thúc (yyyy-MM-dd).
 * @param {string} nhomPtFilter Nhóm PT lọc ('' = tất cả).
 * @returns {string} Chuỗi CSV có BOM UTF-8.
 */

function exportPerformanceSummary(startDateString, endDateString, nhomPtFilter, summaryFilter, tableMode) {
    requireManagerSession_();
    // Gọi lại generatePerformanceSummary — nhất quán với nút "Tạo báo cáo"
    var result = generatePerformanceSummary(startDateString, endDateString, nhomPtFilter || '');
    var reportData = (result && result.reportData) ? result.reportData : [];
    var selectedFilter = String(summaryFilter || 'ALL').toUpperCase();
    var selectedMode = String(tableMode || 'OVERVIEW').toUpperCase() === 'REPAIR' ? 'REPAIR' : 'OVERVIEW';
    var categoryForExport = function(row) {
        var score = parseFloat(row.Diem_Hieu_Suat);
        if (['INVALID_HOUR_DATA', 'ZERO_UPTIME'].indexOf(String(row.Trang_Thai_Du_Lieu || '')) >= 0 || !Number.isFinite(score)) return 'DATA';
        if (row.Danh_Gia === 'Tốt') return 'GOOD';
        if (row.Danh_Gia === 'Đạt') return 'PASS';
        if (row.Danh_Gia === 'Theo dõi') return 'WATCH';
        return 'BAD';
    };
    if (selectedFilter !== 'ALL') reportData = reportData.filter(function(row) { return categoryForExport(row) === selectedFilter; });
 
    if (!reportData || reportData.length === 0) {
        return '';
    }
 
    // Helper nội bộ — escape CSV value (không dùng hàm ngoài)
    var esc = function(v) {
        return '"' + String(v === null || v === undefined ? '' : v).replace(/"/g, '""') + '"';
    };
 
    var headers = selectedMode === 'OVERVIEW'
      ? ['Mã PT', 'Tên PT', 'Tuổi', 'Giờ HĐ', 'MTTR', 'MTBF', 'Op Avail', 'Điểm', 'Xếp loại']
      : ['Mã PT', 'Tên PT', 'Giờ sửa ĐX', 'Lần ĐX', 'Giờ sửa CĐ', 'Lần CĐ', 'Giờ sửa KH', 'Lần KH', 'MBI', 'Tech Avail', 'Trạng thái dữ liệu'];
 
    var csvRows = [];
    csvRows.push('"BÁO CÁO TỔNG HỢP VỀ HIỆU SUẤT PHƯƠNG TIỆN"');
    csvRows.push('"Thời gian báo cáo từ: ' + startDateString + ' đến: ' + endDateString + '"');
    var filterLabels = { ALL: 'Tất cả', GOOD: 'Tốt', PASS: 'Đạt', WATCH: 'Theo dõi', BAD: 'Cần cải thiện', DATA: 'Dữ liệu cần kiểm tra' };
    csvRows.push(esc('Nội dung: ' + (selectedMode === 'OVERVIEW' ? 'Tổng quan hiệu suất' : 'Chi tiết sửa chữa') + ' | Thẻ: ' + (filterLabels[selectedFilter] || 'Tất cả') + ' | Số PT: ' + reportData.length));
    csvRows.push(headers.join(','));
 
    reportData.forEach(function(row) {
        var modalData = row.Modal_Data || {};
        // Đánh giá đã được quyết định tại lớp tính toán. Không được mặc định
        // N/A/giá trị không phải số thành "Tốt" khi xuất file.
        var danhGia = String(row.Danh_Gia || modalData.Danh_Gia || 'Chưa đủ dữ liệu').trim();
 
        var hourStatus = (modalData.Dung_Moc_Dau_Thay_The === true || modalData.Dung_Moc_Cuoi_Thay_The === true)
          ? 'Đã tính – mốc thay thế'
          : (categoryForExport(row) === 'DATA' ? 'Dữ liệu giờ chưa hợp lệ' : 'Đã tính – đủ mốc');
        var values = selectedMode === 'OVERVIEW'
          ? [esc(row.Ma_PT), esc(row.Ten_PT), esc(row.Tuoi_PT), row.Gio_hoat_dong, row.MTTR, row.MTBF, esc(row.Op_Avail), row.Diem_Hieu_Suat === 'Chưa đủ dữ liệu' ? '' : row.Diem_Hieu_Suat, esc(danhGia)]
          : [esc(row.Ma_PT), esc(row.Ten_PT), row.Gio_sua_DX, row.Lan_sua_DX, row.Gio_sua_CD, row.Lan_sua_CD, row.Gio_sua_KH, row.Lan_sua_KH, esc(row.MBI), esc(row.Tech_Avail), esc(hourStatus)];
        csvRows.push(values.join(','));
    });
 
    var BOM = '\uFEFF';
    return BOM + csvRows.join('\n');
}

/**
 * Chuyển đổi dữ liệu Báo cáo thời gian hư hỏng thành chuỗi CSV.
 */
function exportBreakdownReport(startDateString, endDateString, filterLevel = 'ALL', nhomPtFilter = '', maPtFilter = '', summaryFilter = 'ALL') {
    requireManagerSession_();
    const filterValue = filterLevel === 'GROUP' ? nhomPtFilter : (filterLevel === 'INDIVIDUAL' ? maPtFilter : '');
    const reportData = getBreakdownReportData(startDateString, endDateString, filterLevel, filterValue, true); // Yêu cầu trả về ngày định dạng sẵn
    if (!reportData || !Array.isArray(reportData.details) || reportData.details.length === 0) return '';
    const selectedSummaryFilter = String(summaryFilter || 'ALL').toUpperCase();
    const details = reportData.details.filter(row => {
        if (selectedSummaryFilter === 'ALL') return true;
        if (['DX', 'CD', 'KH', 'OTHER'].includes(selectedSummaryFilter)) return row.repairCategory === selectedSummaryFilter;
        if (selectedSummaryFilter === 'IN_PROGRESS') return row.durationState === 'IN_PROGRESS';
        return true;
    });
    if (details.length === 0) return '';
    
    const headers = [
        'Mã NK', 'Mã PT', 'Mã hư hỏng', 'HĐ trước SC', 'Bắt đầu', 'Hoàn thành',
        'Thời gian DK HT', 'Thời gian đã sửa', 'Mô tả HH', 'Trạng thái'
    ];
    
    const tz = Session.getScriptTimeZone();
    const fmtDate = (s) => { try { const d = parseDateSafe(s); return isNaN(d.getTime()) ? s : Utilities.formatDate(d, tz, 'dd/MM/yyyy'); } catch(e) { return s; } };
    const csvRows = [];
    csvRows.push('"BÁO CÁO THỜI GIAN SỬA CHỮA CÁC PT"');
    csvRows.push(`"Từ ngày: ${fmtDate(startDateString)} đến ngày: ${fmtDate(endDateString)}"`);
    csvRows.push('"Phạm vi: Phiếu bắt đầu sửa chữa trong kỳ; thời gian tính từ bắt đầu đến hoàn thành."');
    csvRows.push('');
       
    const fmtDateTime = (s) => {
        if (!s || s === 'Đang sửa chữa') return s || '';
        try { const d = parseDateSafe(s); return isNaN(d.getTime()) ? s : Utilities.formatDate(d, tz, 'dd/MM/yyyy HH:mm:ss'); } catch(e) { return s; }
    };
    const filterLabels = { ALL: 'Tất cả', DX: 'Đột xuất', CD: 'Chủ động', KH: 'Kế hoạch', OTHER: 'Loại khác', IN_PROGRESS: 'Đang sửa chữa' };
    csvRows.push(`"Thẻ đang chọn: ${filterLabels[selectedSummaryFilter] || 'Tất cả'} | Số dòng xuất: ${details.length}"`);
    csvRows.push('');
    csvRows.push(headers.join(','));
        
    details.forEach(row => {
        const values = [
            `"${row.maNk}"`, `"${row.maPt}"`, `"${row.maHh || ''}"`, `"${row.hdTruocSc || ''}"`,
            `"${fmtDateTime(row.ngayGioBD)}"`, `"${fmtDateTime(row.ngayGioHT)}"`, `"${fmtDateTime(row.thoiGianDKHT)}"`,
            `"${row.thoiGianDaSua}"`, `"${(row.moTaHh || '').replace(/"/g, '""')}"`, `"${row.trangThai}"`
        ];
        csvRows.push(values.join(','));
    });
    
    const BOM = "\uFEFF"; 
    return BOM + csvRows.join('\n');
}
/**
 * Chuyển đổi dữ liệu Báo cáo trạng thái PT thành chuỗi CSV.
 */

function exportEquipmentStatusReport(reportType, nhomPtFilter) {
    requireManagerSession_();
    const reportData = getEquipmentStatusReportData(reportType, nhomPtFilter);
    let dataList = [];
    let headers = [];
    
    // THAY ĐỔI CỐT LÕI 1: Định nghĩa Map ánh xạ từ Tiêu đề CSV sang Key JS
    const headerToKeyMap = {
        'STT': '',
        'Mã PT': 'maPt',
        'Tên PT': 'tenPt',
        'Nhóm PT': 'nhomPt',
        'Trạng thái': 'trangThai',
        'Mã NK': 'activeRepairMaNk',
        'Loại SC': 'loaiSC',
        'Mã hư hỏng': 'maHh',
        'Mô tả HH': 'moTaHh',
        'TG BĐ SC': 'tgBdSc',
        'Thời gian SC': 'elapsedHoursFormatted',
        'Người báo cáo': 'nguoiBc'
    };
    
    if (reportType === 'active' || reportType === 'active_reserve') {
        dataList = reportData.activeReserve;
        headers = ['STT', 'Mã PT', 'Tên PT', 'Nhóm PT', 'Trạng thái'];
    } else if (reportType === 'repairing') {
        dataList = reportData.repairing;
        headers = ['STT', 'Mã PT', 'Tên PT', 'Nhóm PT', 'Mã NK', 'Loại SC', 'Mã hư hỏng', 'Mô tả HH', 'TG BĐ SC', 'Thời gian SC'];
    }
    
    if (!dataList || dataList.length === 0) return '';
    
    const reportTitles = {
        'active':         'BÁO CÁO TRẠNG THÁI PT - HOẠT ĐỘNG',
        'active_reserve': 'BÁO CÁO TRẠNG THÁI PT - HOẠT ĐỘNG',
        'repairing':      'BÁO CÁO TRẠNG THÁI PT - ĐANG SỬA CHỮA'
    };
    const titleText = reportTitles[reportType] || 'BÁO CÁO TRẠNG THÁI PT TẠI THỜI ĐIỂM BÁO CÁO';
    const todayStr = Utilities.formatDate(new Date(), Session.getScriptTimeZone(), 'dd/MM/yyyy HH:mm:ss');
    const sum = reportData.summary;
    const csvRows = [];
    csvRows.push(`"${titleText}"`);
    csvRows.push(`"Thời điểm báo cáo: ${todayStr}"`);
    csvRows.push(`"Tổng số PT: ${sum.total} | Hoạt động: ${sum.active} | Đang sửa chữa: ${sum.repairing}"`);
    csvRows.push('');
    csvRows.push(headers.join(','));
    
    dataList.forEach((row, rowIndex) => {
        const values = headers.map(header => {
            if (header === 'STT') return `"${rowIndex + 1}"`;
            const key = headerToKeyMap[header]; // Lấy key JS từ Map
            
            // Lấy giá trị an toàn
            let value = row[key] !== undefined ? String(row[key]) : '';

            if (header === 'Loại SC') {
                value = getRepairTypeDisplayName_(value);
            }
            
            // Fix "T" trong cột ngày giờ (tgBdSc)
            if (header === 'TG BĐ SC' && value && value.includes('T')) {
                try {
                    const d = parseDateSafe(value);
                    if (!isNaN(d.getTime())) value = Utilities.formatDate(d, Session.getScriptTimeZone(), 'dd/MM/yyyy HH:mm:ss');
                } catch(e) {}
            }
            
            return `"${value.replace(/"/g, '""')}"`;
        });
        csvRows.push(values.join(','));
    });
    
    const BOM = "\uFEFF"; 
    return BOM + csvRows.join('\n');
}
/**
 * Chuyển đổi dữ liệu Báo cáo Tình trạng SC Kế hoạch thành chuỗi CSV.
 */

function exportPlannedRepairStatus(startDateString, endDateString, filterLevel, nhomPtFilter, maPtFilter) {
    requireManagerSession_();
    const reportData = getPlannedRepairStatusData(startDateString, endDateString, filterLevel, nhomPtFilter, maPtFilter);
    const dataList = reportData.details;
    
    if (!dataList || dataList.length === 0) return '';
    
    const headers = [
        'Mã NK', 'Mã PT', 'Mã HH', 'Ngày KH BĐ', 'Ngày KH kết thúc ban đầu', 'Hạn KH hiện tại',
        'Ngày HT TT', 'Trạng thái', 'Số lần GH', 'Quá hạn (ngày)'
    ];
    
    const tz6 = Session.getScriptTimeZone();
    const fmtDate6 = (s) => { try { const d = parseDateSafe(s); return isNaN(d.getTime()) ? s : Utilities.formatDate(d, tz6, 'dd/MM/yyyy'); } catch(e) { return s; } };
    const formatExportDate = (value, pattern) => {
        const date = parseDateSafe(value);
        return Number.isFinite(date.getTime()) ? Utilities.formatDate(date, tz6, pattern) : '';
    };
    const csvRows = [];
    csvRows.push('"BÁO CÁO CÁC SỬA CHỮA CÓ KẾ HOẠCH"');
    csvRows.push(`"Từ ngày: ${fmtDate6(startDateString)} đến ngày: ${fmtDate6(endDateString)}"`);
    csvRows.push('"' + reportData.cards.map(card => card.label + ': ' + reportData[card.key]).join(' | ') + '"');
    csvRows.push('Chỉ tiêu,Tỷ lệ,Số phiếu,Tổng phiếu tính tỷ lệ,Phạm vi mẫu số');
    for (const rate of reportData.rates) {
        csvRows.push(['Tỷ lệ ' + rate.label,rate.percent == null ? '—' : rate.percent + '%',rate.count,rate.total,rate.basis].join(','));
    }
    csvRows.push('');
    csvRows.push(headers.join(','));
    
    dataList.forEach(row => {
        const values = [
            `"${row.maNk}"`, `"${row.maPt}"`, `"${row.maHH}"`, 
            `"${formatExportDate(row.ngayKHBD, 'dd-MM-yyyy HH:mm:ss')}"`,
            `"${formatExportDate(row.ngayKTBanDau, 'dd-MM-yyyy HH:mm:ss')}"`,
            `"${formatExportDate(row.hanHienTaiLuc, 'dd-MM-yyyy HH:mm:ss')}"`,
            `"${row.ngayHT ? formatExportDate(row.ngayHT, 'dd-MM-yyyy HH:mm') : 'Chưa hoàn thành'}"`,
            `"${row.trangThai}"`, `"${row.soLanGH}"`, row.daysFromDue ?? ''
        ];
        csvRows.push(values.join(','));
    });
    
    const BOM = "\uFEFF"; 
    return BOM + csvRows.join('\n');
}
/**
 * Lấy chi tiết các bản ghi giờ hoạt động cho một PT trong một khoảng thời gian.
 * @param {string} maPt Mã PT.
 * @param {string} startDateString Ngày BĐ (YYYY-MM-DD).
 * @param {string} endDateString Ngày KT (YYYY-MM-DD).
 * @returns {Array<object>} Danh sách các bản ghi LS_GIO_HD.
 */
function getIndividualHoursReportData(maPt, startDateString, endDateString) {
    requireManagerSession_();
    const allHourLogs = getCombinedDataByRange_(
        SHEET_NAMES.LS_GIO_HD,
        startDateString,
        endDateString,
        'Ngay_Ghi_Nhan',
        HOUR_REPORT_DETAIL_COLUMNS_
    );
    // SUA LOI: dung parseDateSafe (gio LOCAL) thay vi new Date() (parse theo UTC cho chuoi yyyy-MM-dd).
    // new Date('2026-05-31') = 31/05/2026 07:00:00 VN (UTC+7), trong khi getCombinedDataByRange
    // va findLatestLogsBatch ben duoi deu can mot moc 00:00:00 LOCAL giong nhau de tranh
    // tinh trung log nam dung tai 00:00:00 ngay bat dau (vua nam trong allHourLogs, vua duoc
    // findLatestLogsBatch lay lam baseline do lech mui gio).
    const startDate = parseDateSafe(startDateString);
    const endDate = parseDateSafe(endDateString);
    endDate.setHours(23, 59, 59, 999);
    if (isNaN(startDate.getTime()) || isNaN(endDate.getTime()) || startDate.getTime() > endDate.getTime()) {
        throw new Error('Khoảng thời gian báo cáo không hợp lệ.');
    }

    const maPtTrimmed = String(maPt).trim();

    // TỐI ƯU: Tạo map số hàng một lần duy nhất từ sheet chính để tránh quét sheet trong vòng lặp
    const mainHourData = getProjectedSheetData_(SHEET_NAMES.LS_GIO_HD, ['Ma_LSGH']);
    const rowMap = {};
    mainHourData.forEach((row, idx) => {
        rowMap[String(row.Ma_LSGH).trim()] = idx + 4; // Hàng bắt đầu từ 4
    });

    // Tìm bản ghi cận dưới (liền trước startDate) bằng findLatestLogsBatch
    const logsBeforeStart = findLatestLogsBatch([maPtTrimmed], startDate, 2);
    const baselineLog = logsBeforeStart[maPtTrimmed];

    // LỚP BẢO VỆ THỨ 2 (chống trùng dữ liệu):
    // Chỉ nối baselineLog vào nếu Ma_LSGH của nó CHƯA xuất hiện trong allHourLogs.
    // Trường hợp lệch múi giờ (hoặc log nằm đúng ranh giới startDate) khiến cùng 1 bản ghi
    // vừa được getCombinedDataByRange lấy vào allHourLogs, vừa được findLatestLogsBatch
    // trả về làm baseline → nếu không chặn ở đây sẽ hiển thị trùng 2 dòng giống nhau.
    let combinedLogs = allHourLogs;
    if (baselineLog) {
        const baselineMaLsgh = String(baselineLog.Ma_LSGH || '').trim();
        const alreadyInRange = allHourLogs.some(log => String(log.Ma_LSGH || '').trim() === baselineMaLsgh);
        if (!alreadyInRange) {
            combinedLogs = allHourLogs.concat([baselineLog]);
        }
    }

    const ptLogs = combinedLogs
        .filter(log => String(log.Ma_PT_Ref).trim() === maPtTrimmed)
        .map(log => ({
            ...log,
            Ngay_Ghi_Nhan_Time: parseDateSafe(log.Ngay_Ghi_Nhan).getTime()
        }))
        .sort((a, b) => a.Ngay_Ghi_Nhan_Time - b.Ngay_Ghi_Nhan_Time);
        
    // 2. Tìm bản ghi startLog (log gần nhất <= reportStartDateMs)
    const reportStartDateMs = startDate.getTime();
    let startLog = null;
    for (let i = ptLogs.length - 1; i >= 0; i--) {
        if (ptLogs[i].Ngay_Ghi_Nhan_Time <= reportStartDateMs) {
            startLog = ptLogs[i];
            break;
        }
    }

    // 2. Lọc các bản ghi từ startLog đến endDate
    const filteredLogsRaw = ptLogs.filter(log => {      
        const isAfterStartLog = startLog ? log.Ngay_Ghi_Nhan_Time >= startLog.Ngay_Ghi_Nhan_Time : true;
        const isBeforeEndDate = log.Ngay_Ghi_Nhan_Time <= endDate.getTime();
        
        return isAfterStartLog && isBeforeEndDate;
    });
    
    // LỚP BẢO VỆ THỨ 3 (lưới chống trùng cuối cùng):
    // Loại bỏ các bản ghi có cùng Ma_LSGH (mỗi log chỉ được hiển thị 1 lần),
    // bất kể nguyên nhân trùng phát sinh ở bước nào phía trên.
    const seenMaLsgh = new Set();
    const filteredLogs = filteredLogsRaw.filter(log => {
        const key = String(log.Ma_LSGH || '').trim();
        if (seenMaLsgh.has(key)) return false;
        seenMaLsgh.add(key);
        return true;
    });
    
     // 3. Chuẩn hóa và TÁCH DÒNG DỮ LIỆU
    const finalReportData = [];

    const formatDateTime = (val) => {
        if (!val) return '';
        const d = parseDateSafe(val);
        if (isNaN(d.getTime())) return String(val);
        // Trả về định dạng ISO để Client parse an toàn
        return Utilities.formatDate(d, Session.getScriptTimeZone(), "yyyy-MM-dd'T'HH:mm:ss");
    };

    filteredLogs.forEach(log => {
        const rawChiSoMoi = log.Chi_So_Moi;
        const rawChiSoCu = log.Chi_So_Cu;

        let chiSoMoi = (rawChiSoMoi !== null && rawChiSoMoi !== undefined && String(rawChiSoMoi).trim() !== '') ? parseFloat(rawChiSoMoi) : null;
        let chiSoCu = (rawChiSoCu !== null && rawChiSoCu !== undefined && String(rawChiSoCu).trim() !== '') ? parseFloat(rawChiSoCu) : null;
        
        const sourceRowNumber = rowMap[String(log.Ma_LSGH).trim()] || -1;
        const logDate = parseDateSafe(log.Ngay_Ghi_Nhan);
        const isArchived = sourceRowNumber < 4;
        const baseLog = {
            Ma_LSGH: String(log.Ma_LSGH).trim(),
            Ma_PT_Ref: String(log.Ma_PT_Ref).trim(),
            Ngay_Ghi_Nhan: formatDateTime(log.Ngay_Ghi_Nhan), 
            Loai_Ghi_Nhan: String(log.Loai_Ghi_Nhan).trim(),
            Chi_So_Cu: chiSoCu,
            Ghi_Chu: String(log.Ghi_Chu || '').trim(),
            // Dòng thuộc sheet năm chỉ đọc; không gửi thao tác sửa/xóa về sheet hiện hành.
            sheetRowNumber: sourceRowNumber,
            isArchived: isArchived,
            archiveYear: isArchived && !isNaN(logDate.getTime()) ? logDate.getFullYear() : null
        };

        if (baseLog.Loai_Ghi_Nhan === 'Thay mới đồng hồ giờ HD' && chiSoCu !== null) {
            // TÁCH DÒNG 1: Chỉ số cuối đồng hồ cũ
            finalReportData.push({
                ...baseLog,
                Ma_LSGH: baseLog.Ma_LSGH + '-CU', // Thêm hậu tố để phân biệt
                Chi_So_Moi: chiSoCu, // Ghi Chỉ số CŨ vào cột Chỉ số MỚI (để hiển thị)
                Loai_Ghi_Nhan: 'Chỉ số cuối ĐH cũ',
                Ghi_Chu: '---'
            });
            
            // TÁCH DÒNG 2: Chỉ số bắt đầu đồng hồ mới
            finalReportData.push({
                ...baseLog,
                Ma_LSGH: baseLog.Ma_LSGH, // Giữ nguyên Mã LSGH gốc
                Chi_So_Moi: chiSoMoi, // Ghi Chỉ số MỚI (0)
                Loai_Ghi_Nhan: 'Thay mới đồng hồ giờ HD',
                Ghi_Chu: baseLog.Ghi_Chu || 'Thay đồng hồ mới' // Thêm ghi chú rõ ràng
            });
        } else {
            // // DÒNG BÌNH THƯỜNG (Cập nhật định kỳ)
            finalReportData.push({
                ...baseLog,
                Chi_So_Moi: chiSoMoi,
            });
        }
    });
    
    return finalReportData;
}
// --- THÊM HÀM MỚI: LẤY BÁO CÁO TỔNG HỢP GIỜ HĐ ---
/**
 * Lấy dữ liệu báo cáo giờ hoạt động tổng hợp trong khoảng thời gian.
 */

function getEquipmentHoursReportData(startDateString, endDateString, nhomPtFilter, maPtFilter) {
    requireManagerSession_();
    const hoursCacheEntry = tryGetReportResultCache_(
        'getEquipmentHoursReportData',
        {
            startDateString: startDateString,
            endDateString: endDateString,
            nhomPtFilter: nhomPtFilter,
            maPtFilter: maPtFilter,
            calculationVersion: 'EQUIPMENT_HOURS_V4_INACTIVE_WITH_PERIOD_LOGS'
        },
        [SHEET_NAMES.DM_PT].concat(getHourReportDependencySheetNames_())
    );
    if (hoursCacheEntry.hit) return hoursCacheEntry.value;
    safeLog(`Code.gs: getEquipmentHoursReportData - Input: ${startDateString} to ${endDateString}`);
    var allPhuongTien = getCachedSheetData_(SHEET_NAMES.DM_PT);
    var allHourLogs = getCombinedDataByRange_(
        SHEET_NAMES.LS_GIO_HD,
        startDateString,
        endDateString,
        'Ngay_Ghi_Nhan'
    );
    var startDate = parseDateSafe(startDateString);
    var endDate = parseDateSafe(endDateString);
    endDate.setHours(23, 59, 59, 999);
   
    if (isNaN(startDate.getTime()) || isNaN(endDate.getTime()) || startDate.getTime() > endDate.getTime()) {
        safeLog(`Code.gs: getEquipmentHoursReportData - ERROR: Invalid dates parsed.`);
        throw new Error('Khoảng thời gian không hợp lệ.');
    }
    
    safeLog(`Code.gs: getEquipmentHoursReportData - Processing ${allPhuongTien.length} PTs and ${allHourLogs.length} logs.`);
    var groupedLogs = groupHourLogsByPt(allHourLogs);
    var filteredPtList = allPhuongTien.filter(function(pt) {
        var maPt = String(pt.Ma_PT).trim();
        var nhomPt = String(pt.Nhom_PT).trim();
        var isInactive = isEquipmentLiquidated_(pt) || isEquipmentTransferred_(pt);
        var hasLogInPeriod = Array.isArray(groupedLogs[maPt]) && groupedLogs[maPt].length > 0;
        if (isInactive && !hasLogInPeriod) return false;
        if (maPtFilter && maPtFilter !== '') return maPt === maPtFilter;
        if (nhomPtFilter && nhomPtFilter !== '') return nhomPt === nhomPtFilter;
        return true;
    });

    var ptList = filteredPtList.map(function(pt) { return String(pt.Ma_PT).trim(); });
    var logsBeforeStart = findLatestLogsBatch(ptList, startDate, 3); // Tăng lookback lên 3 năm cho chắc chắn

    var reportData = [];
    var hoursReportTimeZone = Session.getScriptTimeZone();
    var formatHoursReportDate = function(val) {
        if (!val) return 'N/A';
        var d = parseDateSafe(val);
        if (isNaN(d.getTime())) return 'N/A';
        return Utilities.formatDate(d, hoursReportTimeZone, "dd/MM/yyyy HH:mm:ss");
    };
    var formatHoursReportReading = function(val) {
        var parsed = parseFloat(val);
        return Number.isFinite(parsed) ? parsed.toFixed(2) : 'N/A';
    };
    var formatHoursReportDay = function(val) {
        var d = parseDateSafe(val);
        return isNaN(d.getTime()) ? 'N/A' : Utilities.formatDate(d, hoursReportTimeZone, 'dd/MM/yyyy');
    };
    var expectedStartDay = new Date(startDate);
    expectedStartDay.setDate(expectedStartDay.getDate() - 1);
    for (var i = 0; i < filteredPtList.length; i++) {
        var pt = filteredPtList[i];
        var maPt = String(pt.Ma_PT).trim();
        var ptLogs = groupedLogs[maPt] || [];

        var latestLog = logsBeforeStart[maPt];
        if (latestLog) {
             var val = latestLog.Ngay_Ghi_Nhan;
             var timeMs = parseDateSafe(val).getTime();
             if (ptLogs.length === 0 || timeMs < ptLogs[0].Ngay_Ghi_Nhan_Time) {
                 ptLogs.unshift({ ...latestLog, Ngay_Ghi_Nhan_Time: timeMs });
             }
        }

        var result = getHourLogForPeriod(maPt, startDate, endDate, ptLogs);
        var startLog = result.startLog;
        var endLog = result.endLog;
        var hasMeterChange = result.hasMeterChange === true;

        var noteParts = [];
        if (result.usedStartFallback === true) {
            noteParts.push(`Thiếu mốc đầu ${formatHoursReportDay(expectedStartDay)}.`);
        }
        if (result.usedEndFallback === true) {
            noteParts.push(`Thiếu mốc cuối ${formatHoursReportDay(endDate)}.`);
        }
        if (hasMeterChange && Array.isArray(result.meterChangeDates) && result.meterChangeDates.length) {
            noteParts.push(`Thay đồng hồ: ${result.meterChangeDates.join(', ')}.`);
        }
        if (result.isValid !== true) {
            if (result.dataStatus === 'MISSING_HOUR_LOGS') noteParts.push('Không có dữ liệu giờ hoạt động.');
            else if (result.dataStatus === 'MISSING_START_CLOSE') noteParts.push(`Thiếu mốc đầu ${formatHoursReportDay(expectedStartDay)}.`);
            else if (result.dataStatus === 'MISSING_END_CLOSE') noteParts.push(`Thiếu mốc cuối ${formatHoursReportDay(endDate)}.`);
            else if (result.dataStatus === 'INVALID_HOUR_SEQUENCE') noteParts.push(`Có ${(result.invalidSegments || []).length} khoảng chỉ số thiếu hoặc giảm bất hợp lệ; không tính giờ.`);
            else noteParts.push('Không đủ hai mốc hợp lệ để tính giờ.');
        }
        
        reportData.push({
            maPt: maPt,
            tenPt: String(pt.Ten_PT).trim(),
            nhomPt: String(pt.Nhom_PT).trim(),
            chiSoDau: startLog ? formatHoursReportReading(startLog.Chi_So_Moi) : 'N/A',
            ngayGhiDau: startLog ? formatHoursReportDate(startLog.Ngay_Ghi_Nhan) : 'N/A',
            chiSoCuoi: endLog ? formatHoursReportReading(endLog.Chi_So_Moi) : 'N/A',
            ngayGhiCuoi: endLog ? formatHoursReportDate(endLog.Ngay_Ghi_Nhan) : 'N/A',
            totalHours: result.isValid === true ? result.hours.toFixed(2) : null,
            diagnosticHours: result.diagnosticHours || 0,
            isValid: result.isValid === true,
            dataStatus: result.dataStatus,
            isPartialCurrentDay: result.isPartialCurrentDay === true,
            usedStartFallback: result.usedStartFallback === true,
            usedEndFallback: result.usedEndFallback === true,
            needsReview: result.isValid !== true || result.usedStartFallback === true || result.usedEndFallback === true,
            ghiChu: noteParts.join(' ')
        });
    }
    safeLog(`Code.gs: getEquipmentHoursReportData - COMPLETED: Generated ${reportData.length} rows.`);
    return saveReportResultCache_(hoursCacheEntry, reportData);
}
/**
 * Chuyển đổi dữ liệu Báo cáo giờ hoạt động thành chuỗi CSV.
 */
function exportEquipmentHoursReport(startDateString, endDateString, nhomPtFilter, maPtFilter) {
    requireManagerSession_();
    const tz7 = Session.getScriptTimeZone();
    const fmtDate7 = (s) => { try { const d = parseDateSafe(s); return isNaN(d.getTime()) ? s : Utilities.formatDate(d, tz7, 'dd/MM/yyyy'); } catch(e) { return s; } };
    const fmtDT7 = (s) => { try { const d = parseDateSafe(s); return isNaN(d.getTime()) ? s : Utilities.formatDate(d, tz7, 'dd/MM/yyyy HH:mm:ss'); } catch(e) { return s; } };
    const csvRows = [];
    csvRows.push('"BÁO CÁO GIỜ HOẠT ĐỘNG PHƯƠNG TIỆN"');
    csvRows.push(`"Từ ngày: ${fmtDate7(startDateString)} đến ngày: ${fmtDate7(endDateString)}"`);
    csvRows.push('');

    // Khi lọc theo từng PT: xuất chi tiết log từng bản ghi
    if (maPtFilter && maPtFilter.trim() !== '') {
        const detailData = getIndividualHoursReportData(maPtFilter, startDateString, endDateString);
        const allPt = getCachedSheetData_(SHEET_NAMES.DM_PT);
        const ptInfo = allPt.find(p => String(p.Ma_PT).trim() === maPtFilter.trim());
        const tenPt = ptInfo ? String(ptInfo.Ten_PT).trim() : maPtFilter;
        csvRows.push(`"PT: ${maPtFilter} - ${tenPt}"`);
        csvRows.push('');
        const headers = ['Mã LSGH', 'Chỉ số đồng hồ giờ', 'Chỉ số cuối ĐH cũ', 'Ngày ghi chỉ số', 'Loại ghi nhận', 'Ghi chú'];
        csvRows.push(headers.join(','));
        detailData.forEach(row => {
            const values = [
                `"${row.Ma_LSGH}"`, row.Chi_So_Moi !== null ? row.Chi_So_Moi : '',
                row.Chi_So_Cu !== null && row.Chi_So_Cu !== undefined ? row.Chi_So_Cu : '',
                `"${fmtDT7(row.Ngay_Ghi_Nhan)}"`, `"${row.Loai_Ghi_Nhan}"`, `"${(row.Ghi_Chu || '').replace(/"/g, '""')}"`
            ];
            csvRows.push(values.join(','));
        });
        const BOM = "\uFEFF";
        return BOM + csvRows.join('\n');
    }

    // Chế độ tổng hợp (tất cả PT hoặc theo nhóm)
    const reportData = getEquipmentHoursReportData(startDateString, endDateString, nhomPtFilter, maPtFilter);
    if (!reportData || reportData.length === 0) return '';
    const headers = [
        'Mã PT', 'Tên PT', 'Nhóm PT', 'Chỉ số đầu', 'Ngày ghi chỉ số đầu', 
        'Chỉ số cuối cùng', 'Ngày ghi chỉ số cuối', 'Tổng Giờ HĐ trong kỳ', 'Trạng thái dữ liệu', 'Ghi chú'
    ];
    csvRows.push(headers.join(','));
    reportData.forEach(row => {
        const values = [
            `"${row.maPt}"`, `"${row.tenPt}"`, `"${row.nhomPt}"`,
            row.chiSoDau || 0, `"${fmtDT7(row.ngayGhiDau)}"`,
            row.chiSoCuoi || 0, `"${fmtDT7(row.ngayGhiCuoi)}"`,
            row.isValid === true ? row.totalHours : '',
            `"${row.dataStatus || ''}"`, `"${(row.ghiChu || '').replace(/"/g, '""')}"`
        ];
        csvRows.push(values.join(','));
    });
    
    const BOM = "\uFEFF"; 
    return BOM + csvRows.join('\n');
}
/**
 * Lấy dữ liệu báo cáo Audit Log trong khoảng thời gian và theo bộ lọc.
 * @param {string} startDateString Ngày bắt đầu (YYYY-MM-DD).
 * @param {string} endDateString Ngày kết thúc (YYYY-MM-DD).
 * @param {string} filterLevel Cấp độ lọc ('ALL'/'INDIVIDUAL').
 * @param {string} maNvFilter Mã NV để lọc (nếu filterLevel='INDIVIDUAL').
 * @returns {Array<object>} Danh sách các phiên hoạt động đã được tra cứu Tên NV.
 */
function getAuditLogReportData(startDateString, endDateString, filterLevel, maNvFilter) {
    requireManagerSession_();
    const auditCacheEntry = tryGetReportResultCache_(
        'getAuditLogReportData',
        {
            startDateString: startDateString,
            endDateString: endDateString,
            filterLevel: filterLevel,
            maNvFilter: maNvFilter,
            calculationVersion: 'AUDIT_REPORT_V4_ACCESS_REMOVED'
        },
        [SHEET_NAMES.LS_AUDIT_LOG, SHEET_NAMES.DM_NV]
    );
    if (auditCacheEntry.hit) return auditCacheEntry.value;
    // getCombinedDataByRange đã lọc theo 'Ngay_Gio_IN' và lấy từ cả các sheet lưu trữ
    const allAuditLogs = getCombinedDataByRange_(
        SHEET_NAMES.LS_AUDIT_LOG,
        startDateString,
        endDateString,
        'Ngay_Gio_IN',
        AUDIT_REPORT_COLUMNS_
    );
    const allStaff = getCachedSheetData_(SHEET_NAMES.DM_NV);
    const tz = Session.getScriptTimeZone();
    const targetMaNv = (filterLevel === 'INDIVIDUAL' && maNvFilter) ? String(maNvFilter).trim() : '';
    const dateFmtCache = {};
    
    const staffMap = {};
    allStaff.forEach(nv => staffMap[String(nv.Ma_NV).trim()] = String(nv.Ten_NV).trim());

    const formatDateTime = (val) => {
        if (!val) return 'N/A';
        if (val === 'Đang hoạt động') return 'Đang hoạt động';
        const cacheKey = (val instanceof Date) ? ('D' + val.getTime()) : ('S' + String(val));
        if (Object.prototype.hasOwnProperty.call(dateFmtCache, cacheKey)) return dateFmtCache[cacheKey];
        const d = (val instanceof Date) ? val : parseDateSafe(val);
        const formatted = isNaN(d.getTime()) ? String(val) : Utilities.formatDate(d, tz, "yyyy-MM-dd'T'HH:mm:ss");
        dateFmtCache[cacheKey] = formatted;
        return formatted;
    };

    const benchmarkNow = (typeof PERFORMANCE_BENCHMARK_FIXED_NOW_ !== 'undefined' && PERFORMANCE_BENCHMARK_FIXED_NOW_ instanceof Date)
        ? PERFORMANCE_BENCHMARK_FIXED_NOW_
        : null;
    const filteredLogs = [];
    for (let i = 0; i < allAuditLogs.length; i++) {
        const log = allAuditLogs[i];
        const maNv = String(log.Ma_NV_Ref).trim();
        if (targetMaNv && maNv !== targetMaNv) continue;
        const rawIn = log.Ngay_Gio_IN;
        const hasRecordedOut = Boolean(log.Ngay_Gio_OUT && log.Ngay_Gio_OUT !== 'Đang hoạt động');
        const rawOut = hasRecordedOut ? log.Ngay_Gio_OUT : null;
        const inDate = rawIn instanceof Date ? rawIn : parseDateSafe(rawIn);
        const outDate = rawOut ? (rawOut instanceof Date ? rawOut : parseDateSafe(rawOut)) : (benchmarkNow || new Date());
        const durationMinutes = (!isNaN(inDate.getTime()) && !isNaN(outDate.getTime()))
            ? Math.max(0, Math.round((outDate.getTime() - inDate.getTime()) / 60000))
            : null;
        const detailText = String(log.Chi_Tiet || '').trim();
        const actionCount = detailText
            ? detailText.split(/\s*\|\s*/).filter(function(entry) {
                const normalized = String(entry || '').trim();
                return normalized && !/^LOGIN\s*:/i.test(normalized);
            }).length
            : 0;
        filteredLogs.push({
            STT: filteredLogs.length + 1,
            Ma_NV_Ref: maNv,
            Ten_NV: staffMap[maNv] || 'N/A',
            Vai_Tro: String(log.Vai_Tro).trim(),
            Ngay_Gio_IN: formatDateTime(rawIn),
            Ngay_Gio_OUT: hasRecordedOut ? formatDateTime(rawOut) : 'Đang hoạt động',
            Trang_Thai_Phien: hasRecordedOut ? 'Đã kết thúc' : 'Chưa ghi nhận đăng xuất',
            Thoi_Luong_Phut: durationMinutes,
            So_Thao_Tac: actionCount,
            Sheet_Bi_Anh_Huong: String(log.Sheet_Bi_Anh_Huong).trim(),
            Chi_Tiet: detailText
        });
    }
    
    safeLog(`Code.gs: getAuditLogReportData returned ${filteredLogs.length} records.`);
    return saveReportResultCache_(auditCacheEntry, filteredLogs);
}

/**
 * Chuyển đổi dữ liệu Báo cáo Audit Log thành chuỗi CSV.
 */

function exportAuditLogReport(startDateString, endDateString, filterLevel, maNvFilter) {
    requireManagerSession_();
    const reportData = getAuditLogReportData(startDateString, endDateString, filterLevel, maNvFilter);
    if (!reportData || reportData.length === 0) return '';
    
    const tz = Session.getScriptTimeZone();
    const fmtDate = (s) => { try { const d = parseDateSafe(s); return isNaN(d.getTime()) ? s : Utilities.formatDate(d, tz, 'dd/MM/yyyy'); } catch(e) { return s; } };
    const fmtDT = (s) => {
        if (!s || s === 'Đang hoạt động') return s || '';
        try { const d = parseDateSafe(s); return isNaN(d.getTime()) ? s : Utilities.formatDate(d, tz, 'dd/MM/yyyy HH:mm:ss'); } catch(e) { return s; }
    };

    const headers = [
        'STT', 'Mã NV', 'Tên NV', 'Vai trò', 'Ngày Giờ IN', 'Ngày Giờ OUT',
        'Trạng thái phiên', 'Thời lượng (phút)', 'Số thao tác',
        'Sheet Bị Ảnh Hưởng', 'Chi Tiết Hoạt Động'
    ];
    
    const csvRows = [];
    csvRows.push('"BÁO CÁO LỊCH SỬ HOẠT ĐỘNG (AUDIT LOG)"');
    csvRows.push(`"Từ ngày: ${fmtDate(startDateString)} đến ngày: ${fmtDate(endDateString)}"`);
    csvRows.push('');

    csvRows.push(headers.join(','));
    
    reportData.forEach(row => {
        const values = [
            row.STT, 
            `"${row.Ma_NV_Ref}"`, 
            `"${row.Ten_NV}"`, 
            `"${row.Vai_Tro}"`, 
            `"${fmtDT(row.Ngay_Gio_IN)}"`,
            `"${fmtDT(row.Ngay_Gio_OUT) || 'Đang hoạt động'}"`,
            `"${row.Trang_Thai_Phien || ''}"`,
            row.Thoi_Luong_Phut === null || row.Thoi_Luong_Phut === undefined ? '' : row.Thoi_Luong_Phut,
            row.So_Thao_Tac || 0,
            `"${row.Sheet_Bi_Anh_Huong}"`, 
            `"${row.Chi_Tiet.replace(/"/g, '""')}"`
        ];
        csvRows.push(values.join(','));
    });
    
    const BOM = "\uFEFF"; 
    return BOM + csvRows.join('\n');
}

// =================================================================
// FILE DEBUG TẠM THỜI — XÓA SAU KHI XÁC ĐỊNH ĐƯỢC NGUYÊN NHÂN
// Thêm vào cuối file Reports_Service.gs trong Apps Script Editor
// =================================================================

/**
 * Test 1: Gọi thẳng generatePerformanceSummary, xem KM05.Gio_hoat_dong
 * → Nếu ra 18 thì backend đúng, lỗi ở frontend
 * → Nếu ra 0 thì lỗi vẫn trong backend (cache cũ)
 */
function testKM05_Final() {
  requireManagerSession_();
  Logger.log('========== testKM05_Final BẮT ĐẦU ==========');

  const START = '2026-01-01';
  const END   = '2026-06-14';
  const NHOM  = 'Xe Nâng container';

  // Gọi thẳng hàm (có thể trả về cache nếu cache còn sống)
  Logger.log('Gọi generatePerformanceSummary(' + START + ', ' + END + ', ' + NHOM + ')...');
  const result = generatePerformanceSummary(START, END, NHOM);

  if (!result || !result.reportData) {
    Logger.log('LỖI: result null hoặc không có reportData. result=' + JSON.stringify(result));
    return;
  }

  Logger.log('reportData có ' + result.reportData.length + ' dòng');
  Logger.log('Các PT: ' + result.reportData.map(r => r.Ma_PT).join(', '));

  const km05 = result.reportData.find(r => String(r.Ma_PT || '').trim() === 'KM05');
  if (!km05) {
    Logger.log('*** KM05 KHÔNG CÓ trong reportData ***');
  } else {
    Logger.log('KM05.Gio_hoat_dong = ' + km05.Gio_hoat_dong);
    Logger.log('KM05.Gio_sua_KH    = ' + km05.Gio_sua_KH);
    Logger.log('KM05.Lan_sua_KH    = ' + km05.Lan_sua_KH);
    Logger.log('KM05.MTTR          = ' + km05.MTTR);
    Logger.log('KM05 đầy đủ: ' + JSON.stringify(km05));
  }

  Logger.log('========== testKM05_Final KẾT THÚC ==========');
}

/**
 * Test 2: Bỏ qua cache của generatePerformanceSummary,
 * gọi thẳng calculateMTTR_MTBF để xem hoursMap[KM05]
 * Chạy hàm này nếu testKM05_Final ra 0 (nghi cache cũ)
 */
function testKM05_BypassCache() {
  requireManagerSession_();
  Logger.log('========== testKM05_BypassCache BẮT ĐẦU ==========');

  const START = '2026-01-01';
  const END   = '2026-06-14';
  const NHOM  = 'Xe Nâng container';

  // Lấy dữ liệu thô, không qua cache báo cáo
  const allNkScData   = getCombinedDataByRange_(SHEET_NAMES.NK_SC,     START, END, 'Ngay_Gio_BD');
  const allPhuongTien = getCachedSheetData_(SHEET_NAMES.DM_PT);
  const allHourLogs   = getCombinedDataByRange_(SHEET_NAMES.LS_GIO_HD, START, END, 'Ngay_Ghi_Nhan');

  Logger.log('allNkScData rows  : ' + allNkScData.length);
  Logger.log('allHourLogs rows  : ' + allHourLogs.length);

  // Lọc theo nhóm (giống Reports_Service.js)
  const filteredPtList = allPhuongTien.filter(pt => String(pt.Nhom_PT || '').trim() === NHOM);
  const maPtSet = new Set(filteredPtList.map(pt => String(pt.Ma_PT).trim()));
  Logger.log('filteredPtList    : ' + filteredPtList.map(p => p.Ma_PT).join(', '));
  Logger.log('KM05 trong maPtSet: ' + maPtSet.has('KM05'));

  const filteredNkScData  = allNkScData.filter(nk => maPtSet.has(String(nk.Ma_PT_Ref || '').trim()));
  const filteredHourLogs  = allHourLogs.filter(log => maPtSet.has(String(log.Ma_PT_Ref || '').trim()));

  Logger.log('filteredNkScData  : ' + filteredNkScData.length + ' rows');
  Logger.log('filteredHourLogs  : ' + filteredHourLogs.length + ' rows');

  const km05_nk  = filteredNkScData.filter(r => String(r.Ma_PT_Ref).trim() === 'KM05');
  const km05_log = filteredHourLogs.filter(r => String(r.Ma_PT_Ref).trim() === 'KM05');
  Logger.log('KM05 NK rows      : ' + km05_nk.length);
  Logger.log('KM05 hour logs    : ' + km05_log.length);

  // Gọi calculateMTTR_MTBF trực tiếp
  const analysisResult = calculateMTTR_MTBF_(
    filteredNkScData,
    filteredPtList,
    filteredHourLogs,
    NHOM,
    'PT',
    START,
    END
  );

  Logger.log('Details_PT count  : ' + (analysisResult.Details_PT || []).length);

  const km05Detail = (analysisResult.Details_PT || []).find(p => String(p.maPt || '').trim() === 'KM05');
  if (!km05Detail) {
    Logger.log('*** KM05 KHÔNG CÓ trong Details_PT ***');
  } else {
    Logger.log('KM05.totalUptimeHoursRaw = ' + km05Detail.totalUptimeHoursRaw);
    Logger.log('KM05.numBreakdowns       = ' + km05Detail.numBreakdowns);
    Logger.log('KM05.totalRepairHours    = ' + km05Detail.totalRepairHours);
    Logger.log('KM05 detail đầy đủ: ' + JSON.stringify(km05Detail));
  }

  Logger.log('========== testKM05_BypassCache KẾT THÚC ==========');
}

/**
 * Xóa cache để báo cáo tính lại từ đầu.
 * Chạy hàm này nếu testKM05_Final ra 0 nhưng testKM05_BypassCache ra 18.
 * → Xác nhận lỗi do cache cũ → sau khi chạy hàm này, reload lại web là xong.
 */
function clearAllReportCache() {
  requireManagerSession_();
  Logger.log('Đang xóa cache...');
  try {
    const cache = CacheService.getScriptCache();
    // Xóa cache bằng cách thay đổi version token trong Properties
    const props = (typeof recoveryProperties_ === 'function' ? recoveryProperties_() : PropertiesService.getScriptProperties());
    const bust  = String(new Date().getTime());
    props.setProperty('MANUAL_CACHE_BUST_TOKEN', bust);
    if (typeof EXEC_DATA_CACHE === 'object' && EXEC_DATA_CACHE) {
      EXEC_DATA_CACHE.__REPORT_MANUAL_CACHE_BUST_TOKEN__ = bust;
    }
    Logger.log('Đã set MANUAL_CACHE_BUST_TOKEN = ' + bust);
    Logger.log('Cache sẽ tự invalidate ở lần gọi tiếp theo.');
    Logger.log('Nếu vẫn còn lỗi, hãy chạy clearAllReportCache_Hard()');
  } catch(e) {
    Logger.log('Lỗi: ' + e.message);
  }
}

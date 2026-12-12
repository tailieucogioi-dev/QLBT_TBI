/** Giờ SC trong kỳ: cộng phần thời gian đã phân bổ trên từng phiếu. Không ghi dữ liệu. */
function repairHoursCategory_(value) {
  const type = String(value || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/gi, 'd').toLowerCase();
  if (type.indexOf('ke hoach') >= 0) return 'KH';
  if (type.indexOf('dot xuat') >= 0) return 'DX';
  if (type.indexOf('chu dong') >= 0) return 'CD';
  return null;
}

function repairHoursInterval_(row, fromMs, toMs, nowMs) {
  const start = getReportRowDateMs_(row, 'Ngay_Gio_BD');
  const status = String(row.Trang_Thai || '').trim().toLowerCase();
  const closed = status === 'hoàn thành' || status === 'đã chuyển đổi';
  const end = closed ? getReportRowDateMs_(row, 'Ngay_Gio_HT') : Math.min(toMs, nowMs);
  if (!Number.isFinite(start) || !Number.isFinite(end) || end < start) return null;
  const a = Math.max(fromMs, start), b = Math.min(toMs, end, nowMs);
  return b > a ? [a, b] : [a, a];
}

function repairHoursByPtInPeriod_(rows, startDate, endDate, nowMs) {
  const from = parseDateSafe(startDate), to = parseDateSafe(endDate);
  from.setHours(0, 0, 0, 0); to.setHours(24, 0, 0, 0);
  const result = Object.create(null);
  (rows || []).forEach(function(row) {
    const pt = String(row.Ma_PT_Ref || '').trim(), category = repairHoursCategory_(row.Loai_SC);
    if (!pt || !category) return;
    if (!result[pt]) result[pt] = { DX: 0, CD: 0, KH: 0 };
    const interval = repairHoursInterval_(row, from.getTime(), to.getTime(), nowMs == null ? Date.now() : nowMs);
    if (!interval) throw new Error('Phiếu ' + String(row.Ma_NK || pt) + ': thiếu hoặc sai thời gian sửa chữa. Vui lòng kiểm tra dữ liệu.');
    result[pt][category] += (interval[1] - interval[0]) / 36e5;
  });
  return result;
}

function repairHoursBuckets_(from, to, unit) {
  const rows = [], end = to.getTime();
  let cursor = new Date(from);
  while (cursor.getTime() < end) {
    const next = new Date(cursor);
    if (unit === 'MONTH') { next.setDate(1); next.setMonth(next.getMonth() + 1); }
    else next.setDate(next.getDate() + (unit === 'WEEK' ? (8 - (next.getDay() || 7)) : 1));
    if (rows.length >= 4000) throw new Error('Khoảng ngày quá dài để xem từng ngày. Chọn theo tuần hoặc tháng.');
    rows.push([cursor.getTime(), Math.min(end, next.getTime())]);
    cursor = next;
  }
  return rows;
}

/** Một lần đọc nguồn cho mỗi yêu cầu; đổi thẻ biểu đồ không gọi lại máy chủ. */
function getRepairHoursTrendData(maPt, startDateString, endDateString, unit) {
  const session = requireAuthenticatedSession_([ROLE_MANAGER, ROLE_OPERATOR]);
  maPt = String(maPt || '').trim();
  if (!maPt) throw new Error('Vui lòng chọn Mã PT.');
  if (session.role === ROLE_OPERATOR && !getAssignedMaPtsForUser_(session.maNv, true).has(maPt)) {
    throw new Error('Bạn không có quyền xem phương tiện này.');
  }
  const from = parseDateSafe(startDateString), to = parseDateSafe(endDateString), now = Date.now();
  from.setHours(0, 0, 0, 0); to.setHours(24, 0, 0, 0);
  if (!Number.isFinite(from.getTime()) || !Number.isFinite(to.getTime()) || from >= to || from.getTime() > now) {
    throw new Error('Khoảng thời gian báo cáo không hợp lệ.');
  }
  unit = ['DAY', 'WEEK', 'MONTH'].indexOf(unit) >= 0 ? unit : 'DAY';
  const buckets = repairHoursBuckets_(from, to, unit);
  const equipment = getCachedSheetData_(SHEET_NAMES.DM_PT).find(function(row) { return String(row.Ma_PT).trim() === maPt; });
  if (!equipment) throw new Error('Không tìm thấy Mã PT trong danh mục.');
  const repairs = getPerformanceOverlapRepairData_(startDateString, endDateString, null, true).filter(function(row) { return String(row.Ma_PT_Ref).trim() === maPt; });
  const intervals = repairs.map(function(row) {
    const category = repairHoursCategory_(row.Loai_SC);
    const interval = repairHoursInterval_(row, from.getTime(), to.getTime(), now);
    if (!interval) throw new Error('Phiếu ' + row.Ma_NK + ': thiếu hoặc sai thời gian sửa chữa. Vui lòng kiểm tra dữ liệu.');
    return { category: category, interval: interval };
  });
  const baselineDay = new Date(from); baselineDay.setDate(baselineDay.getDate() - 1);
  const formatDay = function(ms, pattern) { return Utilities.formatDate(new Date(ms), Session.getScriptTimeZone(), pattern || 'dd/MM/yyyy'); };
  const logs = getCombinedDataByRange_(SHEET_NAMES.LS_GIO_HD, formatDay(baselineDay.getTime(), 'yyyy-MM-dd'), endDateString, 'Ngay_Ghi_Nhan', PERFORMANCE_HOUR_COLUMNS_)
    .filter(function(row) { return String(row.Ma_PT_Ref).trim() === maPt && getReportRowDateMs_(row, 'Ngay_Ghi_Nhan') <= now; });
  const ptLogs = groupHourLogsByPt(logs)[maPt] || [];
  const hourValue = function(a, b) {
    const result = getHourLogForPeriod(maPt, new Date(a), new Date(Math.min(b - 1, now)), ptLogs);
    // Không trải đều hay lặp lại giờ của mốc cũ vào những ngày không có số đo.
    return result.isValid && !result.usedStartFallback && !result.usedEndFallback ? result.hours : null;
  };
  const series = buckets.filter(function(bucket) { return bucket[0] < now; }).map(function(bucket) {
    const values = { DX: 0, CD: 0, KH: 0 };
    intervals.forEach(function(item) {
      if (item.category) values[item.category] += Math.max(0, Math.min(bucket[1], item.interval[1]) - Math.max(bucket[0], item.interval[0])) / 36e5;
    });
    const sc = values.DX + values.CD + values.KH, hd = hourValue(bucket[0], bucket[1]);
    return { from: formatDay(bucket[0]), to: formatDay(Math.min(bucket[1] - 1, now)), hd: hd, sc: sc, dx: values.DX, cd: values.CD, kh: values.KH, ratio: hd !== null && hd + sc > 0 ? 100 * sc / (hd + sc) : null };
  });
  const totals = repairHoursByPtInPeriod_(repairs, from, new Date(to.getTime() - 1), now)[maPt] || { DX: 0, CD: 0, KH: 0 };
  const totalSC = totals.DX + totals.CD + totals.KH, totalHD = hourValue(from.getTime(), to.getTime());
  return {
    maPt: maPt, tenPt: String(equipment.Ten_PT || ''), from: startDateString, to: endDateString, unit: unit,
    series: series, totals: { hd: totalHD, sc: totalSC, dx: totals.DX, cd: totals.CD, kh: totals.KH, ratio: totalHD !== null && totalHD + totalSC > 0 ? 100 * totalSC / (totalHD + totalSC) : null },
    missingHourBuckets: series.filter(function(row) { return row.hd === null; }).length,
    partial: to.getTime() > now, asOf: formatDay(now, 'dd/MM/yyyy HH:mm')
  };
}

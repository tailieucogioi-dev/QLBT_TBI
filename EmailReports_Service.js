// ================================================================
// EMAIL BÁO CÁO TỔNG HỢP QLBT
// - Một email mỗi ngày, quanh 08:00 (giờ Việt Nam).
// - Một workbook Excel tạo hoàn toàn trong bộ nhớ, không tạo file Drive.
// - Ngày thường: Báo cáo ngày + Giờ HĐ của ngày vận hành vừa kết thúc.
// - Chủ nhật: thêm Báo cáo tuần. Ngày 01: thêm Báo cáo tháng.
// ================================================================

const QLBT_COMBINED_EMAIL_HANDLER_ = 'sendEmailBaoCaoTongHop';
const QLBT_COMBINED_EMAIL_LAST_DATE_KEY_ = 'QLBT_COMBINED_EMAIL_LAST_DATE';
const QLBT_COMBINED_EMAIL_TIMEZONE_ = 'Asia/Ho_Chi_Minh';
const QLBT_XLSX_MIME_ = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';

function sendEmailBaoCaoTongHop(e) {
  requireInstalledTriggerEvent_('sendEmailBaoCaoTongHop', e);
  return sendEmailBaoCaoTongHop_({ force: false, testMode: false });
}

function sendEmailBaoCaoTongHop_(options) {
  var startedAt = Date.now();
  options = options || {};
  if (!isEmailEnabled_() && !options.force) {
    return { success: true, skipped: true, message: 'Email tự động đang tắt.' };
  }

  var recipients = getEmailRecipients_();
  if (!recipients.length) {
    return { success: true, skipped: true, message: 'Chưa có địa chỉ email nhận báo cáo.' };
  }

  var lock = LockService.getScriptLock();
  var lockAcquired = false;
  var lockAcquiredAt = 0;
  var timing = { testMode: options.testMode === true, outcome: 'failed', lockHeldMs: 0 };
  var phase = 'lockWaitMs';
  var phaseStartedAt = Date.now();
  function nextPhase(name) {
    var nowMs = Date.now();
    timing[phase] = nowMs - phaseStartedAt;
    phase = name;
    phaseStartedAt = nowMs;
  }

  try {
    lockAcquired = lock.tryLock(5000);
    if (!lockAcquired) {
      timing.outcome = 'busy';
      return { success: true, skipped: true, message: 'Một tiến trình gửi email khác đang hoạt động.' };
    }
    nextPhase('configMs');
    lockAcquiredAt = phaseStartedAt;
    var now = options.now instanceof Date ? options.now : new Date();
    var tz = QLBT_COMBINED_EMAIL_TIMEZONE_;
    var sendDateKey = Utilities.formatDate(now, tz, 'yyyy-MM-dd');
    var props = PropertiesService.getScriptProperties();
    if (!options.force && props.getProperty(QLBT_COMBINED_EMAIL_LAST_DATE_KEY_) === sendDateKey) {
      timing.outcome = 'alreadySent';
      return { success: true, skipped: true, message: 'Báo cáo tổng hợp hôm nay đã được gửi.' };
    }

    var cfg = getEmailConfig_();
    nextPhase('snapshotMs');
    var reportPackage = buildCombinedEmailReportPackage_(now, cfg);
    nextPhase('workbookMs');
    var attachment = buildQlbtxlsxBlob_(reportPackage.sheets, reportPackage.fileName);
    nextPhase('formatMs');
    var dateText = Utilities.formatDate(now, tz, 'dd/MM/yyyy');
    var subjectPrefix = options.testMode ? '[QLBT][KIỂM TRA]' : '[QLBT]';

    var html = emailHeader_('Báo cáo QLBT tổng hợp &mdash; ' + dateText);
    if (options.testMode) {
      html += '<p style="font-size:13px;color:#155724;background:#d1e7dd;padding:8px 12px;border-radius:4px;">'
        + 'Đây là email kiểm tra. Dữ liệu và file Excel được tạo theo đúng luồng gửi tự động.</p>';
    }
    html += '<p style="font-size:13px;margin:0 0 10px;">Email gồm một file Excel với các sheet: <strong>'
      + reportPackage.sheetLabels.join(', ') + '</strong>.</p>';
    html += buildDailySection_(reportPackage.dailyData, cfg);
    html += emailFooter_();

    nextPhase('sendMs');
    MailApp.sendEmail({
      to: recipients.join(','),
      subject: subjectPrefix + ' Báo cáo tổng hợp ngày ' + dateText,
      htmlBody: html,
      attachments: [attachment],
      name: 'Hệ thống Quản lý Bảo trì Phương tiện'
    });

    if (!options.testMode) {
      nextPhase('stampMs');
      props.setProperty(QLBT_COMBINED_EMAIL_LAST_DATE_KEY_, sendDateKey);
    }
    timing.outcome = 'sent';
    return {
      success: true,
      skipped: false,
      recipients: recipients,
      fileName: reportPackage.fileName,
      sheetLabels: reportPackage.sheetLabels
    };
  } finally {
    if (timing.outcome === 'failed') timing.failedPhase = phase;
    nextPhase(null);
    try {
      if (lockAcquired) {
        timing.lockHeldMs = Date.now() - lockAcquiredAt;
        lock.releaseLock();
      }
    } finally {
      timing.totalMs = Date.now() - startedAt;
      try { Logger.log('[QLBT_EMAIL_REPORT_TIMING] ' + JSON.stringify(timing)); } catch (ignored) {}
    }
  }
}

function buildCombinedEmailReportPackage_(now, cfg) {
  var tz = QLBT_COMBINED_EMAIL_TIMEZONE_;
  var dailyData = buildDailyData_(cfg);
  var sheets = [buildEmailDailySheet_(dailyData, cfg, now)];

  var operatingDay = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1);
  sheets.push(buildEmailOperatingHoursSheet_(operatingDay));

  var isWeekly = now.getDay() === 0;
  var isMonthly = now.getDate() === 1;
  var backlogSources = isWeekly || isMonthly ? equipmentBacklogReportSources_() : null;
  if (isWeekly) {
    sheets.push(buildEmailWeeklySheet_(now));
    var weeklyBacklogCutoff = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1);
    sheets.push(buildEquipmentBacklogEmailSheet_(weeklyBacklogCutoff, 'Tồn đọng tuần', 'Ton dong tuan', backlogSources));
  }
  if (isMonthly) {
    sheets.push(buildEmailMonthlySheet_(now));
    var monthlyBacklogCutoff = new Date(now.getFullYear(), now.getMonth(), 0);
    sheets.push(buildEquipmentBacklogEmailSheet_(monthlyBacklogCutoff, 'Tồn đọng tháng', 'Ton dong thang', backlogSources));
  }

  var dateToken = Utilities.formatDate(now, tz, 'yyyyMMdd');
  return {
    dailyData: dailyData,
    sheets: sheets,
    sheetLabels: sheets.map(function(sheet) { return sheet.label || sheet.name; }),
    fileName: 'QLBT_BaoCao_TongHop_' + dateToken + '.xlsx'
  };
}

function emailSheetRow_(values, style) {
  return { values: values || [], style: style || '' };
}

function buildEmailDailySheet_(data, cfg, now) {
  var rows = [];
  var dateText = Utilities.formatDate(now, QLBT_COMBINED_EMAIL_TIMEZONE_, 'dd/MM/yyyy HH:mm');
  rows.push(emailSheetRow_(['BÁO CÁO HẰNG NGÀY'], 'title'));
  rows.push(emailSheetRow_(['Thời điểm lập báo cáo', dateText], 'meta'));
  rows.push(emailSheetRow_([]));
  rows.push(emailSheetRow_(['TÌNH TRẠNG PHƯƠNG TIỆN'], 'section'));
  rows.push(emailSheetRow_(['Nhóm PT', 'Tổng', 'Hoạt động', 'Đang sửa chữa'], 'header'));

  var totals = [0, 0, 0];
  Object.keys(data.nhomMap || {}).sort().forEach(function(groupName) {
    var group = data.nhomMap[groupName];
    rows.push(emailSheetRow_([groupName, group.total, group.hoatDong, group.dangSua]));
    totals[0] += Number(group.total || 0);
    totals[1] += Number(group.hoatDong || 0);
    totals[2] += Number(group.dangSua || 0);
  });
  rows.push(emailSheetRow_(['Tổng cộng', totals[0], totals[1], totals[2]], 'total'));

  rows.push(emailSheetRow_([]));
  rows.push(emailSheetRow_(['SỬA CHỮA ĐỘT XUẤT / CHỦ ĐỘNG ĐANG THỰC HIỆN'], 'section'));
  rows.push(emailSheetRow_(['Mã NK', 'Phương tiện', 'Loại sửa chữa', 'Bắt đầu', 'Thời gian', 'Nội dung hư hỏng'], 'header'));
  (data.rowsDXCD || []).forEach(function(row) { rows.push(emailSheetRow_(row)); });
  if (!(data.rowsDXCD || []).length) rows.push(emailSheetRow_(['Không có phiếu đang thực hiện.'], 'ok'));

  rows.push(emailSheetRow_([]));
  rows.push(emailSheetRow_(['SỬA CHỮA KẾ HOẠCH ĐANG THỰC HIỆN'], 'section'));
  rows.push(emailSheetRow_(['Mã NK', 'Phương tiện', 'Loại sửa chữa', 'Bắt đầu', 'Dự kiến kết thúc', 'Thời gian', 'Nội dung hư hỏng'], 'header'));
  (data.rowsKH || []).forEach(function(row) { rows.push(emailSheetRow_(row)); });
  if (!(data.rowsKH || []).length) rows.push(emailSheetRow_(['Không có phiếu kế hoạch đang thực hiện.'], 'ok'));

  var warnings = [];
  (data.canhBaoDXCD || []).forEach(function(text) { warnings.push(['Sửa chữa vượt ' + cfg.scQuaLauHours + ' giờ', text]); });
  (data.canhBaoKHQuaHan || []).forEach(function(text) { warnings.push(['Kế hoạch quá hạn', text]); });
  (data.canhBaoKHSapHan || []).forEach(function(text) { warnings.push(['Kế hoạch sắp đến hạn', text]); });
  rows.push(emailSheetRow_([]));
  rows.push(emailSheetRow_(['NỘI DUNG CẦN LƯU Ý'], 'section'));
  rows.push(emailSheetRow_(['Loại', 'Chi tiết'], 'header'));
  warnings.forEach(function(row) { rows.push(emailSheetRow_(row, 'warning')); });
  if (!warnings.length) rows.push(emailSheetRow_(['Không có cảnh báo theo ngưỡng báo cáo ngày.'], 'ok'));

  return { name: 'Bao cao ngay', label: 'Báo cáo ngày', rows: rows, widths: [20, 30, 28, 20, 20, 52, 52] };
}

function buildEmailOperatingHoursSheet_(reportDay) {
  var tz = QLBT_COMBINED_EMAIL_TIMEZONE_;
  var cutoff = new Date(reportDay.getFullYear(), reportDay.getMonth(), reportDay.getDate() + 1, 6, 0, 0, 0);
  var snapshot = loadChecklistHourMarkerSnapshot_(cutoff, tz, {
    reportDate: reportDay,
    startDate: reportDay,
    preferFast: false
  });
  var report = buildChecklistDailyHourReportFromSnapshot_(reportDay, cutoff, snapshot, tz);
  var masterMap = getChecklistPtMasterMap_();
  var reportMap = {};
  (report.rows || []).forEach(function(row) { reportMap[normalizeMaPt_(row.maPt)] = row; });

  var rows = [];
  rows.push(emailSheetRow_(['BÁO CÁO GIỜ HOẠT ĐỘNG HẰNG NGÀY'], 'title'));
  rows.push(emailSheetRow_(['Ngày vận hành', Utilities.formatDate(reportDay, tz, 'dd/MM/yyyy')], 'meta'));
  rows.push(emailSheetRow_(['Mốc kết thúc kỳ', Utilities.formatDate(cutoff, tz, 'dd/MM/yyyy HH:mm')], 'meta'));
  rows.push(emailSheetRow_([]));
  rows.push(emailSheetRow_([
    'Nhóm PT', 'Mã PT', 'Tên PT', 'Ngày tính giờ HĐ', 'Mốc đầu', 'Chỉ số đầu',
    'Mốc cuối', 'Chỉ số cuối', 'Giờ HĐ', 'Trạng thái', 'Nguồn'
  ], 'header'));

  var eligible = getChecklistEligiblePtListOnDate_(reportDay).sort(function(a, b) {
    return String(a.nhomPt || '').localeCompare(String(b.nhomPt || ''), 'vi')
      || String(a.maPt || '').localeCompare(String(b.maPt || ''), 'vi');
  });
  eligible.forEach(function(pt) {
    var item = reportMap[normalizeMaPt_(pt.maPt)];
    if (!item) {
      rows.push(emailSheetRow_([
        pt.nhomPt || '', pt.maPt || '', pt.tenPt || '', Utilities.formatDate(reportDay, tz, 'dd/MM/yyyy'),
        '', '', '', '', '', 'Thiếu Checklist để tính giờ HĐ', ''
      ], 'warning'));
      return;
    }
    var master = masterMap[normalizeMaPt_(pt.maPt)] || pt;
    var style = item.statusCode === 'OK' || item.statusCode === 'OK_PREVIOUS_OLDER' ? '' : 'warning';
    rows.push(emailSheetRow_([
      master.nhomPt || '', item.maPt, master.tenPt || '', item.reportDate || '',
      item.previousChecklistTime || '', item.previousHour === '' ? '' : item.previousHour,
      item.currentChecklistTime || '', item.currentHour === '' ? '' : item.currentHour,
      item.operatingHours === null ? '' : item.operatingHours,
      item.statusLabel || '', item.source || ''
    ], style));
  });

  if (!eligible.length) rows.push(emailSheetRow_(['Không có phương tiện thuộc diện báo cáo.'], 'ok'));
  if ((report.fileStatus || []).some(function(file) { return file && file.error; })) {
    rows.push(emailSheetRow_([]));
    rows.push(emailSheetRow_(['LỖI ĐỌC FILE CHECKLIST'], 'section'));
    rows.push(emailSheetRow_(['Nguồn', 'Chi tiết'], 'header'));
    report.fileStatus.filter(function(file) { return file && file.error; }).forEach(function(file) {
      rows.push(emailSheetRow_([file.nhom || file.source || '', file.error], 'warning'));
    });
  }
  return { name: 'Gio HD', label: 'Giờ HĐ', rows: rows, widths: [22, 14, 28, 18, 21, 14, 21, 14, 12, 32, 28] };
}

function buildEmailWeeklySheet_(now) {
  var tz = QLBT_COMBINED_EMAIL_TIMEZONE_;
  var from = new Date(now.getTime() - 7 * 86400000);
  var previousFrom = new Date(now.getTime() - 14 * 86400000);
  var counts = { dx: 0, cd: 0, kh: 0, completed: 0, active: 0, total: 0, previousDx: 0, previousTotal: 0 };
  var plannedTypes = ['Sửa chữa có kế hoạch', 'Kế hoạch từ Chủ động', 'Kế hoạch từ Đột xuất'];
  (getCachedSheetData_(SHEET_NAMES.NK_SC) || []).forEach(function(record) {
    var started = record.Ngay_Gio_BD instanceof Date ? record.Ngay_Gio_BD : new Date(record.Ngay_Gio_BD || '');
    if (isNaN(started.getTime())) return;
    var type = String(record.Loai_SC || '').trim();
    var status = String(record.Trang_Thai || '').trim();
    var isUnexpected = type === 'Đột xuất (Đang hoạt động)';
    if (started >= from && started <= now) {
      counts.total++;
      if (isUnexpected) counts.dx++;
      else if (type === 'Chủ động (Không hoạt động)') counts.cd++;
      else if (plannedTypes.indexOf(type) >= 0) counts.kh++;
      if (status === 'Hoàn Thành') counts.completed++;
      if (status === 'Đang Sửa Chữa') counts.active++;
    } else if (started >= previousFrom && started < from) {
      counts.previousTotal++;
      if (isUnexpected) counts.previousDx++;
    }
  });
  var currentPct = counts.total ? Math.round(counts.dx / counts.total * 100) : 0;
  var previousPct = counts.previousTotal ? Math.round(counts.previousDx / counts.previousTotal * 100) : 0;
  var rows = [
    emailSheetRow_(['BÁO CÁO TUẦN'], 'title'),
    emailSheetRow_(['Kỳ báo cáo', Utilities.formatDate(from, tz, 'dd/MM/yyyy') + ' - ' + Utilities.formatDate(now, tz, 'dd/MM/yyyy')], 'meta'),
    emailSheetRow_([]),
    emailSheetRow_(['Chỉ tiêu', 'Tuần này', 'Tuần trước / tham chiếu'], 'header'),
    emailSheetRow_(['Đột xuất', counts.dx, counts.previousDx]),
    emailSheetRow_(['Chủ động', counts.cd, '']),
    emailSheetRow_(['Kế hoạch', counts.kh, '']),
    emailSheetRow_(['Tổng phát sinh', counts.total, counts.previousTotal], 'total'),
    emailSheetRow_(['Hoàn thành', counts.completed, '']),
    emailSheetRow_(['Đang sửa chữa', counts.active, '']),
    emailSheetRow_(['Tỷ lệ đột xuất', currentPct + '%', previousPct + '%'])
  ];
  return { name: 'Bao cao tuan', label: 'Báo cáo tuần', rows: rows, widths: [30, 24, 28] };
}

function buildEmailMonthlySheet_(now) {
  var tz = QLBT_COMBINED_EMAIL_TIMEZONE_;
  var firstThisMonth = new Date(now.getFullYear(), now.getMonth(), 1);
  var firstLastMonth = new Date(now.getFullYear(), now.getMonth() - 1, 1);
  var firstPreviousMonth = new Date(now.getFullYear(), now.getMonth() - 2, 1);
  var counts = { dx: 0, cd: 0, kh: 0, completed: 0, total: 0, previousDx: 0, previousCd: 0, previousKh: 0, previousTotal: 0 };
  var plannedTypes = ['Sửa chữa có kế hoạch', 'Kế hoạch từ Chủ động', 'Kế hoạch từ Đột xuất'];
  (getCachedSheetData_(SHEET_NAMES.NK_SC) || []).forEach(function(record) {
    var started = record.Ngay_Gio_BD instanceof Date ? record.Ngay_Gio_BD : new Date(record.Ngay_Gio_BD || '');
    if (isNaN(started.getTime())) return;
    var type = String(record.Loai_SC || '').trim();
    var status = String(record.Trang_Thai || '').trim();
    var current = started >= firstLastMonth && started < firstThisMonth;
    var previous = started >= firstPreviousMonth && started < firstLastMonth;
    if (!current && !previous) return;
    var prefix = current ? '' : 'previous';
    if (current) {
      counts.total++;
      if (status === 'Hoàn Thành') counts.completed++;
      if (type === 'Đột xuất (Đang hoạt động)') counts.dx++;
      else if (type === 'Chủ động (Không hoạt động)') counts.cd++;
      else if (plannedTypes.indexOf(type) >= 0) counts.kh++;
    } else {
      counts.previousTotal++;
      if (type === 'Đột xuất (Đang hoạt động)') counts.previousDx++;
      else if (type === 'Chủ động (Không hoạt động)') counts.previousCd++;
      else if (plannedTypes.indexOf(type) >= 0) counts.previousKh++;
    }
  });
  var monthLabel = Utilities.formatDate(firstLastMonth, tz, 'MM/yyyy');
  var rows = [
    emailSheetRow_(['BÁO CÁO THÁNG ' + monthLabel], 'title'),
    emailSheetRow_(['Kỳ báo cáo', Utilities.formatDate(firstLastMonth, tz, 'dd/MM/yyyy') + ' - '
      + Utilities.formatDate(new Date(firstThisMonth.getTime() - 1), tz, 'dd/MM/yyyy')], 'meta'),
    emailSheetRow_([]),
    emailSheetRow_(['Chỉ tiêu', 'Tháng báo cáo', 'Tháng trước'], 'header'),
    emailSheetRow_(['Đột xuất', counts.dx, counts.previousDx]),
    emailSheetRow_(['Chủ động', counts.cd, counts.previousCd]),
    emailSheetRow_(['Kế hoạch', counts.kh, counts.previousKh]),
    emailSheetRow_(['Tổng phát sinh', counts.total, counts.previousTotal], 'total'),
    emailSheetRow_(['Hoàn thành', counts.completed, ''])
  ];
  return { name: 'Bao cao thang', label: 'Báo cáo tháng', rows: rows, widths: [30, 22, 22] };
}

function qlbtXmlEscape_(value) {
  return String(value === null || value === undefined ? '' : value)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&apos;');
}

function qlbtExcelColumnName_(index) {
  var name = '';
  var number = index + 1;
  while (number > 0) {
    var remainder = (number - 1) % 26;
    name = String.fromCharCode(65 + remainder) + name;
    number = Math.floor((number - 1) / 26);
  }
  return name;
}

function qlbtXlsxStyleId_(style) {
  if (style === 'header') return 1;
  if (style === 'title') return 2;
  if (style === 'section') return 3;
  if (style === 'warning') return 4;
  if (style === 'total') return 5;
  if (style === 'ok') return 6;
  if (style === 'meta') return 7;
  return 0;
}

function buildQlbtxlsxSheetXml_(sheet) {
  var rows = sheet.rows || [];
  var maxColumns = 1;
  rows.forEach(function(row) { maxColumns = Math.max(maxColumns, (row.values || []).length); });
  var cols = (sheet.widths || []).map(function(width, index) {
    return '<col min="' + (index + 1) + '" max="' + (index + 1) + '" width="' + Number(width || 12) + '" customWidth="1"/>';
  }).join('');
  var body = rows.map(function(row, rowIndex) {
    var styleId = qlbtXlsxStyleId_(row.style);
    var cells = (row.values || []).map(function(value, columnIndex) {
      var ref = qlbtExcelColumnName_(columnIndex) + (rowIndex + 1);
      var styleAttr = styleId ? ' s="' + styleId + '"' : '';
      if (typeof value === 'number' && isFinite(value)) {
        return '<c r="' + ref + '"' + styleAttr + ' t="n"><v>' + value + '</v></c>';
      }
      return '<c r="' + ref + '"' + styleAttr + ' t="inlineStr"><is><t xml:space="preserve">'
        + qlbtXmlEscape_(value) + '</t></is></c>';
    }).join('');
    return '<row r="' + (rowIndex + 1) + '">' + cells + '</row>';
  }).join('');
  var dimension = 'A1:' + qlbtExcelColumnName_(maxColumns - 1) + Math.max(rows.length, 1);
  return '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
    + '<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">'
    + '<dimension ref="' + dimension + '"/><sheetViews><sheetView workbookViewId="0">'
    + '<pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/>'
    + '</sheetView></sheetViews><sheetFormatPr defaultRowHeight="18"/>'
    + (cols ? '<cols>' + cols + '</cols>' : '')
    + '<sheetData>' + body + '</sheetData>'
    + (sheet.autoFilter ? '<autoFilter ref="' + dimension + '"/>' : '') + '</worksheet>';
}

function buildQlbtxlsxStylesXml_() {
  return '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
    + '<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">'
    + '<fonts count="3">'
    + '<font><sz val="10"/><name val="Arial"/></font>'
    + '<font><b/><color rgb="FFFFFFFF"/><sz val="10"/><name val="Arial"/></font>'
    + '<font><b/><color rgb="FF173F63"/><sz val="13"/><name val="Arial"/></font>'
    + '</fonts>'
    + '<fills count="8"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill>'
    + '<fill><patternFill patternType="solid"><fgColor rgb="FF185C85"/><bgColor indexed="64"/></patternFill></fill>'
    + '<fill><patternFill patternType="solid"><fgColor rgb="FFD9EAF7"/><bgColor indexed="64"/></patternFill></fill>'
    + '<fill><patternFill patternType="solid"><fgColor rgb="FFFFF3CD"/><bgColor indexed="64"/></patternFill></fill>'
    + '<fill><patternFill patternType="solid"><fgColor rgb="FFD4EDDA"/><bgColor indexed="64"/></patternFill></fill>'
    + '<fill><patternFill patternType="solid"><fgColor rgb="FFE8F8F5"/><bgColor indexed="64"/></patternFill></fill>'
    + '<fill><patternFill patternType="solid"><fgColor rgb="FFF3F8FD"/><bgColor indexed="64"/></patternFill></fill></fills>'
    + '<borders count="2"><border/><border><left style="thin"><color rgb="FFD7E3EF"/></left>'
    + '<right style="thin"><color rgb="FFD7E3EF"/></right><top style="thin"><color rgb="FFD7E3EF"/></top>'
    + '<bottom style="thin"><color rgb="FFD7E3EF"/></bottom></border></borders>'
    + '<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>'
    + '<cellXfs count="8">'
    + '<xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0" applyAlignment="1"><alignment vertical="top" wrapText="1"/></xf>'
    + '<xf numFmtId="0" fontId="1" fillId="2" borderId="1" xfId="0" applyAlignment="1"><alignment horizontal="center" vertical="center" wrapText="1"/></xf>'
    + '<xf numFmtId="0" fontId="2" fillId="3" borderId="0" xfId="0" applyAlignment="1"><alignment vertical="center"/></xf>'
    + '<xf numFmtId="0" fontId="2" fillId="3" borderId="1" xfId="0" applyAlignment="1"><alignment vertical="center"/></xf>'
    + '<xf numFmtId="0" fontId="0" fillId="4" borderId="1" xfId="0" applyAlignment="1"><alignment vertical="top" wrapText="1"/></xf>'
    + '<xf numFmtId="0" fontId="2" fillId="5" borderId="1" xfId="0" applyAlignment="1"><alignment vertical="center"/></xf>'
    + '<xf numFmtId="0" fontId="0" fillId="6" borderId="1" xfId="0" applyAlignment="1"><alignment vertical="center" wrapText="1"/></xf>'
    + '<xf numFmtId="0" fontId="0" fillId="7" borderId="0" xfId="0" applyAlignment="1"><alignment vertical="center" wrapText="1"/></xf>'
    + '</cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>';
}

function buildQlbtxlsxBlob_(sheets, fileName) {
  if (!sheets || !sheets.length) throw new Error('Không có báo cáo để tạo file Excel.');
  var blobs = [];
  function add(path, content, mime) {
    blobs.push(Utilities.newBlob(content, mime || 'application/xml', path));
  }

  var contentTypes = [
    '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>',
    '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">',
    '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>',
    '<Default Extension="xml" ContentType="application/xml"/>',
    '<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>',
    '<Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>'
  ];
  sheets.forEach(function(sheet, index) {
    contentTypes.push('<Override PartName="/xl/worksheets/sheet' + (index + 1)
      + '.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>');
  });
  contentTypes.push('</Types>');
  add('[Content_Types].xml', contentTypes.join(''));
  add('_rels/.rels', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
    + '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">'
    + '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>'
    + '</Relationships>', 'application/vnd.openxmlformats-package.relationships+xml');

  var workbookSheets = [];
  var workbookRels = [];
  sheets.forEach(function(sheet, index) {
    var id = index + 1;
    workbookSheets.push('<sheet name="' + qlbtXmlEscape_(sheet.name).slice(0, 31)
      + '" sheetId="' + id + '" r:id="rId' + id + '"/>');
    workbookRels.push('<Relationship Id="rId' + id
      + '" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet' + id + '.xml"/>');
    add('xl/worksheets/sheet' + id + '.xml', buildQlbtxlsxSheetXml_(sheet));
  });
  workbookRels.push('<Relationship Id="rId' + (sheets.length + 1)
    + '" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>');

  add('xl/workbook.xml', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
    + '<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" '
    + 'xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">'
    + '<sheets>' + workbookSheets.join('') + '</sheets></workbook>');
  add('xl/_rels/workbook.xml.rels', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
    + '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">'
    + workbookRels.join('') + '</Relationships>', 'application/vnd.openxmlformats-package.relationships+xml');
  add('xl/styles.xml', buildQlbtxlsxStylesXml_());

  return Utilities.zip(blobs, fileName).setName(fileName).setContentType(QLBT_XLSX_MIME_);
}

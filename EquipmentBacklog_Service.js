// ================================================================
// THEO DÕI TỒN ĐỌNG PHƯƠNG TIỆN
// Dữ liệu chính: TON_DONG_PT; quan hệ SC: LK_TD_NK_SC.
// Chức năng này không thay đổi DM_PT.Trang_thai.
// ================================================================

const EQUIPMENT_BACKLOG_HEADERS_ = Object.freeze([
  'STT', 'Ma_TD', 'Ma_PT', 'Nhom_Ton_Dong', 'Noi_Dung_Ton_Dong',
  'Ghi_Chu', 'Ngay_Bat_Dau', 'Ngay_Ket_Thuc', 'Ket_Qua_Khac_Phuc', 'Huy_Ghi_Nhan'
]);
const EQUIPMENT_BACKLOG_LINK_HEADERS_ = Object.freeze(['STT', 'Ma_TD_Ref', 'Ma_NK_SC_Ref']);
const EQUIPMENT_BACKLOG_GROUPS_ = Object.freeze([
  'Điện – điều khiển', 'Động cơ', 'Hộp số – cầu – truyền lực', 'Thủy lực',
  'Rò rỉ – hao hụt dầu/nhớt/chất lỏng',
  'Phanh – lái', 'Cơ khí – truyền động', 'Kết cấu – khung vỏ',
  'Cáp – puly – tang cuốn', 'Cơ cấu nâng hạ – ngáng – càng',
  'Di chuyển – bánh xe – lốp – ray', 'Moóc – mâm kéo – ngàm khóa',
  'Cabin – quan sát – tiện nghi', 'An toàn – cảnh báo', 'Khác'
]);
const EQUIPMENT_BACKLOG_GROUP_ALIASES_ = Object.freeze({
  'dien': 'Điện – điều khiển',
  'co khi': 'Cơ khí – truyền động',
  'ket cau': 'Kết cấu – khung vỏ',
  'ro ri': 'Rò rỉ – hao hụt dầu/nhớt/chất lỏng',
  'cabin': 'Cabin – quan sát – tiện nghi',
  'an toan': 'An toàn – cảnh báo'
});
const EQUIPMENT_BACKLOG_GROUPS_BY_EQUIPMENT_ = Object.freeze({
  'Xe Đầu kéo': Object.freeze(['Điện – điều khiển', 'Động cơ', 'Hộp số – cầu – truyền lực', 'Thủy lực', 'Rò rỉ – hao hụt dầu/nhớt/chất lỏng', 'Phanh – lái', 'Cơ khí – truyền động', 'Kết cấu – khung vỏ', 'Cơ cấu nâng hạ – ngáng – càng', 'Di chuyển – bánh xe – lốp – ray', 'Moóc – mâm kéo – ngàm khóa', 'Cabin – quan sát – tiện nghi', 'An toàn – cảnh báo', 'Khác']),
  'Xe Nâng': Object.freeze(['Điện – điều khiển', 'Động cơ', 'Hộp số – cầu – truyền lực', 'Thủy lực', 'Rò rỉ – hao hụt dầu/nhớt/chất lỏng', 'Phanh – lái', 'Cơ khí – truyền động', 'Kết cấu – khung vỏ', 'Cơ cấu nâng hạ – ngáng – càng', 'Di chuyển – bánh xe – lốp – ray', 'Cabin – quan sát – tiện nghi', 'An toàn – cảnh báo', 'Khác']),
  'Xe Nâng container': Object.freeze(['Điện – điều khiển', 'Động cơ', 'Hộp số – cầu – truyền lực', 'Thủy lực', 'Rò rỉ – hao hụt dầu/nhớt/chất lỏng', 'Phanh – lái', 'Cơ khí – truyền động', 'Kết cấu – khung vỏ', 'Cơ cấu nâng hạ – ngáng – càng', 'Di chuyển – bánh xe – lốp – ray', 'Cabin – quan sát – tiện nghi', 'An toàn – cảnh báo', 'Khác']),
  'Cần cẩu bờ di động': Object.freeze(['Điện – điều khiển', 'Động cơ', 'Hộp số – cầu – truyền lực', 'Thủy lực', 'Rò rỉ – hao hụt dầu/nhớt/chất lỏng', 'Phanh – lái', 'Cơ khí – truyền động', 'Kết cấu – khung vỏ', 'Cáp – puly – tang cuốn', 'Cơ cấu nâng hạ – ngáng – càng', 'Di chuyển – bánh xe – lốp – ray', 'Cabin – quan sát – tiện nghi', 'An toàn – cảnh báo', 'Khác']),
  'Cần cẩu Gantry': Object.freeze(['Điện – điều khiển', 'Hộp số – cầu – truyền lực', 'Thủy lực', 'Rò rỉ – hao hụt dầu/nhớt/chất lỏng', 'Phanh – lái', 'Cơ khí – truyền động', 'Kết cấu – khung vỏ', 'Cáp – puly – tang cuốn', 'Cơ cấu nâng hạ – ngáng – càng', 'Di chuyển – bánh xe – lốp – ray', 'Cabin – quan sát – tiện nghi', 'An toàn – cảnh báo', 'Khác']),
  'Cần cẩu RTG': Object.freeze(['Điện – điều khiển', 'Động cơ', 'Hộp số – cầu – truyền lực', 'Thủy lực', 'Rò rỉ – hao hụt dầu/nhớt/chất lỏng', 'Phanh – lái', 'Cơ khí – truyền động', 'Kết cấu – khung vỏ', 'Cáp – puly – tang cuốn', 'Cơ cấu nâng hạ – ngáng – càng', 'Di chuyển – bánh xe – lốp – ray', 'Cabin – quan sát – tiện nghi', 'An toàn – cảnh báo', 'Khác'])
});
const EQUIPMENT_BACKLOG_TZ_ = 'Asia/Ho_Chi_Minh';
const EQUIPMENT_BACKLOG_CANCELLED_ = 'Có';

function equipmentBacklogText_(value) {
  return String(value === null || value === undefined ? '' : value).trim();
}

function equipmentBacklogNorm_(value) {
  return equipmentBacklogText_(value).normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '').replace(/[\u0111Đ]/g, 'd').toLowerCase();
}

function equipmentBacklogGroupKey_(value) {
  return equipmentBacklogNorm_(value).replace(/[-–—]+/g, ' ').replace(/\s+/g, ' ').trim();
}

function equipmentBacklogDate_(value, fieldLabel) {
  if (value instanceof Date && !isNaN(value.getTime())) return new Date(value.getTime());
  var text = equipmentBacklogText_(value);
  var date = text ? new Date(text) : null;
  if (!date || isNaN(date.getTime())) throw new Error((fieldLabel || 'Ngày') + ' không hợp lệ.');
  return date;
}

function equipmentBacklogDateOnly_(value, fieldLabel) {
  var date = equipmentBacklogDate_(value, fieldLabel);
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

function equipmentBacklogDayKey_(value) {
  var date = equipmentBacklogDate_(value, 'Ngày');
  return Utilities.formatDate(date, EQUIPMENT_BACKLOG_TZ_, 'yyyy-MM-dd');
}

function equipmentBacklogDaysInclusive_(fromValue, toValue) {
  var from = equipmentBacklogDateOnly_(fromValue, 'Ngày bắt đầu');
  var to = equipmentBacklogDateOnly_(toValue, 'Ngày kết thúc');
  return Math.floor((to.getTime() - from.getTime()) / 86400000) + 1;
}

function equipmentBacklogStatus_(row) {
  if (equipmentBacklogNorm_(row && row.Huy_Ghi_Nhan) === 'co') return 'HUY';
  return row && row.Ngay_Ket_Thuc ? 'DA_KHAC_PHUC' : 'CHUA_KHAC_PHUC';
}

function equipmentBacklogCanonicalGroup_(value) {
  var normalized = equipmentBacklogGroupKey_(value);
  if (EQUIPMENT_BACKLOG_GROUP_ALIASES_[normalized]) return EQUIPMENT_BACKLOG_GROUP_ALIASES_[normalized];
  var matched = EQUIPMENT_BACKLOG_GROUPS_.find(function(group) {
    return equipmentBacklogGroupKey_(group) === normalized;
  });
  if (!matched) throw new Error('Vui lòng chọn một Nhóm tồn đọng hợp lệ.');
  return matched;
}

function equipmentBacklogGroupForRead_(value) {
  try { return equipmentBacklogCanonicalGroup_(value); } catch (e) { return equipmentBacklogText_(value); }
}

function equipmentBacklogAllowedGroups_(equipmentGroup) {
  return (EQUIPMENT_BACKLOG_GROUPS_BY_EQUIPMENT_[equipmentBacklogText_(equipmentGroup)] || EQUIPMENT_BACKLOG_GROUPS_).slice();
}

function equipmentBacklogGroupLabel_(equipmentGroup, group) {
  if (group !== 'Di chuyển – bánh xe – lốp – ray') return group;
  if (equipmentGroup === 'Cần cẩu Gantry') return 'Di chuyển khung lớn – bánh thép/ray';
  if (equipmentGroup === 'Cần cẩu RTG') return 'Di chuyển khung lớn – bánh lốp';
  if (equipmentGroup === 'Cần cẩu bờ di động') return 'Di chuyển – bánh lốp';
  return 'Di chuyển – bánh xe/lốp';
}

function equipmentBacklogGroupOptions_(equipmentGroup) {
  return equipmentBacklogAllowedGroups_(equipmentGroup).map(function(group) {
    return { value: group, label: equipmentBacklogGroupLabel_(equipmentGroup, group) };
  });
}

function equipmentBacklogAssertGroupAllowed_(group, equipment) {
  var equipmentGroup = equipmentBacklogText_(equipment && equipment.Nhom_PT);
  if (equipmentBacklogAllowedGroups_(equipmentGroup).indexOf(group) < 0) {
    throw new Error('Nhóm tồn đọng không phù hợp với Nhóm PT "' + equipmentGroup + '".');
  }
}

function equipmentBacklogAssertSheet_(sheetName, requiredHeaders) {
  var sheet = getSS_().getSheetByName(sheetName);
  if (!sheet) throw new Error('Chưa có sheet "' + sheetName + '". Vui lòng tạo sheet theo tài liệu thiết kế.');
  var headers = getSheetHeaders_(sheetName).map(function(header) { return equipmentBacklogText_(header); });
  var missing = requiredHeaders.filter(function(header) { return headers.indexOf(header) < 0; });
  if (missing.length) throw new Error('Sheet "' + sheetName + '" thiếu cột: ' + missing.join(', ') + '.');
  return { sheet: sheet, headers: headers };
}

function equipmentBacklogAssertSchema_() {
  equipmentBacklogAssertSheet_(SHEET_NAMES.TON_DONG_PT, EQUIPMENT_BACKLOG_HEADERS_);
  equipmentBacklogAssertSheet_(SHEET_NAMES.LK_TD_NK_SC, EQUIPMENT_BACKLOG_LINK_HEADERS_);
}

function equipmentBacklogAllRows_(fresh) {
  const invoke=()=>equipmentBacklogAllRows_MeasuredImpl_(fresh);
  return typeof operationPerformanceStage_==='function'?operationPerformanceStage_("backlogHistoryMs",invoke):invoke();
}

function equipmentBacklogAllRows_MeasuredImpl_(fresh) {
  var rows = [];
  getAnnualArchiveSources_(SHEET_NAMES.TON_DONG_PT, fresh === true).forEach(function(source) {
    source.rows.forEach(function(row) {
      var copy = Object.assign({}, row);
      copy.__sourceSheet = source.sheetName;
      rows.push(copy);
    });
  });
  return rows;
}

function equipmentBacklogRepairRows_(ids) {
  const invoke=()=>equipmentBacklogRepairRows_MeasuredImpl_(ids);
  return typeof operationPerformanceStage_==='function'?operationPerformanceStage_("repairHistoryMs",invoke):invoke();
}

function equipmentBacklogRepairRows_MeasuredImpl_(ids) {
  var wanted=Array.isArray(ids)?new Set(ids.map(equipmentBacklogText_)):null;
  var byId = {};
  if(wanted&&!wanted.size)return byId;
  getAnnualArchiveRows_(SHEET_NAMES.NK_SC, false, null, wanted).forEach(function(row) {
    var id = equipmentBacklogText_(row.Ma_NK);
    if (id && (!wanted || wanted.has(id)) && !byId[id]) byId[id] = row;
  });
  return byId;
}

function equipmentBacklogEquipmentMap_(fresh) {
  var map = {};
  ((fresh ? getSheetDataOptimized_(SHEET_NAMES.DM_PT) : getCachedSheetData_(SHEET_NAMES.DM_PT)) || []).forEach(function(row) {
    var id = equipmentBacklogText_(row.Ma_PT);
    if (id) map[id] = row;
  });
  return map;
}

function equipmentBacklogLinks_(fresh) {
  const invoke=()=>equipmentBacklogLinks_MeasuredImpl_(fresh);
  return typeof operationPerformanceStage_==='function'?operationPerformanceStage_("linkReadMs",invoke):invoke();
}

function equipmentBacklogLinks_MeasuredImpl_(fresh) {
  return getAnnualArchiveRows_(SHEET_NAMES.LK_TD_NK_SC, fresh === true);
}

function equipmentBacklogFind_(maTd, includeArchive) {
  var id = equipmentBacklogText_(maTd);
  if (!id) throw new Error('Mã tồn đọng không hợp lệ.');
  const name = SHEET_NAMES.TON_DONG_PT;
  const current = readSheetRecordByKey_(getSS_().getSheetByName(name), name, 'Ma_TD', id);
  if (current) return Object.assign(current.record, {__sourceSheet:name, __rowIndex:current.rowIndex});
  if (includeArchive) {
    var archived = null;
    for (const source of getAnnualArchiveSources_(name, false, null, true)) {
      if (source.sheetName === name && source.store === 'main') continue;
      const found = readSheetRecordByKey_(source.sheet, source.sheetName, 'Ma_TD', id);
      if (!found) continue;
      if (includeArchive !== 'edit') return Object.assign(found.record, {__sourceSheet:source.sheetName, __rowIndex:found.rowIndex});
      if (archived) throw new Error('Mã tồn đọng có ở hai kho. Cần đối chiếu trước khi sửa.');
      archived = Object.assign(found.record, {__sourceSheet:source.sheetName, __rowIndex:found.rowIndex, __physicalSheet:source.sheet});
    }
    if (archived) {
      if (!equipmentBacklogCanEdit_(archived)) throw new Error('Hồ sơ lưu năm chỉ được sửa nếu đã khắc phục trong năm hiện tại.');
      return archived;
    }
  }
  throw new Error('Không tìm thấy tồn đọng ' + id + '.');
}

function equipmentBacklogCanEdit_(row) {
  return !row.__sourceSheet || row.__sourceSheet === SHEET_NAMES.TON_DONG_PT ||
    (equipmentBacklogStatus_(row) === 'DA_KHAC_PHUC' &&
     equipmentBacklogDayKey_(row.Ngay_Ket_Thuc).slice(0,4) === equipmentBacklogDayKey_(new Date()).slice(0,4));
}

function equipmentBacklogSerializeRepair_(row) {
  if (!row) return null;
  return {
    maNk: equipmentBacklogText_(row.Ma_NK),
    maPt: equipmentBacklogText_(row.Ma_PT_Ref),
    ngayGioBd: row.Ngay_Gio_BD ? new Date(row.Ngay_Gio_BD).toISOString() : '',
    ngayGioHt: row.Ngay_Gio_HT ? new Date(row.Ngay_Gio_HT).toISOString() : '',
    maHh: equipmentBacklogText_(row.Ma_HH_Ref),
    moTaHh: equipmentBacklogText_(row.Mo_Ta_HH),
    ketQuaSc: equipmentBacklogText_(row.Ket_Qua_SC),
    trangThai: equipmentBacklogText_(row.Trang_Thai)
  };
}

function equipmentBacklogBuildRow_(row, equipmentMap, linksByTd, repairMap, cutoff) {
  var maTd = equipmentBacklogText_(row.Ma_TD);
  var maPt = equipmentBacklogText_(row.Ma_PT);
  var linkIds = linksByTd[maTd] || [];
  var hasRepairDetails = repairMap !== null;
  var repairs = hasRepairDetails
    ? linkIds.map(function(id) { return equipmentBacklogSerializeRepair_(repairMap[id]); }).filter(Boolean)
    : linkIds.map(function(id) { return { maNk: id }; });
  if (cutoff && hasRepairDetails) repairs = repairs.filter(function(repair) {
    return repair.ngayGioBd && equipmentBacklogDate_(repair.ngayGioBd).getTime() <= cutoff.getTime();
  });
  if (hasRepairDetails) repairs.sort(function(a, b) { return new Date(a.ngayGioBd) - new Date(b.ngayGioBd); });
  var status = equipmentBacklogStatus_(row);
  var endForAge = cutoff || (status === 'DA_KHAC_PHUC' ? row.Ngay_Ket_Thuc : new Date());
  var age = 0;
  try { age = Math.max(0, equipmentBacklogDaysInclusive_(row.Ngay_Bat_Dau, endForAge)); } catch (e) {}
  var equipment = equipmentMap[maPt] || {};
  return {
    maTd: maTd,
    maPt: maPt,
    tenPt: equipmentBacklogText_(equipment.Ten_PT),
    nhomPt: equipmentBacklogText_(equipment.Nhom_PT),
    nhomTonDong: equipmentBacklogGroupForRead_(row.Nhom_Ton_Dong),
    noiDung: equipmentBacklogText_(row.Noi_Dung_Ton_Dong),
    ghiChu: equipmentBacklogText_(row.Ghi_Chu),
    ngayBatDau: row.Ngay_Bat_Dau ? new Date(row.Ngay_Bat_Dau).toISOString() : '',
    ngayKetThuc: row.Ngay_Ket_Thuc ? new Date(row.Ngay_Ket_Thuc).toISOString() : '',
    ketQua: equipmentBacklogText_(row.Ket_Qua_Khac_Phuc),
    huyGhiNhan: equipmentBacklogText_(row.Huy_Ghi_Nhan),
    status: status,
    soNgayTon: age,
    soLanSuaChua: repairs.length,
    lanSuaChuaGanNhat: repairs.length ? repairs[repairs.length - 1].ngayGioBd : '',
    repairs: repairs,
    sourceSheet: row.__sourceSheet || SHEET_NAMES.TON_DONG_PT,
    canEdit: equipmentBacklogCanEdit_(row)
  };
}

function equipmentBacklogLinksByTd_(onlyMaTd, fresh) {
  var linksByTd = Object.create(null);
  equipmentBacklogLinks_(fresh).forEach(function(link) {
    var maTd = equipmentBacklogText_(link.Ma_TD_Ref);
    var maNk = equipmentBacklogText_(link.Ma_NK_SC_Ref);
    if (!maTd || !maNk || (onlyMaTd && onlyMaTd !== maTd)) return;
    if (!linksByTd[maTd]) linksByTd[maTd] = [];
    if (linksByTd[maTd].indexOf(maNk) < 0) linksByTd[maTd].push(maNk);
  });
  return linksByTd;
}

function equipmentBacklogReportSources_(suppliedEquipmentMap, fresh) {
  equipmentBacklogAssertSchema_();
  var equipmentMap = suppliedEquipmentMap || equipmentBacklogEquipmentMap_(fresh);
  var linksByTd = equipmentBacklogLinksByTd_(null, fresh);
  var uniqueRows = Object.create(null);
  equipmentBacklogAllRows_(fresh).forEach(function(row) {
    var maTd = equipmentBacklogText_(row.Ma_TD);
    if (!maTd) return;
    if (!uniqueRows[maTd] || row.__sourceSheet === SHEET_NAMES.TON_DONG_PT) uniqueRows[maTd] = row;
  });
  return { equipmentMap: equipmentMap, linksByTd: linksByTd, rows: Object.values(uniqueRows) };
}

function equipmentBacklogBuildData_(sources, cutoff) {
  var rows = sources.rows;
  var repairMap = null;
  if (cutoff) {
    rows = rows.filter(function(row) {
      if (equipmentBacklogStatus_(row) === 'HUY' || !row.Ngay_Bat_Dau) return false;
      if (equipmentBacklogDate_(row.Ngay_Bat_Dau, 'Ngày bắt đầu') > cutoff) return false;
      return !row.Ngay_Ket_Thuc || equipmentBacklogDate_(row.Ngay_Ket_Thuc, 'Ngày kết thúc') > cutoff;
    });
    var hasLinks = rows.some(function(row) {
      return Boolean(sources.linksByTd[equipmentBacklogText_(row.Ma_TD)]);
    });
    if (hasLinks && !sources.repairMap) sources.repairMap = equipmentBacklogRepairRows_();
    repairMap = sources.repairMap || {};
  }
  return rows.map(function(row) {
    return equipmentBacklogBuildRow_(row, sources.equipmentMap, sources.linksByTd, repairMap, cutoff);
  });
}

function getEquipmentBacklogData(forceRefresh) {
  const invoke=()=>getEquipmentBacklogDataMeasuredImpl_(forceRefresh);
  return typeof withOperationPerformance_==='function'?withOperationPerformance_(invoke):invoke();
}

function getEquipmentBacklogDataMeasuredImpl_(forceRefresh) {
  requireManagerSession_();
  const fresh = forceRefresh === true;
  const sources = [SHEET_NAMES.TON_DONG_PT, SHEET_NAMES.LK_TD_NK_SC].flatMap(name =>
    getAnnualArchiveSources_(name, false, null, true));
  const related = [SHEET_NAMES.DM_PT, SHEET_NAMES.TON_DONG_PT, SHEET_NAMES.LK_TD_NK_SC].concat(sources.map(source => source.sheetName));
  const params = {schema:2, day: equipmentBacklogDayKey_(new Date()), sources: sources.map(s => s.store + ':' + s.sheetName)};
  const entry = tryGetReportResultCache_('equipmentBacklogList', params, Array.from(new Set(related)), fresh);
  // Cache the wire payload as text: the generic cache revives ISO strings as Date,
  // which google.script.run cannot return.
  if (entry.hit) return JSON.parse(entry.value);
  var equipmentMap = equipmentBacklogEquipmentMap_(fresh);
  var rows = equipmentBacklogBuildData_(equipmentBacklogReportSources_(equipmentMap, fresh), null).sort(function(a, b) {
    return new Date(b.ngayBatDau) - new Date(a.ngayBatDau) || a.maTd.localeCompare(b.maTd);
  });
  var equipment = Object.keys(equipmentMap).map(function(id) {
    var row = equipmentMap[id];
    return { maPt: id, tenPt: equipmentBacklogText_(row.Ten_PT), nhomPt: equipmentBacklogText_(row.Nhom_PT) };
  }).sort(function(a, b) { return a.nhomPt.localeCompare(b.nhomPt, 'vi') || a.maPt.localeCompare(b.maPt, 'vi'); });
  const report = {
    rows: rows,
    equipment: equipment,
    groups: EQUIPMENT_BACKLOG_GROUPS_.slice(),
    groupOptionsByEquipmentGroup: Object.keys(EQUIPMENT_BACKLOG_GROUPS_BY_EQUIPMENT_).reduce(function(result, equipmentGroup) {
      result[equipmentGroup] = equipmentBacklogGroupOptions_(equipmentGroup);
      return result;
    }, {}),
    summary: {
      open: rows.filter(function(row) { return row.status === 'CHUA_KHAC_PHUC'; }).length,
      closed: rows.filter(function(row) { return row.status === 'DA_KHAC_PHUC'; }).length,
      cancelled: rows.filter(function(row) { return row.status === 'HUY'; }).length
    }
  };
  saveReportResultCache_(entry, JSON.stringify(report));
  return report;
}

function equipmentBacklogAfterSave_(result, refreshMode, maTd) {
  if (refreshMode !== 'report' && refreshMode !== 'editor') return result;
  // The write has already committed. A failed refresh must never cause a write retry.
  try {
    result.reportData = getEquipmentBacklogDataMeasuredImpl_();
    if (refreshMode === 'editor') {
      const row = result.reportData.rows.find(item => item.maTd === maTd);
      if (row) {
        const ids = row.repairs.map(item => item.maNk);
        const map = equipmentBacklogRepairRows_(ids);
        const repairs = ids.map(id => equipmentBacklogSerializeRepair_(map[id])).filter(Boolean)
          .sort((a, b) => new Date(a.ngayGioBd) - new Date(b.ngayGioBd));
        result.detail = Object.assign({}, row, {repairs, soLanSuaChua:repairs.length,
          lanSuaChuaGanNhat:repairs.length ? repairs[repairs.length - 1].ngayGioBd : ''});
      }
    }
  } catch (error) {
    console.warn('Tồn đọng đã lưu. Cần tải lại báo cáo: ' + error.message);
  }
  return result;
}

function getEquipmentBacklogDetail(maTd) {
  const invoke=()=>getEquipmentBacklogDetailMeasuredImpl_(maTd);
  return typeof withOperationPerformance_==='function'?withOperationPerformance_(invoke):invoke();
}

function getEquipmentBacklogDetailMeasuredImpl_(maTd) {
  requireManagerSession_();
  equipmentBacklogAssertSchema_();
  var row = equipmentBacklogFind_(maTd, true);
  var id = equipmentBacklogText_(maTd);
  var linksByTd = equipmentBacklogLinksByTd_(id);
  return equipmentBacklogBuildRow_(row, equipmentBacklogEquipmentMap_(), linksByTd, equipmentBacklogRepairRows_(linksByTd[id] || []), null);
}

function generateEquipmentBacklogCode_(startDate) {
  var token = Utilities.formatDate(startDate, EQUIPMENT_BACKLOG_TZ_, 'yyMMdd');
  var prefix = 'TD' + token + '-';
  var max = 0;
  equipmentBacklogAllRows_().forEach(function(row) {
    var match = equipmentBacklogText_(row.Ma_TD).match(new RegExp('^' + prefix + '(\\d{2})$'));
    if (match) max = Math.max(max, Number(match[1]));
  });
  if (max >= 99) throw new Error('Ngày ' + Utilities.formatDate(startDate, EQUIPMENT_BACKLOG_TZ_, 'dd/MM/yyyy') + ' đã có 99 mã tồn đọng.');
  return prefix + String(max + 1).padStart(2, '0');
}

function equipmentBacklogPrepareCreate_(input, equipmentMap) {
  input = input || {};
  var maPt = equipmentBacklogText_(input.maPt);
  var group = equipmentBacklogCanonicalGroup_(input.nhomTonDong);
  var content = equipmentBacklogText_(input.noiDung);
  var note = equipmentBacklogText_(input.ghiChu);
  var start = equipmentBacklogDateOnly_(input.ngayBatDau, 'Ngày bắt đầu');
  if (start.getTime() > equipmentBacklogDateOnly_(new Date()).getTime()) throw new Error('Ngày bắt đầu không được trong tương lai.');
  if (!maPt) throw new Error('Vui lòng chọn Mã PT.');
  if (!content) throw new Error('Vui lòng nhập nội dung tồn đọng.');
  if (!equipmentMap[maPt]) throw new Error('Mã PT ' + maPt + ' không tồn tại trong DM_PT.');
  equipmentBacklogAssertGroupAllowed_(group, equipmentMap[maPt]);
  return { maPt: maPt, group: group, content: content, note: note, start: start };
}

function equipmentBacklogAppendPrepared_(prepared) {
  var maTd = generateEquipmentBacklogCode_(prepared.start);
  appendRowToSheet_(SHEET_NAMES.TON_DONG_PT, {
    Ma_TD: maTd, Ma_PT: prepared.maPt, Nhom_Ton_Dong: prepared.group,
    Noi_Dung_Ton_Dong: prepared.content, Ghi_Chu: prepared.note, Ngay_Bat_Dau: prepared.start,
    Ngay_Ket_Thuc: '', Ket_Qua_Khac_Phuc: '', Huy_Ghi_Nhan: ''
  });
  logAuditActionToSheet_('CREATE', SHEET_NAMES.TON_DONG_PT, maTd,
    'PT=' + prepared.maPt + '; Nhóm=' + prepared.group + '; Nội dung=' + prepared.content);
  return maTd;
}

function saveEquipmentBacklog(input) {
  const invoke=()=>saveEquipmentBacklogMeasuredImpl_(input);
  return typeof withOperationPerformance_==='function'?withOperationPerformance_(invoke):invoke();
}

function saveEquipmentBacklogMeasuredImpl_(input) {
  requireManagerSession_();
  equipmentBacklogAssertSchema_();
  var prepared = equipmentBacklogPrepareCreate_(input, equipmentBacklogEquipmentMap_());
  return runSheetWriteTransaction_(function() {
    var maTd = equipmentBacklogAppendPrepared_(prepared);
    return { success: true, maTd: maTd, message: 'Đã tạo tồn đọng ' + maTd + '.' };
  });
}

function saveEquipmentBacklogBatch(inputs, refreshMode) {
  const invoke=()=>equipmentBacklogAfterSave_(saveEquipmentBacklogBatchMeasuredImpl_(inputs), refreshMode, null);
  return typeof withOperationPerformance_==='function'?withOperationPerformance_(invoke):invoke();
}

function saveEquipmentBacklogBatchMeasuredImpl_(inputs) {
  requireManagerSession_();
  if (!Array.isArray(inputs) || !inputs.length) throw new Error('Vui lòng chọn ít nhất một phương tiện và nhập đủ thông tin tồn đọng.');
  if (inputs.length > 200) throw new Error('Mỗi lần chỉ được nhập tối đa 200 phương tiện.');
  equipmentBacklogAssertSchema_();
  var equipmentMap = equipmentBacklogEquipmentMap_();
  var preparedRows = inputs.map(function(input, index) {
    var prepared;
    try {
      prepared = equipmentBacklogPrepareCreate_(input, equipmentMap);
    } catch (error) {
      throw new Error('Dòng ' + (index + 1) + ': ' + error.message);
    }
    return prepared;
  });
  return runSheetWriteTransaction_(function() {
    // Đọc một snapshot mới sau khi có khóa; cấp mã theo đúng ngày/thứ tự nhập.
    var maxByPrefix = Object.create(null);
    equipmentBacklogAllRows_(true).forEach(function(row) {
      var match = equipmentBacklogText_(row.Ma_TD).match(/^(TD\d{6}-)(\d{2})$/);
      if (match) maxByPrefix[match[1]] = Math.max(maxByPrefix[match[1]] || 0, Number(match[2]));
    });
    var codes = preparedRows.map(function(prepared) {
      var prefix = 'TD' + Utilities.formatDate(prepared.start, EQUIPMENT_BACKLOG_TZ_, 'yyMMdd') + '-';
      var next = (maxByPrefix[prefix] || 0) + 1;
      if (next > 99) throw new Error('Ngày ' + Utilities.formatDate(prepared.start, EQUIPMENT_BACKLOG_TZ_, 'dd/MM/yyyy') + ' đã có 99 mã tồn đọng.');
      maxByPrefix[prefix] = next;
      return prefix + String(next).padStart(2, '0');
    });
    appendRowsToSheet_(SHEET_NAMES.TON_DONG_PT, preparedRows.map(function(prepared, index) {
      return {Ma_TD:codes[index],Ma_PT:prepared.maPt,Nhom_Ton_Dong:prepared.group,
        Noi_Dung_Ton_Dong:prepared.content,Ghi_Chu:prepared.note,Ngay_Bat_Dau:prepared.start,
        Ngay_Ket_Thuc:'',Ket_Qua_Khac_Phuc:'',Huy_Ghi_Nhan:''};
    }));
    logAuditActionsToSheet_(preparedRows.map(function(prepared, index) {
      return {action:'CREATE',sheetName:SHEET_NAMES.TON_DONG_PT,pkValue:codes[index],
        details:'PT=' + prepared.maPt + '; Nhóm=' + prepared.group + '; Nội dung=' + prepared.content};
    }));
    var equipmentCount = new Set(preparedRows.map(function(row) { return row.maPt; })).size;
    return {
      success: true,
      count: codes.length,
      maTdList: codes,
      message: 'Đã tạo ' + codes.length + ' tồn đọng cho ' + equipmentCount + ' phương tiện.'
    };
  });
}

function updateEquipmentBacklog(input, refreshMode) {
  const invoke=()=>equipmentBacklogAfterSave_(updateEquipmentBacklogMeasuredImpl_(input), refreshMode, input && input.maTd);
  return typeof withOperationPerformance_==='function'?withOperationPerformance_(invoke):invoke();
}

function updateEquipmentBacklogMeasuredImpl_(input) {
  requireManagerSession_();
  input = input || {};
  equipmentBacklogAssertSchema_();
  return runSheetWriteTransaction_(function() {
    var current = equipmentBacklogFind_(input.maTd, 'edit');
    if (equipmentBacklogStatus_(current) === 'HUY') throw new Error('Hãy khôi phục ghi nhận trước khi sửa.');
    var maPt = equipmentBacklogText_(input.maPt);
    var group = equipmentBacklogCanonicalGroup_(input.nhomTonDong);
    var content = equipmentBacklogText_(input.noiDung);
    var note = equipmentBacklogText_(input.ghiChu);
    var start = equipmentBacklogDateOnly_(input.ngayBatDau, 'Ngày bắt đầu');
    if (current.__physicalSheet && start.getFullYear() !== equipmentBacklogDateOnly_(current.Ngay_Bat_Dau).getFullYear()) {
      throw new Error('Ngày bắt đầu phải thuộc năm lưu hồ sơ.');
    }
    if (start.getTime() > equipmentBacklogDateOnly_(new Date()).getTime()) throw new Error('Ngày bắt đầu không được trong tương lai.');
    var equipment = equipmentBacklogEquipmentMap_()[maPt];
    if (!maPt || !equipment) throw new Error('Mã PT không hợp lệ.');
    equipmentBacklogAssertGroupAllowed_(group, equipment);
    if (!content) throw new Error('Nội dung tồn đọng không được để trống.');
    if (maPt !== equipmentBacklogText_(current.Ma_PT) && equipmentBacklogLinkedRepairIds_(input.maTd).length) {
      throw new Error('Tồn đọng đang có liên kết sửa chữa. Hãy gỡ các liên kết trước khi đổi Mã PT.');
    }
    if (current.Ngay_Ket_Thuc && equipmentBacklogDaysInclusive_(start, current.Ngay_Ket_Thuc) < 1) {
      throw new Error('Ngày bắt đầu không được sau ngày kết thúc.');
    }
    var updateData = { Ma_PT: maPt, Nhom_Ton_Dong: group, Noi_Dung_Ton_Dong: content, Ghi_Chu: note, Ngay_Bat_Dau: start };
    if (equipmentBacklogStatus_(current) === 'DA_KHAC_PHUC') {
      var savedEnd = equipmentBacklogDateOnly_(current.Ngay_Ket_Thuc);
      var correctedEnd = equipmentBacklogDateOnly_(input.ngayKetThuc, 'Ngày kết thúc');
      if (input.ngayKetThucLucMo) {
        var previousEnd = equipmentBacklogDateOnly_(input.ngayKetThucLucMo);
        if (+correctedEnd === +previousEnd) correctedEnd = savedEnd;
        else if (+previousEnd !== +savedEnd && +correctedEnd !== +savedEnd) throw new Error('Ngày khắc phục đã thay đổi. Hãy mở lại hồ sơ để chọn ngày mới.');
      }
      var correctedResult = equipmentBacklogText_(input.ketQua);
      if (!correctedResult) throw new Error('Kết quả khắc phục không được để trống.');
      if (correctedEnd.getTime() > equipmentBacklogDateOnly_(new Date()).getTime()) throw new Error('Ngày kết thúc không được trong tương lai.');
      if (equipmentBacklogDaysInclusive_(start, correctedEnd) < 1) throw new Error('Ngày kết thúc không được trước ngày bắt đầu.');
      if (correctedEnd.getTime() !== savedEnd.getTime()) {
        var linkedIds = equipmentBacklogLinkedRepairIds_(input.maTd);
        if (linkedIds.length) {
          var repairs = equipmentBacklogValidateCompletedRepairs_(linkedIds, current, equipmentBacklogRepairRows_(linkedIds));
          var latestEnd = equipmentBacklogDateOnly_(repairs.latest);
          if (correctedEnd < Math.min(savedEnd, latestEnd) || correctedEnd > Math.max(savedEnd, latestEnd)) {
            throw new Error('Chọn ngày giữa ngày khắc phục đang lưu và ngày hoàn thành SC muộn nhất, kể cả hai mốc.');
          }
        }
        updateData.Ngay_Ket_Thuc = correctedEnd;
      }
      updateData.Ket_Qua_Khac_Phuc = correctedResult;
    }
    var result = updateRowInSheet_(current.__sourceSheet || SHEET_NAMES.TON_DONG_PT, 'Ma_TD', input.maTd, updateData,
      {expectedRow:current.__rowIndex, physicalSheet:current.__physicalSheet});
    if (!result.success) throw new Error(result.message);
    if (current.__physicalSheet) bumpSheetVersion_(SHEET_NAMES.TON_DONG_PT);
    var audit = 'Sửa thông tin tồn đọng; PT=' + maPt + '.';
    if (savedEnd && correctedEnd.getTime() !== savedEnd.getTime()) audit += ' Ngày khắc phục ' +
      equipmentBacklogDayKey_(savedEnd) + ' → ' + equipmentBacklogDayKey_(correctedEnd) + '.';
    logAuditActionToSheet_('UPDATE', SHEET_NAMES.TON_DONG_PT, input.maTd, audit);
    return { success: true, message: 'Đã cập nhật ' + input.maTd + '.' };
  });
}

function setEquipmentBacklogCancelled(maTd, cancelled, reason, refreshMode) {
  requireManagerSession_();
  equipmentBacklogAssertSchema_();
  const response = runSheetWriteTransaction_(function() {
    var current = equipmentBacklogFind_(maTd, false);
    var shouldCancel = cancelled === true;
    var reasonText = equipmentBacklogText_(reason);
    if (shouldCancel && !reasonText) throw new Error('Vui lòng nhập lý do hủy ghi nhận.');
    if (shouldCancel && equipmentBacklogStatus_(current) === 'HUY') throw new Error('Bản ghi đã được hủy.');
    if (!shouldCancel && equipmentBacklogStatus_(current) !== 'HUY') throw new Error('Bản ghi không ở trạng thái hủy.');
    var result = updateRowInSheet_(SHEET_NAMES.TON_DONG_PT, 'Ma_TD', maTd, { Huy_Ghi_Nhan: shouldCancel ? EQUIPMENT_BACKLOG_CANCELLED_ : '' }, {expectedRow:current.__rowIndex});
    if (!result.success) throw new Error(result.message);
    logAuditActionToSheet_('UPDATE', SHEET_NAMES.TON_DONG_PT, maTd, shouldCancel ? 'HỦY GHI NHẬN: ' + reasonText : 'KHÔI PHỤC GHI NHẬN.');
    return { success: true, message: shouldCancel ? 'Đã hủy ghi nhận ' + maTd + '.' : 'Đã khôi phục ' + maTd + '.' };
  });
  return equipmentBacklogAfterSave_(response, refreshMode, maTd);
}

function findEquipmentBacklogRepairCandidates(maTd, searchDate) {
  const invoke=()=>findEquipmentBacklogRepairCandidatesMeasuredImpl_(maTd,searchDate);
  return typeof withOperationPerformance_==='function'?withOperationPerformance_(invoke):invoke();
}

function findEquipmentBacklogRepairCandidatesMeasuredImpl_(maTd, searchDate) {
  requireManagerSession_();
  var backlog = equipmentBacklogFind_(maTd, true);
  if (equipmentBacklogStatus_(backlog) === 'HUY') throw new Error('Bản ghi đã hủy không thể liên kết sửa chữa.');
  var anchor = equipmentBacklogDateOnly_(searchDate, 'Ngày tìm');
  if (anchor.getTime() > equipmentBacklogDateOnly_(new Date()).getTime()) throw new Error('Ngày tìm phiếu sửa chữa không được trong tương lai.');
  var start = new Date(anchor.getFullYear(), anchor.getMonth(), anchor.getDate() - 5, 0, 0, 0, 0);
  var end = new Date(anchor.getFullYear(), anchor.getMonth(), anchor.getDate() + 5, 23, 59, 59, 999);
  var backlogStart = equipmentBacklogDateOnly_(backlog.Ngay_Bat_Dau, 'Ngày bắt đầu tồn đọng');
  var existing = {};
  equipmentBacklogLinks_().forEach(function(link) {
    if (equipmentBacklogText_(link.Ma_TD_Ref) === equipmentBacklogText_(maTd)) existing[equipmentBacklogText_(link.Ma_NK_SC_Ref)] = true;
  });
  var rows = getCombinedDataByRange_(SHEET_NAMES.NK_SC, equipmentBacklogDayKey_(start), equipmentBacklogDayKey_(end), 'Ngay_Gio_BD',
    ['Ma_NK', 'Ma_PT_Ref', 'Ngay_Gio_BD', 'Ngay_Gio_HT', 'Ma_HH_Ref', 'Mo_Ta_HH', 'Ket_Qua_SC', 'Trang_Thai']).filter(function(row) {
    return equipmentBacklogText_(row.Ma_PT_Ref) === equipmentBacklogText_(backlog.Ma_PT);
  }).map(function(row) {
    var item = equipmentBacklogSerializeRepair_(row);
    item.linked = Boolean(existing[item.maNk]);
    item.beforeBacklogStart = Boolean(item.ngayGioHt && equipmentBacklogDateOnly_(item.ngayGioHt, 'Ngày hoàn thành').getTime() < backlogStart.getTime());
    item.selectable = !item.beforeBacklogStart;
    item.selectionMessage = item.beforeBacklogStart ? 'Hoàn thành trước ngày bắt đầu tồn đọng' : '';
    return item;
  }).sort(function(a, b) { return new Date(b.ngayGioBd) - new Date(a.ngayGioBd); });
  return { maTd: equipmentBacklogText_(maTd), maPt: equipmentBacklogText_(backlog.Ma_PT), from: start.toISOString(), to: end.toISOString(), rows: rows };
}

function equipmentBacklogRepairCompleted_(repair) {
  if (!repair || !repair.Ngay_Gio_HT) return false;
  var status = equipmentBacklogNorm_(repair.Trang_Thai);
  return status.indexOf('hoan thanh') >= 0 || status.indexOf('da xong') >= 0
    || status.indexOf('finished') >= 0 || status.indexOf('da chuyen doi') >= 0;
}

function equipmentBacklogLinkedRepairIds_(maTd) {
  return equipmentBacklogLinks_().filter(function(link) {
    return equipmentBacklogText_(link.Ma_TD_Ref) === equipmentBacklogText_(maTd);
  }).map(function(link) { return equipmentBacklogText_(link.Ma_NK_SC_Ref); }).filter(Boolean);
}

function equipmentBacklogValidateCompletedRepairs_(ids, backlog, repairMap) {
  var latest = null;
  var results = [];
  ids.forEach(function(id) {
    var repair = repairMap[id];
    if (!repair) throw new Error('Không tìm thấy mã sửa chữa ' + id + '.');
    if (equipmentBacklogText_(repair.Ma_PT_Ref) !== equipmentBacklogText_(backlog.Ma_PT)) {
      throw new Error('Mã ' + id + ' không thuộc phương tiện ' + backlog.Ma_PT + '.');
    }
    if (!equipmentBacklogRepairCompleted_(repair)) throw new Error('Mã ' + id + ' chưa hoàn thành sửa chữa.');
    var completedAt = equipmentBacklogDate_(repair.Ngay_Gio_HT, 'Ngày giờ hoàn thành của ' + id);
    if (equipmentBacklogDateOnly_(completedAt).getTime() < equipmentBacklogDateOnly_(backlog.Ngay_Bat_Dau).getTime()) {
      throw new Error('Phiếu ' + id + ' hoàn thành trước ngày bắt đầu tồn đọng nên không thể liên kết.');
    }
    if (!latest || completedAt.getTime() > latest.getTime()) latest = completedAt;
    var result = equipmentBacklogText_(repair.Ket_Qua_SC);
    if (result) results.push(id + ': ' + result);
  });
  return { latest: latest, resultText: results.join('; ') };
}

function linkEquipmentBacklogRepairs(maTd, maNkList, refreshMode) {
  const invoke=()=>equipmentBacklogAfterSave_(linkEquipmentBacklogRepairsMeasuredImpl_(maTd,maNkList), refreshMode, maTd);
  return typeof withOperationPerformance_==='function'?withOperationPerformance_(invoke):invoke();
}

function linkEquipmentBacklogRepairsMeasuredImpl_(maTd, maNkList) {
  requireManagerSession_();
  equipmentBacklogAssertSchema_();
  return runSheetWriteTransaction_(function() {
    var backlog = equipmentBacklogFind_(maTd, 'edit');
    if (equipmentBacklogStatus_(backlog) === 'HUY') throw new Error('Không thể liên kết bản ghi đã hủy.');
    var ids = Array.from(new Set((Array.isArray(maNkList) ? maNkList : []).map(equipmentBacklogText_).filter(Boolean)));
    if (!ids.length) throw new Error('Vui lòng chọn ít nhất một mã NK_SC.');
    var links=equipmentBacklogLinks_();
    var linkedIds=Array.from(new Set(links.filter(function(item) { return equipmentBacklogText_(item.Ma_TD_Ref)===equipmentBacklogText_(maTd); }).map(function(item) { return equipmentBacklogText_(item.Ma_NK_SC_Ref); }).filter(Boolean)));
    var repairMap = equipmentBacklogRepairRows_(ids.concat(linkedIds));
    ids.forEach(function(id) {
      if (!repairMap[id]) throw new Error('Không tìm thấy mã sửa chữa ' + id + '.');
      if (equipmentBacklogText_(repairMap[id].Ma_PT_Ref) !== equipmentBacklogText_(backlog.Ma_PT)) {
        throw new Error('Mã ' + id + ' không thuộc phương tiện ' + backlog.Ma_PT + '.');
      }
      if (repairMap[id].Ngay_Gio_HT && equipmentBacklogDateOnly_(repairMap[id].Ngay_Gio_HT).getTime() < equipmentBacklogDateOnly_(backlog.Ngay_Bat_Dau).getTime()) {
        throw new Error('Phiếu ' + id + ' hoàn thành trước ngày bắt đầu tồn đọng nên không thể liên kết.');
      }
    });
    var existing = {};
    links.forEach(function(link) {
      existing[equipmentBacklogText_(link.Ma_TD_Ref) + '|' + equipmentBacklogText_(link.Ma_NK_SC_Ref)] = true;
    });
    var toAdd = ids.filter(function(id) { return !existing[equipmentBacklogText_(maTd) + '|' + id]; });
    var isClosed = equipmentBacklogStatus_(backlog) === 'DA_KHAC_PHUC';
    if (isClosed) {
      var completed = equipmentBacklogValidateCompletedRepairs_(
        Array.from(new Set(linkedIds.concat(toAdd))), backlog, repairMap
      );
      if (equipmentBacklogDateOnly_(completed.latest) > equipmentBacklogDateOnly_(new Date())) throw new Error('Ngày hoàn thành sửa chữa không được trong tương lai.');
    }
    const newLinks=toAdd.map(function(id) { return {Ma_TD_Ref:maTd,Ma_NK_SC_Ref:id}; });
    const linkName = SHEET_NAMES.LK_TD_NK_SC;
    const yearLinks = backlog.__physicalSheet && backlog.__physicalSheet.getParent().getSheetByName(linkName + '_' + backlog.__sourceSheet.slice(-4));
    if (yearLinks && newLinks.length) {
      appendRowsToSheetUnlocked_(yearLinks.getName(), newLinks, yearLinks);
      bumpSheetVersion_(linkName);
    }
    else if(typeof appendRowsToSheet_==='function')appendRowsToSheet_(linkName,newLinks);
    else newLinks.forEach(function(row) { appendRowToSheet_(SHEET_NAMES.LK_TD_NK_SC,row); });
    if (toAdd.length) logAuditActionToSheet_('CREATE', SHEET_NAMES.LK_TD_NK_SC, maTd, 'Liên kết NK_SC: ' + toAdd.join(', '));
    return { success: true, linked: toAdd, skipped: ids.length - toAdd.length,
      ngayKetThuc: isClosed ? equipmentBacklogDate_(backlog.Ngay_Ket_Thuc).toISOString() : '',
      message: toAdd.length ? 'Đã liên kết ' + toAdd.length + ' mã sửa chữa.' : 'Các mã đã được liên kết trước đó.' };
  });
}

function equipmentBacklogDeleteLink_(maTd, maNk, backlog) {
  const name = SHEET_NAMES.LK_TD_NK_SC;
  const sources = [equipmentBacklogAssertSheet_(name, EQUIPMENT_BACKLOG_LINK_HEADERS_)];
  if (backlog && backlog.__physicalSheet) {
    const yearName = name + '_' + backlog.__sourceSheet.slice(-4);
    getAnnualArchiveSources_(name,false,null,true).filter(s=>s.sheetName===yearName).forEach(s=>{
      sources.push({sheet:s.sheet, headers:s.sheet.getRange(3,1,1,s.sheet.getLastColumn()).getValues()[0]});
    });
  }
  return sources.reduce((count, meta)=>count + equipmentBacklogDeleteLinkRows_(meta,maTd,maNk), 0);
}

function equipmentBacklogDeleteLinkRows_(meta, maTd, maNk) {
  var values = meta.sheet.getDataRange().getValues();
  var tdCol = meta.headers.indexOf('Ma_TD_Ref');
  var nkCol = meta.headers.indexOf('Ma_NK_SC_Ref');
  var deleted = 0;
  for (var index = values.length - 1; index >= 3; index--) {
    if (equipmentBacklogText_(values[index][tdCol]) !== equipmentBacklogText_(maTd) || equipmentBacklogText_(values[index][nkCol]) !== equipmentBacklogText_(maNk)) continue;
    var rowNum = index + 1;
    if (ACTIVE_SHEET_WRITE_TRANSACTION_) ACTIVE_SHEET_WRITE_TRANSACTION_.deletedRows.push({ sheet: meta.sheet, sheetName: meta.sheet.getName(), rowNum: rowNum, width: meta.headers.length, values: [values[index].slice()] });
    meta.sheet.deleteRow(rowNum);
    deleted++;
  }
  if (deleted) {
    invalidateSheetCaches_(meta.sheet.getName());
    if (meta.sheet.getName() !== SHEET_NAMES.LK_TD_NK_SC) bumpSheetVersion_(SHEET_NAMES.LK_TD_NK_SC);
  }
  return deleted;
}

function unlinkEquipmentBacklogRepair(maTd, maNk, replacement, refreshMode) {
  const invoke=()=>equipmentBacklogAfterSave_(unlinkEquipmentBacklogRepairMeasuredImpl_(maTd,maNk,replacement), refreshMode, maTd);
  return typeof withOperationPerformance_==='function'?withOperationPerformance_(invoke):invoke();
}

function unlinkEquipmentBacklogRepairMeasuredImpl_(maTd, maNk, replacement) {
  requireManagerSession_();
  return runSheetWriteTransaction_(function() {
    var backlog = equipmentBacklogFind_(maTd, 'edit');
    if (equipmentBacklogStatus_(backlog) === 'HUY') throw new Error('Hãy khôi phục ghi nhận trước khi gỡ liên kết.');
    var remainingIds = equipmentBacklogLinkedRepairIds_(maTd).filter(id => id !== equipmentBacklogText_(maNk));
    var deleted = equipmentBacklogDeleteLink_(maTd, maNk, backlog);
    if (!deleted) throw new Error('Liên kết không còn tồn tại. Hãy tải lại dữ liệu.');
    logAuditActionToSheet_('DELETE', SHEET_NAMES.LK_TD_NK_SC, maTd, 'Gỡ liên kết NK_SC ' + equipmentBacklogText_(maNk) + '; không xóa NK_SC.');
    return { success: true, ngayKetThuc: backlog.Ngay_Ket_Thuc ? equipmentBacklogDate_(backlog.Ngay_Ket_Thuc).toISOString() : '', remaining: remainingIds.length,
      message: 'Đã gỡ liên kết ' + maNk + '.' };
  });
}

function closeEquipmentBacklog(input, refreshMode) {
  const invoke=()=>equipmentBacklogAfterSave_(closeEquipmentBacklogMeasuredImpl_(input), refreshMode, input && input.maTd);
  return typeof withOperationPerformance_==='function'?withOperationPerformance_(invoke):invoke();
}

function closeEquipmentBacklogMeasuredImpl_(input) {
  requireManagerSession_();
  input = input || {};
  var maTd = equipmentBacklogText_(input.maTd);
  return runSheetWriteTransaction_(function() {
    var current = equipmentBacklogFind_(maTd, false);
    if (equipmentBacklogStatus_(current) !== 'CHUA_KHAC_PHUC') throw new Error('Chỉ tồn đọng chưa khắc phục mới được kết thúc.');
    var resultText = equipmentBacklogText_(input.ketQua);
    var mode = equipmentBacklogText_(input.mode) === 'REPAIR' ? 'REPAIR' : 'DIRECT';
    var endDate;
    var selectedNkList = [];
    var repairsToLink = [];
    if (mode === 'REPAIR') {
      selectedNkList = Array.from(new Set((Array.isArray(input.maNkList) ? input.maNkList : [input.maNk])
        .map(equipmentBacklogText_).filter(Boolean)));
      if (!selectedNkList.length) throw new Error('Vui lòng chọn ít nhất một mã sửa chữa đã hoàn thành làm căn cứ kết thúc.');
      var repairMap = equipmentBacklogRepairRows_(selectedNkList);
      var closeCalculation = equipmentBacklogValidateCompletedRepairs_(selectedNkList, current, repairMap);
      var searchAnchor = equipmentBacklogDateOnly_(input.ngayTim, 'Ngày đã SC');
      if (searchAnchor.getTime() > equipmentBacklogDateOnly_(new Date()).getTime()) throw new Error('Ngày đã SC không được trong tương lai.');
      var searchStart = new Date(searchAnchor.getFullYear(), searchAnchor.getMonth(), searchAnchor.getDate() - 5, 0, 0, 0, 0);
      var searchEnd = new Date(searchAnchor.getFullYear(), searchAnchor.getMonth(), searchAnchor.getDate() + 5, 23, 59, 59, 999);
      var linkedSet = {};
      equipmentBacklogLinkedRepairIds_(maTd).forEach(function(id) { linkedSet[id] = true; });
      selectedNkList.forEach(function(id) {
        if (linkedSet[id]) return;
        var repairStart = equipmentBacklogDate_(repairMap[id].Ngay_Gio_BD, 'Ngày giờ bắt đầu sửa chữa của ' + id);
        if (repairStart.getTime() < searchStart.getTime() || repairStart.getTime() > searchEnd.getTime()) {
          throw new Error('Mã ' + id + ' không nằm trong khoảng 5 ngày trước đến 5 ngày sau ngày đã chọn.');
        }
      });
      endDate = equipmentBacklogDateOnly_(closeCalculation.latest, 'Ngày hoàn thành sửa chữa');
      if (!resultText) resultText = closeCalculation.resultText;
      repairsToLink = selectedNkList.filter(function(id) { return !linkedSet[id]; });
      var repairsToUnlink = Object.keys(linkedSet).filter(function(id) { return selectedNkList.indexOf(id) < 0; });
      equipmentBacklogAssertSheet_(SHEET_NAMES.LK_TD_NK_SC, EQUIPMENT_BACKLOG_LINK_HEADERS_);
    } else {
      selectedNkList = equipmentBacklogLinkedRepairIds_(maTd);
      if (selectedNkList.length) {
        var directRepairMap = equipmentBacklogRepairRows_(selectedNkList);
        var directCloseCalculation = equipmentBacklogValidateCompletedRepairs_(selectedNkList, current, directRepairMap);
        endDate = equipmentBacklogDateOnly_(directCloseCalculation.latest, 'Ngày hoàn thành sửa chữa');
      } else {
        endDate = equipmentBacklogDateOnly_(input.ngayKetThuc, 'Ngày kết thúc');
      }
    }
    if (!resultText) throw new Error('Vui lòng nhập kết quả khắc phục.');
    if (endDate.getTime() > equipmentBacklogDateOnly_(new Date()).getTime()) throw new Error('Ngày kết thúc không được trong tương lai.');
    if (equipmentBacklogDaysInclusive_(current.Ngay_Bat_Dau, endDate) < 1) throw new Error('Ngày kết thúc không được trước ngày bắt đầu.');
    var linkedAdded = [];
    if (mode === 'REPAIR') {
      repairsToUnlink.forEach(function(id) { equipmentBacklogDeleteLink_(maTd, id); });
      repairsToLink.forEach(function(id) {
        appendRowToSheet_(SHEET_NAMES.LK_TD_NK_SC, { Ma_TD_Ref: maTd, Ma_NK_SC_Ref: id });
        linkedAdded.push(id);
      });
      if (linkedAdded.length) logAuditActionToSheet_('CREATE', SHEET_NAMES.LK_TD_NK_SC, maTd, 'Tự liên kết NK_SC khi kết thúc: ' + linkedAdded.join(', '));
      if (repairsToUnlink.length) logAuditActionToSheet_('DELETE', SHEET_NAMES.LK_TD_NK_SC, maTd, 'Đồng bộ liên kết khi kết thúc; gỡ: ' + repairsToUnlink.join(', ') + '; không xóa NK_SC.');
    }
    var update = updateRowInSheet_(SHEET_NAMES.TON_DONG_PT, 'Ma_TD', maTd, { Ngay_Ket_Thuc: endDate, Ket_Qua_Khac_Phuc: resultText }, {expectedRow:current.__rowIndex});
    if (!update.success) throw new Error(update.message);
    logAuditActionToSheet_('UPDATE', SHEET_NAMES.TON_DONG_PT, maTd, 'KẾT THÚC; hình thức=' + mode + (selectedNkList.length ? '; NK_SC=' + selectedNkList.join(', ') : '') + '; kết quả=' + resultText);
    return { success: true, linkedAdded: linkedAdded, maNkKetThuc: selectedNkList, ngayKetThuc: endDate.toISOString(),
      message: (linkedAdded.length ? 'Đã liên kết ' + linkedAdded.length + ' phiếu và kết thúc tồn đọng ' : 'Đã kết thúc tồn đọng ') + maTd +
        (mode === 'DIRECT' && selectedNkList.length ? '; ngày kết thúc lấy theo phiếu SC hoàn thành muộn nhất.' : '.') };
  });
}

function reopenEquipmentBacklog(maTd, reason, linkAction, maNkList, refreshMode) {
  requireManagerSession_();
  const response = runSheetWriteTransaction_(function() {
    var current = equipmentBacklogFind_(maTd, false);
    if (equipmentBacklogStatus_(current) !== 'DA_KHAC_PHUC') throw new Error('Chỉ bản ghi đã khắc phục mới được mở lại.');
    var reasonText = equipmentBacklogText_(reason);
    if (!reasonText) throw new Error('Vui lòng nhập lý do mở lại.');
    var existingIds = equipmentBacklogLinkedRepairIds_(maTd);
    var action = equipmentBacklogText_(linkAction).toUpperCase() || 'KEEP';
    if (['KEEP', 'REMOVE_SELECTED', 'REMOVE_ALL'].indexOf(action) < 0) throw new Error('Lựa chọn xử lý liên kết không hợp lệ.');
    var requestedIds = Array.from(new Set((Array.isArray(maNkList) ? maNkList : []).map(equipmentBacklogText_).filter(Boolean)));
    var removeIds = action === 'REMOVE_ALL' ? existingIds.slice() : (action === 'REMOVE_SELECTED' ? requestedIds : []);
    removeIds.forEach(function(id) {
      if (existingIds.indexOf(id) < 0) throw new Error('Liên kết ' + id + ' không còn tồn tại. Hãy tải lại dữ liệu.');
    });
    removeIds.forEach(function(id) { equipmentBacklogDeleteLink_(maTd, id); });
    var result = updateRowInSheet_(SHEET_NAMES.TON_DONG_PT, 'Ma_TD', maTd, { Ngay_Ket_Thuc: '', Ket_Qua_Khac_Phuc: '' }, {expectedRow:current.__rowIndex});
    if (!result.success) throw new Error(result.message);
    logAuditActionToSheet_('UPDATE', SHEET_NAMES.TON_DONG_PT, maTd, 'MỞ LẠI TỒN ĐỌNG: ' + reasonText + '; xử lý liên kết=' + action + '; gỡ=' + removeIds.join(', '));
    if (removeIds.length) logAuditActionToSheet_('DELETE', SHEET_NAMES.LK_TD_NK_SC, maTd, 'Mở lại và gỡ liên kết: ' + removeIds.join(', ') + '; không xóa NK_SC.');
    return { success: true, removedLinks: removeIds, remainingLinks: existingIds.filter(function(id) { return removeIds.indexOf(id) < 0; }),
      message: 'Đã mở lại ' + maTd + (removeIds.length ? ' và gỡ ' + removeIds.length + ' liên kết.' : '; giữ nguyên các liên kết.') };
  });
  return equipmentBacklogAfterSave_(response, refreshMode, maTd);
}

function submitStartRepairForBacklog(repairData, maTd) {
  requireManagerSession_();
  try {
    return runSheetWriteTransaction_(function() {
      var backlog = equipmentBacklogFind_(maTd, false);
      if (equipmentBacklogStatus_(backlog) === 'HUY') throw new Error('Tồn đọng đã hủy.');
      if (equipmentBacklogText_(repairData && repairData.maPt) !== equipmentBacklogText_(backlog.Ma_PT)) throw new Error('Mã PT của phiếu sửa chữa không khớp tồn đọng.');
      var response = submitStartRepairTransactional_(repairData);
      if (!response || !response.success) throw new Error(response && response.message ? response.message : 'Không tạo được phiếu sửa chữa.');
      linkEquipmentBacklogRepairs(maTd, response.maNkList || [response.maNk]);
      response.message += ' Đã liên kết với tồn đọng ' + maTd + '.';
      response.maTd = maTd;
      return response;
    });
  } catch (error) {
    return { success: false, message: 'Không ghi dữ liệu vì giao dịch sửa chữa/tồn đọng bị lỗi: ' + error.message };
  }
}

function buildEquipmentBacklogEmailSheet_(cutoff, label, name, suppliedSources) {
  var cutoffEnd = new Date(cutoff.getFullYear(), cutoff.getMonth(), cutoff.getDate(), 23, 59, 59, 999);
  var sources = suppliedSources || equipmentBacklogReportSources_();
  var rowsData = equipmentBacklogBuildData_(sources, cutoffEnd).sort(function(a, b) { return a.nhomPt.localeCompare(b.nhomPt, 'vi') || a.maPt.localeCompare(b.maPt, 'vi') || new Date(a.ngayBatDau) - new Date(b.ngayBatDau); });
  var rows = [
    emailSheetRow_([label.toUpperCase()], 'title'),
    emailSheetRow_(['Ngày chốt', Utilities.formatDate(cutoffEnd, EQUIPMENT_BACKLOG_TZ_, 'dd/MM/yyyy')], 'meta'),
    emailSheetRow_([]),
    emailSheetRow_(['STT', 'Nhóm PT', 'Mã PT', 'Nhóm tồn đọng', 'Nội dung', 'Ghi chú', 'Ngày bắt đầu', 'Số ngày tồn', 'Số lần SC', 'Lần SC gần nhất'], 'header')
  ];
  rowsData.forEach(function(row, index) {
    rows.push(emailSheetRow_([index + 1, row.nhomPt, row.maPt, row.nhomTonDong, row.noiDung, row.ghiChu,
      Utilities.formatDate(new Date(row.ngayBatDau), EQUIPMENT_BACKLOG_TZ_, 'dd/MM/yyyy'), row.soNgayTon,
      row.soLanSuaChua, row.lanSuaChuaGanNhat ? Utilities.formatDate(new Date(row.lanSuaChuaGanNhat), EQUIPMENT_BACKLOG_TZ_, 'dd/MM/yyyy HH:mm') : '']));
  });
  if (!rowsData.length) rows.push(emailSheetRow_(['Không có tồn đọng chưa khắc phục tại ngày chốt.'], 'ok'));
  return { name: name, label: label, rows: rows, widths: [7, 20, 14, 24, 55, 36, 16, 14, 13, 22] };
}

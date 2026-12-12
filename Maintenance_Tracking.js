// ============================================================================
// THEO DÕI BẢO DƯỠNG PHƯƠNG TIỆN
// Theo dõi cấp, mốc, lần và phiên bảo dưỡng; không theo dõi nội dung kỹ thuật.
// ============================================================================

const MAINTENANCE_GROUP_CODES = Object.freeze({
  XE_DAU_KEO: 'DK',
  XE_NANG: 'XN',
  XE_NANG_CONTAINER: 'NC',
  CAN_CAU_BO_DI_DONG: 'CB',
  CAN_CAU_RTG: 'RG',
  CAN_CAU_QC: 'QC',
  CAN_CAU_GANTRY: 'QC'
});

const MAINTENANCE_STATUS = Object.freeze({
  ACTIVE_PLAN: 'DANG_THEO_DOI',
  PAUSED_PLAN: 'TAM_KHOA',
  STOPPED_PLAN: 'NGUNG_THEO_DOI',
  IN_PROGRESS: 'DANG_BAO_DUONG',
  PAUSED: 'TAM_DUNG',
  COMPLETED: 'HOAN_THANH',
  CANCELLED: 'HUY'
});

const MAINTENANCE_END_TYPES = Object.freeze([
  'TAM_DUNG_KHAI_THAC',
  'HOAN_THANH_CAP_BD'
]);

const MAINTENANCE_CAPS = Object.freeze(['A03', 'A06', 'A10', 'A15', 'A20', 'A30', 'A45', 'T06', 'T12']);
const MAINTENANCE_ALL_PT_SCOPE = 'TAT_CA';
const MAINTENANCE_CONFIG_ACTIVE = 'DANG_DUNG';
const MAINTENANCE_CONFIG_PAUSED = 'TAM_NGUNG';
const MAINTENANCE_SCOPE_ID_CODES = Object.freeze({
  'GW01,GW02,GW03,GW04,GW05': 'GW',
  'LB01,LB02': 'LB',
  'RTG01,RTG04': 'R14',
  'RTG02,RTG03': 'R23'
});
const MAINTENANCE_CB_ENGINE_BASE_SCOPE = 'GW01,GW02,GW03,GW05,LB01';
const MAINTENANCE_ENGINE_HOUR_PT_CODES = Object.freeze([
  'GW01', 'GW02', 'GW03', 'GW04', 'GW05',
  'RTG01', 'RTG02', 'RTG03', 'RTG04'
]);
const MAINTENANCE_ENGINE_ONLY_GROUP_KEYS = Object.freeze([
  'XE_DAU_KEO', 'XE_NANG', 'XE_NANG_CONTAINER'
]);
const MAINTENANCE_OVERHAUL_RUN_IN_MIN = 30;
const MAINTENANCE_OVERHAUL_RUN_IN_MAX = 100;
const MAINTENANCE_OVERHAUL_RUN_IN_DEFAULT = 50;
const MAINTENANCE_POST_OVERHAUL_CAP = 'SDT';
const MAINTENANCE_ENGINE_HOUR_TYPES = Object.freeze({
  PERIODIC: 'Cập nhật giờ động cơ định kỳ',
  REPLACEMENT: 'Thay mới đồng hồ giờ động cơ'
});

function maintenanceNormalize_(value) {
  return String(value == null ? '' : value).trim();
}

function maintenanceUpper_(value) {
  return maintenanceNormalize_(value).toUpperCase();
}

function maintenanceKey_(value) {
  return maintenanceUpper_(value)
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/Đ/g, 'D')
    .replace(/[^A-Z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '');
}

function maintenanceCap_(value) {
  const cap = maintenanceUpper_(value).replace(/\s+/g, '');
  if (cap === 'A3' || cap === 'A03') return 'A03';
  if (cap === 'A6' || cap === 'A06') return 'A06';
  if (cap === '6T' || cap === 'T6' || cap === 'T06' || cap === 'BD_DC_6_THANG') return 'T06';
  if (cap === '12T' || cap === 'T12' || cap === 'BD_DC_12_THANG') return 'T12';
  return cap;
}

function maintenanceValidCap_(value) {
  const cap = maintenanceCap_(value);
  return /^A\d{2}$/.test(cap) || /^T\d{2}$/.test(cap);
}

// Phân hệ nghiệp vụ có ba giá trị. Slot chỉ dùng lại công thức/ID TP và DC hiện có;
// không dùng slot làm tên phân hệ khi ghi sheet, JSON hoặc trả báo cáo.
function maintenancePhase_(value) {
  const key=maintenanceKey_(value);
  if(key==='CAC_CO_CAU'||key==='CO_CAU')return 'CAC_CO_CAU';
  if(key==='CHUNG'||key==='TP'||key==='TOAN_PT')return 'CHUNG';
  if(key==='DONG_CO'||key==='DC'||key==='DONG_CO_RTG')return 'DONG_CO';
  return maintenanceUpper_(value);
}
function maintenancePhaseLabel_(value) {
  return {CHUNG:'Động cơ và các cơ cấu',CAC_CO_CAU:'Các cơ cấu',DONG_CO:'Động cơ'}[maintenancePhase_(value)]||value;
}
function maintenancePhaseForMode_(value,mode) {
  if(maintenancePhaseSlot_(value)==='DONG_CO')return 'DONG_CO';
  return maintenanceUpper_(mode)==='CHUNG'?'CHUNG':'Cac co cau';
}
function maintenanceStoredPhase_(value, context) {
  const phase=maintenancePhase_(value);
  if(!['CHUNG','CAC_CO_CAU','DONG_CO'].includes(phase))throw new Error((context ? context + ', cột Phan_He: ' : '') + 'Phân hệ phải là CHUNG, Cac co cau hoặc DONG_CO.');
  return phase==='CAC_CO_CAU'?'Cac co cau':phase;
}

function maintenancePhaseSlot_(value) {
  const phase = maintenanceKey_(value);
  if (phase === 'TP' || phase === 'TOAN_PT' || phase === 'CHUNG' || phase === 'CAC_CO_CAU') return 'CHUNG';
  if (phase === 'DC' || phase === 'DONG_CO' || phase === 'DONG_CO_RTG') return 'DONG_CO';
  return maintenanceUpper_(value);
}

// Tên lưu mới của năng lượng; mã nội bộ vẫn dùng cho quy tắc tính/kiểm tra.
function maintenanceEnergy_(value) {
  const key = maintenanceKey_(value);
  if (key === 'DIEN_DONG_CO' || key === 'CA_HAI') return 'CA_HAI';
  if (key === 'DONG_CO' || key === 'DIEN') return key;
  return maintenanceUpper_(value);
}
function maintenanceEnergyLabel_(value) {
  return { DONG_CO: 'Động cơ', DIEN: 'Điện', CA_HAI: 'Điện-Động cơ' }[maintenanceEnergy_(value)] || value;
}

function maintenancePhaseCode_(value) {
  const phase = maintenancePhaseSlot_(value);
  if (phase === 'CHUNG') return 'TP';
  if (phase === 'DONG_CO') return 'DC';
  throw new Error('Phân hệ phải là CHUNG, Cac co cau hoặc DONG_CO.');
}

function maintenanceEngineWithCommon_(equipment) {
  const characteristic = typeof maintenanceCharacteristicCurrent_ === 'function' && equipment &&
    maintenanceCharacteristicCurrent_(equipment.Ma_PT);
  if (characteristic) return maintenanceUpper_(characteristic.Che_Do_BD_Dong_Co) === 'CHUNG';
  if (typeof equipmentGroupIsNew_ === 'function' && equipmentGroupIsNew_(equipment && equipment.Nhom_PT)) return false;
  return maintenanceUpper_(equipment && equipment.Ma_PT) === 'LB02' || MAINTENANCE_ENGINE_ONLY_GROUP_KEYS.indexOf(maintenanceKey_(equipment && equipment.Nhom_PT)) !== -1;
}

function maintenancePostOverhaulPlanId_(overhaulId) {
  return 'KHBD-DT-' + maintenanceNormalize_(overhaulId);
}

function maintenanceIsPostOverhaulPlan_(plan) {
  return maintenanceNormalize_(plan && plan.Ma_KH_BD).indexOf('KHBD-DT-') === 0 &&
    maintenanceCap_(plan && plan.Cap_Ke_Tiep) === MAINTENANCE_POST_OVERHAUL_CAP;
}

function maintenancePostOverhaulId_(plan) {
  return maintenanceIsPostOverhaulPlan_(plan)
    ? maintenanceNormalize_(plan.Ma_KH_BD).slice('KHBD-DT-'.length) : '';
}

function maintenancePtScope_(value) {
  const normalized = maintenanceUpper_(value);
  if (!normalized || normalized === MAINTENANCE_ALL_PT_SCOPE || normalized === 'ALL' || normalized === '*') {
    return MAINTENANCE_ALL_PT_SCOPE;
  }
  const codes = normalized.split(/[;,]/).map(function(code) {
    return maintenanceUpper_(code).replace(/[^A-Z0-9_-]/g, '');
  }).filter(Boolean);
  if (!codes.length) return MAINTENANCE_ALL_PT_SCOPE;
  if (codes.indexOf(MAINTENANCE_ALL_PT_SCOPE) !== -1) {
    throw new Error('Phạm vi PT dùng TAT_CA hoặc danh sách Mã PT, không dùng đồng thời cả hai.');
  }
  return Array.from(new Set(codes)).sort().join(',');
}

function maintenancePtScopeCodes_(value) {
  const scope = maintenancePtScope_(value);
  return scope === MAINTENANCE_ALL_PT_SCOPE ? [] : scope.split(',');
}

function maintenanceScopeContainsPt_(scopeValue, maPt) {
  const scope = maintenancePtScope_(scopeValue);
  return scope === MAINTENANCE_ALL_PT_SCOPE || maintenancePtScopeCodes_(scope).indexOf(maintenanceUpper_(maPt)) !== -1;
}

function maintenanceScopeIdSuffix_(scopeValue) {
  const scope = maintenancePtScope_(scopeValue);
  if (scope === MAINTENANCE_ALL_PT_SCOPE) return '';
  const knownCode = MAINTENANCE_SCOPE_ID_CODES[scope];
  if (knownCode) return '-' + knownCode;
  const scopeCodes = maintenancePtScopeCodes_(scope);
  if (scopeCodes.length === 1) return '-' + scopeCodes[0];
  let hash = 0;
  for (let index = 0; index < scope.length; index++) {
    hash = ((hash * 31) + scope.charCodeAt(index)) >>> 0;
  }
  return '-PV' + hash.toString(36).toUpperCase().slice(-5).padStart(5, '0');
}

function maintenanceConfigIsInactive_(rowOrStatus) {
  const status = maintenanceUpper_(rowOrStatus && typeof rowOrStatus === 'object' ? rowOrStatus.Trang_Thai : rowOrStatus);
  return status === MAINTENANCE_CONFIG_PAUSED || status === 'NGUNG_DUNG';
}

function maintenanceConfigBaseId_(id) {
  return maintenanceUpper_(id).replace(/-V\d{2,}$/i, '');
}

function maintenanceNextConfigVersionId_(baseId, rows) {
  const base = maintenanceConfigBaseId_(baseId);
  let maxVersion = 0;
  (rows || []).forEach(function(row) {
    const id = maintenanceUpper_(row && row.Ma_CH_BD);
    if (id === base) maxVersion = Math.max(maxVersion, 1);
    const match = new RegExp('^' + base.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '-V(\\d{2,})$').exec(id);
    if (match) maxVersion = Math.max(maxVersion, parseInt(match[1], 10) || 0);
  });
  if (maxVersion === 0) return base;
  const nextVersion = maxVersion + 1;
  if (nextVersion > 99) throw new Error('Mã cấu hình ' + base + ' đã vượt quá 99 phiên bản.');
  return base + '-V' + String(nextVersion).padStart(2, '0');
}

function maintenanceConfigBusinessKey_(row) {
  const source = row || {};
  return maintenanceNormalize_(source.Nhom_PT) + '|' +
    maintenancePtScope_(source.Pham_Vi_PT) + '|' +
    maintenancePhaseSlot_(source.Phan_He) + '|' +
    maintenanceCap_(source.Cap_BD);
}

function maintenanceGroupCode_(group) {
  const declared = typeof equipmentGroupRows_ === 'function' ? equipmentGroupRows_().find(r => equipmentGroupNameKey_(r.Ten_Nhom) === equipmentGroupNameKey_(group)) : null;
  const code = declared ? declared.Ma_Nhom : MAINTENANCE_GROUP_CODES[maintenanceKey_(group)];
  if (!code) throw new Error('Nhóm PT "' + maintenanceNormalize_(group) + '" chưa có mã viết tắt bảo dưỡng.');
  return code;
}

function maintenanceNumber_(value) {
  if (value === '' || value == null) return null;
  const numberValue = Number(value);
  return Number.isFinite(numberValue) ? numberValue : null;
}

function maintenanceDate_(value) {
  if (!value) return null;
  const parsed = typeof parseDateSafe === 'function' ? parseDateSafe(value) : new Date(value);
  return parsed && !isNaN(parsed.getTime()) ? parsed : null;
}

function maintenanceIso_(value) {
  const parsed = maintenanceDate_(value);
  return parsed ? parsed.toISOString() : '';
}

// Google Sheets trả ô ngày dưới dạng Date. Phải đổi toàn bộ Date thành chuỗi
// trước khi trả qua google.script.run, nếu không client có thể nhận null cho cả gói.
function maintenanceSerializableForClient_(value) {
  if (value === null || value === undefined) return value;
  return JSON.parse(JSON.stringify(value));
}

function maintenanceDayKey_(value) {
  const parsed = maintenanceDate_(value);
  if (!parsed) return '';
  return Utilities.formatDate(parsed, Session.getScriptTimeZone(), 'yyyy-MM-dd');
}

function maintenanceRows_(sheetName, fresh) {
  const rows = fresh === true ? getSheetDataOptimized_(sheetName) : getCachedSheetData_(sheetName);
  return Array.isArray(rows) ? rows : [];
}

function maintenanceHistoryRows_(sheetName, fresh) {
  if (typeof getAnnualArchiveRows_ === 'function' && [
    SHEET_NAMES.NK_BD,
    SHEET_NAMES.LS_PHIEN_BD,
    SHEET_NAMES.LS_GIO_DC,
    SHEET_NAMES.LS_GIO_HD,
    SHEET_NAMES.LS_DAI_TU_DC
  ].indexOf(sheetName) !== -1) {
    return getAnnualArchiveRows_(sheetName, fresh === true);
  }
  return maintenanceRows_(sheetName, fresh);
}

// Chỉ kiểm tra sheet/cột khi chuẩn bị ghi dữ liệu bảo dưỡng.
// Luồng mở màn hình và báo cáo không gọi các hàm này nên không phát sinh lượt đọc cấu trúc riêng.
const MAINTENANCE_WRITE_HEADER_CACHE_ = {};

function maintenanceWriteHeaders_(sheetName) {
  if (MAINTENANCE_WRITE_HEADER_CACHE_[sheetName]) return MAINTENANCE_WRITE_HEADER_CACHE_[sheetName];
  const ss = getSS_();
  const sheet = ss && ss.getSheetByName(sheetName);
  if (!sheet) {
    throw new Error('Không tìm thấy sheet "' + sheetName + '". Không thể ghi dữ liệu bảo dưỡng.');
  }
  if (sheet.getLastRow() < 3 || sheet.getLastColumn() < 1) {
    throw new Error('Sheet "' + sheetName + '" chưa có hàng tiêu đề tại hàng 3. Không thể ghi dữ liệu bảo dưỡng.');
  }
  const headers = sheet.getRange(3, 1, 1, sheet.getLastColumn()).getValues()[0].map(function(header) {
    return maintenanceNormalize_(header);
  });
  MAINTENANCE_WRITE_HEADER_CACHE_[sheetName] = headers;
  return headers;
}

function maintenanceAssertWriteColumns_(sheetName, columns) {
  const headers = maintenanceWriteHeaders_(sheetName);
  const missing = Array.from(new Set((columns || []).map(maintenanceNormalize_).filter(Boolean))).filter(function(column) {
    return headers.indexOf(column) === -1;
  });
  if (missing.length) {
    throw new Error('Sheet "' + sheetName + '" thiếu hoặc sai tiêu đề cột tại hàng 3: ' + missing.join(', ') + '. Không ghi dữ liệu.');
  }
}

function maintenanceStoredPhaseRow_(sheetName, row) {
  if (sheetName === SHEET_NAMES.DM_DAC_TINH_PT && row && Object.prototype.hasOwnProperty.call(row, 'Nguon_Nang_Luong')) {
    return Object.assign({}, row, { Nguon_Nang_Luong: maintenanceEnergyLabel_(row.Nguon_Nang_Luong) });
  }
  if ([SHEET_NAMES.DM_CAP_BD, SHEET_NAMES.KH_BD_PT].indexOf(sheetName) < 0 || !row || !Object.prototype.hasOwnProperty.call(row, 'Phan_He')) return row;
  return Object.assign({}, row, { Phan_He: maintenanceStoredPhase_(row.Phan_He) });
}

function maintenanceAppendRowStrict_(sheetName, rowData) {
  rowData = maintenanceStoredPhaseRow_(sheetName, rowData);
  maintenanceAssertWriteColumns_(sheetName, Object.keys(rowData || {}));
  return appendRowToSheet_(sheetName, rowData);
}

function maintenanceUpdateRowStrict_(sheetName, pkColumnName, pkValue, updateData, currentSheetRows) {
  updateData = maintenanceStoredPhaseRow_(sheetName, updateData);
  maintenanceAssertWriteColumns_(sheetName, [pkColumnName].concat(Object.keys(updateData || {})));
  // Chỉ truyền các hàng nguyên thứ tự của sheet hiện hành đã đọc trong giao dịch.
  // updateRowInSheet_ đối chiếu lại khóa tại hàng vật lý trước khi chụp và ghi.
  const key = maintenanceNormalize_(pkValue);
  const index = currentSheetRows ? currentSheetRows.findIndex(row => maintenanceNormalize_(row[pkColumnName]) === key) : -1;
  return updateRowInSheet_(sheetName, pkColumnName, pkValue, updateData, index >= 0 ? { expectedRow: index + 4 } : undefined);
}

// Ghi nhóm cùng sheet trong giao dịch hiện hành; không đổi chuẩn tên/mã/cột.
function maintenanceApplyRowsStrict_(sheetName, pkColumnName, updates, creates) {
  const patches = new Map();
  (updates || []).forEach(function(item) {
    const key = String(item.pkValue);
    patches.set(key, Object.assign({}, patches.get(key) || {}, maintenanceStoredPhaseRow_(sheetName, item.updateData)));
  });
  const items = Array.from(patches, function(entry) { return {pkValue:entry[0], updateData:entry[1]}; });
  const rows = (creates || []).map(function(row) { return maintenanceStoredPhaseRow_(sheetName, row); });
  if (typeof updateRowsInSheetByPk_ !== 'function' || typeof appendRowsToSheet_ !== 'function') {
    items.forEach(function(item) { const result=maintenanceUpdateRowStrict_(sheetName,pkColumnName,item.pkValue,item.updateData); if(!result.success)throw new Error('Không cập nhật được '+item.pkValue); });
    rows.forEach(function(row) { maintenanceAppendRowStrict_(sheetName,row); });
    return;
  }
  const columns = items.length ? [pkColumnName] : [];
  items.forEach(function(item) { columns.push.apply(columns,Object.keys(item.updateData)); });
  rows.forEach(function(row) { columns.push.apply(columns,Object.keys(row)); });
  if (columns.length) maintenanceAssertWriteColumns_(sheetName, columns);
  if (items.length) { const result=updateRowsInSheetByPk_(sheetName,pkColumnName,items); if(!result.success)throw new Error('Không cập nhật được '+sheetName); }
  if (rows.length) appendRowsToSheet_(sheetName,rows);
}

function maintenanceDeleteRowStrict_(sheetName, pkColumnName, pkValue) {
  maintenanceAssertWriteColumns_(sheetName, [pkColumnName]);
  return deleteRowFromSheet_(sheetName, pkColumnName, pkValue);
}

var MAINTENANCE_NEW_EQUIPMENT_CONTEXT_ = null;
function maintenanceEquipmentMap_() {
  const map = {};
  (getCachedSheetData_(SHEET_NAMES.DM_PT) || []).forEach(function(pt) {
    const maPt = maintenanceUpper_(pt.Ma_PT);
    if (maPt) map[maPt] = pt;
  });
  if (MAINTENANCE_NEW_EQUIPMENT_CONTEXT_) map[maintenanceUpper_(MAINTENANCE_NEW_EQUIPMENT_CONTEXT_.Ma_PT)] = MAINTENANCE_NEW_EQUIPMENT_CONTEXT_;
  return map;
}

function maintenanceAssertPtAccess_(session, maPt, tempMaPt) {
  const equipment = maintenanceEquipmentMap_()[maintenanceUpper_(maPt)];
  if (!equipment) throw new Error('Không tìm thấy phương tiện ' + maPt + ' trong DM_PT.');
  if (!isEquipmentAssignable_(equipment)) {
    throw new Error('Phương tiện ' + maPt + ' đang ở trạng thái Thanh lý/Chuyển đơn vị và không được thao tác bảo dưỡng.');
  }
  if (session.role === ROLE_OPERATOR) {
    const temporaryCode = maintenanceUpper_(tempMaPt);
    const assigned = getAssignedMaPtsForUser_(session.maNv, false, temporaryCode || null);
    if (!assigned.has(maPt)) throw new Error('Bạn không được phân công phương tiện ' + maPt + '.');
  }
  return equipment;
}

function maintenanceFindBy_(rows, column, value) {
  const expected = maintenanceNormalize_(value);
  return (rows || []).find(function(row) {
    return maintenanceNormalize_(row && row[column]) === expected;
  }) || null;
}

function maintenanceGenerateDailyId_(sheetName, columnName, prefix, when, sequenceWidth, existingRows) {
  const date = maintenanceDate_(when) || new Date();
  const day = Utilities.formatDate(date, Session.getScriptTimeZone(), 'yyMMdd');
  const fullPrefix = prefix + day + '-';
  const width = Math.max(1, parseInt(sequenceWidth, 10) || 2);
  let max = 0;
  (existingRows || maintenanceRows_(sheetName, true)).forEach(function(row) {
    const id = maintenanceNormalize_(row[columnName]);
    if (id.indexOf(fullPrefix) !== 0) return;
    const seq = parseInt(id.slice(fullPrefix.length), 10);
    if (!isNaN(seq) && seq > max) max = seq;
  });
  const next = max + 1;
  if (String(next).length > width) throw new Error('Số thứ tự trong ngày đã vượt giới hạn ' + width + ' chữ số.');
  return fullPrefix + String(next).padStart(width, '0');
}

function maintenancePlanId_(maPt, phanHe) {
  return 'KHBD-' + maintenanceUpper_(maPt).replace(/[^A-Z0-9_-]/g, '') + '-' + maintenancePhaseCode_(phanHe);
}

function maintenanceConfigId_(group, cap, phanHe, phamViPt) {
  const groupCode = maintenanceGroupCode_(group);
  const normalizedCap = maintenanceCap_(cap);
  const phase = maintenancePhaseSlot_(phanHe || 'CHUNG');
  const scope = maintenancePtScope_(phamViPt);
  const baseId = 'BD-' + groupCode + '-' + normalizedCap;
  const phaseId = phase === 'DONG_CO' ? baseId + '-DC' : baseId;
  const isMobileCraneEngineBase = groupCode === 'CB' && normalizedCap === 'A03' && phase === 'DONG_CO' && scope === MAINTENANCE_CB_ENGINE_BASE_SCOPE;
  return phaseId + (isMobileCraneEngineBase ? '' : maintenanceScopeIdSuffix_(scope));
}

function maintenanceSessionId_(maNkBd, sessions) {
  const recordId = maintenanceUpper_(maNkBd);
  const match = /^BD(\d{6})-(\d{2})$/.exec(recordId);
  if (!match) throw new Error('Mã nhật ký bảo dưỡng không đúng định dạng BDyymmdd-XX.');
  const prefix = 'P' + match[1] + '-' + match[2] + '-';
  let max = 0;
  (sessions || []).forEach(function(row) {
    if (maintenanceNormalize_(row.Ma_NK_BD_Ref) !== recordId) return;
    const sessionMatch = new RegExp('^' + prefix + '([1-9])$').exec(maintenanceUpper_(row.Ma_Phien_BD));
    if (sessionMatch) max = Math.max(max, parseInt(sessionMatch[1], 10));
  });
  const next = max + 1;
  if (next > 9) throw new Error('Lần bảo dưỡng này đã có 9 phiên; không thể tạo thêm phiên mới.');
  return prefix + next;
}

// Tra một lần cho toàn bộ PT; giữ dòng đầu nếu hai bản ghi cùng thời điểm.
function maintenanceLatestMetersByPt_(rows) {
  const map = Object.create(null);
  (rows || []).forEach(function(row) {
    const code = maintenanceUpper_(row.Ma_PT_Ref), at = maintenanceDate_(row.Ngay_Ghi_Nhan), value = maintenanceNumber_(row.Chi_So_Moi);
    if (!at || value == null) return;
    if (!map[code] || at.getTime() > map[code].at.getTime()) map[code] = {
      at: at, value: value, type: maintenanceNormalize_(row.Loai_Ghi_Nhan), id: maintenanceNormalize_(row.Ma_LSGDC || row.Ma_LSGH)
    };
  });
  return map;
}

function maintenanceLatestMeter_(maPt, rows) {
  let latest = null;
  (rows || maintenanceRows_(SHEET_NAMES.LS_GIO_HD, false)).forEach(function(row) {
    if (maintenanceUpper_(row.Ma_PT_Ref) !== maintenanceUpper_(maPt)) return;
    const at = maintenanceDate_(row.Ngay_Ghi_Nhan);
    const value = maintenanceNumber_(row.Chi_So_Moi);
    if (!at || value == null) return;
    if (!latest || at.getTime() > latest.at.getTime()) {
      latest = {
        at: at,
        value: value,
        type: maintenanceNormalize_(row.Loai_Ghi_Nhan),
        id: maintenanceNormalize_(row.Ma_LSGDC || row.Ma_LSGH)
      };
    }
  });
  return latest;
}

function maintenanceUsesEngineHourMeter_(phanHe, maPt, knownEquipment) {
  if (maintenancePhaseSlot_(phanHe) !== 'DONG_CO') return false;
  const characteristic = typeof maintenanceCharacteristicCurrent_ === 'function' && maintenanceCharacteristicCurrent_(maPt);
  if (characteristic) return maintenanceUpper_(characteristic.Nguon_Chi_So_DC) === 'LS_GIO_DC';
  const equipment = typeof equipmentGroupIsNew_ === 'function' ? (knownEquipment || maintenanceEquipmentMap_()[maintenanceUpper_(maPt)]) : null;
  if (equipment && equipmentGroupIsNew_(equipment.Nhom_PT)) return false;
  return MAINTENANCE_ENGINE_HOUR_PT_CODES.indexOf(maintenanceUpper_(maPt)) !== -1;
}

function maintenanceEngineHourPtCodes_(equipmentSnapshot) {
  const equipment = equipmentSnapshot || maintenanceEquipmentMap_();
  return Object.keys(equipment).filter(function(maPt) {
    const characteristic = typeof maintenanceCharacteristicCurrent_ === 'function' && maintenanceCharacteristicCurrent_(maPt);
    if (!characteristic && typeof equipmentGroupIsNew_ === 'function' && equipmentGroupIsNew_(equipment[maPt].Nhom_PT)) return false;
    return characteristic ? maintenanceUpper_(characteristic.Nguon_Chi_So_DC) === 'LS_GIO_DC' :
      MAINTENANCE_ENGINE_HOUR_PT_CODES.indexOf(maPt) !== -1;
  });
}

function maintenanceMeterSheetForPhase_(phanHe, maPt) {
  return maintenanceUsesEngineHourMeter_(phanHe, maPt) ? SHEET_NAMES.LS_GIO_DC : SHEET_NAMES.LS_GIO_HD;
}

function maintenanceMeterRowsForPhase_(phanHe, totalHourRows, engineHourRows, maPt) {
  return maintenanceUsesEngineHourMeter_(phanHe, maPt) ? (engineHourRows || []) : (totalHourRows || []);
}

function maintenanceHasMeterReplacement_(maPt, startAt, endAt, hourRows, phanHe) {
  return maintenanceMeterReplacementEvents_(maPt, startAt, endAt, hourRows, phanHe).length > 0;
}

function maintenanceMeterReplacementEvents_(maPt, startAt, endAt, hourRows, phanHe) {
  const startDate = maintenanceDate_(startAt);
  const endDate = maintenanceDate_(endAt);
  if (!startDate || !endDate) return [];
  const startMs = startDate.getTime();
  const endMs = endDate.getTime();
  const startDayMs = new Date(startDate.getFullYear(), startDate.getMonth(), startDate.getDate()).getTime();
  const endDayMs = new Date(endDate.getFullYear(), endDate.getMonth(), endDate.getDate()).getTime();
  const phase = maintenancePhaseSlot_(phanHe || 'CHUNG');
  const usesEngineHourMeter = maintenanceUsesEngineHourMeter_(phase, maPt);
  const replacementType = usesEngineHourMeter
    ? MAINTENANCE_ENGINE_HOUR_TYPES.REPLACEMENT
    : 'Thay mới đồng hồ giờ HD';
  const sourceRows = hourRows || maintenanceRows_(maintenanceMeterSheetForPhase_(phase, maPt), false);
  return sourceRows.filter(function(row) {
    if (maintenanceNormalize_(row.Ma_PT_Ref) !== maintenanceNormalize_(maPt)) return false;
    if (maintenanceNormalize_(row.Loai_Ghi_Nhan) !== replacementType) return false;
    const eventAt = maintenanceDate_(row.Ngay_Ghi_Nhan);
    if (!eventAt) return false;
    const eventMs = eventAt.getTime();
    const dateOnly = eventAt.getHours() === 0 && eventAt.getMinutes() === 0 && eventAt.getSeconds() === 0 && eventAt.getMilliseconds() === 0;
    if (!dateOnly) return eventMs >= startMs && eventMs <= endMs;
    const eventDayMs = new Date(eventAt.getFullYear(), eventAt.getMonth(), eventAt.getDate()).getTime();
    return eventDayMs >= startDayMs && eventDayMs <= endDayMs;
  }).map(function(row) {
    return {
      id: maintenanceNormalize_(row.Ma_LSGDC || row.Ma_LSGH),
      at: maintenanceDate_(row.Ngay_Ghi_Nhan),
      oldMeter: maintenanceNumber_(row.Chi_So_Cu),
      newMeter: maintenanceNumber_(row.Chi_So_Moi)
    };
  }).sort(function(a, b) {
    return a.at.getTime() - b.at.getTime();
  });
}

function maintenanceTranslateMeterAcrossReplacements_(maPt, meter, startAt, endAt, hourRows, phanHe) {
  let translated = maintenanceNumber_(meter);
  if (translated == null) throw new Error('Thiếu chỉ số giờ cần quy đổi.');
  const events = maintenanceMeterReplacementEvents_(maPt, startAt, endAt, hourRows, phanHe);
  events.forEach(function(event) {
    if (event.oldMeter == null || event.newMeter == null) {
      throw new Error('Bản ghi thay đồng hồ ' + (event.id || '') + ' thiếu chỉ số cũ/mới. Hãy kiểm tra LS_GIO_HD.');
    }
    translated = event.newMeter + (translated - event.oldMeter);
  });
  return { value: translated, events: events };
}

function maintenanceOperatingHoursAcrossReplacements_(maPt, startMeter, endMeter, startAt, endAt, hourRows, phanHe) {
  let cursor = maintenanceNumber_(startMeter);
  const finish = maintenanceNumber_(endMeter);
  if (cursor == null || finish == null) return null;
  let total = 0;
  const events = maintenanceMeterReplacementEvents_(maPt, startAt, endAt, hourRows, phanHe);
  for (let i = 0; i < events.length; i++) {
    const event = events[i];
    if (event.oldMeter == null || event.newMeter == null || event.oldMeter < cursor) return null;
    total += event.oldMeter - cursor;
    cursor = event.newMeter;
  }
  if (finish < cursor) return null;
  return total + (finish - cursor);
}

function maintenanceApplicableConfigs_(plan, equipment, configs) {
  const group = maintenanceNormalize_(equipment && equipment.Nhom_PT);
  const phase = maintenancePhaseSlot_(plan.Phan_He);
  const maPt = maintenanceUpper_(equipment && equipment.Ma_PT);
  const candidates = (configs || []).filter(function(row) {
    return maintenanceNormalize_(row.Nhom_PT) === group &&
      maintenancePhaseSlot_(row.Phan_He) === phase &&
      !maintenanceConfigIsInactive_(row);
  });
  const explicitScopes = Array.from(new Set(candidates.map(function(row) {
    return maintenancePtScope_(row.Pham_Vi_PT);
  }).filter(function(scope) {
    return scope !== MAINTENANCE_ALL_PT_SCOPE && maintenanceScopeContainsPt_(scope, maPt);
  })));
  if (explicitScopes.length > 1) {
    throw new Error('PT ' + maPt + ' thuộc nhiều Phạm vi PT đang dùng trong cùng Nhóm PT/Phân hệ.');
  }
  const selectedScope = explicitScopes[0] || MAINTENANCE_ALL_PT_SCOPE;
  return candidates.filter(function(row) {
    return maintenancePtScope_(row.Pham_Vi_PT) === selectedScope;
  });
}

function maintenanceConfigForPlan_(plan, equipment, configs) {
  return maintenanceApplicableConfigForCap_(plan, maintenanceApplicableConfigs_(plan, equipment, configs));
}

function maintenanceApplicableConfigForCap_(plan, applicable) {
  const cap = maintenanceCap_(plan.Cap_Ke_Tiep);
  const matches = applicable.filter(function(row) {
    return maintenanceCap_(row.Cap_BD) === cap;
  });
  if (matches.length > 1) throw new Error('Có nhiều cấu hình đang dùng cho cùng PT/Phân hệ/Cấp.');
  return matches[0] || null;
}

function maintenanceConfigsForCycle_(plan, equipment, configs) {
  return maintenanceApplicableConfigs_(plan, equipment, configs);
}

// 0 = khởi tạo; 1..N = bước đã hoàn thành. Chỉ vị trí kế tiếp quay vòng.
function maintenanceCompletedStepFromCount_(count, length) {
  const n=Number(count), size=Number(length);
  if (!Number.isInteger(n)||n<0||!Number.isInteger(size)||size<1) throw new Error('Số bước BD không hợp lệ.');
  return n===0 ? 0 : ((n-1)%size)+1;
}
function maintenanceCycleLength_(state) { return state.type==='THANG' ? state.rows.length : state.maxMultiple; }

function maintenanceCycleSequence_(state) {
  return state ? Array.from({ length: maintenanceCycleLength_(state) }, (_, i) =>
    state.type === 'THANG' ? maintenanceCap_(state.rows[i].Cap_BD) : maintenanceCycleCapAtPosition_(state, i + 1)) : [];
}
function maintenanceNextCyclePosition_(step, length) {
  const value=Number(step);if(!Number.isInteger(value)||value<0||value>length)throw new Error('Bước đã BD phải từ 0 đến '+length+'.');
  return value%length+1;
}

function calculateNextMaintenancePlan_(plan, equipment, configs, completedMeter, completedAt) {
  const cycleConfigs = maintenanceConfigsForCycle_(plan, equipment, configs);
  if (cycleConfigs.length === 0) throw new Error('Không tìm thấy cấu hình chu kỳ đang dùng cho ' + maintenanceNormalize_(equipment.Nhom_PT) + ' / ' + maintenancePhaseSlot_(plan.Phan_He) + '.');
  const cycleType = maintenanceUpper_(cycleConfigs[0].Loai_Chu_Ky);
  if (cycleConfigs.some(function(row) { return maintenanceUpper_(row.Loai_Chu_Ky) !== cycleType; })) {
    throw new Error('Cấu hình cùng nhóm/phân hệ đang trộn chu kỳ giờ và tháng.');
  }

  if (cycleType === 'THANG') {
    const state = maintenanceCycleState_(cycleConfigs);
    const currentStep = Math.max(0, parseInt(plan.Buoc_Chu_Ky_Hien_Tai, 10) || 0);
    const completedStep = maintenanceNextCyclePosition_(currentStep,state.rows.length);
    const nextStep = completedStep % state.rows.length;
    const config = state.rows[nextStep] || state.rows[0];
    const months = maintenanceMonthStepInterval_(state, nextStep);
    const completedDate = maintenanceDate_(completedAt);
    if (!completedDate || months == null || months <= 0) throw new Error('Cấu hình chu kỳ tháng không hợp lệ.');
    const due = new Date(completedDate.getTime());
    due.setMonth(due.getMonth() + months);
    return {
      Buoc_Chu_Ky_Hien_Tai: completedStep,
      Cap_Ke_Tiep: maintenanceCap_(config.Cap_BD),
      Moc_Gio_Den_Han: '',
      Ngay_Den_Han: due
    };
  }

  if (cycleType !== 'GIO') throw new Error('Loại chu kỳ phải là GIO hoặc THANG.');
  const meter = maintenanceNumber_(completedMeter);
  if (meter == null) throw new Error('Thiếu chỉ số đồng hồ lúc hoàn thành để đặt mốc kế tiếp.');
  const normalized = cycleConfigs.map(function(row) {
    return {
      cap: maintenanceCap_(row.Cap_BD),
      value: maintenanceNumber_(row.Gia_Tri_Chu_Ky),
      multiple: Math.max(1, parseInt(row.Boi_So_Moc_Co_So, 10) || 1)
    };
  }).filter(function(row) { return row.value != null && row.value > 0; });
  if (normalized.length === 0) throw new Error('Cấu hình chu kỳ giờ không có giá trị hợp lệ.');
  const base = normalized.slice().sort(function(a, b) { return a.value - b.value; })[0];
  const maxMultiple = Math.max.apply(null, normalized.map(function(row) { return row.multiple; }));
  let completedStep = parseInt(plan.Buoc_Chu_Ky_Hien_Tai, 10);
  if (!Number.isFinite(completedStep) || completedStep < 0) completedStep = 0;
  const nextCompletedStep = maintenanceNextCyclePosition_(completedStep,maxMultiple);
  const nextPosition = nextCompletedStep % maxMultiple + 1;
  const capConfig = normalized
    .filter(function(row) { return nextPosition % row.multiple === 0; })
    .sort(function(a, b) { return b.multiple - a.multiple; })[0] || base;
  return {
    Buoc_Chu_Ky_Hien_Tai: nextCompletedStep,
    Cap_Ke_Tiep: capConfig.cap,
    Moc_Gio_Den_Han: meter + base.value,
    Ngay_Den_Han: ''
  };
}

function maintenanceOpenSessionMap_(sessions) {
  const map = {};
  (sessions || []).forEach(function(row) {
    if (row.Ngay_Gio_KT || maintenanceSessionCancelled_(row)) return;
    const maNk = maintenanceNormalize_(row.Ma_NK_BD_Ref);
    if (maNk) map[maNk] = row;
  });
  return map;
}

function buildOpenMaintenanceMapByMaPt_(records, sessions) {
  const recordsById = {};
  (records || maintenanceRows_(SHEET_NAMES.NK_BD, false)).forEach(function(row) {
    recordsById[maintenanceNormalize_(row.Ma_NK_BD)] = row;
  });
  const map = {};
  (sessions || maintenanceRows_(SHEET_NAMES.LS_PHIEN_BD, false)).forEach(function(session) {
    if (session.Ngay_Gio_KT || maintenanceSessionCancelled_(session)) return;
    const record = recordsById[maintenanceNormalize_(session.Ma_NK_BD_Ref)];
    if (!record || maintenanceUpper_(record.Trang_Thai) !== MAINTENANCE_STATUS.IN_PROGRESS) return;
    const maPt = maintenanceNormalize_(record.Ma_PT_Ref);
    if (!maPt) return;
    map[maPt] = { record: record, session: session };
  });
  return map;
}

function hasOpenMaintenanceSessionForPt_(maPt) {
  return Boolean(buildOpenMaintenanceMapByMaPt_()[maintenanceNormalize_(maPt)]);
}

function maintenanceHasOpenRepair_(maPt) {
  return (getSheetDataOptimized_(SHEET_NAMES.NK_SC) || []).some(function(row) {
    return maintenanceUpper_(row.Ma_PT_Ref) === maintenanceUpper_(maPt) && isRepairRecordOpen_(row);
  });
}

function maintenanceSetEquipmentRepairing_(maPt) {
  const equipment = maintenanceEquipmentMap_()[maintenanceUpper_(maPt)];
  if (!equipment) throw new Error('Không tìm thấy phương tiện ' + maPt + '.');
  const current = maintenanceNormalize_(equipment.Trang_thai);
  if (isPtRepairingStatus_(current)) return;
  const result = maintenanceUpdateRowStrict_(SHEET_NAMES.DM_PT, 'Ma_PT', equipment.Ma_PT, {
    Trang_thai_Truoc_SC: current,
    Trang_thai: 'Đang sửa chữa'
  });
  if (!result.success) throw new Error('Không cập nhật được trạng thái PT ' + maPt + '.');
}

function maintenanceRestoreEquipmentIfIdle_(maPt) {
  if (maintenanceHasOpenRepair_(maPt) || hasOpenMaintenanceSessionForPt_(maPt)) return false;
  const equipment = maintenanceEquipmentMap_()[maintenanceUpper_(maPt)];
  if (!equipment) return false;
  const previous = maintenanceNormalize_(equipment.Trang_thai_Truoc_SC) || 'Hoạt động';
  const result = maintenanceUpdateRowStrict_(SHEET_NAMES.DM_PT, 'Ma_PT', equipment.Ma_PT, {
    Trang_thai: previous,
    Trang_thai_Truoc_SC: ''
  });
  if (!result.success) throw new Error('Không khôi phục được trạng thái PT ' + maPt + '.');
  return true;
}

function maintenanceDurationHours_(session) {
  const start = maintenanceDate_(session.Ngay_Gio_BD);
  const end = maintenanceDate_(session.Ngay_Gio_KT);
  if (!start || !end || end.getTime() < start.getTime()) return 0;
  return (end.getTime() - start.getTime()) / 36e5;
}

function maintenanceSessionCancelled_(session) {
  return maintenanceUpper_(session.Loai_KT_Phien) === 'HUY';
}

function maintenanceSessionOrdinal_(session) {
  return Number(maintenanceNormalize_(session?.Ma_Phien_BD).split('-').pop()) || 0;
}

// Lưu mốc trước chốt cùng phiên để phân biệt bước 0 với cuối vòng khi quay lại bước 1.
const MAINTENANCE_CLOSE_SNAPSHOT_ = /(?:^|\n)\[QLBT_BD_TRUOC_CHOT\] (\{[^\n]*\})$/;
const MAINTENANCE_COMBINED_NOTE_ = 'Gộp với BD động cơ sau đại tu; đã xác nhận đủ phạm vi BD CHUNG.';

function maintenanceSessionNote_(note, snapshot) {
  const visible = maintenanceNormalize_(note).replace(MAINTENANCE_CLOSE_SNAPSHOT_, '').trim();
  return snapshot ? visible + '\n[QLBT_BD_TRUOC_CHOT] ' + snapshot : visible;
}

function maintenancePlanPosition_(plan) {
  return {
    step: Number(plan.Buoc_Chu_Ky_Hien_Tai), cap: maintenanceCap_(plan.Cap_Ke_Tiep),
    hours: maintenanceNumber_(plan.Moc_Gio_Den_Han), date: maintenanceIso_(plan.Ngay_Den_Han)
  };
}

function maintenanceFirstSessionMeter_(sessions, recordId) {
  const expected = maintenanceNormalize_(recordId);
  const first = (sessions || []).filter(function(row) {
    return !maintenanceSessionCancelled_(row) && maintenanceNormalize_(row.Ma_NK_BD_Ref) === expected;
  }).sort(function(a, b) {
    const dateDelta = (maintenanceDate_(a.Ngay_Gio_BD) || new Date(0)) - (maintenanceDate_(b.Ngay_Gio_BD) || new Date(0));
    return dateDelta || maintenanceNormalize_(a.Ma_Phien_BD).localeCompare(maintenanceNormalize_(b.Ma_Phien_BD));
  })[0] || null;
  return maintenanceNumber_(first && first.CS_Gio_BD);
}

function maintenanceLastPausedSession_(sessions) {
  sessions = sessions.filter(row => !maintenanceSessionCancelled_(row));
  if (!sessions.length || sessions.some(row => !maintenanceDate_(row.Ngay_Gio_BD) || !maintenanceDate_(row.Ngay_Gio_KT))) return null;
  const ordered = sessions.slice().sort((a, b) => maintenanceDate_(b.Ngay_Gio_BD) - maintenanceDate_(a.Ngay_Gio_BD));
  const last = ordered[0];
  if (ordered.length > 1 && maintenanceDate_(last.Ngay_Gio_BD) < maintenanceDate_(ordered[1].Ngay_Gio_KT)) return null;
  return maintenanceUpper_(last.Loai_KT_Phien) === 'TAM_DUNG_KHAI_THAC' ? last : null;
}

function maintenanceFirstSessionBase_(sessions, recordId) {
  const expected = maintenanceNormalize_(recordId);
  const first = (sessions || []).filter(function(row) {
    return !maintenanceSessionCancelled_(row) && maintenanceNormalize_(row.Ma_NK_BD_Ref) === expected;
  }).sort(function(a, b) {
    const dateDelta = (maintenanceDate_(a.Ngay_Gio_BD) || new Date(0)) - (maintenanceDate_(b.Ngay_Gio_BD) || new Date(0));
    return dateDelta || maintenanceNormalize_(a.Ma_Phien_BD).localeCompare(maintenanceNormalize_(b.Ma_Phien_BD));
  })[0] || null;
  return first ? { at: maintenanceDate_(first.Ngay_Gio_BD), meter: maintenanceNumber_(first.CS_Gio_BD) } : null;
}

function maintenanceLateness_(record, firstSession) {
  const meterDue = maintenanceNumber_(record.Moc_Gio_Den_Han_KH);
  const meterStart = maintenanceNumber_(firstSession && firstSession.CS_Gio_BD);
  if (meterDue != null && meterStart != null) {
    const delta = meterStart - meterDue;
    return { type: delta < 0 ? 'SOM' : (delta > 0 ? 'QUA_HAN' : 'DUNG_HAN'), unit: 'GIO', value: Math.abs(delta), signedValue: delta };
  }
  const dueDate = maintenanceDate_(record.Ngay_Den_Han_KH);
  const startDate = maintenanceDate_(firstSession && firstSession.Ngay_Gio_BD);
  if (dueDate && startDate) {
    const dueDay = new Date(dueDate.getFullYear(), dueDate.getMonth(), dueDate.getDate()).getTime();
    const startDay = new Date(startDate.getFullYear(), startDate.getMonth(), startDate.getDate()).getTime();
    const deltaDays = Math.round((startDay - dueDay) / 86400000);
    return { type: deltaDays < 0 ? 'SOM' : (deltaDays > 0 ? 'QUA_HAN' : 'DUNG_HAN'), unit: 'NGAY', value: Math.abs(deltaDays), signedValue: deltaDays };
  }
  return { type: 'CHUA_XAC_DINH', unit: '', value: 0, signedValue: 0 };
}

function maintenanceRecordSummary_(record, sessions, equipment) {
  const historySessions = (sessions || []).filter(function(row) {
    return maintenanceNormalize_(row.Ma_NK_BD_Ref) === maintenanceNormalize_(record.Ma_NK_BD);
  }).sort(function(a, b) {
    return (maintenanceDate_(a.Ngay_Gio_BD) || new Date(0)) - (maintenanceDate_(b.Ngay_Gio_BD) || new Date(0));
  });
  const recordSessions = historySessions.filter(row => !maintenanceSessionCancelled_(row));
  const completedSessions = recordSessions.filter(function(row) { return Boolean(maintenanceDate_(row.Ngay_Gio_KT)); });
  const first = recordSessions[0] || null;
  const last = completedSessions.length ? completedSessions[completedSessions.length - 1] : null;
  return {
    maNkBd: maintenanceNormalize_(record.Ma_NK_BD),
    maKhBd: maintenanceNormalize_(record.Ma_KH_BD_Ref),
    maPt: maintenanceNormalize_(record.Ma_PT_Ref),
    tenPt: maintenanceNormalize_(equipment && equipment.Ten_PT),
    nhomPt: maintenanceNormalize_(equipment && equipment.Nhom_PT),
    phanHe: maintenanceStoredPhase_(record.Phan_He, 'NK_BD ' + maintenanceNormalize_(record.Ma_NK_BD)),
    capBd: maintenanceCap_(record.Cap_BD),
    trangThai: maintenanceUpper_(record.Trang_Thai),
    mocGioDenHan: maintenanceNumber_(record.Moc_Gio_Den_Han_KH),
    ngayDenHan: maintenanceIso_(record.Ngay_Den_Han_KH),
    lyDoQuaHan: maintenanceNormalize_(record.Ly_Do_Qua_Han),
    batDau: first ? maintenanceIso_(first.Ngay_Gio_BD) : '',
    hoanThanh: last ? maintenanceIso_(last.Ngay_Gio_KT) : '',
    soPhien: recordSessions.length,
    soThuTuPhienTiep: historySessions.reduce((max, row) => Math.max(max, maintenanceSessionOrdinal_(row)), 0) + 1,
    tongGioBaoDuong: completedSessions.reduce(function(total, row) { return total + maintenanceDurationHours_(row); }, 0),
    lateness: first ? maintenanceLateness_(record, first) : { type: 'CHUA_XAC_DINH', unit: '', value: 0, signedValue: 0 },
    openSession: recordSessions.find(function(row) { return !row.Ngay_Gio_KT; }) || null,
    sessions: recordSessions,
    cancelledSessions: historySessions.filter(maintenanceSessionCancelled_)
  };
}

function maintenancePlanDistance_(plan, currentMeter, at) {
  const dueMeter = maintenanceNumber_(plan && plan.Moc_Gio_Den_Han);
  if (dueMeter != null) {
    return {
      unit: 'GIO',
      remaining: currentMeter && currentMeter.value != null ? dueMeter - Number(currentMeter.value) : null
    };
  }
  const dueDate = maintenanceDate_(plan && plan.Ngay_Den_Han);
  if (!dueDate) return { unit: '', remaining: null };
  const current = maintenanceDate_(at) || new Date();
  const currentStart = new Date(current.getFullYear(), current.getMonth(), current.getDate()).getTime();
  const dueStart = new Date(dueDate.getFullYear(), dueDate.getMonth(), dueDate.getDate()).getTime();
  return { unit: 'NGAY', remaining: Math.round((dueStart - currentStart) / 86400000) };
}

function maintenancePlanCategory_(plan, equipment, currentMeter, activeRecord) {
  if (activeRecord && activeRecord.openSession) return 'DANG_BAO_DUONG';
  if (activeRecord && activeRecord.trangThai === MAINTENANCE_STATUS.PAUSED) return 'TAM_DUNG';
  if (maintenanceUpper_(plan.Trang_Thai) === MAINTENANCE_STATUS.PAUSED_PLAN) return 'KE_HOACH_TAM_KHOA';
  const dueMeter = maintenanceNumber_(plan.Moc_Gio_Den_Han);
  const dueDate = maintenanceDate_(plan.Ngay_Den_Han);
  if (dueMeter == null && !dueDate) return 'THIEU_MOC';
  const warning = maintenanceNumber_(plan._warningThreshold);
  if (dueMeter != null && !currentMeter) return 'THIEU_DU_LIEU_GIO';
  const distance = maintenancePlanDistance_(plan, currentMeter);
  if (distance.remaining < 0) return 'QUA_HAN';
  if (warning != null && distance.remaining <= warning) return 'SAP_DEN_HAN';
  return 'BINH_THUONG';
}

function maintenanceNextDateEstimate_(plan, category, meter, previous, hourRows, now) {
  const result = { gioBinhQuanTuKyTruoc: null, ngayDuKienBd: '', ghiChuDuKienBd: '' };
  const due = maintenanceNumber_(plan.Moc_Gio_Den_Han);
  if (due == null) {
    result.ngayDuKienBd = maintenanceIso_(plan.Ngay_Den_Han);
    return result;
  }
  if (!['BINH_THUONG', 'SAP_DEN_HAN'].includes(category)) return result;
  const unavailable = function(note) {
    result.ghiChuDuKienBd = note;
    return result;
  };
  if (!meter || !previous || previous.meter == null || previous.at >= meter.at) {
    return unavailable('Chưa có đủ hai mốc từ kỳ BD trước đến lần ghi giờ mới nhất.');
  }
  if (meter.at > now || now - meter.at >= 7 * 86400000) {
    return unavailable('Cần cập nhật chỉ số giờ để ước tính ngày BD.');
  }
  if (maintenanceHasMeterReplacement_(plan.Ma_PT_Ref, previous.at, meter.at, hourRows, plan.Phan_He)) {
    return unavailable('Có thay đồng hồ sau kỳ BD trước. Cần đối chiếu hai mốc.');
  }
  const growth = meter.value - previous.meter;
  if (growth <= 0 || due <= meter.value) return unavailable('Chưa có mức tăng giờ phù hợp để ước tính ngày BD.');
  const rate = growth / ((meter.at - previous.at) / 86400000);
  const estimated = new Date(meter.at.getTime() + (due - meter.value) / rate * 86400000);
  if (!isFinite(estimated.getTime()) || estimated < now) return unavailable('Cần cập nhật chỉ số giờ để ước tính ngày BD.');
  result.gioBinhQuanTuKyTruoc = rate;
  result.ngayDuKienBd = estimated.toISOString();
  return result;
}

function getMaintenancePlanData(forceRefresh, tempMaPt) {
  const invoke=()=>getMaintenancePlanDataMeasuredImpl_(forceRefresh,tempMaPt);
  return typeof withOperationPerformance_==='function'?withOperationPerformance_(invoke):invoke();
}

function getMaintenancePlanDataMeasuredImpl_(forceRefresh, tempMaPt, skipDateEstimate) {
  const session = requireAuthenticatedSession_([ROLE_MANAGER, ROLE_OPERATOR]);
  if (forceRefresh === true && typeof clearSheetReadCaches_ === 'function') {
    [
      SHEET_NAMES.DM_PT,
      SHEET_NAMES.DM_CAP_BD,
      SHEET_NAMES.DM_DAC_TINH_PT,
      SHEET_NAMES.KH_BD_PT,
      SHEET_NAMES.NK_BD,
      SHEET_NAMES.LS_PHIEN_BD,
      SHEET_NAMES.NK_SC,
      SHEET_NAMES.LS_GIO_HD,
      SHEET_NAMES.LS_GIO_DC
    ].filter(Boolean).forEach(clearSheetReadCaches_);
  }
  const equipmentMap = maintenanceEquipmentMap_();
  const temporaryCode = session.role === ROLE_OPERATOR ? maintenanceUpper_(tempMaPt) : '';
  const allowedMaPts = session.role === ROLE_OPERATOR
    ? getAssignedMaPtsForUser_(session.maNv, false, temporaryCode || null)
    : null;
  const configsByGroup = new Map();
  for (const row of maintenanceRows_(SHEET_NAMES.DM_CAP_BD, false)) {
    const group = maintenanceNormalize_(row.Nhom_PT);
    if (!configsByGroup.has(group)) configsByGroup.set(group, { rows: [], activePhases: new Set() });
    const entry = configsByGroup.get(group);
    entry.rows.push(row);
    if (session.role === ROLE_MANAGER && maintenanceUpper_(row.Trang_Thai) === 'DANG_DUNG') {
      entry.activePhases.add(maintenancePhaseSlot_(row.Phan_He));
    }
  }
  const plans = maintenanceRows_(SHEET_NAMES.KH_BD_PT, false);
  const records = maintenanceHistoryRows_(SHEET_NAMES.NK_BD, false);
  const maintenanceSessions = maintenanceHistoryRows_(SHEET_NAMES.LS_PHIEN_BD, false);
  const hourRows = maintenanceRows_(SHEET_NAMES.LS_GIO_HD, false);
  const engineHourRows = maintenanceHistoryRows_(SHEET_NAMES.LS_GIO_DC, false);
  const latestPtMeters = maintenanceLatestMetersByPt_(hourRows);
  const latestEngineMeters = maintenanceLatestMetersByPt_(engineHourRows);
  const ptReplacements = skipDateEstimate ? [] : hourRows.filter(row => maintenanceNormalize_(row.Loai_Ghi_Nhan) === 'Thay mới đồng hồ giờ HD');
  const engineReplacements = skipDateEstimate ? [] : engineHourRows.filter(row => maintenanceNormalize_(row.Loai_Ghi_Nhan) === MAINTENANCE_ENGINE_HOUR_TYPES.REPLACEMENT);
  const sessionsByRecord = Object.create(null);
  maintenanceSessions.forEach(function(item) {
    const id = maintenanceNormalize_(item.Ma_NK_BD_Ref);
    (sessionsByRecord[id] || (sessionsByRecord[id] = [])).push(item);
  });
  const openRepairMap = typeof buildOpenRepairMapByMaPt_ === 'function'
    ? buildOpenRepairMapByMaPt_(maintenanceRows_(SHEET_NAMES.NK_SC, false))
    : {};
  const openMaintenanceMap = buildOpenMaintenanceMapByMaPt_(records, maintenanceSessions);
  const planHistoryIds = new Set(records.map(function(record) {
    return maintenanceNormalize_(record.Ma_KH_BD_Ref);
  }));
  const planPhasesByPt = {};
  plans.forEach(function(plan) {
    const planPt = maintenanceNormalize_(plan.Ma_PT_Ref);
    if (maintenanceIsPostOverhaulPlan_(plan)) return;
    if (!planPhasesByPt[planPt]) planPhasesByPt[planPt] = new Set();
    planPhasesByPt[planPt].add(maintenancePhaseSlot_(plan.Phan_He));
  });
  const activeByPlan = {};
  const completedByPlan = Object.create(null);
  const forecastNow = new Date();
  const pendingMeters = !skipDateEstimate && typeof getChecklistMeterConfirmations_ === 'function' &&
    typeof isPendingChecklistMeterConfirmation_ === 'function'
    ? new Set((getChecklistMeterConfirmations_() || []).filter(isPendingChecklistMeterConfirmation_).map(row => maintenanceUpper_(row.maPt)))
    : new Set();
  records.forEach(function(record) {
    const status = maintenanceUpper_(record.Trang_Thai);
    if (!skipDateEstimate && status === MAINTENANCE_STATUS.COMPLETED) {
      const planId = maintenanceNormalize_(record.Ma_KH_BD_Ref);
      const completed = sessionsByRecord[maintenanceNormalize_(record.Ma_NK_BD)] || [];
      completed.forEach(function(session) {
        if (maintenanceSessionCancelled_(session)) return;
        const at = maintenanceDate_(session.Ngay_Gio_KT);
        if (!at || at > forecastNow) return;
        if (!completedByPlan[planId] || at > completedByPlan[planId].at) {
          completedByPlan[planId] = { at: at, meter: maintenanceNumber_(session.CS_Gio_KT), record: record };
        }
      });
    }
    if (status !== MAINTENANCE_STATUS.IN_PROGRESS && status !== MAINTENANCE_STATUS.PAUSED) return;
    const summary = maintenanceRecordSummary_(record, sessionsByRecord[maintenanceNormalize_(record.Ma_NK_BD)] || [], equipmentMap[maintenanceUpper_(record.Ma_PT_Ref)]);
    activeByPlan[maintenanceNormalize_(record.Ma_KH_BD_Ref)] = summary;
  });

  const engineWithCommonByPt = new Map();
  function engineWithCommonForPlan_(equipment) {
    const code = maintenanceUpper_(equipment.Ma_PT);
    if (!engineWithCommonByPt.has(code)) engineWithCommonByPt.set(code, maintenanceEngineWithCommon_(equipment));
    return engineWithCommonByPt.get(code);
  }
  const sequenceByConfig = new Map();
  function cycleForPlan_(plan, applicable, special) {
    if (special) return { caps: ['Sau đại tu'], next: 1 };
    const key = applicable[0];
    if (!key) return { caps: [], issue: 'MISSING_CONFIG' };
    if (!sequenceByConfig.has(key)) {
      // Một bộ cấu hình cùng nhóm, phân hệ và phạm vi PT dùng chung trong lượt tải.
      let caps = [];
      try { caps = maintenanceCycleSequence_(maintenanceCycleState_(applicable)); }
      catch (invalidConfig) { /* Cấu hình cũ chưa hợp lệ vẫn được xem trên bảng kế hoạch. */ }
      sequenceByConfig.set(key, caps);
    }
    const caps = sequenceByConfig.get(key);
    if (!caps.length || caps.some(cap => !cap)) return { caps: [], issue: 'INVALID_CONFIG' };
    const rawStep = maintenanceNormalize_(plan.Buoc_Chu_Ky_Hien_Tai);
    const step = Number(rawStep);
    let expectedCap = '';
    if (rawStep && Number.isInteger(step) && step >= 0 && step <= caps.length) {
      const next = maintenanceNextCyclePosition_(step, caps.length);
      expectedCap = caps[next - 1];
      if (expectedCap === maintenanceCap_(plan.Cap_Ke_Tiep)) return { caps, next };
    }
    // Nhật ký cho biết cấp và ngày đã hoàn thành. Một cấp lặp lại có thể
    // tương ứng với nhiều vị trí trong chuỗi hiện tại.
    const last = completedByPlan[maintenanceNormalize_(plan.Ma_KH_BD)];
    const lastRecord = last?.record;
    const lastCap = maintenanceCap_(lastRecord?.Cap_BD);
    const lastCompleted = lastCap &&
      maintenanceUpper_(lastRecord.Ma_PT_Ref) === maintenanceUpper_(plan.Ma_PT_Ref) &&
      maintenancePhaseSlot_(lastRecord.Phan_He) === maintenancePhaseSlot_(plan.Phan_He)
      ? { cap: lastCap, date: maintenanceIso_(last.at) } : null;
    return { caps, issue: 'UNCONFIRMED_STEP', storedStep: rawStep && Number.isInteger(step) ? step : null,
      expectedCap, lastCompleted };
  }
  const rows = plans.filter(function(plan) {
    const maPt = maintenanceNormalize_(plan.Ma_PT_Ref);
    const equipment = equipmentMap[maintenanceUpper_(maPt)];
    if (!equipment || !isEquipmentAssignable_(equipment)) return false;
    if (allowedMaPts && !allowedMaPts.has(maPt)) return false;
    if (engineWithCommonForPlan_(equipment) && maintenancePhaseSlot_(plan.Phan_He) === 'DONG_CO' && !maintenanceIsPostOverhaulPlan_(plan)) return false;
    return maintenanceUpper_(plan.Trang_Thai) !== MAINTENANCE_STATUS.STOPPED_PLAN;
  }).map(function(plan) {
    const maPt = maintenanceNormalize_(plan.Ma_PT_Ref);
    const equipment = equipmentMap[maintenanceUpper_(maPt)];
    const engineWithCommon = engineWithCommonForPlan_(equipment);
    const special = maintenanceIsPostOverhaulPlan_(plan);
    const groupConfigs = configsByGroup.get(maintenanceNormalize_(equipment.Nhom_PT));
    const applicable = special ? [] : maintenanceApplicableConfigs_(plan, equipment, groupConfigs?.rows || []);
    const config = special ? null : maintenanceApplicableConfigForCap_(plan, applicable);
    const phase = maintenancePhaseSlot_(plan.Phan_He);
    const usesEngine = maintenanceUsesEngineHourMeter_(phase, maPt, equipment);
    const meterMap = usesEngine ? latestEngineMeters : latestPtMeters;
    const meter = meterMap[maintenanceUpper_(maPt)] || null;
    const enrichedPlan = Object.assign({}, plan, { _warningThreshold: special ? 0 : (config ? config.Canh_Bao_Truoc : '') });
    const activeRecord = activeByPlan[maintenanceNormalize_(plan.Ma_KH_BD)] || null;
    const lastPaused = session.role === ROLE_MANAGER && activeRecord?.trangThai === MAINTENANCE_STATUS.PAUSED
      ? maintenanceLastPausedSession_(activeRecord.sessions) : null;
    let category = maintenancePlanCategory_(enrichedPlan, equipment, meter, activeRecord);
    const distance = maintenancePlanDistance_(plan, meter);
    if (isPtRepairingStatus_(maintenanceNormalize_(equipment.Trang_thai)) && !openRepairMap[maPt] && !openMaintenanceMap[maPt]) {
      category = 'LECH_TRANG_THAI';
    }
    const availablePlanPhases = session.role === ROLE_MANAGER
      ? Array.from(groupConfigs?.activePhases || []).filter(function(phase) {
          return !(engineWithCommon && phase === 'DONG_CO') && !planPhasesByPt[maPt]?.has(phase);
        }).map(function(phase){return maintenancePhaseForMode_(phase,engineWithCommon?'CHUNG':'RIENG');})
      : [];
    const planId = maintenanceNormalize_(plan.Ma_KH_BD);
    const estimate = skipDateEstimate ? {} : maintenanceNextDateEstimate_(plan,
      !usesEngine && pendingMeters.has(maintenanceUpper_(maPt)) ? 'CHO_XAC_NHAN_DONG_HO' : category,
      meter, completedByPlan[planId], usesEngine ? engineReplacements : ptReplacements, forecastNow);
    return Object.assign({
      maKhBd: planId,
      maPt: maPt,
      tenPt: maintenanceNormalize_(equipment.Ten_PT),
      nhomPt: maintenanceNormalize_(equipment.Nhom_PT),
      phanHe: maintenanceStoredPhase_(plan.Phan_He, 'KH_BD_PT ' + maintenanceNormalize_(plan.Ma_KH_BD)),
      isPostOverhaul: special,
      maDaiTu: special ? maintenancePostOverhaulId_(plan) : '',
      postOverhaulUsesCommonMeter: special && !usesEngine,
      engineWithCommon: engineWithCommon && phase === 'CHUNG',
      buocChuKy: Number(plan.Buoc_Chu_Ky_Hien_Tai) || 0,
      chuKyBd: cycleForPlan_(plan, applicable, special),
      capKeTiep: special ? 'Sau đại tu' : maintenanceCap_(plan.Cap_Ke_Tiep),
      capBdDongCoCungChung: engineWithCommon && phase === 'CHUNG'
        ? ((Math.max(0, Number(plan.Buoc_Chu_Ky_Hien_Tai) || 0) % 2) === 0 ? 'A03' : 'A06') : '',
      mocGioDenHan: maintenanceNumber_(plan.Moc_Gio_Den_Han),
      ngayDenHan: maintenanceIso_(plan.Ngay_Den_Han),
      chiSoHienTai: meter ? meter.value : null,
      ngayChiSo: meter ? meter.at.toISOString() : '',
      khoangCachDenHan: distance.remaining,
      donViDenHan: distance.unit,
      canhBaoTruoc: config ? maintenanceNumber_(config.Canh_Bao_Truoc) : null,
      trangThaiKeHoach: maintenanceUpper_(plan.Trang_Thai),
      category: category,
      canEditPlan: !special && !activeRecord,
      canDeletePlan: !special && !planHistoryIds.has(planId),
      availablePlanPhases: availablePlanPhases,
      activeRecord: activeRecord ? {
        maNkBd: activeRecord.maNkBd,
        capBd: activeRecord.capBd,
        trangThai: activeRecord.trangThai,
        soPhien: activeRecord.soPhien,
        soThuTuPhienTiep: activeRecord.soThuTuPhienTiep,
        phienBd: activeRecord.sessions.map(row => ({ so: maintenanceSessionOrdinal_(row), dangMo: !row.Ngay_Gio_KT })),
        tongGioBaoDuong: activeRecord.tongGioBaoDuong,
        lyDoQuaHan: activeRecord.lyDoQuaHan,
        lateness: activeRecord.lateness,
        ketThucPhienTruoc: activeRecord.hoanThanh,
        phienTamDungCuoi: lastPaused ? {
          maPhienBd: maintenanceNormalize_(lastPaused.Ma_Phien_BD),
          ketThuc: maintenanceIso_(lastPaused.Ngay_Gio_KT),
          chiSoKetThuc: maintenanceNumber_(lastPaused.CS_Gio_KT)
        } : null,
        openSession: activeRecord.openSession ? {
          maPhienBd: maintenanceNormalize_(activeRecord.openSession.Ma_Phien_BD),
          batDau: maintenanceIso_(activeRecord.openSession.Ngay_Gio_BD),
          chiSoBatDau: maintenanceNumber_(activeRecord.openSession.CS_Gio_BD)
        } : null
      } : null
    }, estimate);
  });
  rows.sort(function(a, b) {
    const order = { QUA_HAN: 1, DANG_BAO_DUONG: 2, TAM_DUNG: 3, SAP_DEN_HAN: 4, LECH_TRANG_THAI: 5, THIEU_MOC: 6, CHO_XAC_NHAN_DONG_HO: 7, THIEU_DU_LIEU_GIO: 8, KE_HOACH_TAM_KHOA: 9, BINH_THUONG: 10 };
    return a.nhomPt.localeCompare(b.nhomPt, 'vi') || a.maPt.localeCompare(b.maPt, 'vi', { numeric: true }) || a.phanHe.localeCompare(b.phanHe, 'vi') || (order[a.category] || 99) - (order[b.category] || 99);
  });
  const summary = {};
  rows.forEach(function(row) { summary[row.category] = (summary[row.category] || 0) + 1; });
  return { summary: summary, rows: rows, userRole: session.role };
}

function getMaintenanceConfigData(input) {
  const invoke=()=>getMaintenanceConfigDataMeasuredImpl_(input);
  return typeof withOperationPerformance_==='function'?withOperationPerformance_(invoke):invoke();
}

function getMaintenanceConfigDataMeasuredImpl_(input) {
  const session = requireManagerSession_();
  const equipmentRows = getCachedSheetData_(SHEET_NAMES.DM_PT);
  const equipment = (Array.isArray(equipmentRows) ? equipmentRows : []).filter(isEquipmentAssignable_).map(function(pt) {
    return { maPt: maintenanceNormalize_(pt.Ma_PT), tenPt: maintenanceNormalize_(pt.Ten_PT), nhomPt: maintenanceNormalize_(pt.Nhom_PT) };
  });
  return maintenanceSerializableForClient_({
    configs: maintenanceRows_(SHEET_NAMES.DM_CAP_BD, false),
    plans: maintenanceRows_(SHEET_NAMES.KH_BD_PT, false).filter(function(plan) { return !maintenanceIsPostOverhaulPlan_(plan); }),
    equipment: equipment,
    userRole: session.role,
    characteristicData: input && input.includeCharacteristics === true ? getMaintenanceCharacteristicData(input.newEquipmentCode ? {newEquipmentCode:input.newEquipmentCode} : null) : undefined
  });
}

function maintenanceLatestMeterBeforeDay_(maPt, dayKey, rows) {
  let latest = null;
  (rows || []).forEach(function(row) {
    if (maintenanceUpper_(row.Ma_PT_Ref) !== maintenanceUpper_(maPt)) return;
    const at = maintenanceDate_(row.Ngay_Ghi_Nhan);
    const value = maintenanceNumber_(row.Chi_So_Moi);
    if (!at || value == null || maintenanceDayKey_(at) >= dayKey) return;
    if (!latest || at.getTime() > latest.at.getTime()) latest = { at: at, value: value, row: row };
  });
  return latest;
}

function maintenanceLatestMeterAtOrBefore_(maPt, atValue, rows) {
  const limit = maintenanceDate_(atValue);
  if (!limit) return null;
  let latest = null;
  (rows || []).forEach(function(row) {
    if (maintenanceUpper_(row.Ma_PT_Ref) !== maintenanceUpper_(maPt)) return;
    const at = maintenanceDate_(row.Ngay_Ghi_Nhan);
    const value = maintenanceNumber_(row.Chi_So_Moi);
    if (!at || value == null || at.getTime() > limit.getTime()) return;
    if (!latest || at.getTime() > latest.at.getTime()) latest = { at: at, value: value, row: row };
  });
  return latest;
}

function getMaintenanceEngineHourData(filters) {
  requireManagerSession_();
  const query = filters || {};
  const equipmentMap = maintenanceEquipmentMap_();
  const fromDate = maintenanceDate_(query.fromDate), toDate = maintenanceDate_(query.toDate);
  const range = query.includeLatest === false && fromDate && toDate && fromDate <= toDate ? {
    fromYear: Number(maintenanceDayKey_(fromDate).slice(0, 4)),
    toYear: Number(maintenanceDayKey_(toDate).slice(0, 4))
  } : null;
  const rows = range && typeof getAnnualArchiveRows_ === 'function'
    ? getAnnualArchiveRows_(SHEET_NAMES.LS_GIO_DC, false, range)
    : maintenanceHistoryRows_(SHEET_NAMES.LS_GIO_DC, false);
  return maintenanceEngineHourDataFromRows_(query, rows, equipmentMap);
}

// Một snapshot đã đọc/đã kiểm tra dưới khóa; không nhận snapshot từ client.
function maintenanceEngineHourDataFromRows_(query, rows, equipmentMap, allowedCodes) {
  const includeLatest = query.includeLatest !== false;
  const latestByPt = includeLatest ? maintenanceLatestMetersByPt_(rows) : {};
  const equipment = (allowedCodes || maintenanceEngineHourPtCodes_(equipmentMap)).map(function(maPt) {
    const pt = equipmentMap[maintenanceUpper_(maPt)];
    if (!pt || !isEquipmentAssignable_(pt)) return null;
    const latest = latestByPt[maintenanceUpper_(maPt)];
    return {
      maPt: maPt,
      tenPt: maintenanceNormalize_(pt.Ten_PT),
      chiSoGanNhat: latest ? latest.value : null,
      ngayGanNhat: latest ? maintenanceIso_(latest.at) : '',
      loaiGanNhat: latest ? latest.type : ''
    };
  }).filter(Boolean);
  if (query.includeHistory === false) return { equipment: equipment, history: [], latestIncluded: includeLatest };
  const fromDate = maintenanceDate_(query.fromDate);
  const toDate = maintenanceDate_(query.toDate);
  if (toDate) toDate.setHours(23, 59, 59, 999);
  const selectedPt = maintenanceUpper_(query.maPt);
  const selectedType = maintenanceNormalize_(query.loaiGhiNhan);
  const history = [];
  rows.forEach(function(row) {
    const at = maintenanceDate_(row.Ngay_Ghi_Nhan);
    if (selectedPt && maintenanceUpper_(row.Ma_PT_Ref) !== selectedPt) return;
    if (selectedType && maintenanceNormalize_(row.Loai_Ghi_Nhan) !== selectedType) return;
    if (fromDate && (!at || at.getTime() < fromDate.getTime())) return;
    if (toDate && (!at || at.getTime() > toDate.getTime())) return;
    history.push({ timestamp: at ? at.getTime() : 0, value: {
      maLsgdc: maintenanceNormalize_(row.Ma_LSGDC),
      maPt: maintenanceNormalize_(row.Ma_PT_Ref),
      ngayGhiNhan: at ? at.toISOString() : '',
      chiSoMoi: maintenanceNumber_(row.Chi_So_Moi),
      loaiGhiNhan: maintenanceNormalize_(row.Loai_Ghi_Nhan),
      chiSoCu: maintenanceNumber_(row.Chi_So_Cu),
      nguoiGhiNhan: maintenanceNormalize_(row.Nguoi_Ghi_Nhan_Ref)
    } });
  });
  history.sort(function(a, b) {
    return b.timestamp - a.timestamp || b.value.maLsgdc.localeCompare(a.value.maLsgdc);
  });
  return { equipment: equipment, history: history.map(function(item) { return item.value; }), latestIncluded: includeLatest };
}

// Chỉ nhóm trong snapshot của cùng lượt; giữ nguyên thứ tự để bảo toàn tie-first.
function maintenanceEngineRowsByPt_(rows) {
  const grouped = new Map();
  (rows || []).forEach(function(row) {
    const key = maintenanceUpper_(row.Ma_PT_Ref);
    if (!grouped.has(key)) grouped.set(key, []);
    grouped.get(key).push(row);
  });
  return grouped;
}

// Trong giao dịch hiện hành, tìm vị trí bằng cột mã rồi writer chung kiểm tra
// lại mã tại dòng trước khi ghi. Không nhận số dòng/vị trí từ client.
function maintenanceWriteEngineHourRows_(updates, creates) {
  const sheetName = SHEET_NAMES.LS_GIO_DC, pk = 'Ma_LSGDC';
  if (typeof updateRowsByNumberCheckedBatch_ !== 'function' || typeof appendRowsToSheet_ !== 'function') {
    return maintenanceApplyRowsStrict_(sheetName, pk, updates, creates);
  }
  const columns = [pk];
  updates.forEach(function(item) { columns.push.apply(columns, Object.keys(item.updateData)); });
  creates.forEach(function(row) { columns.push.apply(columns, Object.keys(row)); });
  maintenanceAssertWriteColumns_(sheetName, columns);
  if (updates.length) {
    const sheet = getSS_().getSheetByName(sheetName), headers = maintenanceWriteHeaders_(sheetName);
    const count = Math.max(0, sheet.getLastRow() - 3), pkIndex = headers.indexOf(pk);
    const keys = count ? sheet.getRange(4, pkIndex + 1, count, 1).getValues() : [];
    const wanted = new Set(updates.map(function(item) { return maintenanceNormalize_(item.pkValue); }));
    const positions = new Map();
    keys.forEach(function(row, index) {
      const key = maintenanceNormalize_(row[0]);
      if (!wanted.has(key)) return;
      if (positions.has(key)) throw new Error('Dữ liệu có mã ghi nhận bị trùng: ' + key + '. Không thể lưu.');
      positions.set(key, index + 4);
    });
    const checked = updates.map(function(item) {
      const key = maintenanceNormalize_(item.pkValue), rowNumber = positions.get(key);
      if (!rowNumber) throw new Error('Không tìm thấy bản ghi ' + key + ' trong sheet giờ động cơ hiện hành.');
      return {rowNumber: rowNumber, pkValue: key, updateData: item.updateData};
    });
    const result = updateRowsByNumberCheckedBatch_(sheetName, pk, checked);
    if (!result.success) throw new Error('Không cập nhật được giờ động cơ.');
  }
  if (creates.length) appendRowsToSheet_(sheetName, creates);
}

function maintenancePrepareEngineHourLogs_(inputs, allowedCodes, manager, rowsSnapshot, options) {
  const rows = rowsSnapshot || maintenanceHistoryRows_(SHEET_NAMES.LS_GIO_DC, true);
  const engineByPt = maintenanceEngineRowsByPt_(rows);
  const equipmentMap = maintenanceEquipmentMap_();
  const allowed = new Set(allowedCodes);
  const seen = new Set();
  const planned = [];
  const warnings = [];
  const todayKey = maintenanceDayKey_(new Date());
  const maxSequenceByDay = {};
  rows.forEach(function(row) {
    const id = maintenanceUpper_(row.Ma_LSGDC);
    const match = /^GDC(\d{6})-(\d{2})$/.exec(id);
    if (!match) return;
    const sequence = parseInt(match[2], 10);
    if (!isNaN(sequence)) maxSequenceByDay[match[1]] = Math.max(maxSequenceByDay[match[1]] || 0, sequence);
  });

  inputs.forEach(function(source) {
    const data = source || {};
    const maPt = maintenanceUpper_(data.maPt);
    const at = maintenanceDate_(data.ngayGhiNhan);
    const dayKey = maintenanceDayKey_(at);
    const value = maintenanceNumber_(data.chiSoGio);
    const oldValue = maintenanceNumber_(data.chiSoCu);
    const type = maintenanceNormalize_(data.loaiGhiNhan || MAINTENANCE_ENGINE_HOUR_TYPES.PERIODIC);
    if (!allowed.has(maPt)) throw new Error('Chỉ được nhập giờ động cơ cho GW01–GW05 hoặc RTG01–RTG04.');
    if (seen.has(maPt)) throw new Error('Mã PT ' + maPt + ' bị lặp trong lần ghi nhận.');
    seen.add(maPt);
    if (!equipmentMap[maintenanceUpper_(maPt)] || !isEquipmentAssignable_(equipmentMap[maintenanceUpper_(maPt)])) throw new Error('PT ' + maPt + ' không tồn tại hoặc không còn được theo dõi.');
    if (!at || !dayKey) throw new Error('Ngày ghi nhận của ' + maPt + ' không hợp lệ.');
    if (dayKey > todayKey) throw new Error('Ngày ghi nhận của ' + maPt + ' không được nằm trong tương lai.');
    if (value == null || value < 0) throw new Error('Chỉ số giờ động cơ mới của ' + maPt + ' phải từ 0 trở lên.');
    if (type !== MAINTENANCE_ENGINE_HOUR_TYPES.PERIODIC && type !== MAINTENANCE_ENGINE_HOUR_TYPES.REPLACEMENT) {
      throw new Error('Loại ghi nhận giờ động cơ của ' + maPt + ' không hợp lệ.');
    }

    const ptRows = engineByPt.get(maPt) || [];
    const sameDay = ptRows.find(function(row) {
      return maintenanceUpper_(row.Ma_PT_Ref) === maintenanceUpper_(maPt) && maintenanceDayKey_(row.Ngay_Ghi_Nhan) === dayKey;
    }) || null;
    if (sameDay && maintenanceNormalize_(sameDay.Loai_Ghi_Nhan) === MAINTENANCE_ENGINE_HOUR_TYPES.REPLACEMENT &&
        (type !== MAINTENANCE_ENGINE_HOUR_TYPES.REPLACEMENT || value !== maintenanceNumber_(sameDay.Chi_So_Moi) || oldValue !== maintenanceNumber_(sameDay.Chi_So_Cu))) {
      throw new Error('Ngày ' + dayKey + ' của ' + maPt + ' đã có sự kiện thay đồng hồ động cơ. Không ghi đè bằng số đọc tiếp theo hoặc một lần thay khác vì sẽ mất chỉ số đầu đồng hồ mới. Giữ đúng ngày thực tế; nếu nhập sai sự kiện, mở Xem giờ động cơ để kiểm tra và sửa lịch sử.');
    }
    const later = ptRows.some(function(row) {
      return maintenanceUpper_(row.Ma_PT_Ref) === maintenanceUpper_(maPt) && maintenanceDayKey_(row.Ngay_Ghi_Nhan) > dayKey;
    });
    if (later) throw new Error('Ngày ghi nhận của ' + maPt + ' cũ hơn dữ liệu đã có; không chèn ngược chuỗi chỉ số.');
    const previous = maintenanceLatestMeterBeforeDay_(maPt, dayKey, ptRows);

    if (type === MAINTENANCE_ENGINE_HOUR_TYPES.PERIODIC) {
      const comparisonMeter = sameDay ? maintenanceNumber_(sameDay.Chi_So_Moi) : (previous ? previous.value : null);
      if (comparisonMeter != null && value < comparisonMeter) {
        // Chỉ luồng sửa đặc tính đã xác nhận được sửa giảm dòng hôm nay.
        const correctingToday = options && options.allowSameDayDecrease === true && dayKey === todayKey && sameDay &&
          sameDay.Loai_Ghi_Nhan === MAINTENANCE_ENGINE_HOUR_TYPES.PERIODIC;
        if (!correctingToday) throw new Error('Chỉ số giờ động cơ mới của ' + maPt + ' nhỏ hơn chỉ số gần nhất. Hãy chọn Thay mới đồng hồ giờ động cơ.');
        if (previous && value < previous.value) throw new Error('Chỉ số giờ động cơ của ' + maPt + ' thấp hơn chỉ số ngày trước (' + previous.value + ' giờ). Không thể lưu.');
      }
      if (previous) {
        const elapsedDays = Math.max(1, Math.round((at.getTime() - previous.at.getTime()) / 86400000));
        const increase = value - previous.value;
        // Cùng dung sai làm tròn 25 giờ/ngày với giờ tổng và Checklist.
        if (increase > elapsedDays * 25) {
          warnings.push(maPt + ': tăng ' + increase + ' giờ trong ' + elapsedDays + ' ngày; vui lòng kiểm tra lại.');
        }
        // Đồng hồ động cơ riêng kiểm theo LS_GIO_DC, độc lập với LS_GIO_HD.
      }
    } else {
      if (oldValue == null || oldValue < 0) throw new Error('Vui lòng nhập chỉ số cuối của đồng hồ giờ động cơ cũ cho ' + maPt + '.');
      const replacementComparison = sameDay ? maintenanceNumber_(sameDay.Chi_So_Moi) : (previous ? previous.value : null);
      if (replacementComparison != null && oldValue < replacementComparison) throw new Error('Chỉ số đồng hồ cũ của ' + maPt + ' nhỏ hơn chỉ số gần nhất.');
    }

    let id = sameDay ? maintenanceNormalize_(sameDay.Ma_LSGDC) : '';
    if (!id) {
      const idDay = Utilities.formatDate(at, Session.getScriptTimeZone(), 'yyMMdd');
      const nextSequence = (maxSequenceByDay[idDay] || 0) + 1;
      if (nextSequence > 99) throw new Error('Số bản ghi giờ động cơ ngày ' + dayKey + ' đã vượt giới hạn 99.');
      maxSequenceByDay[idDay] = nextSequence;
      id = 'GDC' + idDay + '-' + String(nextSequence).padStart(2, '0');
    }
    planned.push({
      update: Boolean(sameDay),
      id: id,
      rowData: {
        Ma_LSGDC: id,
        Ma_PT_Ref: maPt,
        Ngay_Ghi_Nhan: at,
        Chi_So_Moi: value,
        Loai_Ghi_Nhan: type,
        Chi_So_Cu: type === MAINTENANCE_ENGINE_HOUR_TYPES.REPLACEMENT ? oldValue : '',
        Nguoi_Ghi_Nhan_Ref: manager.maNv
      }
    });
  });

  return { planned: planned, warnings: warnings, historySnapshot: rows, equipmentSnapshot: equipmentMap };
}

function submitMaintenanceEngineHourLogs(inputRows) {
  return maintenanceSubmitEngineHourLogs_(inputRows, { returnEquipment: true });
}

// Tùy chọn nội bộ không nhận qua API nhập giờ định kỳ.
function maintenanceSubmitEngineHourLogs_(inputRows, options) {
  const manager = requireManagerSession_();
  const inputs = Array.isArray(inputRows) ? inputRows : [];
  if (inputs.length === 0) return { success: false, message: 'Không có chỉ số giờ động cơ để ghi nhận.' };
  const allowedCodes = maintenanceEngineHourPtCodes_();
  if (inputs.length > allowedCodes.length) return { success: false, message: 'Mỗi lần chỉ ghi nhận tối đa ' + allowedCodes.length + ' PT có đồng hồ giờ động cơ riêng.' };

  try {
    return runSheetWriteTransaction_(function() {
      const preparation = maintenancePrepareEngineHourLogs_(inputs, allowedCodes, manager, options && options.historySnapshot || null, options);
      const planned = preparation.planned, warnings = preparation.warnings;
      const updates = planned.filter(function(item) { return item.update; });
      const creates = planned.filter(function(item) { return !item.update; });
      planned.forEach(function(item) {
        const previous = preparation.historySnapshot.find(function(row) { return maintenanceNormalize_(row.Ma_LSGDC) === item.id; });
        maintenanceReconcileMeterReplacementChange_(item.rowData.Ma_PT_Ref,
          maintenanceReplacementEventFromRow_(previous, true), maintenanceReplacementEventFromRow_(item.rowData, true), true);
      });
      maintenanceWriteEngineHourRows_(updates.map(function(item) {
        return { pkValue: item.id, updateData: item.rowData };
      }), creates.map(function(item) { return item.rowData; }));
      const created = creates.length, updated = updates.length;
      invalidateSheetCaches_(SHEET_NAMES.LS_GIO_DC);
      logAuditActionToSheet_('UPDATE', SHEET_NAMES.LS_GIO_DC, planned.map(function(item) { return item.id; }).join(', '), 'Ghi nhận giờ động cơ riêng: thêm ' + created + ', cập nhật ' + updated + '.' + (options && options.correctionNote ? ' ' + options.correctionNote : ''));
      const response = {
        success: true,
        created: created,
        updated: updated,
        warnings: warnings,
        message: 'Đã ghi nhận giờ động cơ: thêm ' + created + ', cập nhật trong ngày ' + updated + '.'
      };
      if (options && options.returnEquipment === true) {
        const updatedById = new Map(updates.map(function(item) { return [item.id, item.rowData]; }));
        const afterRows = preparation.historySnapshot.map(function(row) {
          const patch = updatedById.get(maintenanceNormalize_(row.Ma_LSGDC));
          return patch ? Object.assign({}, row, patch) : row;
        }).concat(creates.map(function(item) { return item.rowData; }));
        response.engineHourData = maintenanceEngineHourDataFromRows_({includeHistory:false}, afterRows, preparation.equipmentSnapshot, allowedCodes);
      }
      return response;
    });
  } catch (error) {
    return { success: false, message: error.message };
  }
}

function updateMaintenanceEngineHourRecord(input) {
  const manager = requireManagerSession_();
  const data = input || {};
  const id = maintenanceNormalize_(data.maLsgdc);
  const value = maintenanceNumber_(data.chiSoMoi);
  const oldValue = maintenanceNumber_(data.chiSoCu);
  if (!id || value == null || value < 0) return { success: false, message: 'Thiếu mã ghi nhận hoặc chỉ số giờ động cơ mới không hợp lệ.' };
  try {
    return runSheetWriteTransaction_(function() {
      const rows = maintenanceHistoryRows_(SHEET_NAMES.LS_GIO_DC, true);
      const current = maintenanceFindBy_(rows, 'Ma_LSGDC', id);
      if (!current) throw new Error('Không tìm thấy bản ghi ' + id + '.');
      const type = maintenanceNormalize_(current.Loai_Ghi_Nhan);
      if (maintenanceNormalize_(data.loaiGhiNhan) !== type) {
        throw new Error('Màn Sửa giờ động cơ chỉ cho sửa chỉ số. Để ghi nhận thay đồng hồ, mở Nhập giờ động cơ.');
      }
      const isReplacement = type === MAINTENANCE_ENGINE_HOUR_TYPES.REPLACEMENT;
      if (isReplacement && (oldValue == null || oldValue < 0)) {
        throw new Error('Vui lòng nhập chỉ số cuối của đồng hồ cũ.');
      }
      const maPt = maintenanceUpper_(current.Ma_PT_Ref);
      const at = maintenanceDate_(current.Ngay_Ghi_Nhan);
      const ordered = rows.filter(function(row) {
        return maintenanceUpper_(row.Ma_PT_Ref) === maPt && maintenanceNormalize_(row.Ma_LSGDC) !== id;
      }).sort(function(a, b) {
        return (maintenanceDate_(a.Ngay_Ghi_Nhan) || new Date(0)) - (maintenanceDate_(b.Ngay_Ghi_Nhan) || new Date(0));
      });
      const previous = ordered.filter(function(row) { return maintenanceDate_(row.Ngay_Ghi_Nhan) < at; }).pop() || null;
      const next = ordered.find(function(row) { return maintenanceDate_(row.Ngay_Ghi_Nhan) > at; }) || null;
      const previousValue = previous ? maintenanceNumber_(previous.Chi_So_Moi) : null;
      const nextValue = next ? maintenanceNumber_(maintenanceNormalize_(next.Loai_Ghi_Nhan) === MAINTENANCE_ENGINE_HOUR_TYPES.REPLACEMENT ? next.Chi_So_Cu : next.Chi_So_Moi) : null;
      if (!isReplacement) {
        if (previousValue != null && value < previousValue) throw new Error('Chỉ số mới nhỏ hơn bản ghi liền trước. Nếu đã thay đồng hồ, hãy ghi nhận tại Nhập giờ động cơ.');
        if (nextValue != null && value > nextValue) {
          throw new Error('Chỉ số mới lớn hơn bản ghi liền sau. Hãy kiểm tra lại chuỗi giờ động cơ.');
        }
      } else {
        if (previousValue != null && oldValue < previousValue) throw new Error('Chỉ số cuối đồng hồ cũ nhỏ hơn bản ghi liền trước.');
        if (nextValue != null && value > nextValue) throw new Error('Chỉ số đầu đồng hồ mới lớn hơn bản ghi liền sau.');
      }
      const before = JSON.stringify(current);
      const patch = {
        Chi_So_Moi: value,
        Nguoi_Ghi_Nhan_Ref: manager.maNv
      };
      if (isReplacement) patch.Chi_So_Cu = oldValue;
      maintenanceReconcileMeterReplacementChange_(maPt,
        maintenanceReplacementEventFromRow_(current, true), maintenanceReplacementEventFromRow_(Object.assign({}, current, patch), true), true);
      maintenanceWriteEngineHourRows_([{pkValue:id, updateData:patch}], []);
      invalidateSheetCaches_(SHEET_NAMES.LS_GIO_DC);
      logAuditActionToSheet_('UPDATE', SHEET_NAMES.LS_GIO_DC, id, 'Sửa giờ động cơ; Trước=' + before + '; Sau=' + JSON.stringify(patch));
      const afterRows = rows.map(function(row) { return row === current ? Object.assign({}, row, patch) : row; });
      return { success: true, message: 'Đã cập nhật bản ghi giờ động cơ ' + id + '.',
        engineHourData: maintenanceEngineHourDataFromRows_(data.historyFilters || {}, afterRows, maintenanceEquipmentMap_()) };
    });
  } catch (error) {
    return { success: false, message: error.message };
  }
}

// Delete only a current-sheet record; archives remain read-only. Re-read under
// the common lock and compare the confirmed snapshot before changing anything.
function deleteMaintenanceEngineHourRecord(input) {
  requireManagerSession_();
  const data = input || {}, id = maintenanceNormalize_(data.maLsgdc);
  if (!id || !data.expectedRecord) return { success: false, message: 'Thiếu bản ghi cần xóa. Hãy tải lại lịch sử và chọn lại mã ghi nhận.' };
  try {
    return runSheetWriteTransaction_(function() {
      clearExecCache();
      const currentRows = maintenanceRows_(SHEET_NAMES.LS_GIO_DC, true);
      const matches = currentRows.filter(function(row) { return maintenanceNormalize_(row.Ma_LSGDC) === id; });
      if (!matches.length) throw new Error('Bản ghi ' + id + ' không còn trong sheet hiện hành hoặc đã lưu trữ; chưa xóa dữ liệu. Hãy tải lại lịch sử.');
      if (matches.length !== 1) throw new Error('Mã ghi nhận ' + id + ' bị trùng; chưa xóa dữ liệu.');
      const current = matches[0], maPt = maintenanceUpper_(current.Ma_PT_Ref), at = maintenanceDate_(current.Ngay_Ghi_Nhan);
      if (!maPt || !at) throw new Error('Mã PT hoặc ngày ghi nhận không hợp lệ; chưa thể kiểm tra chuỗi giờ động cơ để xóa.');
      const confirmed = data.expectedRecord, confirmedAt = maintenanceDate_(confirmed.ngayGhiNhan);
      if (maintenanceUpper_(confirmed.maPt) !== maPt || !confirmedAt || confirmedAt.getTime() !== at.getTime() ||
          maintenanceNumber_(confirmed.chiSoMoi) !== maintenanceNumber_(current.Chi_So_Moi) ||
          maintenanceNumber_(confirmed.chiSoCu) !== maintenanceNumber_(current.Chi_So_Cu) ||
          maintenanceNormalize_(confirmed.loaiGhiNhan) !== maintenanceNormalize_(current.Loai_Ghi_Nhan) ||
          maintenanceNormalize_(confirmed.nguoiGhiNhan) !== maintenanceNormalize_(current.Nguoi_Ghi_Nhan_Ref)) {
        throw new Error('Bản ghi ' + id + ' đã thay đổi sau khi mở lịch sử. Hãy tải lại, kiểm tra và chọn xóa lại.');
      }
      const rows = maintenanceHistoryRows_(SHEET_NAMES.LS_GIO_DC, true);
      if (rows.filter(function(row) { return maintenanceNormalize_(row.Ma_LSGDC) === id; }).length !== 1) throw new Error('Mã ghi nhận bị trùng giữa dữ liệu hiện hành và lưu trữ; chưa xóa dữ liệu.');
      const ordered = rows.filter(function(row) { return maintenanceUpper_(row.Ma_PT_Ref) === maPt && maintenanceNormalize_(row.Ma_LSGDC) !== id; })
        .sort(function(a, b) { return (maintenanceDate_(a.Ngay_Ghi_Nhan) || new Date(0)) - (maintenanceDate_(b.Ngay_Ghi_Nhan) || new Date(0)); });
      if (ordered.some(function(row) { return !maintenanceDate_(row.Ngay_Ghi_Nhan) || maintenanceDayKey_(row.Ngay_Ghi_Nhan) === maintenanceDayKey_(at); })) {
        throw new Error('Chuỗi giờ động cơ có ngày không hợp lệ hoặc nhiều bản ghi cùng ngày; chưa thể xác định mốc liền kề để xóa.');
      }
      const previous = ordered.filter(function(row) { return maintenanceDate_(row.Ngay_Ghi_Nhan) < at; }).pop();
      const next = ordered.find(function(row) { return maintenanceDate_(row.Ngay_Ghi_Nhan) > at; });
      if (previous && next) {
        const before = maintenanceNumber_(previous.Chi_So_Moi);
        const after = maintenanceNumber_(maintenanceNormalize_(next.Loai_Ghi_Nhan) === MAINTENANCE_ENGINE_HOUR_TYPES.REPLACEMENT ? next.Chi_So_Cu : next.Chi_So_Moi);
        if (before == null || after == null || before < 0 || after < 0 || after < before) {
          throw new Error('Không thể xóa ' + id + ': chỉ số liền sau không nối được với chỉ số liền trước; xóa sẽ làm hỏng chuỗi giờ động cơ.');
        }
      }
      maintenanceReconcileMeterReplacementChange_(maPt, maintenanceReplacementEventFromRow_(current, true), null, true);
      const deleted = maintenanceDeleteRowStrict_(SHEET_NAMES.LS_GIO_DC, 'Ma_LSGDC', id);
      if (!deleted || !deleted.success) throw new Error('Không xóa được bản ghi ' + id + '.');
      logAuditActionToSheet_('DELETE', SHEET_NAMES.LS_GIO_DC, id, 'Xóa giờ động cơ; Trước=' + JSON.stringify(current));
      return { success: true, message: 'Đã xóa bản ghi giờ động cơ ' + id + '.',
        engineHourData: maintenanceEngineHourDataFromRows_(data.historyFilters || {}, rows.filter(function(row) { return maintenanceNormalize_(row.Ma_LSGDC) !== id; }), maintenanceEquipmentMap_()) };
    });
  } catch (error) {
    return { success: false, message: error.message };
  }
}

function maintenanceOverhaulStatus_(row, runInRecords) {
  if (maintenanceDate_(row.Ngay_Gio_Huy)) return 'DA_HUY';
  if (!maintenanceDate_(row.Ngay_Gio_HT_Dai_Tu)) return 'DANG_DAI_TU';
  if (maintenanceHistoryOnlyOverhaul_(row)) return 'HOAN_THANH';
  const linked = (runInRecords || []).filter(function(record) {
    return maintenanceNormalize_(record.Ma_Dai_Tu_Ref) === maintenanceNormalize_(row.Ma_Dai_Tu);
  });
  if (!linked.length) return 'CHO_BD_CHAY_RA';
  if (linked.some(function(record) {
    const status = maintenanceUpper_(record.Trang_Thai);
    return status === MAINTENANCE_STATUS.IN_PROGRESS || status === MAINTENANCE_STATUS.PAUSED;
  })) return 'DANG_BD_CHAY_RA';
  return linked.some(function(record) {
    return maintenanceUpper_(record.Trang_Thai) === MAINTENANCE_STATUS.COMPLETED;
  }) ? 'HOAN_THANH' : 'CHO_BD_CHAY_RA';
}

function maintenanceHistoryOnlyOverhaul_(row) {
  // Các kỳ chạy rà được lập có mốc 30–100 giờ. 0 đánh dấu lượt chỉ ghi lịch sử.
  return Boolean(maintenanceDate_(row.Ngay_Gio_HT_Dai_Tu) && maintenanceNumber_(row.So_Gio_Chay_Ra) === 0);
}

function maintenanceOverhaulMeterRows_(maPt, since) {
  const sheet = maintenanceMeterSheetForPhase_('DONG_CO', maPt);
  if (typeof getAnnualArchiveRows_ !== 'function') return maintenanceRows_(sheet, true);
  const fromYear = Number(maintenanceDayKey_(since).slice(0, 4));
  const toYear = Number(maintenanceDayKey_(new Date()).slice(0, 4));
  return getAnnualArchiveRows_(sheet, true, { fromYear: fromYear, toYear: toYear });
}

function maintenanceOverhaulRunInDue_(maPt, completedAt, completedMeter, runInHours, meterRows) {
  const sameDayReplacement = maintenanceMeterReplacementEvents_(maPt, completedAt, new Date(), meterRows, 'DONG_CO').some(function(event) {
    return maintenanceDayKey_(event.at) === maintenanceDayKey_(completedAt) && event.at.getHours() === 0 && event.at.getMinutes() === 0 && event.at.getSeconds() === 0;
  });
  if (sameDayReplacement) throw new Error('Đồng hồ được thay cùng ngày hoàn thành đại tu nhưng chưa có giờ thay chính xác. Kiểm tra lịch sử đồng hồ trước khi lập kỳ chạy rà.');
  const afterCompletion = new Date(completedAt.getTime() + 1);
  return maintenanceTranslateMeterAcrossReplacements_(maPt, completedMeter + runInHours, afterCompletion, new Date(), meterRows, 'DONG_CO').value;
}

function maintenanceOverhaulRequiresRepair_(equipment) {
  const maPt = maintenanceUpper_(equipment.Ma_PT);
  const characteristic = typeof maintenanceCharacteristicCurrent_ === 'function' && maintenanceCharacteristicCurrent_(maPt);
  if (characteristic && maintenanceUpper_(characteristic.Nguon_Nang_Luong) === 'DIEN') {
    throw new Error('PT không có động cơ không thể ghi đại tu động cơ.');
  }
  return characteristic ? maintenanceUpper_(characteristic.Su_Dung_Nguon_Ngoai) !== 'CO' :
    MAINTENANCE_ENGINE_HOUR_PT_CODES.indexOf(maPt) === -1 && maintenanceKey_(equipment.Nhom_PT) !== 'CAN_CAU_GANTRY';
}

function maintenanceOverhaulRepairOptions_(maPt, startAt, fresh) {
  const sheet = SHEET_NAMES.NK_SC;
  const startYear = Number(maintenanceDayKey_(startAt).slice(0, 4));
  const yearRange = { fromYear: 0, toYear: startYear };
  const rows = typeof getAnnualArchiveRows_ === 'function'
    ? getAnnualArchiveRows_(sheet, fresh === true, yearRange) : maintenanceRows_(sheet, fresh);
  const options = [];
  const found = new Set();
  rows.forEach(function(row) {
    const maNk = maintenanceNormalize_(row.Ma_NK);
    if (!maNk || maintenanceUpper_(row.Ma_PT_Ref) !== maPt) return;
    if (found.has(maNk)) throw new Error('Phiếu sửa chữa trùng mã ' + maNk + '. Hãy đối chiếu dữ liệu.');
    found.add(maNk);
    const repairStart = maintenanceDate_(row.Ngay_Gio_BD);
    const repairEnd = maintenanceDate_(row.Ngay_Gio_HT);
    const status = maintenanceKey_(row.Trang_Thai);
    const closed = Boolean(repairStart && repairEnd && repairEnd > repairStart &&
      ['', 'HOAN_THANH', 'DA_HOAN_THANH', 'DA_XONG', 'FINISHED'].indexOf(status) !== -1);
    const open = !repairEnd && ['', 'DANG_SUA_CHUA', 'DANG_SUA'].indexOf(status) !== -1;
    if ((!open && !closed) || (repairStart && startAt < repairStart) || (closed && startAt >= repairEnd)) return;
    options.push({ maNk: maNk, maPt: maPt, moTa: maintenanceNormalize_(row.Mo_Ta_HH),
      batDau: maintenanceIso_(repairStart), ketThuc: maintenanceIso_(repairEnd), closed: closed });
  });
  return options.sort(function(a, b) { return b.batDau.localeCompare(a.batDau) || a.maNk.localeCompare(b.maNk); });
}

function getEngineOverhaulRepairOptions(maPt, ngayGioBatDau) {
  requireManagerSession_();
  const code = maintenanceUpper_(maPt);
  const startAt = maintenanceDate_(ngayGioBatDau);
  const equipment = maintenanceEquipmentMap_()[code];
  if (!equipment || !isEquipmentAssignable_(equipment) || !startAt || startAt.getTime() > Date.now()) {
    throw new Error('Chọn phương tiện và thời điểm bắt đầu đại tu hợp lệ để tìm phiếu sửa chữa.');
  }
  const repairs = maintenanceOverhaulRepairOptions_(code, startAt, true);
  const closed = repairs.filter(row => row.closed);
  const years = closed.map(row => Number(maintenanceDayKey_(row.ketThuc).slice(0, 4))).concat(Number(maintenanceDayKey_(startAt).slice(0, 4)));
  const sheet = maintenanceMeterSheetForPhase_('DONG_CO', code);
  const meterRows = typeof getAnnualArchiveRows_ === 'function'
    ? getAnnualArchiveRows_(sheet, true, { fromYear: 0, toYear: Math.max.apply(null, years) }) : maintenanceRows_(sheet, true);
  const startMeter = maintenanceLatestMeter_(code, meterRows.filter(row => {
    const at = maintenanceDate_(row.Ngay_Ghi_Nhan);
    return at && at <= startAt;
  }));
  if (closed.length) {
    closed.forEach(function(repair) {
      const end = maintenanceDate_(repair.ketThuc);
      const day = maintenanceDayKey_(end);
      const matches = meterRows.filter(function(row) {
        const at = maintenanceDate_(row.Ngay_Ghi_Nhan);
        return maintenanceUpper_(row.Ma_PT_Ref) === code && at && maintenanceDayKey_(at) === day && at <= end &&
          maintenanceNumber_(row.Chi_So_Moi) != null && !/THAY/.test(maintenanceKey_(row.Loai_Ghi_Nhan));
      }).sort((a, b) => maintenanceDate_(b.Ngay_Ghi_Nhan) - maintenanceDate_(a.Ngay_Ghi_Nhan));
      if (matches.length && !matches.some(row => maintenanceDate_(row.Ngay_Ghi_Nhan).getTime() === maintenanceDate_(matches[0].Ngay_Ghi_Nhan).getTime() && maintenanceNumber_(row.Chi_So_Moi) !== maintenanceNumber_(matches[0].Chi_So_Moi))) {
        repair.chiSoHoanThanh = maintenanceNumber_(matches[0].Chi_So_Moi);
        repair.ngayChiSoHoanThanh = maintenanceIso_(matches[0].Ngay_Ghi_Nhan);
      }
    });
  }
  const damageTypes = maintenanceRows_(SHEET_NAMES.DM_HU_HONG, false).map(function(row) {
    return { maHh: maintenanceNormalize_(row.Ma_HH), tenHh: maintenanceNormalize_(row.Ten_HH) };
  }).filter(row => row.maHh);
  return { requiresRepair: maintenanceOverhaulRequiresRepair_(equipment), repairs: repairs, damageTypes: damageTypes,
    chiSoBatDau: startMeter ? startMeter.value : null, ngayChiSoBatDau: startMeter ? maintenanceIso_(startMeter.at) : '' };
}

function maintenancePreviousOverhaul_(row, allRows) {
  const maPt = maintenanceUpper_(row.Ma_PT_Ref);
  const startAt = maintenanceDate_(row.Ngay_Gio_BD_Dai_Tu);
  if (!maPt || !startAt) return null;
  return (allRows || []).filter(function(item) {
    const completedAt = maintenanceDate_(item.Ngay_Gio_HT_Dai_Tu);
    return maintenanceUpper_(item.Ma_PT_Ref) === maPt &&
      maintenanceNormalize_(item.Ma_Dai_Tu) !== maintenanceNormalize_(row.Ma_Dai_Tu) &&
      completedAt && completedAt.getTime() < startAt.getTime() && !maintenanceDate_(item.Ngay_Gio_Huy);
  }).sort(function(a, b) {
    return maintenanceDate_(b.Ngay_Gio_HT_Dai_Tu) - maintenanceDate_(a.Ngay_Gio_HT_Dai_Tu);
  })[0];
}

function maintenanceEngineHoursSincePreviousOverhaul_(row, allRows, knownMeterRows) {
  const maPt = maintenanceUpper_(row.Ma_PT_Ref);
  const startAt = maintenanceDate_(row.Ngay_Gio_BD_Dai_Tu);
  if (!maPt || !startAt) return null;
  const previous = maintenancePreviousOverhaul_(row, allRows);
  if (!previous) return null;
  const previousMeter = maintenanceNumber_(previous.CS_Gio_HT_Dai_Tu);
  const currentMeter = maintenanceNumber_(row.CS_Gio_BD_Dai_Tu);
  if (previousMeter == null || currentMeter == null) return null;
  const meterRows = knownMeterRows || maintenanceHistoryRows_(maintenanceMeterSheetForPhase_('DONG_CO', maPt), false);
  return maintenanceOperatingHoursAcrossReplacements_(maPt, previousMeter, currentMeter, previous.Ngay_Gio_HT_Dai_Tu, startAt, meterRows, 'DONG_CO');
}

function maintenanceOverhaulHoursAfter_(row, allRows, getMeterRows) {
  const result = { gioHoatDongSauDaiTu: null, maDaiTuKeTiep: '', tinhGioDenLuc: '', chiSoTinhDen: null, kieuTinhGio: '', laTamTinh: false, ghiChuTinhGio: '' };
  if (maintenanceDate_(row.Ngay_Gio_Huy)) return Object.assign(result, { ghiChuTinhGio: 'Đợt đã hủy.' });
  const completedAt = maintenanceDate_(row.Ngay_Gio_HT_Dai_Tu);
  if (!completedAt) return Object.assign(result, { ghiChuTinhGio: 'Chưa hoàn thành đại tu.' });
  if (completedAt.getTime() > Date.now()) return Object.assign(result, { ghiChuTinhGio: 'Thời điểm HT đại tu nằm trong tương lai; cần đối chiếu.' });
  const maPt = maintenanceUpper_(row.Ma_PT_Ref);
  const candidates = (allRows || []).filter(item => {
    const startedAt = maintenanceDate_(item.Ngay_Gio_BD_Dai_Tu);
    return maintenanceUpper_(item.Ma_PT_Ref) === maPt && maintenanceNormalize_(item.Ma_Dai_Tu) !== maintenanceNormalize_(row.Ma_Dai_Tu) && !maintenanceDate_(item.Ngay_Gio_Huy) && startedAt && startedAt >= completedAt && startedAt.getTime() <= Date.now();
  }).sort((a, b) => maintenanceDate_(a.Ngay_Gio_BD_Dai_Tu) - maintenanceDate_(b.Ngay_Gio_BD_Dai_Tu));
  let endAt, endMeter, meterRows;
  if (candidates.length) {
    const next = candidates[0];endAt = maintenanceDate_(next.Ngay_Gio_BD_Dai_Tu);
    if (candidates.length > 1 && maintenanceDate_(candidates[1].Ngay_Gio_BD_Dai_Tu).getTime() === endAt.getTime()) return Object.assign(result, { ghiChuTinhGio: 'Có nhiều đợt đại tu cùng mốc BĐ kế tiếp; cần đối chiếu.' });
    endMeter = maintenanceNumber_(next.CS_Gio_BD_Dai_Tu);
    Object.assign(result, { maDaiTuKeTiep: maintenanceNormalize_(next.Ma_Dai_Tu), kieuTinhGio: 'DEN_LAN_KE_TIEP' });
  } else {
    meterRows = getMeterRows();
    const eligible = meterRows.filter(item => { const at = maintenanceDate_(item.Ngay_Ghi_Nhan);return at && at >= completedAt && at.getTime() <= Date.now(); });
    const latest = maintenanceLatestMeter_(maPt, eligible);
    if (!latest) return Object.assign(result, { ghiChuTinhGio: 'Chưa có chỉ số đồng hồ từ thời điểm HT đại tu.' });
    endAt = latest.at;endMeter = latest.value;
    if (eligible.some(item => maintenanceUpper_(item.Ma_PT_Ref) === maPt && maintenanceDate_(item.Ngay_Ghi_Nhan).getTime() === endAt.getTime() && maintenanceNumber_(item.Chi_So_Moi) != null && maintenanceNumber_(item.Chi_So_Moi) !== endMeter)) return Object.assign(result, { ghiChuTinhGio: 'Nhiều chỉ số khác nhau cùng thời điểm ghi nhận mới nhất; cần đối chiếu.' });
    Object.assign(result, { kieuTinhGio: 'TAM_TINH_MOI_NHAT', laTamTinh: true });
  }
  Object.assign(result, { tinhGioDenLuc: maintenanceIso_(endAt), chiSoTinhDen: endMeter });
  const startMeter = maintenanceNumber_(row.CS_Gio_HT_Dai_Tu);
  if (startMeter == null || endMeter == null) return Object.assign(result, { ghiChuTinhGio: 'Thiếu chỉ số đồng hồ tại một trong hai mốc tính.' });
  const sourceRows = meterRows || getMeterRows(), excluded = [];
  const replacements = maintenanceMeterReplacementEvents_(maPt, completedAt, endAt, sourceRows, 'DONG_CO');
  for (const event of replacements) {
    const dateOnly = event.at.getHours() === 0 && event.at.getMinutes() === 0 && event.at.getSeconds() === 0 && event.at.getMilliseconds() === 0;
    if (event.oldMeter !== event.newMeter && dateOnly && [maintenanceDayKey_(completedAt),maintenanceDayKey_(endAt)].includes(maintenanceDayKey_(event.at))) return Object.assign(result, { ghiChuTinhGio: 'Thay đồng hồ cùng ngày mốc tính nhưng thiếu giờ thay cụ thể; cần đối chiếu.' });
    if ((event.at.getTime() === completedAt.getTime() && startMeter !== event.oldMeter && startMeter !== event.newMeter) || (event.at.getTime() === endAt.getTime() && endMeter !== event.oldMeter && endMeter !== event.newMeter)) return Object.assign(result, { ghiChuTinhGio: 'Mốc tính trùng giờ thay đồng hồ nhưng không xác định được thang chỉ số; cần đối chiếu.' });
    if (event.at.getTime() === completedAt.getTime() && startMeter === event.newMeter) excluded.push(event);
    if (event.at.getTime() === endAt.getTime() && endMeter === event.oldMeter) excluded.push(event);
  }
  if (completedAt.getTime() === endAt.getTime() && startMeter !== endMeter) return Object.assign(result, { ghiChuTinhGio: 'Hai mốc cùng thời điểm nhưng khác chỉ số; cần đối chiếu thứ tự ghi nhận.' });
  const applicableRows = excluded.length ? sourceRows.filter(item => !excluded.some(event => maintenanceUpper_(item.Ma_PT_Ref) === maPt && maintenanceDate_(item.Ngay_Ghi_Nhan)?.getTime() === event.at.getTime() && maintenanceNumber_(item.Chi_So_Cu) === event.oldMeter && maintenanceNumber_(item.Chi_So_Moi) === event.newMeter)) : sourceRows;
  const hours = maintenanceOperatingHoursAcrossReplacements_(maPt, startMeter, endMeter, completedAt, endAt, applicableRows, 'DONG_CO');
  return Object.assign(result, { gioHoatDongSauDaiTu: hours, ghiChuTinhGio: hours == null ? 'Thiếu căn cứ quy đổi qua thay đồng hồ; không suy số giờ âm hoặc 0.' : result.laTamTinh ? 'Tạm tính từ HT đại tu đến mốc đồng hồ ghi nhận mới nhất; đã quy đổi qua thay đồng hồ nếu có.' : 'Từ HT đợt này đến BĐ ' + result.maDaiTuKeTiep + ', đã quy đổi qua thay đồng hồ nếu có.' });
}

function getEngineOverhaulData(input) {
  requireManagerSession_();
  const options = input || {};
  if (options.mode === 'active') {
    // Chỉ các đợt còn mở trong sheet hiện hành cần thao tác hoàn thành.
    const active = maintenanceRows_(SHEET_NAMES.LS_DAI_TU_DC, true)
      .filter(row => maintenanceNormalize_(row.Ma_Dai_Tu) && maintenanceOverhaulStatus_(row) === 'DANG_DAI_TU')
      .map(row => ({
        maDaiTu: maintenanceNormalize_(row.Ma_Dai_Tu),
        maPt: maintenanceUpper_(row.Ma_PT_Ref),
        maNkScRef: maintenanceNormalize_(row.Ma_NK_SC_Ref),
        batDau: maintenanceIso_(row.Ngay_Gio_BD_Dai_Tu),
        chiSoBatDau: maintenanceNumber_(row.CS_Gio_BD_Dai_Tu),
        soGioChayRa: maintenanceNumber_(row.So_Gio_Chay_Ra)
      }))
      .sort((a, b) => a.batDau.localeCompare(b.batDau) || a.maDaiTu.localeCompare(b.maDaiTu));
    return { active };
  }
  if (options.mode === 'detail' && !maintenanceUpper_(options.maPt)) throw new Error('Chọn mã PT để xem lịch sử đại tu.');
  if (options.mode === 'report') {
    const today = maintenanceDayKey_(new Date());
    if (String(options.from || '') > today || String(options.to || '') > today) throw new Error('Thời gian báo cáo không được nằm trong tương lai.');
  }
  const equipmentMap = maintenanceEquipmentMap_();
  const plans = maintenanceRows_(SHEET_NAMES.KH_BD_PT, false);
  const equipment = (options.mode === 'detail' ? [] : Object.keys(equipmentMap)).filter(function(maPt) {
    const desiredPhase = maintenanceEngineWithCommon_(equipmentMap[maintenanceUpper_(maPt)]) ? 'CHUNG' : 'DONG_CO';
    return plans.some(function(plan) {
      return maintenanceUpper_(plan.Ma_PT_Ref) === maPt && !maintenanceIsPostOverhaulPlan_(plan) && maintenancePhaseSlot_(plan.Phan_He) === desiredPhase && maintenanceUpper_(plan.Trang_Thai) !== MAINTENANCE_STATUS.STOPPED_PLAN;
    });
  }).map(function(maPt) {
    const pt = equipmentMap[maintenanceUpper_(maPt)];
    if (options.mode) return { maPt: maPt, tenPt: maintenanceNormalize_(pt.Ten_PT), nhomPt: maintenanceNormalize_(pt.Nhom_PT) };
    const meterRows = maintenanceHistoryRows_(maintenanceMeterSheetForPhase_('DONG_CO', maPt), false);
    const latest = maintenanceLatestMeter_(maPt, meterRows);
    return { maPt: maPt, tenPt: maintenanceNormalize_(pt.Ten_PT), nhomPt: maintenanceNormalize_(pt.Nhom_PT), chiSoGanNhat: latest ? latest.value : null, ngayGanNhat: latest ? maintenanceIso_(latest.at) : '' };
  }).sort(function(a, b) { return a.nhomPt.localeCompare(b.nhomPt, 'vi') || a.maPt.localeCompare(b.maPt, 'vi', { numeric: true }); });
  if (options.mode === 'equipment') return { equipment: equipment, runInMin: MAINTENANCE_OVERHAUL_RUN_IN_MIN, runInMax: MAINTENANCE_OVERHAUL_RUN_IN_MAX, runInDefault: MAINTENANCE_OVERHAUL_RUN_IN_DEFAULT };
  const fresh = options.mode === 'report' || options.mode === 'detail';
  const plansById = new Map(plans.map(plan => [maintenanceNormalize_(plan.Ma_KH_BD), plan]));
  const overhaulRows = maintenanceHistoryRows_(SHEET_NAMES.LS_DAI_TU_DC, fresh).filter(row => options.mode !== 'detail' || maintenanceUpper_(row.Ma_PT_Ref) === maintenanceUpper_(options.maPt));
  const editableOverhaulIds = new Set(maintenanceRows_(SHEET_NAMES.LS_DAI_TU_DC, fresh).map(row => maintenanceNormalize_(row.Ma_Dai_Tu)));
  const maintenanceRecords = maintenanceHistoryRows_(SHEET_NAMES.NK_BD, fresh);
  const sessions = fresh ? maintenanceHistoryRows_(SHEET_NAMES.LS_PHIEN_BD, true) : [];
  const range = options.mode !== 'detail' && (options.from || options.to) ? maintenanceReportDateRange_(options.from, options.to) : null;
  function groupRows(rows, keyForRow) {
    const grouped = new Map();
    rows.forEach(row => { const key = keyForRow(row);if (!grouped.has(key)) grouped.set(key, []);grouped.get(key).push(row); });
    return grouped;
  }
  const overhaulsByPt = groupRows(overhaulRows, row => maintenanceUpper_(row.Ma_PT_Ref));
  const recordsByOverhaul = groupRows(maintenanceRecords, row => maintenanceNormalize_(row.Ma_Dai_Tu_Ref));
  const sessionsByRecord = groupRows(sessions, row => maintenanceNormalize_(row.Ma_NK_BD_Ref));
  const meterRowsBySheet = new Map();
  function meterRowsForPt(maPt) {
    const sheetName = maintenanceMeterSheetForPhase_('DONG_CO', maPt);
    if (!meterRowsBySheet.has(sheetName)) meterRowsBySheet.set(sheetName, groupRows(maintenanceHistoryRows_(sheetName, fresh), row => maintenanceUpper_(row.Ma_PT_Ref)));
    return meterRowsBySheet.get(sheetName).get(maintenanceUpper_(maPt)) || [];
  }
  const history = overhaulRows.filter(function(row) {
    const started = maintenanceDate_(row.Ngay_Gio_BD_Dai_Tu);
    return (!options.maPt || maintenanceUpper_(row.Ma_PT_Ref) === maintenanceUpper_(options.maPt)) &&
      (!range || (started && started >= range.start && started <= range.end));
  }).map(function(row) {
    const ptOverhauls = overhaulsByPt.get(maintenanceUpper_(row.Ma_PT_Ref)) || [];
    const previous = maintenancePreviousOverhaul_(row, ptOverhauls);
    const hoursAfter = fresh ? maintenanceOverhaulHoursAfter_(row, ptOverhauls, () => meterRowsForPt(maintenanceUpper_(row.Ma_PT_Ref))) : {};
    const runInPlan = plansById.get(maintenancePostOverhaulPlanId_(row.Ma_Dai_Tu));
    const runInRecords = (recordsByOverhaul.get(maintenanceNormalize_(row.Ma_Dai_Tu)) || []).filter(record => maintenanceUpper_(record.Trang_Thai) !== MAINTENANCE_STATUS.CANCELLED);
    const runInIds = new Set(runInRecords.map(record => maintenanceNormalize_(record.Ma_NK_BD)));
    const runInSessions = Array.from(runInIds).flatMap(id => sessionsByRecord.get(id) || []).filter(session => !maintenanceSessionCancelled_(session) && maintenanceDate_(session.Ngay_Gio_BD)).sort((a, b) => maintenanceDate_(a.Ngay_Gio_BD) - maintenanceDate_(b.Ngay_Gio_BD));
    const completedIds = new Set(runInRecords.filter(record => maintenanceUpper_(record.Trang_Thai) === MAINTENANCE_STATUS.COMPLETED).map(record => maintenanceNormalize_(record.Ma_NK_BD)));
    const completedSessions = runInSessions.filter(session => completedIds.has(maintenanceNormalize_(session.Ma_NK_BD_Ref)) && maintenanceDate_(session.Ngay_Gio_KT)).sort((a, b) => maintenanceDate_(b.Ngay_Gio_KT) - maintenanceDate_(a.Ngay_Gio_KT));
    return Object.assign({
      maDaiTu: maintenanceNormalize_(row.Ma_Dai_Tu),
      isArchived: !editableOverhaulIds.has(maintenanceNormalize_(row.Ma_Dai_Tu)),
      maPt: maintenanceUpper_(row.Ma_PT_Ref),
      maKhBdRef: maintenanceNormalize_(row.Ma_KH_BD_Ref),
      maNkScRef: maintenanceNormalize_(row.Ma_NK_SC_Ref),
      batDau: maintenanceIso_(row.Ngay_Gio_BD_Dai_Tu),
      chiSoBatDau: maintenanceNumber_(row.CS_Gio_BD_Dai_Tu),
      hoanThanh: maintenanceIso_(row.Ngay_Gio_HT_Dai_Tu),
      chiSoHoanThanh: maintenanceNumber_(row.CS_Gio_HT_Dai_Tu),
      soGioChayRa: maintenanceHistoryOnlyOverhaul_(row) ? null : maintenanceNumber_(row.So_Gio_Chay_Ra),
      chiLuuLichSu: maintenanceHistoryOnlyOverhaul_(row),
      mocGioChayRa: runInPlan ? maintenanceNumber_(runInPlan.Moc_Gio_Den_Han) : null,
      batDauBd: runInSessions.length ? maintenanceIso_(runInSessions[0].Ngay_Gio_BD) : '',
      chiSoBatDauBd: runInSessions.length ? maintenanceNumber_(runInSessions[0].CS_Gio_BD) : null,
      hoanThanhBd: completedSessions.length ? maintenanceIso_(completedSessions[0].Ngay_Gio_KT) : '',
      chiSoHoanThanhBd: completedSessions.length ? maintenanceNumber_(completedSessions[0].CS_Gio_KT) : null,
      huyLuc: maintenanceIso_(row.Ngay_Gio_Huy),
      ghiChu: maintenanceNormalize_(row.Ghi_Chu),
      trangThai: maintenanceOverhaulStatus_(row, maintenanceRecords),
      gioSuDungDongCo: maintenanceEngineHoursSincePreviousOverhaul_(row, ptOverhauls, previous ? meterRowsForPt(maintenanceUpper_(row.Ma_PT_Ref)) : [])
      ,lanDaiTuTruoc: previous ? maintenanceNormalize_(previous.Ma_Dai_Tu) : ''
      ,hoanThanhLanTruoc: previous ? maintenanceIso_(previous.Ngay_Gio_HT_Dai_Tu) : ''
      ,chiSoHoanThanhLanTruoc: previous ? maintenanceNumber_(previous.CS_Gio_HT_Dai_Tu) : null
    }, hoursAfter);
  }).sort(function(a, b) { return String(b.batDau).localeCompare(String(a.batDau)); });
  return maintenanceSerializableForClient_({ equipment: equipment, history: history, runInMin: MAINTENANCE_OVERHAUL_RUN_IN_MIN, runInMax: MAINTENANCE_OVERHAUL_RUN_IN_MAX, runInDefault: MAINTENANCE_OVERHAUL_RUN_IN_DEFAULT });
}

function startEngineOverhaul(input) {
  const manager = requireManagerSession_();
  const data = input || {};
  const maPt = maintenanceUpper_(data.maPt);
  const startAt = maintenanceDate_(data.ngayGioBatDau);
  const startMeter = maintenanceNumber_(data.chiSoBatDau);
  const runInHours = data.soGioChayRa === undefined ? MAINTENANCE_OVERHAUL_RUN_IN_DEFAULT : maintenanceNumber_(data.soGioChayRa);
  let repairId = maintenanceNormalize_(data.maNkScRef);
  if (!maPt || !startAt || startMeter == null || startMeter < 0) return { success: false, message: 'Vui lòng nhập PT, thời điểm và chỉ số giờ động cơ bắt đầu đại tu.' };
  if (startAt.getTime() > Date.now()) return { success: false, message: 'Thời điểm bắt đầu đại tu không được nằm trong tương lai.' };
  if (runInHours == null || runInHours < MAINTENANCE_OVERHAUL_RUN_IN_MIN || runInHours > MAINTENANCE_OVERHAUL_RUN_IN_MAX) return { success: false, message: 'Nhập số giờ chạy rà từ 30 đến 100.' };
  if (data.lapKeHoachChayRa === false) return { success: false, message: 'Biểu mẫu đại tu đã thay đổi. Tải lại trang và nhập số giờ chạy rà để lưu.' };
  try {
    return runSheetWriteTransaction_(function() {
      const equipment = maintenanceEquipmentMap_()[maintenanceUpper_(maPt)];
      if (!equipment || !isEquipmentAssignable_(equipment)) throw new Error('PT ' + maPt + ' không tồn tại hoặc không còn theo dõi.');
      const rows = maintenanceHistoryRows_(SHEET_NAMES.LS_DAI_TU_DC, true);
      const ownRows = rows.filter(row => maintenanceUpper_(row.Ma_PT_Ref) === maPt && !maintenanceDate_(row.Ngay_Gio_Huy));
      const engineWithCommon = maintenanceEngineWithCommon_(equipment);
      const plan = maintenanceRows_(SHEET_NAMES.KH_BD_PT, true).find(function(item) {
        return maintenanceUpper_(item.Ma_PT_Ref) === maPt && !maintenanceIsPostOverhaulPlan_(item) && maintenancePhaseSlot_(item.Phan_He) === (engineWithCommon ? 'CHUNG' : 'DONG_CO') && maintenanceUpper_(item.Trang_Thai) !== MAINTENANCE_STATUS.STOPPED_PLAN;
      });
      if (!plan) throw new Error('PT ' + maPt + ' chưa có kế hoạch bảo dưỡng ' + (engineWithCommon ? 'CHUNG' : 'động cơ') + '.');
      const requiresRepair = maintenanceOverhaulRequiresRepair_(equipment);
      if (data.taoPhieuSc) {
        if (repairId) throw new Error('Chọn liên kết phiếu đã có hoặc tạo phiếu mới.');
        if (typeof submitStartRepairTransactional_ !== 'function') throw new Error('Thiếu mã xử lý Bắt đầu sửa chữa.');
        const repairs = maintenanceRows_(SHEET_NAMES.NK_SC, true);
        if (repairs.some(row => maintenanceUpper_(row.Ma_PT_Ref) === maPt && !maintenanceDate_(row.Ngay_Gio_HT) && !['DA_CHUYEN_DOI', 'DA_HUY', 'HUY'].includes(maintenanceKey_(row.Trang_Thai)))) {
          throw new Error('PT đang có phiếu SC mở. Chọn phiếu đang có để liên kết đại tu.');
        }
        const draft = Object.assign({}, data.taoPhieuSc, { maPt: maPt, ngayGioBD: data.ngayGioBatDau });
        const codes = Array.isArray(draft.multiRepairData) ? draft.multiRepairData : [];
        if (codes.length !== 1) throw new Error('Chọn một mã hư hỏng chính cho phiếu SC đại tu.');
        draft.ghiNhanKetThuc = Boolean(data.ngayGioHoanThanh);
        draft.ngayGioHT = data.ngayGioHoanThanh || '';
        draft.completedDamageCodes = draft.ghiNhanKetThuc ? [codes[0].maHHRef] : [];
        const created = submitStartRepairTransactional_(draft);
        if (!created || !created.success || !created.maNk) throw new Error(created && created.message || 'Chưa tạo được phiếu SC.');
        repairId = created.maNk;
        invalidateSheetCaches_(SHEET_NAMES.NK_SC);
      }
      const repair = repairId && maintenanceOverhaulRepairOptions_(maPt, startAt, true).find(row => row.maNk === repairId);
      if (repairId && !repair) throw new Error('Phiếu sửa chữa không khớp PT hoặc thời điểm bắt đầu đại tu. Chọn lại phiếu phù hợp.');
      if (requiresRepair && !repair) throw new Error('PT chỉ sử dụng động cơ phải liên kết phiếu sửa chữa phù hợp với thời điểm đại tu.');
      const historic = Boolean(repair && repair.closed);
      if (!historic && (data.lapKeHoachChayRa != null || data.ngayGioHoanThanh)) {
        throw new Error('Trạng thái phiếu sửa chữa đã thay đổi. Tải lại danh sách phiếu trước khi ghi đại tu.');
      }
      const completedAt = historic ? maintenanceDate_(data.ngayGioHoanThanh) : null;
      const completedMeter = historic ? maintenanceNumber_(data.chiSoHoanThanh) : null;
      let runInDue = null;
      if (historic) {
        if (!completedAt || completedAt <= startAt || completedAt > maintenanceDate_(repair.ketThuc) || completedAt.getTime() > Date.now()) {
          throw new Error('Thời điểm hoàn thành đại tu phải sau lúc bắt đầu và trong thời gian của phiếu sửa chữa đã đóng.');
        }
        if (completedMeter == null || completedMeter < 0) throw new Error('Nhập chỉ số giờ hoàn thành đại tu hợp lệ.');
        const meterRows = maintenanceOverhaulMeterRows_(maPt, startAt);
        if (completedMeter < startMeter && maintenanceOperatingHoursAcrossReplacements_(maPt, startMeter, completedMeter, startAt, completedAt, meterRows, 'DONG_CO') == null) {
          throw new Error('Chỉ số hoàn thành thấp hơn chỉ số bắt đầu. Kiểm tra lịch sử thay đồng hồ trong thời gian đại tu.');
        }
        runInDue = maintenanceOverhaulRunInDue_(maPt, completedAt, completedMeter, runInHours, meterRows);
      }
      const endAt = completedAt || new Date();
      if (ownRows.some(function(row) {
        const otherStart = maintenanceDate_(row.Ngay_Gio_BD_Dai_Tu);
        const otherEnd = maintenanceDate_(row.Ngay_Gio_HT_Dai_Tu) || new Date();
        return otherStart && (otherStart.getTime() === startAt.getTime() || (otherStart < endAt && startAt < otherEnd));
      })) throw new Error('PT ' + maPt + ' đã có đợt đại tu trùng thời gian. Kiểm tra lịch sử trước khi lưu lại.');
      const records = maintenanceHistoryRows_(SHEET_NAMES.NK_BD, true);
      if (ownRows.some(row => maintenanceOverhaulStatus_(row, records) !== 'HOAN_THANH')) throw new Error('PT ' + maPt + ' đang có một đợt đại tu chưa hoàn tất.');
      if (historic && ownRows.some(row => maintenanceDate_(row.Ngay_Gio_BD_Dai_Tu) > startAt)) {
        throw new Error('PT đã có đợt đại tu mới hơn. Kiểm tra lại lịch sử đại tu và kỳ chạy rà trước khi nhập.');
      }
      if (historic && !engineWithCommon && maintenanceUpper_(plan.Trang_Thai) === MAINTENANCE_STATUS.PAUSED_PLAN) {
        throw new Error('Kế hoạch động cơ hiện đang tạm khóa. Kiểm tra kế hoạch trước khi lập kỳ chạy rà.');
      }
      if (historic && records.some(function(record) {
        if (maintenanceUpper_(record.Ma_PT_Ref) !== maPt) return false;
        const status = maintenanceUpper_(record.Trang_Thai);
        const phase = maintenancePhaseSlot_(record.Phan_He);
        return (status === MAINTENANCE_STATUS.IN_PROGRESS || status === MAINTENANCE_STATUS.PAUSED) &&
          (phase === 'DONG_CO' || (engineWithCommon && phase === 'CHUNG'));
      })) throw new Error('PT đang có kỳ bảo dưỡng liên quan chưa kết thúc. Kiểm tra kỳ hiện tại trước khi lập kỳ chạy rà.');
      const id = maintenanceGenerateDailyId_(SHEET_NAMES.LS_DAI_TU_DC, 'Ma_Dai_Tu', 'DT', startAt, 2, rows);
      maintenanceAppendRowStrict_(SHEET_NAMES.LS_DAI_TU_DC, {
        Ma_Dai_Tu: id, Ma_PT_Ref: maPt, Ma_KH_BD_Ref: plan.Ma_KH_BD, Ma_NK_SC_Ref: repairId,
        Ngay_Gio_BD_Dai_Tu: startAt, CS_Gio_BD_Dai_Tu: startMeter,
        Ngay_Gio_HT_Dai_Tu: completedAt || '', CS_Gio_HT_Dai_Tu: historic ? completedMeter : '',
        So_Gio_Chay_Ra: runInHours, Ngay_Gio_Huy: '', Ghi_Chu: maintenanceNormalize_(data.ghiChu)
      });
      if (historic) maintenanceAppendPostOverhaulPlan_(id, maPt, runInDue);
      if (!engineWithCommon) {
        const paused = maintenanceUpdateRowStrict_(SHEET_NAMES.KH_BD_PT, 'Ma_KH_BD', plan.Ma_KH_BD, { Trang_Thai: MAINTENANCE_STATUS.PAUSED_PLAN });
        if (!paused.success) throw new Error('Không tạm khóa được kế hoạch bảo dưỡng động cơ.');
      }
      invalidateSheetCaches_(SHEET_NAMES.LS_DAI_TU_DC);
      if (historic || !engineWithCommon) invalidateSheetCaches_(SHEET_NAMES.KH_BD_PT);
      logAuditActionToSheet_('CREATE', SHEET_NAMES.LS_DAI_TU_DC, id, (historic ? 'Ghi lịch sử đại tu động cơ PT ' : 'Bắt đầu đại tu động cơ PT ') + maPt + '; NK_SC=' + (repairId || 'không liên kết') + '; người ghi=' + manager.maNv + '.');
      if (historic) return { success: true, maDaiTu: id, maNk: repairId, message: 'Đã lưu lịch sử đại tu và lập kỳ BD chạy rà tại mốc ' + runInDue + ' giờ.' };
      return { success: true, maDaiTu: id, maNk: repairId, message: data.taoPhieuSc ? 'Đã tạo phiếu SC ' + repairId + ' và ghi nhận bắt đầu đại tu.' : engineWithCommon ? 'Đã ghi nhận bắt đầu đại tu; kế hoạch CHUNG giữ nguyên.' : 'Đã ghi nhận bắt đầu đại tu và tạm khóa kế hoạch bảo dưỡng động cơ.' };
    });
  } catch (error) {
    if (data.taoPhieuSc) { invalidateSheetCaches_(SHEET_NAMES.NK_SC); invalidateSheetCaches_(SHEET_NAMES.DM_PT); }
    return { success: false, message: error.message };
  }
}

function maintenanceAppendPostOverhaulPlan_(overhaulId, maPt, dueMeter) {
  const specialId = maintenancePostOverhaulPlanId_(overhaulId);
  if (maintenanceFindBy_(maintenanceRows_(SHEET_NAMES.KH_BD_PT, true), 'Ma_KH_BD', specialId)) throw new Error('Kế hoạch bảo dưỡng sau đại tu đã tồn tại.');
  maintenanceAppendRowStrict_(SHEET_NAMES.KH_BD_PT, {
    Ma_KH_BD: specialId, Ma_PT_Ref: maPt, Phan_He: 'DONG_CO', Buoc_Chu_Ky_Hien_Tai: 0,
    Cap_Ke_Tiep: MAINTENANCE_POST_OVERHAUL_CAP, Moc_Gio_Den_Han: dueMeter, Ngay_Den_Han: '',
    Trang_Thai: MAINTENANCE_STATUS.ACTIVE_PLAN
  });
}

function finishEngineOverhaul(input) {
  const manager = requireManagerSession_();
  const data = input || {};
  const id = maintenanceNormalize_(data.maDaiTu);
  const completedAt = maintenanceDate_(data.ngayGioHoanThanh);
  const completedMeter = maintenanceNumber_(data.chiSoHoanThanh);
  let runInHours = maintenanceNumber_(data.soGioChayRa);
  if (!id || !completedAt || completedMeter == null || completedMeter < 0) return { success: false, message: 'Vui lòng nhập đủ thời điểm và chỉ số hoàn thành hợp lệ.' };
  if (completedAt.getTime() > Date.now()) return { success: false, message: 'Thời điểm hoàn thành đại tu không được nằm trong tương lai.' };
  try {
    return runSheetWriteTransaction_(function() {
      const row = maintenanceFindBy_(maintenanceHistoryRows_(SHEET_NAMES.LS_DAI_TU_DC, true), 'Ma_Dai_Tu', id);
      if (!row || maintenanceDate_(row.Ngay_Gio_HT_Dai_Tu) || maintenanceDate_(row.Ngay_Gio_Huy)) throw new Error('Đợt đại tu không tồn tại hoặc đã đóng.');
      if (data.soGioChayRa === undefined) runInHours = maintenanceNumber_(row.So_Gio_Chay_Ra) ?? MAINTENANCE_OVERHAUL_RUN_IN_DEFAULT;
      if (runInHours == null || runInHours < MAINTENANCE_OVERHAUL_RUN_IN_MIN || runInHours > MAINTENANCE_OVERHAUL_RUN_IN_MAX) throw new Error('Nhập số giờ chạy rà từ 30 đến 100.');
      const startAt = maintenanceDate_(row.Ngay_Gio_BD_Dai_Tu);
      const startMeter = maintenanceNumber_(row.CS_Gio_BD_Dai_Tu);
      if (!startAt || completedAt <= startAt) throw new Error('Thời điểm hoàn thành phải sau thời điểm bắt đầu đại tu.');
      if (startMeter != null && completedMeter < startMeter) throw new Error('Chỉ số hoàn thành nhỏ hơn chỉ số bắt đầu. Nếu thay đồng hồ, hãy ghi nhận thay đồng hồ trước.');
      const plan = maintenanceFindBy_(maintenanceRows_(SHEET_NAMES.KH_BD_PT, true), 'Ma_KH_BD', row.Ma_KH_BD_Ref);
      if (!plan) throw new Error('Không tìm thấy kế hoạch bảo dưỡng liên kết đại tu.');
      const runInDue = maintenanceOverhaulRunInDue_(row.Ma_PT_Ref, completedAt, completedMeter, runInHours, maintenanceOverhaulMeterRows_(row.Ma_PT_Ref, completedAt));
      const updated = maintenanceUpdateRowStrict_(SHEET_NAMES.LS_DAI_TU_DC, 'Ma_Dai_Tu', id, { Ngay_Gio_HT_Dai_Tu: completedAt, CS_Gio_HT_Dai_Tu: completedMeter, So_Gio_Chay_Ra: runInHours, Ghi_Chu: [maintenanceNormalize_(row.Ghi_Chu), maintenanceNormalize_(data.ghiChu)].filter(Boolean).join(' | ') });
      if (!updated.success) throw new Error('Không cập nhật được đợt đại tu.');
      maintenanceAppendPostOverhaulPlan_(id, row.Ma_PT_Ref, runInDue);
      invalidateSheetCaches_(SHEET_NAMES.LS_DAI_TU_DC);invalidateSheetCaches_(SHEET_NAMES.KH_BD_PT);
      logAuditActionToSheet_('UPDATE', SHEET_NAMES.LS_DAI_TU_DC, id, 'Hoàn thành đại tu; BD sau đại tu=' + runInHours + ' giờ; mốc=' + runInDue + '; người ghi=' + manager.maNv + '.');
      return { success: true, message: 'Đã hoàn thành đại tu và lập kế hoạch bảo dưỡng động cơ sau đại tu tại mốc ' + runInDue + ' giờ.', runInDueMeter: runInDue };
    });
  } catch (error) { return { success: false, message: error.message }; }
}

function cancelEngineOverhaul(input) {
  requireManagerSession_();
  const data = input || {};
  const id = maintenanceNormalize_(data.maDaiTu);
  const reason = maintenanceNormalize_(data.lyDo);
  if (!id || !reason) return { success: false, message: 'Vui lòng nhập lý do hủy.' };
  try {
    return runSheetWriteTransaction_(function() {
      const row = maintenanceFindBy_(maintenanceHistoryRows_(SHEET_NAMES.LS_DAI_TU_DC, true), 'Ma_Dai_Tu', id);
      if (!row || maintenanceDate_(row.Ngay_Gio_HT_Dai_Tu) || maintenanceDate_(row.Ngay_Gio_Huy)) throw new Error('Đợt đại tu không tồn tại hoặc đã đóng.');
      const updated = maintenanceUpdateRowStrict_(SHEET_NAMES.LS_DAI_TU_DC, 'Ma_Dai_Tu', id, { Ngay_Gio_Huy: new Date(), Ghi_Chu: [maintenanceNormalize_(row.Ghi_Chu), 'Hủy: ' + reason].filter(Boolean).join(' | ') });
      if (!updated.success) throw new Error('Không hủy được đợt đại tu.');
      const equipment = maintenanceEquipmentMap_()[maintenanceUpper_(row.Ma_PT_Ref)];
      if (!maintenanceEngineWithCommon_(equipment)) {
        const restored = maintenanceUpdateRowStrict_(SHEET_NAMES.KH_BD_PT, 'Ma_KH_BD', row.Ma_KH_BD_Ref, { Trang_Thai: MAINTENANCE_STATUS.ACTIVE_PLAN });
        if (!restored.success) throw new Error('Không khôi phục được kế hoạch bảo dưỡng động cơ.');
      }
      invalidateSheetCaches_(SHEET_NAMES.LS_DAI_TU_DC);invalidateSheetCaches_(SHEET_NAMES.KH_BD_PT);
      return { success: true, message: maintenanceEngineWithCommon_(equipment) ? 'Đã hủy ghi nhận đại tu; kế hoạch CHUNG không thay đổi.' : 'Đã hủy ghi nhận đại tu và khôi phục kế hoạch động cơ.' };
    });
  } catch (error) { return { success: false, message: error.message }; }
}

function updateEngineOverhaul(input) {
  const manager = requireManagerSession_();
  const data = input || {};
  const id = maintenanceNormalize_(data.maDaiTu);
  const startAt = maintenanceDate_(data.ngayGioBatDau);
  const startMeter = maintenanceNumber_(data.chiSoBatDau);
  if (!id || !startAt || startMeter == null || startMeter < 0) return { success: false, message: 'Vui lòng nhập thời điểm và chỉ số bắt đầu hợp lệ.' };
  if (startAt.getTime() > Date.now()) return { success: false, message: 'Thời điểm bắt đầu đại tu không được nằm trong tương lai.' };
  try {
    return runSheetWriteTransaction_(function() {
      const row = maintenanceFindBy_(maintenanceHistoryRows_(SHEET_NAMES.LS_DAI_TU_DC, true), 'Ma_Dai_Tu', id);
      if (!row || maintenanceDate_(row.Ngay_Gio_Huy)) throw new Error('Đợt đại tu không tồn tại hoặc đã hủy.');
      if (!maintenanceFindBy_(maintenanceRows_(SHEET_NAMES.LS_DAI_TU_DC, true), 'Ma_Dai_Tu', id)) throw new Error('Đợt đại tu đã lưu trữ theo năm; chưa hỗ trợ sửa trực tiếp trong kho lưu trữ.');
      if (maintenanceHistoryOnlyOverhaul_(row)) {
        const note = maintenanceNormalize_(data.ghiChu);
        const updated = maintenanceUpdateRowStrict_(SHEET_NAMES.LS_DAI_TU_DC, 'Ma_Dai_Tu', id, { Ghi_Chu: note });
        if (!updated.success) throw new Error('Không cập nhật được ghi chú đại tu.');
        invalidateSheetCaches_(SHEET_NAMES.LS_DAI_TU_DC);
        logAuditActionToSheet_('UPDATE', SHEET_NAMES.LS_DAI_TU_DC, id, 'Sửa ghi chú đại tu PT ' + maintenanceUpper_(row.Ma_PT_Ref) + '; người sửa=' + manager.maNv + '.');
        return { success: true, message: 'Đã sửa ghi chú đại tu.' };
      }
      const wasCompleted = Boolean(maintenanceDate_(row.Ngay_Gio_HT_Dai_Tu));
      const maPt = maintenanceUpper_(row.Ma_PT_Ref);
      const completedAt = wasCompleted ? maintenanceDate_(data.ngayGioHoanThanh) : null;
      const completedMeter = wasCompleted ? maintenanceNumber_(data.chiSoHoanThanh) : null;
      const runInHours = data.soGioChayRa === undefined || (!wasCompleted && data.soGioChayRa === '')
        ? maintenanceNumber_(row.So_Gio_Chay_Ra) ?? MAINTENANCE_OVERHAUL_RUN_IN_DEFAULT : maintenanceNumber_(data.soGioChayRa);
      if (runInHours == null || runInHours < MAINTENANCE_OVERHAUL_RUN_IN_MIN || runInHours > MAINTENANCE_OVERHAUL_RUN_IN_MAX) throw new Error('Nhập số giờ chạy rà từ 30 đến 100.');
      if (wasCompleted && (!completedAt || completedMeter == null || completedMeter < 0 || runInHours == null || runInHours < MAINTENANCE_OVERHAUL_RUN_IN_MIN || runInHours > MAINTENANCE_OVERHAUL_RUN_IN_MAX)) throw new Error('Thời điểm, chỉ số hoàn thành hoặc số giờ đến kỳ BD không hợp lệ.');
      if (wasCompleted && (completedAt <= startAt || completedAt.getTime() > Date.now())) throw new Error('Thời điểm hoàn thành phải sau lúc bắt đầu và không nằm trong tương lai.');
      const meterRows = wasCompleted && completedMeter < startMeter ? maintenanceOverhaulMeterRows_(maPt, startAt) : null;
      if (meterRows && maintenanceOperatingHoursAcrossReplacements_(maPt, startMeter, completedMeter, startAt, completedAt, meterRows, 'DONG_CO') == null) {
        throw new Error('Chỉ số hoàn thành thấp hơn chỉ số bắt đầu. Kiểm tra lịch sử thay đồng hồ trong thời gian đại tu.');
      }
      const overlaps = maintenanceHistoryRows_(SHEET_NAMES.LS_DAI_TU_DC, true).some(function(other) {
        if (maintenanceNormalize_(other.Ma_Dai_Tu) === id || maintenanceUpper_(other.Ma_PT_Ref) !== maintenanceUpper_(row.Ma_PT_Ref) || maintenanceDate_(other.Ngay_Gio_Huy)) return false;
        const otherStart = maintenanceDate_(other.Ngay_Gio_BD_Dai_Tu);
        const otherEnd = maintenanceDate_(other.Ngay_Gio_HT_Dai_Tu);
        return otherStart && otherStart < (completedAt || new Date()) && startAt < (otherEnd || new Date());
      });
      if (overlaps) throw new Error('Khoảng đại tu đã sửa trùng với một đợt đại tu khác của PT.');
      const changedSchedule = startAt.getTime() !== maintenanceDate_(row.Ngay_Gio_BD_Dai_Tu).getTime() || startMeter !== maintenanceNumber_(row.CS_Gio_BD_Dai_Tu) || runInHours !== maintenanceNumber_(row.So_Gio_Chay_Ra) || (wasCompleted && (completedAt.getTime() !== maintenanceDate_(row.Ngay_Gio_HT_Dai_Tu).getTime() || completedMeter !== maintenanceNumber_(row.CS_Gio_HT_Dai_Tu)));
      const specialId = maintenancePostOverhaulPlanId_(id);
      if (changedSchedule && wasCompleted && maintenanceHistoryRows_(SHEET_NAMES.NK_BD, true).some(function(record) { return maintenanceNormalize_(record.Ma_Dai_Tu_Ref) === id && maintenanceUpper_(record.Trang_Thai) !== MAINTENANCE_STATUS.CANCELLED; })) throw new Error('Kỳ BD sau đại tu đã bắt đầu; không thể đổi thời gian, chỉ số hoặc mốc giờ của đợt đại tu. Có thể sửa ghi chú.');
      const patch = { Ngay_Gio_BD_Dai_Tu: startAt, CS_Gio_BD_Dai_Tu: startMeter, So_Gio_Chay_Ra: runInHours, Ghi_Chu: maintenanceNormalize_(data.ghiChu) };
      if (wasCompleted) { patch.Ngay_Gio_HT_Dai_Tu = completedAt; patch.CS_Gio_HT_Dai_Tu = completedMeter; patch.So_Gio_Chay_Ra = runInHours; }
      const updated = maintenanceUpdateRowStrict_(SHEET_NAMES.LS_DAI_TU_DC, 'Ma_Dai_Tu', id, patch);
      if (!updated.success) throw new Error('Không cập nhật được lịch sử đại tu.');
      let runInDue = null;
      if (changedSchedule && wasCompleted) {
        const special = maintenanceFindBy_(maintenanceRows_(SHEET_NAMES.KH_BD_PT, true), 'Ma_KH_BD', specialId);
        if (!special) throw new Error('Không tìm thấy kế hoạch BD chạy rà để đồng bộ.');
        runInDue = maintenanceOverhaulRunInDue_(maPt, completedAt, completedMeter, runInHours, meterRows || maintenanceOverhaulMeterRows_(maPt, completedAt));
        const synced = maintenanceUpdateRowStrict_(SHEET_NAMES.KH_BD_PT, 'Ma_KH_BD', specialId, { Moc_Gio_Den_Han: runInDue });
        if (!synced.success) throw new Error('Không cập nhật được mốc BD chạy rà.');
        invalidateSheetCaches_(SHEET_NAMES.KH_BD_PT);
      }
      invalidateSheetCaches_(SHEET_NAMES.LS_DAI_TU_DC);
      logAuditActionToSheet_('UPDATE', SHEET_NAMES.LS_DAI_TU_DC, id, 'Sửa lịch sử đại tu PT ' + maPt + '; người sửa=' + manager.maNv + (changedSchedule && wasCompleted ? '; mốc BD chạy rà=' + runInDue : '') + '.');
      return { success: true, message: changedSchedule && wasCompleted ? 'Đã sửa đại tu và đồng bộ mốc BD chạy rà.' : 'Đã sửa thông tin đại tu.' };
    });
  } catch (error) { return { success: false, message: error.message }; }
}

function maintenanceCompletePostOverhaul_(plan, equipment, completedMeter, completedAt) {
  const overhaulId = maintenancePostOverhaulId_(plan);
  if (!overhaulId) throw new Error('Kế hoạch sau đại tu không hợp lệ.');
  const overhaul = maintenanceFindBy_(maintenanceHistoryRows_(SHEET_NAMES.LS_DAI_TU_DC, true), 'Ma_Dai_Tu', overhaulId);
  if (!overhaul || !maintenanceDate_(overhaul.Ngay_Gio_HT_Dai_Tu) || maintenanceDate_(overhaul.Ngay_Gio_Huy)) {
    throw new Error('Không tìm thấy đợt đại tu hợp lệ cho kế hoạch đặc biệt.');
  }
  const regular = maintenanceFindBy_(maintenanceRows_(SHEET_NAMES.KH_BD_PT, true), 'Ma_KH_BD', overhaul.Ma_KH_BD_Ref);
  if (!regular) throw new Error('Không tìm thấy kế hoạch thường kỳ trước đại tu.');
  if (!maintenanceEngineWithCommon_(equipment) && maintenancePhaseSlot_(regular.Phan_He) === 'DONG_CO') {
    const configs = maintenanceConfigsForCycle_(regular, equipment, maintenanceRows_(SHEET_NAMES.DM_CAP_BD, true));
    const state = maintenanceCycleState_(configs);
    const patch = state.type === 'GIO'
      ? { Buoc_Chu_Ky_Hien_Tai: 0, Cap_Ke_Tiep: maintenanceCap_(state.rows[0].Cap_BD), Moc_Gio_Den_Han: completedMeter + state.baseValue, Ngay_Den_Han: '', Trang_Thai: MAINTENANCE_STATUS.ACTIVE_PLAN }
      : { Trang_Thai: MAINTENANCE_STATUS.ACTIVE_PLAN };
    const updated = maintenanceUpdateRowStrict_(SHEET_NAMES.KH_BD_PT, 'Ma_KH_BD', regular.Ma_KH_BD, patch);
    if (!updated.success) throw new Error('Không khôi phục được kế hoạch động cơ.');
  }
  const stopped = maintenanceUpdateRowStrict_(SHEET_NAMES.KH_BD_PT, 'Ma_KH_BD', plan.Ma_KH_BD, { Trang_Thai: MAINTENANCE_STATUS.STOPPED_PLAN });
  if (!stopped.success) throw new Error('Không đóng được kế hoạch bảo dưỡng sau đại tu.');
  return { overhaulId: overhaulId, regularPlanId: maintenanceNormalize_(regular.Ma_KH_BD) };
}

function maintenancePrepareCommonCombination_(specialPlan, equipment, data, meter, records) {
  if (!maintenanceIsPostOverhaulPlan_(specialPlan) || data.gopBdChung !== true) return null;
  if (data.xacNhanDayDuBdChung !== true) throw new Error('Chỉ gộp khi đã làm đủ công việc BD CHUNG; vui lòng xác nhận.');
  const maPt = maintenanceUpper_(specialPlan.Ma_PT_Ref);
  const common = maintenanceRows_(SHEET_NAMES.KH_BD_PT, true).find(function(item) {
    return maintenanceUpper_(item.Ma_PT_Ref) === maPt && maintenancePhaseSlot_(item.Phan_He) === 'CHUNG' && !maintenanceIsPostOverhaulPlan_(item);
  });
  if (!common || maintenanceUpper_(common.Trang_Thai) !== MAINTENANCE_STATUS.ACTIVE_PLAN) throw new Error('Kế hoạch CHUNG không ở trạng thái đang theo dõi.');
  if ((records || []).some(function(row) {
    return maintenanceNormalize_(row.Ma_KH_BD_Ref) === maintenanceNormalize_(common.Ma_KH_BD) &&
      [MAINTENANCE_STATUS.IN_PROGRESS, MAINTENANCE_STATUS.PAUSED].indexOf(maintenanceUpper_(row.Trang_Thai)) !== -1;
  })) throw new Error('Kỳ BD CHUNG đang thực hiện/tạm dừng; hãy hoàn thành kỳ đó riêng, không gộp lần mới.');
  const commonMeter = maintenanceNumber_(data.chiSoGioChung);
  const sharedMeter = maintenanceMeterSheetForPhase_('DONG_CO', maPt) === SHEET_NAMES.LS_GIO_HD;
  const actualMeter = commonMeter == null && sharedMeter ? meter : commonMeter;
  if (actualMeter == null) throw new Error('Vui lòng nhập chỉ số đồng hồ BD CHUNG để gộp.');
  const dueMeter = maintenanceNumber_(common.Moc_Gio_Den_Han);
  if (dueMeter == null || actualMeter < dueMeter) throw new Error('BD CHUNG chưa đến mốc kế hoạch; không gộp vào lần sau đại tu.');
  const next = calculateNextMaintenancePlan_(common, equipment, maintenanceRows_(SHEET_NAMES.DM_CAP_BD, true), actualMeter, data.ngayGioKt);
  return { plan: common, meter: actualMeter, next: next };
}

function maintenanceSaveCommonCombination_(prepared, specialSession, userCode) {
  if (!prepared) return '';
  const plan = prepared.plan;
  const at = maintenanceDate_(specialSession.Ngay_Gio_BD);
  const endAt = maintenanceDate_(specialSession.Ngay_Gio_KT);
  const id = maintenanceGenerateDailyId_(SHEET_NAMES.NK_BD, 'Ma_NK_BD', 'BD', at, 2);
  maintenanceAppendRowStrict_(SHEET_NAMES.NK_BD, {
    Ma_NK_BD: id, Ma_KH_BD_Ref: plan.Ma_KH_BD, Ma_PT_Ref: plan.Ma_PT_Ref,
    Phan_He: 'CHUNG', Cap_BD: maintenanceCap_(plan.Cap_Ke_Tiep),
    Moc_Gio_Den_Han_KH: plan.Moc_Gio_Den_Han || '', Ngay_Den_Han_KH: plan.Ngay_Den_Han || '',
    Ma_Dai_Tu_Ref: '', Ly_Do_Qua_Han: '', Trang_Thai: MAINTENANCE_STATUS.COMPLETED
  });
  maintenanceAppendRowStrict_(SHEET_NAMES.LS_PHIEN_BD, {
    Ma_Phien_BD: maintenanceSessionId_(id, []), Ma_NK_BD_Ref: id,
    Ngay_Gio_BD: at, CS_Gio_BD: prepared.meter,
    Ngay_Gio_KT: endAt, CS_Gio_KT: prepared.meter,
    Loai_KT_Phien: 'HOAN_THANH_CAP_BD', Ma_NV_BD: userCode, Ma_NV_KT: userCode,
    Ghi_Chu: MAINTENANCE_COMBINED_NOTE_
  });
  const updated = maintenanceUpdateRowStrict_(SHEET_NAMES.KH_BD_PT, 'Ma_KH_BD', plan.Ma_KH_BD, prepared.next);
  if (!updated.success) throw new Error('Không chuyển được mốc BD CHUNG sau khi gộp.');
  return id;
}

// Giữ khả năng đóng các phiên sau đại tu đã bắt đầu bằng phiên bản cũ,
// khi mốc đặc biệt từng được ghi đè trực tiếp lên kế hoạch DONG_CO.
function maintenanceLegacyOverhaulNextPlan_(plan, equipment, convertedMeter, completedAt) {
  const state = maintenanceCycleState_(maintenanceConfigsForCycle_(plan, equipment, maintenanceRows_(SHEET_NAMES.DM_CAP_BD, true)));
  const first = state.rows[0];
  return state.type === 'GIO'
    ? { Buoc_Chu_Ky_Hien_Tai: 0, Cap_Ke_Tiep: maintenanceCap_(first.Cap_BD), Moc_Gio_Den_Han: convertedMeter + state.baseValue, Ngay_Den_Han: '' }
    : { Buoc_Chu_Ky_Hien_Tai: 0, Cap_Ke_Tiep: maintenanceCap_(first.Cap_BD), Moc_Gio_Den_Han: '', Ngay_Den_Han: maintenanceAddMonths_(completedAt, first.Gia_Tri_Chu_Ky) };
}

function maintenancePrepareConfig_(input, options) {
  const data = input || {};
  const group = maintenanceNormalize_(data.nhomPt);
  const ptScope = maintenancePtScope_(data.phamViPt);
  const phase = maintenancePhaseSlot_(data.phanHe);
  const cap = maintenanceCap_(data.capBd);
  const cycleType = maintenanceUpper_(data.loaiChuKy);
  const cycleValue = maintenanceNumber_(data.giaTriChuKy);
  const multiple = parseInt(data.boiSoMocCoSo == null || data.boiSoMocCoSo === '' ? 1 : data.boiSoMocCoSo, 10);
  const warning = maintenanceNumber_(data.canhBaoTruoc);
  const status = maintenanceUpper_(data.trangThai || MAINTENANCE_CONFIG_ACTIVE);
  if (!group || !phase || !cap) throw new Error('Vui lòng nhập Nhóm PT, Phân hệ và Cấp bảo dưỡng.');
  maintenancePhaseCode_(phase);
  if (!maintenanceValidCap_(cap)) throw new Error('Cấp bảo dưỡng phải có dạng A01–A99 hoặc T06.');
  if (cycleType !== 'GIO' && cycleType !== 'THANG') throw new Error('Loại chu kỳ phải là GIO hoặc THANG.');
  if (cycleValue == null || cycleValue <= 0) throw new Error('Giá trị chu kỳ phải lớn hơn 0.');
  if (!Number.isFinite(multiple) || multiple <= 0) throw new Error('Bội số mốc cơ sở phải là số nguyên dương.');
  if (warning != null && warning < 0) throw new Error('Cảnh báo trước không được âm.');
  if (status !== MAINTENANCE_CONFIG_ACTIVE && status !== MAINTENANCE_CONFIG_PAUSED && status !== 'NGUNG_DUNG') throw new Error('Trạng thái cấu hình không hợp lệ.');
  const declaredSeparateEngine = typeof maintenanceCharacteristicCurrent_ === 'function' &&
    maintenancePtScopeCodes_(ptScope).length > 0 && maintenancePtScopeCodes_(ptScope).every(function(maPt) {
      const characteristic = maintenanceCharacteristicCurrent_(maPt);
      return characteristic && maintenanceUpper_(characteristic.Che_Do_BD_Dong_Co) === 'RIENG';
    });
  if (!(options && options.allowSeparateEngine) && !declaredSeparateEngine && !(typeof equipmentGroupIsNew_ === 'function' && equipmentGroupIsNew_(group)) && MAINTENANCE_ENGINE_ONLY_GROUP_KEYS.indexOf(maintenanceKey_(group)) !== -1 && phase === 'DONG_CO' && status === MAINTENANCE_CONFIG_ACTIVE) {
    throw new Error('Xe nâng, xe nâng container và đầu kéo bảo dưỡng động cơ cùng CHUNG; không tạo cấu hình DONG_CO đang dùng.');
  }
  const equipmentMap = maintenanceEquipmentMap_();
  maintenancePtScopeCodes_(ptScope).forEach(function(maPt) {
    const equipment = equipmentMap[maintenanceUpper_(maPt)];
    if (!equipment) throw new Error('Mã PT ' + maPt + ' trong Phạm vi PT không có trong DM_PT.');
    if (maintenanceNormalize_(equipment.Nhom_PT) !== group) {
      throw new Error('Mã PT ' + maPt + ' không thuộc Nhóm PT "' + group + '".');
    }
  });
  const id = maintenanceConfigId_(group, cap, phase, ptScope);
  return {
    id: id,
    lookupId: maintenanceNormalize_(data.maChBd),
    rowData: {
      Ma_CH_BD: id,
      Nhom_PT: group,
      Pham_Vi_PT: ptScope,
      Phan_He: maintenanceStoredPhase_(data.phanHe),
      Cap_BD: cap,
      Loai_Chu_Ky: cycleType,
      Gia_Tri_Chu_Ky: cycleValue,
      Boi_So_Moc_Co_So: multiple,
      Canh_Bao_Truoc: warning == null ? '' : warning,
      Trang_Thai: status
    }
  };
}

function maintenanceAssertNoScopeOverlap_(rows) {
  const seen = {};
  (rows || []).filter(function(row) {
    return !maintenanceConfigIsInactive_(row);
  }).forEach(function(row) {
    const scope = maintenancePtScope_(row.Pham_Vi_PT);
    if (scope === MAINTENANCE_ALL_PT_SCOPE) return;
    const key = maintenanceNormalize_(row.Nhom_PT) + '|' + maintenancePhaseSlot_(row.Phan_He);
    if (!seen[key]) seen[key] = {};
    maintenancePtScopeCodes_(scope).forEach(function(maPt) {
      const previousScope = seen[key][maPt];
      if (previousScope && previousScope !== scope) {
        throw new Error('PT ' + maPt + ' bị chồng lấn giữa hai Phạm vi PT "' + previousScope + '" và "' + scope + '".');
      }
      seen[key][maPt] = scope;
    });
  });
}

function maintenanceHourlyCycleState_(configs) {
  const rows = (configs || []).filter(function(row) {
    return !maintenanceConfigIsInactive_(row) && maintenanceUpper_(row.Loai_Chu_Ky) === 'GIO';
  }).map(function(row) {
    return Object.assign({}, row, {
      Cap_BD: maintenanceCap_(row.Cap_BD),
      Gia_Tri_Chu_Ky: maintenanceNumber_(row.Gia_Tri_Chu_Ky)
    });
  });
  if (!rows.length) return null;
  if (rows.some(function(row) { return row.Gia_Tri_Chu_Ky == null || row.Gia_Tri_Chu_Ky <= 0; })) {
    throw new Error('Các giá trị chu kỳ giờ phải lớn hơn 0.');
  }
  const base = rows.filter(function(row) { return row.Cap_BD === 'A03'; })[0] || rows.slice().sort(function(a, b) {
    return a.Gia_Tri_Chu_Ky - b.Gia_Tri_Chu_Ky;
  })[0];
  const baseValue = base.Gia_Tri_Chu_Ky;
  const normalizedRows = rows.map(function(row) {
    const ratio = row.Gia_Tri_Chu_Ky / baseValue;
    const multiple = Math.round(ratio);
    if (multiple < 1 || Math.abs(ratio - multiple) > 0.000001) {
      throw new Error('Chu kỳ ' + row.Cap_BD + ' (' + row.Gia_Tri_Chu_Ky + ' giờ) không chia hết cho mốc cơ sở ' + baseValue + ' giờ.');
    }
    return Object.assign({}, row, { Boi_So_Moc_Co_So: multiple });
  });
  return {
    baseValue: baseValue,
    maxMultiple: Math.max.apply(null, normalizedRows.map(function(row) { return row.Boi_So_Moc_Co_So; })),
    rows: normalizedRows
  };
}

function maintenanceCycleState_(configs) {
  const activeRows = (configs || []).filter(function(row) {
    return !maintenanceConfigIsInactive_(row);
  });
  if (!activeRows.length) return null;
  const cycleTypes = Array.from(new Set(activeRows.map(function(row) {
    return maintenanceUpper_(row.Loai_Chu_Ky);
  })));
  if (cycleTypes.length !== 1 || (cycleTypes[0] !== 'GIO' && cycleTypes[0] !== 'THANG')) {
    throw new Error('Một phạm vi PT/phân hệ chỉ được dùng một loại chu kỳ GIO hoặc THANG.');
  }
  if (cycleTypes[0] === 'GIO') {
    const hourly = maintenanceHourlyCycleState_(activeRows);
    return hourly ? Object.assign({ type: 'GIO' }, hourly) : null;
  }
  const monthRows = activeRows.map(function(row) {
    const months = maintenanceNumber_(row.Gia_Tri_Chu_Ky);
    if (months == null || months <= 0) throw new Error('Số tháng của chu kỳ phải lớn hơn 0.');
    return Object.assign({}, row, {
      Cap_BD: maintenanceCap_(row.Cap_BD),
      Gia_Tri_Chu_Ky: months,
      Boi_So_Moc_Co_So: 1
    });
  }).sort(function(a, b) {
    return a.Gia_Tri_Chu_Ky - b.Gia_Tri_Chu_Ky || a.Cap_BD.localeCompare(b.Cap_BD, 'vi', { numeric: true });
  });
  if (monthRows.length > 2) throw new Error('Chu kỳ THANG chỉ hỗ trợ tối đa hai cấp luân phiên.');
  return {
    type: 'THANG',
    months: monthRows[0].Gia_Tri_Chu_Ky,
    maxMultiple: monthRows.length,
    rows: monthRows
  };
}

// Các giá trị tháng là mốc trong chu kỳ (T6=6, T12=12), không phải
// khoảng phải cộng sau mỗi lần BD. step là số bước đã hoàn thành.
function maintenanceMonthStepInterval_(state, step) {
  const index = Number(step) || 0;
  const next = state.rows[index];
  if (!next) throw new Error('Bước BD theo tháng không hợp lệ.');
  const previous = index > 0 ? state.rows[index - 1].Gia_Tri_Chu_Ky : 0;
  const months = Number(next.Gia_Tri_Chu_Ky) - Number(previous);
  if (!Number.isInteger(months) || months <= 0) throw new Error('Các mốc BD theo tháng phải là số nguyên tăng dần.');
  return months;
}

function maintenanceCycleFullSignature_(state) {
  if (!state) return '';
  return state.type + '|' + (state.rows || []).slice().sort(function(a, b) {
    return maintenanceCap_(a.Cap_BD).localeCompare(maintenanceCap_(b.Cap_BD));
  }).map(function(row) {
    return maintenanceCap_(row.Cap_BD) + ':' + maintenanceNumber_(row.Gia_Tri_Chu_Ky) + ':' +
      (parseInt(row.Boi_So_Moc_Co_So, 10) || 1) + ':' + maintenanceNumber_(row.Canh_Bao_Truoc);
  }).join('|');
}

function maintenanceAddMonths_(value, months) {
  const date = maintenanceDate_(value);
  if (!date) return null;
  const result = new Date(date.getTime());
  result.setMonth(result.getMonth() + Math.max(1, parseInt(months, 10) || 1));
  return result;
}

function maintenanceLatestCompletedBasis_(planId, records, sessions) {
  const expected = maintenanceNormalize_(planId);
  let latest = null;
  (records || []).forEach(function(record) {
    if (maintenanceNormalize_(record.Ma_KH_BD_Ref) !== expected || maintenanceUpper_(record.Trang_Thai) !== MAINTENANCE_STATUS.COMPLETED) return;
    const recordId = maintenanceNormalize_(record.Ma_NK_BD);
    const recordSessions = (sessions || []).filter(function(session) {
      return !maintenanceSessionCancelled_(session) && maintenanceNormalize_(session.Ma_NK_BD_Ref) === recordId && maintenanceDate_(session.Ngay_Gio_KT);
    }).sort(function(a, b) {
      return maintenanceDate_(a.Ngay_Gio_BD) - maintenanceDate_(b.Ngay_Gio_BD);
    });
    if (!recordSessions.length) return;
    const completedAt = maintenanceDate_(recordSessions[recordSessions.length - 1].Ngay_Gio_KT);
    if (!latest || completedAt.getTime() > latest.completedAt.getTime()) {
      latest = {
        completedAt: completedAt,
        firstMeter: maintenanceNumber_(recordSessions[0].CS_Gio_BD),
        cap: maintenanceCap_(record.Cap_BD)
      };
    }
  });
  return latest;
}

function maintenancePlanTransitionInput_(inputs, plan) {
  const planId = maintenanceNormalize_(plan.Ma_KH_BD);
  const maPt = maintenanceUpper_(plan.Ma_PT_Ref);
  const phase = maintenancePhaseSlot_(plan.Phan_He);
  return (inputs || []).find(function(item) {
    const itemPlanId = maintenanceNormalize_(item && item.maKhBd);
    return (itemPlanId && itemPlanId === planId) ||
      (maintenanceUpper_(item && item.maPt) === maPt && maintenancePhaseSlot_(item && item.phanHe) === phase);
  }) || {};
}

function maintenanceCompletedCountFromInput_(input) {
  const dynamicCounts = input && input.completedCounts && typeof input.completedCounts === 'object' ? input.completedCounts : null;
  const values = dynamicCounts ? Object.keys(dynamicCounts).map(function(key) { return dynamicCounts[key]; }) :
    ['soLanA03', 'soLanA10', 'soLanA15', 'soLanA20', 'soLanA45'].map(function(key) { return input && input[key]; });
  return values.reduce(function(total, rawValue) {
    const value = rawValue !== '' && rawValue != null ? Number(rawValue) : 0;
    if (!Number.isFinite(value) || value < 0 || Math.floor(value) !== value) throw new Error('Số lần bảo dưỡng đã hoàn thành phải là số nguyên không âm.');
    return total + value;
  }, 0);
}

function maintenancePlanPatchForFullCycleChange_(plan, oldState, newState, transitionInput, basis, latestMeter) {
  if (!newState) throw new Error('Không tìm thấy bộ cấu hình mới cho kế hoạch ' + maintenanceNormalize_(plan.Ma_KH_BD) + '.');
  const input = transitionInput || {};
  const hasDynamicCounts = input.completedCounts && typeof input.completedCounts === 'object' && Object.keys(input.completedCounts).some(function(key) {
    return input.completedCounts[key] !== '' && input.completedCounts[key] != null;
  });
  const hasCounts = hasDynamicCounts || ['soLanA03', 'soLanA10', 'soLanA15', 'soLanA20', 'soLanA45'].some(function(key) {
    return input[key] !== '' && input[key] != null;
  });
  let step = 0;
  let nextCap = maintenanceCap_((newState.rows || [])[0] && newState.rows[0].Cap_BD);
  if (newState.type === 'GIO') {
    if (hasCounts) {
      step = maintenanceCompletedStepFromCount_(maintenanceCompletedCountFromInput_(input), newState.maxMultiple);
      nextCap = maintenanceCycleCapAtPosition_(newState, maintenanceNextCyclePosition_(step,maintenanceCycleLength_(newState)));
    } else if (oldState && oldState.type === 'GIO') {
      const mapped = maintenancePlanPatchForCycleChange_(plan, oldState, newState);
      step = mapped.Buoc_Chu_Ky_Hien_Tai;
      nextCap = mapped.Cap_Ke_Tiep;
    }
    const confirmedDue = maintenanceNumber_(input.mocGioDenHan);
    const basisMeter = maintenanceNumber_(input.chiSoCoSo);
    const due = confirmedDue != null ? confirmedDue :
      (basisMeter != null ? basisMeter + newState.baseValue :
        (oldState && oldState.type === 'GIO' && !hasCounts ? maintenanceNumber_(maintenancePlanPatchForCycleChange_(plan, oldState, newState).Moc_Gio_Den_Han) :
          (basis && basis.firstMeter != null ? basis.firstMeter + newState.baseValue :
            (latestMeter != null ? latestMeter + newState.baseValue : null))));
    if (due == null) throw new Error('Thiếu chỉ số cơ sở hoặc Mốc giờ đến hạn cho kế hoạch ' + maintenanceNormalize_(plan.Ma_KH_BD) + '.');
    return { Buoc_Chu_Ky_Hien_Tai: step, Cap_Ke_Tiep: nextCap, Moc_Gio_Den_Han: due, Ngay_Den_Han: '' };
  }
  const confirmedDate = maintenanceDate_(input.ngayDenHan);
  const basisDate = maintenanceDate_(input.ngayCoSo) || (basis && basis.completedAt) || new Date();
  step = input.buocChuKyHienTai!==''&&input.buocChuKyHienTai!=null ? Number(input.buocChuKyHienTai) : oldState&&oldState.type==='THANG'?Number(plan.Buoc_Chu_Ky_Hien_Tai)||0:0;
  if(hasCounts)step=maintenanceCompletedStepFromCount_(maintenanceCompletedCountFromInput_(input),newState.rows.length);
  const position=maintenanceNextCyclePosition_(step,newState.rows.length);nextCap=newState.rows[position-1].Cap_BD;
  const dueDate = confirmedDate || maintenanceAddMonths_(basisDate, maintenanceMonthStepInterval_(newState,step%newState.rows.length));
  if (!dueDate) throw new Error('Thiếu Ngày cơ sở hoặc Ngày đến hạn cho kế hoạch ' + maintenanceNormalize_(plan.Ma_KH_BD) + '.');
  return { Buoc_Chu_Ky_Hien_Tai: step, Cap_Ke_Tiep: nextCap, Moc_Gio_Den_Han: '', Ngay_Den_Han: dueDate };
}

function maintenanceCycleConfigByCap_(state, cap) {
  const expected = maintenanceCap_(cap);
  return state && state.rows ? state.rows.filter(function(row) { return row.Cap_BD === expected; })[0] || null : null;
}

function maintenanceCycleStateSignature_(state) {
  return state && state.rows ? state.rows.slice().sort(function(a, b) {
    return a.Cap_BD.localeCompare(b.Cap_BD);
  }).map(function(row) {
    return row.Cap_BD + ':' + row.Gia_Tri_Chu_Ky + ':' + row.Boi_So_Moc_Co_So;
  }).join('|') : '';
}

function maintenanceCycleCapAtPosition_(state, position) {
  const matching = (state && state.rows ? state.rows : []).filter(function(row) {
    return position % row.Boi_So_Moc_Co_So === 0;
  }).sort(function(a, b) {
    return b.Boi_So_Moc_Co_So - a.Boi_So_Moc_Co_So;
  });
  const base = state && state.rows ? state.rows.slice().sort(function(a, b) {
    return a.Boi_So_Moc_Co_So - b.Boi_So_Moc_Co_So;
  })[0] : null;
  return maintenanceCap_((matching[0] || base || {}).Cap_BD);
}

function maintenancePlanPatchForCycleChange_(plan, oldState, newState) {
  if (!oldState || !newState) return null;
  const oldMax = Math.max(1, oldState.maxMultiple || 1);
  const newMax = Math.max(1, newState.maxMultiple || 1);
  let oldStep = parseInt(plan.Buoc_Chu_Ky_Hien_Tai, 10);
  if (!Number.isFinite(oldStep) || oldStep < 0) oldStep = 0;
  const oldPosition = maintenanceNextCyclePosition_(oldStep,oldMax);
  const newPosition = Math.max(1, Math.min(newMax, Math.ceil((oldPosition * newMax) / oldMax)));
  const oldCapConfig = maintenanceCycleConfigByCap_(oldState, plan.Cap_Ke_Tiep);
  const newCapConfig = maintenanceCycleConfigByCap_(newState, plan.Cap_Ke_Tiep);
  const oldDue = maintenanceNumber_(plan.Moc_Gio_Den_Han);
  const dueDelta = oldCapConfig && newCapConfig ? newCapConfig.Gia_Tri_Chu_Ky - oldCapConfig.Gia_Tri_Chu_Ky : 0;
  return {
    Buoc_Chu_Ky_Hien_Tai: newPosition===1&&oldStep>0 ? newMax : newPosition-1,
    Cap_Ke_Tiep: maintenanceCycleCapAtPosition_(newState, newPosition),
    Moc_Gio_Den_Han: oldDue == null ? '' : oldDue + dueDelta,
    Ngay_Den_Han: ''
  };
}

function maintenanceScopesOverlap_(leftValue, rightValue) {
  const left = maintenancePtScope_(leftValue);
  const right = maintenancePtScope_(rightValue);
  if (left === MAINTENANCE_ALL_PT_SCOPE || right === MAINTENANCE_ALL_PT_SCOPE) return left === right;
  const rightCodes = new Set(maintenancePtScopeCodes_(right));
  return maintenancePtScopeCodes_(left).some(function(code) { return rightCodes.has(code); });
}

function maintenancePrepareCycleChange_(input, options) {
  const data = input || {};
  const rows = Array.isArray(data.configs) ? data.configs : [];
  if (!rows.length) throw new Error('Vui lòng nhập ít nhất một cấp bảo dưỡng mới.');
  const prepared = rows.map(function(row) {
    return maintenancePrepareConfig_(Object.assign({}, row, {
      nhomPt: row.nhomPt || data.nhomPt,
      phamViPt: row.phamViPt || data.phamViPt,
      phanHe: row.phanHe || data.phanHe,
      boiSoMocCoSo: 1,
      trangThai: MAINTENANCE_CONFIG_ACTIVE
    }), options);
  });
  const first = prepared[0].rowData;
  const cycleKey = maintenanceNormalize_(first.Nhom_PT) + '|' + maintenancePtScope_(first.Pham_Vi_PT) + '|' + maintenancePhaseSlot_(first.Phan_He);
  const seenCaps = new Set();
  prepared.forEach(function(item) {
    const row = item.rowData;
    const key = maintenanceNormalize_(row.Nhom_PT) + '|' + maintenancePtScope_(row.Pham_Vi_PT) + '|' + maintenancePhaseSlot_(row.Phan_He);
    if (key !== cycleKey) throw new Error('Một lần thay đổi chỉ áp dụng cho một Nhóm PT + Phạm vi PT + Phân hệ.');
    if (seenCaps.has(row.Cap_BD)) throw new Error('Cấp ' + row.Cap_BD + ' bị nhập trùng trong bộ cấu hình mới.');
    seenCaps.add(row.Cap_BD);
  });
  const state = maintenanceCycleState_(prepared.map(function(item) { return item.rowData; }));
  (state.rows || []).forEach(function(normalized) {
    const item = prepared.find(function(candidate) { return candidate.rowData.Cap_BD === normalized.Cap_BD; });
    if (item) item.rowData.Boi_So_Moc_Co_So = normalized.Boi_So_Moc_Co_So;
  });
  return {
    mode: maintenanceUpper_(data.mode || 'DOI_GIA_TRI'),
    group: first.Nhom_PT,
    scope: first.Pham_Vi_PT,
    phase: maintenancePhaseSlot_(first.Phan_He),
    cycleKey: cycleKey,
    splitAllScope: maintenancePtScopeCodes_(data.phamViPt).length === 1,
    prepared: prepared,
    newState: state,
    planInputs: Array.isArray(data.planInputs) ? data.planInputs : []
  };
}

function maintenanceBuildCycleChange_(input, options) {
  const change = maintenancePrepareCycleChange_(input, options);
  const existingRows = maintenanceRows_(SHEET_NAMES.DM_CAP_BD, true);
  const equipmentMap = maintenanceEquipmentMap_();
  const plans = maintenanceRows_(SHEET_NAMES.KH_BD_PT, true);
  const records = maintenanceHistoryRows_(SHEET_NAMES.NK_BD, true);
  const sessions = maintenanceHistoryRows_(SHEET_NAMES.LS_PHIEN_BD, true);
  const totalHourRows = maintenanceHistoryRows_(SHEET_NAMES.LS_GIO_HD, true);
  const engineHourRows = maintenanceHistoryRows_(SHEET_NAMES.LS_GIO_DC, true);
  const requestedScopeCodes = maintenancePtScopeCodes_(change.scope);
  const requestedCodeSet = new Set(requestedScopeCodes);
  const groupEquipmentCodes = Object.keys(equipmentMap).map(function(maPt) {
    return equipmentMap[maintenanceUpper_(maPt)];
  }).filter(function(equipment) {
    return equipment && isEquipmentAssignable_(equipment) && maintenanceNormalize_(equipment.Nhom_PT) === change.group;
  }).map(function(equipment) {
    return maintenanceUpper_(equipment.Ma_PT);
  }).filter(Boolean).sort();
  const separatelyConfiguredCodes = new Set();
  existingRows.filter(function(row) {
    if (maintenanceConfigIsInactive_(row)) return false;
    if (maintenanceNormalize_(row.Nhom_PT) !== change.group || maintenancePhaseSlot_(row.Phan_He) !== change.phase) return false;
    const rowScope = maintenancePtScope_(row.Pham_Vi_PT);
    return rowScope !== MAINTENANCE_ALL_PT_SCOPE && !maintenanceScopesOverlap_(rowScope, change.scope);
  }).forEach(function(row) {
    maintenancePtScopeCodes_(row.Pham_Vi_PT).forEach(function(code) { separatelyConfiguredCodes.add(code); });
  });
  const pauseRows = [];
  const remainderRows = [];

  existingRows.filter(function(row) {
    if (maintenanceConfigIsInactive_(row)) return false;
    if (maintenanceNormalize_(row.Nhom_PT) !== change.group || maintenancePhaseSlot_(row.Phan_He) !== change.phase) return false;
    const oldScope = maintenancePtScope_(row.Pham_Vi_PT);
    if (change.scope === MAINTENANCE_ALL_PT_SCOPE) return true;
    return (oldScope === MAINTENANCE_ALL_PT_SCOPE && change.splitAllScope) ||
      (oldScope !== MAINTENANCE_ALL_PT_SCOPE && maintenanceScopesOverlap_(oldScope, change.scope));
  }).forEach(function(row) {
    pauseRows.push(row);
  });

  const pausedScopeGroups = {};
  pauseRows.forEach(function(row) {
    const scope = maintenancePtScope_(row.Pham_Vi_PT);
    if (!pausedScopeGroups[scope]) pausedScopeGroups[scope] = [];
    pausedScopeGroups[scope].push(row);
  });
  Object.keys(pausedScopeGroups).forEach(function(oldScope) {
    if (change.scope === MAINTENANCE_ALL_PT_SCOPE) return;
    const oldScopeCodes = oldScope === MAINTENANCE_ALL_PT_SCOPE ? groupEquipmentCodes : maintenancePtScopeCodes_(oldScope);
    const remainingCodes = oldScopeCodes.filter(function(code) {
      return !requestedCodeSet.has(code) && (oldScope !== MAINTENANCE_ALL_PT_SCOPE || !separatelyConfiguredCodes.has(code));
    });
    if (!remainingCodes.length) return;
    const remainingScope = maintenancePtScope_(remainingCodes.join(','));
    pausedScopeGroups[oldScope].forEach(function(row) {
      const clone = Object.assign({}, row, {
        Ma_CH_BD: '',
        Pham_Vi_PT: remainingScope,
        Trang_Thai: MAINTENANCE_CONFIG_ACTIVE
      });
      clone.Ma_CH_BD = maintenanceNextConfigVersionId_(maintenanceConfigId_(clone.Nhom_PT, clone.Cap_BD, clone.Phan_He, remainingScope), existingRows.concat(remainderRows));
      remainderRows.push(clone);
    });
  });

  const newRows = change.prepared.map(function(item) {
    const row = Object.assign({}, item.rowData);
    row.Ma_CH_BD = maintenanceNextConfigVersionId_(maintenanceConfigId_(row.Nhom_PT, row.Cap_BD, row.Phan_He, row.Pham_Vi_PT), existingRows.concat(remainderRows));
    return row;
  });
  const pauseIds = new Set(pauseRows.map(function(row) { return maintenanceNormalize_(row.Ma_CH_BD); }));
  const prospectiveRows = existingRows.map(function(row) {
    return pauseIds.has(maintenanceNormalize_(row.Ma_CH_BD)) ? Object.assign({}, row, { Trang_Thai: MAINTENANCE_CONFIG_PAUSED }) : Object.assign({}, row);
  }).concat(remainderRows, newRows);

  maintenanceAssertNoScopeOverlap_(prospectiveRows);
  const activeCycleGroups = {};
  prospectiveRows.filter(function(row) { return !maintenanceConfigIsInactive_(row); }).forEach(function(row) {
    const key = maintenanceNormalize_(row.Nhom_PT) + '|' + maintenancePtScope_(row.Pham_Vi_PT) + '|' + maintenancePhaseSlot_(row.Phan_He);
    if (!activeCycleGroups[key]) activeCycleGroups[key] = [];
    activeCycleGroups[key].push(row);
  });
  Object.keys(activeCycleGroups).forEach(function(key) { maintenanceCycleState_(activeCycleGroups[key]); });

  const activePlanIds = new Set(records.filter(function(record) {
    const status = maintenanceUpper_(record.Trang_Thai);
    return status === MAINTENANCE_STATUS.IN_PROGRESS || status === MAINTENANCE_STATUS.PAUSED;
  }).map(function(record) { return maintenanceNormalize_(record.Ma_KH_BD_Ref); }));
  const planUpdates = [];
  const planCreates = [];
  if (!(options && options.configOnly)) plans.forEach(function(plan) {
    const equipment = equipmentMap[maintenanceUpper_(plan.Ma_PT_Ref)];
    if (!equipment) return;
    let oldState = null;
    let newState = null;
    try { oldState = maintenanceCycleState_(maintenanceConfigsForCycle_(plan, equipment, existingRows)); } catch (e) {}
    try { newState = maintenanceCycleState_(maintenanceConfigsForCycle_(plan, equipment, prospectiveRows)); } catch (e) { throw e; }
    if (maintenanceCycleFullSignature_(oldState) === maintenanceCycleFullSignature_(newState)) return;
    const planId = maintenanceNormalize_(plan.Ma_KH_BD);
    if (activePlanIds.has(planId)) throw new Error('Không thể đổi cấu hình của ' + maintenanceNormalize_(plan.Ma_PT_Ref) + ' khi còn kỳ bảo dưỡng chưa hoàn thành.');
    const transitionInput = maintenancePlanTransitionInput_(change.planInputs, plan);
    const basis = maintenanceLatestCompletedBasis_(planId, records, sessions);
    const planPt = maintenanceNormalize_(plan.Ma_PT_Ref);
    const meterRows = maintenanceMeterRowsForPhase_(plan.Phan_He, totalHourRows, engineHourRows, planPt);
    const latestMeter = maintenanceLatestMeter_(planPt, meterRows);
    const patch = maintenancePlanPatchForFullCycleChange_(plan, oldState, newState, transitionInput, basis, latestMeter && latestMeter.value);
    planUpdates.push({ id: planId, maPt: maintenanceNormalize_(plan.Ma_PT_Ref), before: plan, patch: patch });
  });

  const targetEquipment = Object.keys(equipmentMap).map(function(maPt) { return equipmentMap[maintenanceUpper_(maPt)]; }).filter(function(equipment) {
    if (!equipment || !isEquipmentAssignable_(equipment) || maintenanceNormalize_(equipment.Nhom_PT) !== change.group) return false;
    return change.scope === MAINTENANCE_ALL_PT_SCOPE || requestedCodeSet.has(maintenanceUpper_(equipment.Ma_PT));
  });
  if (!(options && options.configOnly)) targetEquipment.forEach(function(equipment) {
    const maPt = maintenanceUpper_(equipment.Ma_PT);
    const planId = maintenancePlanId_(maPt, change.phase);
    if (plans.some(function(plan) { return maintenanceNormalize_(plan.Ma_KH_BD) === planId; })) return;
    const seed = {
      Ma_KH_BD: planId,
      Ma_PT_Ref: maPt,
      Phan_He: change.prepared[0].rowData.Phan_He,
      Buoc_Chu_Ky_Hien_Tai: 0,
      Cap_Ke_Tiep: maintenanceCap_((change.newState.rows || [])[0] && change.newState.rows[0].Cap_BD),
      Moc_Gio_Den_Han: '',
      Ngay_Den_Han: '',
      Trang_Thai: MAINTENANCE_STATUS.ACTIVE_PLAN
    };
    const newState = maintenanceCycleState_(maintenanceConfigsForCycle_(seed, equipment, prospectiveRows));
    const transitionInput = maintenancePlanTransitionInput_(change.planInputs, seed);
    const meterRows = maintenanceMeterRowsForPhase_(change.phase, totalHourRows, engineHourRows, maPt);
    const latestMeter = maintenanceLatestMeter_(maPt, meterRows);
    const patch = maintenancePlanPatchForFullCycleChange_(seed, null, newState, transitionInput, null, latestMeter && latestMeter.value);
    planCreates.push({ id: planId, maPt: maPt, rowData: Object.assign({}, seed, patch) });
  });

  return {
    change: change,
    pauseRows: pauseRows,
    remainderRows: remainderRows,
    newRows: newRows,
    planUpdates: planUpdates,
    planCreates: planCreates,
    preview: {
      mode: change.mode,
      group: change.group,
      scope: change.scope,
      phase: change.phase,
      pausedConfigs: pauseRows.map(function(row) { return maintenanceNormalize_(row.Ma_CH_BD); }),
      newConfigs: newRows,
      preservedConfigs: remainderRows,
      plans: planUpdates.map(function(item) {
        return { maKhBd: item.id, maPt: item.maPt, before: item.before, after: Object.assign({}, item.before, item.patch) };
      }),
      newPlans: planCreates.map(function(item) {
        return { maKhBd: item.id, maPt: item.maPt, after: item.rowData };
      })
    }
  };
}

function previewMaintenanceCycleChange(input) {
  requireManagerSession_();
  try {
    return { success: true, preview: maintenanceSerializableForClient_(maintenanceBuildCycleChange_(input).preview) };
  } catch (error) {
    return { success: false, message: error.message };
  }
}

function applyMaintenanceCycleChange(input) {
  const manager = requireManagerSession_();
  try {
    return runSheetWriteTransaction_(function() {
      const built = maintenanceBuildCycleChange_(input);
      built.pauseRows.forEach(function(row) {
        const id = maintenanceNormalize_(row.Ma_CH_BD);
        const result = maintenanceUpdateRowStrict_(SHEET_NAMES.DM_CAP_BD, 'Ma_CH_BD', id, { Trang_Thai: MAINTENANCE_CONFIG_PAUSED });
        if (!result.success) throw new Error('Không tạm ngưng được cấu hình ' + id + '.');
      });
      built.remainderRows.concat(built.newRows).forEach(function(row) {
        maintenanceAppendRowStrict_(SHEET_NAMES.DM_CAP_BD, row);
      });
      built.planUpdates.forEach(function(item) {
        const result = maintenanceUpdateRowStrict_(SHEET_NAMES.KH_BD_PT, 'Ma_KH_BD', item.id, item.patch);
        if (!result.success) throw new Error('Không cập nhật được kế hoạch ' + item.id + '.');
      });
      built.planCreates.forEach(function(item) {
        maintenanceAppendRowStrict_(SHEET_NAMES.KH_BD_PT, item.rowData);
      });
      const configIds = built.newRows.map(function(row) { return row.Ma_CH_BD; });
      logAuditActionToSheet_('UPDATE', SHEET_NAMES.DM_CAP_BD, configIds.join(', '),
        'Thay đổi bộ cấu hình bởi ' + manager.maNv + '; tạm ngưng=' + built.preview.pausedConfigs.join(', ') + '; cấu hình mới=' + configIds.join(', ') + '.');
      if (built.planUpdates.length || built.planCreates.length) logAuditActionToSheet_('UPDATE', SHEET_NAMES.KH_BD_PT, built.planUpdates.concat(built.planCreates).map(function(item) { return item.id; }).join(', '),
        'Đồng bộ cùng thay đổi cấu hình; cập nhật=' + built.planUpdates.length + '; tạo mới=' + built.planCreates.length + '; không sửa NK_BD/LS_PHIEN_BD/LS_GIO_DC.');
      return {
        success: true,
        paused: built.pauseRows.length,
        created: built.remainderRows.length + built.newRows.length,
        updatedPlans: built.planUpdates.length,
        createdPlans: built.planCreates.length,
        message: 'Đã tạm ngưng ' + built.pauseRows.length + ' cấu hình cũ, tạo ' + (built.remainderRows.length + built.newRows.length) + ' cấu hình mới, cập nhật ' + built.planUpdates.length + ' kế hoạch và tạo ' + built.planCreates.length + ' kế hoạch mới.'
      };
    });
  } catch (error) {
    return { success: false, message: error.message };
  }
}

function saveMaintenanceConfig(input) {
  requireManagerSession_();
  try {
    const prepared = maintenancePrepareConfig_(input);
    return runSheetWriteTransaction_(function() {
      const rows = maintenanceRows_(SHEET_NAMES.DM_CAP_BD, true);
      const existing = prepared.lookupId ? maintenanceFindBy_(rows, 'Ma_CH_BD', prepared.lookupId) : null;
      const duplicate = rows.some(function(row) {
        return maintenanceNormalize_(row.Ma_CH_BD) !== maintenanceNormalize_(prepared.lookupId) &&
          (maintenanceNormalize_(row.Ma_CH_BD) === prepared.id ||
            (maintenanceNormalize_(row.Nhom_PT) === prepared.rowData.Nhom_PT &&
             maintenancePtScope_(row.Pham_Vi_PT) === prepared.rowData.Pham_Vi_PT &&
             maintenancePhaseSlot_(row.Phan_He) === maintenancePhaseSlot_(prepared.rowData.Phan_He) &&
             maintenanceCap_(row.Cap_BD) === prepared.rowData.Cap_BD));
      });
      if (duplicate) throw new Error('Nhóm PT/Phạm vi PT/Phân hệ/Cấp này đã có cấu hình.');
      const prospectiveRows = rows.map(function(row) {
        return existing && maintenanceNormalize_(row.Ma_CH_BD) === maintenanceNormalize_(prepared.lookupId)
          ? Object.assign({}, prepared.rowData)
          : Object.assign({}, row);
      });
      if (!existing) prospectiveRows.push(Object.assign({}, prepared.rowData));
      maintenanceAssertNoScopeOverlap_(prospectiveRows);
      const sameCycle = function(row) {
        return maintenanceNormalize_(row.Nhom_PT) === prepared.rowData.Nhom_PT &&
          maintenancePtScope_(row.Pham_Vi_PT) === prepared.rowData.Pham_Vi_PT &&
          maintenancePhaseSlot_(row.Phan_He) === maintenancePhaseSlot_(prepared.rowData.Phan_He);
      };
      const oldState = maintenanceHourlyCycleState_(rows.filter(sameCycle));
      const newState = maintenanceHourlyCycleState_(prospectiveRows.filter(sameCycle));
      if (newState) {
        const preparedCycle = newState.rows.filter(function(row) { return maintenanceNormalize_(row.Ma_CH_BD) === prepared.id; })[0];
        if (preparedCycle) prepared.rowData.Boi_So_Moc_Co_So = preparedCycle.Boi_So_Moc_Co_So;
      }

      const normalizedProspectiveRows = prospectiveRows.map(function(row) {
        const normalized = newState && newState.rows.filter(function(item) {
          return maintenanceNormalize_(item.Ma_CH_BD) === maintenanceNormalize_(row.Ma_CH_BD);
        })[0];
        return normalized ? Object.assign({}, row, { Boi_So_Moc_Co_So: normalized.Boi_So_Moc_Co_So }) : row;
      });
      const equipmentMap = maintenanceEquipmentMap_();
      const currentPlans = maintenanceRows_(SHEET_NAMES.KH_BD_PT, true);
      const previousPlanStates = {};
      currentPlans.forEach(function(plan) {
        const equipment = equipmentMap[maintenanceUpper_(plan.Ma_PT_Ref)];
        if (!equipment) return;
        previousPlanStates[maintenanceNormalize_(plan.Ma_KH_BD)] = maintenanceHourlyCycleState_(maintenanceConfigsForCycle_(plan, equipment, rows));
      });

      let result = { success: true };
      if (existing) result = maintenanceUpdateRowStrict_(SHEET_NAMES.DM_CAP_BD, 'Ma_CH_BD', prepared.lookupId, prepared.rowData);
      else maintenanceAppendRowStrict_(SHEET_NAMES.DM_CAP_BD, prepared.rowData);
      if (!result.success) throw new Error(result.message || 'Không lưu được cấu hình.');

      let automaticMultipleCount = 0;
      if (newState) {
        newState.rows.forEach(function(row) {
          const id = maintenanceNormalize_(row.Ma_CH_BD);
          if (!id || id === prepared.id) return;
          const before = maintenanceFindBy_(rows, 'Ma_CH_BD', id);
          if (!before || Number(before.Boi_So_Moc_Co_So) === Number(row.Boi_So_Moc_Co_So)) return;
          const updated = maintenanceUpdateRowStrict_(SHEET_NAMES.DM_CAP_BD, 'Ma_CH_BD', id, { Boi_So_Moc_Co_So: row.Boi_So_Moc_Co_So });
          if (!updated.success) throw new Error('Không cập nhật được bội số tự động của ' + id + '.');
          automaticMultipleCount += 1;
        });
      }

      let updatedPlanCount = 0;
      const affectedPlanIds = [];
      {
        currentPlans.forEach(function(plan) {
          const equipment = equipmentMap[maintenanceUpper_(plan.Ma_PT_Ref)];
          if (!equipment) return;
          const previousPlanState = previousPlanStates[maintenanceNormalize_(plan.Ma_KH_BD)];
          const nextPlanState = maintenanceHourlyCycleState_(maintenanceConfigsForCycle_(plan, equipment, normalizedProspectiveRows));
          if (!previousPlanState || !nextPlanState || maintenanceCycleStateSignature_(previousPlanState) === maintenanceCycleStateSignature_(nextPlanState)) return;
          const patch = maintenancePlanPatchForCycleChange_(plan, previousPlanState, nextPlanState);
          if (!patch) return;
          const changed = Number(plan.Buoc_Chu_Ky_Hien_Tai) !== Number(patch.Buoc_Chu_Ky_Hien_Tai) ||
            maintenanceCap_(plan.Cap_Ke_Tiep) !== patch.Cap_Ke_Tiep ||
            Number(plan.Moc_Gio_Den_Han) !== Number(patch.Moc_Gio_Den_Han);
          if (!changed) return;
          const id = maintenanceNormalize_(plan.Ma_KH_BD);
          const updated = maintenanceUpdateRowStrict_(SHEET_NAMES.KH_BD_PT, 'Ma_KH_BD', id, patch);
          if (!updated.success) throw new Error('Không cập nhật được kế hoạch ' + id + ' theo chu kỳ mới.');
          affectedPlanIds.push(id);
          updatedPlanCount += 1;
        });
      }
      logAuditActionToSheet_(existing ? 'UPDATE' : 'CREATE', SHEET_NAMES.DM_CAP_BD, prepared.id, 'Trước=' + JSON.stringify(existing || {}) + '; Sau=' + JSON.stringify(prepared.rowData) + '; Bội số tự động=' + automaticMultipleCount + '; Kế hoạch cập nhật=' + updatedPlanCount);
      if (affectedPlanIds.length) {
        logAuditActionToSheet_('UPDATE', SHEET_NAMES.KH_BD_PT, affectedPlanIds.join(', '), 'Đồng bộ ngay theo thay đổi cấu hình ' + prepared.id + '; không sửa NK_BD/LS_PHIEN_BD.');
      }
      const baseMessage = existing ? 'Đã cập nhật cấu hình bảo dưỡng.' : 'Đã thêm cấu hình bảo dưỡng.';
      const syncMessage = (automaticMultipleCount || updatedPlanCount) ? ' Đã tự tính lại ' + (automaticMultipleCount + 1) + ' bội số và cập nhật ' + updatedPlanCount + ' kế hoạch hiện hành.' : '';
      return { success: true, message: baseMessage + syncMessage, id: prepared.id, automaticMultipleCount: automaticMultipleCount, updatedPlanCount: updatedPlanCount };
    });
  } catch (error) {
    return { success: false, message: error.message };
  }
}

function stopMaintenanceConfig(maChBd) {
  requireManagerSession_();
  return { success: false, message: 'Không hỗ trợ tạm ngưng riêng một cấp bảo dưỡng. Hãy tạm ngưng hoặc điều chỉnh toàn bộ quy trình.' };
}

function stopMaintenanceProcess(input) {
  requireManagerSession_();
  const data = input || {};
  const group = maintenanceNormalize_(data.nhomPt);
  const scope = maintenancePtScope_(data.phamViPt);
  const phase = maintenancePhaseSlot_(data.phanHe);
  if (!group || !scope) return { success: false, message: 'Thiếu Nhóm PT hoặc Phạm vi PT của quy trình.' };
  try {
    return runSheetWriteTransaction_(function() {
      const configs = maintenanceRows_(SHEET_NAMES.DM_CAP_BD, true);
      const activeConfigs = configs.filter(function(row) {
        return !maintenanceConfigIsInactive_(row) &&
          maintenanceNormalize_(row.Nhom_PT) === group &&
          maintenancePtScope_(row.Pham_Vi_PT) === scope &&
          maintenancePhaseSlot_(row.Phan_He) === phase;
      });
      if (!activeConfigs.length) throw new Error('Quy trình không còn cấu hình đang dùng.');

      const equipmentMap = maintenanceEquipmentMap_();
      const activeConfigIds = new Set(activeConfigs.map(function(row) { return maintenanceNormalize_(row.Ma_CH_BD); }));
      const affectedPlans = maintenanceRows_(SHEET_NAMES.KH_BD_PT, true).filter(function(plan) {
        if (maintenanceUpper_(plan.Trang_Thai) === MAINTENANCE_STATUS.STOPPED_PLAN) return false;
        const maPt = maintenanceNormalize_(plan.Ma_PT_Ref);
        const equipment = equipmentMap[maintenanceUpper_(maPt)];
        if (!equipment) return false;
        return maintenanceConfigsForCycle_(plan, equipment, configs).some(function(row) {
          return activeConfigIds.has(maintenanceNormalize_(row.Ma_CH_BD));
        });
      });
      if (affectedPlans.length) {
        throw new Error('Không thể tạm ngưng vì còn ' + affectedPlans.length + ' kế hoạch đang sử dụng quy trình. Hãy dùng Điều chỉnh quy trình để tạo cấu hình thay thế.');
      }

      activeConfigs.forEach(function(row) {
        const id = maintenanceNormalize_(row.Ma_CH_BD);
        const result = maintenanceUpdateRowStrict_(SHEET_NAMES.DM_CAP_BD, 'Ma_CH_BD', id, { Trang_Thai: MAINTENANCE_CONFIG_PAUSED });
        if (!result.success) throw new Error('Không tạm ngưng được cấu hình ' + id + '.');
      });
      const processKey = group + '|' + scope + '|' + phase;
      logAuditActionToSheet_('UPDATE', SHEET_NAMES.DM_CAP_BD, processKey, 'Tạm ngưng toàn bộ quy trình gồm ' + activeConfigs.length + ' cấp bảo dưỡng.');
      return { success: true, message: 'Đã tạm ngưng quy trình gồm ' + activeConfigs.length + ' cấp bảo dưỡng.' };
    });
  } catch (error) {
    return { success: false, message: error.message };
  }
}

function importMaintenanceConfigs(inputRows, planInputs) {
  const manager = requireManagerSession_();
  const rows = Array.isArray(inputRows) ? inputRows : [];
  if (rows.length === 0) return { success: false, message: 'File không có dòng cấu hình để nhập.' };
  if (rows.length > 500) return { success: false, message: 'Mỗi lần chỉ nhập tối đa 500 dòng cấu hình.' };
  const existingRows = maintenanceRows_(SHEET_NAMES.DM_CAP_BD, true);
  const seenIds = new Set();
  const seenBusinessKeys = new Set();
  const errors = [];
  const preparedRows = [];
  let prospectiveRows = [];
  rows.forEach(function(source, index) {
    try {
      const prepared = maintenancePrepareConfig_(source);
      const businessKey = maintenanceConfigBusinessKey_(prepared.rowData);
      if (seenIds.has(prepared.id) || seenBusinessKeys.has(businessKey)) throw new Error('trùng Mã cấu hình trong file');
      seenIds.add(prepared.id);
      seenBusinessKeys.add(businessKey);
      const existingByBusinessKey = existingRows.filter(function(row) {
        return maintenanceConfigBusinessKey_(row) === businessKey;
      })[0] || null;
      const existingById = maintenanceFindBy_(existingRows, 'Ma_CH_BD', prepared.id);
      if (existingById && maintenanceConfigBusinessKey_(existingById) !== businessKey) {
        throw new Error('Mã cấu hình rút gọn ' + prepared.id + ' đang được dùng cho một phạm vi khác.');
      }
      prepared.existing = existingByBusinessKey || existingById;
      prepared.lookupId = prepared.existing ? maintenanceNormalize_(prepared.existing.Ma_CH_BD) : prepared.id;
      preparedRows.push(prepared);
    } catch (error) {
      errors.push({ row: index + 2, message: error.message });
    }
  });
  if (errors.length) return { success: false, message: 'File có ' + errors.length + ' dòng chưa hợp lệ. Chưa ghi dữ liệu.', errors: errors.slice(0, 50) };

  const changedCycleKeys = new Set();
  preparedRows.forEach(function(item) {
    const incoming = item.rowData;
    const overlapping = existingRows.some(function(existing) {
      if (maintenanceNormalize_(existing.Nhom_PT) !== incoming.Nhom_PT || maintenancePhaseSlot_(existing.Phan_He) !== incoming.Phan_He) return false;
      const oldScope = maintenancePtScope_(existing.Pham_Vi_PT);
      const newScope = maintenancePtScope_(incoming.Pham_Vi_PT);
      if (oldScope === newScope && maintenanceCap_(existing.Cap_BD) === incoming.Cap_BD) return true;
      if (maintenanceConfigIsInactive_(existing)) return false;
      return oldScope === newScope || (oldScope !== MAINTENANCE_ALL_PT_SCOPE && newScope !== MAINTENANCE_ALL_PT_SCOPE && maintenanceScopesOverlap_(oldScope, newScope));
    });
    if (overlapping) {
      changedCycleKeys.add(incoming.Nhom_PT + '|' + incoming.Pham_Vi_PT + '|' + incoming.Phan_He);
    }
  });
  if (changedCycleKeys.size) {
    if (changedCycleKeys.size !== 1) {
      return {
        success: false,
        message: 'File thay đổi cấu hình chỉ được chứa một Nhóm PT + Phạm vi PT + Phân hệ. Hãy tách thành từng file để app cập nhật KH_BD_PT an toàn.'
      };
    }
    return applyMaintenanceCycleChange({
      mode: 'THAY_BO_CAP',
      configs: rows,
      planInputs: Array.isArray(planInputs) ? planInputs : []
    });
  }
  try {
    const importedById = {};
    const importedByBusinessKey = {};
    preparedRows.forEach(function(item) {
      importedById[item.id] = item;
      importedByBusinessKey[maintenanceConfigBusinessKey_(item.rowData)] = item;
    });
    prospectiveRows = existingRows.filter(function(row) {
      return !importedByBusinessKey[maintenanceConfigBusinessKey_(row)];
    }).map(function(row) {
      return Object.assign({}, row);
    }).concat(preparedRows.map(function(item) {
      return Object.assign({}, item.rowData);
    }));
    maintenanceAssertNoScopeOverlap_(prospectiveRows);
    const cycleGroups = {};
    prospectiveRows.forEach(function(row) {
      if (maintenanceConfigIsInactive_(row) || maintenanceUpper_(row.Loai_Chu_Ky) !== 'GIO') return;
      const key = maintenanceNormalize_(row.Nhom_PT) + '|' + maintenancePtScope_(row.Pham_Vi_PT) + '|' + maintenancePhaseSlot_(row.Phan_He);
      if (!cycleGroups[key]) cycleGroups[key] = [];
      cycleGroups[key].push(row);
    });
    Object.keys(cycleGroups).forEach(function(key) {
      const state = maintenanceHourlyCycleState_(cycleGroups[key]);
      (state ? state.rows : []).forEach(function(row) {
        const prospective = maintenanceFindBy_(prospectiveRows, 'Ma_CH_BD', row.Ma_CH_BD);
        if (prospective) prospective.Boi_So_Moc_Co_So = row.Boi_So_Moc_Co_So;
        const imported = importedById[maintenanceNormalize_(row.Ma_CH_BD)];
        if (imported) imported.rowData.Boi_So_Moc_Co_So = row.Boi_So_Moc_Co_So;
      });
    });
  } catch (error) {
    return { success: false, message: error.message };
  }
  try {
    return runSheetWriteTransaction_(function() {
      let created = 0;
      let updated = 0;
      let updatedPlans = 0;
      const equipmentMap = maintenanceEquipmentMap_();
      const planUpdates = maintenanceRows_(SHEET_NAMES.KH_BD_PT, true).map(function(plan) {
        const equipment = equipmentMap[maintenanceUpper_(plan.Ma_PT_Ref)];
        if (!equipment) return null;
        const oldState = maintenanceHourlyCycleState_(maintenanceConfigsForCycle_(plan, equipment, existingRows));
        const newState = maintenanceHourlyCycleState_(maintenanceConfigsForCycle_(plan, equipment, prospectiveRows));
        if (!oldState || !newState || maintenanceCycleStateSignature_(oldState) === maintenanceCycleStateSignature_(newState)) return null;
        const patch = maintenancePlanPatchForCycleChange_(plan, oldState, newState);
        return patch ? { id: maintenanceNormalize_(plan.Ma_KH_BD), patch: patch } : null;
      }).filter(Boolean);
      preparedRows.forEach(function(item) {
        if (item.existing) {
          const result = maintenanceUpdateRowStrict_(SHEET_NAMES.DM_CAP_BD, 'Ma_CH_BD', item.lookupId, item.rowData);
          if (!result.success) throw new Error(result.message || 'Không cập nhật được ' + item.id + '.');
          updated++;
        } else {
          maintenanceAppendRowStrict_(SHEET_NAMES.DM_CAP_BD, item.rowData);
          created++;
        }
        logAuditActionToSheet_(item.existing ? 'UPDATE' : 'CREATE', SHEET_NAMES.DM_CAP_BD, item.id,
          'Nhập cấu hình từ Excel bởi ' + manager.maNv + '; Trước=' + JSON.stringify(item.existing || {}) + '; Sau=' + JSON.stringify(item.rowData));
      });
      planUpdates.forEach(function(item) {
        const result = maintenanceUpdateRowStrict_(SHEET_NAMES.KH_BD_PT, 'Ma_KH_BD', item.id, item.patch);
        if (!result.success) throw new Error('Không cập nhật được kế hoạch ' + item.id + ' theo cấu hình nhập.');
        updatedPlans += 1;
      });
      if (planUpdates.length) logAuditActionToSheet_('UPDATE', SHEET_NAMES.KH_BD_PT, planUpdates.map(function(item) { return item.id; }).join(', '), 'Đồng bộ ngay theo cấu hình nhập Excel; không sửa NK_BD/LS_PHIEN_BD.');
      return { success: true, created: created, updated: updated, updatedPlans: updatedPlans, total: preparedRows.length, message: 'Đã nhập ' + preparedRows.length + ' cấu hình: thêm ' + created + ', cập nhật ' + updated + ', đồng bộ ' + updatedPlans + ' kế hoạch.' };
    });
  } catch (error) {
    return { success: false, message: error.message };
  }
}

function saveInitialMaintenancePlan(input) {
  const session = requireManagerSession_();
  const data = input || {};
  const maPt = maintenanceNormalize_(data.maPt);
  const phase = maintenancePhaseSlot_(data.phanHe);
  const cap = maintenanceCap_(data.capKeTiep);
  const step = Number(data.buocChuKyHienTai);
  const dueMeter = maintenanceNumber_(data.mocGioDenHan);
  const dueDate = maintenanceDate_(data.ngayDenHan);
  const status = maintenanceUpper_(data.trangThai || MAINTENANCE_STATUS.ACTIVE_PLAN);
  if (!maPt || !phase || !cap) return { success: false, message: 'Vui lòng chọn PT, Phân hệ và Cấp kế tiếp.' };
  if (phase !== 'CHUNG' && phase !== 'DONG_CO') return { success: false, message: 'Phân hệ phải là CHUNG, Cac co cau hoặc DONG_CO.' };
  if (!maintenanceValidCap_(cap)) return { success: false, message: 'Cấp kế tiếp phải có dạng A01–A99 hoặc T06.' };
  if (!Number.isFinite(step) || step < 0) return { success: false, message: 'Bước chu kỳ hiện tại phải từ 0 trở lên.' };
  if ([MAINTENANCE_STATUS.ACTIVE_PLAN, MAINTENANCE_STATUS.PAUSED_PLAN, MAINTENANCE_STATUS.STOPPED_PLAN].indexOf(status) === -1) {
    return { success: false, message: 'Trạng thái kế hoạch không hợp lệ.' };
  }
  const equipment = maintenanceAssertPtAccess_(session, maPt);
  if (maintenanceEngineWithCommon_(equipment) && phase === 'DONG_CO') {
    return { success: false, message: 'Xe nâng, xe nâng container và đầu kéo bảo dưỡng động cơ cùng kế hoạch CHUNG; không lập DONG_CO riêng.' };
  }
  const configs = maintenanceRows_(SHEET_NAMES.DM_CAP_BD, true);
  const config = maintenanceConfigForPlan_({ Phan_He: phase, Cap_Ke_Tiep: cap }, equipment, configs);
  if (!config) return { success: false, message: 'Chưa có cấu hình đang dùng cho Nhóm PT/Phân hệ/Cấp đã chọn.' };
  try { const state=maintenanceCycleState_(maintenanceConfigsForCycle_({Phan_He:phase},equipment,configs)),pos=maintenanceNextCyclePosition_(step,maintenanceCycleLength_(state)); const expected=state.type==='THANG'?state.rows[pos-1].Cap_BD:maintenanceCycleCapAtPosition_(state,pos); if(expected!==cap)throw new Error('Bước BD cuối không khớp cấp kế tiếp.'); } catch(error){return {success:false,message:error.message};}
  if (maintenanceUpper_(config.Loai_Chu_Ky) === 'GIO' && dueMeter == null) return { success: false, message: 'Chu kỳ giờ cần Mốc giờ đến hạn.' };
  if (maintenanceUpper_(config.Loai_Chu_Ky) === 'THANG' && !dueDate) return { success: false, message: 'Chu kỳ tháng cần Ngày đến hạn.' };
  try {
    return runSheetWriteTransaction_(function() {
      const id = maintenancePlanId_(maPt, phase);
      const rows = maintenanceRows_(SHEET_NAMES.KH_BD_PT, true);
      const existing = maintenanceFindBy_(rows, 'Ma_KH_BD', id);
      const activeRecord = maintenanceRows_(SHEET_NAMES.NK_BD, true).some(function(row) {
        const recordStatus = maintenanceUpper_(row.Trang_Thai);
        return maintenanceNormalize_(row.Ma_KH_BD_Ref) === id && (recordStatus === MAINTENANCE_STATUS.IN_PROGRESS || recordStatus === MAINTENANCE_STATUS.PAUSED);
      });
      if (activeRecord) throw new Error('Không thể đổi mốc/cấp ban đầu khi PT còn một lần bảo dưỡng chưa hoàn thành.');
      const rowData = {
        Ma_KH_BD: id,
        Ma_PT_Ref: maPt,
        Phan_He: maintenanceStoredPhase_(data.phanHe),
        Buoc_Chu_Ky_Hien_Tai: step,
        Cap_Ke_Tiep: cap,
        Moc_Gio_Den_Han: maintenanceUpper_(config.Loai_Chu_Ky) === 'GIO' ? dueMeter : '',
        Ngay_Den_Han: maintenanceUpper_(config.Loai_Chu_Ky) === 'THANG' ? dueDate : '',
        Trang_Thai: status
      };
      if (existing) {
        const updated = maintenanceUpdateRowStrict_(SHEET_NAMES.KH_BD_PT, 'Ma_KH_BD', id, rowData);
        if (!updated.success) throw new Error(updated.message || 'Không cập nhật được kế hoạch.');
      } else maintenanceAppendRowStrict_(SHEET_NAMES.KH_BD_PT, rowData);
      logAuditActionToSheet_(existing ? 'UPDATE' : 'CREATE', SHEET_NAMES.KH_BD_PT, id, 'Trước=' + JSON.stringify(existing || {}) + '; Sau=' + JSON.stringify(rowData));
      return { success: true, message: existing ? 'Đã cập nhật mốc và cấp bảo dưỡng ban đầu.' : 'Đã thiết lập mốc và cấp bảo dưỡng ban đầu.', id: id };
    });
  } catch (error) {
    return { success: false, message: error.message };
  }
}

function importInitialMaintenancePlans(inputRows) {
  const manager = requireManagerSession_();
  const rows = Array.isArray(inputRows) ? inputRows : [];
  if (rows.length === 0) return { success: false, message: 'File không có dòng dữ liệu để nhập.' };
  if (rows.length > 2000) return { success: false, message: 'Mỗi lần chỉ nhập tối đa 2.000 dòng.' };

  const equipmentMap = maintenanceEquipmentMap_();
  const configs = maintenanceRows_(SHEET_NAMES.DM_CAP_BD, true);
  const existingPlans = maintenanceRows_(SHEET_NAMES.KH_BD_PT, true);
  const activePlanIds = new Set(maintenanceRows_(SHEET_NAMES.NK_BD, true).filter(function(record) {
    const status = maintenanceUpper_(record.Trang_Thai);
    return status === MAINTENANCE_STATUS.IN_PROGRESS || status === MAINTENANCE_STATUS.PAUSED;
  }).map(function(record) {
    return maintenanceNormalize_(record.Ma_KH_BD_Ref);
  }));
  const seenIds = new Set();
  const errors = [];
  const prepared = [];

  rows.forEach(function(source, index) {
    const line = index + 2;
    const maPt = maintenanceUpper_(source && source.maPt);
    const phase = maintenancePhaseSlot_(source && source.phanHe);
    let cap = maintenanceCap_(source && source.capKeTiep);
    let step = parseInt(source && source.buocChuKyHienTai, 10);
    let dueMeter = maintenanceNumber_(source && source.mocGioDenHan);
    let dueDate = maintenanceDate_(source && source.ngayDenHan);
    const status = maintenanceUpper_((source && source.trangThai) || MAINTENANCE_STATUS.ACTIVE_PLAN);
    const equipment = equipmentMap[maintenanceUpper_(maPt)];
    const validPhase = phase === 'CHUNG' || phase === 'DONG_CO';
    let cycleState = null;
    if (equipment && validPhase) {
      try {
        cycleState = maintenanceCycleState_(maintenanceConfigsForCycle_({ Phan_He: phase }, equipment, configs));
      } catch (error) {
        cycleState = null;
      }
    }
    const hasDynamicBusinessCounts = source && source.completedCounts && typeof source.completedCounts === 'object' && Object.keys(source.completedCounts).some(function(key) {
      return source.completedCounts[key] !== '' && source.completedCounts[key] != null;
    });
    const hasBusinessCounts = hasDynamicBusinessCounts || ['soLanA03', 'soLanA10', 'soLanA15', 'soLanA20', 'soLanA45'].some(function(key) {
      return source && source[key] !== '' && source[key] != null;
    });
    if (cycleState && hasBusinessCounts) {
      try {
        step = maintenanceCompletedStepFromCount_(maintenanceCompletedCountFromInput_(source), maintenanceCycleLength_(cycleState));
        cap = maintenanceCycleCapAtPosition_(cycleState, maintenanceNextCyclePosition_(step, maintenanceCycleLength_(cycleState)));
      } catch (error) {
        step = NaN;
      }
    }
    if (cycleState && cycleState.type === 'GIO' && dueMeter == null) {
      const basisMeter = maintenanceNumber_(source && source.chiSoCoSo);
      if (basisMeter != null) dueMeter = basisMeter + cycleState.baseValue;
    }
    if (cycleState && cycleState.type === 'THANG' && !dueDate) {
      dueDate = maintenanceAddMonths_(source && source.ngayCoSo, maintenanceMonthStepInterval_(cycleState,step % cycleState.rows.length));
    }
    const validCap = maintenanceValidCap_(cap);
    const id = maPt && validPhase ? maintenancePlanId_(maPt, phase) : '';
    const rowErrors = [];

    if (!maPt) rowErrors.push('thiếu Mã PT');
    else if (!equipment) rowErrors.push('Mã PT không có trong DM_PT');
    else if (!isEquipmentAssignable_(equipment)) rowErrors.push('PT đã Thanh lý/Chuyển đơn vị');
    if (equipment && maintenanceEngineWithCommon_(equipment) && phase === 'DONG_CO') rowErrors.push('động cơ bảo dưỡng cùng CHUNG, không lập DONG_CO riêng');
    if (!phase) rowErrors.push('thiếu Phân hệ');
    else if (!validPhase) rowErrors.push('Phân hệ phải là CHUNG, Cac co cau hoặc DONG_CO');
    if (!cap) rowErrors.push('thiếu Cấp kế tiếp');
    else if (!validCap) rowErrors.push('Cấp kế tiếp không hợp lệ');
    if (!Number.isInteger(step) || step < 0) rowErrors.push('Bước BD cuối phải là số nguyên từ 0 đến N');
    if(cycleState&&Number.isInteger(step)){const n=maintenanceCycleLength_(cycleState);if(step>n)rowErrors.push('Bước BD cuối vượt số bước chu kỳ');else{const pos=step%n+1,expected=cycleState.type==='THANG'?cycleState.rows[pos-1].Cap_BD:maintenanceCycleCapAtPosition_(cycleState,pos);if(cap!==expected)rowErrors.push('Bước BD cuối không khớp cấp kế tiếp');}}
    if ([MAINTENANCE_STATUS.ACTIVE_PLAN, MAINTENANCE_STATUS.PAUSED_PLAN, MAINTENANCE_STATUS.STOPPED_PLAN].indexOf(status) === -1) rowErrors.push('Trạng thái không hợp lệ');
    if (id && seenIds.has(id)) rowErrors.push('trùng Mã PT/Phân hệ trong file');
    if (id && activePlanIds.has(id)) rowErrors.push('đang có lần bảo dưỡng chưa hoàn thành');

    const config = cycleState && cap ? maintenanceCycleConfigByCap_(cycleState, cap) : null;
    if (equipment && phase && cap && !config) rowErrors.push('chưa có cấu hình đang dùng cho Nhóm PT/Phân hệ/Cấp');
    if (config && maintenanceUpper_(config.Loai_Chu_Ky) === 'GIO' && dueMeter == null) rowErrors.push('chu kỳ giờ thiếu Mốc giờ đến hạn');
    if (config && maintenanceUpper_(config.Loai_Chu_Ky) === 'THANG' && !dueDate) rowErrors.push('chu kỳ tháng thiếu Ngày đến hạn');

    if (rowErrors.length > 0) {
      errors.push({ row: line, maPt: maPt, message: rowErrors.join('; ') });
      return;
    }
    seenIds.add(id);
    prepared.push({
      id: id,
      existing: maintenanceFindBy_(existingPlans, 'Ma_KH_BD', id),
      rowData: {
        Ma_KH_BD: id,
        Ma_PT_Ref: maPt,
        Phan_He: maintenanceStoredPhase_(source.phanHe),
        Buoc_Chu_Ky_Hien_Tai: step,
        Cap_Ke_Tiep: cap,
        Moc_Gio_Den_Han: maintenanceUpper_(config.Loai_Chu_Ky) === 'GIO' ? dueMeter : '',
        Ngay_Den_Han: maintenanceUpper_(config.Loai_Chu_Ky) === 'THANG' ? dueDate : '',
        Trang_Thai: status
      }
    });
  });

  if (errors.length > 0) {
    return {
      success: false,
      message: 'File có ' + errors.length + ' dòng chưa hợp lệ. Chưa ghi dữ liệu.',
      errors: errors.slice(0, 50)
    };
  }

  try {
    return runSheetWriteTransaction_(function() {
      let created = 0;
      let updated = 0;
      prepared.forEach(function(item) {
        if (item.existing) {
          const result = maintenanceUpdateRowStrict_(SHEET_NAMES.KH_BD_PT, 'Ma_KH_BD', item.id, item.rowData);
          if (!result.success) throw new Error(result.message || 'Không cập nhật được ' + item.id + '.');
          updated++;
        } else {
          maintenanceAppendRowStrict_(SHEET_NAMES.KH_BD_PT, item.rowData);
          created++;
        }
        logAuditActionToSheet_(item.existing ? 'UPDATE' : 'CREATE', SHEET_NAMES.KH_BD_PT, item.id,
          'Nhập mốc ban đầu từ Excel bởi ' + manager.maNv + '; Trước=' + JSON.stringify(item.existing || {}) + '; Sau=' + JSON.stringify(item.rowData));
      });
      return {
        success: true,
        created: created,
        updated: updated,
        total: prepared.length,
        message: 'Đã nhập ' + prepared.length + ' kế hoạch: thêm ' + created + ', cập nhật ' + updated + '.'
      };
    });
  } catch (error) {
    return { success: false, message: error.message };
  }
}

function setInitialMaintenancePlanStatus(maKhBd, status) {
  requireManagerSession_();
  const id = maintenanceNormalize_(maKhBd);
  const nextStatus = maintenanceUpper_(status);
  if ([MAINTENANCE_STATUS.ACTIVE_PLAN, MAINTENANCE_STATUS.PAUSED_PLAN, MAINTENANCE_STATUS.STOPPED_PLAN].indexOf(nextStatus) === -1) {
    return { success: false, message: 'Trạng thái kế hoạch không hợp lệ.' };
  }
  try {
    return runSheetWriteTransaction_(function() {
      const existing = maintenanceFindBy_(maintenanceRows_(SHEET_NAMES.KH_BD_PT, true), 'Ma_KH_BD', id);
      if (!existing) throw new Error('Không tìm thấy kế hoạch ' + id + '.');
      if (maintenanceIsPostOverhaulPlan_(existing)) throw new Error('Kế hoạch sau đại tu chỉ được đóng qua lần bảo dưỡng tương ứng.');
      if (nextStatus === MAINTENANCE_STATUS.ACTIVE_PLAN) {
        const pt = maintenanceEquipmentMap_()[maintenanceUpper_(existing.Ma_PT_Ref)];
        if (!pt || !isEquipmentAssignable_(pt)) throw new Error('PT không còn trong danh mục đang quản lý.');
        const phase = maintenancePhaseSlot_(existing.Phan_He);
        if (phase === 'DONG_CO' && maintenanceEngineWithCommon_(pt)) throw new Error('Động cơ đã BD cùng các cơ cấu; không mở lại kế hoạch động cơ riêng.');
        const configs = maintenanceConfigsForCycle_(existing, pt, maintenanceRows_(SHEET_NAMES.DM_CAP_BD, true));
        if (!configs.length || !maintenanceConfigForPlan_(existing, pt, configs)) throw new Error('Quy trình hiện hành không còn cấp kế tiếp của kế hoạch. Hãy điều chỉnh quy trình và xác nhận lại mốc.');
        const state = maintenanceCycleState_(configs), position = maintenanceNextCyclePosition_(existing.Buoc_Chu_Ky_Hien_Tai, maintenanceCycleLength_(state));
        const nextCap = state.type === 'THANG' ? state.rows[position - 1].Cap_BD : maintenanceCycleCapAtPosition_(state, position);
        if (maintenanceCap_(nextCap) !== maintenanceCap_(existing.Cap_Ke_Tiep)) throw new Error('Bước BD và cấp kế tiếp không khớp quy trình hiện hành. Hãy xác nhận lại kế hoạch.');
        if (phase === 'DONG_CO' && maintenanceRows_(SHEET_NAMES.LS_DAI_TU_DC, true).some(function(row) { return maintenanceNormalize_(row.Ma_PT_Ref) === maintenanceNormalize_(existing.Ma_PT_Ref) && !maintenanceDate_(row.Ngay_Gio_Huy) && !maintenanceDate_(row.Ngay_Gio_HT_Dai_Tu); })) throw new Error('Động cơ đang đại tu; hoàn tất luồng đại tu trước khi mở khóa kế hoạch.');
      }
      const hasOpenRecord = maintenanceRows_(SHEET_NAMES.NK_BD, true).some(function(row) {
        const recordStatus = maintenanceUpper_(row.Trang_Thai);
        return maintenanceNormalize_(row.Ma_KH_BD_Ref) === id &&
          (recordStatus === MAINTENANCE_STATUS.IN_PROGRESS || recordStatus === MAINTENANCE_STATUS.PAUSED);
      });
      if (hasOpenRecord && nextStatus !== MAINTENANCE_STATUS.ACTIVE_PLAN) throw new Error('Không thể tạm khóa/ngừng theo dõi khi còn lần bảo dưỡng chưa hoàn thành.');
      const result = maintenanceUpdateRowStrict_(SHEET_NAMES.KH_BD_PT, 'Ma_KH_BD', id, { Trang_Thai: nextStatus });
      if (!result.success) throw new Error(result.message || 'Không cập nhật được trạng thái kế hoạch.');
      logAuditActionToSheet_('UPDATE', SHEET_NAMES.KH_BD_PT, id, 'Trạng thái: ' + maintenanceNormalize_(existing.Trang_Thai) + ' -> ' + nextStatus);
      const labels = {};
      labels[MAINTENANCE_STATUS.ACTIVE_PLAN] = 'Đang theo dõi';
      labels[MAINTENANCE_STATUS.PAUSED_PLAN] = 'Tạm khóa';
      labels[MAINTENANCE_STATUS.STOPPED_PLAN] = 'Ngừng theo dõi';
      return { success: true, message: 'Đã chuyển ' + id + ' sang ' + labels[nextStatus] + '.' };
    });
  } catch (error) {
    return { success: false, message: error.message };
  }
}

function deleteInitialMaintenancePlan(maKhBd) {
  requireManagerSession_();
  const id = maintenanceNormalize_(maKhBd);
  if (!id) return { success: false, message: 'Thiếu Mã kế hoạch bảo dưỡng.' };
  try {
    return runSheetWriteTransaction_(function() {
      const existing = maintenanceFindBy_(maintenanceRows_(SHEET_NAMES.KH_BD_PT, true), 'Ma_KH_BD', id);
      if (!existing) throw new Error('Không tìm thấy kế hoạch ' + id + '.');
      if (maintenanceIsPostOverhaulPlan_(existing)) throw new Error('Không được xóa kế hoạch sau đại tu đang chờ bảo dưỡng.');
      const hasHistory = maintenanceHistoryRows_(SHEET_NAMES.NK_BD, true).some(function(row) {
        return maintenanceNormalize_(row.Ma_KH_BD_Ref) === id;
      });
      if (hasHistory) throw new Error('Kế hoạch ' + id + ' đã phát sinh nhật ký bảo dưỡng; chỉ được Tạm khóa hoặc Ngừng theo dõi.');
      const result = maintenanceDeleteRowStrict_(SHEET_NAMES.KH_BD_PT, 'Ma_KH_BD', id);
      if (!result.success) throw new Error(result.message || 'Không xóa được kế hoạch.');
      logAuditActionToSheet_('DELETE', SHEET_NAMES.KH_BD_PT, id, 'Xóa kế hoạch chưa phát sinh NK_BD: ' + JSON.stringify(existing));
      return { success: true, message: 'Đã xóa kế hoạch ' + id + '.' };
    });
  } catch (error) {
    return { success: false, message: error.message };
  }
}

// Chỉ đọc sau khi giao dịch đã hoàn tất; lỗi tải không đổi kết quả đã ghi.
function maintenanceSessionResultWithPlan_(result,input) {
  if(!result||result.success!==true)return result;
  try {
    const read=()=>getMaintenancePlanData(false,input&&input.tempMaPt);
    result.planData=typeof operationPerformanceStage_==='function'?operationPerformanceStage_('postSaveRefreshMs',read):read();
  } catch(refreshError) { result.planRefreshFailed=true; }
  return result;
}

function startMaintenanceSession(input) {
  const invoke=()=>maintenanceSessionResultWithPlan_(startMaintenanceSessionMeasuredImpl_(input),input);
  return typeof withOperationPerformance_==='function'?withOperationPerformance_(invoke):invoke();
}

function startMaintenanceSessionMeasuredImpl_(input) {
  const session = requireAuthenticatedSession_([ROLE_MANAGER, ROLE_OPERATOR]);
  const data = input || {};
  const maKhBd = maintenanceNormalize_(data.maKhBd);
  const startAt = maintenanceDate_(data.ngayGioBd);
  const meterStart = maintenanceNumber_(data.chiSoGioBd);
  const endType = maintenanceUpper_(data.loaiKetThucPhien);
  const endAt = endType ? maintenanceDate_(data.ngayGioKt) : null;
  const meterEnd = endType ? maintenanceNumber_(data.chiSoGioKt) : null;
  if (!maKhBd || !startAt) return { success: false, message: 'Thiếu kế hoạch hoặc thời điểm bắt đầu phiên.' };
  if (startAt.getTime() > Date.now()) return { success: false, message: 'Thời điểm bắt đầu không được nằm trong tương lai.' };
  if (meterStart == null) return { success: false, message: 'Vui lòng nhập chỉ số giờ tại lúc bắt đầu phiên.' };
  if (endType && MAINTENANCE_END_TYPES.indexOf(endType) === -1) return { success: false, message: 'Loại kết thúc phiên không hợp lệ.' };
  if (endType && (!endAt || meterEnd == null)) return { success: false, message: 'Vui lòng nhập đủ thời điểm và chỉ số kết thúc.' };
  if (endAt && endAt.getTime() > Date.now()) return { success: false, field: 'ngayGioKt', message: 'Thời điểm kết thúc không được nằm trong tương lai.' };
  if (endAt && endAt.getTime() <= startAt.getTime()) return { success: false, field: 'ngayGioKt', message: 'Thời điểm kết thúc phải sau thời điểm bắt đầu.' };
  if (endAt && endAt.getTime() - startAt.getTime() < 60000) return { success: false, field: 'ngayGioKt', message: 'Một phiên bảo dưỡng phải kéo dài ít nhất 1 phút.' };
  if (endType && Math.abs(meterEnd - meterStart) > 0.000001) return { success: false, field: 'chiSoGioKt', message: 'Chỉ số giờ bắt đầu và kết thúc phải bằng nhau trong cùng một phiên.' };
  try {
    return runSheetWriteTransaction_(function() {
      const plans = maintenanceRows_(SHEET_NAMES.KH_BD_PT, true);
      const plan = maintenanceFindBy_(plans, 'Ma_KH_BD', maKhBd);
      if (!plan || maintenanceUpper_(plan.Trang_Thai) !== MAINTENANCE_STATUS.ACTIVE_PLAN) throw new Error('Kế hoạch không tồn tại hoặc không ở trạng thái đang theo dõi.');
      const maPt = maintenanceNormalize_(plan.Ma_PT_Ref);
      const equipment = maintenanceAssertPtAccess_(session, maPt, data.tempMaPt);
      if (maintenanceEngineWithCommon_(equipment) && maintenancePhaseSlot_(plan.Phan_He) === 'DONG_CO' && !maintenanceIsPostOverhaulPlan_(plan)) {
        throw new Error('Nhóm PT này bảo dưỡng động cơ cùng CHUNG; không mở phiên từ kế hoạch DONG_CO riêng.');
      }
      const pendingOverhaul = maintenanceIsPostOverhaulPlan_(plan)
        ? maintenanceFindBy_(maintenanceHistoryRows_(SHEET_NAMES.LS_DAI_TU_DC, true), 'Ma_Dai_Tu', maintenancePostOverhaulId_(plan)) : null;
      if (maintenanceIsPostOverhaulPlan_(plan) && (!pendingOverhaul || maintenanceOverhaulStatus_(pendingOverhaul, maintenanceRows_(SHEET_NAMES.NK_BD, true)) === 'DA_HUY')) {
        throw new Error('Không tìm thấy đợt đại tu hợp lệ cho kế hoạch đặc biệt.');
      }
      const allConfigs = maintenanceIsPostOverhaulPlan_(plan) ? [] : maintenanceRows_(SHEET_NAMES.DM_CAP_BD, true);
      const configsForPlan = maintenanceIsPostOverhaulPlan_(plan) ? [] : maintenanceConfigsForCycle_(plan, equipment, allConfigs);
      if (!maintenanceIsPostOverhaulPlan_(plan) && typeof maintenanceCharacteristicCurrent_ === 'function' &&
          maintenanceCharacteristicCurrent_(maPt) && typeof maintenanceCharacteristicGradeScope_ === 'function' &&
          !maintenanceCharacteristicGradeScope_(maPt, plan.Phan_He, plan.Cap_Ke_Tiep)) {
        throw new Error('Cấp ' + maintenanceCap_(plan.Cap_Ke_Tiep) + ' chưa xác nhận phạm vi công việc trong đặc tính PT. Hãy duyệt phiên bản đặc tính mới trước khi bắt đầu BD.');
      }
      const cycleType = configsForPlan.length ? maintenanceUpper_(configsForPlan[0].Loai_Chu_Ky) : '';
      if (cycleType === 'THANG' && !pendingOverhaul && !maintenanceDate_(plan.Ngay_Den_Han)) {
        const dueError = new Error('Kế hoạch theo thời gian chưa có Ngày đến hạn. Hãy cập nhật mốc kế hoạch trước khi bắt đầu bảo dưỡng.');
        dueError.field = 'ngayDenHan';
        throw dueError;
      }
      if (cycleType === 'GIO' || maintenanceIsPostOverhaulPlan_(plan)) {
        const plannedMeter = maintenanceNumber_(plan.Moc_Gio_Den_Han);
        if (plannedMeter != null && plannedMeter > 0) {
          const deviationRatio = Math.abs(meterStart - plannedMeter) / plannedMeter;
          if (deviationRatio > 0.5 && data.xacNhanLechMocKeHoach !== true) {
            return {
              success: false,
              requiresPlannedMeterConfirmation: true,
              field: 'chiSoGioBd',
              plannedMeter: plannedMeter,
              enteredMeter: meterStart,
              deviationPercent: Math.round(deviationRatio * 1000) / 10,
              message: 'Chỉ số giờ bắt đầu lệch quá 50% so với Mốc giờ đến hạn kế hoạch. Hãy xác nhận giá trị vừa nhập là đúng.'
            };
          }
        }
      }
      const records = maintenanceRows_(SHEET_NAMES.NK_BD, true);
      const maintenanceSessions = maintenanceRows_(SHEET_NAMES.LS_PHIEN_BD, true);
      const openMap = buildOpenMaintenanceMapByMaPt_(records, maintenanceSessions);
      if (openMap[maPt]) throw new Error('PT ' + maPt + ' đang có một phiên bảo dưỡng chưa kết thúc.');
      const combinedCommon = endType === 'HOAN_THANH_CAP_BD'
        ? maintenancePrepareCommonCombination_(plan, equipment, data, meterEnd, records) : null;
      let record = records.find(function(row) {
        return maintenanceNormalize_(row.Ma_KH_BD_Ref) === maKhBd && maintenanceUpper_(row.Trang_Thai) === MAINTENANCE_STATUS.PAUSED;
      }) || null;
      let recordId;
      let resumed = false;
      if (record) {
        recordId = maintenanceNormalize_(record.Ma_NK_BD);
        resumed = true;
        const completedSessions = maintenanceSessions.filter(function(row) {
          return !maintenanceSessionCancelled_(row) && maintenanceNormalize_(row.Ma_NK_BD_Ref) === recordId && maintenanceDate_(row.Ngay_Gio_KT);
        }).sort(function(a, b) {
          return maintenanceDate_(a.Ngay_Gio_KT) - maintenanceDate_(b.Ngay_Gio_KT);
        });
        const previous = completedSessions.length ? completedSessions[completedSessions.length - 1] : null;
        if (previous) {
          const previousMeter = maintenanceNumber_(previous.CS_Gio_KT);
          const previousEnd = maintenanceDate_(previous.Ngay_Gio_KT);
          if (previousEnd && startAt.getTime() < previousEnd.getTime()) {
            const overlapError = new Error('Thời điểm bắt đầu phiên mới không được trước thời điểm kết thúc phiên trước.');
            overlapError.field = 'ngayGioBd';
            throw overlapError;
          }
          if (previousMeter != null && meterStart < previousMeter) {
            const translated = maintenanceTranslateMeterAcrossReplacements_(maPt, previousMeter, previousEnd, startAt, null, plan.Phan_He);
            if (!translated.events.length) {
              throw new Error('Chỉ số giờ bắt đầu phiên mới nhỏ hơn phiên trước. Hãy kiểm tra nhập sai hoặc ghi nhận thay đồng hồ trong LS_GIO_HD trước khi tiếp tục.');
            }
            if (meterStart < translated.value) {
              throw new Error('Chỉ số phiên mới nhỏ hơn mốc quy đổi sau thay đồng hồ (' + translated.value + '). Hãy kiểm tra lại LS_GIO_HD hoặc chỉ số đã nhập.');
            }
            if (data.xacNhanThayDongHo !== true) {
              return {
                success: false,
                requiresMeterReplacementConfirmation: true,
                message: 'Phát hiện chỉ số phiên mới nhỏ hơn phiên trước và có ' + translated.events.length + ' lần thay đồng hồ trong LS_GIO_HD. Hãy xác nhận thông tin trước khi lưu.',
                replacements: translated.events.map(function(event) {
                  return { id: event.id, at: maintenanceIso_(event.at), oldMeter: event.oldMeter, newMeter: event.newMeter };
                })
              };
            }
          }
        }
      } else {
        recordId = maintenanceGenerateDailyId_(SHEET_NAMES.NK_BD, 'Ma_NK_BD', 'BD', startAt, 2, records);
        record = {
          Ma_NK_BD: recordId,
          Ma_KH_BD_Ref: maKhBd,
          Ma_PT_Ref: maPt,
          Phan_He: maintenanceStoredPhase_(plan.Phan_He),
          Cap_BD: maintenanceCap_(plan.Cap_Ke_Tiep),
          Moc_Gio_Den_Han_KH: plan.Moc_Gio_Den_Han || '',
          Ngay_Den_Han_KH: plan.Ngay_Den_Han || '',
          Ma_Dai_Tu_Ref: pendingOverhaul ? maintenanceNormalize_(pendingOverhaul.Ma_Dai_Tu) : '',
          Ly_Do_Qua_Han: '',
          Trang_Thai: MAINTENANCE_STATUS.IN_PROGRESS
        };
        maintenanceAppendRowStrict_(SHEET_NAMES.NK_BD, record);
      }
      const sessionId = maintenanceSessionId_(recordId, maintenanceSessions);
      const sessionRow = {
        Ma_Phien_BD: sessionId,
        Ma_NK_BD_Ref: recordId,
        Ngay_Gio_BD: startAt,
        CS_Gio_BD: meterStart,
        Ngay_Gio_KT: endAt || '',
        CS_Gio_KT: endType ? meterEnd : '',
        Loai_KT_Phien: endType || '',
        Ma_NV_BD: session.maNv,
        Ma_NV_KT: endType ? session.maNv : '',
        Ghi_Chu: maintenanceSessionNote_(data.ghiChu, endType === 'HOAN_THANH_CAP_BD' && !maintenanceIsPostOverhaulPlan_(plan)
          ? JSON.stringify(maintenancePlanPosition_(plan)) : '')
      };
      maintenanceAppendRowStrict_(SHEET_NAMES.LS_PHIEN_BD, sessionRow);
      let recordStatus = MAINTENANCE_STATUS.IN_PROGRESS;
      let nextPlan = null;
      if (endType === 'HOAN_THANH_CAP_BD') {
        const allSessions = maintenanceSessions.concat([sessionRow]);
        const firstSessionBase = maintenanceFirstSessionBase_(allSessions, recordId);
        if (!firstSessionBase || firstSessionBase.meter == null || !firstSessionBase.at) throw new Error('Không tìm thấy chỉ số giờ bắt đầu phiên 1 để đặt mốc bảo dưỡng kế tiếp.');
        const convertedBase = maintenanceTranslateMeterAcrossReplacements_(maPt, firstSessionBase.meter, firstSessionBase.at, endAt, null, plan.Phan_He);
        if (maintenanceIsPostOverhaulPlan_(plan)) {
          nextPlan = maintenanceCompletePostOverhaul_(plan, equipment, meterEnd, endAt);
          maintenanceSaveCommonCombination_(combinedCommon, sessionRow, session.maNv);
        } else {
          nextPlan = maintenanceNormalize_(record.Ma_Dai_Tu_Ref)
            ? maintenanceLegacyOverhaulNextPlan_(plan, equipment, convertedBase.value, endAt)
            : calculateNextMaintenancePlan_(plan, equipment, allConfigs, convertedBase.value, endAt);
          const updatedPlan = maintenanceUpdateRowStrict_(SHEET_NAMES.KH_BD_PT, 'Ma_KH_BD', plan.Ma_KH_BD, nextPlan, plans);
          if (!updatedPlan.success) throw new Error('Không cập nhật được cấp/mốc kế tiếp.');
        }
        recordStatus = MAINTENANCE_STATUS.COMPLETED;
      } else if (endType === 'TAM_DUNG_KHAI_THAC') {
        recordStatus = MAINTENANCE_STATUS.PAUSED;
      }
      const updateRecord = maintenanceUpdateRowStrict_(SHEET_NAMES.NK_BD, 'Ma_NK_BD', recordId, { Trang_Thai: recordStatus }, resumed ? records : null);
      if (!updateRecord.success) throw new Error('Không chuyển được trạng thái lần bảo dưỡng.');
      if (recordStatus === MAINTENANCE_STATUS.IN_PROGRESS) maintenanceSetEquipmentRepairing_(maPt);
      else maintenanceRestoreEquipmentIfIdle_(maPt);
      const hasRepair = maintenanceHasOpenRepair_(maPt);
      logAuditActionToSheet_(resumed ? 'UPDATE' : 'CREATE', SHEET_NAMES.NK_BD, recordId, (resumed ? 'Tiếp tục' : 'Bắt đầu') + ' bảo dưỡng PT ' + maPt + ', phiên ' + sessionId + ', chỉ số ' + meterStart + (endType ? ', kết thúc=' + endType : '') + '.');
      return {
        success: true,
        message: endType === 'HOAN_THANH_CAP_BD'
          ? 'Đã ghi nhận bắt đầu, hoàn thành bảo dưỡng và chuyển sang mốc kế tiếp.'
          : (endType === 'TAM_DUNG_KHAI_THAC'
            ? 'Đã ghi nhận phiên bảo dưỡng và tạm dừng để đưa PT ra khai thác.'
            : (resumed ? 'Đã ghi nhận tiếp tục bảo dưỡng.' : 'Đã ghi nhận bắt đầu bảo dưỡng.')),
        maNkBd: recordId,
        maPhienBd: sessionId,
        warning: hasRepair && recordStatus === MAINTENANCE_STATUS.IN_PROGRESS ? 'PT đồng thời có phiếu sửa chữa đang mở; Dashboard sẽ ưu tiên tính vào Đang sửa chữa.' : '',
        nextPlan: nextPlan
      };
    });
  } catch (error) {
    return { success: false, field: error && error.field ? error.field : '', message: error.message };
  }
}

function endMaintenanceSession(input) {
  const invoke=()=>maintenanceSessionResultWithPlan_(endMaintenanceSessionMeasuredImpl_(input),input);
  return typeof withOperationPerformance_==='function'?withOperationPerformance_(invoke):invoke();
}

function endMaintenanceSessionMeasuredImpl_(input) {
  const data = input || {};
  const confirmPaused = data.xacNhanHoanThanhPhienDaTamDung === true;
  const userSession = confirmPaused ? requireManagerSession_() : requireAuthenticatedSession_([ROLE_MANAGER, ROLE_OPERATOR]);
  const sessionId = maintenanceNormalize_(data.maPhienBd);
  const endAt = maintenanceDate_(data.ngayGioKt);
  const meterEnd = maintenanceNumber_(data.chiSoGioKt);
  const endType = maintenanceUpper_(data.loaiKetThucPhien);
  if (!sessionId || !endAt || meterEnd == null) return { success: false, message: 'Thiếu phiên, thời điểm hoặc chỉ số kết thúc.' };
  if (MAINTENANCE_END_TYPES.indexOf(endType) === -1) return { success: false, message: 'Loại kết thúc phiên không hợp lệ.' };
  if (confirmPaused && (endType !== 'HOAN_THANH_CAP_BD' || data.gopBdChung === true)) {
    return { success: false, message: 'Xác nhận chỉ áp dụng cho kỳ đang tạm dừng đã hoàn thành tại phiên cuối.' };
  }
  if (endAt.getTime() > Date.now()) return { success: false, message: 'Thời điểm kết thúc không được nằm trong tương lai.' };
  try {
    return runSheetWriteTransaction_(function() {
      const maintenanceSessions = maintenanceRows_(SHEET_NAMES.LS_PHIEN_BD, true);
      const currentSession = maintenanceFindBy_(maintenanceSessions, 'Ma_Phien_BD', sessionId);
      if (!currentSession || maintenanceSessionCancelled_(currentSession) || (!confirmPaused && currentSession.Ngay_Gio_KT)) throw new Error('Phiên không tồn tại, đã hủy hoặc đã kết thúc.');
      const startAt = maintenanceDate_(currentSession.Ngay_Gio_BD);
      if (!startAt || endAt.getTime() <= startAt.getTime()) throw new Error('Thời điểm kết thúc phải sau thời điểm bắt đầu phiên.');
      if (endAt.getTime() - startAt.getTime() < 60000) throw new Error('Một phiên bảo dưỡng phải kéo dài ít nhất 1 phút.');
      const recordId = maintenanceNormalize_(currentSession.Ma_NK_BD_Ref);
      const records = maintenanceRows_(SHEET_NAMES.NK_BD, true);
      const record = maintenanceFindBy_(records, 'Ma_NK_BD', recordId);
      const requiredStatus = confirmPaused ? MAINTENANCE_STATUS.PAUSED : MAINTENANCE_STATUS.IN_PROGRESS;
      if (!record || maintenanceUpper_(record.Trang_Thai) !== requiredStatus) {
        throw new Error(confirmPaused ? 'Kỳ bảo dưỡng không còn tạm dừng. Hãy cập nhật danh sách.' : 'Lần bảo dưỡng không còn ở trạng thái đang thực hiện.');
      }
      if (confirmPaused) {
        const own = maintenanceSessions.filter(row => maintenanceNormalize_(row.Ma_NK_BD_Ref) === recordId);
        const lastPaused = maintenanceLastPausedSession_(own);
        if (lastPaused !== currentSession || maintenanceDate_(currentSession.Ngay_Gio_KT).getTime() !== endAt.getTime() ||
            maintenanceNumber_(currentSession.CS_Gio_KT) !== meterEnd) {
          throw new Error('Phiên cuối hoặc mốc kết thúc đã thay đổi. Hãy cập nhật danh sách và kiểm tra lại.');
        }
        const otherRecords = records.filter(row => maintenanceNormalize_(row.Ma_NK_BD) !== recordId &&
          maintenanceNormalize_(row.Ma_KH_BD_Ref) === maintenanceNormalize_(record.Ma_KH_BD_Ref));
        const completedIds = new Set(otherRecords.filter(row => maintenanceUpper_(row.Trang_Thai) === MAINTENANCE_STATUS.COMPLETED)
          .map(row => maintenanceNormalize_(row.Ma_NK_BD)));
        const hasOtherActive = otherRecords.some(row => [MAINTENANCE_STATUS.PAUSED, MAINTENANCE_STATUS.IN_PROGRESS].includes(maintenanceUpper_(row.Trang_Thai)));
        const hasNewerCompletion = maintenanceSessions.some(row => completedIds.has(maintenanceNormalize_(row.Ma_NK_BD_Ref)) &&
          !maintenanceSessionCancelled_(row) && maintenanceDate_(row.Ngay_Gio_KT) > endAt);
        if (hasOtherActive || hasNewerCompletion) throw new Error('Kế hoạch có kỳ khác đang xử lý hoặc đã hoàn thành sau mốc này. Hãy kiểm tra lịch sử bảo dưỡng.');
      }
      const maPt = maintenanceNormalize_(record.Ma_PT_Ref);
      const equipment = maintenanceAssertPtAccess_(userSession, maPt, data.tempMaPt);
      const startMeter = maintenanceNumber_(currentSession.CS_Gio_BD);
      const meterChanged = startMeter != null && Math.abs(meterEnd - startMeter) > 0.000001;
      if (meterChanged) {
        throw new Error('Chỉ số giờ bắt đầu và kết thúc phải bằng nhau trong cùng một phiên bảo dưỡng.');
      }
      const warning = '';
      const plans = maintenanceRows_(SHEET_NAMES.KH_BD_PT, true);
      const plan = maintenanceFindBy_(plans, 'Ma_KH_BD', record.Ma_KH_BD_Ref);
      if (!plan) throw new Error('Không tìm thấy kế hoạch hiện hành.');
      if (confirmPaused && (maintenanceUpper_(plan.Trang_Thai) !== MAINTENANCE_STATUS.ACTIVE_PLAN ||
          maintenanceCap_(plan.Cap_Ke_Tiep) !== maintenanceCap_(record.Cap_BD))) {
        throw new Error('Cấp hoặc trạng thái kế hoạch đã thay đổi. Hãy kiểm tra kế hoạch trước khi xác nhận.');
      }
      let confirmationMeterRows = null;
      if (confirmPaused) {
        confirmationMeterRows = maintenanceHistoryRows_(maintenanceMeterSheetForPhase_(record.Phan_He, maPt), true);
        const replacements = maintenanceMeterReplacementEvents_(maPt, endAt, new Date(), confirmationMeterRows, record.Phan_He);
        if (replacements.length) {
          throw new Error('Có thay đồng hồ tại hoặc sau ngày kết thúc phiên. Quản lý cần đối chiếu mốc giờ hiện hành trước khi xác nhận.');
        }
      }
      const combinedCommon = endType === 'HOAN_THANH_CAP_BD'
        ? maintenancePrepareCommonCombination_(plan, equipment, data, meterEnd, records) : null;
      const note = maintenanceSessionNote_([maintenanceSessionNote_(currentSession.Ghi_Chu), maintenanceSessionNote_(data.ghiChu), warning].filter(Boolean).join(' | '),
        endType === 'HOAN_THANH_CAP_BD' && !maintenanceIsPostOverhaulPlan_(plan) ? JSON.stringify(maintenancePlanPosition_(plan)) : '');
      const sessionPatch = confirmPaused ? { Loai_KT_Phien: endType, Ghi_Chu: note } : {
        Ngay_Gio_KT: endAt,
        CS_Gio_KT: meterEnd,
        Loai_KT_Phien: endType,
        Ma_NV_KT: userSession.maNv,
        Ghi_Chu: note
      };
      const updatedSession = maintenanceUpdateRowStrict_(SHEET_NAMES.LS_PHIEN_BD, 'Ma_Phien_BD', sessionId, sessionPatch, maintenanceSessions);
      if (!updatedSession.success) throw new Error('Không đóng được phiên bảo dưỡng.');

      let nextPlan = null;
      if (endType === 'HOAN_THANH_CAP_BD') {
        const firstSessionBase = maintenanceFirstSessionBase_(maintenanceSessions, recordId);
        if (!firstSessionBase || firstSessionBase.meter == null || !firstSessionBase.at) throw new Error('Không tìm thấy chỉ số giờ bắt đầu phiên 1 để đặt mốc bảo dưỡng kế tiếp.');
        const convertedBase = maintenanceTranslateMeterAcrossReplacements_(maPt, firstSessionBase.meter, firstSessionBase.at, endAt, confirmationMeterRows, record.Phan_He);
        if (maintenanceIsPostOverhaulPlan_(plan)) {
          nextPlan = maintenanceCompletePostOverhaul_(plan, equipment, meterEnd, endAt);
          maintenanceSaveCommonCombination_(combinedCommon, Object.assign({}, currentSession, { Ngay_Gio_KT: endAt }), userSession.maNv);
        } else {
          nextPlan = maintenanceNormalize_(record.Ma_Dai_Tu_Ref)
            ? maintenanceLegacyOverhaulNextPlan_(plan, equipment, convertedBase.value, endAt)
            : calculateNextMaintenancePlan_(plan, equipment, maintenanceRows_(SHEET_NAMES.DM_CAP_BD, true), convertedBase.value, endAt);
          const updatedPlan = maintenanceUpdateRowStrict_(SHEET_NAMES.KH_BD_PT, 'Ma_KH_BD', record.Ma_KH_BD_Ref, nextPlan, plans);
          if (!updatedPlan.success) throw new Error('Không cập nhật được cấp/mốc kế tiếp.');
        }
        const updatedRecord = maintenanceUpdateRowStrict_(SHEET_NAMES.NK_BD, 'Ma_NK_BD', recordId, { Trang_Thai: MAINTENANCE_STATUS.COMPLETED }, records);
        if (!updatedRecord.success) throw new Error('Không hoàn thành được lần bảo dưỡng.');
      } else {
        const pausedRecord = maintenanceUpdateRowStrict_(SHEET_NAMES.NK_BD, 'Ma_NK_BD', recordId, { Trang_Thai: MAINTENANCE_STATUS.PAUSED }, records);
        if (!pausedRecord.success) throw new Error('Không chuyển được lần bảo dưỡng sang tạm dừng.');
      }
      if (!confirmPaused) maintenanceRestoreEquipmentIfIdle_(maPt);
      const action = confirmPaused ? 'Xác nhận hoàn thành tại phiên đã tạm dừng bởi ' + userSession.maNv : 'Kết thúc=' + endType;
      logAuditActionToSheet_('UPDATE', SHEET_NAMES.LS_PHIEN_BD, sessionId, action + ', PT=' + maPt + ', NK=' + recordId + ', chỉ số=' + meterEnd + (warning ? ', CẢNH BÁO=' + warning : ''));
      return {
        success: true,
        message: confirmPaused ? 'Đã hoàn thành kỳ tại phiên ' + sessionId + ' và cập nhật mốc kế tiếp.' : endType === 'HOAN_THANH_CAP_BD' ? 'Đã hoàn thành cấp bảo dưỡng và chuyển sang mốc kế tiếp.' : 'Đã kết thúc phiên và tạm dừng lần bảo dưỡng.',
        warning: warning,
        nextPlan: nextPlan
      };
    });
  } catch (error) {
    return { success: false, message: error.message };
  }
}

function saveMaintenanceOverdueReason(maNkBd, reason) {
  requireManagerSession_();
  const id = maintenanceNormalize_(maNkBd);
  const value = maintenanceNormalize_(reason);
  if (!id || !value) return { success: false, message: 'Vui lòng nhập lý do quá hạn.' };
  const existing = maintenanceFindBy_(maintenanceRows_(SHEET_NAMES.NK_BD, true), 'Ma_NK_BD', id);
  if (!existing) return { success: false, message: 'Không tìm thấy lần bảo dưỡng.' };
  const result = maintenanceUpdateRowStrict_(SHEET_NAMES.NK_BD, 'Ma_NK_BD', id, { Ly_Do_Qua_Han: value });
  if (result.success) logAuditActionToSheet_('UPDATE', SHEET_NAMES.NK_BD, id, 'Ly_Do_Qua_Han: ' + value);
  return { success: result.success, message: result.success ? 'Đã lưu lý do quá hạn.' : result.message };
}

function cancelMaintenanceRecord() {
  requireManagerSession_();
  return { success: false, message: 'Hãy tải lại trang để chọn kỳ và xem trước kết quả trong chức năng Hủy BD.' };
}

function maintenanceCancellationSources_(sheet) {
  return typeof getAnnualArchiveSources_ === 'function' ? getAnnualArchiveSources_(sheet, true)
    : [{ sheetName: sheet, rows: maintenanceHistoryRows_(sheet, true) }];
}

function maintenanceCancellationSessionTimes_(session) {
  const start = maintenanceIso_(session.Ngay_Gio_BD), end = maintenanceIso_(session.Ngay_Gio_KT);
  return start && end ? start + '|' + end : '';
}

function maintenanceCancellationContext_(manager, maKhBd) {
  const plan = maintenanceFindBy_(maintenanceRows_(SHEET_NAMES.KH_BD_PT, true), 'Ma_KH_BD', maKhBd);
  if (!plan) throw new Error('Không tìm thấy kế hoạch bảo dưỡng.');
  const maPt = maintenanceNormalize_(plan.Ma_PT_Ref);
  const equipment = maintenanceAssertPtAccess_(manager, maPt);
  const special = maintenanceIsPostOverhaulPlan_(plan);
  const configs = special ? [] : maintenanceRows_(SHEET_NAMES.DM_CAP_BD, true);
  const state = special ? null : maintenanceCycleState_(maintenanceConfigsForCycle_(plan, equipment, configs));
  if (!special && !state) throw new Error('Kế hoạch thiếu cấu hình chu kỳ. Hãy đối chiếu trong Thiết lập bảo dưỡng.');
  const current = maintenancePlanPosition_(plan);
  const sequence = special ? [current.cap] : maintenanceCycleSequence_(state);
  const savedStep = maintenanceNormalize_(plan.Buoc_Chu_Ky_Hien_Tai);
  const validStep = savedStep && Number.isInteger(current.step) && current.step >= 0 && current.step <= sequence.length;
  const next = special ? 1 : validStep ? maintenanceNextCyclePosition_(current.step, sequence.length) : null;
  const expectedCap = next == null ? '' : sequence[next - 1];
  const cycleIssue = special || expectedCap && expectedCap === current.cap ? '' : expectedCap
    ? 'Bước ' + current.step + ' dẫn tới ' + expectedCap + ', kế hoạch lưu ' + (current.cap || 'cấp trống') + '.'
    : 'Kế hoạch thiếu bước BD cuối hợp lệ.';

  const records = new Map();
  const relatedOverhauls = new Set();
  const checkCombined = !special && maintenancePhaseSlot_(plan.Phan_He) === 'CHUNG';
  maintenanceCancellationSources_(SHEET_NAMES.NK_BD).forEach(source => source.rows.forEach(row => {
    const id = maintenanceNormalize_(row.Ma_NK_BD);
    if (!id) return;
    if (maintenanceNormalize_(row.Ma_KH_BD_Ref) !== maKhBd) {
      if (checkCombined && maintenanceUpper_(row.Ma_PT_Ref) === maintenanceUpper_(maPt) &&
          maintenanceUpper_(row.Trang_Thai) === MAINTENANCE_STATUS.COMPLETED && maintenanceNormalize_(row.Ma_Dai_Tu_Ref)) {
        relatedOverhauls.add(id);
      }
      return;
    }
    if (records.has(id)) throw new Error('Mã kỳ ' + id + ' xuất hiện nhiều lần. Hãy đối chiếu hồ sơ.');
    records.set(id, { row, id, sessions: [], archived: source.sheetName !== SHEET_NAMES.NK_BD || source.store === 'deep' });
  }));
  const seenSessions = new Set();
  const relatedTimes = new Set();
  if (records.size) maintenanceCancellationSources_(SHEET_NAMES.LS_PHIEN_BD).forEach(source => source.rows.forEach(row => {
    const recordId = maintenanceNormalize_(row.Ma_NK_BD_Ref);
    const entry = records.get(recordId);
    if (!entry) {
      if (relatedOverhauls.has(recordId) && maintenanceUpper_(row.Loai_KT_Phien) === 'HOAN_THANH_CAP_BD') {
        const times = maintenanceCancellationSessionTimes_(row);
        if (times) relatedTimes.add(times);
      }
      return;
    }
    const id = maintenanceNormalize_(row.Ma_Phien_BD);
    if (!id || seenSessions.has(id)) throw new Error('Mã phiên của kỳ ' + entry.id + ' bị thiếu hoặc trùng.');
    seenSessions.add(id);
    entry.sessions.push(row);
    entry.archived = entry.archived || source.sheetName !== SHEET_NAMES.LS_PHIEN_BD || source.store === 'deep';
  }));
  const history = Array.from(records.values()).map(entry => {
    entry.sessions.sort((a, b) => maintenanceDate_(a.Ngay_Gio_BD) - maintenanceDate_(b.Ngay_Gio_BD) ||
      maintenanceNormalize_(a.Ma_Phien_BD).localeCompare(maintenanceNormalize_(b.Ma_Phien_BD), 'vi', { numeric: true }));
    entry.valid = entry.sessions.filter(row => !maintenanceSessionCancelled_(row));
    entry.first = entry.valid[0];
    entry.last = entry.valid[entry.valid.length - 1];
    entry.status = maintenanceUpper_(entry.row.Trang_Thai);
    return entry;
  });
  const completed = history.filter(entry => entry.status === MAINTENANCE_STATUS.COMPLETED)
    .sort((a, b) => maintenanceDate_(b.last?.Ngay_Gio_KT) - maintenanceDate_(a.last?.Ngay_Gio_KT));
  const active = history.filter(entry => [MAINTENANCE_STATUS.IN_PROGRESS, MAINTENANCE_STATUS.PAUSED].includes(entry.status));
  return { plan, maPt, equipment, special, configs, current, sequence, next, cycleIssue, completed, active, history, relatedTimes };
}

function maintenanceCancellationRestore_(context, entry) {
  const { plan, maPt, equipment, special, configs, current, sequence, completed, active, relatedTimes } = context;
  if (active.length || completed[0] !== entry || completed.some(other => other !== entry &&
      (!maintenanceDate_(other.last?.Ngay_Gio_KT) || maintenanceDate_(other.last.Ngay_Gio_KT) > maintenanceDate_(entry.first.Ngay_Gio_BD)))) {
    throw new Error('Đã có kỳ khác đang xử lý hoặc hồ sơ BD chồng mốc. Quản lý cần đối chiếu các kỳ liên quan.');
  }
  const matchesOverhaul = entry.valid.length === 1 && relatedTimes.has(maintenanceCancellationSessionTimes_(entry.last));
  if (special || maintenanceNormalize_(entry.row.Ma_Dai_Tu_Ref) || matchesOverhaul ||
      /Gộp với BD động cơ sau đại tu/i.test(maintenanceSessionNote_(entry.last.Ghi_Chu))) {
    throw new Error('Kỳ này liên quan kế hoạch sau đại tu hoặc BD CHUNG gộp. Quản lý cần đối chiếu các kế hoạch liên quan.');
  }
  if (maintenanceUpper_(plan.Trang_Thai) !== MAINTENANCE_STATUS.ACTIVE_PLAN || current.step < 1 ||
      sequence[current.step - 1] !== maintenanceCap_(entry.row.Cap_BD)) {
    throw new Error('Kỳ đã chốt không khớp bước hoặc trạng thái kế hoạch hiện tại.');
  }
  const meterRows = maintenanceHistoryRows_(maintenanceMeterSheetForPhase_(plan.Phan_He, maPt), true);
  if (maintenanceMeterReplacementEvents_(maPt, entry.first.Ngay_Gio_BD, new Date(), meterRows, plan.Phan_He).length) {
    throw new Error('Có thay đồng hồ từ lúc bắt đầu kỳ. Quản lý cần đối chiếu mốc trước khi hủy.');
  }
  const snapshot = MAINTENANCE_CLOSE_SNAPSHOT_.exec(maintenanceNormalize_(entry.last.Ghi_Chu));
  let before;
  if (snapshot) {
    before = JSON.parse(snapshot[1]);
  } else {
    let step = current.step - 1;
    if (current.step === 1) {
      const prior = completed[1];
      const finalCap = sequence[sequence.length - 1];
      if (!prior?.first || !prior.last || maintenanceCap_(prior.row.Cap_BD) !== finalCap) {
        throw new Error('Hồ sơ cũ ở bước 1 thiếu mốc trước chốt để phân biệt khởi tạo với vòng trước.');
      }
      const priorFirst = maintenanceNumber_(prior.first.CS_Gio_BD);
      const priorMeter = maintenanceTranslateMeterAcrossReplacements_(maPt, priorFirst, prior.first.Ngay_Gio_BD, prior.last.Ngay_Gio_KT, meterRows, plan.Phan_He);
      const priorNext = calculateNextMaintenancePlan_(Object.assign({}, plan, { Buoc_Chu_Ky_Hien_Tai: sequence.length - 1 }),
        equipment, configs, priorMeter.value, prior.last.Ngay_Gio_KT);
      if (maintenanceNumber_(priorNext.Moc_Gio_Den_Han) !== maintenanceNumber_(entry.row.Moc_Gio_Den_Han_KH) ||
          maintenanceIso_(priorNext.Ngay_Den_Han) !== maintenanceIso_(entry.row.Ngay_Den_Han_KH)) {
        throw new Error('Mốc của vòng trước không khớp hồ sơ cũ ở bước 1.');
      }
      step = sequence.length;
    }
    before = { step, cap: maintenanceCap_(entry.row.Cap_BD), hours: maintenanceNumber_(entry.row.Moc_Gio_Den_Han_KH), date: maintenanceIso_(entry.row.Ngay_Den_Han_KH) };
  }
  if ((before.hours == null && !before.date) || maintenanceNextCyclePosition_(before.step, sequence.length) !== current.step ||
      before.cap !== maintenanceCap_(entry.row.Cap_BD)) throw new Error('Thiếu hoặc sai mốc kế hoạch trước chốt.');
  const after = calculateNextMaintenancePlan_(Object.assign({}, plan, { Buoc_Chu_Ky_Hien_Tai: before.step }), equipment, configs,
    entry.first.CS_Gio_BD, entry.last.Ngay_Gio_KT);
  if (JSON.stringify(maintenancePlanPosition_(after)) !== JSON.stringify(current)) {
    throw new Error('Cấp hoặc mốc BD đã thay đổi sau khi chốt. Quản lý cần đối chiếu trước khi hủy.');
  }
  return before;
}

function maintenanceCancellationOptions_(context, entry) {
  const { plan, maPt, current, active, cycleIssue } = context;
  const { archived, status, valid, first, last } = entry;
  const blocked = message => ({ blocked: message });
  let after = current;
  let error = '';
  if (archived) error = 'Hồ sơ đã lưu trữ, chỉ được xem.';
  else if (maintenanceUpper_(entry.row.Ma_PT_Ref) !== maintenanceUpper_(maPt) ||
      maintenancePhaseSlot_(entry.row.Phan_He) !== maintenancePhaseSlot_(plan.Phan_He)) {
    error = 'Mã PT hoặc phân hệ của hồ sơ không khớp kế hoạch. Hãy đối chiếu trước khi hủy.';
  }
  else if (!last) error = 'Kỳ không còn phiên hợp lệ hoặc đã hủy.';
  else if (valid.some((row, i) => !maintenanceDate_(row.Ngay_Gio_BD) || (i < valid.length - 1 &&
      (!maintenanceDate_(row.Ngay_Gio_KT) || maintenanceDate_(row.Ngay_Gio_KT) > maintenanceDate_(valid[i + 1].Ngay_Gio_BD))))) {
    error = 'Ngày giờ các phiên bị thiếu hoặc chồng lấn. Hãy đối chiếu trước khi hủy.';
  } else if (status === MAINTENANCE_STATUS.COMPLETED && maintenanceUpper_(last.Loai_KT_Phien) === 'HOAN_THANH_CAP_BD' &&
      maintenanceDate_(last.Ngay_Gio_KT) && maintenanceNumber_(first.CS_Gio_BD) != null) {
    try {
      if (cycleIssue) throw new Error(cycleIssue + ' Cần đối chiếu để khôi phục mốc trước chốt.');
      after = maintenanceCancellationRestore_(context, entry);
    }
    catch (e) { error = e.message; }
  } else if (active.length !== 1 || active[0] !== entry || (status === MAINTENANCE_STATUS.IN_PROGRESS ? last.Ngay_Gio_KT :
      !maintenanceLastPausedSession_(valid))) error = 'Trạng thái hồ sơ không khớp phiên cuối. Hãy đối chiếu trước khi hủy.';
  if (error) return { whole: blocked(error), session: blocked(error) };

  const whole = { after, status: MAINTENANCE_STATUS.CANCELLED };
  const previous = maintenanceLastPausedSession_(valid.slice(0, -1));
  const previousMeter = previous && maintenanceNumber_(previous.CS_Gio_KT);
  const previousStartMeter = previous && maintenanceNumber_(previous.CS_Gio_BD);
  const usablePrevious = previous && previousMeter != null && previousMeter >= 0 &&
    (previousStartMeter == null || Math.abs(previousStartMeter - previousMeter) <= 0.000001) &&
    maintenanceDate_(previous.Ngay_Gio_KT) - maintenanceDate_(previous.Ngay_Gio_BD) >= 60000;
  const session = valid.length === 1 ? { blocked: 'Đây là phiên hợp lệ duy nhất. Hãy chọn Hủy cả kỳ.' }
    : usablePrevious ? { after, status: MAINTENANCE_STATUS.PAUSED, previous: maintenanceReportSessionView_(previous) }
    : blocked('Phiên trước thiếu mốc tạm dừng hợp lệ. Hãy đối chiếu trước khi hủy.');
  return { whole, session };
}

function maintenanceCancellationView_(context) {
  const { plan, maPt, current, sequence, next, cycleIssue, completed, active, history, special } = context;
  const steps = sequence.map((cap, index) => ({ position: index + 1, cap, records: [] }));
  const viewEntry = (entry, options) => ({
    id: entry.id, status: entry.status, cap: maintenanceCap_(entry.row.Cap_BD),
    sessions: entry.sessions.map(maintenanceReportSessionView_), lastId: maintenanceNormalize_(entry.last?.Ma_Phien_BD),
    before: current, options
  });
  const unmatched = [];
  let position = special ? 1 : next == null ? 0 : current.step;
  completed.forEach(entry => {
    if (position < 1 || steps[position - 1].cap !== maintenanceCap_(entry.row.Cap_BD)) {
      if (entry === completed[0]) unmatched.push(viewEntry(entry, maintenanceCancellationOptions_(context, entry)));
      position = 0;
      return;
    }
    steps[position - 1].records.push(viewEntry(entry, maintenanceCancellationOptions_(context, entry)));
    position--;
  });
  active.forEach(entry => {
    const record = viewEntry(entry, maintenanceCancellationOptions_(context, entry));
    if (cycleIssue || record.cap !== current.cap) unmatched.unshift(record);
    else steps[next - 1].records.push(record);
  });
  const cancelled = history.filter(entry => entry.status === MAINTENANCE_STATUS.CANCELLED)
    .sort((a, b) => maintenanceDate_(b.sessions[0]?.Ngay_Gio_BD) - maintenanceDate_(a.sessions[0]?.Ngay_Gio_BD))
    .slice(0, 10).map(entry => viewEntry(entry, maintenanceCancellationOptions_(context, entry)));
  const latest = active.length ? active[0] : completed[0];
  const targetIssue = active.length > 1 ? 'Có nhiều kỳ BD đang mở hoặc tạm dừng. Hãy đối chiếu kỳ cuối trước khi hủy.' :
    !active.length && completed.length > 1 &&
      Number(maintenanceDate_(completed[0].last?.Ngay_Gio_KT)) === Number(maintenanceDate_(completed[1].last?.Ngay_Gio_KT))
      ? 'Có nhiều kỳ BD cùng mốc kết thúc. Hãy đối chiếu kỳ cuối trước khi hủy.' : '';
  const view = { maKhBd: maintenanceNormalize_(plan.Ma_KH_BD), maPt, phanHe: maintenanceStoredPhase_(plan.Phan_He), current, steps, unmatched, cancelled, special, cycleIssue,
    latestId: targetIssue ? '' : latest?.id || '', targetIssue };
  view.revision = digestToHex_(JSON.stringify(view));
  return view;
}

function getMaintenanceCancellationData(maKhBd) {
  const manager = requireManagerSession_();
  return maintenanceCancellationView_(maintenanceCancellationContext_(manager, maintenanceNormalize_(maKhBd)));
}

function applyMaintenanceCancellation(input) {
  const manager = requireManagerSession_();
  const { maKhBd, maNkBd, maPhienBd, mode, revision } = input || {};
  const reason = maintenanceNormalize_(input?.reason);
  if (!revision || !reason || reason.length > 500 || !['whole', 'session'].includes(mode)) {
    return { success: false, message: 'Cần xem trước và nhập lý do hủy (tối đa 500 ký tự).' };
  }
  try {
    const result = runSheetWriteTransaction_(function() {
      const context = maintenanceCancellationContext_(manager, maintenanceNormalize_(maKhBd));
      const view = maintenanceCancellationView_(context);
      if (view.revision !== revision) throw new Error('Hồ sơ hoặc kế hoạch đã thay đổi. Hãy tải lại và xem trước kết quả hủy.');
      const entry = context.history.find(item => item.id === maNkBd);
      if (!entry) throw new Error('Không tìm thấy hồ sơ kỳ đã chọn.');
      const chosen = view.steps.flatMap(step => step.records).concat(view.unmatched, view.cancelled).find(item => item.id === maNkBd);
      if (!chosen) throw new Error('Kỳ không thuộc chu kỳ đang đối chiếu.');
      const option = chosen.options[mode];
      if (option.blocked) throw new Error(option.blocked);
      if (maNkBd !== view.latestId) throw new Error(view.targetIssue || 'Chỉ hủy kỳ BD cuối của kế hoạch.');
      if (mode === 'session' && maintenanceNormalize_(entry.last.Ma_Phien_BD) !== maPhienBd) {
        throw new Error('Chỉ hủy phiên hợp lệ cuối cùng của kỳ.');
      }
      const targets = mode === 'whole' ? entry.valid : [entry.last];
      const now = new Date();
      const memo = 'Hủy ' + (mode === 'whole' ? 'cả kỳ' : 'phiên') + ' bởi ' + manager.maNv + ' · ' + maintenanceIso_(now) + ' · ' + reason;
      maintenanceApplyRowsStrict_(SHEET_NAMES.LS_PHIEN_BD, 'Ma_Phien_BD', targets.map(row => {
        const previous = ({HOAN_THANH_CAP_BD:'Đã chốt kỳ', TAM_DUNG_KHAI_THAC:'Tạm dừng'})[maintenanceUpper_(row.Loai_KT_Phien)] || 'Đang mở';
        const updateData = { Loai_KT_Phien: 'HUY', Ghi_Chu: [maintenanceSessionNote_(row.Ghi_Chu), memo + ' · Trước hủy: ' + previous].filter(Boolean).join(' | ') };
        if (!row.Ngay_Gio_KT) Object.assign(updateData, { Ngay_Gio_KT: now, CS_Gio_KT: row.CS_Gio_BD, Ma_NV_KT: manager.maNv });
        return { pkValue: row.Ma_Phien_BD, updateData };
      }));
      if (!maintenanceUpdateRowStrict_(SHEET_NAMES.NK_BD, 'Ma_NK_BD', entry.id, { Trang_Thai: option.status }).success) {
        throw new Error('Không cập nhật được kỳ BD.');
      }
      if (entry.status === MAINTENANCE_STATUS.COMPLETED) {
        const after = option.after;
        if (!maintenanceUpdateRowStrict_(SHEET_NAMES.KH_BD_PT, 'Ma_KH_BD', view.maKhBd, {
          Buoc_Chu_Ky_Hien_Tai: after.step, Cap_Ke_Tiep: after.cap,
          Moc_Gio_Den_Han: after.hours ?? '', Ngay_Den_Han: maintenanceDate_(after.date) || ''
        }).success) throw new Error('Không khôi phục được mốc BD trước chốt.');
      }
      if (entry.status === MAINTENANCE_STATUS.IN_PROGRESS) maintenanceRestoreEquipmentIfIdle_(context.maPt);
      const ids = targets.map(row => maintenanceNormalize_(row.Ma_Phien_BD));
      logAuditActionToSheet_('UPDATE', SHEET_NAMES.NK_BD, entry.id, memo + ' · Phiên: ' + ids.join(', '), manager);
      return { success: true, message: mode === 'whole' ? 'Đã hủy kỳ BD ' + entry.id + '.' : 'Đã hủy phiên ' + ids[0] + '. Kỳ BD trở về Tạm dừng.' };
    });
    return maintenanceSessionResultWithPlan_(result, {});
  } catch (e) { return { success: false, message: e.message }; }
}

function maintenanceReportCacheSheets_(includeMeterSheets) {
  const sheets = new Set([SHEET_NAMES.DM_PT, SHEET_NAMES.DM_NHOM_PT, SHEET_NAMES.DM_DAC_TINH_PT, SHEET_NAMES.DM_CAP_BD, SHEET_NAMES.KH_BD_PT].filter(Boolean));
  const histories = [SHEET_NAMES.NK_BD, SHEET_NAMES.LS_PHIEN_BD, SHEET_NAMES.LS_DAI_TU_DC];
  if (includeMeterSheets) histories.push(SHEET_NAMES.LS_GIO_HD, SHEET_NAMES.LS_GIO_DC);
  for (const name of histories.filter(Boolean)) {
    sheets.add(name);
    if (typeof getAnnualArchiveSources_ === 'function') {
      for (const source of getAnnualArchiveSources_(name, false, null, true)) sheets.add(source.sheetName);
    }
  }
  return Array.from(sheets);
}

function maintenanceGetReportCache_(reportName, params, includeMeterSheets) {
  if (typeof tryGetReportResultCache_ !== 'function') return { hit: false, key: null, value: null };
  return tryGetReportResultCache_(reportName, params, maintenanceReportCacheSheets_(includeMeterSheets));
}

function maintenanceSaveReportCache_(entry, value) {
  if (typeof saveReportResultCache_ === 'function') saveReportResultCache_(entry, value, 600);
  return value;
}

function maintenanceSessionsByRecord_(sessions) {
  const sessionsByRecord = new Map();
  sessions.forEach(function(session) {
    const recordId = maintenanceNormalize_(session.Ma_NK_BD_Ref);
    if (!sessionsByRecord.has(recordId)) sessionsByRecord.set(recordId, []);
    sessionsByRecord.get(recordId).push(session);
  });
  return sessionsByRecord;
}

function maintenanceReportHistory_(
  equipmentMap = maintenanceEquipmentMap_(),
  sessions = maintenanceHistoryRows_(SHEET_NAMES.LS_PHIEN_BD, false),
  records = maintenanceHistoryRows_(SHEET_NAMES.NK_BD, false)
) {
  return { equipmentMap: equipmentMap, records: records, sessionsByRecord: maintenanceSessionsByRecord_(sessions) };
}

function maintenanceReportDateRange_(startDate, endDate) {
  const start = maintenanceDate_(startDate);
  const end = maintenanceDate_(endDate);
  if (!start || !end) throw new Error('Khoảng ngày báo cáo không hợp lệ.');
  start.setHours(0, 0, 0, 0);
  end.setHours(23, 59, 59, 999);
  if (start.getTime() > end.getTime()) throw new Error('Từ ngày không được sau Đến ngày.');
  return { start: start, end: end };
}

function maintenanceCompletedReportRows_(range, maPt, history) {
  const selectedPt = maintenanceNormalize_(maPt);
  const results = [];
  for (const record of history.records) {
    if (maintenanceUpper_(record.Trang_Thai) !== MAINTENANCE_STATUS.COMPLETED ||
        (selectedPt && maintenanceNormalize_(record.Ma_PT_Ref) !== selectedPt)) continue;
    const recordId = maintenanceNormalize_(record.Ma_NK_BD);
    const sessions = history.sessionsByRecord.get(recordId) || [];
    if (range && !sessions.some(row => {
      const end = maintenanceDate_(row.Ngay_Gio_KT);
      return end && end >= range.start && end <= range.end;
    })) {
      // Vẫn báo lỗi phân hệ của NK cũ như khi dựng tóm tắt toàn lịch sử.
      maintenanceStoredPhase_(record.Phan_He, 'NK_BD ' + recordId);
      continue;
    }
    const summary = maintenanceRecordSummary_(record, sessions, history.equipmentMap[maintenanceUpper_(record.Ma_PT_Ref)]);
    const completedAt = maintenanceDate_(summary.hoanThanh);
    if (completedAt && (!range || completedAt >= range.start && completedAt <= range.end)) results.push(summary);
  }
  return results;
}

// Ảnh chụp các kỳ hiện đang tạm dừng, độc lập với khoảng ngày của số liệu hoàn thành.
function maintenancePausedReportRows_(maPt, history) {
  const selectedPt = maintenanceNormalize_(maPt);
  const snapshot = history || maintenanceReportHistory_();
  return snapshot.records.filter(function(record) {
    return maintenanceUpper_(record.Trang_Thai) === MAINTENANCE_STATUS.PAUSED &&
      (!selectedPt || maintenanceNormalize_(record.Ma_PT_Ref) === selectedPt);
  }).map(function(record) {
    const recordId = maintenanceNormalize_(record.Ma_NK_BD);
    return maintenanceRecordSummary_(record, snapshot.sessionsByRecord.get(recordId) || [], snapshot.equipmentMap[maintenanceUpper_(record.Ma_PT_Ref)]);
  }).sort(function(a, b) { return String(b.hoanThanh || b.batDau).localeCompare(String(a.hoanThanh || a.batDau)); });
}

function maintenanceReportMeterReader_() {
  const replacementsBySheet = new Map();
  return function(summary, includeSingleSession) {
    if (!includeSingleSession && (summary.sessions || []).length <= 1) return [];
    const sheetName = maintenanceMeterSheetForPhase_(summary.phanHe, summary.maPt);
    if (!replacementsBySheet.has(sheetName)) {
      const byPt = new Map();
      const replacementType = sheetName === SHEET_NAMES.LS_GIO_DC ? MAINTENANCE_ENGINE_HOUR_TYPES.REPLACEMENT : 'Thay mới đồng hồ giờ HD';
      for (const row of maintenanceHistoryRows_(sheetName, false)) {
        if (maintenanceNormalize_(row.Loai_Ghi_Nhan) !== replacementType) continue;
        const code = maintenanceNormalize_(row.Ma_PT_Ref);
        if (!byPt.has(code)) byPt.set(code, []);
        byPt.get(code).push(row);
      }
      replacementsBySheet.set(sheetName, byPt);
    }
    return replacementsBySheet.get(sheetName).get(maintenanceNormalize_(summary.maPt)) || [];
  };
}

function maintenanceReportSessionView_(row) {
  return {
    maPhienBd: maintenanceNormalize_(row.Ma_Phien_BD),
    batDau: maintenanceIso_(row.Ngay_Gio_BD),
    chiSoBatDau: maintenanceNumber_(row.CS_Gio_BD),
    ketThuc: maintenanceIso_(row.Ngay_Gio_KT),
    chiSoKetThuc: maintenanceNumber_(row.CS_Gio_KT),
    loaiKetThuc: maintenanceUpper_(row.Loai_KT_Phien),
    nguoiBatDau: maintenanceNormalize_(row.Ma_NV_BD),
    nguoiKetThuc: maintenanceNormalize_(row.Ma_NV_KT),
    ghiChu: maintenanceSessionNote_(row.Ghi_Chu),
    durationHours: maintenanceSessionCancelled_(row) ? 0 : maintenanceDurationHours_(row)
  };
}

function maintenanceReportDetail_(summary, hourRows) {
  let pauseHours = 0;
  let pauseOperatingHours = 0;
  const sessions = summary.sessions || [];
  for (let i = 1; i < sessions.length; i++) {
    const previous = sessions[i - 1];
    const current = sessions[i];
    const prevEnd = maintenanceDate_(previous.Ngay_Gio_KT);
    const nextStart = maintenanceDate_(current.Ngay_Gio_BD);
    if (prevEnd && nextStart && nextStart >= prevEnd) pauseHours += (nextStart - prevEnd) / 36e5;
    const prevMeter = maintenanceNumber_(previous.CS_Gio_KT);
    const nextMeter = maintenanceNumber_(current.CS_Gio_BD);
    if (prevEnd && nextStart && prevMeter != null && nextMeter != null) {
      const operatingHours = maintenanceOperatingHoursAcrossReplacements_(summary.maPt, prevMeter, nextMeter, prevEnd, nextStart, hourRows || [], summary.phanHe);
      if (operatingHours != null) pauseOperatingHours += operatingHours;
    }
  }
  return {
    maNkBd: summary.maNkBd,
    trangThai: summary.trangThai,
    editable: Boolean(summary.editable),
    maKhBd: summary.maKhBd,
    reportStep: summary.reportStep || null,
    maPt: summary.maPt,
    tenPt: summary.tenPt,
    nhomPt: summary.nhomPt,
    phanHe: summary.phanHe,
    capBd: summary.capBd,
    mocGioDenHan: summary.mocGioDenHan,
    ngayDenHan: summary.ngayDenHan,
    batDau: summary.batDau,
    hoanThanh: summary.hoanThanh,
    soPhien: summary.soPhien,
    tongGioBaoDuong: summary.tongGioBaoDuong,
    lateness: summary.lateness,
    lyDoQuaHan: summary.lyDoQuaHan,
    pauseHours: pauseHours,
    pauseOperatingHours: pauseOperatingHours,
    sessions: sessions.map(maintenanceReportSessionView_),
    cancelledSessions: (summary.cancelledSessions || []).map(maintenanceReportSessionView_)
  };
}

function maintenanceMedian_(values) {
  const sorted = (values || []).map(Number).filter(Number.isFinite).sort(function(a, b) { return a - b; });
  if (!sorted.length) return null;
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2;
}

function maintenanceAggregateCompleted_(details, plans) {
  const groups = {};
  const groupLevels = {};
  const equipment = {};
  const groupLevelEquipment = {};
  const equipmentPhases = {};
  const groupPhases = {};
  const splitPlans = new Map();
  for (const plan of plans || []) {
    if (maintenanceUpper_(plan.Trang_Thai) === MAINTENANCE_STATUS.STOPPED_PLAN || maintenanceIsPostOverhaulPlan_(plan)) continue;
    const code = maintenanceNormalize_(plan.Ma_PT_Ref);
    if (!splitPlans.has(code)) splitPlans.set(code, new Set());
    splitPlans.get(code).add(maintenancePhase_(plan.Phan_He));
  }
  const add = function(map, key, seed, row) {
    if (!map[key]) map[key] = Object.assign({
      soLanHoanThanh: 0,
      tongSoPhien: 0,
      tongGioBaoDuong: 0,
      soLanQuaHan: 0,
      soLanDungHan: 0,
      soLanCoMocHan: 0,
      durations: []
    }, seed);
    const target = map[key];
    const duration = Number(row.tongGioBaoDuong || 0);
    target.soLanHoanThanh++;
    target.tongSoPhien += Number(row.soPhien || 0);
    target.tongGioBaoDuong += duration;
    target.durations.push(duration);
    const type = String(row.lateness && row.lateness.type || 'CHUA_XAC_DINH');
    if (type === 'QUA_HAN') {
      target.soLanQuaHan++;
      target.soLanCoMocHan++;
    } else if (type === 'SOM' || type === 'DUNG_HAN') {
      target.soLanDungHan++;
      target.soLanCoMocHan++;
    }
  };

  (details || []).forEach(function(row) {
    const group = maintenanceNormalize_(row.nhomPt) || 'Chưa xác định';
    const level = maintenanceCap_(row.capBd) || 'Chưa xác định';
    const code = maintenanceNormalize_(row.maPt);
    const phase = maintenancePhase_(row.phanHe) || 'Chưa xác định';
    add(equipmentPhases, code + '|' + phase, { maPt: code, phanHe: phase }, row);
    add(groupPhases, group + '|' + phase, { nhomPt: group, phanHe: phase }, row);
    add(groups, group, { nhomPt: group }, row);
    add(groupLevels, group + '\u0001' + level, { nhomPt: group, capBd: level }, row);
    add(equipment, maintenanceNormalize_(row.maPt), {
      maPt: maintenanceNormalize_(row.maPt),
      tenPt: maintenanceNormalize_(row.tenPt),
      nhomPt: group
    }, row);
    add(groupLevelEquipment, group + '\u0001' + level + '\u0001' + maintenanceNormalize_(row.maPt), {
      maPt: maintenanceNormalize_(row.maPt),
      tenPt: maintenanceNormalize_(row.tenPt),
      nhomPt: group,
      capBd: level
    }, row);
  });

  const finish = function(map) {
    return Object.keys(map).map(function(key) {
      const row = map[key];
      row.gioBdTrungBinh = row.soLanHoanThanh ? row.tongGioBaoDuong / row.soLanHoanThanh : null;
      row.gioBdTrungVi = maintenanceMedian_(row.durations);
      row.tyLeDungHan = row.soLanCoMocHan ? row.soLanDungHan / row.soLanCoMocHan : null;
      delete row.durations;
      return row;
    });
  };
  const equipmentRows = finish(equipment);
  const groupRows = finish(groups);
  for (const row of equipmentRows) row.byPhase = [];
  for (const row of groupRows) row.byPhase = [];
  for (const phase of finish(equipmentPhases)) equipment[phase.maPt].byPhase.push(phase);
  for (const phase of finish(groupPhases)) groups[phase.nhomPt].byPhase.push(phase);
  const order = ['CAC_CO_CAU', 'DONG_CO', 'CHUNG'];
  const splitGroups = new Set();
  for (const row of equipmentRows) {
    const configured = splitPlans.get(row.maPt);
    if (configured && configured.has('CAC_CO_CAU') && configured.has('DONG_CO')) {
      splitGroups.add(row.nhomPt);
      includeSeparatePhases(row);
    }
  }
  function includeSeparatePhases(row) {
    for (const phase of order.slice(0, 2)) {
      if (!row.byPhase.some(p => p.phanHe === phase)) row.byPhase.push({
        phanHe: phase, soLanHoanThanh: 0, tongSoPhien: 0, tongGioBaoDuong: 0,
        soLanQuaHan: 0, soLanDungHan: 0, soLanCoMocHan: 0, gioBdTrungBinh: null, gioBdTrungVi: null, tyLeDungHan: null
      });
    }
  }
  for (const row of groupRows) if (splitGroups.has(row.nhomPt)) includeSeparatePhases(row);
  for (const row of equipmentRows.concat(groupRows)) {
    row.byPhase.sort((a, b) => order.indexOf(a.phanHe) - order.indexOf(b.phanHe));
  }
  return {
    groupRows: groupRows.sort(function(a, b) { return a.nhomPt.localeCompare(b.nhomPt, 'vi'); }),
    groupLevelRows: finish(groupLevels).sort(function(a, b) {
      return a.nhomPt.localeCompare(b.nhomPt, 'vi') || a.capBd.localeCompare(b.capBd, 'vi', { numeric: true });
    }),
    groupLevelEquipmentRows: finish(groupLevelEquipment).sort(function(a, b) {
      return a.nhomPt.localeCompare(b.nhomPt, 'vi') || a.capBd.localeCompare(b.capBd, 'vi', { numeric: true }) || a.maPt.localeCompare(b.maPt, 'vi', { numeric: true });
    }),
    equipmentRows: equipmentRows.sort(function(a, b) {
      return a.nhomPt.localeCompare(b.nhomPt, 'vi') || a.maPt.localeCompare(b.maPt, 'vi', { numeric: true });
    })
  };
}

function getMaintenanceReportExportData(startDate, endDate) {
  requireManagerSession_();
  const cacheEntry = maintenanceGetReportCache_('maintenance_report_export_v4_phases', { from: startDate, to: endDate }, true);
  if (cacheEntry.hit) return maintenanceSerializableForClient_(cacheEntry.value);

  const range = maintenanceReportDateRange_(startDate, endDate);
  const history = maintenanceReportHistory_();
  const summaries = maintenanceCompletedReportRows_(range, '', history);
  const pausedSummaries = maintenancePausedReportRows_('', history);
  const meterRows = maintenanceReportMeterReader_();
  const periods = summaries.map(function(summary) {
    return maintenanceReportDetail_(summary, meterRows(summary));
  }).sort(function(a, b) {
    return a.nhomPt.localeCompare(b.nhomPt, 'vi') ||
      a.maPt.localeCompare(b.maPt, 'vi', { numeric: true }) ||
      String(a.hoanThanh || '').localeCompare(String(b.hoanThanh || ''));
  });

  const aggregate = maintenanceAggregateCompleted_(periods, maintenanceRows_(SHEET_NAMES.KH_BD_PT, false));

  const totalHours = periods.reduce(function(total, period) { return total + Number(period.tongGioBaoDuong || 0); }, 0);
  const lateCount = periods.filter(function(period) { return period.lateness && period.lateness.type === 'QUA_HAN'; }).length;
  const result = maintenanceSerializableForClient_({
    cards: {
      completed: periods.length,
      totalHours: totalHours,
      averageHours: periods.length ? totalHours / periods.length : null,
      lateCount: lateCount,
      lateRate: periods.length ? lateCount / periods.length * 100 : 0
    },
    summaryRows: aggregate.equipmentRows,
    groupRows: aggregate.groupRows,
    groupLevelRows: aggregate.groupLevelRows,
    groupLevelEquipmentRows: aggregate.groupLevelEquipmentRows,
    periods: periods,
    pausedPeriods: pausedSummaries.map(function(summary) {
      return maintenanceReportDetail_(summary, meterRows(summary));
    })
  });
  return maintenanceSaveReportCache_(cacheEntry, result);
}

function getMaintenanceReportData(startDate, endDate) {
  requireManagerSession_();
  const cacheEntry = maintenanceGetReportCache_('maintenance_report_summary_v5_group_phases', { from: startDate, to: endDate }, false);
  if (cacheEntry.hit) return maintenanceSerializableForClient_(cacheEntry.value);
  const range = maintenanceReportDateRange_(startDate, endDate);
  const history = maintenanceReportHistory_();
  const details = maintenanceCompletedReportRows_(range, '', history);
  const pausedRows = maintenancePausedReportRows_('', history).map(function(summary) {
    return {
      maNkBd: summary.maNkBd, maPt: summary.maPt, tenPt: summary.tenPt, nhomPt: summary.nhomPt,
      phanHe: summary.phanHe, capBd: summary.capBd, batDau: summary.batDau, tamDungLuc: summary.hoanThanh,
      soPhien: summary.soPhien, tongGioBaoDuong: summary.tongGioBaoDuong, lateness: summary.lateness
    };
  });
  const aggregate = maintenanceAggregateCompleted_(details, maintenanceRows_(SHEET_NAMES.KH_BD_PT, false));
  const totalHours = details.reduce(function(total, row) { return total + row.tongGioBaoDuong; }, 0);
  const lateCount = details.filter(function(row) { return row.lateness.type === 'QUA_HAN'; }).length;
  const result = maintenanceSerializableForClient_({
    cards: {
      completed: details.length,
      totalHours: totalHours,
      averageHours: details.length ? totalHours / details.length : null,
      lateCount: lateCount,
      lateRate: details.length ? lateCount / details.length * 100 : 0
    },
    rows: aggregate.equipmentRows,
    groupRows: aggregate.groupRows,
    groupLevelRows: aggregate.groupLevelRows,
    groupLevelEquipmentRows: aggregate.groupLevelEquipmentRows,
    pausedRows: pausedRows
  });
  return maintenanceSaveReportCache_(cacheEntry, result);
}

// undefined: kỳ cũ không lưu dấu chốt. null: có dấu nhưng không đọc được.
function maintenanceReportCloseSnapshot_(row) {
  const note = maintenanceNormalize_(row.sessions[row.sessions.length - 1]?.Ghi_Chu);
  if (!note.includes('[QLBT_BD_TRUOC_CHOT]')) return undefined;
  const match = MAINTENANCE_CLOSE_SNAPSHOT_.exec(note);
  try { return match ? JSON.parse(match[1]) : null; } catch (_) { return null; }
}

// Ghép hồ sơ theo kế hoạch và thứ tự hoàn thành. Cùng cấp A03 có thể lặp nhiều bước.
function maintenanceReportLinkCycle_(cycle, completed, paused, matchesNextDue) {
  const samePlan = row => row.maKhBd === cycle.maKhBd && row.phanHe === cycle.phanHe;
  const records = completed.filter(samePlan);
  const pausedRecords = paused.filter(samePlan);
  if (cycle.loaiChuKy === 'SAU_DAI_TU') {
    cycle.recordId = (pausedRecords[0] || records[0])?.maNkBd || '';
    return;
  }
  const steps = cycle.sequence;
  let position = cycle.buocHienTai;
  let contiguous = true;
  for (let index = 0; index < records.length && position > 0; index++, position--) {
    const row = records[index], newer = records[index - 1], older = records[index + 1];
    if (!steps[position - 1]) break;
    if ((newer && (newer.batDau < row.hoanThanh || newer.hoanThanh === row.hoanThanh)) ||
        (older && (older.hoanThanh > row.batDau || older.hoanThanh === row.hoanThanh))) {
      contiguous = false;
      continue;
    }
    const before = maintenanceReportCloseSnapshot_(row);
    if (before !== undefined) {
      if (!Number.isInteger(before?.step) || before.step < 0 || before.step > steps.length || !maintenanceValidCap_(before.cap)) {
        contiguous = false;
        continue;
      }
      // Bước chốt ghi trên phiên xác định vị trí ngay cả khi cấp thực tế khác cấu hình.
      let recordedPosition = maintenanceNextCyclePosition_(before.step, steps.length);
      // Hai nhật ký cũ có thể cùng lưu một bước trước chốt. Xác nhận bước liền trước
      // bằng nhật ký kế sau đã ghép, hai cấp trong cấu hình và mốc đến hạn thực tế.
      if (contiguous && recordedPosition === position + 1 && newer &&
          steps[position].recordId === newer.maNkBd && steps[position].capBd === newer.capBd &&
          maintenanceReportCloseSnapshot_(newer)?.step === before.step &&
          newer.capBd !== row.capBd && before.cap === row.capBd && steps[position - 1].capBd === row.capBd &&
          matchesNextDue && matchesNextDue(row, position, newer)) {
        recordedPosition = position;
      }
      if (recordedPosition > position) break; // Hồ sơ của vòng trước.
      if (recordedPosition < position || !contiguous || before.cap !== row.capBd) {
        // Khi bước cũ khớp vị trí, mốc của nhật ký kế sau có thể xác nhận
        // liên kết dù cấp ghi trên nhật ký kế sau đã được điều chỉnh.
        const positionConfirmed = recordedPosition === position && before.cap === row.capBd;
        if (!matchesNextDue || !matchesNextDue(row, recordedPosition, newer, positionConfirmed)) {
          contiguous = false;
          continue;
        }
        position = recordedPosition;
      }
    } else if (!contiguous || steps[position - 1].capBd !== row.capBd) {
      if ((!contiguous && steps[position - 1].capBd !== row.capBd) ||
          !matchesNextDue || !matchesNextDue(row, position, newer)) {
        contiguous = false;
        continue;
      }
    }
    steps[position - 1].recordId = row.maNkBd;
    contiguous = true;
  }
  const next = steps.find(step => step.state === 'KE_TIEP');
  if (pausedRecords.length === 1 && next && next.capBd === pausedRecords[0].capBd && next.capBd === cycle.capKeTiep) {
    next.recordId = pausedRecords[0].maNkBd;
  }
  maintenanceReportLinkStepHistory_(steps, records, matchesNextDue);
  // Kế hoạch cũ có thể mang mã khác. Chỉ mở theo cấp nếu cấp có đúng một vị trí.
  for (const step of steps) {
    if (step.recordId || step.historyRecordId || steps.filter(s => s.capBd === step.capBd).length !== 1) continue;
    const sameGrade = completed.find(r => r.phanHe === cycle.phanHe && r.maKhBd !== cycle.maKhBd && r.capBd === step.capBd);
    if (sameGrade) step.gradeHistoryId = sameGrade.maNkBd;
  }
}

// Duyệt nhật ký từ mới về cũ. Giữ riêng mã kỳ lịch sử để màu tiến độ vẫn thuộc vòng hiện tại.
function maintenanceReportLinkStepHistory_(steps, records, matchesNextDue) {
  if (!steps.length) return;
  const current = new Map(steps.filter(step => step.recordId).map(step => [step.recordId, step]));
  const missing = new Set(steps.filter(step => !step.recordId && !step.historyRecordId));
  const byGrade = new Map();
  for (const step of steps) {
    if (!byGrade.has(step.capBd)) byGrade.set(step.capBd, []);
    byGrade.get(step.capBd).push(step);
  }
  let newerStep = null;
  for (let i = 0; i < records.length; i++) {
    const row = records[i], newer = records[i - 1], older = records[i + 1];
    const known = current.get(row.maNkBd);
    if (known) { row.reportStep = known.position; newerStep = known; continue; }
    const previous = newerStep && steps[(newerStep.position + steps.length - 2) % steps.length];
    newerStep = null;
    if ((newer && (newer.batDau < row.hoanThanh || newer.hoanThanh === row.hoanThanh)) ||
        (older && (older.hoanThanh > row.batDau || older.hoanThanh === row.hoanThanh))) continue;
    const before = maintenanceReportCloseSnapshot_(row);
    const grades = byGrade.get(row.capBd) || [];
    let step = null;
    if (before !== undefined) {
      if (Number.isInteger(before?.step) && before.step >= 0 && before.step <= steps.length && before.cap === row.capBd) {
        const saved = steps[maintenanceNextCyclePosition_(before.step, steps.length) - 1];
        if (saved.capBd === row.capBd) step = saved;
      }
    } else if (grades.length === 1) {
      step = grades[0];
    } else if (previous?.capBd === row.capBd && matchesNextDue && matchesNextDue(row, previous.position, newer)) {
      // A03 có thể lặp. Mốc kế hoạch của kỳ liền sau xác nhận hai nhật ký nối tiếp nhau.
      step = previous;
    }
    if (missing.delete(step)) step.historyRecordId = row.maNkBd;
    if (step) row.reportStep = step.position;
    newerStep = step;
  }
}

function getMaintenanceReportPtDetails(startDate, endDate, maPt) {
  requireManagerSession_();
  const code = maintenanceNormalize_(maPt);
  if (!code) throw new Error('Vui lòng chọn Mã PT cần xem.');
  const cacheEntry = maintenanceGetReportCache_('maintenance_report_pt_cycles_v8_period_step', { from: startDate, to: endDate, maPt: code }, true);
  if (cacheEntry.hit) return maintenanceSerializableForClient_(cacheEntry.value);
  const range = maintenanceReportDateRange_(startDate, endDate);
  const history = maintenanceReportHistory_();
  const completed = maintenanceCompletedReportRows_(null, code, history)
    .sort((a,b) => b.hoanThanh.localeCompare(a.hoanThanh) || b.maNkBd.localeCompare(a.maNkBd));
  const rows = completed.filter(row => {
    const end = maintenanceDate_(row.hoanThanh);
    return end >= range.start && end <= range.end;
  });
  const inRange = new Set(rows.map(row => row.maNkBd));
  const pausedRows = maintenancePausedReportRows_(code, history);
  const mainRecordIds = new Set(maintenanceRows_(SHEET_NAMES.NK_BD, false).map(function(row) { return maintenanceNormalize_(row.Ma_NK_BD); }));
  const mainSessionIds = new Set(maintenanceRows_(SHEET_NAMES.LS_PHIEN_BD, false).map(function(row) { return maintenanceNormalize_(row.Ma_Phien_BD); }));
  const meterRows = maintenanceReportMeterReader_();
  const isEditable = summary => mainRecordIds.has(summary.maNkBd) && (summary.sessions || []).every(function(row) {
      return mainSessionIds.has(maintenanceNormalize_(row.Ma_Phien_BD));
  });
  const detail = function(summary) {
    summary.editable = isEditable(summary);
    return maintenanceReportDetail_(summary, meterRows(summary));
  };
  const equipment = history.equipmentMap[code];
  const configs = maintenanceRows_(SHEET_NAMES.DM_CAP_BD, false);
  const cycles = maintenanceRows_(SHEET_NAMES.KH_BD_PT, false).filter(function(plan) {
    return maintenanceNormalize_(plan.Ma_PT_Ref) === code && maintenanceUpper_(plan.Trang_Thai) !== MAINTENANCE_STATUS.STOPPED_PLAN &&
      !(maintenanceEngineWithCommon_(equipment) && maintenancePhaseSlot_(plan.Phan_He) === 'DONG_CO' && !maintenanceIsPostOverhaulPlan_(plan));
  }).map(function(plan) {
    const special = maintenanceIsPostOverhaulPlan_(plan);
    const applicable = equipment && !special ? maintenanceConfigsForCycle_(plan, equipment, configs) : [];
    const cycleType = applicable.length ? maintenanceUpper_(applicable[0].Loai_Chu_Ky) : '';
    let sequence = [];
    let currentStep = Math.max(0, parseInt(plan.Buoc_Chu_Ky_Hien_Tai, 10) || 0);
    if (cycleType === 'GIO') {
      const state = maintenanceHourlyCycleState_(applicable);
      if (state) {
        currentStep = Math.min(currentStep,state.maxMultiple);
        const sequenceLength=state.maxMultiple;
        for (let position = 1; position <= state.maxMultiple; position++) {
          sequence.push({
            position: position,
            capBd: maintenanceCycleCapAtPosition_(state, position),
            state: position === currentStep % sequenceLength + 1 ? 'KE_TIEP' : position <= currentStep ? 'HOAN_THANH' : 'CHO'
          });
        }
      }
    } else if (applicable.length) {
      const state = maintenanceCycleState_(applicable);
      currentStep = Math.min(currentStep,state.rows.length);
      const sequenceLength=state.rows.length;
      sequence = state.rows.map(function(config, index) {
        const position = index + 1;
        return {
          position: position,
          capBd: maintenanceCap_(config.Cap_BD),
          state: position === currentStep % sequenceLength + 1 ? 'KE_TIEP' : position <= currentStep ? 'HOAN_THANH' : 'CHO'
        };
      });
    }
    const cycle = {
      maKhBd: maintenanceNormalize_(plan.Ma_KH_BD),
      phanHe: maintenanceStoredPhase_(plan.Phan_He, 'KH_BD_PT ' + maintenanceNormalize_(plan.Ma_KH_BD)),
      loaiChuKy: special ? 'SAU_DAI_TU' : cycleType,
      buocHienTai: currentStep,
      soBuocChuKy: sequence.length,
      capKeTiep: special ? 'Sau đại tu' : maintenanceCap_(plan.Cap_Ke_Tiep),
      mocGioDenHan: maintenanceNumber_(plan.Moc_Gio_Den_Han),
      ngayDenHan: maintenanceIso_(plan.Ngay_Den_Han),
      sequence: sequence
    };
    maintenanceReportLinkCycle_(cycle, completed, pausedRows, (row, position, newer, positionConfirmed) => {
      const cap = newer ? newer.capBd : cycle.capKeTiep;
      const due = newer ? newer.mocGioDenHan : cycle.mocGioDenHan;
      const date = newer ? newer.ngayDenHan : cycle.ngayDenHan;
      const base = row.sessions[0];
      if (!base || (!date && due == null)) return false;
      const meter = maintenanceNumber_(base.CS_Gio_BD);
      try {
        const rows = cycleType === 'GIO' ? meterRows(row, true) : [];
        const at = newer ? newer.batDau : new Date();
        const translated = cycleType === 'GIO' ? maintenanceTranslateMeterAcrossReplacements_(code, meter, row.batDau, row.hoanThanh, rows, row.phanHe).value : null;
        const after = calculateNextMaintenancePlan_(Object.assign({}, plan, { Buoc_Chu_Ky_Hien_Tai: position - 1 }), equipment, configs, translated, row.hoanThanh);
        if (!positionConfirmed && after.Cap_Ke_Tiep !== cap) return false;
        if (cycleType === 'THANG') return !!date && maintenanceIso_(after.Ngay_Den_Han) === date;
        // Nếu thay đồng hồ sau khi chốt thì mốc kế tiếp đã chuyển sang hệ chỉ số khác.
        if (maintenanceHasMeterReplacement_(code, row.hoanThanh, at, rows, row.phanHe)) return false;
        return due != null && Math.abs(after.Moc_Gio_Den_Han - due) < 0.000001;
      } catch (_) { return false; }
    });
    return cycle;
  }).sort(function(a, b) { return a.phanHe.localeCompare(b.phanHe, 'vi'); });
  const details = rows.map(detail);
  const pausedDetails = pausedRows.map(detail);
  const allOverhauls = maintenanceHistoryRows_(SHEET_NAMES.LS_DAI_TU_DC, false);
  const overhauls = allOverhauls.filter(function(row) {
    const started = maintenanceDate_(row.Ngay_Gio_BD_Dai_Tu);
    return maintenanceUpper_(row.Ma_PT_Ref) === maintenanceUpper_(code) && started &&
      started >= range.start && started <= range.end;
  }).map(function(row) {
    const used = maintenanceEngineHoursSincePreviousOverhaul_(row, allOverhauls);
    const previous = maintenancePreviousOverhaul_(row, allOverhauls);
    return {
      maDaiTu: maintenanceNormalize_(row.Ma_Dai_Tu),
      lanDaiTuTruoc: previous ? maintenanceNormalize_(previous.Ma_Dai_Tu) : '',
      hoanThanhLanTruoc: previous ? maintenanceIso_(previous.Ngay_Gio_HT_Dai_Tu) : '',
      chiSoHoanThanhLanTruoc: previous ? maintenanceNumber_(previous.CS_Gio_HT_Dai_Tu) : null,
      chiSoBatDau: maintenanceNumber_(row.CS_Gio_BD_Dai_Tu),
      batDau: maintenanceIso_(row.Ngay_Gio_BD_Dai_Tu),
      hoanThanh: maintenanceIso_(row.Ngay_Gio_HT_Dai_Tu),
      gioSuDungDongCo: used,
      gioSuDungLabel: used == null ? 'Chưa đủ lịch sử đại tu trước' : (Math.round(used * 100) / 100) + ' giờ',
      maNkScRef: maintenanceNormalize_(row.Ma_NK_SC_Ref),
      trangThai: maintenanceOverhaulStatus_(row, history.records)
    };
  }).sort(function(a, b) { return String(b.batDau).localeCompare(String(a.batDau)); });
  const outsidePeriods = completed.filter(row => !inRange.has(row.maNkBd)).map(row => ({
    maNkBd:row.maNkBd, maKhBd:row.maKhBd, reportStep:row.reportStep || null, maPt:row.maPt, phanHe:row.phanHe, capBd:row.capBd, trangThai:row.trangThai,
    batDau:row.batDau, hoanThanh:row.hoanThanh, soPhien:row.soPhien, editable:isEditable(row),
    tongGioBaoDuong:row.tongGioBaoDuong, lateness:row.lateness
  }));
  const result = maintenanceSerializableForClient_({ periods: details, pausedPeriods: pausedDetails, outsidePeriods, cycles, overhauls });
  return maintenanceSaveReportCache_(cacheEntry, result);
}

/**
 * Gộp các khoảng thời gian bảo dưỡng của cùng PT để một phút không bị tính
 * hai lần khi dữ liệu phiên vô tình giao nhau. Phiên đang mở chỉ tính đến
 * thời điểm hiện tại hoặc cuối kỳ, tùy thời điểm nào đến trước.
 */
function maintenancePerformanceHoursByPt_(startDate, endDate, records, sessions) {
  const start = maintenanceDate_(startDate);
  const end = maintenanceDate_(endDate);
  if (!start || !end) throw new Error('Khoảng ngày báo cáo không hợp lệ.');
  start.setHours(0, 0, 0, 0);
  end.setHours(23, 59, 59, 999);
  if (start.getTime() > end.getTime()) throw new Error('Từ ngày không được sau Đến ngày.');

  const effectiveEndMs = Math.min(end.getTime(), Date.now());
  const recordMap = {};
  (records || []).forEach(function(record) {
    const id = maintenanceNormalize_(record.Ma_NK_BD);
    if (!id || maintenanceUpper_(record.Trang_Thai) === MAINTENANCE_STATUS.CANCELLED) return;
    recordMap[id] = maintenanceNormalize_(record.Ma_PT_Ref);
  });

  const intervalsByPt = {};
  (sessions || []).forEach(function(session) {
    if (maintenanceSessionCancelled_(session)) return;
    const maPt = recordMap[maintenanceNormalize_(session.Ma_NK_BD_Ref)];
    const sessionStart = maintenanceDate_(session.Ngay_Gio_BD);
    if (!maPt || !sessionStart) return;
    const sessionEnd = maintenanceDate_(session.Ngay_Gio_KT);
    const fromMs = Math.max(start.getTime(), sessionStart.getTime());
    const toMs = Math.min(effectiveEndMs, sessionEnd ? sessionEnd.getTime() : effectiveEndMs);
    if (toMs <= fromMs) return;
    if (!intervalsByPt[maPt]) intervalsByPt[maPt] = [];
    intervalsByPt[maPt].push([fromMs, toMs]);
  });

  const result = {};
  Object.keys(intervalsByPt).forEach(function(maPt) {
    const intervals = intervalsByPt[maPt].sort(function(a, b) { return a[0] - b[0] || a[1] - b[1]; });
    let totalMs = 0;
    let current = intervals[0].slice();
    for (let i = 1; i < intervals.length; i++) {
      const next = intervals[i];
      if (next[0] <= current[1]) current[1] = Math.max(current[1], next[1]);
      else {
        totalMs += current[1] - current[0];
        current = next.slice();
      }
    }
    totalMs += current[1] - current[0];
    result[maPt] = totalMs / 36e5;
  });
  return result;
}

/**
 * Gộp các khoảng dừng SC ĐX/CĐ của cùng PT. Báo cáo hiệu suất
 * hiện hành không bị thay đổi; phép gộp này chỉ phục vụ báo cáo
 * kết hợp để một phút PT dừng không bị tính nhiều lần.
 */
function maintenancePerformanceRepairHoursByPt_(startDate, endDate, repairs) {
  const start = maintenanceDate_(startDate);
  const end = maintenanceDate_(endDate);
  if (!start || !end) throw new Error('Khoảng ngày báo cáo không hợp lệ.');
  start.setHours(0, 0, 0, 0);
  end.setHours(23, 59, 59, 999);
  const effectiveEndMs = Math.min(end.getTime(), Date.now());
  const intervalsByPt = {};
  (repairs || []).forEach(function(row) {
    const type = maintenanceNormalize_(row.Loai_SC);
    if (type !== 'Đột xuất (Đang hoạt động)' && type !== 'Chủ động (Không hoạt động)') return;
    const maPt = maintenanceNormalize_(row.Ma_PT_Ref);
    const from = maintenanceDate_(row.Ngay_Gio_BD);
    if (!maPt || !from) return;
    const stopStatus = maintenanceNormalize_(row.Trang_Thai).toLowerCase();
    const completed = stopStatus === 'hoàn thành' || stopStatus === 'đã chuyển đổi';
    const parsedEnd = completed ? maintenanceDate_(row.Ngay_Gio_HT) : null;
    if (completed && (!parsedEnd || parsedEnd < from)) throw new Error('Phiếu ' + row.Ma_NK + ': thiếu hoặc sai giờ kết thúc sửa chữa.');
    const fromMs = Math.max(start.getTime(), from.getTime());
    const toMs = Math.min(effectiveEndMs, parsedEnd ? parsedEnd.getTime() : effectiveEndMs);
    if (toMs <= fromMs) return;
    if (!intervalsByPt[maPt]) intervalsByPt[maPt] = [];
    intervalsByPt[maPt].push([fromMs, toMs]);
  });
  const result = {};
  Object.keys(intervalsByPt).forEach(function(maPt) {
    const intervals = intervalsByPt[maPt].sort(function(a, b) { return a[0] - b[0] || a[1] - b[1]; });
    let total = 0;
    let current = intervals[0].slice();
    for (let i = 1; i < intervals.length; i++) {
      const next = intervals[i];
      if (next[0] <= current[1]) current[1] = Math.max(current[1], next[1]);
      else { total += current[1] - current[0]; current = next.slice(); }
    }
    total += current[1] - current[0];
    result[maPt] = total / 36e5;
  });
  return result;
}

function maintenancePerformanceGroupRows_(rows) {
  const grouped = {};
  (rows || []).forEach(function(row) {
    const key = row.nhomPt || 'Chưa xác định';
    if (!grouped[key]) grouped[key] = { nhomPt: key, soPt: 0, soPtDuDuLieu: 0, gioHoatDong: 0, gioDungSuaChua: 0, gioBdTrongKy: 0 };
    const target = grouped[key];
    target.soPt++;
    if (row.gioHoatDong != null && row.opAvailTongHop != null) {
      target.soPtDuDuLieu++;
      target.gioHoatDong += Number(row.gioHoatDong || 0);
      target.gioDungSuaChua += Number(row.gioDungSuaChua || 0);
      target.gioBdTrongKy += Number(row.gioBdTrongKy || 0);
    }
  });
  return Object.keys(grouped).map(function(key) {
    const row = grouped[key];
    const repairBase = row.gioHoatDong + row.gioDungSuaChua;
    const total = repairBase + row.gioBdTrongKy;
    row.opAvailSuaChua = repairBase > 0 ? row.gioHoatDong / repairBase : null;
    row.opAvailTongHop = total > 0 ? row.gioHoatDong / total : null;
    row.tyLeDungSuaChua = total > 0 ? row.gioDungSuaChua / total : null;
    row.tyLeDungBaoDuong = total > 0 ? row.gioBdTrongKy / total : null;
    row.tyLeDungTongHop = total > 0 ? (row.gioDungSuaChua + row.gioBdTrongKy) / total : null;
    return row;
  }).sort(function(a, b) { return a.nhomPt.localeCompare(b.nhomPt, 'vi'); });
}

function maintenancePerformanceReportDependencies_() {
  let sheets = maintenanceReportCacheSheets_(true).concat([
    SHEET_NAMES.NK_SC,
    SHEET_NAMES.CONFIG_AGE_FACTORS
  ]);
  if (typeof getPerformanceRepairSheetNames_ === 'function') sheets = sheets.concat(getPerformanceRepairSheetNames_());
  if (typeof getHourReportDependencySheetNames_ === 'function') sheets = sheets.concat(getHourReportDependencySheetNames_());
  return Array.from(new Set(sheets.filter(Boolean)));
}

/**
 * Báo cáo riêng kết hợp hiệu suất sửa chữa đã nghiệm thu với thời gian BD.
 * Báo cáo không thay đổi MTTR/MTBF/MBI/Tech Avail/Op Avail hiện hành.
 */
function getMaintenancePerformanceReportData(startDate, endDate, nhomPtFilter) {
  requireManagerSession_();
  const reportEndDay = maintenanceDate_(endDate);
  if (!reportEndDay) throw new Error('Khoảng ngày báo cáo không hợp lệ.');
  const selectedGroup = maintenanceNormalize_(nhomPtFilter);
  const cacheEntry = typeof tryGetReportResultCache_ === 'function'
    ? tryGetReportResultCache_(
      'maintenance_performance_report_v3_converted_stop',
      { from: startDate, to: endDate, group: selectedGroup, currentMinute: reportEndDay.getTime() >= new Date().setHours(0, 0, 0, 0) ? Math.floor(Date.now() / 60000) : null },
      maintenancePerformanceReportDependencies_()
    )
    : { hit: false, key: null, value: null };
  if (cacheEntry.hit) return maintenanceSerializableForClient_(cacheEntry.value);

  const range = maintenanceReportDateRange_(startDate, endDate);
  // Dùng lại đúng kết quả tính sửa chữa hiện hành; chỉ đọc các trường số thô
  // bổ sung để ghép thời gian BD, không tính lại hoặc thay đổi điểm hiệu suất.
  const performance = generatePerformanceSummary(startDate, endDate, selectedGroup || '', { includeRawAvailability: true });
  const performanceRows = Array.isArray(performance && performance.reportData) ? performance.reportData : [];
  const equipmentRows = maintenanceRows_(SHEET_NAMES.DM_PT, false).filter(function(row) {
    return typeof isEquipmentAssignable_ !== 'function' || isEquipmentAssignable_(row);
  });
  const equipmentMap = {};
  const groups = {};
  equipmentRows.forEach(function(row) {
    const maPt = maintenanceNormalize_(row.Ma_PT);
    const group = maintenanceNormalize_(row.Nhom_PT);
    if (maPt) equipmentMap[maPt] = row;
    if (group) groups[group] = true;
  });

  const records = maintenanceHistoryRows_(SHEET_NAMES.NK_BD, false);
  const sessions = maintenanceHistoryRows_(SHEET_NAMES.LS_PHIEN_BD, false);
  const maintenanceHoursByPt = maintenancePerformanceHoursByPt_(startDate, endDate, records, sessions);
  let mergedRepairHoursByPt = null;
  if (typeof getPerformanceOverlapRepairData_ === 'function') {
    mergedRepairHoursByPt = maintenancePerformanceRepairHoursByPt_(
      startDate,
      endDate,
      getPerformanceOverlapRepairData_(startDate, endDate, typeof getPerformanceRepairSheetNames_ === 'function' ? getPerformanceRepairSheetNames_() : null)
    );
  }
  const history = maintenanceReportHistory_(maintenanceEquipmentMap_(), sessions, records);
  const completedRows = maintenanceCompletedReportRows_(range, '', history);
  const completedByPt = {};
  completedRows.forEach(function(row) {
    if (selectedGroup && row.nhomPt !== selectedGroup) return;
    if (!completedByPt[row.maPt]) {
      completedByPt[row.maPt] = {
        completed: 0,
        completedHours: 0,
        late: 0,
        onTime: 0,
        knownDue: 0
      };
    }
    const aggregate = completedByPt[row.maPt];
    aggregate.completed++;
    aggregate.completedHours += Number(row.tongGioBaoDuong || 0);
    const latenessType = String(row.lateness && row.lateness.type || 'CHUA_XAC_DINH');
    if (latenessType === 'QUA_HAN') {
      aggregate.late++;
      aggregate.knownDue++;
    } else if (latenessType === 'SOM' || latenessType === 'DUNG_HAN') {
      aggregate.onTime++;
      aggregate.knownDue++;
    }
  });

  const rowMap = {};
  performanceRows.forEach(function(row) {
    rowMap[maintenanceNormalize_(row.Ma_PT)] = row;
  });
  const candidateCodes = {};
  Object.keys(rowMap).forEach(function(code) { candidateCodes[code] = true; });
  Object.keys(maintenanceHoursByPt).forEach(function(code) { candidateCodes[code] = true; });
  Object.keys(completedByPt).forEach(function(code) { candidateCodes[code] = true; });

  const rows = Object.keys(candidateCodes).map(function(maPt) {
    const equipment = equipmentMap[maPt];
    if (!equipment) return null;
    const group = maintenanceNormalize_(equipment.Nhom_PT);
    if (selectedGroup && group !== selectedGroup) return null;
    const performanceRow = rowMap[maPt] || {};
    const completed = completedByPt[maPt] || { completed: 0, completedHours: 0, late: 0, onTime: 0, knownDue: 0 };
    const maintenanceHours = Number(maintenanceHoursByPt[maPt] || 0);
    const uptime = performanceRow.Gio_hoat_dong_raw == null ? null : Number(performanceRow.Gio_hoat_dong_raw);
    const repairDowntime = mergedRepairHoursByPt
      ? Number(mergedRepairHoursByPt[maPt] || 0)
      : (performanceRow.Gio_dung_SC_DX_CD_raw == null ? null : Number(performanceRow.Gio_dung_SC_DX_CD_raw));
    const validHours = Number.isFinite(uptime) && uptime > 0 && Number.isFinite(repairDowntime);
    const repairDenominator = validHours ? uptime + repairDowntime : 0;
    const combinedDenominator = validHours ? repairDenominator + maintenanceHours : 0;
    const opAvailRepair = validHours && repairDenominator > 0 ? uptime / repairDenominator : null;
    const opAvailCombined = validHours && combinedDenominator > 0 ? uptime / combinedDenominator : null;
    const repairStopRate = validHours && combinedDenominator > 0 ? repairDowntime / combinedDenominator : null;
    const maintenanceStopRate = validHours && combinedDenominator > 0 ? maintenanceHours / combinedDenominator : null;
    const totalStopRate = validHours && combinedDenominator > 0 ? (repairDowntime + maintenanceHours) / combinedDenominator : null;
    const availabilityImpact = opAvailRepair !== null && opAvailCombined !== null ? opAvailRepair - opAvailCombined : null;
    return {
      maPt: maPt,
      tenPt: maintenanceNormalize_(equipment.Ten_PT),
      nhomPt: group,
      gioHoatDong: validHours ? uptime : null,
      gioDungSuaChua: validHours ? repairDowntime : null,
      soLanBdHoanThanh: completed.completed,
      gioBdTrongKy: maintenanceHours,
      gioBdHoanThanh: completed.completedHours,
      gioBdTrungBinh: completed.completed ? completed.completedHours / completed.completed : null,
      soLanDungHan: completed.onTime,
      soLanQuaHan: completed.late,
      soLanCoMocHan: completed.knownDue,
      tyLeDungHan: completed.knownDue ? completed.onTime / completed.knownDue : null,
      tyLeDungSuaChua: repairStopRate,
      tyLeDungBaoDuong: maintenanceStopRate,
      tyLeDungTongHop: totalStopRate,
      tyLeGioBd: maintenanceStopRate,
      opAvailSuaChua: opAvailRepair,
      opAvailTongHop: opAvailCombined,
      mucGiamOpAvail: availabilityImpact,
      trangThaiDuLieu: validHours ? 'Đủ dữ liệu' : (performanceRow.Trang_Thai_Du_Lieu || 'Dữ liệu giờ chưa hợp lệ')
    };
  }).filter(Boolean).sort(function(a, b) {
    return a.nhomPt.localeCompare(b.nhomPt, 'vi') || a.maPt.localeCompare(b.maPt, 'vi', { numeric: true });
  });

  const validRows = rows.filter(function(row) { return row.gioHoatDong != null && row.opAvailTongHop != null; });
  const totalUptime = validRows.reduce(function(sum, row) { return sum + Number(row.gioHoatDong || 0); }, 0);
  const totalRepairDowntime = validRows.reduce(function(sum, row) { return sum + Number(row.gioDungSuaChua || 0); }, 0);
  const totalMaintenanceHours = rows.reduce(function(sum, row) { return sum + Number(row.gioBdTrongKy || 0); }, 0);
  const totalMaintenanceHoursForAvailability = validRows.reduce(function(sum, row) { return sum + Number(row.gioBdTrongKy || 0); }, 0);
  const repairDenominator = totalUptime + totalRepairDowntime;
  // Chỉ các PT đủ dữ liệu giờ mới tham gia Availability tổng hợp; giờ BD
  // của PT thiếu mốc giờ vẫn hiển thị nhưng không được kéo giảm tỷ lệ chung.
  const combinedDenominator = repairDenominator + totalMaintenanceHoursForAvailability;
  const groupRows = maintenancePerformanceGroupRows_(rows);
  const result = maintenanceSerializableForClient_({
    groups: Object.keys(groups).sort(function(a, b) { return a.localeCompare(b, 'vi'); }),
    rows: rows,
    groupRows: groupRows,
    cards: {
      opAvailRepair: repairDenominator > 0 ? totalUptime / repairDenominator : null,
      opAvailCombined: combinedDenominator > 0 ? totalUptime / combinedDenominator : null,
      repairStopRate: combinedDenominator > 0 ? totalRepairDowntime / combinedDenominator : null,
      maintenanceStopRate: combinedDenominator > 0 ? totalMaintenanceHoursForAvailability / combinedDenominator : null,
      totalStopRate: combinedDenominator > 0 ? (totalRepairDowntime + totalMaintenanceHoursForAvailability) / combinedDenominator : null,
      validPtCount: validRows.length
    },
    calculation: {
      opAvailRepair: 'Giờ HĐ / (Giờ HĐ + Giờ dừng SC ĐX/CĐ). Càng lớn thường càng tốt.',
      opAvailCombined: 'Giờ HĐ / (Giờ HĐ + Giờ dừng SC ĐX/CĐ + Giờ BD thực tế). Càng lớn thường càng tốt; cần đọc cùng kế hoạch BD.',
      repairStopRate: 'Giờ dừng SC / (Giờ HĐ + Giờ dừng SC + Giờ BD thực tế). Càng nhỏ thường càng tốt.',
      maintenanceStopRate: 'Giờ BD thực tế / (Giờ HĐ + Giờ dừng SC + Giờ BD thực tế). Bằng 0 có thể là chưa phát sinh BD, không tự động được xem là tốt.',
      totalStopRate: '(Giờ dừng SC + Giờ BD thực tế) / tổng thời gian được ghi nhận. Càng nhỏ thường càng tốt nhưng vẫn phải bảo đảm kế hoạch BD.'
    }
  });
  if (typeof saveReportResultCache_ === 'function') saveReportResultCache_(cacheEntry, result, 600);
  return result;
}

function getMaintenanceTimeline(maNkBd) {
  requireManagerSession_();
  const id = maintenanceNormalize_(maNkBd);
  const equipmentMap = maintenanceEquipmentMap_();
  const record = maintenanceFindBy_(maintenanceHistoryRows_(SHEET_NAMES.NK_BD, false), 'Ma_NK_BD', id);
  if (!record) throw new Error('Không tìm thấy lần bảo dưỡng ' + id + '.');
  const summary = maintenanceRecordSummary_(record, maintenanceHistoryRows_(SHEET_NAMES.LS_PHIEN_BD, false), equipmentMap[maintenanceUpper_(record.Ma_PT_Ref)]);
  const meterRows = maintenanceReportMeterReader_();
  const detail = maintenanceReportDetail_(summary, meterRows(summary));
  return maintenanceSerializableForClient_({
    summary: Object.assign({}, summary, { sessions: summary.sessions.map(row => Object.assign({}, row, { Ghi_Chu: maintenanceSessionNote_(row.Ghi_Chu) })) }),
    pauseHours: detail.pauseHours,
    pauseOperatingHours: detail.pauseOperatingHours,
    sessions: detail.sessions,
    cancelledSessions: detail.cancelledSessions
  });
}

// Chỉ chỉnh các hàng còn ở sheet chính; các sheet lưu trữ theo năm được xem độc lập.
function updateCompletedMaintenanceRecord(input) {
  requireManagerSession_();
  const data = input || {};
  const recordId = maintenanceNormalize_(data.maNkBd);
  const sessionId = maintenanceNormalize_(data.maPhienBd);
  if (!recordId || !sessionId) return { success: false, message: 'Thiếu mã lần hoặc mã phiên bảo dưỡng.' };
  try {
    return runSheetWriteTransaction_(function() {
      const records = maintenanceRows_(SHEET_NAMES.NK_BD, true);
      const sessions = maintenanceRows_(SHEET_NAMES.LS_PHIEN_BD, true);
      const record = maintenanceFindBy_(records, 'Ma_NK_BD', recordId);
      const session = maintenanceFindBy_(sessions, 'Ma_Phien_BD', sessionId);
      if (!record || !session || maintenanceSessionCancelled_(session) || maintenanceNormalize_(session.Ma_NK_BD_Ref) !== recordId) {
        throw new Error('Dữ liệu đã lưu trữ theo năm hoặc không còn ở sheet chính; chỉ được xem.');
      }
      const recordStatus = maintenanceUpper_(record.Trang_Thai);
      if ([MAINTENANCE_STATUS.COMPLETED, MAINTENANCE_STATUS.PAUSED].indexOf(recordStatus) === -1 || !maintenanceDate_(session.Ngay_Gio_KT)) {
        throw new Error('Chỉ sửa phiên đã đóng của lần bảo dưỡng hoàn thành hoặc đang tạm dừng.');
      }
      const sameRecord = sessions.filter(function(row) { return !maintenanceSessionCancelled_(row) && maintenanceNormalize_(row.Ma_NK_BD_Ref) === recordId; });
      if (sameRecord.some(function(row) { return !maintenanceDate_(row.Ngay_Gio_KT); })) throw new Error('Lần bảo dưỡng còn phiên chưa kết thúc.');
      const start = maintenanceDate_(data.batDau);
      const end = maintenanceDate_(data.ketThuc);
      const meter = maintenanceNumber_(data.chiSo);
      if (!start || !end || meter == null || meter < 0) throw new Error('Cần nhập đủ ngày giờ và chỉ số đồng hồ không âm.');
      if (start.getTime() > Date.now() || end.getTime() > Date.now()) throw new Error('Ngày giờ bảo dưỡng không được nằm trong tương lai.');
      if (end.getTime() - start.getTime() < 60000) throw new Error('Phiên phải kết thúc sau khi bắt đầu ít nhất 1 phút.');
      const proposed = sameRecord.map(function(row) {
        return maintenanceNormalize_(row.Ma_Phien_BD) === sessionId
          ? Object.assign({}, row, { Ngay_Gio_BD: start, Ngay_Gio_KT: end, CS_Gio_BD: meter, CS_Gio_KT: meter }) : row;
      }).sort(function(a, b) { return maintenanceDate_(a.Ngay_Gio_BD) - maintenanceDate_(b.Ngay_Gio_BD); });
      for (let i = 1; i < proposed.length; i++) {
        if (maintenanceDate_(proposed[i].Ngay_Gio_BD) < maintenanceDate_(proposed[i - 1].Ngay_Gio_KT)) {
          throw new Error('Thời gian phiên chồng lấn phiên liền trước.');
        }
        if (maintenanceNumber_(session.CS_Gio_BD) !== meter &&
          maintenanceOperatingHoursAcrossReplacements_(record.Ma_PT_Ref, proposed[i - 1].CS_Gio_KT, proposed[i].CS_Gio_BD,
            maintenanceDate_(proposed[i - 1].Ngay_Gio_KT), maintenanceDate_(proposed[i].Ngay_Gio_BD), null, record.Phan_He) == null) {
          throw new Error('Chỉ số giữa các phiên không khớp lịch sử thay đồng hồ.');
        }
      }
      const oldOrder = sameRecord.slice().sort(function(a, b) { return maintenanceDate_(a.Ngay_Gio_BD) - maintenanceDate_(b.Ngay_Gio_BD); });
      if (oldOrder.map(function(row) { return maintenanceNormalize_(row.Ma_Phien_BD); }).join('|') !== proposed.map(function(row) { return maintenanceNormalize_(row.Ma_Phien_BD); }).join('|')) {
        throw new Error('Không được đảo thứ tự các phiên đã ghi nhận.');
      }
      const dueMeter = maintenanceNumber_(data.mocGioDenHan);
      const dueDate = maintenanceDate_(data.ngayDenHan);
      const isHourly = maintenanceNumber_(record.Moc_Gio_Den_Han_KH) != null;
      if (isHourly ? (dueMeter == null || dueMeter < 0) : !dueDate) throw new Error('Mốc đến hạn kế hoạch không hợp lệ.');
      const recordPatch = {
        Moc_Gio_Den_Han_KH: isHourly ? dueMeter : '',
        Ngay_Den_Han_KH: isHourly ? '' : dueDate,
        Ly_Do_Qua_Han: maintenanceNormalize_(data.lyDoQuaHan)
      };
      const closeSnapshot = MAINTENANCE_CLOSE_SNAPSHOT_.exec(maintenanceNormalize_(session.Ghi_Chu));
      let note = maintenanceSessionNote_(data.ghiChu);
      if (maintenanceSessionNote_(session.Ghi_Chu).startsWith(MAINTENANCE_COMBINED_NOTE_) && !note.startsWith(MAINTENANCE_COMBINED_NOTE_)) {
        note = [MAINTENANCE_COMBINED_NOTE_, note].filter(Boolean).join(' | ');
      }
      const sessionPatch = { Ngay_Gio_BD: start, CS_Gio_BD: meter, Ngay_Gio_KT: end, CS_Gio_KT: meter, Ghi_Chu: maintenanceSessionNote_(note, closeSnapshot && closeSnapshot[1]) };
      const allHistory = maintenanceHistoryRows_(SHEET_NAMES.NK_BD, false);
      const sessionsByRecord = maintenanceSessionsByRecord_(maintenanceHistoryRows_(SHEET_NAMES.LS_PHIEN_BD, false));
      const samePlan = allHistory.filter(function(row) {
        return maintenanceNormalize_(row.Ma_KH_BD_Ref) === maintenanceNormalize_(record.Ma_KH_BD_Ref) &&
          maintenanceNormalize_(row.Ma_NK_BD) !== recordId && maintenanceUpper_(row.Trang_Thai) !== MAINTENANCE_STATUS.CANCELLED;
      });
      const oldLast = oldOrder[oldOrder.length - 1];
      const oldCompletion = maintenanceDate_(oldLast.Ngay_Gio_KT);
      const newFirst = maintenanceDate_(proposed[0].Ngay_Gio_BD);
      const newLast = maintenanceDate_(proposed[proposed.length - 1].Ngay_Gio_KT);
      const hasLater = samePlan.some(function(row) {
        const related = (sessionsByRecord.get(maintenanceNormalize_(row.Ma_NK_BD)) || []).filter(item => !maintenanceSessionCancelled_(item));
        const starts = related.map(function(item) { return maintenanceDate_(item.Ngay_Gio_BD); }).filter(Boolean);
        const ends = related.map(function(item) { return maintenanceDate_(item.Ngay_Gio_KT); }).filter(Boolean);
        if (!starts.length) return false;
        const firstAt = new Date(Math.min.apply(null, starts));
        const lastAt = ends.length ? new Date(Math.max.apply(null, ends)) : null;
        if (firstAt >= oldCompletion && newLast > firstAt) throw new Error('Thời gian sửa chồng lên lần bảo dưỡng kế tiếp.');
        if (lastAt && lastAt <= maintenanceDate_(oldOrder[0].Ngay_Gio_BD) && newFirst < lastAt) throw new Error('Thời gian sửa chồng lên lần bảo dưỡng trước.');
        return firstAt >= oldCompletion;
      });
      const firstChanged = maintenanceDate_(oldOrder[0].Ngay_Gio_BD).getTime() !== maintenanceDate_(proposed[0].Ngay_Gio_BD).getTime() ||
        maintenanceNumber_(oldOrder[0].CS_Gio_BD) !== maintenanceNumber_(proposed[0].CS_Gio_BD);
      const completionChanged = oldCompletion.getTime() !== maintenanceDate_(proposed[proposed.length - 1].Ngay_Gio_KT).getTime();
      let planPatch = null;
      let planPatchId = maintenanceNormalize_(record.Ma_KH_BD_Ref);
      let plans;
      if (recordStatus === MAINTENANCE_STATUS.COMPLETED && !hasLater && (firstChanged || completionChanged)) {
        plans = maintenanceRows_(SHEET_NAMES.KH_BD_PT, true);
        const plan = maintenanceFindBy_(plans, 'Ma_KH_BD', record.Ma_KH_BD_Ref);
        if (plan && maintenanceIsPostOverhaulPlan_(plan)) {
          const overhaul = maintenanceFindBy_(maintenanceHistoryRows_(SHEET_NAMES.LS_DAI_TU_DC, false), 'Ma_Dai_Tu', record.Ma_Dai_Tu_Ref);
          const regular = overhaul && maintenanceFindBy_(plans, 'Ma_KH_BD', overhaul.Ma_KH_BD_Ref);
          const equipment = maintenanceEquipmentMap_()[maintenanceUpper_(record.Ma_PT_Ref)];
          const laterRegular = regular && allHistory.some(function(row) {
            if (maintenanceNormalize_(row.Ma_KH_BD_Ref) !== maintenanceNormalize_(regular.Ma_KH_BD)) return false;
            return (sessionsByRecord.get(maintenanceNormalize_(row.Ma_NK_BD)) || []).some(function(item) {
              return !maintenanceSessionCancelled_(item) && maintenanceDate_(item.Ngay_Gio_BD) > oldCompletion;
            });
          });
          if (regular && !laterRegular && !maintenanceEngineWithCommon_(equipment) && maintenancePhaseSlot_(regular.Phan_He) === 'DONG_CO') {
            const configs = maintenanceConfigsForCycle_(regular, equipment, maintenanceRows_(SHEET_NAMES.DM_CAP_BD, true));
            const state = maintenanceCycleState_(configs);
            if (state.type === 'GIO') {
              planPatchId = maintenanceNormalize_(regular.Ma_KH_BD);
              planPatch = { Moc_Gio_Den_Han: maintenanceNumber_(proposed[proposed.length - 1].CS_Gio_KT) + state.baseValue, Ngay_Den_Han: '' };
            }
          }
        }
        if (plan && !maintenanceIsPostOverhaulPlan_(plan) && maintenanceUpper_(plan.Trang_Thai) !== MAINTENANCE_STATUS.STOPPED_PLAN) {
          const equipment = maintenanceEquipmentMap_()[maintenanceUpper_(record.Ma_PT_Ref)];
          const configs = maintenanceConfigsForCycle_(plan, equipment, maintenanceRows_(SHEET_NAMES.DM_CAP_BD, true));
          const type = maintenanceUpper_(configs[0] && configs[0].Loai_Chu_Ky);
          const stepCount = type === 'THANG' ? maintenanceCycleState_(configs).rows.length : Math.max.apply(null, configs.map(function(row) { return Math.max(1, parseInt(row.Boi_So_Moc_Co_So, 10) || 1); }));
          if (!Number.isFinite(stepCount) || stepCount < 1) throw new Error('Không xác định được chu kỳ của mốc kế tiếp.');
          const currentStep = Math.max(0, parseInt(plan.Buoc_Chu_Ky_Hien_Tai, 10) || 0);
          const previousStep = (currentStep - 1 + stepCount) % stepCount;
          const first = proposed[0];
          const newCompletion = maintenanceDate_(proposed[proposed.length - 1].Ngay_Gio_KT);
          const converted = maintenanceTranslateMeterAcrossReplacements_(record.Ma_PT_Ref, maintenanceNumber_(first.CS_Gio_BD), maintenanceDate_(first.Ngay_Gio_BD), newCompletion, null, record.Phan_He);
          const next = calculateNextMaintenancePlan_(Object.assign({}, plan, { Buoc_Chu_Ky_Hien_Tai: previousStep }), equipment, configs, converted.value, newCompletion);
          planPatch = { Moc_Gio_Den_Han: next.Moc_Gio_Den_Han, Ngay_Den_Han: next.Ngay_Den_Han };
        }
      }
      if (!maintenanceUpdateRowStrict_(SHEET_NAMES.NK_BD, 'Ma_NK_BD', recordId, recordPatch, records).success) throw new Error('Không lưu được NK_BD.');
      if (!maintenanceUpdateRowStrict_(SHEET_NAMES.LS_PHIEN_BD, 'Ma_Phien_BD', sessionId, sessionPatch, sessions).success) throw new Error('Không lưu được LS_PHIEN_BD.');
      if (planPatch && !maintenanceUpdateRowStrict_(SHEET_NAMES.KH_BD_PT, 'Ma_KH_BD', planPatchId, planPatch, plans).success) throw new Error('Không cập nhật được mốc kế tiếp.');
      logAuditActionToSheet_('UPDATE', SHEET_NAMES.NK_BD, recordId, 'Sửa NK_BD và phiên ' + sessionId + '; tính lại số liệu báo cáo' + (planPatch ? ' và mốc kế tiếp' : '') + '.');
      return { success: true, message: 'Đã lưu NK_BD và phiên bảo dưỡng; báo cáo' + (planPatch ? ' và mốc kế tiếp' : '') + ' sẽ được tính lại.', nextPlan: planPatch };
    });
  } catch (error) {
    return { success: false, message: error.message };
  }
}

function maintenanceCsvCell_(value) {
  return '"' + String(value == null ? '' : value).replace(/"/g, '""') + '"';
}

function exportMaintenanceReport(startDate, endDate) {
  requireManagerSession_();
  const data = getMaintenanceReportData(startDate, endDate);
  const rows = [['Mã PT', 'Tên PT', 'Nhóm PT', 'Lần BD hoàn thành', 'Tổng giờ bảo dưỡng', 'BD quá hạn (lần)']];
  data.rows.forEach(function(row) {
    rows.push([row.maPt, row.tenPt, row.nhomPt, row.soLanHoanThanh, row.tongGioBaoDuong.toFixed(2), row.soLanQuaHan]);
  });
  return '\uFEFF' + rows.map(function(row) { return row.map(maintenanceCsvCell_).join(','); }).join('\r\n');
}

function exportCurrentMaintenanceStatus() {
  requireManagerSession_();
  const equipmentMap = maintenanceEquipmentMap_();
  const openMap = buildOpenMaintenanceMapByMaPt_();
  const rows = [['STT', 'Mã PT', 'Tên PT', 'Nhóm PT', 'Mã NK-BD', 'Cấp BD', 'Phân hệ', 'Mã phiên', 'Bắt đầu phiên']];
  Object.keys(openMap).sort(function(a, b) { return a.localeCompare(b, 'vi', { numeric: true }); }).forEach(function(maPt, index) {
    const item = openMap[maPt];
    const equipment = equipmentMap[maintenanceUpper_(maPt)] || {};
    rows.push([
      index + 1, maPt, maintenanceNormalize_(equipment.Ten_PT), maintenanceNormalize_(equipment.Nhom_PT),
      maintenanceNormalize_(item.record.Ma_NK_BD), maintenanceCap_(item.record.Cap_BD), maintenancePhaseSlot_(item.record.Phan_He),
      maintenanceNormalize_(item.session.Ma_Phien_BD), maintenanceIso_(item.session.Ngay_Gio_BD)
    ]);
  });
  return '\uFEFF' + rows.map(function(row) { return row.map(maintenanceCsvCell_).join(','); }).join('\r\n');
}

function adjustMaintenancePlansForMeterReplacement_(maPt, oldMeter, newMeter, eventAt, eventId) {
  return maintenanceReconcileMeterReplacementChange_(maPt, null,
    { id: eventId, at: eventAt, oldMeter: oldMeter, newMeter: newMeter }, false);
}

function maintenanceReplacementEventFromRow_(row, usesEngineMeter) {
  const type = usesEngineMeter ? MAINTENANCE_ENGINE_HOUR_TYPES.REPLACEMENT : 'Thay mới đồng hồ giờ HD';
  if (!row || maintenanceNormalize_(row.Loai_Ghi_Nhan) !== type) return null;
  return { id: maintenanceNormalize_(row.Ma_LSGDC || row.Ma_LSGH), at: row.Ngay_Ghi_Nhan, oldMeter: row.Chi_So_Cu, newMeter: row.Chi_So_Moi };
}

/** Caller must hold the common write transaction and call before changing the meter row.
 * Existing plans do not store their creation/rebase date: corrections cannot safely
 * replay a historical offset. Refuse those changes instead of guessing the basis.
 */
function maintenanceReconcileMeterReplacementChange_(maPt, beforeEvent, afterEvent, usesEngineMeter) {
  const code = maintenanceUpper_(maPt);
  const normalizeEvent = function(event) {
    if (!event) return null;
    const at = maintenanceDate_(event.at), oldMeter = maintenanceNumber_(event.oldMeter), newMeter = maintenanceNumber_(event.newMeter);
    if (!at || oldMeter == null || newMeter == null || oldMeter < 0 || newMeter < 0) throw new Error('Dữ liệu quy đổi mốc bảo dưỡng sau thay đồng hồ không hợp lệ.');
    return { id: maintenanceNormalize_(event.id), at: at, oldMeter: oldMeter, newMeter: newMeter };
  };
  if (!code) throw new Error('Thiếu phương tiện cần đối chiếu thay đồng hồ.');
  const before = normalizeEvent(beforeEvent), after = normalizeEvent(afterEvent);
  if (!before && !after) return { adjustedPlans: 0, adjustedOpenRecords: 0 };
  if (before && after && before.at.getTime() === after.at.getTime() && before.oldMeter === after.oldMeter && before.newMeter === after.newMeter) {
    return { adjustedPlans: 0, adjustedOpenRecords: 0 };
  }
  const usesSameMeter = function(row) {
    return maintenanceUpper_(row.Ma_PT_Ref) === code && maintenanceUsesEngineHourMeter_(row.Phan_He, code) === (usesEngineMeter === true);
  };
  const plans = maintenanceRows_(SHEET_NAMES.KH_BD_PT, true).filter(function(plan) {
    const status = maintenanceUpper_(plan.Trang_Thai);
    return usesSameMeter(plan) && maintenanceNumber_(plan.Moc_Gio_Den_Han) != null &&
      (status === MAINTENANCE_STATUS.ACTIVE_PLAN || status === MAINTENANCE_STATUS.PAUSED_PLAN);
  });
  const records = maintenanceHistoryRows_(SHEET_NAMES.NK_BD, true).filter(usesSameMeter);
  const openRecords = records.filter(function(record) {
    const status = maintenanceUpper_(record.Trang_Thai);
    return status === MAINTENANCE_STATUS.IN_PROGRESS || status === MAINTENANCE_STATUS.PAUSED;
  });
  if (before) {
    if (plans.length || openRecords.length) {
      throw new Error('Không thể sửa hoặc xóa sự kiện thay đồng hồ ' + before.id + ' khi còn mốc bảo dưỡng liên quan: chưa xác định chắc mốc đã được thiết lập lại sau sự kiện. Hãy kiểm tra cơ sở mốc trong chức năng điều chỉnh bảo dưỡng; không sửa trực tiếp sheet.');
    }
    return { adjustedPlans: 0, adjustedOpenRecords: 0 };
  }
  if (!plans.length && !openRecords.length) return { adjustedPlans: 0, adjustedOpenRecords: 0 };
  const sessions = maintenanceHistoryRows_(SHEET_NAMES.LS_PHIEN_BD, true).filter(row => !maintenanceSessionCancelled_(row));
  const sessionsFor = function(record) { return sessions.filter(function(row) { return maintenanceNormalize_(row.Ma_NK_BD_Ref) === maintenanceNormalize_(record.Ma_NK_BD); }); };
  const relatedPlanIds = new Set(plans.map(function(plan) { return maintenanceNormalize_(plan.Ma_KH_BD); }));
  maintenanceHistoryRows_(SHEET_NAMES.LS_DAI_TU_DC, true).filter(function(row) {
    return maintenanceUpper_(row.Ma_PT_Ref) === code && !maintenanceDate_(row.Ngay_Gio_Huy) &&
      !maintenanceHistoryOnlyOverhaul_(row) &&
      (relatedPlanIds.has(maintenanceNormalize_(row.Ma_KH_BD_Ref)) || relatedPlanIds.has(maintenancePostOverhaulPlanId_(row.Ma_Dai_Tu)));
  }).forEach(function(row) {
    const completedAt = maintenanceDate_(row.Ngay_Gio_HT_Dai_Tu);
    if (completedAt && completedAt.getTime() >= after.at.getTime()) {
      throw new Error('Không thể tự quy đổi sự kiện thay đồng hồ ' + after.id + ': mốc bảo dưỡng đã được thiết lập sau đại tu ở thời điểm này. Hãy kiểm tra cơ sở mốc trong chức năng điều chỉnh bảo dưỡng trước.');
    }
  });
  records.filter(function(record) {
    return maintenanceUpper_(record.Trang_Thai) === MAINTENANCE_STATUS.COMPLETED && relatedPlanIds.has(maintenanceNormalize_(record.Ma_KH_BD_Ref));
  }).forEach(function(record) {
    const ended = sessionsFor(record).map(function(row) { return maintenanceDate_(row.Ngay_Gio_KT); }).filter(Boolean);
    if (!ended.length || ended.some(function(at) { return at.getTime() >= after.at.getTime(); })) {
      throw new Error('Không thể tự quy đổi sự kiện thay đồng hồ ' + after.id + ': kế hoạch đã có kỳ bảo dưỡng hoàn tất sau thời điểm này hoặc thiếu ngày cơ sở. Hãy kiểm tra cơ sở mốc trong chức năng điều chỉnh bảo dưỡng trước.');
    }
  });
  const delta = after.newMeter - after.oldMeter;
  const recordUpdates = [];
  openRecords.forEach(function(record) {
    const ownSessions = sessionsFor(record).map(function(row) { return maintenanceDate_(row.Ngay_Gio_BD); }).filter(Boolean).sort(function(a, b) { return a - b; });
    if (!ownSessions.length) throw new Error('Không xác định được phiên bắt đầu của ' + record.Ma_NK_BD + ' để đối chiếu thang đồng hồ. Chưa ghi dữ liệu.');
    // A cycle that started on the old meter keeps its original due snapshot.
    if (ownSessions[0].getTime() < after.at.getTime()) return;
    const due = maintenanceNumber_(record.Moc_Gio_Den_Han_KH);
    if (due != null) recordUpdates.push({ record: record, due: due + delta });
  });
  plans.forEach(function(plan) {
    const oldDue = maintenanceNumber_(plan.Moc_Gio_Den_Han), newDue = oldDue + delta;
    if (!maintenanceUpdateRowStrict_(SHEET_NAMES.KH_BD_PT, 'Ma_KH_BD', plan.Ma_KH_BD, { Moc_Gio_Den_Han: newDue }).success) throw new Error('Không quy đổi được mốc kế hoạch ' + plan.Ma_KH_BD + '.');
    logAuditActionToSheet_('UPDATE', SHEET_NAMES.KH_BD_PT, plan.Ma_KH_BD, 'Thay đồng hồ ' + after.id + ': mốc ' + oldDue + ' -> ' + newDue + '.');
  });
  recordUpdates.forEach(function(item) {
    if (!maintenanceUpdateRowStrict_(SHEET_NAMES.NK_BD, 'Ma_NK_BD', item.record.Ma_NK_BD, { Moc_Gio_Den_Han_KH: item.due }).success) throw new Error('Không quy đổi được mốc giờ kế hoạch của ' + item.record.Ma_NK_BD + '.');
  });
  return { adjustedPlans: plans.length, adjustedOpenRecords: recordUpdates.length };
}

// ====================================================================
// KTPT_ImportService.js - Import file mau ke hoach va bo tri PT
// ====================================================================

const KTPT_IMPORT_CACHE_PREFIX = 'KTPT_IMPORT_';
const KTPT_IMPORT_CACHE_SECONDS = 600;
const KTPT_IMPORT_MAX_BYTES = 5 * 1024 * 1024;

function KTPT_getSourcePlanImportInfo_() {
  return {
    success: true,
    version: 'KTPT_IMPORT_COMPACT_20260811',
    visibleSheets: ['KE_HOACH', 'BO_TRI_PT'],
    note: 'DANH_MUC la du lieu ky thuat an trong file mau; server luon kiem tra lai danh muc hien hanh khi import.'
  };
}

function KTPT_importXmlDecode_(value) {
  return String(value || '')
    .replace(/&#x([0-9a-f]+);/gi, function(_, hex) { return String.fromCharCode(parseInt(hex, 16)); })
    .replace(/&#(\d+);/g, function(_, dec) { return String.fromCharCode(parseInt(dec, 10)); })
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&amp;/g, '&');
}

function KTPT_importXmlAttr_(attrs, name) {
  const escaped = String(name || '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const match = String(attrs || '').match(new RegExp('(?:^|\\s)' + escaped + '="([^"]*)"'));
  return match ? KTPT_importXmlDecode_(match[1]) : '';
}

function KTPT_importParseSharedStrings_(xml) {
  const result = [];
  const pattern = /<(?:[A-Za-z0-9_]+:)?si\b[^>]*>([\s\S]*?)<\/(?:[A-Za-z0-9_]+:)?si>/g;
  let match;
  while ((match = pattern.exec(String(xml || '')))) {
    let text = '';
    const textPattern = /<(?:[A-Za-z0-9_]+:)?t\b[^>]*>([\s\S]*?)<\/(?:[A-Za-z0-9_]+:)?t>/g;
    let textMatch;
    while ((textMatch = textPattern.exec(match[1]))) text += KTPT_importXmlDecode_(textMatch[1]);
    result.push(text);
  }
  return result;
}

function KTPT_importParseWorksheet_(xml, sharedStrings) {
  const cells = {};
  const pattern = /<(?:[A-Za-z0-9_]+:)?c\b([^>]*?)(?:\/>|>([\s\S]*?)<\/(?:[A-Za-z0-9_]+:)?c>)/g;
  let match;
  while ((match = pattern.exec(String(xml || '')))) {
    const attrs = match[1];
    const body = match[2] || '';
    const address = KTPT_importXmlAttr_(attrs, 'r');
    if (!address) continue;
    const type = KTPT_importXmlAttr_(attrs, 't');
    let raw = '';
    const valueMatch = body.match(/<(?:[A-Za-z0-9_]+:)?v\b[^>]*>([\s\S]*?)<\/(?:[A-Za-z0-9_]+:)?v>/);
    if (valueMatch) raw = KTPT_importXmlDecode_(valueMatch[1]);
    if (type === 'inlineStr') {
      const texts = [];
      const inlinePattern = /<(?:[A-Za-z0-9_]+:)?t\b[^>]*>([\s\S]*?)<\/(?:[A-Za-z0-9_]+:)?t>/g;
      let inlineMatch;
      while ((inlineMatch = inlinePattern.exec(body))) texts.push(KTPT_importXmlDecode_(inlineMatch[1]));
      cells[address] = texts.join('');
    } else if (type === 's') {
      cells[address] = sharedStrings[Number(raw)] || '';
    } else if (type === 'b') {
      cells[address] = raw === '1';
    } else if (type === 'str') {
      cells[address] = raw;
    } else if (raw !== '' && isFinite(Number(raw))) {
      cells[address] = Number(raw);
    } else {
      cells[address] = raw;
    }
  }
  return cells;
}

function KTPT_importNormalizePartName_(name) {
  return String(name || '').replace(/\\/g, '/').replace(/^\/+/, '');
}

function KTPT_importParseXlsxParts_(partMap) {
  const workbookXml = partMap['xl/workbook.xml'];
  const relsXml = partMap['xl/_rels/workbook.xml.rels'];
  if (!workbookXml || !relsXml) throw new Error('File Excel khong co cau truc workbook hop le.');

  const sharedStrings = KTPT_importParseSharedStrings_(partMap['xl/sharedStrings.xml'] || '');
  const relationships = {};
  const relPattern = /<(?:[A-Za-z0-9_]+:)?Relationship\b([^>]*)\/?\s*>/g;
  let match;
  while ((match = relPattern.exec(relsXml))) {
    const id = KTPT_importXmlAttr_(match[1], 'Id');
    let target = KTPT_importNormalizePartName_(KTPT_importXmlAttr_(match[1], 'Target'));
    if (!id || !target) continue;
    while (target.indexOf('../') === 0) target = target.slice(3);
    relationships[id] = target.indexOf('xl/') === 0 ? target : 'xl/' + target;
  }

  const sheets = {};
  const sheetPattern = /<(?:[A-Za-z0-9_]+:)?sheet\b([^>]*)\/?\s*>/g;
  while ((match = sheetPattern.exec(workbookXml))) {
    const name = KTPT_importXmlAttr_(match[1], 'name');
    const relId = KTPT_importXmlAttr_(match[1], 'r:id');
    const target = relationships[relId];
    if (name && target && partMap[target]) sheets[name] = KTPT_importParseWorksheet_(partMap[target], sharedStrings);
  }
  return sheets;
}

function KTPT_importReadXlsx_(payload) {
  const input = payload || {};
  const fileName = String(input.fileName || input.name || '').trim();
  if (!/\.xlsx$/i.test(fileName)) throw new Error('Chi chap nhan file Excel dinh dang .xlsx.');
  const base64 = String(input.base64 || '').replace(/^data:[^,]+,/, '').trim();
  if (!base64) throw new Error('File tai len khong co du lieu.');
  const bytes = Utilities.base64Decode(base64);
  if (!bytes.length) throw new Error('File tai len rong.');
  if (bytes.length > KTPT_IMPORT_MAX_BYTES) throw new Error('File vuot qua gioi han 5 MB.');

  let blobs;
  try {
    // XLSX la mot goi ZIP. Apps Script Utilities.unzip chi chap nhan blob co
    // ContentType application/zip, du phan mo rong file van la .xlsx.
    const blob = Utilities.newBlob(bytes, 'application/zip', fileName);
    blobs = Utilities.unzip(blob);
  } catch (e) {
    throw new Error('Khong doc duoc file .xlsx: ' + (e && e.message ? e.message : e));
  }
  const partMap = {};
  blobs.forEach(function(blobPart) {
    const partName = KTPT_importNormalizePartName_(blobPart.getName());
    if (/\.(?:xml|rels)$/i.test(partName)) partMap[partName] = blobPart.getDataAsString('UTF-8');
  });
  return { fileName: fileName, byteLength: bytes.length, sheets: KTPT_importParseXlsxParts_(partMap) };
}

function KTPT_importCell_(cells, address) {
  return cells && Object.prototype.hasOwnProperty.call(cells, address) ? cells[address] : '';
}

function KTPT_importText_(value) {
  return String(value === null || value === undefined ? '' : value).replace(/^'/, '').trim();
}

function KTPT_importExcelDate_(value, fieldName) {
  if (value instanceof Date) return value;
  if (typeof value === 'number' && isFinite(value)) {
    const utc = new Date(Math.round((value - 25569) * 86400000));
    return new Date(utc.getUTCFullYear(), utc.getUTCMonth(), utc.getUTCDate(), utc.getUTCHours(), utc.getUTCMinutes(), utc.getUTCSeconds());
  }
  const raw = KTPT_importText_(value);
  const vi = raw.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})(?:\s+(\d{1,2}):(\d{2})(?::(\d{2}))?)?$/);
  if (vi) return new Date(Number(vi[3]), Number(vi[2]) - 1, Number(vi[1]), Number(vi[4] || 0), Number(vi[5] || 0), Number(vi[6] || 0));
  const parsed = parseDateSafe(raw);
  if (isNaN(parsed.getTime())) throw new Error(fieldName + ' khong hop le.');
  return parsed;
}

function KTPT_importIso_(value, fieldName) {
  const date = KTPT_importExcelDate_(value, fieldName);
  return Utilities.formatDate(date, Session.getScriptTimeZone(), 'yyyy-MM-dd HH:mm:ss');
}

function KTPT_importNormalizeAction_(value) {
  const normalized = KTPT_normalizeText_(value).replace(/\s+/g, ' ');
  if (normalized === 'moi' || normalized === 'tao moi') return 'NEW';
  if (normalized === 'ky tiep' || normalized === 'cap nhat ky moi') return 'EXISTING';
  return '';
}

function KTPT_importNormalizeCa_(value) {
  const normalized = KTPT_normalizeText_(value);
  if (normalized === 'dem') return 'DEM';
  if (normalized === 'ngay') return 'NGAY';
  return '';
}

function KTPT_importAssertHeaders_(planCells, allocationCells) {
  const planHeaders = ['STT KH*', 'Nghiep vu*', 'P/A khai thac*', 'Ten tau / Cong viec*'];
  const planAddresses = ['A5', 'B5', 'C5', 'D5'];
  const allocationHeaders = ['STT KH*', 'Nhom PT*', 'Ma PT', 'TG bat dau*', 'TG ket thuc*'];
  const allocationAddresses = ['A4', 'B4', 'C4', 'D4', 'E4'];
  planHeaders.forEach(function(expected, index) {
    if (KTPT_normalizeText_(KTPT_importCell_(planCells, planAddresses[index])) !== KTPT_normalizeText_(expected)) {
      throw new Error('Sheet KE_HOACH khong dung mau tai o ' + planAddresses[index] + '.');
    }
  });
  allocationHeaders.forEach(function(expected, index) {
    if (KTPT_normalizeText_(KTPT_importCell_(allocationCells, allocationAddresses[index])) !== KTPT_normalizeText_(expected)) {
      throw new Error('Sheet BO_TRI_PT khong dung mau tai o ' + allocationAddresses[index] + '.');
    }
  });
}

function KTPT_importBuildModel_(parsed) {
  const sheets = parsed.sheets || {};
  const planCells = sheets.KE_HOACH;
  const allocationCells = sheets.BO_TRI_PT;
  if (!planCells || !allocationCells) throw new Error('File phai co hai sheet KE_HOACH va BO_TRI_PT.');
  KTPT_importAssertHeaders_(planCells, allocationCells);

  const model = {
    fileName: parsed.fileName,
    plannedAt: KTPT_importCell_(planCells, 'B2'),
    ngayCa: KTPT_importCell_(planCells, 'D2'),
    caKh: KTPT_importCell_(planCells, 'F2'),
    plans: [],
    allocations: []
  };

  for (let row = 6; row <= 105; row++) {
    const values = [];
    for (let col = 0; col < 11; col++) values.push(KTPT_importCell_(planCells, String.fromCharCode(65 + col) + row));
    if (!values.some(function(value) { return KTPT_importText_(value) !== ''; })) continue;
    model.plans.push({
      rowNumber: row,
      stt: KTPT_importText_(values[0]),
      action: KTPT_importText_(values[1]),
      loaiBoTri: KTPT_importText_(values[2]),
      tenTauCongViec: KTPT_importText_(values[3]),
      loaiHangHoa: KTPT_importText_(values[4]),
      chuHang: KTPT_importText_(values[5]),
      cauKhuVuc: KTPT_importText_(values[6]),
      tgCc: values[7],
      tgRc: values[8],
      slXd: values[9],
      ghiChu: KTPT_importText_(values[10])
    });
  }

  for (let row = 5; row <= 204; row++) {
    const values = [];
    for (let col = 0; col < 7; col++) values.push(KTPT_importCell_(allocationCells, String.fromCharCode(65 + col) + row));
    if (!values.some(function(value) { return KTPT_importText_(value) !== ''; })) continue;
    model.allocations.push({
      rowNumber: row,
      stt: KTPT_importText_(values[0]),
      nhomPt: KTPT_importText_(values[1]),
      maPt: KTPT_importText_(values[2]).toUpperCase(),
      tgBd: values[3],
      tgKt: values[4],
      nhuCau: values[5],
      ghiChu: KTPT_importText_(values[6])
    });
  }
  return model;
}

function KTPT_importIssue_(list, sheet, row, field, message) {
  list.push({ sheet: sheet, row: row, field: field || '', message: message });
}

function KTPT_importAppendNote_(note, label, value) {
  const parts = [];
  if (value) parts.push(label + ': ' + value);
  if (note) parts.push(note);
  return parts.join('; ');
}

function KTPT_importFindCanonical_(rows, field, value) {
  const target = KTPT_normalizeText_(value);
  return (rows || []).find(function(row) { return KTPT_normalizeText_(row[field]) === target; }) || null;
}

function KTPT_importValidateModel_(model) {
  const errors = [];
  const warnings = [];
  let plannedAt = null;
  let ngayCa = null;
  const caKh = KTPT_importNormalizeCa_(model.caKh);
  try { plannedAt = KTPT_importExcelDate_(model.plannedAt, 'Ngay lap ke hoach'); }
  catch (e) { KTPT_importIssue_(errors, 'KE_HOACH', 2, 'Ngay lap KH', e.message); }
  try { ngayCa = KTPT_importExcelDate_(model.ngayCa, 'Ngay ca'); }
  catch (e) { KTPT_importIssue_(errors, 'KE_HOACH', 2, 'Ngay ca', e.message); }
  if (!caKh) KTPT_importIssue_(errors, 'KE_HOACH', 2, 'Ca', 'Ca phai la DEM hoac NGAY.');

  const goodsRows = KTPT_getCachedRowsSafe_(SHEET_NAMES.DM_LOAI_HANG_HOA);
  const pierRows = KTPT_getCachedRowsSafe_(SHEET_NAMES.DM_CAU_CANG);
  const groupRows = KTPT_getCachedRowsSafe_(SHEET_NAMES.DM_NHOM_PT_KT);
  const equipmentRows = KTPT_getCachedRowsSafe_(SHEET_NAMES.DM_PT);
  const tauRows = KTPT_getCachedRowsSafe_(SHEET_NAMES.KH_TAU);
  const equipmentMap = {};
  equipmentRows.forEach(function(row) {
    const code = KTPT_importText_(row.Ma_PT).toUpperCase();
    if (code) equipmentMap[code] = row;
  });

  const planByStt = {};
  const normalizedPlans = [];
  const newTauKeys = {};
  (model.plans || []).forEach(function(raw) {
    const stt = KTPT_importText_(raw.stt);
    if (!stt) KTPT_importIssue_(errors, 'KE_HOACH', raw.rowNumber, 'STT KH', 'STT KH khong duoc de trong.');
    else if (planByStt[stt]) KTPT_importIssue_(errors, 'KE_HOACH', raw.rowNumber, 'STT KH', 'STT KH bi trung voi dong ' + planByStt[stt].rowNumber + '.');

    const action = KTPT_importNormalizeAction_(raw.action);
    const loai = KTPT_importText_(raw.loaiBoTri).toUpperCase();
    if (!action) KTPT_importIssue_(errors, 'KE_HOACH', raw.rowNumber, 'Nghiep vu', 'Nghiep vu phai la MOI hoac KY TIEP.');
    if ([KTPT_LOAI_BO_TRI.TAU, KTPT_LOAI_BO_TRI.BAI, KTPT_LOAI_BO_TRI.KHAC].indexOf(loai) === -1) {
      KTPT_importIssue_(errors, 'KE_HOACH', raw.rowNumber, 'P/A khai thac', 'P/A khai thac phai la TAU, BAI hoac KHAC.');
    }
    if (!raw.tenTauCongViec) KTPT_importIssue_(errors, 'KE_HOACH', raw.rowNumber, 'Ten tau / Cong viec', 'Vui long nhap ten tau hoac cong viec.');
    if (!raw.cauKhuVuc) KTPT_importIssue_(errors, 'KE_HOACH', raw.rowNumber, 'Cau / Khu vuc', 'Vui long nhap cau cang hoac khu vuc.');
    if (action === 'EXISTING' && loai !== KTPT_LOAI_BO_TRI.TAU) {
      KTPT_importIssue_(errors, 'KE_HOACH', raw.rowNumber, 'Nghiep vu', 'KY TIEP chi ap dung cho tau.');
    }

    let tgCc = null;
    let tgRc = null;
    let canonicalGoods = null;
    let canonicalPier = null;
    let matchedTau = null;
    if (loai === KTPT_LOAI_BO_TRI.TAU) {
      canonicalGoods = KTPT_importFindCanonical_(goodsRows, 'Loai_Hang_Hoa', raw.loaiHangHoa);
      canonicalPier = KTPT_importFindCanonical_(pierRows, 'Cau_Cang', raw.cauKhuVuc);
      if (!canonicalGoods) KTPT_importIssue_(errors, 'KE_HOACH', raw.rowNumber, 'Loai hang', 'Loai hang khong co trong DM_Loai_Hang_Hoa.');
      if (!canonicalPier) KTPT_importIssue_(errors, 'KE_HOACH', raw.rowNumber, 'Cau', 'Cau cang khong co trong DM_Cau_Cang.');
      try { tgCc = KTPT_importExcelDate_(raw.tgCc, 'TG cap'); }
      catch (e) { KTPT_importIssue_(errors, 'KE_HOACH', raw.rowNumber, 'TG cap', e.message); }
      try { tgRc = KTPT_importExcelDate_(raw.tgRc, 'TG roi'); }
      catch (e) { KTPT_importIssue_(errors, 'KE_HOACH', raw.rowNumber, 'TG roi', e.message); }
      if (tgCc && tgRc && tgRc.getTime() <= tgCc.getTime()) KTPT_importIssue_(errors, 'KE_HOACH', raw.rowNumber, 'TG roi', 'TG roi phai sau TG cap.');

      if (action === 'EXISTING' && tgCc && canonicalPier) {
        const matches = tauRows.filter(function(tau) {
          const tauTime = parseDateSafe(KTPT_getTauTgCc_(tau)).getTime();
          return KTPT_normalizeText_(tau.Ten_Tau) === KTPT_normalizeText_(raw.tenTauCongViec) &&
            KTPT_normalizeText_(tau.Cau_Cang) === KTPT_normalizeText_(canonicalPier.Cau_Cang) &&
            !isNaN(tauTime) && Math.abs(tauTime - tgCc.getTime()) <= 60000;
        });
        if (matches.length === 0) KTPT_importIssue_(errors, 'KE_HOACH', raw.rowNumber, 'Nghiep vu', 'Khong tim thay tau da co theo ten tau, TG cap va cau.');
        else if (matches.length > 1) KTPT_importIssue_(errors, 'KE_HOACH', raw.rowNumber, 'Nghiep vu', 'Co nhieu tau trung thong tin; hay sua de nhan dien duy nhat.');
        else matchedTau = matches[0];
      }
      if (action === 'NEW' && tgCc && canonicalPier) {
        const newKey = [KTPT_normalizeText_(raw.tenTauCongViec), tgCc.getTime(), KTPT_normalizeText_(canonicalPier.Cau_Cang)].join('|');
        if (newTauKeys[newKey]) KTPT_importIssue_(errors, 'KE_HOACH', raw.rowNumber, 'Ten tau', 'Tau moi bi trung voi dong ' + newTauKeys[newKey] + '.');
        else newTauKeys[newKey] = raw.rowNumber;
        const exists = tauRows.some(function(tau) {
          return KTPT_normalizeText_(tau.Ten_Tau) === KTPT_normalizeText_(raw.tenTauCongViec) &&
            KTPT_normalizeText_(tau.Cau_Cang) === KTPT_normalizeText_(canonicalPier.Cau_Cang) &&
            Math.abs(parseDateSafe(KTPT_getTauTgCc_(tau)).getTime() - tgCc.getTime()) <= 60000;
        });
        if (exists) KTPT_importIssue_(errors, 'KE_HOACH', raw.rowNumber, 'Nghiep vu', 'Tau da ton tai; hay chon KY TIEP thay vi MOI.');
      }
    }

    const normalized = {
      rowNumber: raw.rowNumber,
      stt: stt,
      action: action,
      loaiBoTri: loai,
      tenTauCongViec: raw.tenTauCongViec,
      loaiHangHoa: canonicalGoods ? canonicalGoods.Loai_Hang_Hoa : raw.loaiHangHoa,
      donViSl: canonicalGoods ? canonicalGoods.Don_Vi_SL_Mac_Dinh : '',
      chuHang: raw.chuHang,
      cauKhuVuc: canonicalPier ? canonicalPier.Cau_Cang : raw.cauKhuVuc,
      tgCc: tgCc,
      tgRc: tgRc,
      slXd: raw.slXd === '' ? '' : Number(raw.slXd),
      ghiChu: KTPT_importAppendNote_(raw.ghiChu, 'Chu hang', raw.chuHang),
      matchedTau: matchedTau,
      allocationGroups: []
    };
    if (stt && !planByStt[stt]) planByStt[stt] = normalized;
    if (raw.slXd !== '' && !isFinite(normalized.slXd)) KTPT_importIssue_(errors, 'KE_HOACH', raw.rowNumber, 'SL_XD', 'SL_XD phai la so hop le.');
    normalizedPlans.push(normalized);
  });
  if (!normalizedPlans.length) KTPT_importIssue_(errors, 'KE_HOACH', 6, '', 'File khong co dong ke hoach nao.');

  const importedPtRanges = [];
  const groupMap = {};
  (model.allocations || []).forEach(function(raw) {
    const plan = planByStt[KTPT_importText_(raw.stt)];
    if (!plan) {
      KTPT_importIssue_(errors, 'BO_TRI_PT', raw.rowNumber, 'STT KH', 'STT KH khong ton tai trong sheet KE_HOACH.');
      return;
    }
    const group = KTPT_importFindCanonical_(groupRows, 'Nhom_PT', raw.nhomPt);
    if (!group) KTPT_importIssue_(errors, 'BO_TRI_PT', raw.rowNumber, 'Nhom PT', 'Nhom PT khong co trong DM_Nhom_PT_KT.');
    let tgBd = null;
    let tgKt = null;
    try { tgBd = KTPT_importExcelDate_(raw.tgBd, 'TG bat dau'); }
    catch (e) { KTPT_importIssue_(errors, 'BO_TRI_PT', raw.rowNumber, 'TG bat dau', e.message); }
    try { tgKt = KTPT_importExcelDate_(raw.tgKt, 'TG ket thuc'); }
    catch (e) { KTPT_importIssue_(errors, 'BO_TRI_PT', raw.rowNumber, 'TG ket thuc', e.message); }
    if (tgBd && tgKt && tgKt.getTime() <= tgBd.getTime()) KTPT_importIssue_(errors, 'BO_TRI_PT', raw.rowNumber, 'TG ket thuc', 'TG ket thuc phai sau TG bat dau.');
    const demand = Number(raw.nhuCau);
    if (!isFinite(demand) || demand <= 0) KTPT_importIssue_(errors, 'BO_TRI_PT', raw.rowNumber, 'Nhu cau', 'Nhu cau nhom phai lon hon 0.');

    let equipment = null;
    if (raw.maPt) {
      equipment = equipmentMap[raw.maPt];
      if (!equipment) KTPT_importIssue_(errors, 'BO_TRI_PT', raw.rowNumber, 'Ma PT', 'Ma PT khong co trong DM_PT.');
      else {
        if (group && KTPT_normalizeText_(equipment.Nhom_PT) !== KTPT_normalizeText_(group.Nhom_PT)) {
          KTPT_importIssue_(errors, 'BO_TRI_PT', raw.rowNumber, 'Ma PT', 'PT thuoc nhom ' + equipment.Nhom_PT + ', khong phai ' + group.Nhom_PT + '.');
        }
        if (KTPT_normalizeText_(equipment.Trang_thai) !== 'hoat dong') {
          KTPT_importIssue_(warnings, 'BO_TRI_PT', raw.rowNumber, 'Ma PT', 'PT ' + raw.maPt + ' dang o trang thai: ' + (equipment.Trang_thai || 'khong xac dinh') + '.');
        }
      }
    }

    if (plan.loaiBoTri === KTPT_LOAI_BO_TRI.TAU && tgBd && tgKt && plan.tgCc && plan.tgRc) {
      const start = Math.max(tgBd.getTime(), plan.tgCc.getTime());
      const end = Math.min(tgKt.getTime(), plan.tgRc.getTime());
      if (end <= start) {
        KTPT_importIssue_(errors, 'BO_TRI_PT', raw.rowNumber, 'Thoi gian', 'Khoang bo tri khong giao voi thoi gian tau o cau.');
      } else {
        if (start !== tgBd.getTime() || end !== tgKt.getTime()) {
          KTPT_importIssue_(warnings, 'BO_TRI_PT', raw.rowNumber, 'Thoi gian', 'Khoang bo tri se duoc gioi han theo thoi gian tau o cau.');
        }
        tgBd = new Date(start);
        tgKt = new Date(end);
      }
    }

    if (raw.maPt && tgBd && tgKt) {
      importedPtRanges.forEach(function(old) {
        if (old.maPt === raw.maPt && tgBd.getTime() < old.end && old.start < tgKt.getTime()) {
          KTPT_importIssue_(errors, 'BO_TRI_PT', raw.rowNumber, 'Ma PT', 'PT trung thoi gian voi dong ' + old.rowNumber + ' trong file.');
        }
      });
      importedPtRanges.push({ maPt: raw.maPt, start: tgBd.getTime(), end: tgKt.getTime(), rowNumber: raw.rowNumber });
    }

    if (!group || !tgBd || !tgKt || !isFinite(demand) || demand <= 0) return;
    const slotKey = [plan.stt, KTPT_normalizeText_(group.Nhom_PT), tgBd.getTime(), tgKt.getTime()].join('|');
    if (!groupMap[slotKey]) {
      groupMap[slotKey] = { plan: plan, rowNumbers: [], nhomPt: group.Nhom_PT, maPts: [], tgBd: tgBd, tgKt: tgKt, nhuCau: demand, ghiChu: raw.ghiChu };
      plan.allocationGroups.push(groupMap[slotKey]);
    }
    const allocationGroup = groupMap[slotKey];
    allocationGroup.rowNumbers.push(raw.rowNumber);
    if (allocationGroup.nhuCau !== demand) KTPT_importIssue_(errors, 'BO_TRI_PT', raw.rowNumber, 'Nhu cau', 'Cac PT cung nhom/thoi gian phai co cung Nhu cau nhom.');
    if (raw.maPt && allocationGroup.maPts.indexOf(raw.maPt) === -1) allocationGroup.maPts.push(raw.maPt);
    else if (raw.maPt) KTPT_importIssue_(errors, 'BO_TRI_PT', raw.rowNumber, 'Ma PT', 'Ma PT bi lap trong cung nhom/thoi gian.');
  });

  normalizedPlans.forEach(function(plan) {
    if (!plan.allocationGroups.length) KTPT_importIssue_(errors, 'KE_HOACH', plan.rowNumber, '', 'Ke hoach chua co dong bo tri phuong tien.');
  });

  const payloads = normalizedPlans.map(function(plan) {
    const commonNote = plan.loaiBoTri === KTPT_LOAI_BO_TRI.TAU ? '' : KTPT_importAppendNote_('', 'Cong viec', plan.tenTauCongViec);
    return {
      Loai_Bo_Tri: plan.loaiBoTri,
      Tau_Mode: plan.action === 'EXISTING' ? 'EXISTING' : 'NEW',
      Ma_CC: plan.matchedTau ? KTPT_importText_(plan.matchedTau.Ma_CC) : '',
      Tau: plan.loaiBoTri === KTPT_LOAI_BO_TRI.TAU ? {
        Ten_Tau: plan.tenTauCongViec,
        Loai_Hang_Hoa: plan.loaiHangHoa,
        Don_Vi_SL: plan.donViSl,
        Cau_Cang: plan.cauKhuVuc,
        TG_CC: plan.tgCc,
        TG_RC: plan.tgRc,
        SL_XD: plan.slXd,
        Ghi_Chu: plan.ghiChu
      } : null,
      Khu_Vuc: plan.loaiBoTri === KTPT_LOAI_BO_TRI.TAU ? '' : plan.cauKhuVuc,
      Thoi_Diem_Lap_KH: plannedAt,
      Ngay_Ca: ngayCa,
      Ca_KH: caKh,
      Bo_Tris: plan.allocationGroups.map(function(group) {
        return {
          Ma_PT: group.maPts.join(','),
          Nhom_PT: group.nhomPt,
          Khu_Vuc: plan.loaiBoTri === KTPT_LOAI_BO_TRI.TAU ? '' : plan.cauKhuVuc,
          TG_BD: group.tgBd,
          TG_KT: group.tgKt,
          Nhu_Cau_Khai_Thac: group.nhuCau,
          Ghi_Chu: [commonNote, group.ghiChu].filter(Boolean).join('; ')
        };
      })
    };
  });

  // Kiem tra trung lich voi du lieu hien hanh sau khi da gom cac Ma_PT.
  payloads.forEach(function(payload, planIndex) {
    payload.Bo_Tris.forEach(function(draft, allocationIndex) {
      if (!draft.Ma_PT) return;
      const overlap = KTPT_checkAllocationOverlap(Object.assign({}, draft, {
        Loai_Bo_Tri: payload.Loai_Bo_Tri,
        Ma_CC: payload.Ma_CC,
        Khu_Vuc: payload.Khu_Vuc,
        Ngay_Ca: payload.Ngay_Ca,
        Ca_KH: payload.Ca_KH
      }));
      const sourceGroup = normalizedPlans[planIndex].allocationGroups[allocationIndex];
      const sourceRow = sourceGroup && sourceGroup.rowNumbers.length ? sourceGroup.rowNumbers[0] : '';
      if (overlap.conflicts.length && overlap.level === KTPT_KIEM_TRA_TRUNG.STRICT) {
        KTPT_importIssue_(errors, 'BO_TRI_PT', sourceRow, 'Ma PT', 'PT bi trung lich hien co: ' + overlap.conflicts.map(function(x) { return x.maPt; }).join(', ') + '.');
      } else if (overlap.conflicts.length && overlap.level === KTPT_KIEM_TRA_TRUNG.WARNING) {
        KTPT_importIssue_(warnings, 'BO_TRI_PT', sourceRow, 'Ma PT', 'PT trung lich can kiem tra: ' + overlap.conflicts.map(function(x) { return x.maPt; }).join(', ') + '.');
      }
    });
  });

  return {
    errors: errors,
    warnings: warnings,
    payloads: payloads,
    summary: {
      planRows: normalizedPlans.length,
      allocationInputRows: (model.allocations || []).length,
      allocationGroups: payloads.reduce(function(total, payload) { return total + payload.Bo_Tris.length; }, 0),
      equipmentCodes: payloads.reduce(function(total, payload) {
        return total + payload.Bo_Tris.reduce(function(subtotal, row) { return subtotal + KTPT_parseMaPtList(row.Ma_PT).length; }, 0);
      }, 0),
      errorCount: errors.length,
      warningCount: warnings.length
    },
    previewPlans: normalizedPlans.map(function(plan) {
      return {
        stt: plan.stt,
        action: plan.action === 'EXISTING' ? 'KY TIEP' : 'MOI',
        loaiBoTri: plan.loaiBoTri,
        tenTauCongViec: plan.tenTauCongViec,
        cauKhuVuc: plan.cauKhuVuc,
        allocationGroups: plan.allocationGroups.length
      };
    })
  };
}

function KTPT_importCacheKey_(token) {
  return KTPT_IMPORT_CACHE_PREFIX + String(token || '').replace(/[^a-zA-Z0-9_-]/g, '');
}

function KTPT_previewSourcePlanFile_(payload) {
  KTPT_setupFoundationSheets();
  const parsed = KTPT_importReadXlsx_(payload);
  const model = KTPT_importBuildModel_(parsed);
  const validation = KTPT_importValidateModel_(model);
  let token = '';
  if (!validation.errors.length) {
    token = Utilities.getUuid();
    const cacheValue = JSON.stringify({ createdAt: new Date().getTime(), model: model });
    if (Utilities.newBlob(cacheValue).getBytes().length > 95000) throw new Error('Du lieu preview qua lon de xac nhan. Hay chia file thanh nhieu dot nho hon.');
    CacheService.getScriptCache().put(KTPT_importCacheKey_(token), cacheValue, KTPT_IMPORT_CACHE_SECONDS);
  }
  return KTPT_toClientValue_({
    success: true,
    fileName: parsed.fileName,
    token: token,
    canConfirm: validation.errors.length === 0,
    summary: validation.summary,
    plans: validation.previewPlans,
    errors: validation.errors.slice(0, 200),
    warnings: validation.warnings.slice(0, 200),
    message: validation.errors.length ? 'File con loi, chua the ghi du lieu.' : (validation.warnings.length ? 'File hop le nhung co canh bao. Hay xem ky truoc khi xac nhan.' : 'File hop le, co the xac nhan ghi du lieu.')
  });
}

function KTPT_confirmImport(token) {
  const cache = CacheService.getScriptCache();
  const key = KTPT_importCacheKey_(token);
  // Dung UserLock de ngan nguoi dung bam xac nhan lap. Ham ghi tung dong
  // da dung ScriptLock trong Core_Cache, vi vay khong duoc long ScriptLock.
  const lock = LockService.getUserLock();
  lock.waitLock(30000);
  let importedPlans = 0;
  try {
    const cached = cache.get(key);
    if (!cached) throw new Error('Phien preview da het han hoac da duoc su dung. Hay tai va kiem tra lai file.');
    const stored = JSON.parse(cached);
    const validation = KTPT_importValidateModel_(stored.model || {});
    if (validation.errors.length) {
      throw new Error('Du lieu hien hanh da thay doi va file khong con hop le: ' + validation.errors[0].message);
    }
    let lastResult = null;
    validation.payloads.forEach(function(payload) {
      lastResult = KTPT_savePlanEntriesV3_(payload);
      importedPlans += 1;
    });
    cache.remove(key);
    return KTPT_toClientValue_({
      success: true,
      message: 'Da nhap ' + importedPlans + ' ke hoach va ' + validation.summary.allocationGroups + ' nhom bo tri phuong tien.',
      importedPlans: importedPlans,
      importedAllocationGroups: validation.summary.allocationGroups,
      warnings: validation.warnings,
      tauList: lastResult ? lastResult.tauList : KTPT_getCurrentTauList_(),
      boTriList: lastResult ? lastResult.boTriList : KTPT_getCurrentBoTriList_(30),
      yesterdayPlanList: lastResult ? lastResult.yesterdayPlanList : KTPT_getYesterdayPlanList_()
    });
  } catch (e) {
    if (importedPlans > 0) {
      cache.remove(key);
      throw new Error('Import bi dung sau khi da ghi ' + importedPlans + ' ke hoach. Khong nhan lai Xac nhan; hay kiem tra sheet va bao loi: ' + (e && e.message ? e.message : e));
    }
    throw e;
  } finally {
    lock.releaseLock();
  }
}

// Contract cuối cùng: nhập bản kế hoạch nguồn chỉ để điền modal, không ghi trực tiếp.
function KTPT_getImportTemplateInfo() {
  return {
    success: true,
    version: 'KTPT_SOURCE_PLAN_V6_20260813',
    acceptedExtensions: ['xlsx', 'pdf'],
    directWrite: false,
    note: 'Đọc Kế hoạch sản xuất, nhập bổ sung SL_XD, chọn Ma_PT rồi lưu bằng luồng chuẩn của ứng dụng.'
  };
}

function KTPT_confirmImport() {
  return KTPT_confirmSourcePlanImport_();
}

// ====================================================================
// 11/08/2026 - Đọc kế hoạch sản xuất Excel/PDF để gán vào các modal.
// Luồng này chỉ xem trước và điền biểu mẫu; không ghi trực tiếp vào sheet.
// ====================================================================

function KTPT_getImportTemplateInfo() {
  return {
    success: true,
    version: 'KTPT_SOURCE_PLAN_V6_20260813',
    acceptedExtensions: ['xlsx', 'pdf'],
    directWrite: false,
    note: 'Đọc bản Kế hoạch sản xuất, sau đó người dùng kiểm tra thông tin, nhập SL_XD và chọn Ma_PT trong các modal hiện có.'
  };
}

function KTPT_importSourceDateKey_(value) {
  const date = parseDateSafe(value);
  if (isNaN(date.getTime())) return '';
  const pad = function(number) { return String(number).padStart(2, '0'); };
  return date.getFullYear() + '-' + pad(date.getMonth() + 1) + '-' + pad(date.getDate());
}

function KTPT_importSourceShift_(text) {
  const normalized = KTPT_normalizeText_(text);
  const match = normalized.match(/ca\s+(dem|ngay)\s+(\d{1,2})\s+thang\s+(\d{1,2})\s+nam\s+(\d{4})/);
  if (!match) return null;
  return {
    caKh: match[1] === 'dem' ? 'DEM' : 'NGAY',
    ngayCa: new Date(Number(match[4]), Number(match[3]) - 1, Number(match[2]))
  };
}

function KTPT_importSourceInferYear_(day, month, contextDate) {
  const context = parseDateSafe(contextDate);
  const year = isNaN(context.getTime()) ? new Date().getFullYear() : context.getFullYear();
  let result = new Date(year, Number(month) - 1, Number(day));
  if (!isNaN(context.getTime())) {
    const distance = result.getTime() - context.getTime();
    if (distance > 183 * 86400000) result = new Date(year - 1, Number(month) - 1, Number(day));
    else if (distance < -183 * 86400000) result = new Date(year + 1, Number(month) - 1, Number(day));
  }
  return result;
}

function KTPT_importSourceDateTime_(value, contextDate, defaultHour) {
  const raw = KTPT_importText_(value).toUpperCase().replace(/\s+/g, '');
  if (!raw || /BAOSAU|CHUAXACDINH|CHUABIET/.test(KTPT_normalizeText_(raw).replace(/\s+/g, '').toUpperCase())) {
    return { value: null, assumedTime: false };
  }
  let match = raw.match(/(\d{1,2})H(?:(\d{1,2}))?[-–](\d{1,2})\/(\d{1,2})/);
  if (match) {
    const date = KTPT_importSourceInferYear_(match[3], match[4], contextDate);
    date.setHours(Number(match[1]), Number(match[2] || 0), 0, 0);
    return { value: date, assumedTime: false };
  }
  match = raw.match(/^(\d{1,2})\/(\d{1,2})(?:\/(\d{2,4}))?$/);
  if (match) {
    let date = KTPT_importSourceInferYear_(match[1], match[2], contextDate);
    if (match[3]) {
      let year = Number(match[3]);
      if (year < 100) year += 2000;
      date = new Date(year, Number(match[2]) - 1, Number(match[1]));
    }
    date.setHours(Number(defaultHour || 0), 0, 0, 0);
    return { value: date, assumedTime: true };
  }
  return { value: null, assumedTime: false };
}

// Uu tien gio cap trong ghi chu nghiep vu dang "3H Cap" (hoac co kem ngay).
// Neu ghi chu khong co gio cap, dung tam toan bo thoi diem "D kien lam" lam TG_CC
// va danh dau can xac nhan; khong tu suy doan khoang cach 15-30 phut.
function KTPT_importSourceArrivalFromNote_(note, shift) {
  const source = KTPT_importText_(note);
  if (!source || !shift || !shift.ngayCa) return { value: null, sourceText: '' };
  const normalized = KTPT_normalizeText_(source);
  let match = normalized.match(/(\d{1,2})\s*h(?:\s*(\d{1,2}))?\s*[-–]\s*(\d{1,2})\/(\d{1,2})(?:\/(\d{2,4}))?[^|;]*\bcap\b/);
  if (match) {
    let date = KTPT_importSourceInferYear_(match[3], match[4], shift.ngayCa);
    if (match[5]) {
      let year = Number(match[5]);
      if (year < 100) year += 2000;
      date = new Date(year, Number(match[4]) - 1, Number(match[3]));
    }
    date.setHours(Number(match[1]), Number(match[2] || 0), 0, 0);
    return { value: date, sourceText: match[0] };
  }
  match = normalized.match(/(\d{1,2})\s*h(?:\s*(\d{1,2}))?\s*cap\b/);
  if (!match) match = normalized.match(/\bcap\s*(\d{1,2})\s*h(?:\s*(\d{1,2}))?/);
  if (!match) return { value: null, sourceText: '' };
  const hour = Number(match[1]);
  const minute = Number(match[2] || 0);
  if (hour > 23 || minute > 59) return { value: null, sourceText: '' };
  const date = new Date(shift.ngayCa.getFullYear(), shift.ngayCa.getMonth(), shift.ngayCa.getDate(), hour, minute, 0, 0);
  // Ca dem mang ngay bat dau ca; gio sau nua dem thuoc ngay ke tiep.
  if (shift.caKh === 'DEM' && hour < 12) date.setDate(date.getDate() + 1);
  return { value: date, sourceText: match[0] };
}

function KTPT_importSourceShiftWindow_(shift, plannedStart, tgRc) {
  if (!shift || !shift.ngayCa) return { start: null, end: null, needsReview: true };
  const day = shift.ngayCa;
  let start;
  let end;
  if (shift.caKh === 'DEM') {
    start = new Date(day.getFullYear(), day.getMonth(), day.getDate(), 18, 0, 0, 0);
    end = new Date(day.getFullYear(), day.getMonth(), day.getDate() + 1, 6, 0, 0, 0);
  } else {
    start = new Date(day.getFullYear(), day.getMonth(), day.getDate(), 6, 0, 0, 0);
    end = new Date(day.getFullYear(), day.getMonth(), day.getDate(), 18, 0, 0, 0);
  }
  const shiftStart = new Date(start.getTime());
  const shiftEnd = new Date(end.getTime());
  const workStart = parseDateSafe(plannedStart);
  const departure = parseDateSafe(tgRc);
  const hasSourceWindow = !isNaN(workStart.getTime()) && !isNaN(departure.getTime());
  if (!isNaN(workStart.getTime()) && workStart.getTime() > start.getTime()) start = workStart;
  if (!isNaN(departure.getTime()) && departure.getTime() < end.getTime()) end = departure;
  if (end.getTime() > start.getTime()) return { start: start, end: end, needsReview: !hasSourceWindow };
  // Van gan du khung ca de nguoi dung khong phai nhap lai tu dau; UI se to mau
  // TGBD/TGKT va yeu cau kiem tra vi moc Du kien lam/roi chua tao duoc giao hop hop le.
  return { start: shiftStart, end: shiftEnd, needsReview: true };
}

function KTPT_importSourceNumber_(value) {
  const match = KTPT_importText_(value).replace(',', '.').match(/-?\d+(?:\.\d+)?/);
  return match ? Number(match[0]) : 0;
}

function KTPT_importSourceCraneDemand_(value) {
  const text = KTPT_importText_(value).toUpperCase().replace(/\s+/g, '');
  const result = { mobile: 0, qc: 0 };
  const pattern = /(\d*)\s*(GW|LB|QC)/g;
  let match;
  while ((match = pattern.exec(text))) {
    const count = match[1] ? Number(match[1]) : 1;
    if (match[2] === 'QC') result.qc += count;
    else result.mobile += count;
  }
  return result;
}

function KTPT_importSourceDemands_(raw) {
  const crane = KTPT_importSourceCraneDemand_(raw.craneShore);
  const rows = [
    { alias: 'MOBILE_CRANE', demand: crane.mobile },
    { alias: 'QC_CRANE', demand: crane.qc },
    { alias: 'TRACTOR', demand: KTPT_importSourceNumber_(raw.tractor) },
    { alias: 'RTG', demand: KTPT_importSourceNumber_(raw.rtg) },
    { alias: 'FORKLIFT', demand: KTPT_importSourceNumber_(raw.forklift) },
    { alias: 'CONTAINER_HANDLER', demand: KTPT_importSourceNumber_(raw.emptyHandler) + KTPT_importSourceNumber_(raw.fullHandler) }
  ];
  return rows.filter(function(row) { return isFinite(row.demand) && row.demand > 0; });
}

function KTPT_importSourceColumnNumber_(address) {
  const match = String(address || '').match(/^([A-Z]+)/i);
  if (!match) return 0;
  return match[1].toUpperCase().split('').reduce(function(total, letter) {
    return total * 26 + letter.charCodeAt(0) - 64;
  }, 0);
}

function KTPT_importSourceColumnName_(number) {
  let value = Number(number || 0);
  let result = '';
  while (value > 0) {
    value -= 1;
    result = String.fromCharCode(65 + (value % 26)) + result;
    value = Math.floor(value / 26);
  }
  return result;
}

function KTPT_importSourceSheetInfo_(cells) {
  let maxRow = 0;
  let maxColumn = 0;
  Object.keys(cells || {}).forEach(function(address) {
    const rowMatch = address.match(/(\d+)$/);
    if (rowMatch) maxRow = Math.max(maxRow, Number(rowMatch[1]));
    maxColumn = Math.max(maxColumn, KTPT_importSourceColumnNumber_(address));
  });
  return { maxRow: maxRow, maxColumn: maxColumn };
}

function KTPT_importSourceRowText_(cells, rowNumber, maxColumn) {
  const values = [];
  for (let column = 1; column <= maxColumn; column++) {
    const value = KTPT_importText_(KTPT_importCell_(cells, KTPT_importSourceColumnName_(column) + rowNumber));
    if (value) values.push(value);
  }
  return values.join(' ');
}

function KTPT_importSourceHeaderText_(value) {
  // Excel thuc te luu cac nhan nhu "DKIEN\nLAM", "DAU\nKEO" trong mot o.
  // Chuan hoa moi loai khoang trang de viec tim cot khong phu thuoc cach wrap.
  return KTPT_normalizeText_(value).replace(/\s+/g, ' ').trim();
}

function KTPT_importSourceExcelSections_(sheetName, cells) {
  const info = KTPT_importSourceSheetInfo_(cells);
  const sections = [];
  for (let row = 1; row <= info.maxRow; row++) {
    const normalized = KTPT_importSourceHeaderText_(KTPT_importSourceRowText_(cells, row, info.maxColumn));
    if (normalized.indexOf('ten tau') === -1 || normalized.indexOf('phuong an') === -1) continue;
    const titleParts = [];
    for (let titleRow = Math.max(1, row - 10); titleRow < row; titleRow++) titleParts.push(KTPT_importSourceRowText_(cells, titleRow, info.maxColumn));
    const shift = KTPT_importSourceShift_(titleParts.join(' '));
    const headerTextByColumn = {};
    for (let column = 1; column <= info.maxColumn; column++) {
      const parts = [];
      for (let headerRow = Math.max(1, row - 2); headerRow <= Math.min(info.maxRow, row + 2); headerRow++) {
        const value = KTPT_importText_(KTPT_importCell_(cells, KTPT_importSourceColumnName_(column) + headerRow));
        if (value) parts.push(value);
      }
      headerTextByColumn[column] = KTPT_importSourceHeaderText_(parts.join(' '));
    }
    function findColumn(fragment, afterColumn) {
      for (let column = Math.max(1, Number(afterColumn || 0) + 1); column <= info.maxColumn; column++) {
        if (headerTextByColumn[column].indexOf(fragment) !== -1) return column;
      }
      return 0;
    }
    const columns = {};
    columns.vessel = findColumn('ten tau');
    columns.cargo = findColumn('hang', columns.vessel);
    columns.pier = findColumn('cau', columns.cargo);
    columns.pa = findColumn('phuong an', columns.pier);
    columns.mang = findColumn('mang', columns.pa);
    columns.arrival = findColumn('dkien lam', columns.mang);
    columns.departure = findColumn('dkien roi', columns.arrival);
    columns.note = findColumn('ghi chu', columns.departure);
    columns.craneShip = findColumn('cau tau', columns.note);
    columns.craneShore = findColumn('cau bo', columns.craneShip || columns.note);
    columns.tractor = findColumn('dau keo', columns.craneShore);
    columns.emptyHandler = findColumn('chup rong', columns.tractor);
    columns.fullHandler = findColumn('chup hang', columns.emptyHandler);
    columns.rtg = findColumn('rtg', columns.fullHandler);
    columns.forklift = findColumn('xe nang', columns.rtg);
    if (!columns.vessel || !columns.cargo || !columns.pier || !columns.pa || !columns.arrival || !columns.departure) continue;

    const sourceRows = [];
    for (let dataRow = row + 1; dataRow <= info.maxRow; dataRow++) {
      const wholeRow = KTPT_importSourceRowText_(cells, dataRow, info.maxColumn);
      const normalizedRow = KTPT_normalizeText_(wholeRow);
      if (normalizedRow.indexOf('tong phuong tien') !== -1 || normalizedRow.indexOf('phuong tien hoat dong') !== -1) break;
      if (normalizedRow.indexOf('ten tau') !== -1 && normalizedRow.indexOf('phuong an') !== -1) break;
      const get = function(key) {
        return columns[key] ? KTPT_importText_(KTPT_importCell_(cells, KTPT_importSourceColumnName_(columns[key]) + dataRow)) : '';
      };
      const vessel = get('vessel');
      const raw = {
        source: sheetName + '!' + dataRow,
        vessel: vessel,
        cargo: get('cargo'),
        pier: get('pier'),
        pa: get('pa'),
        arrival: get('arrival'),
        departure: get('departure'),
        note: get('note'),
        craneShore: get('craneShore'),
        tractor: get('tractor'),
        emptyHandler: get('emptyHandler'),
        fullHandler: get('fullHandler'),
        rtg: get('rtg'),
        forklift: get('forklift'),
        shift: shift
      };
      if (vessel) sourceRows.push(raw);
      else if (sourceRows.length && wholeRow && !raw.cargo && !raw.pier && !raw.pa) {
        const previous = sourceRows[sourceRows.length - 1];
        ['note', 'craneShore', 'tractor', 'emptyHandler', 'fullHandler', 'rtg', 'forklift'].forEach(function(key) {
          if (!raw[key]) return;
          previous[key] = [previous[key], raw[key]].filter(Boolean).join(' ');
        });
      }
    }
    if (sourceRows.length) sections.push({ shift: shift, rows: sourceRows });
  }
  return sections;
}

function KTPT_importSourceFromXlsx_(parsed) {
  const rows = [];
  Object.keys(parsed.sheets || {}).forEach(function(sheetName) {
    KTPT_importSourceExcelSections_(sheetName, parsed.sheets[sheetName]).forEach(function(section) {
      Array.prototype.push.apply(rows, section.rows);
    });
  });
  return rows;
}

function KTPT_importSourcePdfColumnText_(items, minX, maxX, minY, maxY, width) {
  return (items || []).filter(function(item) {
    const center = (Number(item.x || 0) + Number(item.width || 0) / 2) / width;
    const y = Number(item.y || 0);
    return center >= minX && center < maxX && y >= minY && y < maxY;
  }).sort(function(a, b) {
    const dy = Number(a.y || 0) - Number(b.y || 0);
    return Math.abs(dy) > 3 ? dy : Number(a.x || 0) - Number(b.x || 0);
  }).map(function(item) { return KTPT_importText_(item.text || item.str); }).filter(Boolean).join(' ');
}

function KTPT_importSourceFromPdfPages_(pages) {
  const rows = [];
  (pages || []).forEach(function(page) {
    const items = page.items || [];
    const width = Number(page.width || 1);
    // Hai nhóm PDF thực tế dùng khổ Letter (792 pt) và A4 ngang (khoảng 842 pt).
    // Bảng A4 được căn lề/thu phóng khác Letter, vì vậy phải dùng hai bộ ranh giới cột.
    const layout = width > 820 ? {
      vessel: [0.035, 0.17], cargo: [0.17, 0.205], pier: [0.205, 0.24], pa: [0.24, 0.305],
      arrival: [0.335, 0.385], departure: [0.385, 0.435], note: [0.435, 0.49],
      craneShore: [0.52, 0.56], tractor: [0.56, 0.59], emptyHandler: [0.59, 0.62],
      fullHandler: [0.62, 0.65], rtg: [0.65, 0.68], forklift: [0.70, 0.735]
    } : {
      vessel: [0.025, 0.145], cargo: [0.145, 0.178], pier: [0.178, 0.218], pa: [0.218, 0.29],
      arrival: [0.325, 0.375], departure: [0.375, 0.43], note: [0.43, 0.50],
      craneShore: [0.535, 0.575], tractor: [0.575, 0.61], emptyHandler: [0.61, 0.645],
      fullHandler: [0.645, 0.675], rtg: [0.675, 0.705], forklift: [0.705, 0.74]
    };
    const allText = items.map(function(item) { return KTPT_importText_(item.text || item.str); }).join(' ');
    const shift = KTPT_importSourceShift_(allText);
    const headerCandidates = items.filter(function(item) {
      const x = Number(item.x || 0) / width;
      const text = KTPT_normalizeText_(item.text || item.str);
      return x < 0.2 && (text === 'ten' || text.indexOf('ten tau') !== -1);
    });
    if (!headerCandidates.length) return;
    const headerY = Math.min.apply(null, headerCandidates.map(function(item) { return Number(item.y || 0); }));
    const totalCandidates = items.filter(function(item) {
      const x = Number(item.x || 0) / width;
      const y = Number(item.y || 0);
      return x < 0.35 && y > headerY && KTPT_normalizeText_(item.text || item.str).indexOf('tong') === 0;
    });
    const totalY = totalCandidates.length
      ? Math.min.apply(null, totalCandidates.map(function(item) { return Number(item.y || 0); }))
      : Number(page.height || 1) * 0.65;
    const candidateYs = [];
    items.filter(function(item) {
      const x = (Number(item.x || 0) + Number(item.width || 0) / 2) / width;
      const y = Number(item.y || 0);
      return x >= layout.vessel[0] && x < layout.vessel[1] && y > headerY + 5 && y < totalY - 3;
    }).sort(function(a, b) { return Number(a.y || 0) - Number(b.y || 0); }).forEach(function(item) {
      const y = Number(item.y || 0);
      const existing = candidateYs.find(function(value) { return Math.abs(value - y) <= 4; });
      if (existing === undefined) candidateYs.push(y);
    });
    const validYs = candidateYs.filter(function(y, index) {
      const prev = index ? (candidateYs[index - 1] + y) / 2 : headerY + 5;
      const next = index < candidateYs.length - 1 ? (y + candidateYs[index + 1]) / 2 : totalY;
      const cargo = KTPT_importSourcePdfColumnText_(items, layout.cargo[0], layout.cargo[1], prev, next, width);
      const pier = KTPT_importSourcePdfColumnText_(items, layout.pier[0], layout.pier[1], prev, next, width);
      return !!(cargo && pier);
    });
    validYs.forEach(function(y, index) {
      const minY = index ? (validYs[index - 1] + y) / 2 : headerY + 5;
      const maxY = index < validYs.length - 1 ? (y + validYs[index + 1]) / 2 : totalY;
      const col = function(minX, maxX) { return KTPT_importSourcePdfColumnText_(items, minX, maxX, minY, maxY, width); };
      rows.push({
        source: 'Trang ' + (page.pageNumber || 1) + ', dòng ' + (index + 1),
        vessel: col(layout.vessel[0], layout.vessel[1]),
        cargo: col(layout.cargo[0], layout.cargo[1]),
        pier: col(layout.pier[0], layout.pier[1]),
        pa: col(layout.pa[0], layout.pa[1]),
        arrival: col(layout.arrival[0], layout.arrival[1]),
        departure: col(layout.departure[0], layout.departure[1]),
        note: col(layout.note[0], layout.note[1]),
        craneShore: col(layout.craneShore[0], layout.craneShore[1]),
        tractor: col(layout.tractor[0], layout.tractor[1]),
        emptyHandler: col(layout.emptyHandler[0], layout.emptyHandler[1]),
        fullHandler: col(layout.fullHandler[0], layout.fullHandler[1]),
        rtg: col(layout.rtg[0], layout.rtg[1]),
        forklift: col(layout.forklift[0], layout.forklift[1]),
        shift: shift
      });
    });
  });
  return rows;
}

function KTPT_importSourceFindGoods_(rawValue, rows) {
  const normalized = KTPT_normalizeText_(rawValue);
  let aliases = [normalized];
  if (normalized.indexOf('cont') !== -1) aliases = ['container', 'cont'];
  else if (['sat', 'fhs', 'hp', 'tla'].indexOf(normalized) !== -1 || normalized.indexOf('sat') !== -1) aliases = ['sat thep', 'sat'];
  for (let index = 0; index < aliases.length; index++) {
    const alias = aliases[index];
    const found = (rows || []).find(function(row) {
      const value = KTPT_normalizeText_(row.Loai_Hang_Hoa);
      return value === alias || value.indexOf(alias) !== -1 || alias.indexOf(value) !== -1;
    });
    if (found) return found;
  }
  return null;
}

function KTPT_importSourceFindGroup_(alias, rows) {
  const aliases = {
    MOBILE_CRANE: ['can cau bo di dong'],
    QC_CRANE: ['can cau qc', 'can cau gantry'],
    TRACTOR: ['xe dau keo'],
    RTG: ['can cau rtg'],
    FORKLIFT: ['xe nang'],
    CONTAINER_HANDLER: ['xe nang container']
  }[alias] || [];
  for (let index = 0; index < aliases.length; index++) {
    const found = (rows || []).find(function(row) { return KTPT_normalizeText_(row.Nhom_PT) === aliases[index]; });
    if (found) return found.Nhom_PT;
  }
  return aliases[0] || alias;
}

function KTPT_importSourceMatch_(tenTau, tgCc) {
  const dateKey = KTPT_importSourceDateKey_(tgCc);
  if (!KTPT_importText_(tenTau) || !dateKey) return { status: 'CHUA_XAC_DINH', Ma_CC: '', tau: null, matches: [] };
  const tauRows = typeof KTPT_importRowsAcrossYears_ === 'function'
    ? KTPT_importRowsAcrossYears_(SHEET_NAMES.KH_TAU)
    : KTPT_getCachedRowsSafe_(SHEET_NAMES.KH_TAU);
  const matches = (tauRows || []).filter(function(row) {
    return KTPT_normalizeText_(row.Ten_Tau) === KTPT_normalizeText_(tenTau) && KTPT_importSourceDateKey_(KTPT_getTauTgCc_(row)) === dateKey;
  });
  if (matches.length === 1) return { status: 'TIEP_TUC', Ma_CC: KTPT_importText_(matches[0].Ma_CC), tau: matches[0], matches: matches };
  if (matches.length > 1) return { status: 'TRUNG_NHIEU', Ma_CC: '', tau: null, matches: matches };
  return { status: 'TAO_MOI', Ma_CC: '', tau: null, matches: [] };
}

function KTPT_importSourceBoTriRows_() {
  return typeof KTPT_importRowsAcrossYears_ === 'function'
    ? KTPT_importRowsAcrossYears_(SHEET_NAMES.BO_TRI_PT)
    : KTPT_getCachedRowsSafe_(SHEET_NAMES.BO_TRI_PT);
}

function KTPT_importSourceSamePeriod_(row, maCc, shift) {
  if (!row || !shift || !shift.ngayCa) return false;
  if (KTPT_importText_(row.Ma_CC).replace(/^'/, '') !== KTPT_importText_(maCc).replace(/^'/, '')) return false;
  if (String(row.Trang_Thai_Dong || 'HIEU_LUC').trim().toUpperCase() === 'HUY') return false;
  if (String(row.Loai_Bo_Tri || 'TAU').trim().toUpperCase() !== 'TAU') return false;
  return KTPT_importSourceDateKey_(row.Ngay_Ca || row.TG_BD) === KTPT_importSourceDateKey_(shift.ngayCa)
    && String(row.Ca_KH || '').trim().toUpperCase() === String(shift.caKh || '').trim().toUpperCase();
}

function KTPT_importSourcePreviousAllocations_(rows, maCc, shift, periodStart) {
  if (!maCc) return [];
  const startTime = parseDateSafe(periodStart).getTime();
  const latest = {};
  (rows || []).forEach(function(row) {
    if (KTPT_importText_(row.Ma_CC).replace(/^'/, '') !== KTPT_importText_(maCc).replace(/^'/, '')) return;
    if (String(row.Trang_Thai_Dong || 'HIEU_LUC').trim().toUpperCase() === 'HUY') return;
    if (String(row.Loai_Bo_Tri || 'TAU').trim().toUpperCase() !== 'TAU') return;
    if (KTPT_importSourceSamePeriod_(row, maCc, shift)) return;
    const rowTime = parseDateSafe(row.TG_BD || row.Ngay_Ca).getTime();
    if (!isNaN(startTime) && !isNaN(rowTime) && rowTime >= startTime) return;
    const group = KTPT_importText_(row.Nhom_PT);
    if (!group) return;
    const key = KTPT_normalizeText_(group);
    const oldTime = latest[key] ? parseDateSafe(latest[key].TG_BD || latest[key].Ngay_Ca).getTime() : -Infinity;
    if (!latest[key] || isNaN(oldTime) || rowTime >= oldTime) latest[key] = row;
  });
  return Object.keys(latest).map(function(key) {
    const row = latest[key];
    return {
      Ma_BT: KTPT_importText_(row.Ma_BT).replace(/^'/, ''),
      Ma_KH_Ca: KTPT_importText_(row.Ma_KH_Ca).replace(/^'/, ''),
      Nhom_PT: row.Nhom_PT || '',
      Ma_PT: KTPT_importText_(row.Ma_PT).replace(/^'/, ''),
      Ma_PT_Bo_Sung: KTPT_importText_(row.Ma_PT_Bo_Sung).replace(/^'/, ''),
      Nhu_Cau_Khai_Thac: Number(row.Nhu_Cau_Khai_Thac || 0),
      Ghi_Chu: row.Ghi_Chu || '',
      TG_BD: row.TG_BD || '',
      TG_KT: row.TG_KT || ''
    };
  });
}

function KTPT_importSourceNormalizeRows_(rawRows) {
  const goodsRows = KTPT_getCachedRowsSafe_(SHEET_NAMES.DM_LOAI_HANG_HOA);
  const pierRows = KTPT_getCachedRowsSafe_(SHEET_NAMES.DM_CAU_CANG);
  const groupRows = KTPT_getCachedRowsSafe_(SHEET_NAMES.DM_NHOM_PT_KT);
  const boTriRows = KTPT_importSourceBoTriRows_();
  const errors = [];
  const warnings = [];
  const plans = [];
  (rawRows || []).forEach(function(raw, index) {
    const shift = raw.shift;
    const rowWarnings = [];
    const rowErrors = [];
    const reviewFields = [];
    if (!shift) rowErrors.push('Không đọc được Ca đêm/Ca ngày và ngày ca từ tiêu đề.');
    const plannedStart = KTPT_importSourceDateTime_(raw.arrival, shift && shift.ngayCa, shift && shift.caKh === 'DEM' ? 18 : 6);
    const departure = KTPT_importSourceDateTime_(raw.departure, shift && shift.ngayCa, shift && shift.caKh === 'DEM' ? 6 : 18);
    const notedArrival = KTPT_importSourceArrivalFromNote_(raw.note, shift);
    const arrival = notedArrival.value
      ? notedArrival
      : { value: plannedStart.value ? new Date(plannedStart.value.getTime()) : null, sourceText: raw.arrival || '', provisional: true };
    if (!plannedStart.value) { rowWarnings.push('Chưa đọc được Dự kiến làm; hãy nhập TG bắt đầu trong modal.'); reviewFields.push('TG_BD'); }
    else if (plannedStart.assumedTime) { rowWarnings.push('Dự kiến làm chỉ có ngày; TG bắt đầu đang là gợi ý và cần nhập thêm giờ.'); reviewFields.push('TG_BD'); }
    if (!arrival.value) { rowWarnings.push('Không có giờ cập trong ghi chú và không đọc được Dự kiến làm; hãy nhập TG cập cầu trong modal.'); reviewFields.push('TG_CC'); }
    else if (arrival.provisional) { rowWarnings.push('Ghi chú không có giờ cập dạng "3H Cập"; TG cập đang tạm lấy theo Dự kiến làm. Hãy kiểm tra và xác nhận ô màu vàng.'); reviewFields.push('TG_CC'); }
    if (!departure.value) { rowWarnings.push('Chưa đọc được giờ/ngày rời; hãy nhập trong modal.'); reviewFields.push('TG_RC'); }
    else if (departure.assumedTime) { rowWarnings.push('Dự kiến rời chỉ có ngày; TG rời đang là gợi ý và cần nhập thêm giờ.'); reviewFields.push('TG_RC'); }
    const goods = KTPT_importSourceFindGoods_(raw.cargo, goodsRows);
    const pier = KTPT_importFindCanonical_(pierRows, 'Cau_Cang', raw.pier);
    const match = KTPT_importSourceMatch_(raw.vessel, arrival.value);
    if (!goods && !match.tau) { rowWarnings.push('Hàng "' + raw.cargo + '" chưa khớp danh mục; hãy chọn lại Loại hàng hóa.'); reviewFields.push('Loai_Hang_Hoa'); }
    if (!pier && !match.tau) { rowWarnings.push('Cầu "' + raw.pier + '" chưa khớp DM_Cau_Cang; hãy chọn lại Cầu cảng.'); reviewFields.push('Cau_Cang'); }
    if (match.tau) {
      for (let warningIndex = rowWarnings.length - 1; warningIndex >= 0; warningIndex--) {
        if (/TG cập|giờ cập|Dự kiến rời|giờ\/ngày rời/i.test(rowWarnings[warningIndex])) rowWarnings.splice(warningIndex, 1);
      }
    }
    if (match.status === 'TRUNG_NHIEU') rowErrors.push('Có nhiều KH_Tau trùng tên tàu và ngày cập; cần sửa dữ liệu trùng trước khi tiếp tục.');
    const storedDeparture = match.tau ? parseDateSafe(KTPT_getTauTgRc_(match.tau)) : new Date(NaN);
    const window = KTPT_importSourceShiftWindow_(shift, plannedStart.value, !isNaN(storedDeparture.getTime()) ? storedDeparture : departure.value);
    if (window.needsReview) {
      rowWarnings.push('Khung ca cần đối chiếu với Dự kiến làm/rời; TGBĐ/TGKT đang được gán theo ca để kiểm tra.');
      reviewFields.push('TG_BD', 'TG_KT');
    }
    const sourceDemands = KTPT_importSourceDemands_(raw).map(function(item) {
      return {
        Nhom_PT: KTPT_importSourceFindGroup_(item.alias, groupRows),
        Nhu_Cau_Khai_Thac: item.demand,
        Ma_PT: '',
        Ghi_Chu: 'Nhu cầu đọc từ file kế hoạch sản xuất'
      };
    });
    if (!sourceDemands.length) rowWarnings.push('Không đọc được nhu cầu phương tiện ở dòng này.');
    const exactPeriodRows = match.status === 'TIEP_TUC'
      ? boTriRows.filter(function(row) { return KTPT_importSourceSamePeriod_(row, match.Ma_CC, shift); })
      : [];
    const previousAllocations = match.status === 'TIEP_TUC'
      ? KTPT_importSourcePreviousAllocations_(boTriRows, match.Ma_CC, shift, window.start)
      : [];
    const alreadyImported = exactPeriodRows.length > 0;
    const demands = match.status === 'TIEP_TUC' && previousAllocations.length ? previousAllocations : sourceDemands;
    if (match.status === 'TIEP_TUC' && !alreadyImported && previousAllocations.length) {
      rowWarnings.push('Kế hoạch tiếp tục đã nạp thông tin tàu và bố trí PT gần nhất từ sheet; hãy chỉ sửa phần thay đổi.');
    }
    const planDate = shift && shift.ngayCa;
    let plannedAt = planDate ? new Date(planDate.getFullYear(), planDate.getMonth(), planDate.getDate(), 14, 0, 0, 0) : new Date();
    if (shift && shift.caKh === 'NGAY') plannedAt.setDate(plannedAt.getDate() - 1);
    const noteParts = [];
    if (raw.pa) noteParts.push('Phương án nguồn: ' + raw.pa);
    if (raw.note) noteParts.push('Ghi chú nguồn: ' + raw.note);
    const plan = {
      index: index,
      source: raw.source || ('Dòng ' + (index + 1)),
      Ten_Tau: match.tau ? match.tau.Ten_Tau : raw.vessel,
      Loai_Hang_Hoa: match.tau ? match.tau.Loai_Hang_Hoa : (goods ? goods.Loai_Hang_Hoa : ''),
      Loai_Hang_Nguon: raw.cargo,
      Cau_Cang: match.tau ? match.tau.Cau_Cang : (pier ? pier.Cau_Cang : ''),
      Cau_Cang_Nguon: raw.pier,
      TG_CC: match.tau ? KTPT_getTauTgCc_(match.tau) : arrival.value,
      TG_RC: match.tau ? KTPT_getTauTgRc_(match.tau) : departure.value,
      Du_Kien_Lam_Nguon: raw.arrival,
      Du_Kien_Roi_Nguon: raw.departure,
      TG_CC_Nguon: notedArrival.sourceText,
      TG_CC_Tam_Tu_Du_Kien_Lam: match.tau ? false : !!arrival.provisional,
      SL_XD: match.tau ? match.tau.SL_XD : '',
      Don_Vi_SL: match.tau ? match.tau.Don_Vi_SL : (goods ? goods.Don_Vi_SL_Mac_Dinh : ''),
      Ghi_Chu: match.tau ? match.tau.Ghi_Chu : noteParts.join(' | '),
      Ghi_Chu_Nguon: noteParts.join(' | '),
      Phuong_An_Nguon: raw.pa,
      Ngay_Ca: planDate,
      Ca_KH: shift ? shift.caKh : '',
      Thoi_Diem_Lap_KH: plannedAt,
      TG_BD: window.start,
      TG_KT: window.end,
      matchStatus: alreadyImported ? 'DA_NHAP' : match.status,
      Ma_CC: match.Ma_CC,
      matchedTau: match.tau,
      useStoredTau: match.status === 'TIEP_TUC',
      previousAllocations: previousAllocations,
      sourceDemands: sourceDemands,
      alreadyImported: alreadyImported,
      existingPeriodRows: exactPeriodRows.length,
      demands: demands,
      reviewFields: Array.from(new Set(match.status === 'TIEP_TUC'
        ? reviewFields.filter(function(field) { return ['TG_CC', 'TG_RC', 'SL_XD', 'Loai_Hang_Hoa', 'Cau_Cang'].indexOf(field) === -1; })
        : reviewFields.concat(['SL_XD']))),
      warnings: rowWarnings,
      errors: rowErrors,
      canOpen: !!raw.vessel && rowErrors.length === 0 && !alreadyImported
    };
    plans.push(plan);
    rowWarnings.forEach(function(message) { KTPT_importIssue_(warnings, raw.source || '', index + 1, '', message); });
    rowErrors.forEach(function(message) { KTPT_importIssue_(errors, raw.source || '', index + 1, '', message); });
  });
  if (!plans.length) KTPT_importIssue_(errors, '', '', '', 'Không tìm thấy dòng kế hoạch tàu trong file. Hãy kiểm tra đúng mẫu Kế hoạch sản xuất.');
  return { plans: plans, errors: errors, warnings: warnings };
}

function KTPT_importSourcePlanStatusCounts_(plans) {
  const rows = plans || [];
  return {
    newPlans: rows.filter(function(row) { return row.matchStatus === 'TAO_MOI'; }).length,
    continuedPlans: rows.filter(function(row) { return row.matchStatus === 'TIEP_TUC' && !row.alreadyImported; }).length,
    pendingPlans: rows.filter(function(row) { return row.matchStatus === 'CHUA_XAC_DINH'; }).length,
    alreadyImportedPlans: rows.filter(function(row) { return !!row.alreadyImported; }).length
  };
}

function KTPT_previewImportFile(payload) {
  const input = payload || {};
  const fileName = String(input.fileName || '').trim();
  let rawRows;
  if (/\.pdf$/i.test(fileName)) {
    if (!Array.isArray(input.pdfPages) || !input.pdfPages.length) throw new Error('Không nhận được nội dung PDF đã trích xuất từ trình duyệt.');
    rawRows = KTPT_importSourceFromPdfPages_(input.pdfPages);
  } else if (/\.xlsx$/i.test(fileName)) {
    rawRows = KTPT_importSourceFromXlsx_(KTPT_importReadXlsx_(input));
  } else {
    throw new Error('Chỉ chấp nhận file kế hoạch .xlsx hoặc .pdf.');
  }
  const result = KTPT_importSourceNormalizeRows_(rawRows);
  const statusCounts = KTPT_importSourcePlanStatusCounts_(result.plans);
  return KTPT_toClientValue_({
    success: true,
    version: 'KTPT_SOURCE_PLAN_V6_20260813',
    fileName: fileName,
    directWrite: false,
    plans: result.plans,
    errors: result.errors,
    warnings: result.warnings,
    summary: {
      planRows: result.plans.length,
      newPlans: statusCounts.newPlans,
      continuedPlans: statusCounts.continuedPlans,
      pendingPlans: statusCounts.pendingPlans,
      alreadyImportedPlans: statusCounts.alreadyImportedPlans,
      demandGroups: result.plans.reduce(function(total, row) { return total + row.demands.length; }, 0),
      errorCount: result.errors.length,
      warningCount: result.warnings.length
    },
    message: result.plans.length
      ? 'Đã đọc file. Chọn một tàu để kiểm tra trong modal trước khi lưu.'
      : 'Không đọc được dòng kế hoạch tàu.'
  });
}

function KTPT_resolveSourcePlanMatch(payload) {
  const input = payload || {};
  const tgCc = KTPT_parseRequiredDate_(input.TG_CC, 'TG cập cầu');
  const result = KTPT_importSourceMatch_(input.Ten_Tau, tgCc);
  if (result.status === 'TRUNG_NHIEU') {
    throw new Error('Có nhiều lần cập trùng tên tàu và ngày cập. Hãy sửa dữ liệu trùng trong KH_Tau trước khi tiếp tục.');
  }
  return KTPT_toClientValue_({
    success: true,
    status: result.status,
    Ma_CC: result.Ma_CC,
    tau: result.tau ? Object.assign({}, result.tau, {
      TG_CC: KTPT_getTauTgCc_(result.tau),
      TG_RC: KTPT_getTauTgRc_(result.tau)
    }) : null
  });
}

function KTPT_confirmSourcePlanImport_() {
  throw new Error('Luồng nhập mới không ghi trực tiếp vào sheet. Hãy chọn tàu trong preview, kiểm tra modal và lưu bằng nút Lưu kế hoạch/bố trí.');
}

// ====================================================================
// 11/08/2026 - Import V2 theo Ma ke hoach than thien, nhieu ngay/ca.
// Cac override duoi day thay contract compact cu ma khong lam thay doi
// ba API global da duoc giao dien su dung.
// ====================================================================

function KTPT_getImportTemplateInfo() {
  return {
    success: true,
    version: 'KTPT_IMPORT_V2_20260811',
    visibleSheets: ['KE_HOACH', 'BO_TRI_PT'],
    planKeyHeader: 'Mã kế hoạch',
    note: 'Ma ke hoach duoc anh xa ben vung sang Ma_CC. Khong con cot Nghiep_Vu; app tu xac dinh tao moi hay tiep tuc.'
  };
}

function KTPT_importHeaderMap_(cells, rowNumber, maxColumn) {
  const map = {};
  for (let index = 0; index < maxColumn; index++) {
    const column = String.fromCharCode(65 + index);
    const header = KTPT_importText_(KTPT_importCell_(cells, column + rowNumber));
    if (header) map[KTPT_normalizeText_(header)] = column;
  }
  return map;
}

function KTPT_importRequiredColumn_(map, header, sheetName) {
  const column = map[KTPT_normalizeText_(header)];
  if (!column) throw new Error('Sheet ' + sheetName + ' thieu cot bat buoc ' + header + '.');
  return column;
}

function KTPT_importAssertHeaders_(planCells, allocationCells) {
  const planMap = KTPT_importHeaderMap_(planCells, 5, 20);
  const allocationMap = KTPT_importHeaderMap_(allocationCells, 5, 20);
  ['Mã kế hoạch', 'P_A', 'Ten_Tau', 'Loai_Hang_Hoa', 'Cau_Cang', 'TG_CC', 'TG_RC', 'SL_XD', 'Don_Vi_SL', 'Trang_Thai', 'Ghi_Chu'].forEach(function(header) {
    KTPT_importRequiredColumn_(planMap, header, 'KE_HOACH');
  });
  ['Mã kế hoạch', 'Ngay_Ca', 'Ca_KH', 'Nhom_PT', 'Ma_PT', 'Khu_Vuc', 'TG_BD', 'TG_KT', 'Nhu_Cau_Khai_Thac', 'Ghi_Chu'].forEach(function(header) {
    KTPT_importRequiredColumn_(allocationMap, header, 'BO_TRI_PT');
  });
  if (planMap[KTPT_normalizeText_('Nghiep_Vu')] || planMap[KTPT_normalizeText_('Nghiep vu')]) {
    throw new Error('Mau V2 khong con cot Nghiep_Vu. Hay dung file mau moi nhat.');
  }
  return { plan: planMap, allocation: allocationMap };
}

function KTPT_importValueByHeader_(cells, headerMap, header, rowNumber) {
  const column = headerMap[KTPT_normalizeText_(header)];
  return column ? KTPT_importCell_(cells, column + rowNumber) : '';
}

function KTPT_importBuildModel_(parsed) {
  const sheets = parsed.sheets || {};
  const planCells = sheets.KE_HOACH;
  const allocationCells = sheets.BO_TRI_PT;
  if (!planCells || !allocationCells) throw new Error('File phai co hai sheet KE_HOACH va BO_TRI_PT.');
  const headers = KTPT_importAssertHeaders_(planCells, allocationCells);
  const model = { fileName: parsed.fileName, plans: [], allocations: [] };

  for (let row = 6; row <= 305; row++) {
    const code = KTPT_importText_(KTPT_importValueByHeader_(planCells, headers.plan, 'Mã kế hoạch', row));
    const name = KTPT_importText_(KTPT_importValueByHeader_(planCells, headers.plan, 'Ten_Tau', row));
    if (!code && !name) continue;
    model.plans.push({
      rowNumber: row,
      planCode: code,
      loaiBoTri: KTPT_importText_(KTPT_importValueByHeader_(planCells, headers.plan, 'P_A', row)),
      tenTauCongViec: name,
      loaiHangHoa: KTPT_importText_(KTPT_importValueByHeader_(planCells, headers.plan, 'Loai_Hang_Hoa', row)),
      cauCang: KTPT_importText_(KTPT_importValueByHeader_(planCells, headers.plan, 'Cau_Cang', row)),
      tgCc: KTPT_importValueByHeader_(planCells, headers.plan, 'TG_CC', row),
      tgRc: KTPT_importValueByHeader_(planCells, headers.plan, 'TG_RC', row),
      slXd: KTPT_importValueByHeader_(planCells, headers.plan, 'SL_XD', row),
      donViSl: KTPT_importText_(KTPT_importValueByHeader_(planCells, headers.plan, 'Don_Vi_SL', row)),
      trangThai: KTPT_importText_(KTPT_importValueByHeader_(planCells, headers.plan, 'Trang_Thai', row)),
      ghiChu: KTPT_importText_(KTPT_importValueByHeader_(planCells, headers.plan, 'Ghi_Chu', row))
    });
  }

  for (let row = 6; row <= 405; row++) {
    const code = KTPT_importText_(KTPT_importValueByHeader_(allocationCells, headers.allocation, 'Mã kế hoạch', row));
    const group = KTPT_importText_(KTPT_importValueByHeader_(allocationCells, headers.allocation, 'Nhom_PT', row));
    if (!code && !group) continue;
    model.allocations.push({
      rowNumber: row,
      planCode: code,
      ngayCa: KTPT_importValueByHeader_(allocationCells, headers.allocation, 'Ngay_Ca', row),
      caKh: KTPT_importText_(KTPT_importValueByHeader_(allocationCells, headers.allocation, 'Ca_KH', row)),
      nhomPt: group,
      maPt: KTPT_importText_(KTPT_importValueByHeader_(allocationCells, headers.allocation, 'Ma_PT', row)).toUpperCase(),
      loaiBoTri: KTPT_importText_(KTPT_importValueByHeader_(allocationCells, headers.allocation, 'Loai_Bo_Tri', row)),
      khuVuc: KTPT_importText_(KTPT_importValueByHeader_(allocationCells, headers.allocation, 'Khu_Vuc', row)),
      tgBd: KTPT_importValueByHeader_(allocationCells, headers.allocation, 'TG_BD', row),
      tgKt: KTPT_importValueByHeader_(allocationCells, headers.allocation, 'TG_KT', row),
      nhuCau: KTPT_importValueByHeader_(allocationCells, headers.allocation, 'Nhu_Cau_Khai_Thac', row),
      ghiChu: KTPT_importText_(KTPT_importValueByHeader_(allocationCells, headers.allocation, 'Ghi_Chu', row))
    });
  }
  return model;
}

function KTPT_importNormalizePlanStatus_(value) {
  const normalized = KTPT_normalizeText_(value).replace(/\s+/g, '_');
  if (!normalized || normalized === 'dang_thuc_hien' || normalized === 'dang_lam') return 'DANG_THUC_HIEN';
  if (normalized === 'hoan_thanh' || normalized === 'da_hoan_thanh') return 'HOAN_THANH';
  return '';
}

function KTPT_importRowsAcrossYears_(baseSheetName) {
  const names = [baseSheetName];
  const currentYear = new Date().getFullYear();
  for (let year = currentYear - 5; year < currentYear; year++) names.push(baseSheetName + '_' + year);
  const result = [];
  const seen = {};
  names.forEach(function(sheetName) {
    (KTPT_getCachedRowsSafe_(sheetName) || []).forEach(function(row) {
      const identity = [sheetName, row.Ma_CC || '', row.Ma_BT || '', row.Ma_Ke_Hoach || '', row.TG_BD || row.TG_CC || ''].join('|');
      if (!seen[identity]) { seen[identity] = true; result.push(row); }
    });
  });
  return result;
}

function KTPT_importBuildMappingIndex_(tauRows, boTriRows) {
  const index = {};
  function put(code, loai, maCc, status, row) {
    const rawCode = KTPT_importText_(code);
    const key = KTPT_normalizeText_(rawCode);
    if (!key) return;
    const current = index[key] || { planCode: rawCode, loaiBoTri: '', maCc: '', status: '', tauRow: null, conflict: '' };
    const normalizedLoai = KTPT_importText_(loai).toUpperCase();
    const normalizedMaCc = KTPT_importText_(maCc);
    if (current.loaiBoTri && normalizedLoai && current.loaiBoTri !== normalizedLoai) current.conflict = 'Mã kế hoạch dang lien ket voi nhieu P/A khai thac.';
    if (current.maCc && normalizedMaCc && current.maCc !== normalizedMaCc) current.conflict = 'Mã kế hoạch dang lien ket voi nhieu Ma_CC.';
    current.loaiBoTri = current.loaiBoTri || normalizedLoai;
    current.maCc = current.maCc || normalizedMaCc;
    if (KTPT_importNormalizePlanStatus_(status) === 'HOAN_THANH') current.status = 'HOAN_THANH';
    else current.status = current.status || KTPT_importNormalizePlanStatus_(status) || 'DANG_THUC_HIEN';
    if (row && row.Ten_Tau) current.tauRow = row;
    index[key] = current;
  }
  (tauRows || []).forEach(function(row) {
    let status = row.Trang_Thai_Ke_Hoach;
    const end = parseDateSafe(KTPT_getTauTgRc_(row)).getTime();
    if (!KTPT_importText_(status) && !isNaN(end) && end < new Date().getTime()) status = 'HOAN_THANH';
    put(row.Ma_Ke_Hoach, KTPT_LOAI_BO_TRI.TAU, row.Ma_CC, status, row);
  });
  (boTriRows || []).forEach(function(row) {
    put(row.Ma_Ke_Hoach, row.Loai_Bo_Tri, row.Ma_CC, row.Trang_Thai_Ke_Hoach, null);
  });
  return index;
}

function KTPT_importSameTime_(left, right) {
  const a = parseDateSafe(left).getTime();
  const b = parseDateSafe(right).getTime();
  return !isNaN(a) && !isNaN(b) && Math.abs(a - b) <= 60000;
}

function KTPT_importSameMaPtSet_(left, right) {
  const a = KTPT_parseMaPtList(left).map(function(x) { return String(x).toUpperCase(); }).sort().join(',');
  const b = KTPT_parseMaPtList(right).map(function(x) { return String(x).toUpperCase(); }).sort().join(',');
  return a === b;
}

function KTPT_importIsExistingAllocation_(plan, group, existingRows) {
  return (existingRows || []).some(function(row) {
    if (String(row.Trang_Thai_Dong || '').trim() === KTPT_TRANG_THAI_DONG.HUY) return false;
    const sameOwner = KTPT_normalizeText_(row.Ma_Ke_Hoach) === KTPT_normalizeText_(plan.planCode) ||
      (plan.matchedTau && KTPT_importText_(row.Ma_CC) === KTPT_importText_(plan.matchedTau.Ma_CC));
    if (!sameOwner) return false;
    return KTPT_normalizeText_(row.Nhom_PT) === KTPT_normalizeText_(group.nhomPt) &&
      KTPT_importSameMaPtSet_(row.Ma_PT, group.maPts.join(',')) &&
      KTPT_importSameTime_(row.TG_BD, group.tgBd) &&
      KTPT_importSameTime_(row.TG_KT, group.tgKt) &&
      Number(row.Nhu_Cau_Khai_Thac || 0) === Number(group.nhuCau || 0) &&
      KTPT_normalizeText_(row.Khu_Vuc) === KTPT_normalizeText_(group.khuVuc);
  });
}

function KTPT_importInferPlannedAt_(ngayCa, caKh) {
  const date = parseDateSafe(ngayCa);
  if (isNaN(date.getTime())) return new Date();
  const result = new Date(date.getFullYear(), date.getMonth(), date.getDate(), 14, 0, 0, 0);
  if (caKh === 'NGAY') result.setDate(result.getDate() - 1);
  return result;
}

function KTPT_importIsOpenTau_(row) {
  if (KTPT_importNormalizePlanStatus_(row && row.Trang_Thai_Ke_Hoach) === 'HOAN_THANH') return false;
  const end = parseDateSafe(KTPT_getTauTgRc_(row)).getTime();
  return !isNaN(end) && end >= new Date().getTime();
}

function KTPT_importValidateModel_(model) {
  const errors = [];
  const warnings = [];
  const goodsRows = KTPT_getCachedRowsSafe_(SHEET_NAMES.DM_LOAI_HANG_HOA);
  const pierRows = KTPT_getCachedRowsSafe_(SHEET_NAMES.DM_CAU_CANG);
  const groupRows = KTPT_getCachedRowsSafe_(SHEET_NAMES.DM_NHOM_PT_KT);
  const equipmentRows = KTPT_getCachedRowsSafe_(SHEET_NAMES.DM_PT);
  const tauRows = KTPT_importRowsAcrossYears_(SHEET_NAMES.KH_TAU);
  const boTriRows = KTPT_importRowsAcrossYears_(SHEET_NAMES.BO_TRI_PT);
  const mappingIndex = KTPT_importBuildMappingIndex_(tauRows, boTriRows);
  const equipmentMap = {};
  equipmentRows.forEach(function(row) {
    const code = KTPT_importText_(row.Ma_PT).toUpperCase();
    if (code) equipmentMap[code] = row;
  });

  const planByCode = {};
  const normalizedPlans = [];
  const blankPlanRows = (model.plans || []).filter(function(row) { return !KTPT_importText_(row.planCode); });
  (model.plans || []).forEach(function(raw) {
    const planCode = KTPT_importText_(raw.planCode);
    const planKey = planCode ? KTPT_normalizeText_(planCode) : '__blank_plan__';
    if (!planCode && blankPlanRows.length > 1) {
      KTPT_importIssue_(errors, 'KE_HOACH', raw.rowNumber, 'Mã kế hoạch', 'File co nhieu ke hoach de trong Mã kế hoạch; hay nhap ma de lien ket dung BO_TRI_PT.');
    } else if (planByCode[planKey]) {
      KTPT_importIssue_(errors, 'KE_HOACH', raw.rowNumber, 'Mã kế hoạch', 'Mã kế hoạch bi trung voi dong ' + planByCode[planKey].rowNumber + '.');
    }

    const loai = KTPT_importText_(raw.loaiBoTri).toUpperCase();
    if ([KTPT_LOAI_BO_TRI.TAU, KTPT_LOAI_BO_TRI.BAI, KTPT_LOAI_BO_TRI.KHAC].indexOf(loai) === -1) {
      KTPT_importIssue_(errors, 'KE_HOACH', raw.rowNumber, 'P_A', 'P_A phai la TAU, BAI hoac KHAC.');
    }
    if (!raw.tenTauCongViec) KTPT_importIssue_(errors, 'KE_HOACH', raw.rowNumber, 'Ten_Tau', 'Vui long nhap ten tau/ten phuong an.');
    const status = KTPT_importNormalizePlanStatus_(raw.trangThai);
    if (!status) KTPT_importIssue_(errors, 'KE_HOACH', raw.rowNumber, 'Trang_Thai', 'Trang_Thai phai la DANG_THUC_HIEN hoac HOAN_THANH.');

    let mapping = planCode ? mappingIndex[KTPT_normalizeText_(planCode)] : null;
    if (!planCode && loai === KTPT_LOAI_BO_TRI.TAU && raw.tenTauCongViec) {
      const openMatches = tauRows.filter(function(row) {
        return KTPT_importIsOpenTau_(row) && KTPT_normalizeText_(row.Ten_Tau) === KTPT_normalizeText_(raw.tenTauCongViec);
      });
      if (openMatches.length > 1) {
        KTPT_importIssue_(errors, 'KE_HOACH', raw.rowNumber, 'Mã kế hoạch', 'Co nhieu lan cap dang mo cung ten tau; hay nhap Mã kế hoạch de chon dung lan cap.');
      } else if (openMatches.length === 1) {
        mapping = {
          planCode: KTPT_importText_(openMatches[0].Ma_Ke_Hoach) || KTPT_importText_(openMatches[0].Ma_CC),
          loaiBoTri: KTPT_LOAI_BO_TRI.TAU,
          maCc: KTPT_importText_(openMatches[0].Ma_CC),
          status: 'DANG_THUC_HIEN',
          tauRow: openMatches[0],
          conflict: ''
        };
      }
    }
    if (mapping && mapping.conflict) KTPT_importIssue_(errors, 'KE_HOACH', raw.rowNumber, 'Mã kế hoạch', mapping.conflict);
    if (mapping && mapping.loaiBoTri && mapping.loaiBoTri !== loai) {
      KTPT_importIssue_(errors, 'KE_HOACH', raw.rowNumber, 'P_A', 'Mã kế hoạch da duoc gan cho P_A ' + mapping.loaiBoTri + '.');
    }
    if (mapping && mapping.status === 'HOAN_THANH') {
      KTPT_importIssue_(errors, 'KE_HOACH', raw.rowNumber, 'Trang_Thai', 'Mã kế hoạch da HOAN_THANH, khong duoc them bo tri ky moi. Hay tao ke hoach moi hoac dung dung Mã kế hoạch cua lan cap dang mo.');
    }

    let tgCc = null;
    let tgRc = null;
    let canonicalGoods = null;
    let canonicalPier = null;
    let matchedTau = null;
    if (loai === KTPT_LOAI_BO_TRI.TAU) {
      canonicalGoods = KTPT_importFindCanonical_(goodsRows, 'Loai_Hang_Hoa', raw.loaiHangHoa);
      canonicalPier = KTPT_importFindCanonical_(pierRows, 'Cau_Cang', raw.cauCang);
      if (!canonicalGoods) KTPT_importIssue_(errors, 'KE_HOACH', raw.rowNumber, 'Loai_Hang_Hoa', 'Loai hang khong co trong DM_Loai_Hang_Hoa.');
      if (!canonicalPier) KTPT_importIssue_(errors, 'KE_HOACH', raw.rowNumber, 'Cau_Cang', 'Cau cang khong co trong DM_Cau_Cang.');
      try { tgCc = KTPT_importExcelDate_(raw.tgCc, 'TG_CC'); } catch (e) { KTPT_importIssue_(errors, 'KE_HOACH', raw.rowNumber, 'TG_CC', e.message); }
      try { tgRc = KTPT_importExcelDate_(raw.tgRc, 'TG_RC'); } catch (e) { KTPT_importIssue_(errors, 'KE_HOACH', raw.rowNumber, 'TG_RC', e.message); }
      if (tgCc && tgRc && tgRc.getTime() <= tgCc.getTime()) KTPT_importIssue_(errors, 'KE_HOACH', raw.rowNumber, 'TG_RC', 'TG_RC phai sau TG_CC.');
      if (canonicalGoods && raw.donViSl && KTPT_normalizeText_(raw.donViSl) !== KTPT_normalizeText_(canonicalGoods.Don_Vi_SL_Mac_Dinh)) {
        KTPT_importIssue_(errors, 'KE_HOACH', raw.rowNumber, 'Don_Vi_SL', 'Don_Vi_SL khong dung don vi mac dinh cua loai hang.');
      }
      if (mapping && mapping.maCc) {
        matchedTau = tauRows.find(function(row) { return KTPT_importText_(row.Ma_CC) === mapping.maCc; }) || null;
        if (!matchedTau) KTPT_importIssue_(errors, 'KE_HOACH', raw.rowNumber, 'Mã kế hoạch', 'Khong tim thay KH_Tau theo Ma_CC da anh xa. Hay kiem tra lai Mã kế hoạch hoac khoi phuc du lieu lien ket.');
        else {
          if (KTPT_normalizeText_(matchedTau.Ten_Tau) !== KTPT_normalizeText_(raw.tenTauCongViec) ||
              KTPT_normalizeText_(matchedTau.Cau_Cang) !== KTPT_normalizeText_(canonicalPier && canonicalPier.Cau_Cang) ||
              !KTPT_importSameTime_(KTPT_getTauTgCc_(matchedTau), tgCc)) {
            KTPT_importIssue_(errors, 'KE_HOACH', raw.rowNumber, 'Mã kế hoạch', 'Mã kế hoạch khong khop ten tau/TG cap/cau. Hay chon dung Mã kế hoạch hoac dung Sua thong tin ke hoach tren app.');
          }
        }
      }
    }

    const slXd = raw.slXd === '' ? '' : Number(raw.slXd);
    if (raw.slXd !== '' && !isFinite(slXd)) KTPT_importIssue_(errors, 'KE_HOACH', raw.rowNumber, 'SL_XD', 'SL_XD phai la so hop le.');
    const normalized = {
      rowNumber: raw.rowNumber,
      planCode: planCode || (matchedTau ? (KTPT_importText_(matchedTau.Ma_Ke_Hoach) || KTPT_importText_(matchedTau.Ma_CC)) : ''),
      planKey: planKey,
      autoPlanCode: !planCode && !matchedTau,
      loaiBoTri: loai,
      tenTauCongViec: raw.tenTauCongViec,
      loaiHangHoa: canonicalGoods ? canonicalGoods.Loai_Hang_Hoa : raw.loaiHangHoa,
      donViSl: raw.donViSl || (canonicalGoods ? canonicalGoods.Don_Vi_SL_Mac_Dinh : ''),
      cauCang: canonicalPier ? canonicalPier.Cau_Cang : raw.cauCang,
      tgCc: tgCc,
      tgRc: tgRc,
      slXd: slXd,
      trangThai: status || 'DANG_THUC_HIEN',
      ghiChu: raw.ghiChu,
      mapping: mapping,
      matchedTau: matchedTau,
      allocationGroups: []
    };
    if (planKey && !planByCode[planKey]) planByCode[planKey] = normalized;
    normalizedPlans.push(normalized);
  });
  if (!normalizedPlans.length) KTPT_importIssue_(errors, 'KE_HOACH', 6, '', 'File khong co dong ke hoach nao.');

  const importedPtRanges = [];
  const groupMap = {};
  (model.allocations || []).forEach(function(raw) {
    const rawPlanCode = KTPT_importText_(raw.planCode);
    const plan = planByCode[rawPlanCode ? KTPT_normalizeText_(rawPlanCode) : '__blank_plan__'];
    if (!plan) {
      KTPT_importIssue_(errors, 'BO_TRI_PT', raw.rowNumber, 'Mã kế hoạch', 'Mã kế hoạch khong ton tai trong KE_HOACH.');
      return;
    }
    const caKh = KTPT_importNormalizeCa_(raw.caKh);
    if (!caKh) KTPT_importIssue_(errors, 'BO_TRI_PT', raw.rowNumber, 'Ca_KH', 'Ca_KH phai la NGAY hoac DEM.');
    let ngayCa = null;
    try { ngayCa = KTPT_importExcelDate_(raw.ngayCa, 'Ngay_Ca'); } catch (e) { KTPT_importIssue_(errors, 'BO_TRI_PT', raw.rowNumber, 'Ngay_Ca', e.message); }
    if (ngayCa) ngayCa = new Date(ngayCa.getFullYear(), ngayCa.getMonth(), ngayCa.getDate());
    if (raw.loaiBoTri && KTPT_importText_(raw.loaiBoTri).toUpperCase() !== plan.loaiBoTri) {
      KTPT_importIssue_(errors, 'BO_TRI_PT', raw.rowNumber, 'Loai_Bo_Tri', 'Loai_Bo_Tri khong khop P_A trong KE_HOACH.');
    }
    const group = KTPT_importFindCanonical_(groupRows, 'Nhom_PT', raw.nhomPt);
    if (!group) KTPT_importIssue_(errors, 'BO_TRI_PT', raw.rowNumber, 'Nhom_PT', 'Nhom_PT khong co trong DM_Nhom_PT_KT.');
    if (!raw.khuVuc) KTPT_importIssue_(errors, 'BO_TRI_PT', raw.rowNumber, 'Khu_Vuc', 'Khu_Vuc khong duoc de trong.');
    let tgBd = null;
    let tgKt = null;
    try { tgBd = KTPT_importExcelDate_(raw.tgBd, 'TG_BD'); } catch (e) { KTPT_importIssue_(errors, 'BO_TRI_PT', raw.rowNumber, 'TG_BD', e.message); }
    try { tgKt = KTPT_importExcelDate_(raw.tgKt, 'TG_KT'); } catch (e) { KTPT_importIssue_(errors, 'BO_TRI_PT', raw.rowNumber, 'TG_KT', e.message); }
    if (tgBd && tgKt && tgKt.getTime() <= tgBd.getTime()) KTPT_importIssue_(errors, 'BO_TRI_PT', raw.rowNumber, 'TG_KT', 'TG_KT phai sau TG_BD.');
    if (plan.loaiBoTri === KTPT_LOAI_BO_TRI.TAU && tgBd && tgKt && plan.tgCc && plan.tgRc &&
        (tgBd.getTime() < plan.tgCc.getTime() || tgKt.getTime() > plan.tgRc.getTime())) {
      KTPT_importIssue_(errors, 'BO_TRI_PT', raw.rowNumber, 'TG_BD/TG_KT', 'TGBD/TGKT da nhap phai nam trong thoi gian tau o cau; server khong tu ghi de gio nguoi dung.');
    }
    const demand = Number(raw.nhuCau);
    if (!isFinite(demand) || demand <= 0) KTPT_importIssue_(errors, 'BO_TRI_PT', raw.rowNumber, 'Nhu_Cau_Khai_Thac', 'Nhu cau phai lon hon 0.');

    const codes = [];
    KTPT_parseMaPtList(raw.maPt).forEach(function(codeValue) {
      const code = KTPT_importText_(codeValue).toUpperCase();
      if (!code || codes.indexOf(code) !== -1) {
        if (code) KTPT_importIssue_(errors, 'BO_TRI_PT', raw.rowNumber, 'Ma_PT', 'Ma_PT ' + code + ' bi lap trong cung dong.');
        return;
      }
      codes.push(code);
      const equipment = equipmentMap[code];
      if (!equipment) KTPT_importIssue_(errors, 'BO_TRI_PT', raw.rowNumber, 'Ma_PT', 'Ma_PT ' + code + ' khong co trong DM_PT.');
      else {
        if (group && KTPT_normalizeText_(equipment.Nhom_PT) !== KTPT_normalizeText_(group.Nhom_PT)) {
          KTPT_importIssue_(errors, 'BO_TRI_PT', raw.rowNumber, 'Ma_PT', 'PT ' + code + ' thuoc nhom ' + equipment.Nhom_PT + '.');
        }
        if (KTPT_normalizeText_(equipment.Trang_thai) !== 'hoat dong') {
          KTPT_importIssue_(errors, 'BO_TRI_PT', raw.rowNumber, 'Ma_PT', 'PT ' + code + ' dang o trang thai ' + (equipment.Trang_thai || 'khong xac dinh') + '. Hay chon PT dang hoat dong hoac cap nhat trang thai PT truoc khi import.');
        }
      }
      if (tgBd && tgKt) {
        importedPtRanges.forEach(function(old) {
          if (old.maPt === code && tgBd.getTime() < old.end && old.start < tgKt.getTime()) {
            KTPT_importIssue_(errors, 'BO_TRI_PT', raw.rowNumber, 'Ma_PT', 'PT ' + code + ' trung thoi gian voi dong ' + old.rowNumber + ' trong file.');
          }
        });
        importedPtRanges.push({ maPt: code, start: tgBd.getTime(), end: tgKt.getTime(), rowNumber: raw.rowNumber });
      }
    });

    if (!group || !ngayCa || !caKh || !tgBd || !tgKt || !isFinite(demand) || demand <= 0) return;
    const key = [plan.planKey, ngayCa.getTime(), caKh, KTPT_normalizeText_(group.Nhom_PT), KTPT_normalizeText_(raw.khuVuc), tgBd.getTime(), tgKt.getTime()].join('|');
    if (!groupMap[key]) {
      groupMap[key] = { plan: plan, rowNumbers: [], ngayCa: ngayCa, caKh: caKh, nhomPt: group.Nhom_PT, maPts: [], khuVuc: raw.khuVuc, tgBd: tgBd, tgKt: tgKt, nhuCau: demand, ghiChu: raw.ghiChu, duplicate: false };
      plan.allocationGroups.push(groupMap[key]);
    }
    const allocationGroup = groupMap[key];
    allocationGroup.rowNumbers.push(raw.rowNumber);
    if (allocationGroup.nhuCau !== demand) KTPT_importIssue_(errors, 'BO_TRI_PT', raw.rowNumber, 'Nhu_Cau_Khai_Thac', 'Cac dong cung nhom/thoi gian phai co cung nhu cau.');
    codes.forEach(function(code) {
      if (allocationGroup.maPts.indexOf(code) === -1) allocationGroup.maPts.push(code);
      else KTPT_importIssue_(errors, 'BO_TRI_PT', raw.rowNumber, 'Ma_PT', 'Ma_PT ' + code + ' bi lap trong cung nhom/thoi gian.');
    });
  });

  normalizedPlans.forEach(function(plan) {
    if (!plan.allocationGroups.length) KTPT_importIssue_(errors, 'KE_HOACH', plan.rowNumber, '', 'Ke hoach chua co dong bo tri phuong tien.');
    plan.allocationGroups.forEach(function(group) {
      if (KTPT_importIsExistingAllocation_(plan, group, boTriRows)) {
        group.duplicate = true;
        KTPT_importIssue_(warnings, 'BO_TRI_PT', group.rowNumbers[0], 'Mã kế hoạch', 'Dong bo tri da ton tai va se duoc bo qua, khong ghi trung lich su.');
      }
    });
  });

  const payloads = [];
  normalizedPlans.forEach(function(plan) {
    const periodMap = {};
    plan.allocationGroups.filter(function(group) { return !group.duplicate; }).forEach(function(group) {
      const key = [group.ngayCa.getTime(), group.caKh].join('|');
      if (!periodMap[key]) {
        periodMap[key] = {
          Loai_Bo_Tri: plan.loaiBoTri,
          Tau_Mode: plan.matchedTau ? 'EXISTING' : 'NEW',
          Ma_CC: plan.matchedTau ? KTPT_importText_(plan.matchedTau.Ma_CC) : '',
          Ma_Ke_Hoach: plan.planCode,
          Auto_Ma_Ke_Hoach: plan.autoPlanCode,
          _ImportPlanKey: plan.planKey,
          Trang_Thai_Ke_Hoach: plan.trangThai,
          Tau: plan.loaiBoTri === KTPT_LOAI_BO_TRI.TAU ? {
            Ma_Ke_Hoach: plan.planCode,
            Trang_Thai_Ke_Hoach: plan.trangThai,
            Ten_Tau: plan.tenTauCongViec,
            Loai_Hang_Hoa: plan.loaiHangHoa,
            Don_Vi_SL: plan.donViSl,
            Cau_Cang: plan.cauCang,
            TG_CC: plan.tgCc,
            TG_RC: plan.tgRc,
            SL_XD: plan.slXd,
            Ghi_Chu: plan.ghiChu
          } : null,
          Thoi_Diem_Lap_KH: KTPT_importInferPlannedAt_(group.ngayCa, group.caKh),
          Ngay_Ca: group.ngayCa,
          Ca_KH: group.caKh,
          Khu_Vuc: group.khuVuc,
          Bo_Tris: []
        };
        payloads.push(periodMap[key]);
      }
      periodMap[key].Bo_Tris.push({
        Ma_Ke_Hoach: plan.planCode,
        Trang_Thai_Ke_Hoach: plan.trangThai,
        Ma_PT: group.maPts.join(','),
        Nhom_PT: group.nhomPt,
        Khu_Vuc: group.khuVuc,
        TG_BD: group.tgBd,
        TG_KT: group.tgKt,
        Ngay_Ca: group.ngayCa,
        Ca_KH: group.caKh,
        Nhu_Cau_Khai_Thac: group.nhuCau,
        Ghi_Chu: group.ghiChu,
        Giu_Nguyen_Thoi_Gian: true
      });
    });
  });

  payloads.forEach(function(payload) {
    payload.Bo_Tris.forEach(function(draft) {
      if (!draft.Ma_PT) return;
      const overlap = KTPT_checkAllocationOverlap(Object.assign({}, draft, {
        Loai_Bo_Tri: payload.Loai_Bo_Tri,
        Ma_CC: payload.Ma_CC,
        Ma_Ke_Hoach: payload.Ma_Ke_Hoach
      }));
      if (overlap.conflicts.length) {
        KTPT_importIssue_(errors, 'BO_TRI_PT', '', 'Ma_PT', 'PT bi trung lich hien co: ' + overlap.conflicts.map(function(x) { return x.maPt; }).join(', ') + '. Hay doi PT hoac sua khoang TG_BD/TG_KT.');
      }
    });
  });

  const duplicateGroups = normalizedPlans.reduce(function(total, plan) {
    return total + plan.allocationGroups.filter(function(group) { return group.duplicate; }).length;
  }, 0);
  return {
    errors: errors,
    warnings: warnings,
    payloads: payloads,
    summary: {
      planRows: normalizedPlans.length,
      allocationInputRows: (model.allocations || []).length,
      allocationGroups: payloads.reduce(function(total, payload) { return total + payload.Bo_Tris.length; }, 0),
      duplicateGroups: duplicateGroups,
      equipmentCodes: payloads.reduce(function(total, payload) { return total + payload.Bo_Tris.reduce(function(sub, row) { return sub + KTPT_parseMaPtList(row.Ma_PT).length; }, 0); }, 0),
      errorCount: errors.length,
      warningCount: warnings.length
    },
    previewPlans: normalizedPlans.map(function(plan) {
      return {
        planCode: plan.planCode || '(tu sinh Ma_CC)',
        stt: plan.planCode || '(tu sinh Ma_CC)',
        action: plan.matchedTau || plan.mapping ? 'TIEP_TUC' : 'TAO_MOI',
        loaiBoTri: plan.loaiBoTri,
        tenTauCongViec: plan.tenTauCongViec,
        cauKhuVuc: plan.cauCang,
        allocationGroups: plan.allocationGroups.filter(function(group) { return !group.duplicate; }).length
      };
    })
  };
}

function KTPT_confirmImport(token) {
  const cache = CacheService.getScriptCache();
  const key = KTPT_importCacheKey_(token);
  const lock = LockService.getUserLock();
  lock.waitLock(30000);
  let importedPeriods = 0;
  let importedGroups = 0;
  try {
    const cached = cache.get(key);
    if (!cached) throw new Error('Phien preview da het han hoac da duoc su dung. Hay tai va kiem tra lai file.');
    const stored = JSON.parse(cached);
    const validation = KTPT_importValidateModel_(stored.model || {});
    if (validation.errors.length) throw new Error('Du lieu hien hanh da thay doi va file khong con hop le: ' + validation.errors[0].message);

    const resolvedMaCc = {};
    let lastResult = null;
    validation.payloads.forEach(function(sourcePayload) {
      const payload = Object.assign({}, sourcePayload, { Bo_Tris: (sourcePayload.Bo_Tris || []).map(function(row) { return Object.assign({}, row); }) });
      const planKey = String(payload._ImportPlanKey || KTPT_normalizeText_(payload.Ma_Ke_Hoach));
      if (payload.Loai_Bo_Tri === KTPT_LOAI_BO_TRI.TAU) {
        const knownMaCc = resolvedMaCc[planKey] || KTPT_importText_(payload.Ma_CC);
        if (knownMaCc) {
          payload.Tau_Mode = 'EXISTING';
          payload.Ma_CC = knownMaCc;
          if (!payload.Ma_Ke_Hoach) payload.Ma_Ke_Hoach = knownMaCc;
          payload.Bo_Tris.forEach(function(row) { if (!row.Ma_Ke_Hoach) row.Ma_Ke_Hoach = payload.Ma_Ke_Hoach; });
        } else {
          payload.Tau_Mode = 'NEW';
          payload.Auto_Ma_Ke_Hoach = true;
        }
      }
      lastResult = KTPT_savePlanEntriesV3_(payload);
      if (payload.Loai_Bo_Tri === KTPT_LOAI_BO_TRI.TAU && lastResult && lastResult.tauRow) {
        resolvedMaCc[planKey] = KTPT_importText_(lastResult.tauRow.Ma_CC);
      }
      importedPeriods += 1;
      importedGroups += payload.Bo_Tris.length;
    });
    cache.remove(key);
    return KTPT_toClientValue_({
      success: true,
      message: importedPeriods
        ? 'Da nhap ' + importedPeriods + ' ky va ' + importedGroups + ' nhom bo tri; khong tao trung Ma_CC.'
        : 'Khong co dong moi can ghi; cac bo tri trong file da ton tai.',
      importedPlans: importedPeriods,
      importedPeriods: importedPeriods,
      importedAllocationGroups: importedGroups,
      skippedDuplicateGroups: validation.summary.duplicateGroups,
      warnings: validation.warnings,
      tauList: lastResult ? lastResult.tauList : KTPT_getCurrentTauList_(),
      boTriList: lastResult ? lastResult.boTriList : KTPT_getCurrentBoTriList_(30),
      yesterdayPlanList: lastResult ? lastResult.yesterdayPlanList : KTPT_getYesterdayPlanList_()
    });
  } catch (e) {
    if (importedPeriods > 0) {
      cache.remove(key);
      throw new Error('Import bi dung sau khi da ghi ' + importedPeriods + ' ky. Khong nhan lai Xac nhan; hay kiem tra sheet va bao loi: ' + (e && e.message ? e.message : e));
    }
    throw e;
  } finally {
    lock.releaseLock();
  }
}

// Contract global cuối file: chỉ đọc file nguồn để điền modal.
function KTPT_getImportTemplateInfo() {
  return {
    success: true,
    version: 'KTPT_SOURCE_PLAN_V6_20260813',
    acceptedExtensions: ['xlsx', 'pdf'],
    directWrite: false,
    note: 'Đọc Kế hoạch sản xuất, nhập bổ sung SL_XD, chọn Ma_PT rồi lưu bằng luồng chuẩn của ứng dụng.'
  };
}

function KTPT_confirmImport() {
  return KTPT_confirmSourcePlanImport_();
}

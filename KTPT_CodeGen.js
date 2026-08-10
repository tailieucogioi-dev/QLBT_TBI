// ====================================================================
// KTPT_CodeGen.js - Sinh ma cap cau va ma bo tri
// ====================================================================

function KTPT_padNumber_(num, length) {
  return String(num || 0).padStart(length, '0');
}

function KTPT_formatYYMMDD_(dateValue) {
  const d = parseDateSafe(dateValue);
  if (isNaN(d.getTime())) throw new Error('Ngày không hợp lệ để sinh mã.');
  const yy = String(d.getFullYear()).slice(-2);
  const mm = KTPT_padNumber_(d.getMonth() + 1, 2);
  const dd = KTPT_padNumber_(d.getDate(), 2);
  return yy + mm + dd;
}

function KTPT_buildFallbackMaCau_(cauCang) {
  const raw = String(cauCang || '').trim().toUpperCase();
  if (!raw) return '';
  if (raw.length < 3) return 'T' + raw;
  if (raw.length > 3) return 'T' + raw.slice(-2);
  return 'T' + raw.slice(-1) + '0';
}

function KTPT_getMaCau_(cauCang) {
  const rows = KTPT_getCachedRowsSafe_(SHEET_NAMES.DM_CAU_CANG);
  const target = KTPT_normalizeText_(cauCang);
  const found = rows.find(function(row) {
    return KTPT_normalizeText_(row.Cau_Cang) === target;
  });
  return found && found.Ma_Cau ? String(found.Ma_Cau).trim() : KTPT_buildFallbackMaCau_(cauCang);
}

function KTPT_getLoaiHangInfo_(loaiHangHoa) {
  const rows = KTPT_getCachedRowsSafe_(SHEET_NAMES.DM_LOAI_HANG_HOA);
  const target = KTPT_normalizeText_(loaiHangHoa);
  const found = rows.find(function(row) {
    return KTPT_normalizeText_(row.Loai_Hang_Hoa) === target;
  });
  return found ? {
    maHang: String(found.Ma_Hang || '').trim(),
    donViSlMacDinh: String(found.Don_Vi_SL_Mac_Dinh || '').trim()
  } : { maHang: '', donViSlMacDinh: '' };
}

function KTPT_findNextSequence_(sheetName, idColumn, prefix, length) {
  const rows = KTPT_getCachedRowsSafe_(sheetName);
  let maxSeq = 0;
  rows.forEach(function(row) {
    const id = String(row[idColumn] || '').replace(/^'/, '').trim();
    if (id.indexOf(prefix) !== 0) return;
    const tail = id.slice(prefix.length);
    const match = tail.match(/(\d+)$/);
    if (match) maxSeq = Math.max(maxSeq, parseInt(match[1], 10) || 0);
  });
  return KTPT_padNumber_(maxSeq + 1, length);
}

function KTPT_generateMaCC(input) {
  const maCau = KTPT_getMaCau_(input.Cau_Cang);
  const hangInfo = KTPT_getLoaiHangInfo_(input.Loai_Hang_Hoa);
  const maHang = hangInfo.maHang;
  if (!maCau) throw new Error('Không xác định được mã cầu cảng.');
  if (!maHang) throw new Error('Không xác định được mã loại hàng hóa.');
  const datePart = KTPT_formatYYMMDD_(input.TG_CC);
  const prefix = maCau + '-' + maHang + '-' + datePart + '-';
  const seq = KTPT_findNextSequence_(SHEET_NAMES.KH_TAU, 'Ma_CC', prefix, 2);
  return prefix + seq;
}

function KTPT_getMaLoaiBoTri_(loaiBoTri) {
  const rows = KTPT_getCachedRowsSafe_(SHEET_NAMES.DM_LOAI_BO_TRI);
  const target = String(loaiBoTri || '').trim().toUpperCase();
  const found = rows.find(function(row) {
    return String(row.Loai_Bo_Tri || '').trim().toUpperCase() === target;
  });
  if (found && found.Ma_Loai_BT) return String(found.Ma_Loai_BT).trim();
  if (target === KTPT_LOAI_BO_TRI.TAU) return 'TA';
  if (target === KTPT_LOAI_BO_TRI.BAI) return 'BA';
  if (target === KTPT_LOAI_BO_TRI.KHAC) return 'KH';
  return '';
}

function KTPT_generateMaBT(input) {
  const maLoai = KTPT_getMaLoaiBoTri_(input.Loai_Bo_Tri);
  if (!maLoai) throw new Error('Không xác định được mã loại bố trí.');
  const datePart = KTPT_formatYYMMDD_(input.Ngay || input.TG_BD || new Date());
  const prefix = 'BT-' + maLoai + '-' + datePart + '-';
  const seq = KTPT_findNextSequence_(SHEET_NAMES.BO_TRI_PT, 'Ma_BT', prefix, 3);
  return prefix + seq;
}


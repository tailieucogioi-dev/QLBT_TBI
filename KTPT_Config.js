// ====================================================================
// KTPT_Config.js - Cau hinh nen cho Khai thac & Bo tri phuong tien
// ====================================================================

const KTPT_SHEET_KEYS = {
  KH_TAU: 'KH_TAU',
  BO_TRI_PT: 'BO_TRI_PT',
  XAC_NHAN_KTPT: 'XAC_NHAN_KTPT',
  DM_CAU_CANG: 'DM_CAU_CANG',
  DM_LOAI_HANG_HOA: 'DM_LOAI_HANG_HOA',
  DM_LOAI_BO_TRI: 'DM_LOAI_BO_TRI',
  DM_NHOM_PT_KT: 'DM_NHOM_PT_KT'
};

const KTPT_LOAI_BO_TRI = {
  TAU: 'TAU',
  BAI: 'BAI',
  KHAC: 'KHAC'
};

const KTPT_LOAI_DONG = {
  KE_HOACH: 'KE_HOACH',
  PHAN_CONG: 'PHAN_CONG',
  DIEU_CHINH: 'DIEU_CHINH'
};

const KTPT_LOAI_DIEU_CHINH = {
  RUT_PT: 'RUT_PT',
  BO_SUNG_PT: 'BO_SUNG_PT',
  THAY_THE_PT: 'THAY_THE_PT',
  CHUYEN_PT: 'CHUYEN_PT',
  DIEU_CHINH_NHU_CAU: 'DIEU_CHINH_NHU_CAU'
};

const KTPT_TRANG_THAI_DONG = {
  HIEU_LUC: 'HIEU_LUC',
  HET_HIEU_LUC: 'HET_HIEU_LUC',
  HUY: 'HUY'
};

const KTPT_KIEU_CHIEM_DUNG = {
  DEDICATED: 'DEDICATED',
  SHARED: 'SHARED'
};

const KTPT_KIEM_TRA_TRUNG = {
  STRICT: 'STRICT',
  WARNING: 'WARNING',
  ALLOW: 'ALLOW'
};

const KTPT_CA_BAI = {
  NGAY: { code: 'NGAY', startHour: 6, endHour: 18 },
  DEM: { code: 'DEM', startHour: 18, endHour: 6, endNextDay: true }
};

const KTPT_HEADER_ROW = 3;
const KTPT_DATA_START_ROW = 4;

function KTPT_getSheetName_(key) {
  return SHEET_NAMES[key] || key;
}

function KTPT_getSheetDefinitions() {
  return {
    KH_TAU: {
      sheetName: SHEET_NAMES.KH_TAU,
      archiveDateColumn: 'TG_CC_Du_Kien',
      idColumn: 'Ma_CC',
      headers: [
        'STT',
        'Ma_CC',
        'Ten_Tau',
        'Loai_Hang_Hoa',
        'TG_CC_Du_Kien',
        'TG_RC_Du_Kien',
        'TG_CC',
        'TG_RC',
        'TG_Cont_Dau_Tien',
        'TG_Cont_Cuoi_Cung',
        'TG_Cho_Hu_Hong_PT_Gio',
        'TG_Cho_Ly_Do_Khac_Gio',
        'Thoi_Diem_Xac_Nhan',
        'SL_XD',
        'Don_Vi_SL',
        'Cau_Cang',
        'Ghi_Chu'
      ]
    },
    XAC_NHAN_KTPT: {
      sheetName: 'KTPT_Xac_Nhan_KTPT',
      idColumn: 'Ma_Doi_Tuong',
      headers: ['Loai_Xac_Nhan', 'Ma_Doi_Tuong', 'Noi_Dung_Can_Xac_Nhan', 'Lan_Dau_Phat_Hien', 'Lan_Quet_Gan_Nhat', 'Trang_Thai']
    },
    BO_TRI_PT: {
      sheetName: SHEET_NAMES.BO_TRI_PT,
      archiveDateColumn: 'TG_BD',
      idColumn: 'Ma_BT',
      headers: [
        'STT',
        'Ma_BT',
        'Ma_KH_Ca',
        'Ma_CC',
        'Thoi_Diem_Lap_KH',
        'Ngay_Ca',
        'Ca_KH',
        'Ma_PT',
        'Ma_PT_Bo_Sung',
        'Nhom_PT',
        'Loai_Bo_Tri',
        'Khu_Vuc',
        'TG_BD',
        'TG_KT',
        'Nhu_Cau_Khai_Thac',
        'Loai_Dong',
        'Loai_Dieu_Chinh',
        'Ma_BT_Goc',
        'Thoi_Diem_Dieu_Chinh',
        'Ly_Do_Dieu_Chinh',
        'Ma_BT_Lien_Quan',
        'Trang_Thai_Dong',
        'Trang_Thai_Xac_Nhan',
        'Thoi_Diem_Xac_Nhan_Thuc_Te',
        'Ghi_Chu'
      ]
    },
    DM_CAU_CANG: {
      sheetName: SHEET_NAMES.DM_CAU_CANG,
      idColumn: 'Cau_Cang',
      headers: ['STT', 'Cau_Cang', 'Ma_Cau', 'Ghi_Chu']
    },
    DM_LOAI_HANG_HOA: {
      sheetName: SHEET_NAMES.DM_LOAI_HANG_HOA,
      idColumn: 'Loai_Hang_Hoa',
      headers: ['STT', 'Loai_Hang_Hoa', 'Ma_Hang', 'Don_Vi_SL_Mac_Dinh', 'Ghi_Chu']
    },
    DM_LOAI_BO_TRI: {
      sheetName: SHEET_NAMES.DM_LOAI_BO_TRI,
      idColumn: 'Loai_Bo_Tri',
      headers: ['STT', 'Loai_Bo_Tri', 'Ma_Loai_BT', 'Ten_Loai_Bo_Tri', 'Ghi_Chu']
    },
    DM_NHOM_PT_KT: {
      sheetName: SHEET_NAMES.DM_NHOM_PT_KT,
      idColumn: 'Nhom_PT',
      headers: ['STT', 'Nhom_PT', 'Kieu_Chiem_Dung', 'Kiem_Tra_Trung', 'Ghi_Chu']
    }
  };
}

// TG_CC/TG_RC la moc thuc te da xac nhan. Trong thoi gian cho xac nhan,
// nghiep vu ke hoach va bao cao dung moc du kien theo thu tu fallback nay.
function KTPT_getTauTgCc_(row) {
  return row && (row.TG_CC || row.TG_CC_Du_Kien) || '';
}

function KTPT_getTauTgRc_(row) {
  return row && (row.TG_RC || row.TG_RC_Du_Kien) || '';
}

function KTPT_isTauTimeProvisional_(row) {
  return !!(row && ((!row.TG_CC && row.TG_CC_Du_Kien) || (!row.TG_RC && row.TG_RC_Du_Kien)));
}

function KTPT_isAllocationProvisional_(row) {
  return !!(row && String(row.Trang_Thai_Xac_Nhan || '').trim().toUpperCase() !== 'DA_XAC_NHAN');
}

function KTPT_getDefaultMasterRows_() {
  const dedicated = KTPT_KIEU_CHIEM_DUNG.DEDICATED;
  const shared = KTPT_KIEU_CHIEM_DUNG.SHARED;
  return {
    DM_CAU_CANG: [
      { Cau_Cang: 'K12', Ma_Cau: 'T20', Ghi_Chu: '' },
      { Cau_Cang: 'K12A', Ma_Cau: 'T2A', Ghi_Chu: '' },
      { Cau_Cang: 'K12B', Ma_Cau: 'T2B', Ghi_Chu: '' },
      { Cau_Cang: 'K12C', Ma_Cau: 'T2C', Ghi_Chu: '' },
      { Cau_Cang: 'T2', Ma_Cau: 'TT2', Ghi_Chu: '' }
    ],
    DM_LOAI_HANG_HOA: [
      { Loai_Hang_Hoa: 'Container', Ma_Hang: 'CT', Don_Vi_SL_Mac_Dinh: 'CONT', Ghi_Chu: '' },
      { Loai_Hang_Hoa: 'Cont', Ma_Hang: 'CT', Don_Vi_SL_Mac_Dinh: 'CONT', Ghi_Chu: '' },
      { Loai_Hang_Hoa: 'Sắt thép', Ma_Hang: 'ST', Don_Vi_SL_Mac_Dinh: 'TAN', Ghi_Chu: '' },
      { Loai_Hang_Hoa: 'Tổng hợp', Ma_Hang: 'TH', Don_Vi_SL_Mac_Dinh: 'TAN', Ghi_Chu: '' }
    ],
    DM_LOAI_BO_TRI: [
      { Loai_Bo_Tri: 'TAU', Ma_Loai_BT: 'TA', Ten_Loai_Bo_Tri: 'Làm tàu', Ghi_Chu: '' },
      { Loai_Bo_Tri: 'BAI', Ma_Loai_BT: 'BA', Ten_Loai_Bo_Tri: 'Làm bãi', Ghi_Chu: '' },
      { Loai_Bo_Tri: 'KHAC', Ma_Loai_BT: 'KH', Ten_Loai_Bo_Tri: 'Công việc khác', Ghi_Chu: '' }
    ],
    DM_NHOM_PT_KT: [
      { Nhom_PT: 'Cần cẩu bờ di động', Kieu_Chiem_Dung: dedicated, Kiem_Tra_Trung: 'STRICT', Ghi_Chu: 'Phương tiện tiền phương, gắn trực tiếp với tàu' },
      { Nhom_PT: 'Cần cẩu Gantry', Kieu_Chiem_Dung: dedicated, Kiem_Tra_Trung: 'STRICT', Ghi_Chu: 'Phương tiện tiền phương, gắn trực tiếp với tàu' },
      { Nhom_PT: 'Cần cẩu RTG', Kieu_Chiem_Dung: shared, Kiem_Tra_Trung: 'ALLOW', Ghi_Chu: 'Có thể phục vụ chung nhiều tàu do hàng nằm chung bãi' },
      { Nhom_PT: 'Xe nâng container', Kieu_Chiem_Dung: shared, Kiem_Tra_Trung: 'ALLOW', Ghi_Chu: 'Có thể phục vụ chung nhiều tàu/khu bãi' },
      { Nhom_PT: 'Xe đầu kéo', Kieu_Chiem_Dung: shared, Kiem_Tra_Trung: 'WARNING', Ghi_Chu: 'Tùy cách quản lý thực tế' },
      { Nhom_PT: 'Xe nâng', Kieu_Chiem_Dung: shared, Kiem_Tra_Trung: 'WARNING', Ghi_Chu: 'Tùy loại việc và khu vực' }
    ]
  };
}

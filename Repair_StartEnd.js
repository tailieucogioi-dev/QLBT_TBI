/**
 * Normalize trạng thái để so sánh an toàn giữa các biến thể chữ hoa/thường, dấu tiếng Việt.
 * Chỉ dùng cho SO SÁNH, không thay đổi giá trị ghi xuống sheet.
 */
function normalizeStatusToken_(value) {
  return String(value || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[đĐ]/g, 'd')
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '');
}

function isNkRepairingStatus_(value) {
  return normalizeStatusToken_(value) === 'dangsuachua';
}

function isNkCompletedStatus_(value) {
  return normalizeStatusToken_(value) === 'hoanthanh';
}

function isPtRepairingStatus_(value) {
  return normalizeStatusToken_(value) === 'dangsuachua';
}

function isRepairRecordOpen_(nk) {
  if (!nk) return false;
  const hasEndTime = !!nk.Ngay_Gio_HT;
  return !hasEndTime || isNkRepairingStatus_(nk.Trang_Thai);
}

/**
 * Lấy dữ liệu khởi tạo cho form bắt đầu sửa chữa (dropdown PT, HH,...)
 */
function getInitialStartRepairData() {
  const userSession = requireAuthenticatedSession_([ROLE_MANAGER, ROLE_OPERATOR]);
  const allPhuongTien = getCachedSheetData_(SHEET_NAMES.DM_PT); // SỬ DỤNG CACHE
  const phuongTienList = allPhuongTien.map(pt => ({
    maPt: String(pt.Ma_PT).trim(), 
    tenPt: `${String(pt.Ma_PT).trim()} - ${String(pt.Ten_PT).trim()}`,
    nhomPt: String(pt.Nhom_PT).trim() // THÊM NHÓM PT` 
  }));
  const allHuHong = getCachedSheetData_(SHEET_NAMES.DM_HU_HONG); // SỬ DỤNG CACHE
  const huHongList = allHuHong.map(hh => ({ 
    maHh: String(hh.Ma_HH).trim(), 
    tenHh: `${String(hh.Ma_HH).trim()} - ${String(hh.Ten_HH).trim()}`,
    nhomHh: String(hh.Nhom_HH).trim() // THÊM NHÓM HH (nếu cần)
  }));

  const userRole = userSession.role;
  const currentUserMaNV = userSession.maNv;
  let assignedPhuongTien = [];

  if (userRole === ROLE_OPERATOR) {
    const pcPtData = getCachedSheetData_(SHEET_NAMES.PHAN_CONG_PT);
    const assignedMaPts = new Set();
    for (const pc of pcPtData) {
      if (String(pc.Ma_NV_Ref).trim() == currentUserMaNV) {
        assignedMaPts.add(String(pc.Ma_PT_Ref).trim());
      }
    }
    assignedPhuongTien = phuongTienList.filter(pt => assignedMaPts.has(pt.maPt));
    Logger.log(`Code.gs: getInitialStartRepairData - Operator '${currentUserMaNV}' assigned PTs: ${JSON.stringify(assignedPhuongTien.map(p => p.maPt))}`);
  } else {
    assignedPhuongTien = phuongTienList;
    Logger.log(`Code.gs: getInitialStartRepairData - Manager sees all PTs.`);
  }
  
  return {
    phuongTienList: assignedPhuongTien,
    huHongList: huHongList, // Toàn bộ danh sách HH
    allPhuongTien: allPhuongTien.map(pt => ({ // Chỉ trả về các trường cần thiết
        maPt: String(pt.Ma_PT).trim(),
        Ten_PT: String(pt.Ten_PT).trim(),
        nhomPt: String(pt.Nhom_PT).trim()
    })), 
    phuongTienPrefixMap: PHUONG_TIEN_PREFIX_MAP, // Map ánh xạ
    nguoiBC: currentUserMaNV,
    userRole: userRole
  };
}

/**
 * Lấy trạng thái hiện tại của toàn bộ PT để tô màu danh sách chọn ở màn hình
 * Bắt đầu sửa chữa. Đây là dữ liệu động nên không dùng cache dịch vụ.
 * @returns {Object<string, string>} Map Mã PT -> active|repairing
 */
function getStartRepairEquipmentStates() {
  requireAuthenticatedSession_([ROLE_MANAGER, ROLE_OPERATOR]);
  const dmPtRows = getSheetDataOptimized_(SHEET_NAMES.DM_PT);
  const nkRows = getSheetDataOptimized_(SHEET_NAMES.NK_SC);
  const openPtSet = new Set(
    (nkRows || [])
      .filter(nk => isRepairRecordOpen_(nk))
      .map(nk => String(nk.Ma_PT_Ref || '').trim())
      .filter(Boolean)
  );
  const states = {};
  (dmPtRows || []).forEach(pt => {
    const maPt = String(pt.Ma_PT || '').trim();
    if (!maPt) return;
    states[maPt] = isPtRepairingStatus_(pt.Trang_thai) || openPtSet.has(maPt)
      ? 'repairing'
      : 'active';
  });
  return states;
}

/**
 * Lấy dữ liệu khởi tạo cho form kết thúc sửa chữa (dropdown NK đang hoạt động, HH,...)
 */

function getInitialEndRepairData(tempMaPt = null) {
  const userSession = requireAuthenticatedSession_([ROLE_MANAGER, ROLE_OPERATOR]);
  const allHuHong = getCachedSheetData_(SHEET_NAMES.DM_HU_HONG); // SỬ DỤNG CACHE
  const huHongList = allHuHong.map(hh => ({ 
    maHh: String(hh.Ma_HH).trim(), 
    tenHh: `${String(hh.Ma_HH).trim()} - ${String(hh.Ten_HH).trim()}`,
    nhomHh: String(hh.Nhom_HH).trim() // THÊM NHÓM HH (nếu cần)
  }));
  
  const allPhuongTienList = getCachedSheetData_(SHEET_NAMES.DM_PT).map(pt => ({
    maPt: String(pt.Ma_PT).trim(), 
    tenPt: String(pt.Ten_PT).trim(),
    nhomPt: String(pt.Nhom_PT).trim() // THÊM NHÓM PT
  }));

  const phuongTienMap = {};
  allPhuongTienList.forEach(pt => {
    phuongTienMap[pt.maPt] = pt.tenPt;
  });

  const userRole = userSession.role;
  const currentUserMaNV = userSession.maNv;

  Logger.log(`Code.gs: getInitialEndRepairData - User Role: ${userRole}, Current User MaNV: '${currentUserMaNV}'`);

  const allNkScData = getSheetDataOptimized_(SHEET_NAMES.NK_SC);
  Logger.log(`Code.gs: getInitialEndRepairData - Total NK_SC entries from sheet: ${allNkScData.length}`);
  
   // THÊM: Lấy danh sách PT được phân công cho người điều khiển
  let assignedMaPts = new Set();
  if (userRole === ROLE_OPERATOR) {
    // Đọc PHAN_CONG_PT MỚI NHẤT (không dùng cache)
    const pcPtData = getSheetDataOptimized_(SHEET_NAMES.PHAN_CONG_PT);
    for (const pc of pcPtData) {
      if (String(pc.Ma_NV_Ref).trim() == currentUserMaNV) {
        assignedMaPts.add(String(pc.Ma_PT_Ref).trim());
      }
    }
    // THAY ĐỔI CỐT LÕI: THÊM PT TẠM THỜI VÀO DANH SÁCH ĐƯỢC PHÉP
    if (tempMaPt) {
        assignedMaPts.add(String(tempMaPt).trim());
        Logger.log(`Code.gs: getInitialEndRepairData - Added temporary PT: ${tempMaPt}`);
    }
  }

  const activeRepairs = allNkScData
    .filter(nk => {
      const nkTrangThai = nk.Trang_Thai ? String(nk.Trang_Thai).trim() : '';
      const nkMaPtRef = nk.Ma_PT_Ref ? String(nk.Ma_PT_Ref).trim() : '';
      
      const isRepairing = isRepairRecordOpen_(nk);
      
      if (userRole === ROLE_MANAGER) { 
        return isRepairing;
      } else if (userRole === ROLE_OPERATOR) { 
        const isAssignedPt = assignedMaPts.has(nkMaPtRef);
        return isRepairing && isAssignedPt;
      }
      return false; 
    })
    .map(nk => {
      const tenPt = phuongTienMap[String(nk.Ma_PT_Ref).trim()] || String(nk.Ma_PT_Ref).trim(); 
      return {
        maNk: String(nk.Ma_NK).trim(),
        displayText: `${String(nk.Ma_PT_Ref).trim()} - ${tenPt} | ${String(nk.Ma_NK).trim()} | ${String(nk.Ma_HH_Ref).trim()}`,
        maPt: String(nk.Ma_PT_Ref).trim(),
        tenPt: tenPt,
        loaiSc: String(nk.Loai_SC).trim(),
        nguoiBc: String(nk.Nguoi_BC_Ref).trim(),
        moTaHh: String(nk.Mo_Ta_HH).trim(), 
        maHHRef: String(nk.Ma_HH_Ref).trim(),
        ngayGioBD: nk.Ngay_Gio_BD // THÊM: Ngày giờ Bắt đầu 
      };
    })
    .sort((a, b) => {
      const ptCompare = String(a.maPt || '').localeCompare(String(b.maPt || ''), 'vi', { numeric: true });
      if (ptCompare !== 0) return ptCompare;
      const ta = a.ngayGioBD ? new Date(a.ngayGioBD).getTime() : 0;
      const tb = b.ngayGioBD ? new Date(b.ngayGioBD).getTime() : 0;
      return tb - ta;
    });
  Logger.log(`Code.gs: getInitialEndRepairData - Filtered Active Repairs for current user: ${JSON.stringify(activeRepairs)}`); 
  Logger.log(`Code.gs: getInitialEndRepairData - All PhuongTien: ${JSON.stringify(allPhuongTienList)}`); 
  return {
    huHongList: huHongList,
    activeRepairs: activeRepairs,
    userRole: userRole, 
    allPhuongTien: allPhuongTienList, // THÊM: Trả về toàn bộ PT để client tra cứu Nhom_PT
    phuongTienPrefixMap: PHUONG_TIEN_PREFIX_MAP // THÊM: Map ánh xạ
  };
}

/**
 * Hàm Rút gọn: Chỉ lấy danh sách các phiếu đang sửa chữa (dữ liệu động).
 */

function getActiveRepairData(tempMaPt = null) {
  const userSession = requireAuthenticatedSession_([ROLE_MANAGER, ROLE_OPERATOR]);
  const userRole = userSession.role;
  const currentUserMaNV = userSession.maNv;

  // Danh sách phiếu đang sửa chữa là dữ liệu nghiệp vụ động: luôn đọc nguồn hiện tại.
  const allNkScData = getSheetDataOptimized_(SHEET_NAMES.NK_SC);
  const allPhuongTienList = getSheetDataOptimized_(SHEET_NAMES.DM_PT);
  const phuongTienMap = {};
  allPhuongTienList.forEach(pt => {
    phuongTienMap[String(pt.Ma_PT).trim()] = String(pt.Ten_PT).trim();
  });

  let assignedMaPts = new Set();
  if (userRole === ROLE_OPERATOR) {
    assignedMaPts = typeof getAssignedMaPtsForUser_ === 'function'
      ? getAssignedMaPtsForUser_(currentUserMaNV, true, tempMaPt)
      : new Set();
  }

  const activeRepairs = allNkScData
    .filter(nk => {
      const nkTrangThai = nk.Trang_Thai ? String(nk.Trang_Thai).trim() : '';
      const nkMaPtRef = nk.Ma_PT_Ref ? String(nk.Ma_PT_Ref).trim() : '';
      const isRepairing = isRepairRecordOpen_(nk);
      if (userRole === ROLE_MANAGER) return isRepairing;
      return isRepairing && assignedMaPts.has(nkMaPtRef);
    })
    .map(nk => {
      const tenPt = phuongTienMap[String(nk.Ma_PT_Ref).trim()] || String(nk.Ma_PT_Ref).trim(); 
       const formatDateTime = (val) => {
          if (!val || !(val instanceof Date)) return val;
          return Utilities.formatDate(val, Session.getScriptTimeZone(), "yyyy-MM-dd'T'HH:mm:ss");
      };
      return {
        maNk: String(nk.Ma_NK).trim(),
        displayText: `${String(nk.Ma_PT_Ref).trim()} - ${tenPt} | ${String(nk.Ma_NK).trim()} | ${String(nk.Ma_HH_Ref).trim()}`,
        maPt: String(nk.Ma_PT_Ref).trim(),
        tenPt: tenPt,
        loaiSc: String(nk.Loai_SC).trim(),
        nguoiBc: String(nk.Nguoi_BC_Ref).trim(),
        moTaHh: String(nk.Mo_Ta_HH).trim(), 
        maHHRef: String(nk.Ma_HH_Ref).trim(),
        ngayGioBD: formatDateTime(nk.Ngay_Gio_BD)
      };
    })
    .sort((a, b) => {
      const ptCompare = String(a.maPt || '').localeCompare(String(b.maPt || ''), 'vi', { numeric: true });
      if (ptCompare !== 0) return ptCompare;
      const ta = a.ngayGioBD ? new Date(a.ngayGioBD).getTime() : 0;
      const tb = b.ngayGioBD ? new Date(b.ngayGioBD).getTime() : 0;
      return tb - ta;
    });

  return { activeRepairs };
}
/**
 * Xử lý việc gửi thông tin bắt đầu sửa chữa (có thể là nhiều hư hỏng).
 * Cập nhật trạng thái DM_PT và tạo bản ghi NK_SC.
 * @param {object} repairData Dữ liệu từ form bắt đầu sửa chữa.
 * @returns {object} Kết quả thành công/thất bại.
 */

function submitStartRepair(repairData) {
  requireAuthenticatedSession_([ROLE_MANAGER, ROLE_OPERATOR]);
  try {
    return runSheetWriteTransaction_(function() {
      return submitStartRepairTransactional_(repairData);
    });
  } catch (error) {
    return { success: false, message: 'Không ghi dữ liệu vì giao dịch bắt đầu sửa chữa bị lỗi: ' + error.message };
  }
}

function submitStartRepairTransactional_(repairData) {
  if (!repairData || typeof repairData !== 'object') {
    return { success: false, message: 'Dữ liệu bắt đầu sửa chữa không hợp lệ.' };
  }
  const loaiSC = String(repairData.loaiSC || '').trim();
  const userSession = requireAuthenticatedSession_([ROLE_MANAGER, ROLE_OPERATOR]);
  const userRole = userSession.role;
  //const newMaNK = generateMaNK(loaiSC); 
  const maPt = String(repairData.maPt || '').trim();
  const ngayGioBDDate = new Date(repairData.ngayGioBD);
  const multiRepairDataRaw = Array.isArray(repairData.multiRepairData) ? repairData.multiRepairData : [];

  const allowedRepairTypes = userRole === ROLE_OPERATOR
    ? ['Đột xuất (Đang hoạt động)', 'Chủ động (Không hoạt động)']
    : ['Sửa chữa có kế hoạch', 'Đột xuất (Đang hoạt động)', 'Chủ động (Không hoạt động)'];
  if (!allowedRepairTypes.includes(loaiSC)) {
      Logger.log(`MONITOR_START_REPAIR_ROLE_BLOCK: role=${userRole}, loaiSC=${loaiSC}, maPt=${maPt}`);
      return { success: false, message: `Vai trò ${userRole} không được phép tạo loại sửa chữa "${loaiSC}".` };
  }

  if (!maPt) {
    return { success: false, message: 'Vui lòng chọn Mã Phương tiện.' };
  }
  if (isNaN(ngayGioBDDate.getTime())) {
    return { success: false, message: 'Ngày giờ bắt đầu không hợp lệ. Vui lòng kiểm tra lại.' };
  }
  if (multiRepairDataRaw.length === 0) {
    return { success: false, message: 'Vui lòng chọn ít nhất một Mã Hư hỏng và nhập mô tả.' };
  }

  const seenDamageCodes = new Set();
  const multiRepairData = [];
  for (const item of multiRepairDataRaw) {
    const maHHRef = String(item && item.maHHRef || '').trim();
    const moTaHH = String(item && item.moTaHH || '').trim();
    if (!maHHRef || !moTaHH) {
      return { success: false, message: 'Mỗi Mã Hư hỏng phải có mã và mô tả đầy đủ.' };
    }
    if (seenDamageCodes.has(maHHRef)) {
      return { success: false, message: `Mã Hư hỏng ${maHHRef} đang bị chọn trùng.` };
    }
    seenDamageCodes.add(maHHRef);
    multiRepairData.push({ maHHRef: maHHRef, moTaHH: moTaHH });
  }

  // THÊM RÀNG BUỘC CỐT LÕI 3: Ngày giờ Bắt đầu không được trong tương lai (Server-side)
  const now = new Date();
  if (ngayGioBDDate.getTime() > now.getTime()) {
      Logger.log(`Code.gs: submitStartRepair - Ngày giờ Bắt đầu ${repairData.ngayGioBD} nằm trong tương lai.`);
      return { success: false, message: 'Lỗi: Ngày giờ Bắt đầu không được chọn trong tương lai.' };
  }

  if (loaiSC === 'Đột xuất (Đang hoạt động)' && !String(repairData.hdTruocSC || '').trim()) {
    return { success: false, message: 'Vui lòng nhập Hoạt động trước sửa chữa.' };
  }
  if (loaiSC === 'Sửa chữa có kế hoạch') {
    const ngayKhBd = new Date(repairData.ngayKHBD_SC);
    const ngayKhKt = new Date(repairData.ngayKH_KT_SC);
    const tongTgDuKien = Number(repairData.tongTGDuKien_SC);
    if (isNaN(ngayKhBd.getTime()) || isNaN(ngayKhKt.getTime()) || !Number.isFinite(tongTgDuKien) || tongTgDuKien <= 0) {
      return { success: false, message: 'Dữ liệu kế hoạch sửa chữa chưa đầy đủ hoặc không hợp lệ.' };
    }
    if (ngayKhKt.getTime() <= ngayKhBd.getTime()) {
      return { success: false, message: 'Ngày KH Kết thúc phải sau Ngày KH Bắt đầu.' };
    }
    if (ngayGioBDDate.getTime() < ngayKhBd.getTime()) {
      return { success: false, message: 'Ngày bắt đầu thực tế phải từ Ngày KH Bắt đầu trở đi.' };
    }
  }

  // Lấy trạng thái hiện tại của phương tiện từ DM_PT
  const dmPtData = getCachedSheetData_(SHEET_NAMES.DM_PT); // S? D?NG CACHE
  const phuongTien = dmPtData.find(pt => String(pt.Ma_PT).trim() === maPt);

  if (!phuongTien) {
      Logger.log(`Code.gs: submitStartRepair - Phuong tien '${maPt}' not found in DM_PT.`);
      return { success: false, message: `Không tìm thấy phương tiện với Mã PT: ${maPt}.` };
  }

  const validDamageCodes = new Set(
    getCachedSheetData_(SHEET_NAMES.DM_HU_HONG)
      .map(row => String(row.Ma_HH || '').trim())
      .filter(Boolean)
  );
  const invalidDamage = multiRepairData.find(item => !validDamageCodes.has(item.maHHRef));
  if (invalidDamage) {
    return { success: false, message: `Mã Hư hỏng ${invalidDamage.maHHRef} không tồn tại trong danh mục.` };
  }

  const currentTrangThai = String(phuongTien.Trang_thai).trim(); // Lấy trạng thái hiện tại
  const maNkList = [];
  let lastNewMaNK = null; // KHAI BÁO BIẾN MỚI ĐỂ LƯU MÃ NK CUỐI CÙNG

  // THAY ĐỔI CỐT LÕI 2: VÒNG LẶP ĐỂ TẠO NHIỀU BẢN GHI
  for (const repairItem of multiRepairData) {
      const newMaNK = generateMaNK(loaiSC); 
      maNkList.push(newMaNK);
      lastNewMaNK = newMaNK; // LƯU MÃ NK CUỐI CÙNG
  
  const rowToAdd = {
    Ma_NK: newMaNK,
    Ma_PT_Ref: maPt,
    Nguoi_BC_Ref: userSession.maNv,
    Loai_SC: loaiSC,
    Ngay_Gio_BD: ngayGioBDDate,
    //Ngay_Gio_BD: new Date(repairData.ngayGioBD), 
    //Ma_HH_Ref: String(repairData.maHHRefStart).trim(), 
    //Mo_Ta_HH: String(repairData.moTaHH).trim(),
    Ma_HH_Ref: String(repairItem.maHHRef).trim(), 
    Mo_Ta_HH: String(repairItem.moTaHH).trim(),
    Trang_Thai: 'Đang Sửa Chữa',
    Ket_Qua_SC: ''
  };

  const loaiScNorm = String(loaiSC || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .toLowerCase();
  const isDotXuat = loaiScNorm.includes('dot xuat') && !loaiScNorm.includes('ke hoach');
  const isKeHoachGoc = loaiScNorm.includes('sua chua') && loaiScNorm.includes('ke hoach');

  if (isDotXuat) {
    rowToAdd.HD_Truoc_SC = String(repairData.hdTruocSC || '').trim();
  } else if (isKeHoachGoc) {
    rowToAdd.Ngay_KH_BD_SC = new Date(repairData.ngayKHBD_SC);
    rowToAdd.Ngay_KH_KT_SC_BD = new Date(repairData.ngayKH_KT_SC); 
    rowToAdd.Tong_TG_Du_Kien_SC = parseFloat(repairData.tongTGDuKien_SC); 
  }

  Logger.log(`Code.gs: Dữ liệu chuẩn bị ghi vào NK_SC: ${JSON.stringify(rowToAdd)}`);

  try {
    appendRowToSheet_(SHEET_NAMES.NK_SC, rowToAdd);
    Logger.log(`Code.gs: Started repair ${newMaNK} for PT ${maPt}.`);
  } catch (e) {
        Logger.log(`Code.gs: Lỗi khi ghi nhận bắt đầu sửa chữa: (Ma_NK: ${newMaNK}): ${e.message}`);
        throw e;
      }
  }
    // CẬP NHẬT TRẠNG THÁI TRONG DM_PT (CHỈ CẦN THỰC HIỆN 1 LẦN)
    if (!isPtRepairingStatus_(currentTrangThai)) {
        const updateDmPtResult = updateRowInSheet_(
            SHEET_NAMES.DM_PT,
            'Ma_PT',
            maPt,
            {
                Trang_thai_Truoc_SC: currentTrangThai, // Lưu trạng thái cũ
                Trang_thai: 'Đang sửa chữa' // Đặt trạng thái mới
            }
        );
        if (updateDmPtResult.success) {
            Logger.log(`Code.gs: Updated DM_PT status for '${maPt}' to 'Đang sửa chữa'. Previous status: '${currentTrangThai}'.`);
        } else {
            throw new Error(`Không cập nhật được trạng thái phương tiện ${maPt} trong DM_PT.`);
        }
    } else {
        Logger.log(`Code.gs: DM_PT status for '${maPt}' remains ' Đang sửa chữa' (Phiếu bổ sung).`);
    }
     // THÊM CỐT LÕI: GHI AUDIT LOG CHO TẤT CẢ CÁC PHIẾU NK ĐÃ TẠO
     const maNkListString = maNkList.join(', ');
     logAuditActionToSheet_('CREATE', SHEET_NAMES.NK_SC, maNkListString, `Loai_SC: ${loaiSC}, PT: ${maPt}`);
     return { success: true, message: 'Đã ghi nhận yêu cầu sửa chữa bắt đầu.', maNk: lastNewMaNK, maNkList: maNkList };
  
}

/**
 * Tra cứu trạng thái PT và chi tiết phiếu sửa chữa đang hoạt động (nếu có).
 * @param {string} maPt Mã Phương tiện.
 * @returns {object} { trangThai: string, activeRepair: object | null }
 */

function checkEquipmentStatusAndActiveRepair(maPt) {
    requireAuthenticatedSession_([ROLE_MANAGER, ROLE_OPERATOR]);
    const maPtTrimmed = String(maPt).trim();
    // 1. Lấy trạng thái PT từ DM_PT
    // Trạng thái dùng để quyết định màu/luồng nhập phải là dữ liệu hiện tại,
    // không dùng cache tĩnh của DM_PT.
    const dmPtData = getSheetDataOptimized_(SHEET_NAMES.DM_PT);
    const phuongTien = dmPtData.find(pt => String(pt.Ma_PT).trim() === maPtTrimmed);

    if (!phuongTien) {
        return { trangThai: 'Không tìm thấy', activeRepair: null };
    }
    
    const currentTrangThai = String(phuongTien.Trang_thai).trim();
    let effectiveTrangThai = currentTrangThai;
    let activeRepair = null;

    // 2. Kiểm tra theo đúng 2 dấu hiệu nghiệp vụ:
    //    (a) DM_PT.Trang_thai là "Đang sửa chữa"
    //    (b) NK_SC có phiếu của PT mà Ngày_Gio_HT còn trống
    const isRepairingByDmPt = isPtRepairingStatus_(currentTrangThai);

    const nkByPt = typeof getNkIndexByMaPt_ === 'function'
      ? (getNkIndexByMaPt_(false)[maPtTrimmed] || [])
      : (typeof buildNkIndexByMaPt_ === 'function'
          ? (buildNkIndexByMaPt_(getSheetDataOptimized_(SHEET_NAMES.NK_SC))[maPtTrimmed] || [])
          : getSheetDataOptimized_(SHEET_NAMES.NK_SC).filter(nk => String(nk.Ma_PT_Ref).trim() === maPtTrimmed));

    const openRepairsByNoEnd = nkByPt
      .filter(nk => isRepairRecordOpen_(nk))
      .sort((a, b) => {
        const ta = a.Ngay_Gio_BD ? new Date(a.Ngay_Gio_BD).getTime() : 0;
        const tb = b.Ngay_Gio_BD ? new Date(b.Ngay_Gio_BD).getTime() : 0;
        return tb - ta; // Ưu tiên phiếu mới nhất
      });

    if (openRepairsByNoEnd.length > 0) {
      activeRepair = openRepairsByNoEnd[0];
    } else if (isRepairingByDmPt) {
      // Fallback an toàn khi DM_PT đang sửa chữa nhưng NK_SC thiếu/cũ dữ liệu Ngày_Gio_HT:
      // lấy phiếu gần nhất của PT (ưu tiên trạng thái đang sửa chữa) để vẫn có thông tin tham chiếu.
      activeRepair = nkByPt
        .sort((a, b) => {
          const aRepairing = isNkRepairingStatus_(a.Trang_Thai) ? 1 : 0;
          const bRepairing = isNkRepairingStatus_(b.Trang_Thai) ? 1 : 0;
          if (bRepairing !== aRepairing) return bRepairing - aRepairing;
          const ta = a.Ngay_Gio_BD ? new Date(a.Ngay_Gio_BD).getTime() : 0;
          const tb = b.Ngay_Gio_BD ? new Date(b.Ngay_Gio_BD).getTime() : 0;
          return tb - ta;
        })[0] || null;
    }

    if (isRepairingByDmPt || activeRepair) {
      effectiveTrangThai = 'Đang sửa chữa';
    }

    if (activeRepair) {
      activeRepair = {
          maNk: String(activeRepair.Ma_NK || '').trim(),
          loaiSc: String(activeRepair.Loai_SC || '').trim(),
          ngayGioBD: activeRepair.Ngay_Gio_BD
            ? Utilities.formatDate(new Date(activeRepair.Ngay_Gio_BD), Session.getScriptTimeZone(), "yyyy-MM-dd'T'HH:mm:ss")
            : '',
          maHhRef: String(activeRepair.Ma_HH_Ref || '').trim(),
          moTaHh: String(activeRepair.Mo_Ta_HH || '').trim(),
          hdTruocSc: String(activeRepair.HD_Truoc_SC || '').trim()
      };
    }
    const safeResult = {
      trangThai: String(effectiveTrangThai || ''),
      activeRepair: activeRepair
    };
    return JSON.parse(JSON.stringify(safeResult));
}

/**
 * MONITOR: Đọc trực tiếp trạng thái từ DM_PT và NK_SC để chẩn đoán StartRepair.
 * Không dùng cho nghiệp vụ chính.
 * @param {string} maPt
 * @returns {object}
 */
function debugCheckStartRepairState(maPt) {
    requireManagerSession_();
  const maPtTrimmed = String(maPt || '').trim();
  const dmPtData = getSheetDataOptimized_(SHEET_NAMES.DM_PT);
  const nkData = getSheetDataOptimized_(SHEET_NAMES.NK_SC);

  const pt = dmPtData.find(r => String(r.Ma_PT || '').trim() === maPtTrimmed) || null;
  const nkByPt = nkData.filter(r => String(r.Ma_PT_Ref || '').trim() === maPtTrimmed);

  const normalize = (v) => normalizeStatusToken_(String(v || '').trim());
  const isOpenByEndTime = (v) => {
    const raw = String(v || '').trim();
    if (!raw) return true;
    return normalize(raw) === 'dangsuachua';
  };

  const openRows = nkByPt.filter(r => isOpenByEndTime(r.Ngay_Gio_HT));
  const activeByStatus = nkByPt.filter(r => normalize(r.Trang_Thai) === 'dangsuachua');

  const result = {
    checkedAt: Utilities.formatDate(new Date(), Session.getScriptTimeZone(), "yyyy-MM-dd HH:mm:ss"),
    maPt: maPtTrimmed,
    dmPtFound: !!pt,
    dmPtTrangThai: pt ? String(pt.Trang_thai || '').trim() : null,
    dmPtIsDangSuaChua: pt ? normalize(pt.Trang_thai) === 'dangsuachua' : false,
    nkTotalForPt: nkByPt.length,
    nkOpenByEndTimeCount: openRows.length,
    nkDangSuaChuaStatusCount: activeByStatus.length,
    nkRecent: nkByPt.slice(-5).map(r => ({
      maNk: String(r.Ma_NK || '').trim(),
      loaiSc: String(r.Loai_SC || '').trim(),
      trangThai: String(r.Trang_Thai || '').trim(),
      ngayGioBD: r.Ngay_Gio_BD ? String(r.Ngay_Gio_BD) : '',
      ngayGioHT: r.Ngay_Gio_HT ? String(r.Ngay_Gio_HT) : '',
      maHhRef: String(r.Ma_HH_Ref || '').trim(),
      moTaHh: String(r.Mo_Ta_HH || '').trim(),
      hdTruocSc: String(r.HD_Truoc_SC || '').trim()
    }))
  };

  Logger.log(`MONITOR_DEBUG_START_REPAIR_STATE: ${JSON.stringify(result)}`);
  return result;
}

/**
 * Xử lý việc gửi thông tin kết thúc sửa chữa (1 phiếu).
 * Cập nhật NK_SC, cập nhật Ngay_Gio_BD các phiếu còn lại cùng đợt,
 * và khôi phục trạng thái DM_PT nếu không còn phiếu đang hoạt động.
 * @param {object} repairData Dữ liệu từ form kết thúc sửa chữa.
 * @returns {object} Kết quả thành công/thất bại.
 */

function submitEndRepair(repairData) {
  requireAuthenticatedSession_([ROLE_MANAGER, ROLE_OPERATOR]);
  try {
    return runSheetWriteTransaction_(function() {
      return submitEndRepairTransactional_(repairData);
    });
  } catch (error) {
    return { success: false, message: 'Không ghi dữ liệu vì giao dịch kết thúc sửa chữa bị lỗi: ' + error.message };
  }
}

function submitEndRepairTransactional_(repairData) {
  requireAuthenticatedSession_([ROLE_MANAGER, ROLE_OPERATOR]);
  if (!repairData || typeof repairData !== 'object') {
    return { success: false, message: 'Dữ liệu kết thúc sửa chữa không hợp lệ.' };
  }
  const maNk = String(repairData.maNk || '').trim();
  const maPt = String(repairData.maPt || '').trim();
  if (!maNk || !maPt) {
    return { success: false, message: 'Thiếu Mã Nhật ký hoặc Mã Phương tiện.' };
  }

  const ngayGioHTDate = new Date(repairData.ngayGioHT);
  if (isNaN(ngayGioHTDate.getTime())) {
    Logger.log(`Code.gs: submitEndRepair - Invalid Ngay_Gio_HT received for Ma_NK ${maNk}: ${repairData.ngayGioHT}`);
    return { success: false, message: 'Ngày giờ hoàn thành không hợp lệ. Vui lòng kiểm tra lại.' };
  }

  // Ràng buộc: Ngày giờ Hoàn thành không được trong tương lai
  const now = new Date();
  if (ngayGioHTDate.getTime() > now.getTime()) {
    Logger.log(`Code.gs: submitEndRepair - Lỗi: Ngày giờ Hoàn thành ${repairData.ngayGioHT} là ngày giờ trong tương lai.`);
    return { success: false, message: 'Lỗi: Ngày giờ Hoàn thành không được chọn ngày giờ trong tương lai.' };
  }

  // 1. Lấy Ngày giờ Bắt đầu gốc từ NK_SC
  const allNkScData = getSheetDataOptimized_(SHEET_NAMES.NK_SC);
  const originalRepair = allNkScData.find(nk => String(nk.Ma_NK).trim() === maNk);

  if (!originalRepair || !originalRepair.Ngay_Gio_BD) {
    return { success: false, message: 'Lỗi: Không tìm thấy Ngày giờ Bắt đầu của phiếu sửa chữa gốc.' };
  }
  if (String(originalRepair.Ma_PT_Ref || '').trim() !== maPt) {
    return { success: false, message: `Phiếu ${maNk} không thuộc phương tiện ${maPt}.` };
  }
  if (!isRepairRecordOpen_(originalRepair)) {
    return { success: false, message: `Phiếu ${maNk} không còn ở trạng thái đang sửa chữa.` };
  }

  const ngayGioBDDate = new Date(originalRepair.Ngay_Gio_BD);

  // Ràng buộc: Ngày giờ Hoàn thành > Ngày giờ Bắt đầu
  if (ngayGioHTDate.getTime() <= ngayGioBDDate.getTime()) {
    return { success: false, message: 'Lỗi: Ngày giờ Hoàn thành phải sau Ngày giờ Bắt đầu sửa chữa.' };
  }
  // Ràng buộc: Thời gian sửa chữa tối thiểu 1 phút
  if (ngayGioHTDate.getTime() - ngayGioBDDate.getTime() < 60000) {
    return { success: false, message: 'Lỗi: Thời gian sửa chữa tối thiểu phải là 1 phút.' };
  }

  const ketQuaSC_Trimmed = repairData.ketQuaSC ? String(repairData.ketQuaSC).trim() : '';
  if (!ketQuaSC_Trimmed) {
    Logger.log(`Code.gs: submitEndRepair - Ket_Qua_SC is empty for Ma_NK ${maNk}`);
    return { success: false, message: 'Kết quả sửa chữa không được để trống.' };
  }

  Logger.log(`Code.gs: submitEndRepair - Attempting to update Ma_NK: ${maNk} with Ngay_Gio_HT: ${ngayGioHTDate}, Ket_Qua_SC: '${ketQuaSC_Trimmed}'`);

  // 2. Ghi nhận Hoàn Thành cho phiếu này
  const updateResult = updateRowInSheet_(
    SHEET_NAMES.NK_SC,
    'Ma_NK',
    maNk,
    {
      Ngay_Gio_HT: ngayGioHTDate,
      Ket_Qua_SC: ketQuaSC_Trimmed,
      Trang_Thai: 'Hoàn Thành'
    }
  );

  if (updateResult.success) {
    logAuditActionToSheet_('UPDATE', SHEET_NAMES.NK_SC, maNk, `Trang_Thai: Hoàn Thành, PT: ${maPt}`);
    Logger.log(`Code.gs: submitEndRepair - Successfully ended repair ${maNk}.`);

    // =====================================================================
    // THÊM MỚI: Cập nhật Ngay_Gio_BD của các phiếu còn lại cùng đợt sửa
    // Điều kiện cùng đợt: cùng maPt + Ngay_Gio_BD giống phiếu vừa hoàn thành
    //   + còn trạng thái "Đang Sửa Chữa"
    // Cập nhật: Ngay_Gio_BD của các phiếu còn lại = Ngay_Gio_HT vừa ghi
    // =====================================================================
    const bdTimeOfCompleted = ngayGioBDDate.getTime();

    const remainingOpenSameBatch = allNkScData.filter(nk => {
      if (String(nk.Ma_NK).trim() === maNk) return false;            // bỏ phiếu vừa xong
      if (String(nk.Ma_PT_Ref).trim() !== maPt) return false;        // phải cùng PT
      if (!isRepairRecordOpen_(nk)) return false;                     // phải đang sửa
      const bdOther = nk.Ngay_Gio_BD ? new Date(nk.Ngay_Gio_BD).getTime() : null;
      return bdOther !== null && bdOther === bdTimeOfCompleted;       // cùng Ngay_Gio_BD gốc
    });

    if (remainingOpenSameBatch.length > 0) {
      Logger.log(`Code.gs: submitEndRepair - Updating Ngay_Gio_BD for ${remainingOpenSameBatch.length} remaining NK(s) of same batch (PT: ${maPt}).`);
      for (const nk of remainingOpenSameBatch) {
        const maNkOther = String(nk.Ma_NK).trim();
        const bdUpdateResult = updateRowInSheet_(
          SHEET_NAMES.NK_SC,
          'Ma_NK',
          maNkOther,
          { Ngay_Gio_BD: ngayGioHTDate }
        );
        if (bdUpdateResult.success) {
          Logger.log(`Code.gs: submitEndRepair - Updated Ngay_Gio_BD of NK ${maNkOther} to ${ngayGioHTDate}.`);
        } else {
          throw new Error(`Không cập nhật được thời gian bắt đầu của phiếu ${maNkOther}.`);
        }
      }
    } else {
      Logger.log(`Code.gs: submitEndRepair - No remaining open NK(s) in same batch for PT: ${maPt}.`);
    }
    // =====================================================================
    // KẾT THÚC PHẦN THÊM MỚI
    // =====================================================================

    // 3. Cập nhật trạng thái DM_PT nếu không còn phiếu nào đang sửa
    const activeRepairsForThisPt = typeof getOpenRepairsForPt_ === 'function'
      ? getOpenRepairsForPt_(maPt, allNkScData, new Set([maNk]))
      : allNkScData.filter(nk => String(nk.Ma_PT_Ref).trim() === maPt && String(nk.Ma_NK).trim() !== maNk && isRepairRecordOpen_(nk));

    if (activeRepairsForThisPt.length === 0) {
      const dmPtData = getSheetDataOptimized_(SHEET_NAMES.DM_PT);
      const phuongTien = dmPtData.find(pt => String(pt.Ma_PT).trim() === maPt);
      if (phuongTien) {
        const previousTrangThai = String(phuongTien.Trang_thai_Truoc_SC).trim();
        const updateDmPtResult = updateRowInSheet_(
          SHEET_NAMES.DM_PT,
          'Ma_PT',
          maPt,
          {
            Trang_thai: previousTrangThai || 'Hoạt động',
            Trang_thai_Truoc_SC: ''
          }
        );
        if (updateDmPtResult.success) {
          Logger.log(`Code.gs: Updated DM_PT status for '${maPt}' to '${previousTrangThai || 'Hoạt động'}' (restored from previous).`);
        } else {
          throw new Error(`Không khôi phục được trạng thái phương tiện ${maPt} trong DM_PT.`);
        }
      }
    } else {
      Logger.log(`Code.gs: PT '${maPt}' still has ${activeRepairsForThisPt.length} active repairs. DM_PT status remains 'Đang sửa chữa'.`);
    }

  } else {
    Logger.log(`Code.gs: submitEndRepair - Failed to end repair ${maNk}: ${updateResult.message}`);
  }
  return updateResult;
}

/**
 * Kết thúc sửa chữa nhiều phiếu (nhiều mã hư hỏng) trong một lần thao tác.
 *
 * Trường hợp b phiếu hoàn thành cùng lúc (b >= 2):
 *   - Tính T = (Ngay_Gio_HT_batch - Ngay_Gio_BD_chung) / b
 *   - Phân bổ tuần tự:
 *       Ma_NK[1]: BD = BD_chung,           HT = BD_chung + T
 *       Ma_NK[2]: BD = HT(Ma_NK[1]),       HT = BD(Ma_NK[2]) + T
 *       ...
 *       Ma_NK[b]: BD = HT(Ma_NK[b-1]),     HT = Ngay_Gio_HT_batch  (đúng bằng HT người dùng nhập)
 *   - Các phiếu chưa hoàn thành còn lại: cập nhật BD = HT(Ma_NK[b])
 *
 * @param {object} batchData { maPt, items:[{maNk, ngayGioHT, ketQuaSC}] }
 *                       hoặc { maPt, maNkList, ngayGioHT, ketQuaSC }
 * @returns {object} Kết quả xử lý batch.
 */
function submitEndRepairBatch(batchData) {
  requireAuthenticatedSession_([ROLE_MANAGER, ROLE_OPERATOR]);
  try {
    return runSheetWriteTransaction_(function() {
      return submitEndRepairBatchTransactional_(batchData);
    });
  } catch (error) {
    return { success: false, message: 'Không ghi dữ liệu vì giao dịch kết thúc nhiều phiếu bị lỗi: ' + error.message };
  }
}

function submitEndRepairBatchTransactional_(batchData) {
  requireAuthenticatedSession_([ROLE_MANAGER, ROLE_OPERATOR]);
  const maPt = String(batchData.maPt || '').trim();
  if (!maPt) {
    return { success: false, message: 'Lỗi: Thiếu mã phương tiện.' };
  }

  // Hỗ trợ 2 chế độ:
  // 1) Mode mới: items [{maNk, ngayGioHT, ketQuaSC}]
  // 2) Mode cũ: maNkList + ngayGioHT + ketQuaSC (dùng chung)
  const hasDetailedItems = Array.isArray(batchData.items) && batchData.items.length > 0;
  let items = [];

  if (hasDetailedItems) {
    items = batchData.items.map(it => ({
      maNk: String(it && it.maNk || '').trim(),
      ngayGioHT: it ? it.ngayGioHT : '',
      ketQuaSC: String(it && it.ketQuaSC || '').trim()
    })).filter(it => it.maNk);
  } else {
    const maNkListRaw = Array.isArray(batchData.maNkList) ? batchData.maNkList : [];
    const maNkList = [...new Set(maNkListRaw.map(v => String(v || '').trim()).filter(v => v))];
    items = maNkList.map(maNk => ({
      maNk: maNk,
      ngayGioHT: batchData.ngayGioHT,
      ketQuaSC: String(batchData.ketQuaSC || '').trim()
    }));
  }

  if (items.length === 0) {
    return { success: false, message: 'Lỗi: Chưa chọn phiếu sửa chữa để kết thúc.' };
  }
  const itemCodes = items.map(item => item.maNk);
  if (new Set(itemCodes).size !== itemCodes.length) {
    return { success: false, message: 'Lỗi: Danh sách có Mã Nhật ký bị trùng.' };
  }

  const allNkScData = getCachedSheetData_(SHEET_NAMES.NK_SC);
  const validated = [];
  const now = new Date();

  // --- Bước 1: Validate tất cả phiếu trước khi ghi ---
  for (const item of items) {
    const maNk = item.maNk;
    const ketQuaSC_Trimmed = String(item.ketQuaSC || '').trim();
    const ngayGioHTDate = new Date(item.ngayGioHT);

    if (isNaN(ngayGioHTDate.getTime())) {
      return { success: false, message: `Ngày giờ hoàn thành của phiếu ${maNk} không hợp lệ.` };
    }
    if (!ketQuaSC_Trimmed) {
      return { success: false, message: `Kết quả sửa chữa của phiếu ${maNk} không được để trống.` };
    }
    if (ngayGioHTDate.getTime() > now.getTime()) {
      return { success: false, message: `Lỗi: Ngày giờ Hoàn thành của phiếu ${maNk} không được chọn trong tương lai.` };
    }

    const originalRepair = allNkScData.find(nk => String(nk.Ma_NK).trim() === maNk);
    if (!originalRepair || !originalRepair.Ngay_Gio_BD) {
      return { success: false, message: `Lỗi: Không tìm thấy dữ liệu bắt đầu của phiếu ${maNk}.` };
    }
    if (String(originalRepair.Ma_PT_Ref || '').trim() !== maPt) {
      return { success: false, message: `Lỗi: Phiếu ${maNk} không thuộc phương tiện ${maPt}.` };
    }
    if (!isRepairRecordOpen_(originalRepair)) {
      return { success: false, message: `Phiếu ${maNk} không còn ở trạng thái đang sửa chữa.` };
    }

    const ngayGioBDDate = new Date(originalRepair.Ngay_Gio_BD);
    if (isNaN(ngayGioBDDate.getTime())) {
      return { success: false, message: `Lỗi: Ngày giờ bắt đầu của phiếu ${maNk} không hợp lệ.` };
    }
    if (ngayGioHTDate.getTime() < ngayGioBDDate.getTime()) {
      return { success: false, message: `Lỗi: Ngày giờ Hoàn thành của phiếu ${maNk} không được nhỏ hơn Ngày giờ Bắt đầu sửa chữa.` };
    }
    if (ngayGioHTDate.getTime() - ngayGioBDDate.getTime() < 60000) {
      return { success: false, message: `Lỗi: Thời gian sửa chữa của phiếu ${maNk} tối thiểu phải là 1 phút.` };
    }

    validated.push({
      maNk: maNk,
      ngayGioHTDate: ngayGioHTDate,
      ngayGioBDDate: ngayGioBDDate,   // lưu lại để dùng trong bước phân bổ
      ketQuaSC: ketQuaSC_Trimmed
    });
  }

  // --- Bước 2: Tính phân bổ thời gian ---
  //
  // Người dùng có thể khai báo các phiếu với Ngay_Gio_HT khác nhau trong cùng 1 lần bấm.
  // Ví dụ: FTR-EN-001 HT=11/6 14:00 (riêng lẻ), FTR-EN-002 + FTR-MA-003 HT=12/6 16:00 (cùng nhóm).
  //
  // Thuật toán:
  //   1. Sắp xếp validated theo Ngay_Gio_HT tăng dần.
  //   2. Nhóm các phiếu có cùng Ngay_Gio_HT lại thành từng "nhóm HT".
  //   3. Xử lý tuần tự từng nhóm HT (giống gọi submitEndRepairBatch nhiều lần):
  //      - bdChung của nhóm = BD hiện tại của nhóm (từ validated, đã được cập nhật
  //        bởi nhóm trước nếu có)
  //      - Nếu nhóm có 1 phiếu → ghi thẳng (BD giữ nguyên, HT như khai báo)
  //      - Nếu nhóm có >= 2 phiếu cùng HT → phân bổ đều T = (HT - BD) / số_phiếu_nhóm
  //      - Sau khi ghi xong nhóm, cập nhật BD của các phiếu chưa xử lý = HT cuối nhóm
  //
  // Cách này xử lý đúng cả 3 tình huống:
  //   • 1 phiếu 1 HT  (Hình 3 - case b=1)
  //   • Nhiều phiếu cùng 1 HT  (Hình 4 - phân bổ đều)
  //   • Hỗn hợp: vài phiếu HT khác nhau + vài phiếu cùng HT

  const allSameBD = validated.every(v => v.ngayGioBDDate.getTime() === validated[0].ngayGioBDDate.getTime());
  const bdTimeFirst = validated[0].ngayGioBDDate.getTime(); // BD gốc chung ban đầu (dùng để tìm phiếu còn lại)

  let toWrite = []; // [{maNk, newBD, newHT, ketQuaSC}]

  if (!allSameBD) {
    // Các phiếu thuộc đợt sửa khác nhau (BD khác nhau) → ghi thẳng, không phân bổ
    for (const v of validated) {
      toWrite.push({ maNk: v.maNk, newBD: v.ngayGioBDDate, newHT: v.ngayGioHTDate, ketQuaSC: v.ketQuaSC });
    }
  } else {
    // Tất cả cùng BD → xử lý theo nhóm HT tuần tự

    // Sắp xếp theo HT tăng dần
    const sorted = validated.slice().sort((a, b_) => a.ngayGioHTDate.getTime() - b_.ngayGioHTDate.getTime());

    // Nhóm theo Ngay_Gio_HT (ms)
    const htGroups = []; // [{htMs, items:[...]}]
    for (const v of sorted) {
      const htMs = v.ngayGioHTDate.getTime();
      const last = htGroups.length > 0 ? htGroups[htGroups.length - 1] : null;
      if (last && last.htMs === htMs) {
        last.items.push(v);
      } else {
        htGroups.push({ htMs: htMs, items: [v] });
      }
    }

    // Xử lý tuần tự từng nhóm, BD của nhóm sau = HT của nhóm trước
    let currentBDMs = bdTimeFirst;

    for (let g = 0; g < htGroups.length; g++) {
      const group = htGroups[g];
      const htMs = group.htMs;
      const groupItems = group.items;
      const cnt = groupItems.length;

      if (cnt === 1) {
        // 1 phiếu trong nhóm → ghi thẳng
        toWrite.push({
          maNk: groupItems[0].maNk,
          newBD: new Date(currentBDMs),
          newHT: new Date(htMs),
          ketQuaSC: groupItems[0].ketQuaSC
        });
        currentBDMs = htMs; // BD nhóm kế tiếp = HT nhóm này
      } else {
        // Nhiều phiếu cùng HT → phân bổ đều
        // T = (HT_nhom - BD_hien_tai) / cnt
        const T_ms = (htMs - currentBDMs) / cnt;
        if (T_ms < 60000) {
          return { success: false, message: `Lỗi: Thời gian phân bổ cho nhóm ${cnt} phiếu kết thúc lúc ${new Date(htMs).toLocaleString('vi-VN')} nhỏ hơn 1 phút. Vui lòng kiểm tra lại.` };
        }
        Logger.log(`Code.gs: submitEndRepairBatch - Nhóm HT ${new Date(htMs)}: phân bổ T=${T_ms}ms cho ${cnt} phiếu (BD hiện tại: ${new Date(currentBDMs)}).`);
        for (let i = 0; i < cnt; i++) {
          const newBDMs = currentBDMs + i * T_ms;
          const newHTMs = (i < cnt - 1) ? (currentBDMs + (i + 1) * T_ms) : htMs;
          toWrite.push({
            maNk: groupItems[i].maNk,
            newBD: new Date(newBDMs),
            newHT: new Date(newHTMs),
            ketQuaSC: groupItems[i].ketQuaSC
          });
        }
        currentBDMs = htMs; // BD nhóm kế tiếp = HT nhóm này
      }
    }
  }

  // --- Bước 3: Ghi dữ liệu vào sheet ---
  const failed = [];
  const done = [];
  let lastHT = null; // HT của phiếu cuối cùng trong batch → dùng cập nhật BD phiếu còn lại

  for (const item of toWrite) {
    // Cập nhật BD trước (nếu có thay đổi so với gốc)
    const originalBD = allNkScData.find(nk => String(nk.Ma_NK).trim() === item.maNk);
    const originalBDMs = originalBD && originalBD.Ngay_Gio_BD
      ? new Date(originalBD.Ngay_Gio_BD).getTime() : 0;
    const needsBDUpdate = Math.abs(item.newBD.getTime() - originalBDMs) > 1000; // sai lệch > 1 giây mới cập nhật

    if (needsBDUpdate) {
      const bdResult = updateRowInSheet_(SHEET_NAMES.NK_SC, 'Ma_NK', item.maNk, { Ngay_Gio_BD: item.newBD });
      if (!bdResult.success) throw new Error(`Không cập nhật được thời gian bắt đầu của phiếu ${item.maNk}.`);
      Logger.log(`Code.gs: submitEndRepairBatch - Updated Ngay_Gio_BD of NK ${item.maNk} to ${item.newBD}.`);
    }

    // Ghi HT + Hoàn Thành
    const updateResult = updateRowInSheet_(
      SHEET_NAMES.NK_SC,
      'Ma_NK',
      item.maNk,
      {
        Ngay_Gio_HT: item.newHT,
        Ket_Qua_SC: item.ketQuaSC,
        Trang_Thai: 'Hoàn Thành'
      }
    );

    if (updateResult.success) {
      logAuditActionToSheet_('UPDATE', SHEET_NAMES.NK_SC, item.maNk, `Trang_Thai: Hoàn Thành, PT: ${maPt}`);
      done.push(item.maNk);
      lastHT = item.newHT;
    } else {
      failed.push({ maNk: item.maNk, message: updateResult.message || 'Không rõ nguyên nhân' });
    }
  }

  if (failed.length > 0) {
    throw new Error(`Không cập nhật được phiếu ${failed[0].maNk}: ${failed[0].message}`);
  }

  // =====================================================================
  // THÊM MỚI: Cập nhật Ngay_Gio_BD của các phiếu còn lại cùng đợt
  // (cùng maPt + BD gốc giống nhau + còn "Đang Sửa Chữa")
  // Ngay_Gio_BD của phiếu còn lại = HT của phiếu cuối cùng trong batch
  // =====================================================================
  if (lastHT && bdTimeFirst) {
    const doneSet = new Set(done);
    const remainingOpenSameBatch = allNkScData.filter(nk => {
      if (doneSet.has(String(nk.Ma_NK).trim())) return false;       // bỏ phiếu đã xong
      if (String(nk.Ma_PT_Ref).trim() !== maPt) return false;       // phải cùng PT
      if (!isRepairRecordOpen_(nk)) return false;                    // phải đang sửa
      const bdOther = nk.Ngay_Gio_BD ? new Date(nk.Ngay_Gio_BD).getTime() : null;
      return bdOther !== null && bdOther === bdTimeFirst;            // cùng BD gốc ban đầu
    });

    if (remainingOpenSameBatch.length > 0) {
      Logger.log(`Code.gs: submitEndRepairBatch - Updating Ngay_Gio_BD for ${remainingOpenSameBatch.length} remaining NK(s) (PT: ${maPt}) to ${lastHT}.`);
      for (const nk of remainingOpenSameBatch) {
        const maNkOther = String(nk.Ma_NK).trim();
        const bdUpdateResult = updateRowInSheet_(
          SHEET_NAMES.NK_SC,
          'Ma_NK',
          maNkOther,
          { Ngay_Gio_BD: lastHT }
        );
        if (bdUpdateResult.success) {
          Logger.log(`Code.gs: submitEndRepairBatch - Updated Ngay_Gio_BD of NK ${maNkOther} to ${lastHT}.`);
        } else {
          throw new Error(`Không cập nhật được thời gian bắt đầu của phiếu ${maNkOther}.`);
        }
      }
    } else {
      Logger.log(`Code.gs: submitEndRepairBatch - No remaining open NK(s) in same batch for PT: ${maPt}.`);
    }
  }
  // =====================================================================
  // KẾT THÚC PHẦN THÊM MỚI
  // =====================================================================

  // 4. Cập nhật trạng thái DM_PT nếu không còn phiếu nào đang sửa
  const activeRepairsForThisPt = typeof getOpenRepairsForPt_ === 'function'
    ? getOpenRepairsForPt_(maPt, allNkScData, new Set(done))
    : allNkScData.filter(nk => String(nk.Ma_PT_Ref).trim() === maPt && !done.includes(String(nk.Ma_NK).trim()) && isRepairRecordOpen_(nk));

  if (activeRepairsForThisPt.length === 0) {
    const dmPtData = getSheetDataOptimized_(SHEET_NAMES.DM_PT);
    const phuongTien = dmPtData.find(pt => String(pt.Ma_PT).trim() === maPt);
    if (phuongTien) {
      const previousTrangThai = String(phuongTien.Trang_thai_Truoc_SC).trim();
      const dmPtResult = updateRowInSheet_(
        SHEET_NAMES.DM_PT,
        'Ma_PT',
        maPt,
        {
          Trang_thai: previousTrangThai || 'Hoạt động',
          Trang_thai_Truoc_SC: ''
        }
      );
      if (!dmPtResult.success) throw new Error(`Không khôi phục được trạng thái phương tiện ${maPt} trong DM_PT.`);
    }
  }

  return {
    success: true,
    message: `Đã ghi nhận hoàn thành ${done.length} phiếu sửa chữa.`,
    completedNkList: done
  };
}



// --- CHỨC NĂNG MỚI: GIA HẠN SỬA CHỮA CÓ KẾ HOẠCH (CHỈ QUẢN LÝ) ---

/**
 * Lấy danh sách các sửa chữa có kế hoạch đang "Đang Sửa Chữa" để gia hạn.
 * Đã hiệu chỉnh để hiển thị Mã PT trong dropdown NK.
 */

function getPlannedActiveRepairsForDailyLog() {
 requireManagerSession_();
 try {
      const PLANNED_REPAIR_TYPES = ["Sửa chữa có kế hoạch", "Kế hoạch từ Chủ động", "Kế hoạch từ Đột xuất"];
      const allRates = getCachedSheetData_(SHEET_NAMES.NK_SC);
                  
      const loaiScNfcList = PLANNED_REPAIR_TYPES.map(t => t.normalize('NFC'));
      const statusNfc = 'dangsuachua';

       
      
      const plannedActiveRepairs = allRates.filter((nk, index) => {
            const rawLoaiSc = nk.Loai_SC ? String(nk.Loai_SC) : '';
            const rawTrangThai = nk.Trang_Thai ? String(nk.Trang_Thai) : '';
            
            const loaiSc = rawLoaiSc.trim().normalize('NFC');
            // THAY ĐỔI: So sánh không phân biệt hoa thường để bao quát cả "Đang sửa chữa" và "Đang Sửa Chữa"
            const trangThai = normalizeStatusToken_(rawTrangThai);
            const targetStatus = statusNfc;
            
            const isTypeMatch = loaiScNfcList.includes(loaiSc);
            const isStatusMatch = (trangThai === targetStatus);
            
            return isTypeMatch && isStatusMatch;
        });
      
      const ptList = getCachedSheetData_(SHEET_NAMES.DM_PT) || [];
      const phuongTienMap = {};
      ptList.forEach(pt => {
        if (pt && pt.Ma_PT) {
            phuongTienMap[String(pt.Ma_PT).trim()] = String(pt.Ten_PT || '').trim();
        }
      });

      const result = plannedActiveRepairs.map((nk, idx) => {
          try {
              const maPt = nk.Ma_PT_Ref ? String(nk.Ma_PT_Ref).trim() : 'N/A';
              const maNk = nk.Ma_NK ? String(nk.Ma_NK).trim() : `UNKNOWN_${idx}`;
              const tenPt = phuongTienMap[maPt] || maPt;
              // QUAN TR?NG: Chuy?n Ngay_Gio_BD sang string (ISO) d? google.script.run có th? serialize
              let serializedDate = '';
              if (nk.Ngay_Gio_BD instanceof Date) {
                  serializedDate = nk.Ngay_Gio_BD.toISOString();
              } else if (nk.Ngay_Gio_BD) {
                  serializedDate = String(nk.Ngay_Gio_BD);
              }
          
              const item = {
                maNk: maNk,
                displayText: `${maNk} - ${tenPt} (${maPt})`,
                maPt: maPt,
                moTaHH: nk.Mo_Ta_HH ? String(nk.Mo_Ta_HH).trim() : '',
                ngayGioBD: serializedDate
              };
              return item;
          } catch (err) {
              Logger.log(`Code.gs ERROR mapping row ${idx}: ${err.message}`);
              return null;
          }
        }).filter(item => item !== null);

      Logger.log(`Code.gs: getPlannedActiveRepairsForDailyLog returning ${result.length} items to client.`);
      return result;
  } catch (e) {
      Logger.log(`Code.gs: Error in getPlannedActiveRepairsForDailyLog: ${e.message}`);
      return [];
  }
}

/**
 * Ghi nhận công việc sửa chữa hàng ngày vào LS_CV_SC.
 * @param {object} dailyWorkData Dữ liệu công việc hàng ngày.
 * @returns {object} Kết quả thành công/thất bại.
 */

function submitDailyRepairWork(dailyWorkData) {
  const userSession = getCurrentUserSession();
  if (!userSession.isLoggedIn || userSession.role !== ROLE_MANAGER) {
    Logger.log(`Code.gs: submitDailyRepairWork - Unauthorized access by user ${userSession.maNv || 'N/A'}`);
    throw new Error("Bạn không có quyền thực hiện chức năng này.");
  }

  if (!dailyWorkData.maNk || !dailyWorkData.ngayGhiNhan || !dailyWorkData.moTaCongViec) {
      Logger.log(`Code.gs: submitDailyRepairWork - Missing required data: ${JSON.stringify(dailyWorkData)}`);
      return { success: false, message: 'Dữ liệu không đầy đủ để ghi nhận công việc.' };
  }

  const ngayGhiNhanDate = new Date(dailyWorkData.ngayGhiNhan);
  if (isNaN(ngayGhiNhanDate.getTime())) {
      Logger.log(`Code.gs: submitDailyRepairWork - Invalid ngayGhiNhan: ${dailyWorkData.ngayGhiNhan}`);
      return { success: false, message: 'Ngày ghi nhận công việc không hợp lệ.' };
  }

  // THAY ĐỔI: Sử dụng hàm sinh mã mới
  const newMaLS_CV = generateMaLS_CV();

  const rowToAdd = {
    Ma_LS_CV: newMaLS_CV,
    Ma_NK_Ref: String(dailyWorkData.maNk).trim(),
    Ngay_Ghi_Nhan: ngayGhiNhanDate, 
    Nguoi_Ghi_Nhan_Ref: userSession.maNv,
    Mo_Ta_Cong_Viec: String(dailyWorkData.moTaCongViec).trim(),
    Ghi_Chu: dailyWorkData.ghiChu ? String(dailyWorkData.ghiChu).trim() : ''
  };

  try {
    appendRowToSheet_(SHEET_NAMES.LS_CV_SC, rowToAdd);
    logAuditActionToSheet_('CREATE', SHEET_NAMES.LS_CV_SC, newMaLS_CV, `Ma_NK_Ref: ${dailyWorkData.maNk}`); // THÊM AUDIT LOG: TẠO
    Logger.log(`Code.gs: submitDailyRepairWork - Recorded daily work for NK ${dailyWorkData.maNk} on ${dailyWorkData.ngayGhiNhan}.`);
    return { success: true, message: 'Đã ghi nhận công việc hàng ngày.' };
  } catch (e) {
    Logger.log(`Code.gs: Lỗi khi ghi nhận công việc hàng ngày: ${e.message}`);
    return { success: false, message: 'Lỗi khi ghi nhận công việc hàng ngày: ' + e.message };
  }
}

/**
 * Lấy danh sách các công việc hàng ngày cho một Mã NK cụ thể.
 * @param {string} maNk Mã Nhật ký Sửa chữa.
 * @returns {Array<object>} Danh sách các công việc hàng ngày.
 */

function getDailyRepairWork(maNk) {
  try {
   const userSession = getCurrentUserSession();
   if (!userSession.isLoggedIn || userSession.role !== ROLE_MANAGER) {
     Logger.log(`Code.gs: getDailyRepairWork - Unauthorized access by user ${userSession.maNv || 'N/A'}`);
     throw new Error("Bạn không có quyền truy cập dữ liệu này.");
   }
   Logger.log(`Code.gs: getDailyRepairWork - Fetching daily work for Ma_NK: '${maNk}'`);

   const lsCvScData = getSheetDataOptimized_(SHEET_NAMES.LS_CV_SC) || [];
   const filteredData = lsCvScData.filter(row => {
      const maNkRef = row.Ma_NK_Ref ? String(row.Ma_NK_Ref).trim() : '';
      return maNkRef === String(maNk).trim();
   });
   // TỐI ƯU HÓA: Chuyển đổi Date sang String để google.script.run có thể serialize
    const sanitizedData = filteredData.map(row => {
        const newItem = { ...row };
        for (let key in newItem) {
            if (newItem[key] instanceof Date) {
                newItem[key] = newItem[key].toISOString();
            }
        }
        return newItem;
    });

    Logger.log(`Code.gs: getDailyRepairWork for NK '${maNk}' returned ${sanitizedData.length} rows.`);
    return sanitizedData;
  } catch (error) {
    Logger.log(`CRITICAL ERROR in getDailyRepairWork for ${maNk}: ${error.message}`);
    return []; // Trả về mảng rỗng thay vì null để tránh lỗi client
  }
}

// --- CHỨC NĂNG MỚI: QUẢN LÝ SỬA MÔ TẢ HƯ HỎNG BAN ĐẦU (CHỈ QUẢN LÝ) ---

/**
 * Lấy danh sách các nhật ký sửa chữa (đột xuất/chủ động, đang sửa chữa/hoàn thành)
 * trong một khoảng thời gian cụ thể để chỉnh sửa mô tả.
 * @param {string} startDateString Ngày bắt đầu (YYYY-MM-DD).
 * @param {string} endDateString Ngày kết thúc (YYYY-MM-DD).
 * @returns {Array<object>} Danh sách các nhật ký sửa chữa phù hợp.
 */

function getRepairsForEditByDateRange(startDateString, endDateString) {
  const userSession = getCurrentUserSession();
  if (!userSession.isLoggedIn || userSession.role !== ROLE_MANAGER) {
    throw new Error("Bạn không có quyền truy cập dữ liệu này.");
  }

  const allNkScData = getSheetDataOptimized_(SHEET_NAMES.NK_SC);
  const allPhuongTienList = getCachedSheetData_(SHEET_NAMES.DM_PT).map(pt => ({ maPt: String(pt.Ma_PT).trim(), tenPt: String(pt.Ten_PT).trim(), nhomPt: String(pt.Nhom_PT).trim() }));
  const phuongTienMap = {};
  allPhuongTienList.forEach(pt => {
    phuongTienMap[pt.maPt] = { tenPt: pt.tenPt, nhomPt: pt.nhomPt };
  });

  const startDate = new Date(startDateString);
  const endDate = new Date(endDateString);
  endDate.setHours(23, 59, 59, 999);

  const filteredRepairs = allNkScData.filter(nk => {
    const loaiSC = nk.Loai_SC ? String(nk.Loai_SC).trim() : ''; //Bạn không có quyền truy cập dữ liệu này.
    const trangThai = nk.Trang_Thai ? String(nk.Trang_Thai).trim() : '';
    const ngayGioBD = new Date(nk.Ngay_Gio_BD);

    const isRelevantType = (loaiSC === "Đột xuất (Đang hoạt động)" || loaiSC === "Chủ động (Không hoạt động)");
    const isInDateRange = (!isNaN(ngayGioBD.getTime()) && ngayGioBD >= startDate && ngayGioBD <= endDate);
    const isRelevantStatus = (isNkRepairingStatus_(trangThai) || isNkCompletedStatus_(trangThai));

    return isRelevantType && isInDateRange && isRelevantStatus;
  }).map(nk => {
    const maPt = String(nk.Ma_PT_Ref).trim();
    const ptDetails = phuongTienMap[maPt] || { tenPt: maPt, nhomPt: 'undefined' }; // LẤY CHI TIẾT PT
    const tenPt = ptDetails.tenPt;
    const nhomPt = ptDetails.nhomPt; // L?Y NHÓM PT
    const loaiSC_trimmed = nk.Loai_SC ? String(nk.Loai_SC).trim() : ''; // Lấy lại loaiSC đã trim
    const formatDateTime = (val) => {
        if (!val || !(val instanceof Date)) return val;
        return Utilities.formatDate(val, Session.getScriptTimeZone(), "yyyy-MM-dd'T'HH:mm:ss");
    };

    return {
      maNk: String(nk.Ma_NK).trim(),
      displayText: `${String(nk.Ma_NK).trim()} - ${tenPt} (${maPt}) - ${loaiSC_trimmed}`, // SỬ DỤNG loaiSC_trimmed
      maPt: maPt,
      tenPt: tenPt,
      nhomPt: nhomPt,
      loaiSc: loaiSC_trimmed, //Đảm bảo trường này cũng là chuỗi đã trim
      moTaHh: String(nk.Mo_Ta_HH).trim(),
      trangThai: String(nk.Trang_Thai).trim(),
      ngayGioBD: formatDateTime(nk.Ngay_Gio_BD),
      // THÊM TRU?NG M?I
      ketQuaSc: String(nk.Ket_Qua_SC).trim(),
      maHhRef: String(nk.Ma_HH_Ref).trim() ,// THÊM MÃ HH REF
      ngayGioHT: formatDateTime(nk.Ngay_Gio_HT)
    };
  });

  Logger.log(`Code.gs: getRepairsForEditByDateRange returned ${filteredRepairs.length} repairs.`);
  return filteredRepairs;
}

/**
 * Lấy chi tiết một nhật ký sửa chữa để chỉnh sửa mô tả hư hỏng.
 * @param {string} maNk Mã Nhật ký Sửa chữa.
 * @returns {object} Chi tiết nhật ký sửa chữa.
 */

function getRepairDetailsForEdit(maNk) {
  const userSession = getCurrentUserSession();
  if (!userSession.isLoggedIn || userSession.role !== ROLE_MANAGER) {
    throw new Error("Bạn không có quyền truy cập dữ liệu này.");
  }

  // THAY  ?I C?T L I 1: T m b?n ghi v  s? h ng (row index) tr n T?T C? c c sheet
  const result = findRecordInMainAndArchives_(SHEET_NAMES.NK_SC, 'Ma_NK', maNk);
  
  if (!result) {
    throw new Error(`Không tìm thấy Nhật ký Sửa chữa với Mã NK: ${maNk}.`);
  }
  
  const repair = result.record;
  const sheetRowNumber = result.rowIndex;
  const targetSheetName = result.sheetName;

  // THAY ĐỔI CỐT LÕI 3: Kiểm tra LS_GH (Cần cho Ràng buộc R3) - Tìm xuyên xuốt các năm
  const allLsGhData = getCombinedDataByRange_(SHEET_NAMES.LS_GH, '2024-01-01', Utilities.formatDate(new Date(), Session.getScriptTimeZone(), "yyyy-MM-dd"), 'Ngay_Gio_Ghi_Nhan');
  const hasExtensions = allLsGhData.some(ls => String(ls.Ma_NK_Ref).trim() === String(maNk).trim());
  // THAY ĐỔI CỐT LÕI 4: Lấy dữ liệu Kế hoạch và HD_Truoc_SC
  const ngayKhBdSc = repair.Ngay_KH_BD_SC || '';
  const ngayKhKtScBd = repair.Ngay_KH_KT_SC_BD || '';
  const hdTruocSc = repair.HD_Truoc_SC ? String(repair.HD_Truoc_SC).trim() : '';

  const allPhuongTienList = getCachedSheetData_(SHEET_NAMES.DM_PT).map(pt => ({
    maPt: String(pt.Ma_PT).trim(), 
    tenPt: String(pt.Ten_PT).trim(), 
    nhomPt: String(pt.Nhom_PT).trim() 
  }));
  const phuongTienMap = {};
  allPhuongTienList.forEach(pt => {
    const cleanedMaPt = String(pt.maPt).trim();
    phuongTienMap[cleanedMaPt] = { tenPt: pt.tenPt, nhomPt: pt.nhomPt };
  });
  
  const maPt = String(repair.Ma_PT_Ref).trim();
  const ptDetails = phuongTienMap[maPt] || { tenPt: maPt, nhomPt: '' };
  const tenPt = ptDetails.tenPt;
  const nhomPtRaw = ptDetails.nhomPt;
  const nhomPt = nhomPtRaw ? String(nhomPtRaw).trim() : ''; 
    
  // THÊM CỐT LÕI: Lấy dữ liệu cho dropdown Mã HH
  const allHuHong = getCachedSheetData_(SHEET_NAMES.DM_HU_HONG).map(hh => ({
    maHh: String(hh.Ma_HH).trim(), 
    tenHh: `${String(hh.Ma_HH).trim()} - ${String(hh.Ten_HH).trim()}`,
    nhomHh: String(hh.Nhom_HH).trim()
  }));
  
  // THÊM CÂU LỆNH THEO DÕI ĐÃ HỢP NHẤT VÀ CÓ DẤU NHÁY ĐƠN
  const prefix = PHUONG_TIEN_PREFIX_MAP[nhomPt];
  Logger.log(`Code.gs: getRepairDetailsForEdit - PT: ${maPt}, Nhom_PT: '${nhomPt}', Prefix: ${prefix}, RowNum: ${sheetRowNumber}`);
  Logger.log(`Code.gs: getRepairDetailsForEdit - Total HuHong loaded: ${allHuHong.length}`);

  const ngayGioHTValue = repair.Ngay_Gio_HT;
  let ngayGioHTFormatted = null;
  
  // ... (Logic xử lý Ngay_Gio_HT giữ nguyên)
  if (isNkCompletedStatus_(repair.Trang_Thai) && ngayGioHTValue) {
      try {
          let dateToFormat = ngayGioHTValue;
          if (typeof ngayGioHTValue === 'string' && ngayGioHTValue.match(/^\d{2}\/\d{2}\/\d{4} \d{2}:\d{2}:\d{2}$/)) {
              const parts = ngayGioHTValue.match(/(\d{2})\/(\d{2})\/(\d{4}) (\d{2}):(\d{2}):(\d{2})/);
              if (parts) {
                  dateToFormat = `${parts[3]}-${parts[2]}-${parts[1]} ${parts[4]}:${parts[5]}:${parts[6]}`;
              }
          }
          ngayGioHTFormatted = Utilities.formatDate(new Date(dateToFormat), Session.getScriptTimeZone(), "yyyy-MM-dd'T'HH:mm:ss");
      } catch (e) {
          ngayGioHTFormatted = null;
      }
  }
  const formatDateTime = (val) => {
      if (!val || !(val instanceof Date)) return val;
      return Utilities.formatDate(val, Session.getScriptTimeZone(), "yyyy-MM-dd'T'HH:mm:ss");
  };
  return {
    maNk: String(repair.Ma_NK).trim(),
    maPt: maPt,
    tenPt: tenPt,
    loaiSc: String(repair.Loai_SC).trim(),
    moTaHh: String(repair.Mo_Ta_HH).trim(),
    trangThai: String(repair.Trang_Thai).trim(),
    ngayGioBD: formatDateTime(repair.Ngay_Gio_BD),
    ngayGioHT: formatDateTime(repair.Ngay_Gio_HT), 
    ketQuaSc: String(repair.Ket_Qua_SC || '').trim(),
    maHhRef: String(repair.Ma_HH_Ref || '').trim(),
    
    // THAY ĐỔI CỐT LÕI 6: TRẢ VỀ DỮ LIỆU MỚI
    ngayKhBdSc: formatDateTime(ngayKhBdSc),
    ngayKhKtScBd: formatDateTime(ngayKhKtScBd),
    hasExtensions: hasExtensions,
    hdTruocSc: hdTruocSc,
    
    sheetRowNumber: sheetRowNumber,
    
    // THÊM DỮ LIỆU LỌC
    allHuHong: allHuHong,
    nhomPt: nhomPt,
    phuongTienPrefixMap: PHUONG_TIEN_PREFIX_MAP
  };
}

/**
 * Cập nhật mô tả hư hỏng ban đầu và kết quả sửa chữa của một nhật ký sửa chữa.
 * @param {string} maNk Mã Nhật ký Sửa chữa.
 * @param {string} newMoTaHH Mô tả hư hỏng mới.
 * @param {string} newKetQuaSC Kết quả sửa chữa mới.
 * @param {string} [newMaHHRef] Mã Hư hỏng mới (TÙY CHỌN).
 * @param {string} [newNgayGioBD] Ngày giờ BĐ mới (TÙY CHỌN).
 * @param {string} [newNgayGioHT] Ngày giờ HT mới (TÙY CHỌN).
 * @param {string} [newNgayKhBdSc] Ngày KH BĐ mới (TÙY CHỌN). // THAY ĐỔI CỐT LÕI 1: THÊM THAM SỐ
 * @param {string} [newNgayKhKtScBd] Ngày KH KT BĐ mới (TÙY CHỌN). // THAY ĐỔI CỐT LÕI 1: THÊM THAM SỐ
 * @returns {object} Kết quả thành công/thất bại.
 */

function updateRepairDetails(maNk, newMoTaHH, newKetQuaSC, newMaHHRef, newNgayGioBD, newNgayGioHT, newNgayKhBdSc, newNgayKhKtScBd) {
  const userSession = getCurrentUserSession();
  if (!userSession.isLoggedIn || userSession.role !== ROLE_MANAGER) {
    throw new Error("Bạn không có quyền thực hiện chức năng này.");
  }
  
  const updateData = {
    Mo_Ta_HH: String(newMoTaHH).trim()
  };
  /// 1. Lấy dữ liệu gốc để kiểm tra ràng buộc - Tìm xuyên xuốt các sheet
  const result = findRecordInMainAndArchives_(SHEET_NAMES.NK_SC, 'Ma_NK', maNk);
  if (!result) throw new Error(`Không tìm thấy phiếu gốc với Mã NK: ${maNk}.`);
  
  const originalRepair = result.record;
  const targetSheetName = result.sheetName;
  
  const ngayGioBDGoc = new Date(originalRepair.Ngay_Gio_BD);
  const loaiSC = String(originalRepair.Loai_SC).trim();
  const PLANNED_REPAIR_TYPES = ["Sửa chữa có kế hoạch", "Kế hoạch từ Chủ động", "Kế hoạch từ Đột xuất"];
  const isPlannedRepair = PLANNED_REPAIR_TYPES.includes(loaiSC);
  // Hàm tiện ích định dạng ngày cho thông báo lỗi
  const formatErrorDate = (dateObj) => Utilities.formatDate(dateObj, Session.getScriptTimeZone(), 'dd/MM/yyyy HH:mm');
  const formatErrorDateOnly = (dateObj) => Utilities.formatDate(dateObj, Session.getScriptTimeZone(), 'dd/MM/yyyy');

  // 2. ÁP DỤNG RÀNG BUỘC NGÀY GIỜ THỰC TẾ (R1, R2, R3)
   if (newNgayGioBD) {
      const dNewNgayGioBD = new Date(newNgayGioBD);
      const dNow = new Date();
      
      // R2: Không được trong tương lai
      if (dNewNgayGioBD.getTime() > dNow.getTime()) {
          throw new Error(`Lỗi R2: Ngày Bắt đầu (${formatErrorDate(dNewNgayGioBD)}) không được chọn ngày giờ trong tương lai.`);
      }
      
      // R3: Phải bằng hoặc sau Ngay_KH_BD_SC (Chỉ kiểm tra nếu là SC Kế hoạch)
      if (isPlannedRepair && originalRepair.Ngay_KH_BD_SC) {
          const dNgayKhBdScGoc = new Date(originalRepair.Ngay_KH_BD_SC);
          if (dNewNgayGioBD.getTime() < dNgayKhBdScGoc.getTime()) {
              throw new Error(`Lỗi R3: Ngày Bắt đầu thực tế (${formatErrorDate(dNewNgayGioBD)}) không thể trước Ngày KH Bắt đầu ban đầu (${formatErrorDateOnly(dNgayKhBdScGoc)}).`);
          }
      }
      updateData.Ngay_Gio_BD = dNewNgayGioBD;
  }
  
  if (newNgayGioHT) {
      const dNewNgayGioHT = new Date(newNgayGioHT);
      const dNewNgayGioBD = newNgayGioBD ? new Date(newNgayGioBD) : ngayGioBDGoc;
      const dNow = new Date();
      
      // R2: Không được trong tương lai
      if (dNewNgayGioHT.getTime() > dNow.getTime()) {
          throw new Error(`Lỗi R2: Ngày Kết thúc (${formatErrorDate(dNewNgayGioHT)}) không được chọn ngày giờ trong tương lai.`);
      }
      
      // R1: Phải sau Ngày BĐ
      if (dNewNgayGioHT.getTime() <= dNewNgayGioBD.getTime()) {
          throw new Error(`Lỗi R1: Ngày Kết thúc (${formatErrorDate(dNewNgayGioHT)}) phải sau Ngày Bắt đầu (${formatErrorDate(dNewNgayGioBD)}).`);
      }
      
      updateData.Ngay_Gio_HT = dNewNgayGioHT;
      updateData.Trang_Thai = 'Hoàn Thành'; // Nếu cập nhật Ngày HT, coi như Hoàn Thành
  } else if (newNgayGioHT === '') {
      // Nếu người dùng xóa Ngày HT
      updateData.Ngay_Gio_HT = '';
      updateData.Trang_Thai = 'Đang Sửa Chữa';
  }
  
  // 3. ÁP DỤNG RÀNG BUỘC NGÀY KẾ HOẠCH (R3, R4)
  if (isPlannedRepair) {
      const allLsGhData = getCombinedDataByRange_(SHEET_NAMES.LS_GH, '2024-01-01', Utilities.formatDate(new Date(), Session.getScriptTimeZone(), "yyyy-MM-dd"), 'Ngay_Gio_Ghi_Nhan');
      const hasExtensions = allLsGhData.some(ls => String(ls.Ma_NK_Ref).trim() === String(maNk).trim());
      
      if (newNgayKhBdSc || newNgayKhKtScBd) {
          // R3: Không cho phép sửa nếu đã có Gia hạn
          if (hasExtensions) {
              throw new Error("Lỗi R3: Không thể sửa Ngày KH Bắt đầu/Kết thúc vì phiếu đã có Lịch sử Gia hạn.");
          }
          
          // R4: Ngay_KH_KT_SC_BD phải sau Ngay_KH_BD_SC
          const dNewNgayKhBdSc = newNgayKhBdSc ? new Date(newNgayKhBdSc) : new Date(originalRepair.Ngay_KH_BD_SC);
          const dNewNgayKhKtScBd = newNgayKhKtScBd ? new Date(newNgayKhKtScBd) : new Date(originalRepair.Ngay_KH_KT_SC_BD);
          
          if (dNewNgayKhKtScBd.getTime() <= dNewNgayKhBdSc.getTime()) {
              throw new Error(`Lỗi R4: Ngày KH Kết thúc (${formatErrorDateOnly(dNewNgayKhKtScBd)}) phải sau Ngày KH Bắt đầu (${formatErrorDateOnly(dNewNgayKhBdSc)}).`);
          }
          // THAY ĐỔI CỐT LÕI 4: Ràng buộc MỚI (Ngày KH BĐ <= Ngày BĐ TT)
          const dNgayGioBD = newNgayGioBD ? new Date(newNgayGioBD) : ngayGioBDGoc;
          if (dNewNgayKhBdSc.getTime() > dNgayGioBD.getTime()) {
              throw new Error(`Lỗi R3: Ngày KH Bắt đầu (${formatErrorDateOnly(dNewNgayKhBdSc)}) không thể sau Ngày Bắt đầu thực tế (${formatErrorDate(dNgayGioBD)}).`);
          }
          
          // THAY ĐỔI CỐT LÕI 1: TÍNH TOÁN LẠI TONG_TG_DU_KIEN_SC (Ràng buộc R4)
          const diffDays = calculateDateDifferenceInDays(dNewNgayKhBdSc, dNewNgayKhKtScBd);
          updateData.Tong_TG_Du_Kien_SC = diffDays;
          
          if (newNgayKhBdSc) updateData.Ngay_KH_BD_SC = dNewNgayKhBdSc;
          if (newNgayKhKtScBd) updateData.Ngay_KH_KT_SC_BD = dNewNgayKhKtScBd;
      }
  }
  
  // 4. Cập nhật Mô tả/Kết quả/Mã HH
  // THAY ĐỔI CỐT LÕI 2: Cập nhật Ket_Qua_SC (Logic hiện tại)
  if (newKetQuaSC !== undefined && newKetQuaSC !== null) {
      updateData.Ket_Qua_SC = String(newKetQuaSC).trim();
  }
  // THAY ĐỔI CỐT LÕI 3: Cập nhật Ma_HH_Ref (Logic hiện tại)
  if (newMaHHRef !== undefined && newMaHHRef !== null && String(newMaHHRef).trim() !== '') {
     updateData.Ma_HH_Ref = String(newMaHHRef).trim();
  }

  const updateResult = updateRowInSheet_(
    targetSheetName,
    'Ma_NK',
    String(maNk).trim(),
    updateData
  );
  if (updateResult.success && (updateData.Trang_Thai === 'Hoàn Thành' || updateData.Trang_Thai === 'Đang Sửa Chữa')) {
      logAuditActionToSheet_('UPDATE', SHEET_NAMES.NK_SC, maNk, `MoTaHH, KetQuaSC, NgayGioBD/HT`);  // THÊM AUDIT LOG: CẬP NHẬT
      Logger.log(`Code.gs: Updated Mo_Ta_HH, Ket_Qua_SC, and Ma_HH_Ref for NK ${maNk}.`);
  } else {
      Logger.log(`Code.gs: Failed to update details for NK ${maNk}: ${updateResult.message}`);
  }
  return updateResult;
}

/**
 * Xóa một bản ghi NK_SC và các bản ghi liên quan (LS_GH, LS_CV_SC) nếu là Kế hoạch.
 * @param {string} maNk Mã Nhật ký Sửa chữa cần xóa.
 * @returns {object} Kết quả thành công/thất bại.
 */
function deleteRepairRecord(maNk, deleteReason = '') {
    requireAuthenticatedSession_([ROLE_MANAGER, ROLE_OPERATOR]);
    try {
        return runSheetWriteTransaction_(function() {
            return deleteRepairRecordTransactional_(maNk, deleteReason);
        });
    } catch (error) {
        return { success: false, message: 'Không xóa dữ liệu vì giao dịch xóa phiếu bị lỗi: ' + error.message };
    }
}

function deleteRepairRecordTransactional_(maNk, deleteReason = '') {
    const maNkTrimmed = String(maNk).trim();
    const userSession = requireAuthenticatedSession_([ROLE_MANAGER, ROLE_OPERATOR]);
    const userRole = userSession.role;
    const userMaNv = String(userSession.maNv || '').trim();
    
    // 1. TÌM BẢN GHI TRONG CẢ SHEET CHÍNH VÀ ARCHIVE
    const result = findRecordInMainAndArchives_(SHEET_NAMES.NK_SC, 'Ma_NK', maNk);
    
    if (!result) {
        return { success: false, message: `Không tìm thấy Nhật ký Sửa chữa: ${maNk}.` };
    }
    const repairRecord = result.record;
    const targetSheetName = result.sheetName;

    const maPt = String(repairRecord.Ma_PT_Ref).trim();
    const loaiSC = String(repairRecord.Loai_SC).trim();
    const PLANNED_REPAIR_TYPES = ["Sửa chữa có kế hoạch", "Kế hoạch từ Chủ động", "Kế hoạch từ Đột xuất"];
    const isPlannedRepair = PLANNED_REPAIR_TYPES.includes(loaiSC);
    const wasRepairing = isNkRepairingStatus_(repairRecord.Trang_Thai); // Kiểm tra trạng thái của phiếu bị xóa

    if (userRole === ROLE_OPERATOR) {
        const allowedOperatorTypes = [
            "Đột xuất (Đang hoạt động)",
            "Chủ động (Không hoạt động)"
        ];
        const creatorMaNv = String(repairRecord.Nguoi_BC_Ref || '').trim();
        const bdDate = parseDateSafe(repairRecord.Ngay_Gio_BD);
        const ageMs = new Date().getTime() - bdDate.getTime();
        const within24h = !isNaN(bdDate.getTime()) && ageMs >= 0 && ageMs <= (24 * 60 * 60 * 1000);
        const trimmedReason = String(deleteReason || '').trim();

        if (!allowedOperatorTypes.includes(loaiSC)) {
            throw new Error(`Phiếu ${maNkTrimmed} không thuộc loại được phép xóa cho người Điều khiển.`);
        }
        if (creatorMaNv !== userMaNv) {
            throw new Error(`Bạn chỉ được xóa phiếu do chính mình tạo.`);
        }
        if (!within24h) {
            throw new Error(`Phiếu ${maNkTrimmed} không thể xóa vì đã quá 24 giờ kể từ khi bắt đầu sửa chữa.`);
        }
        if (!trimmedReason) {
            throw new Error('Vui lòng nhập lý do xóa.');
        }
    }
    
    // 2. XỬ LÝ CASCADING DELETE (CHỈ CHO KẾ HOẠCH)
    if (isPlannedRepair) {
        Logger.log(`Code.gs: Xóa phiếu Kế hoạch ${maNk}. Tiến hành xóa ràng buộc...`);
        
        // Xóa LS_GH liên quan
        const lsGhData = getSheetDataOptimized_(SHEET_NAMES.LS_GH);
        const lsGhToDelete = lsGhData.filter(ls => String(ls.Ma_NK_Ref).trim() === maNkTrimmed);
        lsGhToDelete.forEach(ls => {
            const childDeleteResult = deleteRowFromSheet_(SHEET_NAMES.LS_GH, 'Ma_LSGH', String(ls.Ma_LSGH).trim());
            if (!childDeleteResult.success) throw new Error(`Không xóa được gia hạn ${String(ls.Ma_LSGH).trim()}.`);
        });
        Logger.log(`Code.gs: Đã xóa ${lsGhToDelete.length} bản ghi LS_GH liên quan.`);

        // Xóa LS_CV_SC liên quan
        const lsCvScData = getSheetDataOptimized_(SHEET_NAMES.LS_CV_SC);
        const lsCvScToDelete = lsCvScData.filter(lscv => String(lscv.Ma_NK_Ref).trim() === maNkTrimmed);
        lsCvScToDelete.forEach(lscv => {
            const childDeleteResult = deleteRowFromSheet_(SHEET_NAMES.LS_CV_SC, 'Ma_LS_CV', String(lscv.Ma_LS_CV).trim());
            if (!childDeleteResult.success) throw new Error(`Không xóa được công việc sửa chữa ${String(lscv.Ma_LS_CV).trim()}.`);
        });
        Logger.log(`Code.gs: Đã xóa ${lsCvScToDelete.length} bản ghi LS_CV_SC liên quan.`);
    }
    
    // 3. XÓA BẢN GHI NK_SC CHÍNH (Từ đúng sheet)
    const deleteResult = deleteRowFromSheet_(targetSheetName, 'Ma_NK', maNkTrimmed);
    
    if (deleteResult.success) {
        const auditDetails = [
            `Loai_SC: ${loaiSC}`,
            `Vai_Tro_Xoa: ${userRole}`
        ];
        if (String(deleteReason || '').trim()) {
            auditDetails.push(`Ly_Do_Xoa: ${String(deleteReason).trim()}`);
        }
        logAuditActionToSheet_('DELETE', SHEET_NAMES.NK_SC, maNkTrimmed, auditDetails.join(', ')); // THÊM AUDIT LOG: XÓA
        Logger.log(`Code.gs: Đã xóa thành công NK: ${maNk} (${loaiSC}).`);
        
        // THAY ĐỔI CỐT LÕI 1: CẬP NHẬT TRẠNG THÁI DM_PT
        if (wasRepairing) {
            const remainingActiveRepairs = typeof getOpenRepairsForPt_ === 'function'
                ? getOpenRepairsForPt_(maPt, getCachedSheetData_(SHEET_NAMES.NK_SC), new Set([maNkTrimmed]))
                : getCachedSheetData_(SHEET_NAMES.NK_SC)
                    .filter(nk => String(nk.Ma_PT_Ref).trim() === maPt && String(nk.Ma_NK).trim() !== maNkTrimmed && isRepairRecordOpen_(nk));

            if (remainingActiveRepairs.length === 0) {
                // Không còn phiếu nào đang sửa chữa -> Khôi phục trạng thái
                const dmPtData = getSheetDataOptimized_(SHEET_NAMES.DM_PT);
                const phuongTien = dmPtData.find(pt => String(pt.Ma_PT).trim() === maPt);
                
                if (phuongTien) {
                    const previousTrangThai = String(phuongTien.Trang_thai_Truoc_SC).trim();
                    
                    const dmPtResult = updateRowInSheet_(
                        SHEET_NAMES.DM_PT,
                        'Ma_PT',
                        maPt,
                        {
                            Trang_thai: previousTrangThai || 'Hoạt động', // Khôi phục trạng thái cũ
                            Trang_thai_Truoc_SC: '' // Xóa trạng thái cũ đã lưu
                        }
                    );
                    if (!dmPtResult.success) throw new Error(`Không khôi phục được trạng thái phương tiện ${maPt} trong DM_PT.`);
                    Logger.log(`Code.gs: Khôi phục trạng thái DM_PT ${maPt} về '${previousTrangThai || 'Hoạt động'}'.`);
                }
            } else {
                 Logger.log(`Code.gs: PT ${maPt} vẫn còn ${remainingActiveRepairs.length} phiếu đang sửa chữa. Không khôi phục trạng thái.`);
            }
        }
        
        return { success: true, message: ` Đã xóa thành công Nhật ký Sửa chữa: ${maNk} (${loaiSC}).` };
    } else {
        Logger.log(`Code.gs: Xóa NK ${maNk} thất bại: ${deleteResult.message}`);
        throw new Error(`Không xóa được phiếu ${maNkTrimmed}: ${deleteResult.message}`);
    }
}
// ====================================================================
// THÊM: HÀM CHỨC NĂNG SỬA NHANH (QUICK EDIT)
// ====================================================================
/**
 * Lấy chi tiết phiếu sửa chữa theo Mã NK để Sửa nhanh (Quick Edit).
 * @param {string} maNk Mã Nhật ký Sửa chữa.
 * @returns {object} Chi tiết phiếu sửa chữa.
 */

function getRepairDetailsForQuickEditByMaNk(maNk, maPtExpected) {
    const userSession = getCurrentUserSession();
    if (!userSession.isLoggedIn || userSession.role !== ROLE_OPERATOR) {
        throw new Error("Bạn không có quyền truy cập chức năng này.");
    }
    const canonicalMaNk = (value) => String(value || '')
      .replace(/[\u00A0\s]/g, '')
      .replace(/[\u2010\u2011\u2012\u2013\u2014\u2212]/g, '-')
      .trim()
      .toUpperCase();
    const maNkTrimmed = String(maNk).trim();
    const maNkCanonical = canonicalMaNk(maNkTrimmed);
    const maPtExpectedTrimmed = String(maPtExpected || '').trim();
    Logger.log(`MONITOR_QUICK_EDIT_LOOKUP: maNkRaw="${maNk}" | maNkTrimmed="${maNkTrimmed}" | maPtExpected="${maPtExpectedTrimmed}" | role="${userSession.role}" | maNv="${userSession.maNv}"`);
    const now = new Date(); // Lấy thời điểm hiện tại
    const TWENTY_FOUR_HOURS_MS = 24 * 60 * 60 * 1000; // 24 giờ tính bằng milliseconds

    const originalNkScData = getSheetDataOptimized_(SHEET_NAMES.NK_SC);
    
    // 1. Tìm phiếu sửa chữa theo Mã NK
    let repair = null;
    let rowIndex = -1; 
    
    const candidateIndexes = [];
    for (let i = 0; i < originalNkScData.length; i++) {
      const nk = originalNkScData[i];
      if (canonicalMaNk(nk.Ma_NK) === maNkCanonical) candidateIndexes.push(i);
    }
    Logger.log(`MONITOR_QUICK_EDIT_LOOKUP_CANDIDATES: maNk="${maNkTrimmed}" | count=${candidateIndexes.length}`);

    let originalIndex = -1;
    if (candidateIndexes.length === 1) {
      originalIndex = candidateIndexes[0];
    } else if (candidateIndexes.length > 1) {
      if (maPtExpectedTrimmed) {
        originalIndex = candidateIndexes.find(i => String(originalNkScData[i].Ma_PT_Ref || '').trim() === maPtExpectedTrimmed);
      }
      if (originalIndex === -1) {
        originalIndex = candidateIndexes
          .slice()
          .sort((a, b) => {
            const da = parseDateSafe(originalNkScData[a].Ngay_Gio_BD);
            const db = parseDateSafe(originalNkScData[b].Ngay_Gio_BD);
            return db.getTime() - da.getTime();
          })[0];
      }
    }
    
    if (originalIndex !== -1) {
        repair = originalNkScData[originalIndex];
        rowIndex = originalIndex + 4; // +4 vì dữ liệu bắt đầu từ hàng 4
    }

    // Fallback chống lệch cache: đọc trực tiếp sheet NK_SC nếu chưa tìm thấy.
    if (!repair || rowIndex === -1) {
        const ss = SpreadsheetApp.openById(SPREADSHEET_ID);
        const nkSheet = ss.getSheetByName(SHEET_NAMES.NK_SC);
        if (nkSheet && nkSheet.getLastRow() >= 4) {
            const headers = getSheetHeaders_(SHEET_NAMES.NK_SC).map(h => String(h).trim());
            const rows = nkSheet.getRange(4, 1, nkSheet.getLastRow() - 3, nkSheet.getLastColumn()).getValues();
            const maNkCol = headers.indexOf('Ma_NK');
            if (maNkCol !== -1) {
                const fallbackIndexes = [];
                for (let i = 0; i < rows.length; i++) {
                  if (canonicalMaNk(rows[i][maNkCol]) === maNkCanonical) fallbackIndexes.push(i);
                }
                let fallbackIndex = -1;
                if (fallbackIndexes.length === 1) {
                  fallbackIndex = fallbackIndexes[0];
                } else if (fallbackIndexes.length > 1) {
                  const maPtCol = headers.indexOf('Ma_PT_Ref');
                  if (maPtCol !== -1 && maPtExpectedTrimmed) {
                    fallbackIndex = fallbackIndexes.find(i => String(rows[i][maPtCol] || '').trim() === maPtExpectedTrimmed);
                  }
                  if (fallbackIndex === -1) fallbackIndex = fallbackIndexes[fallbackIndexes.length - 1];
                }
                if (fallbackIndex !== -1) {
                    const found = rows[fallbackIndex];
                    const obj = {};
                    headers.forEach((h, i) => { obj[h] = found[i]; });
                    repair = obj;
                    rowIndex = fallbackIndex + 4;
                    Logger.log(`MONITOR_QUICK_EDIT_LOOKUP_FALLBACK_HIT: maNk="${maNkTrimmed}" | rowIndex=${rowIndex}`);
                }
            }
        }
    }

    if (!repair || rowIndex === -1) {
        Logger.log(`MONITOR_QUICK_EDIT_LOOKUP_MISS: maNk="${maNkTrimmed}" | canonical="${maNkCanonical}" | totalRows=${originalNkScData.length}`);
        throw new Error(`Không tìm thấy Nhật ký Sửa chữa với Mã NK: ${maNk}.`);
    }
    
    const nkLoaiSC = String(repair.Loai_SC).trim();
    // FIX L7: Chặn TẤT CẢ các loại Kế hoạch (không chỉ 'Sửa chữa có kế hoạch')
    const PLANNED_TYPES_NO_QUICK_EDIT = ['Sửa chữa có kế hoạch', 'Kế hoạch từ Chủ động', 'Kế hoạch từ Đột xuất'];
    if (PLANNED_TYPES_NO_QUICK_EDIT.includes(nkLoaiSC)) {
        throw new Error(`Phiếu ${maNk} thuộc loại Kế hoạch (${nkLoaiSC}) và không thể sửa nhanh. Chỉ áp dụng cho loại Đột xuất và Chủ động.`);
    }
    
    const bdDate = parseDateSafe(repair.Ngay_Gio_BD);
    const statusToken = normalizeStatusToken_(repair.Trang_Thai);
    const isRepairingStatus = statusToken === 'dangsuachua';
    const isCompletedStatus = statusToken === 'hoanthanh';
    // htDate vẫn giữ để dùng trong modal hiển thị, nhưng KHÔNG dùng để kiểm tra 24h
    const htDate = repair.Ngay_Gio_HT ? parseDateSafe(repair.Ngay_Gio_HT) : null;
    if (isNaN(bdDate.getTime())) {
        Logger.log(`MONITOR_QUICK_EDIT_LOOKUP_INVALID_BD: maNk="${maNkTrimmed}" | rawBD="${repair.Ngay_Gio_BD}" | status="${repair.Trang_Thai}"`);
        throw new Error(`Phiếu ${maNkTrimmed} không hợp lệ: không đọc được Ngày bắt đầu.`);
    }
    if (!isRepairingStatus && !isCompletedStatus) {
        Logger.log(`MONITOR_QUICK_EDIT_LOOKUP_INVALID_STATUS: maNk="${maNkTrimmed}" | rawStatus="${repair.Trang_Thai}" | token="${statusToken}"`);
        throw new Error(`Phiếu ${maNkTrimmed} không thể sửa nhanh do trạng thái hiện tại không hợp lệ: ${repair.Trang_Thai}.`);
    }
    
    // 2. Kiểm tra Ràng buộc Thời gian (Trong vòng 24 giờ)
    const bdAgeMs = now.getTime() - bdDate.getTime();
    
    // Điều kiện 1: Đang Sửa Chữa VÀ (Thời điểm hiện tại - Ngày BĐ) <= 24 giờ
    const isRepairingAndRecent = isRepairingStatus && 
                                 !isNaN(bdDate.getTime()) &&
                                 bdAgeMs >= 0 &&
                                 bdAgeMs <= TWENTY_FOUR_HOURS_MS;
    
    // FIX L5: Hoàn Thành — kiểm tra (now - bdDate) <= 24 giờ theo yêu cầu
    // "không quá 24 giờ kể từ ngày giờ BẮT ĐẦU sửa chữa" (không phải ngày HT)
    const isCompletedAndRecent = isCompletedStatus && 
                                 !isNaN(bdDate.getTime()) &&
                                 bdAgeMs >= 0 &&
                                 bdAgeMs <= TWENTY_FOUR_HOURS_MS;
    
    if (!isRepairingAndRecent && !isCompletedAndRecent) {
        Logger.log(`MONITOR_QUICK_EDIT_LOOKUP_DENY_24H: maNk="${maNkTrimmed}" | now="${now.toISOString()}" | bdDate="${bdDate.toISOString()}" | status="${repair.Trang_Thai}" | token="${statusToken}" | bdAgeHours=${Math.round((bdAgeMs / 3600000) * 100) / 100}`);
        throw new Error(`Phiếu sửa chữa ${maNk} không thể sửa nhanh vì đã quá 24 giờ kể từ khi Bắt đầu sửa chữa.`);
    }
    
    // Lấy tên PT
    const maPtTrimmed = String(repair.Ma_PT_Ref).trim();
    const dmPtData = getCachedSheetData_(SHEET_NAMES.DM_PT);
    const phuongTien = dmPtData.find(pt => String(pt.Ma_PT).trim() === maPtTrimmed);
    const tenPt = phuongTien ? String(phuongTien.Ten_PT).trim() : maPtTrimmed;
    const serializeDateForClient = (val) => {
      const d = parseDateSafe(val);
      return isNaN(d.getTime()) ? '' : d.getTime();
    };

    return {
        maNk: String(repair.Ma_NK).trim(),
        maPt: maPtTrimmed,
        tenPt: tenPt,
        loaiSc: nkLoaiSC,
        moTaHh: String(repair.Mo_Ta_HH).trim(),
        trangThai: String(repair.Trang_Thai).trim(),
        ngayGioBD: serializeDateForClient(repair.Ngay_Gio_BD),
        ngayGioHT: repair.Ngay_Gio_HT ? serializeDateForClient(repair.Ngay_Gio_HT) : '',
        ketQuaSc: String(repair.Ket_Qua_SC).trim(),
        maHhRef: String(repair.Ma_HH_Ref).trim(), 
        sheetRowNumber: rowIndex,
        isDeletableByOperator: true
    };
}

/**
 * Xử lý việc cập nhật nhanh phiếu sửa chữa từ người điều khiển.
 * @param {object} updateData Dữ liệu cập nhật từ Modal.
 * @returns {object} Kết quả thành công/thất bại.
 */

function submitQuickEdit(updateData) {
  requireAuthenticatedSession_([ROLE_OPERATOR]);
  try {
    return runSheetWriteTransaction_(function() {
      return submitQuickEditTransactional_(updateData);
    });
  } catch (error) {
    return { success: false, message: 'Không ghi dữ liệu vì giao dịch cập nhật nhanh bị lỗi: ' + error.message };
  }
}

function submitQuickEditTransactional_(updateData) {
    const userSession = getCurrentUserSession();
    if (!userSession.isLoggedIn || userSession.role !== ROLE_OPERATOR) {
        throw new Error("Bạn không có quyền thực hiện chức năng này.");
    }
    
    const maNk = String(updateData.maNk).trim();
    const maPt = String(updateData.maPt).trim();
    const rowNum = updateData.sheetRowNumber;
    const now = new Date();
    const TWENTY_FOUR_HOURS_MS = 24 * 60 * 60 * 1000;
    
    // 1. Kiểm tra lại Ràng buộc Thời gian (An toàn Server-side)
    const ss = SpreadsheetApp.openById(SPREADSHEET_ID);
    const nkScSheet = ss.getSheetByName(SHEET_NAMES.NK_SC);
    const headers = getSheetHeaders_(SHEET_NAMES.NK_SC);
    const bdColIndex = headers.indexOf('Ngay_Gio_BD') + 1;
    const htColIndex = headers.indexOf('Ngay_Gio_HT') + 1;
    const statusColIndex = headers.indexOf('Trang_Thai') + 1;
    
    if (rowNum < 4) throw new Error("Lỗi: Số hàng không hợp lệ.");
    
    const bdValue = nkScSheet.getRange(rowNum, bdColIndex).getValue();
    const htValue = nkScSheet.getRange(rowNum, htColIndex).getValue();
    const statusValue = String(nkScSheet.getRange(rowNum, statusColIndex).getValue()).trim();
    
    const bdDate = parseDateSafe(bdValue);
    const htDate = htValue ? parseDateSafe(htValue) : null;
    
    // Điều kiện 1: Đang Sửa Chữa VÀ (Thời điểm hiện tại - Ngày BĐ) <= 24 giờ
    const bdAgeMs = now.getTime() - bdDate.getTime();
    const isRepairingAndRecent = isNkRepairingStatus_(statusValue) && 
                                 !isNaN(bdDate.getTime()) &&
                                 bdAgeMs >= 0 &&
                                 bdAgeMs <= TWENTY_FOUR_HOURS_MS;
    
    // Điều kiện 2: Hoàn Thành VÀ (Thời điểm hiện tại - Ngày HT) <= 24 giờ
    // FIX L6: Hoàn Thành — kiểm tra (now - bdDate) <= 24 giờ theo yêu cầu
    // "không quá 24 giờ kể từ ngày giờ BẮT ĐẦU sửa chữa" (không phải ngày HT)
    const isCompletedAndRecent = isNkCompletedStatus_(statusValue) && 
                                 !isNaN(bdDate.getTime()) &&
                                 bdAgeMs >= 0 &&
                                 bdAgeMs <= TWENTY_FOUR_HOURS_MS;
    
    if (!isRepairingAndRecent && !isCompletedAndRecent) {
        throw new Error(`Phiếu sửa chữa ${maNk} không thể cập nhật vì đã quá 24 giờ kể từ khi Bắt đầu sửa chữa.`);
    }

    // 2. Chuẩn bị dữ liệu cập nhật
    const updateFields = {
        Ma_HH_Ref: String(updateData.maHHRef).trim(),
        Mo_Ta_HH: String(updateData.moTaHH).trim(),
        Ngay_Gio_BD: new Date(updateData.ngayGioBD),
        Trang_Thai: String(updateData.trangThai).trim()
    };
    
    // Cập nhật Ngày KT và Kết quả SC nếu có
    if (isNkCompletedStatus_(updateData.trangThai)) {
        updateFields.Ngay_Gio_HT = new Date(updateData.ngayGioHT);
        updateFields.Ket_Qua_SC = String(updateData.ketQuaSC).trim();
    } else {
        // Đảm bảo xóa nếu người dùng cố gắng xóa (chỉ áp dụng cho Quản lý, nhưng an toàn)
        updateFields.Ngay_Gio_HT = ''; 
        updateFields.Ket_Qua_SC = '';
    }

    // Đối chiếu lại Ma_NK tại đúng dòng trước khi ghi để tránh cập nhật nhầm
    // nếu sheet đã bị chèn/xóa dòng sau lúc người dùng mở modal.
    const updateResult = updateRowByNumberChecked_(SHEET_NAMES.NK_SC, rowNum, 'Ma_NK', maNk, updateFields);

    if (!updateResult.success) return updateResult;

    if (updateResult.success) {
        Logger.log(`Code.gs: Quick Edit successful for NK ${maNk}. New Status: ${updateFields.Trang_Thai}`);

        // 4. Xử lý cập nhật trạng thái DM_PT (Chỉ khi chuyển sang Hoàn Thành)
        if (isNkCompletedStatus_(updateFields.Trang_Thai)) {
            // Kiểm tra xem PT này còn sửa chữa nào đang "Đang Sửa Chữa" không
            const activeRepairsForThisPt = typeof getOpenRepairsForPt_ === 'function'
                ? getOpenRepairsForPt_(maPt, getCachedSheetData_(SHEET_NAMES.NK_SC), new Set([maNk]))
                : getCachedSheetData_(SHEET_NAMES.NK_SC)
                    .filter(nk => String(nk.Ma_PT_Ref).trim() === maPt && String(nk.Ma_NK).trim() !== maNk && isRepairRecordOpen_(nk));

            if (activeRepairsForThisPt.length === 0) {
                // Không còn sửa chữa nào đang hoạt động -> Khôi phục trạng thái
                const dmPtData = getSheetDataOptimized_(SHEET_NAMES.DM_PT);
                const phuongTien = dmPtData.find(pt => String(pt.Ma_PT).trim() === maPt);

                if (phuongTien) {
                    const previousTrangThai = String(phuongTien.Trang_thai_Truoc_SC).trim();
                    const dmPtResult = updateRowInSheet_(
                        SHEET_NAMES.DM_PT,
                        'Ma_PT',
                        maPt,
                        {
                            Trang_thai: previousTrangThai || 'Hoạt động',
                            Trang_thai_Truoc_SC: ''
                        }
                    );
                    if (!dmPtResult.success) throw new Error(`Không khôi phục được trạng thái phương tiện ${maPt} trong DM_PT.`);
                    Logger.log(`Code.gs: Restored DM_PT status for '${maPt}' to '${previousTrangThai || 'Hoạt động'}'.`);
                }
            }
        }
    }
    return { success: updateResult.success, message: ` Đã cập nhật nhanh phiếu  ${maNk} thành công.` };
}
/**
 * Thực hiện chuyển đổi phiếu ĐX/CĐ sang Kế hoạch (KX/KC)
 */

function convertRepairToPlanned(maNkGoc, ngayChuyenDoi, ngayKTMoi, lyDo) {
    requireManagerSession_();
    try {
        return runSheetWriteTransaction_(function() {
            return convertRepairToPlannedTransactional_(maNkGoc, ngayChuyenDoi, ngayKTMoi, lyDo);
        });
    } catch (error) {
        return { success: false, message: 'Không ghi dữ liệu vì giao dịch chuyển đổi phiếu bị lỗi: ' + error.message };
    }
}

function convertRepairToPlannedTransactional_(maNkGoc, ngayChuyenDoi, ngayKTMoi, lyDo) {
    const userSession = getCurrentUserSession();
    if (!userSession.isLoggedIn || userSession.role !== ROLE_MANAGER) {
        throw new Error("Bạn không có quyền thực hiện chức năng này.");
    }
    
    const maNkGocTrimmed = String(maNkGoc).trim();
    const nkScData = getSheetDataOptimized_(SHEET_NAMES.NK_SC);
    const originalRepair = nkScData.find(nk => String(nk.Ma_NK).trim() === maNkGocTrimmed);

    if (!originalRepair) {
        throw new Error(`Không tìm thấy phiếu gốc với Mã NK: ${maNkGoc}.`);
    }
    
    const loaiSCGoc = String(originalRepair.Loai_SC).trim();
    if (loaiSCGoc === 'Sửa chữa có kế hoạch' || loaiSCGoc.startsWith('Kế hoạch từ')) {
        throw new Error(`Phiếu ${maNkGoc} đã là phiếu Kế hoạch hoặc đã được chuyển đổi.`);
    }
    
    const newLoaiSC = loaiSCGoc.includes('Đột xuất') ? 'Kế hoạch từ Đột xuất' : 'Kế hoạch từ Chủ động';
    const newMaNK = generateMaNK(newLoaiSC); // Sinh mã KC/KX
     const ngayChuyenDoiDate = new Date(ngayChuyenDoi);
    
    // 1. Cập nhật Phiếu Gốc (Đóng phiếu gốc tại thời điểm chuyển đổi)
    const updateOriginalResult = updateRowInSheet_(
        SHEET_NAMES.NK_SC,
        'Ma_NK',
        maNkGocTrimmed,
        {
            Ngay_Gio_HT: ngayChuyenDoiDate, // SỬ DỤNG ngayChuyenDoiDate
            Ket_Qua_SC: `Đã chuyển đổi sang ${newMaNK}. Lý do: ${lyDo}`,
            Trang_Thai: 'Đã chuyển đổi'
        }
    );
    
    if (!updateOriginalResult.success) {
        throw new Error(`Lỗi khi cập nhật phiếu gốc ${maNkGoc}.`);
    }

    // 2. Tạo Phiếu Mới (Phiếu Kế hoạch Chuyển đổi)
    const rowToAdd = {
        Ma_NK: newMaNK,
        Ma_PT_Ref: originalRepair.Ma_PT_Ref,
        Nguoi_BC_Ref: userSession.maNv, // Người quản lý thực hiện chuyển đổi
        Loai_SC: newLoaiSC,
        Ngay_Gio_BD: ngayChuyenDoiDate, // Bắt đầu phiếu mới từ thời điểm chuyển đổi
        Ngay_KH_BD_SC: ngayChuyenDoiDate,
        Ngay_KH_KT_SC_BD: new Date(ngayKTMoi), 
        Ma_HH_Ref: originalRepair.Ma_HH_Ref, 
        Mo_Ta_HH: originalRepair.Mo_Ta_HH,
        Trang_Thai: 'Đang Sửa Chữa',
        Ma_NK_Goc_Ref: maNkGocTrimmed // Liên kết với phiếu gốc
    };
    
    appendRowToSheet_(SHEET_NAMES.NK_SC, rowToAdd);
    
    // 3. Cập nhật trạng thái DM_PT (Không cần thiết vì trạng thái vẫn là 'Đang sửa chữa' hoặc 'Hư hỏng')
    
    return { success: true, message: `Đã chuyển đổi thành công: Phiếu gốc ${maNkGoc} -> Phiếu Kế hoạch ${newMaNK}.` };
}
/**
 * Lấy danh sách các phiếu ĐX/CĐ đang sửa chữa và đã vượt ngưỡng chuyển đổi.
 */

function getConvertibleRepairs() {
    const userSession = getCurrentUserSession();
    if (!userSession.isLoggedIn || userSession.role !== ROLE_MANAGER) {
        throw new Error("Bạn không có quyền truy cập cài đặt này.");
    }
    
    const THRESHOLD_HOURS = getConversionThreshold(); // Lấy giá trị ngưỡng cài đặt
    const versionToken = (typeof getSheetVersionToken_ === 'function')
      ? getSheetVersionToken_([SHEET_NAMES.NK_SC])
      : '0';
    const cacheDigestInput = `convertible|${THRESHOLD_HOURS}|${versionToken}`;
    const cacheSuffix = (typeof digestToHex_ === 'function')
      ? digestToHex_(cacheDigestInput)
      : cacheDigestInput;
    const cacheKey = `convertible_repairs_${cacheSuffix}`;
    if (EXEC_DATA_CACHE[cacheKey]) {
      return EXEC_DATA_CACHE[cacheKey];
    }
    try {
      const cachedRaw = CacheService.getScriptCache().get(cacheKey);
      if (cachedRaw) {
        const parsed = JSON.parse(cachedRaw);
        EXEC_DATA_CACHE[cacheKey] = parsed;
        return parsed;
      }
    } catch (cacheReadErr) {}

    const THRESHOLD_MS = THRESHOLD_HOURS * 36e5;
    const now = new Date().getTime();
    
    const allNkScData = getCachedSheetData_(SHEET_NAMES.NK_SC);
    
    const convertibleRepairs = allNkScData.filter(nk => {
        const loaiSC = String(nk.Loai_SC).trim();
         // FIX: toLowerCase() - nhất quán với getPlannedActiveRepairsForDailyLog (line ~1890)
        // Một số bản ghi trong sheet có thể lưu 'Đang sửa chữa' (chữ thường) thay vì 'Đang Sửa Chữa'
        const trangThai = String(nk.Trang_Thai || '').trim().toLowerCase();
        // FIX QUAN TRỌNG: dùng parseDateSafe thay vì new Date().
        // Ngày ghi vào sheet qua appendRowToSheet được format là "dd/MM/yyyy HH:mm:ss" (chuỗi).
        // new Date("03/03/2026 08:00:00") trả về Invalid Date trong GAS → isOverThreshold = false → lọc mất phiếu.
        // parseDateSafe() xử lý đúng cả Date object lẫn chuỗi dd/MM/yyyy (giống cách Dashboard làm).
        const bdTime = parseDateSafe(nk.Ngay_Gio_BD).getTime();
        
        const isRelevantType = (loaiSC === 'Đột xuất (Đang hoạt động)' || loaiSC === 'Chủ động (Không hoạt động)');
        const isRepairing = isNkRepairingStatus_(trangThai);
        const isOverThreshold = !isNaN(bdTime) && (now - bdTime) > THRESHOLD_MS;
        
        return isRelevantType && isRepairing && isOverThreshold;
    }).map(nk => {
        const bdDate = parseDateSafe(nk.Ngay_Gio_BD); // dùng parseDateSafe nhất quán
        return {
            maNk: String(nk.Ma_NK).trim(),
            maPt: String(nk.Ma_PT_Ref).trim(),
            loaiSc: String(nk.Loai_SC).trim(),
            ngayGioBD: Utilities.formatDate(bdDate, Session.getScriptTimeZone(), 'dd/MM/yyyy HH:mm'),
            maHh: String(nk.Ma_HH_Ref).trim(),
            moTaHh: String(nk.Mo_Ta_HH).trim(),
            elapsedHours: ((now - bdDate.getTime()) / 36e5).toFixed(2)
        };
    });
    
    EXEC_DATA_CACHE[cacheKey] = convertibleRepairs;
    try {
      CacheService.getScriptCache().put(cacheKey, JSON.stringify(convertibleRepairs), 120);
    } catch (cacheWriteErr) {}
    return convertibleRepairs;
}

function getConvertibleRepairPageData() {
    requireManagerSession_();
    const threshold = getConversionThreshold();
    const rows = getConvertibleRepairs();
    return {
        threshold: threshold,
        rows: rows
    };
}

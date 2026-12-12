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

const ACTIVE_REPAIR_CACHE_PREFIX_ = 'active_repair_rows_v1_';
const ACTIVE_REPAIR_CACHE_TTL_SECONDS_ = 21600;

function getActiveRepairCacheKey_() {
  const versionToken = getSheetVersionToken_([SHEET_NAMES.NK_SC]);
  const normalizedToken = String(versionToken || '0').replace(/[^A-Za-z0-9_-]/g, '_');
  return ACTIVE_REPAIR_CACHE_PREFIX_ + normalizedToken;
}

/** Chỉ đọc cache hiện có; không quét sheet khi cache lạnh. */
function peekActiveRepairRowsCache_() {
  const cacheKey = getActiveRepairCacheKey_();
  if (EXEC_DATA_CACHE[cacheKey]) {
    EXEC_DATA_CACHE.__ACTIVE_REPAIR_CACHE_SOURCE__ = 'exec';
    return EXEC_DATA_CACHE[cacheKey];
  }
  try {
    const cached = CacheService.getScriptCache().get(cacheKey);
    if (!cached) return null;
    const parsed = JSON.parse(cached);
    EXEC_DATA_CACHE[cacheKey] = parsed;
    EXEC_DATA_CACHE.__ACTIVE_REPAIR_CACHE_SOURCE__ = 'service';
    return parsed;
  } catch (e) {
    return null;
  }
}

/** Ghi lại cache phiếu đang mở theo phiên bản NK_SC mới nhất sau giao dịch app. */
function storeActiveRepairRowsCache_(rows) {
  const cacheKey = getActiveRepairCacheKey_();
  const serialized = JSON.stringify(Array.isArray(rows) ? rows : []);
  const normalizedRows = JSON.parse(serialized);
  EXEC_DATA_CACHE[cacheKey] = normalizedRows;
  EXEC_DATA_CACHE.__ACTIVE_REPAIR_CACHE_SOURCE__ = 'write';
  try {
    CacheService.getScriptCache().put(cacheKey, serialized, ACTIVE_REPAIR_CACHE_TTL_SECONDS_);
    return true;
  } catch (e) {
    safeLog('Không thể cập nhật cache phiếu sửa chữa đang mở: ' + e.message);
    return false;
  }
}

function formatRepairDateTimeForClient_(value) {
  if (!value) return '';
  const parsed = value instanceof Date ? value : new Date(value);
  if (isNaN(parsed.getTime())) return String(value || '');
  return Utilities.formatDate(parsed, Session.getScriptTimeZone(), "yyyy-MM-dd'T'HH:mm:ss");
}

/**
 * Cache nhỏ chỉ chứa các phiếu đang mở và số dòng thật trong NK_SC.
 * Khóa gắn với phiên bản sheet nên mọi thay đổi qua app tự tạo cache mới.
 */
function getActiveRepairRowsCached_() {
  const cachedRows = peekActiveRepairRowsCache_();
  if (cachedRows) return cachedRows;

  const snapshot=EXEC_DATA_CACHE[SHEET_NAMES.NK_SC];
  let activeRows;
  if(!Array.isArray(snapshot)&&typeof getActiveRepairRowsFreshForWrite_==='function'&&typeof getSS_==='function'){
    activeRows=getActiveRepairRowsFreshForWrite_();
  }else{
    activeRows=[];
    (Array.isArray(snapshot)?snapshot:getSheetDataOptimized_(SHEET_NAMES.NK_SC)||[]).forEach(function(row,index){
      if(isRepairRecordOpen_(row))activeRows.push(Object.assign({},row,{__rowNumber:index+4}));
    });
  }
  EXEC_DATA_CACHE.__ACTIVE_REPAIR_CACHE_SOURCE__ = 'sheet';
  storeActiveRepairRowsCache_(activeRows);
  EXEC_DATA_CACHE.__ACTIVE_REPAIR_CACHE_SOURCE__ = 'sheet';
  return activeRows;
}

/**
 * Đọc trực tiếp các phiếu đang mở trong giao dịch ghi.
 * Không dùng cache vì một yêu cầu khác có thể đã kết thúc phiếu trong lúc
 * yêu cầu hiện tại chờ ScriptLock.
 */
function getActiveRepairRowsFreshForWrite_() {
  const invoke=()=>getActiveRepairRowsFreshForWrite_MeasuredImpl_();
  return typeof operationPerformanceStage_==='function'?operationPerformanceStage_("freshScReadMs",invoke):invoke();
}

function getActiveRepairRowsFreshForWrite_MeasuredImpl_() {
  const sheet = getSS_().getSheetByName(SHEET_NAMES.NK_SC);
  if (!sheet) return [];
  const lastRow = sheet.getLastRow();
  if(lastRow<=3)return [];
  const lastCol = sheet.getLastColumn();
  const headers = sheet.getRange(3, 1, 1, lastCol).getValues()[0].map(value => String(value || '').trim());
  const values = sheet.getRange(4, 1, lastRow - 3, lastCol).getValues();
  const endIndex=headers.indexOf('Ngay_Gio_HT'),statusIndex=headers.indexOf('Trang_Thai'),active=[];
  values.forEach(function(row,index) {
    // Giữ predicate cũ: còn mở nếu thiếu ngày HT HOẶC trạng thái đang SC.
    if (!isRepairRecordOpen_({Ngay_Gio_HT:row[endIndex],Trang_Thai:row[statusIndex]})) return;
    const item={__rowNumber:index+4};
    headers.forEach(function(header,columnIndex) { item[header]=row[columnIndex]==null?'':row[columnIndex]; });
    active.push(item);
  });
  return active;
}

function repairAssertPtAccess_(session, maPt) {
  const normalizedMaPt = String(maPt || '').trim();
  if (!normalizedMaPt) throw new Error('Mã Phương tiện không hợp lệ.');
  if (String(session.role || '').trim() === ROLE_MANAGER) return true;
  const assigned = getAssignedMaPtsForUser_(session.maNv, true, session.tempMaPt || '');
  if (!assigned.has(normalizedMaPt)) {
    throw new Error(`Bạn không được phân công phương tiện ${normalizedMaPt}. Vui lòng tải lại màn hình.`);
  }
  return true;
}

function buildStartRepairEquipmentStates_(dmPtRows, nkRows) {
  const openPtSet = new Set(
    (nkRows || []).filter(isRepairRecordOpen_)
      .map(nk => String(nk.Ma_PT_Ref || '').trim())
      .filter(Boolean)
  );
  const states = {};
  (dmPtRows || []).forEach(pt => {
    const maPt = String(pt.Ma_PT || '').trim();
    if (!maPt) return;
    states[maPt] = isPtRepairingStatus_(pt.Trang_thai) || openPtSet.has(maPt) ? 'repairing' : 'active';
  });
  return states;
}

function reconcileActiveRepairRowsForStart_(dmPtRows, cachedActiveRows) {
  const dmRepairing = new Set((dmPtRows || [])
    .filter(pt => isPtRepairingStatus_(pt.Trang_thai))
    .map(pt => String(pt.Ma_PT || '').trim())
    .filter(Boolean));
  const cachedRepairing = new Set((cachedActiveRows || [])
    .filter(isRepairRecordOpen_)
    .map(row => String(row.Ma_PT_Ref || '').trim())
    .filter(Boolean));
  const mismatch = Array.from(dmRepairing).some(code => !cachedRepairing.has(code))
    || Array.from(cachedRepairing).some(code => !dmRepairing.has(code));
  if (!mismatch) return cachedActiveRows || [];

  // Cache lạnh vừa đọc NK_SC trong chính yêu cầu này: dùng kết quả đó,
  // tránh quét lại toàn sheet khi DM_PT đang sửa chữa chỉ vì có BD mở.
  if (EXEC_DATA_CACHE.__ACTIVE_REPAIR_CACHE_SOURCE__ === 'sheet') return cachedActiveRows || [];

  // Chỉ đọc trực tiếp khi hai nguồn trạng thái không khớp. Trường hợp này
  // thường xảy ra sau khi người dùng sửa/xóa NK_SC trực tiếp trên Sheet.
  const freshRows = getActiveRepairRowsFreshForWrite_();
  storeActiveRepairRowsCache_(freshRows);
  EXEC_DATA_CACHE.__ACTIVE_REPAIR_CACHE_SOURCE__ = 'reconciled-sheet';
  return freshRows;
}

/** Một lần gọi để tải toàn bộ dữ liệu cần cho màn hình Bắt đầu sửa chữa. */
function getStartRepairPageData() {
  const invoke=()=>getStartRepairPageDataMeasuredImpl_();
  return typeof withOperationPerformance_==='function'?withOperationPerformance_(invoke):invoke();
}

function getStartRepairPageDataMeasuredImpl_() {
  const startedAtMs = Date.now();
  const userSession = requireAuthenticatedSession_([ROLE_MANAGER, ROLE_OPERATOR]);
  const authFinishedAtMs = Date.now();
  const allPhuongTien = getCachedSheetData_(SHEET_NAMES.DM_PT);
  const allHuHong = getCachedSheetData_(SHEET_NAMES.DM_HU_HONG);
  const masterFinishedAtMs = Date.now();
  const allNkSc = reconcileActiveRepairRowsForStart_(allPhuongTien, getActiveRepairRowsCached_());
  const activeFinishedAtMs = Date.now();
  let assignedMaPts = null;
  if (userSession.role === ROLE_OPERATOR) {
    assignedMaPts = getAssignedMaPtsForUser_(userSession.maNv, true, userSession.tempMaPt || '');
  }
  const assignmentFinishedAtMs = Date.now();

  const phuongTienList = allPhuongTien
    .filter(pt => !assignedMaPts || assignedMaPts.has(String(pt.Ma_PT || '').trim()))
    .map(pt => ({
      maPt: String(pt.Ma_PT || '').trim(),
      tenPt: `${String(pt.Ma_PT || '').trim()} - ${String(pt.Ten_PT || '').trim()}`,
      nhomPt: String(pt.Nhom_PT || '').trim(),
      trangThai: String(pt.Trang_thai || '').trim()
    }));

  const dataVersions = getClientDataVersions_();
  return {
    phuongTienList: phuongTienList,
    huHongList: allHuHong.map(hh => ({
      maHh: String(hh.Ma_HH || '').trim(),
      tenHh: `${String(hh.Ma_HH || '').trim()} - ${String(hh.Ten_HH || '').trim()}`,
      nhomHh: String(hh.Nhom_HH || '').trim()
    })),
    allPhuongTien: allPhuongTien.map(pt => ({
      maPt: String(pt.Ma_PT || '').trim(),
      Ten_PT: String(pt.Ten_PT || '').trim(),
      nhomPt: String(pt.Nhom_PT || '').trim(),
      trangThai: String(pt.Trang_thai || '').trim()
    })),
    equipmentStates: buildStartRepairEquipmentStates_(allPhuongTien, allNkSc),
    phuongTienPrefixMap: (typeof equipmentGroupPrefixMap_ === 'function' ? equipmentGroupPrefixMap_() : PHUONG_TIEN_PREFIX_MAP),
    nguoiBC: userSession.maNv,
    userRole: userSession.role,
    dataVersions: dataVersions,
    performanceDiagnostics: {
      serverMs: Date.now() - startedAtMs,
      authMs: authFinishedAtMs - startedAtMs,
      masterDataMs: masterFinishedAtMs - authFinishedAtMs,
      activeLookupMs: activeFinishedAtMs - masterFinishedAtMs,
      assignmentMs: assignmentFinishedAtMs - activeFinishedAtMs,
      activeRepairCache: EXEC_DATA_CACHE.__ACTIVE_REPAIR_CACHE_SOURCE__ || 'unknown',
      activeRepairCount: allNkSc.length
    }
  };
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
        assignmentPtCodes_(pc.Ma_PT_Ref).forEach(code => assignedMaPts.add(code));
      }
    }
    const allowedByGroup=new Set(assignmentFilterStaffCodes_(currentUserMaNV,Array.from(assignedMaPts),allPhuongTien));
    assignedPhuongTien = phuongTienList.filter(pt => allowedByGroup.has(pt.maPt));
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
    phuongTienPrefixMap: (typeof equipmentGroupPrefixMap_ === 'function' ? equipmentGroupPrefixMap_() : PHUONG_TIEN_PREFIX_MAP), // Map ánh xạ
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
  return buildStartRepairEquipmentStates_(
    getCachedSheetData_(SHEET_NAMES.DM_PT),
    getCachedSheetData_(SHEET_NAMES.NK_SC)
  );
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
        assignmentPtCodes_(pc.Ma_PT_Ref).forEach(code => assignedMaPts.add(code));
      }
    }
    assignedMaPts=new Set(assignmentFilterStaffCodes_(currentUserMaNV,Array.from(assignedMaPts)));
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
    phuongTienPrefixMap: (typeof equipmentGroupPrefixMap_ === 'function' ? equipmentGroupPrefixMap_() : PHUONG_TIEN_PREFIX_MAP) // THÊM: Map ánh xạ
  };
}

/**
 * Hàm Rút gọn: Chỉ lấy danh sách các phiếu đang sửa chữa (dữ liệu động).
 */

function getActiveRepairData(tempMaPt = null, catalogOptions = null) {
  const invoke=()=>getActiveRepairDataMeasuredImpl_(tempMaPt,catalogOptions);
  return typeof withOperationPerformance_==='function'?withOperationPerformance_(invoke):invoke();
}

function getActiveRepairDataMeasuredImpl_(tempMaPt = null, catalogOptions = null) {
  const startedAtMs = Date.now();
  const userSession = requireAuthenticatedSession_([ROLE_MANAGER, ROLE_OPERATOR]);
  const userRole = userSession.role;
  const currentUserMaNV = userSession.maNv;
  const options = catalogOptions && typeof catalogOptions === 'object' ? catalogOptions : {};
  const includeEquipment = options.includeEquipment !== false;
  const includeDamage = options.includeDamage !== false;

  const allNkScData = getActiveRepairRowsCached_();
  const activeRepairCacheSource = EXEC_DATA_CACHE.__ACTIVE_REPAIR_CACHE_SOURCE__ || 'unknown';
  const allPhuongTienList = includeEquipment ? getCachedSheetData_(SHEET_NAMES.DM_PT) : [];
  const allHuHong = includeDamage ? getCachedSheetData_(SHEET_NAMES.DM_HU_HONG) : [];
  const phuongTienMap = {};
  allPhuongTienList.forEach(pt => {
    phuongTienMap[String(pt.Ma_PT).trim()] = String(pt.Ten_PT).trim();
  });

  let assignedMaPts = new Set();
  if (userRole === ROLE_OPERATOR) {
    assignedMaPts = typeof getAssignedMaPtsForUser_ === 'function'
      ? getAssignedMaPtsForUser_(currentUserMaNV, true, userSession.tempMaPt || '')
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
      return {
        maNk: String(nk.Ma_NK).trim(),
        displayText: `${String(nk.Ma_PT_Ref).trim()} - ${tenPt} | ${String(nk.Ma_NK).trim()} | ${String(nk.Ma_HH_Ref).trim()}`,
        maPt: String(nk.Ma_PT_Ref).trim(),
        tenPt: tenPt,
        loaiSc: String(nk.Loai_SC).trim(),
        nguoiBc: String(nk.Nguoi_BC_Ref).trim(),
        moTaHh: String(nk.Mo_Ta_HH).trim(), 
        maHHRef: String(nk.Ma_HH_Ref).trim(),
        ngayGioBD: formatRepairDateTimeForClient_(nk.Ngay_Gio_BD)
      };
    })
    .sort((a, b) => {
      const ptCompare = String(a.maPt || '').localeCompare(String(b.maPt || ''), 'vi', { numeric: true });
      if (ptCompare !== 0) return ptCompare;
      const ta = a.ngayGioBD ? new Date(a.ngayGioBD).getTime() : 0;
      const tb = b.ngayGioBD ? new Date(b.ngayGioBD).getTime() : 0;
      return tb - ta;
    });

  return {
    activeRepairs: activeRepairs,
    allPhuongTien: allPhuongTienList.map(pt => ({
      maPt: String(pt.Ma_PT || '').trim(),
      tenPt: String(pt.Ten_PT || '').trim(),
      nhomPt: String(pt.Nhom_PT || '').trim(),
      trangThai: String(pt.Trang_thai || '').trim()
    })),
    huHongList: allHuHong.map(hh => ({
      maHh: String(hh.Ma_HH || '').trim(),
      tenHh: `${String(hh.Ma_HH || '').trim()} - ${String(hh.Ten_HH || '').trim()}`,
      nhomHh: String(hh.Nhom_HH || '').trim()
    })),
    dataVersions: getClientDataVersions_(),
    performanceDiagnostics: {
      serverMs: Date.now() - startedAtMs,
      activeRepairCache: activeRepairCacheSource,
      activeRepairCount: allNkScData.length,
      equipmentCatalogIncluded: includeEquipment,
      damageCatalogIncluded: includeDamage
    }
  };
}
/**
 * Xử lý việc gửi thông tin bắt đầu sửa chữa (có thể là nhiều hư hỏng).
 * Cập nhật trạng thái DM_PT và tạo bản ghi NK_SC.
 * @param {object} repairData Dữ liệu từ form bắt đầu sửa chữa.
 * @returns {object} Kết quả thành công/thất bại.
 */

function submitStartRepair(repairData) {
  const invoke=()=>submitStartRepairMeasuredImpl_(repairData);
  return typeof withOperationPerformance_==='function'?withOperationPerformance_(invoke):invoke();
}

function submitStartRepairMeasuredImpl_(repairData) {
  const startedAtMs = Date.now();
  requireAuthenticatedSession_([ROLE_MANAGER, ROLE_OPERATOR]);
  try {
    const result = runSheetWriteTransaction_(function() {
      return submitStartRepairTransactional_(repairData);
    });
    if (result && typeof result === 'object') {
      result.performanceDiagnostics = Object.assign({}, result.performanceDiagnostics || {}, { serverTotalMs: Date.now() - startedAtMs });
    }
    return result;
  } catch (error) {
    return { success: false, message: 'Không ghi dữ liệu vì giao dịch bắt đầu sửa chữa bị lỗi: ' + error.message };
  }
}

/**
 * Bổ sung một hoặc nhiều mã hư hỏng vào đợt SC đang mở.
 * ĐX/CĐ tạo phiếu HH cùng loại và mốc bắt đầu của nguồn trên máy chủ.
 * Cả ba loại KH chỉ nối mã + mô tả vào Mo_Ta_HH của đúng phiếu đang mở.
 */
function isRepairRecordEligibleForAddition_(row) {
  if (!row || isNkCompletedStatus_(row.Trang_Thai)) return false;
  const end = String(row.Ngay_Gio_HT || '').trim();
  return (!end || normalizeStatusToken_(end) === 'dangsuachua') && isRepairRecordOpen_(row);
}

function submitAdditionalRepair(additionalData) {
  const invoke=()=>submitAdditionalRepairMeasuredImpl_(additionalData);
  return typeof withOperationPerformance_==='function'?withOperationPerformance_(invoke):invoke();
}

function submitAdditionalRepairMeasuredImpl_(additionalData) {
  const session = requireAuthenticatedSession_([ROLE_MANAGER, ROLE_OPERATOR]);
  try {
    return runSheetWriteTransaction_(function() {
      const data = additionalData && typeof additionalData === 'object' ? additionalData : {};
      const maPt = String(data.maPt || '').trim();
      const sourceMaNk = String(data.sourceMaNk || '').trim();
      if (!maPt || !sourceMaNk) {
        return { success: false, message: 'Thiếu phiếu sửa chữa gốc để bổ sung hư hỏng.' };
      }
      repairAssertPtAccess_(session, maPt);
      const activeRows = getActiveRepairRowsFreshForWrite_();
      const source = activeRows.find(function(row) {
        return String(row.Ma_NK || '').trim() === sourceMaNk
          && String(row.Ma_PT_Ref || '').trim() === maPt
          && isRepairRecordEligibleForAddition_(row);
      });
      if (!source) {
        return { success: false, code: 'REPAIR_SOURCE_CLOSED', message: 'Đợt sửa chữa này đã kết thúc hoặc không còn tồn tại. Nội dung vừa nhập chưa được lưu. Hãy cập nhật trạng thái PT để ghi nhận phiếu sửa chữa mới.' };
      }
      const sourceType = String(source.Loai_SC || '').trim();
      const isPlanned = ['Sửa chữa có kế hoạch', 'Kế hoạch từ Đột xuất', 'Kế hoạch từ Chủ động'].includes(sourceType);
      if (isPlanned) {
        if (session.role !== ROLE_MANAGER) {
          return { success: false, code: 'PLANNED_REPAIR_MANAGER_ONLY', message: 'Chỉ quản lý được bổ sung hư hỏng cho sửa chữa có kế hoạch.' };
        }
        const items = Array.isArray(data.multiRepairData) ? data.multiRepairData : [];
        if (!items.length) return { success: false, message: 'Vui lòng chọn ít nhất một Mã Hư hỏng và nhập mô tả.' };
        const validCodes = new Set(getCachedSheetData_(SHEET_NAMES.DM_HU_HONG).map(function(row) { return String(row.Ma_HH || '').trim(); }));
        const seenCodes = new Set();
        const additions = [];
        for (const item of items) {
          const code = String(item && item.maHHRef || '').trim();
          const description = String(item && item.moTaHH || '').trim();
          if (!code || !description) return { success: false, message: 'Mỗi Mã Hư hỏng phải có mã và mô tả đầy đủ.' };
          if (seenCodes.has(code)) return { success: false, message: `Mã Hư hỏng ${code} đang bị chọn trùng.` };
          if (!validCodes.has(code)) return { success: false, message: `Mã Hư hỏng ${code} không tồn tại trong danh mục.` };
          seenCodes.add(code);
          additions.push(`[${code}] ${description}`);
        }
        // Nguồn được đọc sau khi lấy khóa: luôn nối vào mô tả mới nhất,
        // không dùng mô tả cũ hoặc loại SC do trình duyệt gửi lên.
        const previousDescription = String(source.Mo_Ta_HH == null ? '' : source.Mo_Ta_HH);
        const nextDescription = previousDescription + (previousDescription ? '\n\n' : '') + 'Bổ sung:\n' + additions.join('\n');
        if (nextDescription.length > 50000) return { success: false, message: 'Mô tả sau bổ sung vượt giới hạn 50.000 ký tự của ô dữ liệu. Nội dung chưa được lưu.' };
        assertSheetColumnsForWrite_(SHEET_NAMES.NK_SC, ['Ma_NK', 'Mo_Ta_HH']);
        updateRowsByNumberCheckedBatch_(SHEET_NAMES.NK_SC, 'Ma_NK', [{
          rowNumber: source.__rowNumber,
          pkValue: sourceMaNk,
          updateData: { Mo_Ta_HH: nextDescription }
        }]);
        logAuditActionToSheet_('UPDATE', SHEET_NAMES.NK_SC, sourceMaNk, `Bổ sung HH vào mô tả KH: ${Array.from(seenCodes).join(', ')}, PT: ${maPt}`);
        storeActiveRepairRowsCache_(activeRows.map(function(row) {
          return row === source ? Object.assign({}, row, { Mo_Ta_HH: nextDescription }) : row;
        }));
        return { success: true, maNk: sourceMaNk, message: `Đã bổ sung ${items.length} hư hỏng vào mô tả phiếu ${sourceMaNk}.`, dataVersions: getClientDataVersions_() };
      }
      const repairData = {
        loaiSC: sourceType,
        maPt: maPt,
        ngayGioBD: source.Ngay_Gio_BD,
        hdTruocSC: String(source.HD_Truoc_SC || '').trim(),
        multiRepairData: Array.isArray(data.multiRepairData) ? data.multiRepairData : []
      };
      if (source.Ngay_KH_BD_SC) repairData.ngayKHBD_SC = source.Ngay_KH_BD_SC;
      if (source.Ngay_KH_KT_SC_BD) repairData.ngayKH_KT_SC = source.Ngay_KH_KT_SC_BD;
      if (source.Tong_TG_Du_Kien_SC !== '' && source.Tong_TG_Du_Kien_SC != null) {
        repairData.tongTGDuKien_SC = source.Tong_TG_Du_Kien_SC;
      }
      const result = submitStartRepairTransactional_(repairData, true);
      if (result && result.success) {
        result.message = `Đã bổ sung ${repairData.multiRepairData.length} hư hỏng. Mã NK mới: ${(result.maNkList || [result.maNk]).join(', ')}.`;
      }
      return result;
    });
  } catch (error) {
    return { success: false, message: 'Không ghi dữ liệu vì giao dịch bổ sung hư hỏng bị lỗi: ' + error.message };
  }
}

function submitStartRepairTransactional_(repairData, hasVerifiedOpenRepair) {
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
  const ghiNhanKetThuc = repairData.ghiNhanKetThuc === true;
  const completedDamageCodesRaw = Array.isArray(repairData.completedDamageCodes)
    ? repairData.completedDamageCodes
    : [];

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
  repairAssertPtAccess_(userSession, maPt);
  if (isNaN(ngayGioBDDate.getTime())) {
    return { success: false, message: 'Ngày giờ bắt đầu không hợp lệ. Vui lòng kiểm tra lại.' };
  }
  if (multiRepairDataRaw.length === 0) {
    return { success: false, message: 'Vui lòng chọn ít nhất một Mã Hư hỏng và nhập mô tả.' };
  }
  if (loaiSC === 'Sửa chữa có kế hoạch' && multiRepairDataRaw.length !== 1) {
    return { success: false, message: 'Sửa chữa có kế hoạch chỉ chọn một Mã HH chính. Các hư hỏng khác được ghi trong mô tả hoặc bổ sung vào phiếu KH đang mở.' };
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

  let ngayGioHTDate = null;
  let ketQuaSC = '';
  let completedDamageCodes = [];
  if (ghiNhanKetThuc) {
    ngayGioHTDate = new Date(repairData.ngayGioHT);
    ketQuaSC = String(repairData.ketQuaSC || '').trim();
    completedDamageCodes = [...new Set(completedDamageCodesRaw.map(function(code) {
      return String(code || '').trim();
    }).filter(Boolean))];
    if (isNaN(ngayGioHTDate.getTime())) {
      return { success: false, message: 'Vui lòng nhập Ngày giờ hoàn thành thực tế.' };
    }
    if (ngayGioHTDate.getTime() > now.getTime()) {
      return { success: false, message: 'Lỗi: Ngày giờ Hoàn thành không được chọn trong tương lai.' };
    }
    if (!ketQuaSC) {
      return { success: false, message: 'Kết quả sửa chữa không được để trống.' };
    }
    if (completedDamageCodes.length === 0) {
      return { success: false, message: 'Vui lòng chọn ít nhất một Mã hư hỏng đã hoàn thành.' };
    }
    const validSelectedDamageCodes = new Set(multiRepairData.map(function(item) { return item.maHHRef; }));
    const invalidCompletedCode = completedDamageCodes.find(function(code) {
      return !validSelectedDamageCodes.has(code);
    });
    if (invalidCompletedCode) {
      return { success: false, message: `Mã hư hỏng hoàn thành ${invalidCompletedCode} không có trong phiếu đang nhập.` };
    }
    const repairWindowMs = ngayGioHTDate.getTime() - ngayGioBDDate.getTime();
    if (repairWindowMs <= 0) {
      return { success: false, message: 'Ngày giờ Hoàn thành phải sau Ngày giờ Bắt đầu sửa chữa.' };
    }
    if (repairWindowMs < completedDamageCodes.length * 60000) {
      return { success: false, message: 'Mỗi phiếu hoàn thành phải có thời gian sửa chữa tối thiểu 1 phút.' };
    }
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
  assertSheetColumnsForWrite_(SHEET_NAMES.NK_SC, ['STT', 'Ma_NK', 'Ma_PT_Ref', 'Nguoi_BC_Ref', 'Loai_SC', 'Ngay_Gio_BD', 'Ngay_Gio_HT', 'Ma_HH_Ref', 'Mo_Ta_HH', 'Trang_Thai', 'Ket_Qua_SC']);
  assertSheetColumnsForWrite_(SHEET_NAMES.DM_PT, ['Ma_PT', 'Trang_thai', 'Trang_thai_Truoc_SC']);

  const currentTrangThai = String(phuongTien.Trang_thai).trim();
  const maNkList = generateMaNKBatch_(loaiSC, multiRepairData.length);
  const loaiScNorm = String(loaiSC || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .toLowerCase();
  const isDotXuat = loaiScNorm.includes('dot xuat') && !loaiScNorm.includes('ke hoach');
  const isKeHoachGoc = loaiScNorm.includes('sua chua') && loaiScNorm.includes('ke hoach');
  const completedDamageCodeSet = new Set(completedDamageCodes);
  const completedRowsInOrder = multiRepairData.filter(function(item) {
    return completedDamageCodeSet.has(item.maHHRef);
  });
  const completedOrderByCode = new Map(completedRowsInOrder.map(function(item, index) {
    return [item.maHHRef, index];
  }));
  const allocatedDurationMs = ghiNhanKetThuc && completedRowsInOrder.length > 0
    ? (ngayGioHTDate.getTime() - ngayGioBDDate.getTime()) / completedRowsInOrder.length
    : 0;

  const rowsToAdd = multiRepairData.map(function(repairItem, index) {
    const isCompletedNow = ghiNhanKetThuc && completedDamageCodeSet.has(repairItem.maHHRef);
    const completedIndex = isCompletedNow ? completedOrderByCode.get(repairItem.maHHRef) : -1;
    const allocatedStart = isCompletedNow
      ? new Date(ngayGioBDDate.getTime() + allocatedDurationMs * completedIndex)
      : (ghiNhanKetThuc ? new Date(ngayGioHTDate.getTime()) : ngayGioBDDate);
    const allocatedEnd = isCompletedNow
      ? (completedIndex === completedRowsInOrder.length - 1
          ? new Date(ngayGioHTDate.getTime())
          : new Date(ngayGioBDDate.getTime() + allocatedDurationMs * (completedIndex + 1)))
      : '';
    const rowToAdd = {
      Ma_NK: maNkList[index],
      Ma_PT_Ref: maPt,
      Nguoi_BC_Ref: userSession.maNv,
      Loai_SC: loaiSC,
      Ngay_Gio_BD: allocatedStart,
      Ngay_Gio_HT: allocatedEnd,
      Ma_HH_Ref: repairItem.maHHRef,
      Mo_Ta_HH: repairItem.moTaHH,
      Trang_Thai: isCompletedNow ? 'Hoàn Thành' : 'Đang Sửa Chữa',
      Ket_Qua_SC: isCompletedNow ? ketQuaSC : ''
    };
    if (isDotXuat) {
      rowToAdd.HD_Truoc_SC = String(repairData.hdTruocSC || '').trim();
    } else if (isKeHoachGoc) {
      rowToAdd.Ngay_KH_BD_SC = new Date(repairData.ngayKHBD_SC);
      rowToAdd.Ngay_KH_KT_SC_BD = new Date(repairData.ngayKH_KT_SC);
      rowToAdd.Tong_TG_Du_Kien_SC = parseFloat(repairData.tongTGDuKien_SC);
    }
    return rowToAdd;
  });
  // Chỉ dùng cache đang có từ lúc mở màn hình; tuyệt đối không quét NK_SC
  // thêm trong luồng Bắt đầu sửa chữa để giữ tốc độ đã được nghiệm thu.
  const activeRowsBeforeAppend = typeof peekActiveRepairRowsCache_ === 'function'
    ? peekActiveRepairRowsCache_()
    : null;
  appendRowsToSheet_(SHEET_NAMES.NK_SC, rowsToAdd);
  let appendedActiveRows = [];
  if (activeRowsBeforeAppend !== null) {
    const nkSheet = getSS_().getSheetByName(SHEET_NAMES.NK_SC);
    const lastRowAfterAppend = nkSheet ? nkSheet.getLastRow() : 0;
    const firstAppendedRow = lastRowAfterAppend - rowsToAdd.length + 1;
    appendedActiveRows = rowsToAdd.map(function(row, index) {
      return Object.assign({}, row, { __rowNumber: firstAppendedRow + index });
    }).filter(function(row) {
      return String(row.Trang_Thai || '').trim() === 'Đang Sửa Chữa';
    });
  }
    const hasOpenRepairsCreated = rowsToAdd.some(function(row) {
      return String(row.Trang_Thai || '').trim() === 'Đang Sửa Chữa';
    });
    // CẬP NHẬT TRẠNG THÁI TRONG DM_PT (CHỈ CẦN THỰC HIỆN 1 LẦN)
    if (hasOpenRepairsCreated && !isPtRepairingStatus_(currentTrangThai)) {
        const updateDmPtResult = updateRowInSheet_(
            SHEET_NAMES.DM_PT,
            'Ma_PT',
            maPt,
            {
                Trang_thai_Truoc_SC: currentTrangThai, // Lưu trạng thái cũ
                Trang_thai: 'Đang sửa chữa' // Đặt trạng thái mới
            },
            // Một phiếu đang mở hợp lệ không làm đổi kế hoạch BD của PT còn sử dụng.
            { repairStartStatusOnly: isEquipmentAssignable_(phuongTien) }
        );
        if (updateDmPtResult.success) {
            Logger.log(`Code.gs: Updated DM_PT status for '${maPt}' to 'Đang sửa chữa'. Previous status: '${currentTrangThai}'.`);
        } else {
            throw new Error(`Không cập nhật được trạng thái phương tiện ${maPt} trong DM_PT.`);
        }
    } else if (hasOpenRepairsCreated) {
        // Nếu DM_PT đã ghi đang SC nhưng chưa thấy phiếu mở, phiếu mới có thể
        // làm mất cảnh báo lệch trạng thái trên kế hoạch BD. Không đọc thêm Sheet.
        if (!hasVerifiedOpenRepair && (!activeRowsBeforeAppend || !activeRowsBeforeAppend.some(row =>
            String(row.Ma_PT_Ref || '').trim() === maPt && isRepairRecordOpen_(row)))) {
          bumpSheetVersion_(MAINTENANCE_PLAN_EQUIPMENT_VERSION_);
        }
        Logger.log(`Code.gs: DM_PT status for '${maPt}' remains ' Đang sửa chữa' (Phiếu bổ sung).`);
    }
     // THÊM CỐT LÕI: GHI AUDIT LOG CHO TẤT CẢ CÁC PHIẾU NK ĐÃ TẠO
     const maNkListString = maNkList.join(', ');
     const auditMode = ghiNhanKetThuc
       ? `Ghi nhận bắt đầu/kết thúc; hoàn thành ${completedRowsInOrder.length}/${rowsToAdd.length} phiếu`
       : 'Ghi nhận bắt đầu';
     logAuditActionToSheet_('CREATE', SHEET_NAMES.NK_SC, maNkListString, `Loai_SC: ${loaiSC}, PT: ${maPt}, ${auditMode}`);
     if (activeRowsBeforeAppend !== null && typeof storeActiveRepairRowsCache_ === 'function') {
       storeActiveRepairRowsCache_(activeRowsBeforeAppend.concat(appendedActiveRows));
     }
     return {
       success: true,
       message: ghiNhanKetThuc
         ? (hasOpenRepairsCreated
             ? `Đã ghi nhận hoàn thành ${completedRowsInOrder.length} phiếu; ${rowsToAdd.length - completedRowsInOrder.length} phiếu tiếp tục sửa chữa.`
             : 'Đã ghi nhận bắt đầu và hoàn thành sửa chữa.')
         : 'Đã ghi nhận yêu cầu sửa chữa bắt đầu.',
       maNk: maNkList[maNkList.length - 1],
       maNkList: maNkList,
       completedNkList: rowsToAdd.filter(function(row) {
         return String(row.Trang_Thai || '').trim() === 'Hoàn Thành';
       }).map(function(row) { return row.Ma_NK; }),
       hasOpenRepairs: hasOpenRepairsCreated,
       dataVersions: getClientDataVersions_()
     };
  
}

/**
 * Tra cứu trạng thái PT và chi tiết phiếu sửa chữa đang hoạt động (nếu có).
 * @param {string} maPt Mã Phương tiện.
 * @returns {object} { trangThai: string, activeRepair: object | null }
 */

function checkEquipmentStatusAndActiveRepair(maPt) {
  const invoke=()=>checkEquipmentStatusAndActiveRepairMeasuredImpl_(maPt);
  return typeof withOperationPerformance_==='function'?withOperationPerformance_(invoke):invoke();
}

function checkEquipmentStatusAndActiveRepairMeasuredImpl_(maPt) {
    const session = requireAuthenticatedSession_([ROLE_MANAGER, ROLE_OPERATOR]);
    const maPtTrimmed = String(maPt).trim();
    repairAssertPtAccess_(session, maPtTrimmed);
    // 1. Lấy trạng thái PT từ DM_PT
    // Trạng thái dùng để quyết định màu/luồng nhập phải là dữ liệu hiện tại,
    // không dùng cache tĩnh của DM_PT.
    const dmPtData = getCachedSheetData_(SHEET_NAMES.DM_PT);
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

    // Lựa chọn phiếu bổ sung phải đối chiếu dữ liệu đang mở thực tế, không lấy phiếu lịch sử.
    let activeRows = getActiveRepairRowsFreshForWrite_();
    let nkByPt = activeRows
      .filter(nk => String(nk.Ma_PT_Ref || '').trim() === maPtTrimmed);

    const openRepairsByNoEnd = nkByPt
      .filter(nk => isRepairRecordEligibleForAddition_(nk))
      .sort((a, b) => {
        const ta = a.Ngay_Gio_BD ? new Date(a.Ngay_Gio_BD).getTime() : 0;
        const tb = b.Ngay_Gio_BD ? new Date(b.Ngay_Gio_BD).getTime() : 0;
        return tb - ta; // Ưu tiên phiếu mới nhất
      });

    if (openRepairsByNoEnd.length > 0) {
      activeRepair = openRepairsByNoEnd[0];
    }

    const hasOpenMaintenance = typeof hasOpenMaintenanceSessionForPt_ === 'function'
      && hasOpenMaintenanceSessionForPt_(maPtTrimmed);
    const hasOpenRepair = Boolean(activeRepair);
    if (hasOpenRepair) effectiveTrangThai = hasOpenMaintenance ? 'Đang SC và BD' : 'Đang sửa chữa';
    else if (hasOpenMaintenance) effectiveTrangThai = 'Đang bảo dưỡng';

    if (activeRepair) {
      const sourceType = String(activeRepair.Loai_SC || '').trim();
      const plannedManagerOnly = ['Sửa chữa có kế hoạch', 'Kế hoạch từ Đột xuất', 'Kế hoạch từ Chủ động'].includes(sourceType);
      activeRepair = {
          maNk: String(activeRepair.Ma_NK || '').trim(),
          loaiSc: String(activeRepair.Loai_SC || '').trim(),
          ngayGioBD: activeRepair.Ngay_Gio_BD
            ? Utilities.formatDate(new Date(activeRepair.Ngay_Gio_BD), Session.getScriptTimeZone(), "yyyy-MM-dd'T'HH:mm:ss")
            : '',
          maHhRef: String(activeRepair.Ma_HH_Ref || '').trim(),
          moTaHh: String(activeRepair.Mo_Ta_HH || '').trim(),
          hdTruocSc: String(activeRepair.HD_Truoc_SC || '').trim(),
          canSupplement: !plannedManagerOnly || session.role === ROLE_MANAGER
      };
    }
    const safeResult = {
      trangThai: String(effectiveTrangThai || ''),
      activeRepair: activeRepair,
      hasOpenMaintenance: Boolean(hasOpenMaintenance),
      hasOpenRepair: hasOpenRepair,
      stateConflict: isRepairingByDmPt && !hasOpenRepair && !hasOpenMaintenance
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
  const invoke=()=>submitEndRepairMeasuredImpl_(repairData);
  return typeof withOperationPerformance_==='function'?withOperationPerformance_(invoke):invoke();
}

function submitEndRepairMeasuredImpl_(repairData) {
  const startedAtMs = Date.now();
  requireAuthenticatedSession_([ROLE_MANAGER, ROLE_OPERATOR]);
  try {
    const result = runSheetWriteTransaction_(function() {
      return submitEndRepairTransactional_(repairData);
    });
    if (result && typeof result === 'object') {
      result.performanceDiagnostics = Object.assign({}, result.performanceDiagnostics || {}, {
        serverTotalMs: Date.now() - startedAtMs,
        activeRepairCache: result.performanceDiagnostics && result.performanceDiagnostics.activeRepairCacheRead
          ? result.performanceDiagnostics.activeRepairCacheRead
          : (EXEC_DATA_CACHE.__ACTIVE_REPAIR_CACHE_SOURCE__ || 'unknown'),
        activeRepairCacheAfterWrite: EXEC_DATA_CACHE.__ACTIVE_REPAIR_CACHE_SOURCE__ || 'unknown'
      });
    }
    return result;
  } catch (error) {
    return { success: false, message: 'Không ghi dữ liệu vì giao dịch kết thúc sửa chữa bị lỗi: ' + error.message };
  }
}

function submitEndRepairTransactional_(repairData) {
  const performanceStartedAtMs = Date.now();
  const performanceDiagnostics = {};
  const userSession = requireAuthenticatedSession_([ROLE_MANAGER, ROLE_OPERATOR]);
  if (!repairData || typeof repairData !== 'object') {
    return { success: false, message: 'Dữ liệu kết thúc sửa chữa không hợp lệ.' };
  }
  const maNk = String(repairData.maNk || '').trim();
  const maPt = String(repairData.maPt || '').trim();
  if (!maNk || !maPt) {
    return { success: false, message: 'Thiếu Mã Nhật ký hoặc Mã Phương tiện.' };
  }
  repairAssertPtAccess_(userSession, maPt);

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
  const activeLookupStartedAtMs = Date.now();
  const allNkScData = typeof getActiveRepairRowsFreshForWrite_ === 'function'
    ? getActiveRepairRowsFreshForWrite_()
    : getActiveRepairRowsCached_();
  EXEC_DATA_CACHE.__ACTIVE_REPAIR_CACHE_SOURCE__ = 'fresh-write';
  performanceDiagnostics.activeLookupMs = Date.now() - activeLookupStartedAtMs;
  performanceDiagnostics.activeRepairCacheRead = EXEC_DATA_CACHE.__ACTIVE_REPAIR_CACHE_SOURCE__ || 'unknown';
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
  assertSheetColumnsForWrite_(SHEET_NAMES.NK_SC, ['Ma_NK', 'Ma_PT_Ref', 'Ngay_Gio_BD', 'Ngay_Gio_HT', 'Ket_Qua_SC', 'Trang_Thai']);
  assertSheetColumnsForWrite_(SHEET_NAMES.DM_PT, ['Ma_PT', 'Trang_thai', 'Trang_thai_Truoc_SC']);

  const bdTimeOfCompleted = ngayGioBDDate.getTime();
  const remainingOpenSameBatch = allNkScData.filter(nk => {
    if (String(nk.Ma_NK).trim() === maNk) return false;
    if (String(nk.Ma_PT_Ref).trim() !== maPt || !isRepairRecordOpen_(nk)) return false;
    const bdOther = nk.Ngay_Gio_BD ? new Date(nk.Ngay_Gio_BD).getTime() : null;
    return bdOther !== null && bdOther === bdTimeOfCompleted;
  });
  const nkUpdates = [{
    rowNumber: originalRepair.__rowNumber,
    pkValue: maNk,
    updateData: { Ngay_Gio_HT: ngayGioHTDate, Ket_Qua_SC: ketQuaSC_Trimmed, Trang_Thai: 'Hoàn Thành' }
  }].concat(remainingOpenSameBatch.map(nk => ({
    rowNumber: nk.__rowNumber,
    pkValue: String(nk.Ma_NK).trim(),
    updateData: { Ngay_Gio_BD: ngayGioHTDate }
  })));
  const nkWriteStartedAtMs = Date.now();
  updateRowsByNumberCheckedBatch_(SHEET_NAMES.NK_SC, 'Ma_NK', nkUpdates);
  performanceDiagnostics.nkWriteMs = Date.now() - nkWriteStartedAtMs;

  const activeRepairsForThisPt = typeof getOpenRepairsForPt_ === 'function'
    ? getOpenRepairsForPt_(maPt, allNkScData, new Set([maNk]))
    : allNkScData.filter(nk => String(nk.Ma_PT_Ref).trim() === maPt && String(nk.Ma_NK).trim() !== maNk && isRepairRecordOpen_(nk));

  let hasOpenMaintenance = false;
  if (activeRepairsForThisPt.length === 0 && typeof hasOpenMaintenanceSessionForPt_ === 'function') {
    const maintenanceCheckStartedAtMs = Date.now();
    hasOpenMaintenance = hasOpenMaintenanceSessionForPt_(maPt);
    performanceDiagnostics.maintenanceCheckMs = Date.now() - maintenanceCheckStartedAtMs;
  }
  if (activeRepairsForThisPt.length === 0 && !hasOpenMaintenance) {
    const dmPtWriteStartedAtMs = Date.now();
    repairRestoreEquipmentAfterWork_(maPt);
    performanceDiagnostics.dmPtWriteMs = Date.now() - dmPtWriteStartedAtMs;
  }

  const auditStartedAtMs = Date.now();
  logAuditActionToSheet_('UPDATE', SHEET_NAMES.NK_SC, maNk, `Trang_Thai: Hoàn Thành, PT: ${maPt}`);
  performanceDiagnostics.auditMs = Date.now() - auditStartedAtMs;

  const shiftedCodes = new Set(remainingOpenSameBatch.map(nk => String(nk.Ma_NK || '').trim()));
  const nextActiveRows = allNkScData
    .filter(nk => String(nk.Ma_NK || '').trim() !== maNk)
    .map(function(nk) {
      const code = String(nk.Ma_NK || '').trim();
      return shiftedCodes.has(code) ? Object.assign({}, nk, { Ngay_Gio_BD: ngayGioHTDate }) : nk;
    });
  const activeRepairUpdates = remainingOpenSameBatch.map(function(nk) {
    return {
      maNk: String(nk.Ma_NK || '').trim(),
      ngayGioBD: formatRepairDateTimeForClient_(ngayGioHTDate)
    };
  });
  const cacheSeedStartedAtMs = Date.now();
  performanceDiagnostics.activeCacheSeeded = storeActiveRepairRowsCache_(nextActiveRows);
  performanceDiagnostics.cacheSeedMs = Date.now() - cacheSeedStartedAtMs;
  performanceDiagnostics.transactionLogicMs = Date.now() - performanceStartedAtMs;
  return {
    success: true,
    message: 'Đã ghi nhận hoàn thành phiếu sửa chữa.',
    rowNumber: null,
    completedNkList: [maNk],
    activeRepairUpdates: activeRepairUpdates,
    dataVersions: getClientDataVersions_(),
    performanceDiagnostics: performanceDiagnostics
  };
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
  const invoke=()=>submitEndRepairBatchMeasuredImpl_(batchData);
  return typeof withOperationPerformance_==='function'?withOperationPerformance_(invoke):invoke();
}

function submitEndRepairBatchMeasuredImpl_(batchData) {
  const startedAtMs = Date.now();
  requireAuthenticatedSession_([ROLE_MANAGER, ROLE_OPERATOR]);
  try {
    const result = runSheetWriteTransaction_(function() {
      return submitEndRepairBatchTransactional_(batchData);
    });
    if (result && typeof result === 'object') {
      result.performanceDiagnostics = Object.assign({}, result.performanceDiagnostics || {}, {
        serverTotalMs: Date.now() - startedAtMs,
        activeRepairCache: result.performanceDiagnostics && result.performanceDiagnostics.activeRepairCacheRead
          ? result.performanceDiagnostics.activeRepairCacheRead
          : (EXEC_DATA_CACHE.__ACTIVE_REPAIR_CACHE_SOURCE__ || 'unknown'),
        activeRepairCacheAfterWrite: EXEC_DATA_CACHE.__ACTIVE_REPAIR_CACHE_SOURCE__ || 'unknown'
      });
    }
    return result;
  } catch (error) {
    return { success: false, message: 'Không ghi dữ liệu vì giao dịch kết thúc nhiều phiếu bị lỗi: ' + error.message };
  }
}

function submitEndRepairBatchTransactional_(batchData) {
  const performanceStartedAtMs = Date.now();
  const performanceDiagnostics = {};
  const userSession = requireAuthenticatedSession_([ROLE_MANAGER, ROLE_OPERATOR]);
  const maPt = String(batchData.maPt || '').trim();
  if (!maPt) {
    return { success: false, message: 'Lỗi: Thiếu mã phương tiện.' };
  }
  repairAssertPtAccess_(userSession, maPt);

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
  assertSheetColumnsForWrite_(SHEET_NAMES.NK_SC, ['Ma_NK', 'Ma_PT_Ref', 'Ngay_Gio_BD', 'Ngay_Gio_HT', 'Ket_Qua_SC', 'Trang_Thai']);
  assertSheetColumnsForWrite_(SHEET_NAMES.DM_PT, ['Ma_PT', 'Trang_thai', 'Trang_thai_Truoc_SC']);

  const activeLookupStartedAtMs = Date.now();
  const allNkScData = typeof getActiveRepairRowsFreshForWrite_ === 'function'
    ? getActiveRepairRowsFreshForWrite_()
    : getActiveRepairRowsCached_();
  EXEC_DATA_CACHE.__ACTIVE_REPAIR_CACHE_SOURCE__ = 'fresh-write';
  performanceDiagnostics.activeLookupMs = Date.now() - activeLookupStartedAtMs;
  performanceDiagnostics.activeRepairCacheRead = EXEC_DATA_CACHE.__ACTIVE_REPAIR_CACHE_SOURCE__ || 'unknown';
  const activeRepairByCode = new Map(allNkScData.map(function(nk) {
    return [String(nk.Ma_NK || '').trim(), nk];
  }));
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

    const originalRepair = activeRepairByCode.get(maNk);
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

  // --- Bước 3: Gom toàn bộ thay đổi và ghi NK_SC một lần ---
  const done = toWrite.map(item => item.maNk);
  const lastHT = toWrite.length ? toWrite[toWrite.length - 1].newHT : null;
  const updatesByMaNk = {};
  toWrite.forEach(function(item) {
    const original = activeRepairByCode.get(item.maNk);
    const originalBDMs = original && original.Ngay_Gio_BD ? new Date(original.Ngay_Gio_BD).getTime() : 0;
    const updateData = {
      Ngay_Gio_HT: item.newHT,
      Ket_Qua_SC: item.ketQuaSC,
      Trang_Thai: 'Hoàn Thành'
    };
    if (Math.abs(item.newBD.getTime() - originalBDMs) > 1000) updateData.Ngay_Gio_BD = item.newBD;
    updatesByMaNk[item.maNk] = {
      rowNumber: original && original.__rowNumber,
      updateData: updateData
    };
  });

  if (lastHT && bdTimeFirst) {
    const doneSet = new Set(done);
    allNkScData.forEach(function(nk) {
      const code = String(nk.Ma_NK || '').trim();
      if (doneSet.has(code) || String(nk.Ma_PT_Ref || '').trim() !== maPt || !isRepairRecordOpen_(nk)) return;
      const bdOther = nk.Ngay_Gio_BD ? new Date(nk.Ngay_Gio_BD).getTime() : null;
      if (bdOther !== null && bdOther === bdTimeFirst) {
        updatesByMaNk[code] = { rowNumber: nk.__rowNumber, updateData: { Ngay_Gio_BD: lastHT } };
      }
    });
  }

  const nkWriteStartedAtMs = Date.now();
  updateRowsByNumberCheckedBatch_(SHEET_NAMES.NK_SC, 'Ma_NK', Object.keys(updatesByMaNk).map(function(code) {
    return {
      rowNumber: updatesByMaNk[code].rowNumber,
      pkValue: code,
      updateData: updatesByMaNk[code].updateData
    };
  }));
  performanceDiagnostics.nkWriteMs = Date.now() - nkWriteStartedAtMs;
  const auditStartedAtMs = Date.now();
  logAuditActionToSheet_('UPDATE', SHEET_NAMES.NK_SC, done.join(', '), `Trang_Thai: Hoàn Thành, PT: ${maPt}`);
  performanceDiagnostics.auditMs = Date.now() - auditStartedAtMs;

  // 4. Cập nhật trạng thái DM_PT nếu không còn phiếu nào đang sửa
  const activeRepairsForThisPt = typeof getOpenRepairsForPt_ === 'function'
    ? getOpenRepairsForPt_(maPt, allNkScData, new Set(done))
    : allNkScData.filter(nk => String(nk.Ma_PT_Ref).trim() === maPt && !done.includes(String(nk.Ma_NK).trim()) && isRepairRecordOpen_(nk));

  let hasOpenMaintenance = false;
  if (activeRepairsForThisPt.length === 0 && typeof hasOpenMaintenanceSessionForPt_ === 'function') {
    const maintenanceCheckStartedAtMs = Date.now();
    hasOpenMaintenance = hasOpenMaintenanceSessionForPt_(maPt);
    performanceDiagnostics.maintenanceCheckMs = Date.now() - maintenanceCheckStartedAtMs;
  }
  if (activeRepairsForThisPt.length === 0 && !hasOpenMaintenance) {
    const dmPtWriteStartedAtMs = Date.now();
    repairRestoreEquipmentAfterWork_(maPt);
    performanceDiagnostics.dmPtWriteMs = Date.now() - dmPtWriteStartedAtMs;
  }

  const completedSet = new Set(done);
  const activeRepairUpdates = [];
  const nextActiveRows = allNkScData
    .filter(nk => !completedSet.has(String(nk.Ma_NK || '').trim()))
    .map(function(nk) {
      const code = String(nk.Ma_NK || '').trim();
      const pendingUpdate = updatesByMaNk[code] && updatesByMaNk[code].updateData;
      if (!pendingUpdate || !pendingUpdate.Ngay_Gio_BD) return nk;
      activeRepairUpdates.push({
        maNk: code,
        ngayGioBD: formatRepairDateTimeForClient_(pendingUpdate.Ngay_Gio_BD)
      });
      return Object.assign({}, nk, { Ngay_Gio_BD: pendingUpdate.Ngay_Gio_BD });
    });
  const cacheSeedStartedAtMs = Date.now();
  performanceDiagnostics.activeCacheSeeded = storeActiveRepairRowsCache_(nextActiveRows);
  performanceDiagnostics.cacheSeedMs = Date.now() - cacheSeedStartedAtMs;
  performanceDiagnostics.transactionLogicMs = Date.now() - performanceStartedAtMs;
  return {
    success: true,
    message: `Đã ghi nhận hoàn thành ${done.length} phiếu sửa chữa.`,
    completedNkList: done,
    activeRepairUpdates: activeRepairUpdates,
    dataVersions: getClientDataVersions_(),
    performanceDiagnostics: performanceDiagnostics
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

function getRepairDetailsForEdit(maNk, plannedReport) {
  const userSession = getCurrentUserSession();
  if (!userSession.isLoggedIn || userSession.role !== ROLE_MANAGER) {
    throw new Error("Bạn không có quyền truy cập dữ liệu này.");
  }

  const result = findRecordInMainAndArchives_(SHEET_NAMES.NK_SC, 'Ma_NK', maNk, plannedReport === true);
  if (!result) throw new Error('Không tìm thấy Nhật ký Sửa chữa với Mã NK: ' + maNk);
  const repair = result.record;
  const today = Utilities.formatDate(new Date(), Session.getScriptTimeZone(), 'yyyy-MM-dd');
  const id = String(maNk).trim();
  const hasExtensions = plannedReport === true
      ? repairTicketHistory_(SHEET_NAMES.LS_GH, 'Ngay_Gio_Ghi_Nhan', '2024-01-01', today, id).length > 0
      : getCombinedDataByRange_(SHEET_NAMES.LS_GH, '2024-01-01', today, 'Ngay_Gio_Ghi_Nhan')
          .some(row => String(row.Ma_NK_Ref).trim() === id);
  const maPt = String(repair.Ma_PT_Ref).trim();
  let nhomPt = '', tenPt = maPt;
  for (const pt of getCachedSheetData_(SHEET_NAMES.DM_PT)) {
      if (String(pt.Ma_PT).trim() === maPt) {
          nhomPt = String(pt.Nhom_PT).trim();
          tenPt = String(pt.Ten_PT).trim();
      }
  }
  const prefixMap = typeof equipmentGroupPrefixMap_ === 'function' ? equipmentGroupPrefixMap_() : PHUONG_TIEN_PREFIX_MAP;
  const prefix = prefixMap[nhomPt];
  const allHuHong = getCachedSheetData_(SHEET_NAMES.DM_HU_HONG)
      .filter(hh => plannedReport !== true || (prefix && String(hh.Ma_HH).trim().startsWith(prefix + '-')))
      .map(hh => ({
          maHh: String(hh.Ma_HH).trim(),
          tenHh: String(hh.Ma_HH).trim() + ' - ' + String(hh.Ten_HH).trim(),
          nhomHh: String(hh.Nhom_HH).trim()
      }));
  return {
      ...repairEditValues_(repair, hasExtensions), maPt, tenPt, nhomPt, allHuHong,
      phuongTienPrefixMap: prefixMap, sheetRowNumber: result.rowIndex
  };
}

function repairEditValues_(repair, hasExtensions) {
  const formatDateTime = (val) => {
      if (!val || !(val instanceof Date)) return val;
      return Utilities.formatDate(val, Session.getScriptTimeZone(), "yyyy-MM-dd'T'HH:mm:ss");
  };
  return {
    maNk: String(repair.Ma_NK).trim(),
    loaiSc: String(repair.Loai_SC).trim(),
    moTaHh: String(repair.Mo_Ta_HH).trim(),
    trangThai: String(repair.Trang_Thai).trim(),
    ngayGioBD: formatDateTime(repair.Ngay_Gio_BD),
    ngayGioHT: formatDateTime(repair.Ngay_Gio_HT), 
    ketQuaSc: String(repair.Ket_Qua_SC || '').trim(),
    maHhRef: String(repair.Ma_HH_Ref || '').trim(),
    
    // THAY ĐỔI CỐT LÕI 6: TRẢ VỀ DỮ LIỆU MỚI
    ngayKhBdSc: plannedRepairTimestamp_(repair.Ngay_KH_BD_SC, Session.getScriptTimeZone()),
    ngayKhKtScBd: plannedRepairTimestamp_(repair.Ngay_KH_KT_SC_BD, Session.getScriptTimeZone()),
    hasExtensions: hasExtensions,
    hdTruocSc: String(repair.HD_Truoc_SC || '').trim()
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
 * @param {string} [newHdTruocSc] Hoạt động trước sửa chữa mới (chỉ áp dụng cho sửa chữa đột xuất).
 * @returns {object} Kết quả thành công/thất bại.
 */

function updateRepairDetails(maNk, newMoTaHH, newKetQuaSC, newMaHHRef, newNgayGioBD, newNgayGioHT, newNgayKhBdSc, newNgayKhKtScBd, newHdTruocSc, plannedReport) {
  const userSession = getCurrentUserSession();
  if (!userSession.isLoggedIn || userSession.role !== ROLE_MANAGER) {
    throw new Error("Bạn không có quyền thực hiện chức năng này.");
  }
  
  const save = () => saveRepairDetails_(maNk, newMoTaHH, newKetQuaSC, newMaHHRef, newNgayGioBD,
      newNgayGioHT, newNgayKhBdSc, newNgayKhKtScBd, newHdTruocSc, plannedReport === true);
  return plannedReport === true ? runSheetWriteTransaction_(save) : save();
}

function saveRepairDetails_(maNk, newMoTaHH, newKetQuaSC, newMaHHRef, newNgayGioBD, newNgayGioHT, newNgayKhBdSc, newNgayKhKtScBd, newHdTruocSc, plannedReport) {
  const updateData = {
    Mo_Ta_HH: String(newMoTaHH).trim()
  };
  /// 1. Lấy dữ liệu gốc để kiểm tra ràng buộc - Tìm xuyên xuốt các sheet
  const result = findRecordInMainAndArchives_(SHEET_NAMES.NK_SC, 'Ma_NK', maNk, plannedReport === true);
  if (!result) throw new Error(`Không tìm thấy phiếu gốc với Mã NK: ${maNk}.`);
  
  const originalRepair = result.record;
  const targetSheetName = result.sheetName;
  
  let extensionsPresent;
  const hasExtensions = (fresh = false) => {
      if (extensionsPresent !== undefined) return extensionsPresent;
      const today = Utilities.formatDate(new Date(), Session.getScriptTimeZone(), 'yyyy-MM-dd');
      const id = String(maNk).trim();
      extensionsPresent = plannedReport === true
          ? repairTicketHistory_(SHEET_NAMES.LS_GH, 'Ngay_Gio_Ghi_Nhan', '2024-01-01', today, id, fresh).length > 0
          : getCombinedDataByRange_(SHEET_NAMES.LS_GH, '2024-01-01', today, 'Ngay_Gio_Ghi_Nhan')
              .some(row => String(row.Ma_NK_Ref).trim() === id);
      return extensionsPresent;
  };
  const actualStart = parseDateSafe(newNgayGioBD || originalRepair.Ngay_Gio_BD);
  const loaiSC = String(originalRepair.Loai_SC).trim();
  const PLANNED_REPAIR_TYPES = ["Sửa chữa có kế hoạch", "Kế hoạch từ Chủ động", "Kế hoạch từ Đột xuất"];
  const isPlannedRepair = PLANNED_REPAIR_TYPES.includes(loaiSC);
  // Hàm tiện ích định dạng ngày cho thông báo lỗi
  const formatErrorDate = (dateObj) => Utilities.formatDate(dateObj, Session.getScriptTimeZone(), 'dd/MM/yyyy HH:mm');
  const formatErrorDateOnly = (dateObj) => Utilities.formatDate(dateObj, Session.getScriptTimeZone(), 'dd/MM/yyyy');

  // 2. ÁP DỤNG RÀNG BUỘC NGÀY GIỜ THỰC TẾ (R1, R2)
  if (newNgayGioBD) {
      if (isNaN(actualStart.getTime())) throw new Error("Ngày bắt đầu thực tế không hợp lệ.");
      const dNow = new Date();
      
      // R2: Không được trong tương lai
      if (actualStart.getTime() > dNow.getTime()) {
          throw new Error(`Lỗi R2: Ngày Bắt đầu (${formatErrorDate(actualStart)}) không được chọn ngày giờ trong tương lai.`);
      }
      
      updateData.Ngay_Gio_BD = actualStart;
  }
  
  if (newNgayGioHT) {
      const dNewNgayGioHT = parseDateSafe(newNgayGioHT);
      if (isNaN(dNewNgayGioHT.getTime())) throw new Error("Ngày kết thúc thực tế không hợp lệ.");
      const dNow = new Date();
      
      // R2: Không được trong tương lai
      if (dNewNgayGioHT.getTime() > dNow.getTime()) {
          throw new Error(`Lỗi R2: Ngày Kết thúc (${formatErrorDate(dNewNgayGioHT)}) không được chọn ngày giờ trong tương lai.`);
      }
      
      // R1: Phải sau Ngày BĐ
      if (dNewNgayGioHT.getTime() <= actualStart.getTime()) {
          throw new Error(`Lỗi R1: Ngày Kết thúc (${formatErrorDate(dNewNgayGioHT)}) phải sau Ngày Bắt đầu (${formatErrorDate(actualStart)}).`);
      }
      
      updateData.Ngay_Gio_HT = dNewNgayGioHT;
      updateData.Trang_Thai = 'Hoàn Thành'; // Nếu cập nhật Ngày HT, coi như Hoàn Thành
  } else if (newNgayGioHT === '') {
      // Nếu người dùng xóa Ngày HT
      updateData.Ngay_Gio_HT = '';
      updateData.Trang_Thai = 'Đang Sửa Chữa';
  }
  
  if (plannedReport && newNgayGioBD && newNgayGioHT == null && originalRepair.Ngay_Gio_HT) {
      const finish = parseDateSafe(originalRepair.Ngay_Gio_HT);
      if (finish <= actualStart) throw new Error('Lỗi R1: Ngày Kết thúc phải sau Ngày Bắt đầu.');
  }

  // 3. ÁP DỤNG RÀNG BUỘC NGÀY KẾ HOẠCH (R3, R4)
  if (isPlannedRepair && (newNgayKhBdSc || newNgayKhKtScBd || newNgayGioBD)) {
      const editingPlan = Boolean(newNgayKhBdSc || newNgayKhKtScBd);
      if (editingPlan) {
          if (hasExtensions(true)) {
              throw new Error("Lỗi R3: Không thể sửa Ngày KH Bắt đầu/Kết thúc vì phiếu đã có Lịch sử Gia hạn.");
          }
      }

      // Kế hoạch dùng ngày lịch. Đối chiếu bộ giá trị sẽ lưu trong cùng lần cập nhật.
      const planTime = (submitted, stored) => {
          const time = new Date(parseDateSafe(submitted || stored).getTime());
          if (isNaN(time.getTime())) throw new Error("Ngày kế hoạch không hợp lệ.");
          // Các màn cũ chỉ gửi ngày. Giữ giờ trên sheet khi đổi ngày từ những màn đó.
          if (/^\d{4}-\d{2}-\d{2}$/.test(submitted || '')) {
              const prior = parseDateSafe(stored);
              if (Number.isFinite(prior.getTime())) time.setHours(prior.getHours(), prior.getMinutes(), prior.getSeconds(), prior.getMilliseconds());
          }
          return time;
      };
      const startValue = newNgayKhBdSc || originalRepair.Ngay_KH_BD_SC;
      const planStart = startValue ? planTime(newNgayKhBdSc, originalRepair.Ngay_KH_BD_SC) : null;
      const startDay = planStart && new Date(planStart.getTime());
      if (startDay) startDay.setHours(0, 0, 0, 0);
      if (startDay && actualStart < startDay) {
          throw new Error(`Lỗi R3: Ngày Bắt đầu thực tế (${formatErrorDate(actualStart)}) không thể trước Ngày KH Bắt đầu (${formatErrorDateOnly(planStart)}).`);
      }
      if (editingPlan) {
          if (!planStart) throw new Error("Thiếu ngày bắt đầu kế hoạch.");
          const planEnd = planTime(newNgayKhKtScBd, originalRepair.Ngay_KH_KT_SC_BD);
          const duration = calculateDateDifferenceInDays(startDay, new Date(planEnd.getTime()));
          if (duration <= 0) {
              throw new Error(`Lỗi R4: Ngày KH Kết thúc (${formatErrorDateOnly(planEnd)}) phải sau Ngày KH Bắt đầu (${formatErrorDateOnly(planStart)}).`);
          }
          updateData.Tong_TG_Du_Kien_SC = duration;
          if (newNgayKhBdSc) updateData.Ngay_KH_BD_SC = planStart;
          if (newNgayKhKtScBd) updateData.Ngay_KH_KT_SC_BD = planEnd;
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
  if (newHdTruocSc !== undefined && newHdTruocSc !== null) {
      if (loaiSC === 'Đột xuất (Đang hoạt động)' && !String(newHdTruocSc).trim()) {
          throw new Error('Vui lòng nhập Hoạt động trước sửa chữa cho phiếu Đột xuất.');
      }
      updateData.HD_Truoc_SC = loaiSC === 'Đột xuất (Đang hoạt động)'
          ? String(newHdTruocSc).trim()
          : String(originalRepair.HD_Truoc_SC || '').trim();
  }

  const editValues = plannedReport === true ? repairEditValues_(Object.assign({}, originalRepair, updateData), hasExtensions()) : null;
  const updateResult = updateRowInSheet_(
    targetSheetName,
    'Ma_NK',
    String(maNk).trim(),
    updateData,
    plannedReport === true ? {expectedRow: result.rowIndex} : undefined
  );
  if (updateResult.success) {
      if (editValues) updateResult.editValues = editValues;
      const changedFields = Object.keys(updateData).join(', ');
      logAuditActionToSheet_('UPDATE', SHEET_NAMES.NK_SC, maNk, `Cập nhật: ${changedFields}`);
      Logger.log(`Code.gs: Updated repair details (${changedFields}) for NK ${maNk}.`);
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

            if (remainingActiveRepairs.length === 0 && !(typeof hasOpenMaintenanceSessionForPt_ === 'function' && hasOpenMaintenanceSessionForPt_(maPt))) {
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

            if (activeRepairsForThisPt.length === 0 && !(typeof hasOpenMaintenanceSessionForPt_ === 'function' && hasOpenMaintenanceSessionForPt_(maPt))) {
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
    
    if (typeof clearExecCache === 'function') clearExecCache();
    const maNkGocTrimmed = String(maNkGoc || '').trim();
    const nkScData = getSheetDataOptimized_(SHEET_NAMES.NK_SC);
    const originalRepair = nkScData.find(nk => String(nk.Ma_NK).trim() === maNkGocTrimmed);

    if (!originalRepair) {
        throw new Error(`Không tìm thấy phiếu gốc với Mã NK: ${maNkGoc}.`);
    }
    
    const loaiSCGoc = String(originalRepair.Loai_SC).trim();
    if (!['Đột xuất (Đang hoạt động)', 'Chủ động (Không hoạt động)'].includes(loaiSCGoc) ||
        !isNkRepairingStatus_(originalRepair.Trang_Thai) ||
        !isNaN(parseDateSafe(originalRepair.Ngay_Gio_HT).getTime())) {
        throw new Error(`Phiếu ${maNkGoc} không còn là sửa chữa ĐX/CĐ đang thực hiện. Nội dung đang nhập được giữ; hãy tải lại danh sách.`);
    }
    const sourceStart = parseDateSafe(originalRepair.Ngay_Gio_BD);
    const ngayChuyenDoiDate = parseDateSafe(ngayChuyenDoi);
    const plannedEnd = parseDateSafe(ngayKTMoi);
    const reason = String(lyDo || '').trim();
    if ([sourceStart, ngayChuyenDoiDate, plannedEnd].some(date => !date || isNaN(date.getTime()))) throw new Error('Ngày bắt đầu, chuyển đổi hoặc dự kiến hoàn thành không hợp lệ.');
    const validCalendarInput = function(value) {
      if (value instanceof Date) return !isNaN(value.getTime());
      const parts = String(value || '').match(/^(\d{4})-(\d{2})-(\d{2})(?:T(\d{2}):(\d{2})(?::(\d{2}))?)?/);
      if (!parts) return false;
      const calendar = new Date(Date.UTC(+parts[1], +parts[2]-1, +parts[3]));
      return calendar.getUTCFullYear() === +parts[1] && calendar.getUTCMonth() === +parts[2]-1 && calendar.getUTCDate() === +parts[3] &&
        (!parts[4] || +parts[4] < 24) && (!parts[5] || +parts[5] < 60) && (!parts[6] || +parts[6] < 60);
    };
    if (!validCalendarInput(ngayChuyenDoi) || !validCalendarInput(ngayKTMoi)) throw new Error('Ngày chuyển đổi hoặc dự kiến hoàn thành không có trong lịch.');
    if (!reason) throw new Error('Vui lòng chọn hoặc nhập lý do chuyển đổi.');
    if (ngayChuyenDoiDate < sourceStart) throw new Error('Ngày chuyển đổi không được trước ngày bắt đầu sửa chữa gốc.');
    if (ngayChuyenDoiDate.getTime() > Date.now()) throw new Error('Ngày chuyển đổi không được nằm trong tương lai.');
    const conversionDay = new Date(ngayChuyenDoiDate.getFullYear(), ngayChuyenDoiDate.getMonth(), ngayChuyenDoiDate.getDate());
    if (plannedEnd < conversionDay) throw new Error('Ngày dự kiến hoàn thành phải sau hoặc bằng ngày chuyển đổi.');
    const thresholdHours = Number(getConversionThreshold());
    if (!isFinite(thresholdHours) || thresholdHours < 0) throw new Error('Ngưỡng chuyển đổi sửa chữa chưa hợp lệ.');
    if (Date.now() - sourceStart.getTime() <= thresholdHours * 3600000) throw new Error('Phiếu chưa vượt ngưỡng chuyển đổi hiện hành. Hãy tải lại danh sách.');
    const newLoaiSC = loaiSCGoc.includes('Đột xuất') ? 'Kế hoạch từ Đột xuất' : 'Kế hoạch từ Chủ động';
    const newMaNK = generateMaNK(newLoaiSC); // Sinh mã KC/KX
    
    // 1. Cập nhật Phiếu Gốc (Đóng phiếu gốc tại thời điểm chuyển đổi)
    const updateOriginalResult = updateRowInSheet_(
        SHEET_NAMES.NK_SC,
        'Ma_NK',
        maNkGocTrimmed,
        {
            Ngay_Gio_HT: ngayChuyenDoiDate, // SỬ DỤNG ngayChuyenDoiDate
            Ket_Qua_SC: `Đã chuyển đổi sang ${newMaNK}. Lý do: ${reason}`,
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
        Ngay_KH_KT_SC_BD: plannedEnd,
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

function repairRestoreEquipmentAfterWork_(maPt) {
  if (typeof updateRowWithCurrentData_==='function') {
    const result=updateRowWithCurrentData_(SHEET_NAMES.DM_PT,'Ma_PT',maPt,function(current) {
      return {Trang_thai:String(current.Trang_thai_Truoc_SC||'').trim()||'Hoạt động',Trang_thai_Truoc_SC:''};
    });
    if (!result.success && result.found!==false) throw new Error('Không khôi phục được trạng thái phương tiện '+maPt+' trong DM_PT.');
    return;
  }
  const current=(getCachedSheetData_(SHEET_NAMES.DM_PT)||[]).find(function(pt) { return String(pt.Ma_PT).trim()===maPt; });
  if (!current) return;
  const result=updateRowInSheet_(SHEET_NAMES.DM_PT,'Ma_PT',maPt,{Trang_thai:String(current.Trang_thai_Truoc_SC||'').trim()||'Hoạt động',Trang_thai_Truoc_SC:''});
  if (!result.success) throw new Error('Không khôi phục được trạng thái phương tiện '+maPt+' trong DM_PT.');
}

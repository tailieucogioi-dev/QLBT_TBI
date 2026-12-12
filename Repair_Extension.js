// --- CHỨC NĂNG MỚI: GIA HẠN SỬA CHỮA CÓ KẾ HOẠCH (CHỈ QUẢN LÝ) ---

/**
 * Lấy danh sách các sửa chữa có kế hoạch đang "Đang Sửa Chữa" để gia hạn.
 * Đã hiệu chỉnh để hiển thị Mã PT trong dropdown NK.
 */
function getPlannedRepairsForExtension() {
  requireManagerSession_();
  const PLANNED_REPAIR_TYPES = ["Sửa chữa có kế hoạch", "Kế hoạch từ Chủ động", "Kế hoạch từ Đột xuất"];
  const plannedActiveRepairs = getCachedSheetData_(SHEET_NAMES.NK_SC)
    .filter(nk => PLANNED_REPAIR_TYPES.includes(String(nk.Loai_SC).trim()) && normalizeStatusToken_(nk.Trang_Thai) === "dangsuachua");

  const allPhuongTienList = getCachedSheetData_(SHEET_NAMES.DM_PT).map(pt => ({ maPt: String(pt.Ma_PT).trim(), tenPt: `${String(pt.Ma_PT).trim()} - ${String(pt.Ten_PT).trim()}` })); // SỬ DỤNG CACHE
  const phuongTienMap = {};
  allPhuongTienList.forEach(pt => {
    phuongTienMap[pt.maPt] = pt.tenPt;
  });
  const lsGhData = getCachedSheetData_(SHEET_NAMES.LS_GH);
  const latestExtensionByNk = {};
  lsGhData.forEach(ls => {
    const maNkRef = String(ls.Ma_NK_Ref || '').trim();
    if (!maNkRef) return;
    const current = latestExtensionByNk[maNkRef];
    const currentTime = current ? parseDateSafe(current.Ngay_Gio_Ghi_Nhan).getTime() : -1;
    const candidateTime = parseDateSafe(ls.Ngay_Gio_Ghi_Nhan).getTime();
    if (!current || candidateTime > currentTime) {
      latestExtensionByNk[maNkRef] = ls;
    }
  });

  const result = plannedActiveRepairs.map(nk => {
      let currentKetThucDate = nk.Ngay_KH_KT_SC_BD;
      const maNk = String(nk.Ma_NK).trim();
      const latestExt = latestExtensionByNk[maNk];
      if (latestExt) {
        currentKetThucDate = latestExt.Ngay_KT_Moi;
      }

      const maPt = String(nk.Ma_PT_Ref).trim();
      const tenPt = phuongTienMap[maPt] || maPt;
      
      // FIX: Convert Date objects → String trước khi return.
      // GAS không serialize Date qua google.script.run → client nhận null → dropdown trống.
      // Dùng parseDateSafe() để xử lý cả Date object lẫn string "dd/MM/yyyy HH:mm:ss".
      const bdDate = parseDateSafe(nk.Ngay_KH_BD_SC);
      const ktDate = parseDateSafe(currentKetThucDate);
      return {
        maNk: String(nk.Ma_NK).trim(),
        displayText: `${String(nk.Ma_NK).trim()} - ${tenPt} (${maPt})`,
        maPt: String(nk.Ma_PT_Ref).trim(),
        ngayKHBD: !isNaN(bdDate.getTime()) ? Utilities.formatDate(bdDate, Session.getScriptTimeZone(), 'dd/MM/yyyy') : '',
        ngayKTHienTai: !isNaN(ktDate.getTime()) ? Utilities.formatDate(ktDate, Session.getScriptTimeZone(), 'dd/MM/yyyy') : '',
        moTaHH: nk.Mo_Ta_HH ? String(nk.Mo_Ta_HH).trim() : ''
      };
    });
  Logger.log(`Code.gs: getPlannedRepairsForExtension returned data: ${JSON.stringify(result)}`);
  return result;
}

/**
 * Ghi nhận một lần gia hạn sửa chữa có kế hoạch vào LS_GH.
 * @param {object} extensionData Dữ liệu gia hạn.
 * @returns {object} Kết quả thành công/thất bại.
 */
function submitExtendRepair(extensionData) {
  const manager = requireManagerSession_();
  const data = extensionData || {};
  try {
    return runSheetWriteTransaction_(function() {
      // Phiếu, hạn hiện hành và mã mới phải được đối chiếu sau khi đã giữ khóa.
      if (typeof clearExecCache === 'function') clearExecCache();
      const maNk = String(data.maNk || '').trim();
      const repair = getSheetDataOptimized_(SHEET_NAMES.NK_SC).find(row => String(row.Ma_NK || '').trim() === maNk);
      const types = ['Sửa chữa có kế hoạch', 'Kế hoạch từ Chủ động', 'Kế hoạch từ Đột xuất'];
      if (!repair || !types.includes(String(repair.Loai_SC || '').trim()) ||
          normalizeStatusToken_(repair.Trang_Thai) !== 'dangsuachua' ||
          !isNaN(parseDateSafe(repair.Ngay_Gio_HT).getTime())) {
        throw new Error('Phiếu không còn là sửa chữa có kế hoạch đang thực hiện. Nội dung đang nhập được giữ; hãy tải lại phiếu.');
      }
      const tz = Session.getScriptTimeZone();
      const day = function(value) {
        const parsed = parseDateSafe(value);
        if (!parsed || isNaN(parsed.getTime())) throw new Error('Ngày gia hạn không hợp lệ.');
        const text = String(value || '').trim();
        const format = /^\d{4}-\d{2}-\d{2}$/.test(text) ? 'yyyy-MM-dd' : /^\d{2}\/\d{2}\/\d{4}$/.test(text) ? 'dd/MM/yyyy' : '';
        if (format && Utilities.formatDate(parsed, tz, format) !== text) throw new Error('Ngày gia hạn không hợp lệ.');
        return new Date(parsed.getFullYear(), parsed.getMonth(), parsed.getDate());
      };
      const logs = getSheetDataOptimized_(SHEET_NAMES.LS_GH).filter(row => String(row.Ma_NK_Ref || '').trim() === maNk);
      const latest = logs.slice().sort(function(a, b) {
        return parseDateSafe(b.Ngay_Gio_Ghi_Nhan) - parseDateSafe(a.Ngay_Gio_Ghi_Nhan) || Number(b.Lan_Gia_Han_Thu || 0) - Number(a.Lan_Gia_Han_Thu || 0);
      })[0];
      const currentEnd = day(latest ? latest.Ngay_KT_Moi : repair.Ngay_KH_KT_SC_BD);
      if (day(data.ngayKT_Cu).getTime() !== currentEnd.getTime()) {
        throw new Error('Hạn hiện tại đã đổi thành ' + Utilities.formatDate(currentEnd, tz, 'dd/MM/yyyy') + '. Nội dung đang nhập được giữ; hãy tải lại phiếu trước khi gia hạn.');
      }
      const newEnd = day(data.ngayKT_Moi), reason = String(data.lyDoGH || '').trim();
      if (newEnd <= currentEnd) throw new Error('Ngày KH Kết thúc MỚI phải sau Ngày KH Kết thúc hiện tại.');
      if (!reason) throw new Error('Vui lòng nhập lý do gia hạn.');
      const id = generateMaLSGH();
      const latestStamp = latest ? parseDateSafe(latest.Ngay_Gio_Ghi_Nhan).getTime() : 0;
      const row = {Ma_LSGH:id, Ma_NK_Ref:maNk, Lan_Gia_Han_Thu:logs.length + 1,
        Ngay_KT_Cu:currentEnd, Ngay_KT_Moi:newEnd, Thoi_Gian_GH:Math.round((newEnd - currentEnd) / 86400000),
        Ly_Do_GH:reason, Nguoi_Ghi_Nhan_Ref:manager.maNv, Ngay_Gio_Ghi_Nhan:new Date(Math.max(Date.now(), (isNaN(latestStamp) ? 0 : latestStamp) + 1))};
      appendRowToSheet_(SHEET_NAMES.LS_GH, row);
      logAuditActionToSheet_('CREATE', SHEET_NAMES.LS_GH, id, 'Ma_NK_Ref: ' + maNk + ', Ngay_KT_Moi: ' + Utilities.formatDate(newEnd, tz, 'dd/MM/yyyy'));
      return { success: true, message: 'Đã ghi nhận gia hạn sửa chữa.' };
    });
  } catch (e) {
    return { success: false, message: 'Lỗi khi ghi nhận gia hạn: ' + e.message };
  }
}

/**
 * Lấy tất cả các mục Lịch sử Gia hạn (LS_GH) cho một Mã NK cụ thể.
 * @param {string} maNk Mã Nhật ký Sửa chữa.
 * @returns {Array<object>} Danh sách các mục gia hạn.
 */
function getExtensionsForEdit(maNk) {
    const userSession = getCurrentUserSession();
    if (!userSession.isLoggedIn || userSession.role !== ROLE_MANAGER) {
        throw new Error("Bạn không có quyền truy cập dữ liệu này.");
    }
    
    const maNkTrimmed = String(maNk).trim();
    const lsGhData = getSheetDataOptimized_(SHEET_NAMES.LS_GH);
    
    const filteredData = lsGhData.filter(row => {
        const maNkRef = row.Ma_NK_Ref ? String(row.Ma_NK_Ref).trim() : '';
        return maNkRef === maNkTrimmed;
    })
     // THAY ĐỔI CỐT LÕI 1: Sắp xếp theo thời gian ghi nhận để tính Lan_Gia_Han_Thu
    filteredData.sort((a, b) => new Date(a.Ngay_Gio_Ghi_Nhan).getTime() - new Date(b.Ngay_Gio_Ghi_Nhan).getTime());
    
    // THAY ĐỔI CỐT LÕI 2: Map dữ liệu và tính Lan_Gia_Han_Thu
    // FIX ROOT CAUSE: Convert tất cả Date objects → ISO string "yyyy-MM-dd" trước khi return.
    // GAS không serialize Date qua google.script.run → client nhận null → null.length crash.
    // Dùng ISO format vì: (1) client dùng new Date("2026-03-10") để điền input[type=date],
    // (2) formatDisplayDate() trong _Utils xử lý ISO format đúng.
    const toISO = (val) => {
        const d = parseDateSafe(val);
        return isNaN(d.getTime()) ? '' : Utilities.formatDate(d, Session.getScriptTimeZone(), 'yyyy-MM-dd');
    };
    const finalData = filteredData.map((row, index) => ({
        Ma_LSGH: String(row.Ma_LSGH).trim(),
        Lan_Gia_Han_Thu: index + 1,
        Ngay_KT_Cu: toISO(row.Ngay_KT_Cu),           // string "yyyy-MM-dd", không phải Date
        Ngay_KT_Moi: toISO(row.Ngay_KT_Moi),         // string "yyyy-MM-dd", không phải Date
        Thoi_Gian_GH: row.Thoi_Gian_GH,
        Ly_Do_GH: String(row.Ly_Do_GH || '').trim(),
        Nguoi_Ghi_Nhan_Ref: String(row.Nguoi_Ghi_Nhan_Ref || '').trim(),
        Ngay_Gio_Ghi_Nhan: toISO(row.Ngay_Gio_Ghi_Nhan) // string, không phải Date
    }));
    return finalData;
}
/**
* Cập nhật một mục lịch sử gia hạn (LS_GH) và đồng bộ hóa toàn bộ chuỗi gia hạn (R2, R3, R4).
 * @param {string} maNk Mã Nhật ký Sửa chữa gốc.
 * @param {string} maLsGh Mã Lịch sử Gia hạn đang được sửa (mục n).
 * @param {string} ngayKTCuMoi Ngày KH Kết thúc Cũ mới (chỉ khác khi n=1).
 * @param {string} ngayKTMoiMoi Ngày KH Kết thúc Mới mới.
 * @param {number} thoiGianGHMoi Thời gian Gia hạn mới (đã tính trên Client).
 * @param {string} lyDoMoi Lý do Gia hạn mới.
 * @returns {object} Kết quả thành công/thất bại.
 */
/**
 * PHIÊN BẢN NGHIỆP VỤ NGHIÊM NGẶT: Cập nhật chuỗi gia hạn và đồng bộ hóa NK_SC.
 * Quy tắc: Tự xác định n, kiểm tra tính liên tục, cập nhật hàng liên quan (n-1, n+1, NK_SC).
 */
function updateExtensionChain(maNk, maLsGh, ngayKTCuMoi, ngayKTMoiMoi, thoiGianGHMoi, lyDoMoi) {
    requireManagerSession_();
    try {
        return runSheetWriteTransaction_(function() {
            return updateExtensionChainTransactional_(maNk, maLsGh, ngayKTCuMoi, ngayKTMoiMoi, thoiGianGHMoi, lyDoMoi);
        });
    } catch (error) {
        return { success: false, message: 'Không ghi dữ liệu vì giao dịch gia hạn bị lỗi: ' + error.message };
    }
}

function updateExtensionChainTransactional_(maNk, maLsGh, ngayKTCuMoi, ngayKTMoiMoi, thoiGianGHMoi, lyDoMoi) {
    try {
        const LS_GH_SHEET_NAME = "LS_GH";
        const NK_SC_SHEET_NAME = "NK_SC";
        
        const lsGhSheet = _getRepairSheetByName(LS_GH_SHEET_NAME);
        const nkScSheet = _getRepairSheetByName(NK_SC_SHEET_NAME);

        // ... (Logic đọc dữ liệu LS_GH và xác định n) ...
        const allData = lsGhSheet.getDataRange().getValues();
        const HEADER_ROW_INDEX = 2; 
        const DATA_START_ROW_INDEX = 3; 
        const headers = allData[HEADER_ROW_INDEX];
        const records = allData.slice(DATA_START_ROW_INDEX);

        const MA_LSGH_KEY = "Ma_LSGH"; 
        // Xác định chỉ số cột LS_GH
        const col = {
            maLsGh: headers.indexOf("Ma_LSGH"),
            maNkRef: headers.indexOf("Ma_NK_Ref"),
            ngayKTCu: headers.indexOf("Ngay_KT_Cu"),
            ngayKTMoi: headers.indexOf("Ngay_KT_Moi"),
            thoiGianGh: headers.indexOf("Thoi_Gian_GH"),
            lyDoGh: headers.indexOf("Ly_Do_GH"),
            ngayGhiNhan: headers.indexOf("Ngay_Gio_Ghi_Nhan") // Cột I (Index 8)
        };
        
        // 1. Xác định thứ tự gia hạn (n)
        const trimmedMaLsGh = String(maLsGh).trim(); 
        const nkExtensions = records
            .map((r, i) => ({ data: r, originalRow: i + DATA_START_ROW_INDEX + 1 }))
            .filter(item => String(item.data[col.maNkRef]).trim() === maNk.trim())
            .sort((a, b) => new Date(a.data[col.ngayGhiNhan]).getTime() - new Date(b.data[col.ngayGhiNhan]).getTime());

        const nIndex = nkExtensions.findIndex(item => String(item.data[col.maLsGh]).trim() === maLsGh.trim());
        if (nIndex === -1) throw new Error("Không tìm thấy mã gia hạn trong hệ thống.");

        const n = nIndex + 1; // Lần gia hạn thứ n (1, 2, 3...)
        const maxN = nkExtensions.length;
        const currentExt = nkExtensions[nIndex];
        const prevExt = n > 1 ? nkExtensions[nIndex - 1] : null;
        const nextExt = n < maxN ? nkExtensions[nIndex + 1] : null;

        const dKTCuMoi = new Date(ngayKTCuMoi);
        const dKTMoiMoi = new Date(ngayKTMoiMoi);

        // --- HÀM TIỆN ÍCH ĐỊNH DẠNG NGÀY ---
        const formatToSheetString = (dateObj) => {
            const date = (dateObj instanceof Date) ? dateObj : new Date(dateObj);
            if (isNaN(date.getTime())) return dateObj;
            const d = String(date.getDate()).padStart(2, '0');
            const m = String(date.getMonth() + 1).padStart(2, '0');
            const y = date.getFullYear();
            return `${d}/${m}/${y}`;
        };
        const formatErrorDateOnly = (dateObj) => Utilities.formatDate(dateObj, Session.getScriptTimeZone(), 'dd/MM/yyyy');
        // KẾT THÚC HÀM TIỆN ÍCH
        // Chuyển đổi ngày thành chuỗi DD/MM/YYYY để ghi vào Sheet
        const ngayKTCuMoiString = formatToSheetString(dKTCuMoi);
        const ngayKTMoiMoiString = formatToSheetString(dKTMoiMoi);

        // ====================================================================
        // KIỂM TRA RÀNG BUỘC NGHIỆP VỤ (VALIDATION)
        // ====================================================================
        
        // Ràng buộc chung: Ngày mới > Ngày cũ
        if (dKTMoiMoi <= dKTCuMoi) throw new Error(`Lỗi R1: Ngày KT Mới (${formatErrorDateOnly(dKTMoiMoi)}) phải sau Ngày KT Cũ (${formatErrorDateOnly(dKTCuMoi)}).`);

        // Ràng buộc 1: Kiểm tra tính liên tục của Ngày KT Cũ (n > 1)
        if (n > 1) {
            const dKTCuPrev = new Date(prevExt.data[col.ngayKTCu]);
            // KIỂM TRA: Ngày KT Cũ mới phải lớn hơn Ngày KT Cũ của n-1
            if (dKTCuMoi <= dKTCuPrev) {
                throw new Error(`Lỗi R3: Ngày KT Cũ (lần ${n}: ${formatErrorDateOnly(dKTCuMoi)}) phải lớn hơn Ngày KT Cũ (lần ${n-1}: ${formatErrorDateOnly(dKTCuPrev)}).`);
            }
        }
        
        // Ràng buộc 2: Kiểm tra tính liên tục của Ngày KT Mới (n < max)
        if (nextExt) {
            const dKTMoiNext = new Date(nextExt.data[col.ngayKTMoi]);
            // KIỂM TRA: Ngày KT Mới mới phải nhỏ hơn Ngày KT Mới của n+1
            if (dKTMoiMoi >= dKTMoiNext) {
                throw new Error(`Lỗi R2: Ngày KT Mới (lần ${n}: ${formatErrorDateOnly(dKTMoiMoi)}) phải nhỏ hơn Ngày KT Mới (lần ${n+1}: ${formatErrorDateOnly(dKTMoiNext)}).`);
            }
        }

        // ====================================================================
        // THỰC THI CẬP NHẬT (EXECUTION)
        // ====================================================================
        if (col.ngayKTCu === -1 || col.ngayKTMoi === -1 || col.thoiGianGh === -1 || col.lyDoGh === -1) {
            throw new Error('Cấu trúc LS_GH thiếu cột bắt buộc để cập nhật chuỗi gia hạn.');
        }
        const applyRowPatch = (sheet, rowNum, patchByColIndex) => {
            const colIndexes = Object.keys(patchByColIndex || {})
                .map(v => parseInt(v, 10))
                .filter(v => !isNaN(v) && v >= 0)
                .sort((a, b) => a - b);
            if (colIndexes.length === 0) return;
            const transactionSheetName = sheet === lsGhSheet ? SHEET_NAMES.LS_GH : SHEET_NAMES.NK_SC;
            const transactionWidth = sheet.getDataRange().getNumColumns();
            snapshotTransactionRow_(sheet, transactionSheetName, rowNum, transactionWidth);
            const minCol = colIndexes[0];
            const maxCol = colIndexes[colIndexes.length - 1];
            const range = sheet.getRange(rowNum, minCol + 1, 1, maxCol - minCol + 1);
            const values = range.getValues();
            colIndexes.forEach(ci => {
                values[0][ci - minCol] = patchByColIndex[ci];
            });
            range.setValues(values);
        };

        // 1. Cập nhật mục hiện tại (n)
        applyRowPatch(lsGhSheet, currentExt.originalRow, {
            [col.ngayKTCu]: ngayKTCuMoiString,
            [col.ngayKTMoi]: ngayKTMoiMoiString,
            [col.thoiGianGh]: thoiGianGHMoi,
            [col.lyDoGh]: lyDoMoi
        });

        // 2. Cập nhật mục trước đó (n-1) - Ràng buộc R3
        if (prevExt) {
            const newDurPrev = calculateDateDifferenceInDays(prevExt.data[col.ngayKTCu], ngayKTCuMoi);
            applyRowPatch(lsGhSheet, prevExt.originalRow, {
                [col.ngayKTMoi]: ngayKTCuMoiString,
                [col.thoiGianGh]: newDurPrev
            });
        }

        // 3. Cập nhật mục tiếp theo (n+1) - Ràng buộc R2
        if (nextExt) {
            const newDurNext = calculateDateDifferenceInDays(ngayKTMoiMoi, nextExt.data[col.ngayKTMoi]);
            applyRowPatch(lsGhSheet, nextExt.originalRow, {
                [col.ngayKTCu]: ngayKTMoiMoiString,
                [col.thoiGianGh]: newDurNext
            });
        }

        // 4. Cập nhật NK_SC (R4 và Ngày KT hiện tại)
        const nkScHeaders = nkScSheet.getDataRange().getValues()[2]; // Lấy hàng 3 (Index 2) làm tiêu đề
        const maNkColSc = 1; 
        const nkRow = findRowIndex(nkScSheet, maNk, maNkColSc);

        if (nkRow !== -1) {
            // --- SỬA LỖI R4 CỐT LÕI VÀ GIÁM SÁT TIÊU ĐỀ NK_SC ---
            const ngayKhKtScBdCol = nkScHeaders.indexOf("Ngay_KH_KT_SC_BD"); // Cột O (Index 14)
            const ngayKhBdScCol = nkScHeaders.indexOf("Ngay_KH_BD_SC"); // Cột N (Index 13)
            const tongTgCol = nkScHeaders.indexOf("Tong_TG_Du_Kien_SC"); // Cột M (Index 12)
            const ngayKhKtScCol = nkScHeaders.indexOf("Ngay_KH_KT_SC"); // Cột P (Index 15) 

            const nkPatch = {};
            // Nếu n=1, cập nhật Ngày KH KT Ban đầu (R4)
            if (n === 1 && ngayKhKtScBdCol !== -1 && ngayKhBdScCol !== -1 && tongTgCol !== -1) {
                // Lấy Ngay_KH_BD_SC gốc từ NK_SC
                const ngayKhBdScValue = nkScSheet.getRange(nkRow, ngayKhBdScCol + 1).getValue();
                const dKhBdSc = new Date(ngayKhBdScValue);
                
                // --- RÀNG BUỘC R4.1 (MỚI): Ngay_KT_Cu(1) phải lớn hơn Ngay_KH_BD_SC ---
                if (dKTCuMoi <= dKhBdSc) {
                    throw new Error(`Lỗi R4.1: Ngày KT Cũ (lần 1: ${formatErrorDateOnly(dKTCuMoi)}) phải sau Ngày KH Bắt đầu (${formatErrorDateOnly(dKhBdSc)}).`);
                }
                
                // THỰC THI CẬP NHẬT R4
                nkPatch[ngayKhKtScBdCol] = ngayKTCuMoiString;
                
                // TÍNH TOÁN LẠI TONG_TG_DU_KIEN_SC (Công thức mới)
                const diffDays = calculateDateDifferenceInDays(dKhBdSc, ngayKTCuMoi);
                nkPatch[tongTgCol] = diffDays;
            }
            // Luôn cập nhật Ngày KH KT hiện tại của NK_SC
            if (ngayKhKtScCol !== -1) {
                const finalEndDate = (n === maxN) ? ngayKTMoiMoiString : formatToSheetString(nkExtensions[maxN - 1].data[col.ngayKTMoi]);
                nkPatch[ngayKhKtScCol] = finalEndDate;
            }
            applyRowPatch(nkScSheet, nkRow, nkPatch);
        }
        invalidateSheetCaches_(SHEET_NAMES.LS_GH);
        invalidateSheetCaches_(SHEET_NAMES.NK_SC);
        logAuditActionToSheet_('UPDATE', SHEET_NAMES.LS_GH, maLsGh, `Ma_NK_Ref: ${maNk}, Ngay_KT_Moi: ${ngayKTMoiMoi}`); // THÊM AUDIT LOG: CẬP NHẬT
        return { success: true, message: "Cập nhật thành công và chuỗi gia hạn đã được đồng bộ." };

    } catch (e) {
        Logger.log(`Lỗi updateExtensionChain: ${e.message}`);
        throw e;
    }
}

/**
 * Lấy đối tượng Sheet theo tên, ném lỗi nếu không tìm thấy.
 * @param {string} sheetName Tên của Sheet.
 * @returns {GoogleAppsScript.Spreadsheet.Sheet} Đối tượng Sheet.
 */
function _getRepairSheetByName(sheetName) {
    // Giả định rằng bạn muốn thao tác trên Spreadsheet đang hoạt động
    //const ss = SpreadsheetApp.getActiveSpreadsheet();
    const ss = getSS_();
    const sheet = ss.getSheetByName(sheetName);
    if (!sheet) {
        Logger.log(`Lỗi: Không tìm thấy Sheet có tên: ${sheetName}`);
        throw new Error(`Không tìm thấy Sheet: ${sheetName}`);
    }
    return sheet;
}
/**
 * Tìm chỉ số hàng (row index) của một giá trị trong một cột cụ thể.
 * @param {GoogleAppsScript.Spreadsheet.Sheet} sheet Sheet cần tìm.
 * @param {string} value Giá trị cần tìm.
 * @param {number} colIndex Chỉ số cột (0-based) để tìm kiếm.
 * @returns {number} Chỉ số hàng (1-based) hoặc -1 nếu không tìm thấy.
 */
function findRowIndex(sheet, value, colIndex) {
    const data = sheet.getDataRange().getValues();
    const trimmedValue = String(value).trim(); 
    
    // BẮT ĐẦU TÌM KIẾM TỪ HÀNG 4 (Index 3)
    const DATA_START_INDEX = 3; 

    for (let i = DATA_START_INDEX; i < data.length; i++) { 
        const sheetValue = String(data[i][colIndex] || '').trim();
        
        if (sheetValue === trimmedValue) {
            return i + 1; // Trả về chỉ số hàng (1-based)
        }
    }
    return -1;
}

/**
 * Tính toán số ngày chênh lệch giữa hai ngày (làm tròn lên).
 * @param {Date|string} startDate Ngày bắt đầu.
 * @param {Date|string} endDate Ngày kết thúc.
 * @returns {number} Số ngày chênh lệch (làm tròn lên).
 */
function calculateDateDifferenceInDays(startDate, endDate) {
    const MS_PER_DAY = 1000 * 60 * 60 * 24;
    
    const parseDate = (dateString) => {
        if (dateString instanceof Date) return dateString;
        
        const parts = String(dateString).match(/(\d{2})\/(\d{2})\/(\d{4}) (\d{2}):(\d{2}):(\d{2})/);
        if (parts) {
            return new Date(parts[3], parts[2] - 1, parts[1], parts[4], parts[5], parts[6]);
        }
        return new Date(String(dateString).replace(' ', 'T'));
    };

    const start = parseDate(startDate);
    const end = parseDate(endDate);
    
    if (isNaN(start.getTime()) || isNaN(end.getTime())) {
        Logger.log(`Lỗi phân tích ngày: Start=${startDate}, End=${endDate}`);
        throw new Error("Lỗi định dạng ngày khi tính toán chênh lệch.");
    }

    start.setHours(0, 0, 0, 0);
    end.setHours(0, 0, 0, 0);

    const diffTime = end.getTime() - start.getTime();
    const diffDays = Math.ceil(diffTime / MS_PER_DAY); 
    
    return diffDays;
}
/**
 * Xóa một mục Lịch sử Gia hạn (LS_GH).
 * @param {string} maLsGh Mã Lịch sử Gia hạn.
 * @returns {object} Kết quả thành công/thất bại.
 */
function deleteExtension(maLsGh) {
    const userSession = getCurrentUserSession();
    if (!userSession.isLoggedIn || userSession.role !== ROLE_MANAGER) {
        throw new Error("Bạn không có quyền thực hiện chức năng này.");
    }
    
    const result = deleteRowFromSheet_(SHEET_NAMES.LS_GH, 'Ma_LSGH', String(maLsGh).trim());
    
    if (result.success) {
        logAuditActionToSheet_('DELETE', SHEET_NAMES.LS_GH, maLsGh); // THÊM AUDIT LOG: XÓA
        return { success: true, message: `Đã xóa Gia hạn ${maLsGh} thành công.` };
    } else {
        throw new Error(`Không tìm thấy hoặc không thể xóa Gia hạn ${maLsGh}.`);
    }
}

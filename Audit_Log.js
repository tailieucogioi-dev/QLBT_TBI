/**
 * Ghi lại hành động quan trọng vào Sheet Audit Log vĩnh viễn theo mô hình Phiên làm việc.
 * @param {string} action Hành động (LOGIN, LOGOUT, CREATE, UPDATE, DELETE).
 * @param {string} sheetName Tên sheet bị ảnh hưởng (hoặc 'SYSTEM' cho Login/Logout).
 * @param {string} pkValue Giá trị khóa chính của bản ghi (Ma_NV cho Login/Logout).
 * @param {string} [details=''] Chi tiết bổ sung.
 */
function logAuditActionToSheet_(action, sheetName, pkValue, details = '') {
  const inWriteTransaction = typeof ACTIVE_SHEET_WRITE_TRANSACTION_ !== 'undefined' && ACTIVE_SHEET_WRITE_TRANSACTION_;
  const lock = inWriteTransaction ? null : LockService.getScriptLock();
  
  // THAY ĐỔI CỐT LÕI: Xác định người thực hiện mà không gây ra vòng lặp vô tận
  let maNv = 'SYSTEM';
  let role = 'N/A';

  if (action === 'LOGIN' || action === 'LOGOUT') {
      maNv = pkValue || 'SYSTEM';
      if (action === 'LOGIN' && details.includes('Vai_Tro:')) {
          role = details.split('Vai_Tro:')[1].trim();
      } else if (action === 'LOGOUT') {
          // Khi LOGOUT, thông tin vai trò có thể lấy từ UserProperties trước khi bị xóa
          role = PropertiesService.getUserProperties().getProperty('currentUserRole') || 'N/A';
      }
  } else {
      try {
          // Đối với các hành động dữ liệu khác, mới cần check session một cách an toàn
          const userSession = getCurrentUserSession();
          maNv = userSession.maNv || 'SYSTEM';
          role = userSession.role || 'N/A';
      } catch (e) {
          Logger.log(`AuditLog: Could not get user session for action ${action}. Error: ${e.message}`);
          // Nếu session đã hết hạn hoặc có lỗi, cố gắng lấy từ properties
          maNv = PropertiesService.getUserProperties().getProperty('currentUserMaNV') || 'SYSTEM';
          role = PropertiesService.getUserProperties().getProperty('currentUserRole') || 'N/A';
      }
  }

  try {
    if (lock) lock.waitLock(30000);

    const ss = SpreadsheetApp.openById(SPREADSHEET_ID);
    const sheet = ss.getSheetByName(SHEET_NAMES.LS_AUDIT_LOG);
    if (!sheet) {
      Logger.log(`CRITICAL ERROR: Sheet LS_AUDIT_LOG không tồn tại.`);
      throw new Error(`Sheet LS_AUDIT_LOG không tồn tại.`);
    }

     
    // 1. Đọc dải dữ liệu giới hạn (TỐI ƯU HÓA: Chỉ đọc 300 dòng cuối)
    const lastRowAll = sheet.getLastRow();
    const lastColAll = sheet.getLastColumn();
    const headers = sheet.getRange(3, 1, 1, lastColAll).getValues()[0].map(h => String(h).trim());
    
    // HÀM TIỆN ÍCH: Tìm chỉ số cột 0-based
    const findColIndex = (targetHeader) => {
        const index = headers.findIndex(h => String(h).trim().toUpperCase() === targetHeader.toUpperCase());
        return index;
    };
    
    // Xác định chỉ số cột 0-based
    const colIndex = {
      maNv: findColIndex('Ma_NV_Ref'),
      ngayOut: findColIndex('Ngay_Gio_OUT'), 
      sheetAnhHuong: findColIndex('Sheet_Bi_Anh_Huong'),
      chiTiet: findColIndex('Chi_Tiet'),
      stt: findColIndex('STT'),
      ngayIn: findColIndex('Ngay_Gio_IN'),
      vaiTro: findColIndex('Vai_Tro')
    };

    let activeRowIndex = -1; // Số hàng 1-based thực tế trên Sheet
    let allDataChunk = [];
    let startRowChunk = 4;

    if (lastRowAll >= 4) {
        // Chỉ đọc 150 dòng cuối cùng để tìm phiên hoạt động (Tối ưu hóa hơn nữa theo yêu cầu)
        startRowChunk = Math.max(4, lastRowAll - 150 + 1);
        const numRowsChunk = lastRowAll - startRowChunk + 1;
        allDataChunk = sheet.getRange(startRowChunk, 1, numRowsChunk, lastColAll).getValues();
        
        // 2. Tìm dòng Audit Log đang hoạt động (Ngay_Gio_OUT trống)
        for (let i = allDataChunk.length - 1; i >= 0; i--) { 
          const maNvInLog = String(allDataChunk[i][colIndex.maNv]).trim();
          const ngayOutValue = allDataChunk[i][colIndex.ngayOut]; 
          
          if (maNvInLog === maNv && (!ngayOutValue || String(ngayOutValue).trim() === '')) {
            activeRowIndex = startRowChunk + i; // Chuyển về tọa độ hàng 1-based của Sheet
            break;
          }
        }
    }

    const lastDataRowArray = allDataChunk.length > 0 ? allDataChunk[allDataChunk.length - 1] : null;
    const lastStt = lastDataRowArray ? lastDataRowArray[colIndex.stt] : (lastRowAll > 3 ? sheet.getRange(lastRowAll, colIndex.stt + 1).getValue() : 0);
    // LỆNH GIÁM SÁT CỐT LÕI
    Logger.log(`[DEBUG_AUDIT_LOGOUT] Action: ${action}, MaNV: ${maNv}, ActiveRowIndex: ${activeRowIndex}`);
    if (action === 'LOGIN') {
      // TẠO DÒNG MỚI (Phiên làm việc mới)
      const nextStt = (parseInt(lastStt) || 0) + 1;
      
      const newRow = new Array(headers.length).fill('');
      newRow[colIndex.stt] = nextStt;
      newRow[colIndex.maNv] = formatAsText(maNv); 
      newRow[colIndex.vaiTro] = role;
      newRow[colIndex.ngayIn] = new Date();
      newRow[colIndex.ngayOut] = ''; 
      newRow[colIndex.sheetAnhHuong] = 'SYSTEM'; 
      newRow[colIndex.chiTiet] = `LOGIN: ${role}`;
      
      const targetRow = sheet.getLastRow() + 1;
      sheet.getRange(targetRow, 1, 1, newRow.length).setValues([newRow]);
      recordTransactionAppend_(sheet, SHEET_NAMES.LS_AUDIT_LOG, targetRow);
      
    } else if (action === 'LOGOUT') {
      // CẬP NHẬT DÒNG ĐANG HOẠT ĐỘNG
      if (activeRowIndex !== -1) {
        const rowRange = sheet.getRange(activeRowIndex, 1, 1, headers.length);
        const rowValues = rowRange.getValues();
        snapshotTransactionRow_(sheet, SHEET_NAMES.LS_AUDIT_LOG, activeRowIndex, headers.length);
        rowValues[0][colIndex.ngayOut] = new Date();
        rowRange.setValues(rowValues);
        Logger.log(`[DEBUG_AUDIT_LOGOUT] LOGOUT SUCCESS: Updated Row ${activeRowIndex} (Ngay_Gio_OUT).`);
      } else {
        Logger.log(`[DEBUG_AUDIT_LOGOUT] LOGOUT FAIL: Không tìm thấy dòng có Ngay_Gio_OUT trống.`);
      }
      
    } else if (activeRowIndex !== -1) {
      // CẬP NHẬT HÀNH ĐỘNG DỮ LIỆU (CREATE/UPDATE/DELETE)
      const rowNum = activeRowIndex;
      const currentRow = sheet.getRange(rowNum, 1, 1, headers.length).getValues()[0];
      
      // 1. Tích lũy Sheet_Bi_Anh_Huong
      let currentSheets = String(currentRow[colIndex.sheetAnhHuong]).split(',').map(s => s.trim()).filter(s => s);
      currentSheets = currentSheets.filter(s => s !== 'SYSTEM'); 
      
      if (!currentSheets.includes(sheetName)) {
        currentSheets.push(sheetName);
      }
      const newSheetList = currentSheets.join(', ');
      
      // 2. Tích lũy Chi_Tiet
      let currentDetails = String(currentRow[colIndex.chiTiet]).trim();
      const formattedPkValue = formatAsText(pkValue); 
      if (currentDetails.startsWith('LOGIN:')) {
        currentDetails = ''; 
      }
      const newDetailEntry = `${action} ${sheetName} PK:${formattedPkValue} (${details})`; 
      const newChiTiet = currentDetails ? `${currentDetails} | ${newDetailEntry}` : newDetailEntry;
      
      // 3. Thực hiện cập nhật
      const rowRange = sheet.getRange(rowNum, 1, 1, headers.length);
      const rowValues = rowRange.getValues();
      snapshotTransactionRow_(sheet, SHEET_NAMES.LS_AUDIT_LOG, rowNum, headers.length);
      rowValues[0][colIndex.sheetAnhHuong] = newSheetList;
      rowValues[0][colIndex.chiTiet] = newChiTiet;
      rowRange.setValues(rowValues);
    }
    
    invalidateSheetCaches_(SHEET_NAMES.LS_AUDIT_LOG);
    Logger.log(`AUDIT: [${maNv} - ${role}] - ${action} - Sheet: ${sheetName} - PK: ${pkValue} - Details: ${details}`);
    
  } catch (e) {
    Logger.log(`CRITICAL ERROR: Lỗi khi ghi Audit Log vào Sheet: ${e.message}`);
  } finally {
    if (lock && lock.hasLock()) {
      lock.releaseLock();
    }
  }
}

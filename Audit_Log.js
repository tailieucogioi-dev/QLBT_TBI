/**
 * Ghi lại hành động quan trọng vào Sheet Audit Log vĩnh viễn theo mô hình Phiên làm việc.
 * @param {string} action Hành động (LOGIN, LOGOUT, CREATE, UPDATE, DELETE).
 * @param {string} sheetName Tên sheet bị ảnh hưởng (hoặc 'SYSTEM' cho Login/Logout).
 * @param {string} pkValue Giá trị khóa chính của bản ghi (Ma_NV cho Login/Logout).
 * @param {string} [details=''] Chi tiết bổ sung.
 */
const AUDIT_ACTIVE_ROW_CACHE_PREFIX_ = 'audit_active_row_v1_';
const AUDIT_ACTIVE_ROW_CACHE_TTL_SECONDS_ = 21600;

function getAuditActiveRowCacheKey_(maNv) {
  return AUDIT_ACTIVE_ROW_CACHE_PREFIX_ + String(maNv || '').trim().replace(/[^A-Za-z0-9_-]/g, '_');
}

function cacheAuditActiveRow_(maNv, rowNumber) {
  if (!maNv || !rowNumber) return;
  try {
    CacheService.getScriptCache().put(getAuditActiveRowCacheKey_(maNv), String(rowNumber), AUDIT_ACTIVE_ROW_CACHE_TTL_SECONDS_);
  } catch (e) {}
}

function removeAuditActiveRowCache_(maNv) {
  try { CacheService.getScriptCache().remove(getAuditActiveRowCacheKey_(maNv)); } catch (e) {}
}


// Chỉ tồn tại trong lượt gọi API; lỗi audit ngoài giao dịch không làm người dùng lưu lại dữ liệu đã ghi.
var AUDIT_WRITE_WARNINGS_ = [];

function logAuditActionToSheet_(action, sheetName, pkValue, details = '', auditSession) {
  const invoke = () => logAuditActionsToSheet_MeasuredImpl_([{action:action,sheetName:sheetName,pkValue:pkValue,details:details}], auditSession);
  return typeof operationPerformanceStage_ === 'function' ? operationPerformanceStage_('auditMs', invoke) : invoke();
}

/** Gộp các hành động cùng giao dịch vào một lần ghi; giữ nguyên từng mục Chi_Tiet. */
function logAuditActionsToSheet_(entries) {
  const invoke = () => logAuditActionsToSheet_MeasuredImpl_(entries);
  return typeof operationPerformanceStage_ === 'function' ? operationPerformanceStage_('auditMs', invoke) : invoke();
}

function logAuditActionToSheet_MeasuredImpl_(action, sheetName, pkValue, details = '') {
  return logAuditActionsToSheet_MeasuredImpl_([{action:action,sheetName:sheetName,pkValue:pkValue,details:details}]);
}

function logAuditActionsToSheet_MeasuredImpl_(entries, auditSession) {
  if (!Array.isArray(entries) || !entries.length) return {success:true};
  const first = entries[0], action = first.action;
  const inWriteTransaction = typeof ACTIVE_SHEET_WRITE_TRANSACTION_ !== 'undefined' && ACTIVE_SHEET_WRITE_TRANSACTION_;
  const lock = inWriteTransaction ? null : LockService.getScriptLock();
  try {
    if (lock) lock.waitLock(30000);
    let session = auditSession || null;
    if (!session) { try { session = getCurrentUserSession(); } catch (ignore) {} }
    const props = PropertiesService.getUserProperties();
    const maNv = String(action === 'LOGIN' || action === 'LOGOUT' ? first.pkValue || 'SYSTEM' : session && session.maNv || props.getProperty('currentUserMaNV') || 'SYSTEM').trim();
    let role = action === 'LOGIN' && String(first.details).includes('Vai_Tro:')
      ? String(first.details).split('Vai_Tro:')[1].trim()
      : session && session.role || props.getProperty('currentUserRole') || 'N/A';
    const token = String(session && session.sessionToken || '');
    const registered = token && typeof readRegisteredSession_ === 'function' ? readRegisteredSession_(maNv) : null;
    if (action !== 'LOGIN' && registered && registered.role) role = registered.role;
    if (token && typeof readRegisteredSession_ === 'function' && (!registered || registered.token !== token)) {
      throw new Error('Phiên đã kết thúc hoặc được thay thế; không cập nhật nhật ký phiên khác.');
    }
    const boundSession = !!(registered && typeof writeRegisteredSession_ === 'function');
    const ss = typeof getSS_ === 'function' ? getSS_() : SpreadsheetApp.openById(SPREADSHEET_ID);
    const sheet = ss.getSheetByName(SHEET_NAMES.LS_AUDIT_LOG);
    if (!sheet) throw new Error('Không tìm thấy sheet LS_AUDIT_LOG.');
    const lastRow = sheet.getLastRow(), width = sheet.getLastColumn();
    const headers = sheet.getRange(3,1,1,width).getValues()[0].map(h=>String(h).trim());
    const index = {};
    ['STT','Ma_NV_Ref','Vai_Tro','Ngay_Gio_IN','Ngay_Gio_OUT','Sheet_Bi_Anh_Huong','Chi_Tiet'].forEach(h=>{
      index[h] = headers.findIndex(value=>value.toUpperCase() === h.toUpperCase());
      if (index[h] < 0) throw new Error('LS_AUDIT_LOG thiếu cột ' + h + '.');
    });
    const openedMs = boundSession && Date.parse(registered.loginAt);
    const binding = boundSession && registered.auditBinding;
    let rowNumber = -1, values = null;
    const isOpen = row => String(row[index.Ma_NV_Ref] || '').trim() === maNv && !row[index.Ngay_Gio_OUT];
    const timeMs = value => value instanceof Date ? value.getTime() : Date.parse(value);
    if (binding && binding.row >= 4 && binding.row <= lastRow) {
      const candidate = sheet.getRange(binding.row,1,1,width).getValues()[0];
      if (isOpen(candidate) && String(candidate[index.STT]) === String(binding.stt) && timeMs(candidate[index.Ngay_Gio_IN]) === binding.openedAt) {
        rowNumber = binding.row; values = candidate;
      }
    }
    // Liên kết phiên bền vững ở Script Properties, cache chỉ hỗ trợ phiên cũ.
    if (rowNumber < 0 && (!boundSession || !binding) && action !== 'LOGIN') {
      let cachedRow = 0;
      try { cachedRow = Number(CacheService.getScriptCache().get(getAuditActiveRowCacheKey_(maNv))) || 0; } catch (ignore) {}
      if (cachedRow >= 4 && cachedRow <= lastRow) {
        const candidate = sheet.getRange(cachedRow,1,1,width).getValues()[0];
        if (isOpen(candidate) && (!boundSession || timeMs(candidate[index.Ngay_Gio_IN]) >= openedMs)) { rowNumber=cachedRow; values=candidate; }
      }
    }
    if (rowNumber < 0 && lastRow >= 4 && (boundSession || action !== 'LOGIN')) {
      // Phiên đã liên kết vẫn tìm được nếu dòng bị dịch chuyển khi lưu trữ.
      const start = binding ? 4 : Math.max(4,lastRow-149);
      const tail = sheet.getRange(start,1,lastRow-start+1,width).getValues();
      for (let i=tail.length-1;i>=0;i--) {
        const candidate = tail[i];
        const matchesSession = !boundSession || (binding
          ? String(candidate[index.STT]) === String(binding.stt) && timeMs(candidate[index.Ngay_Gio_IN]) === binding.openedAt
          : timeMs(candidate[index.Ngay_Gio_IN]) >= openedMs);
        if (isOpen(candidate) && matchesSession) { rowNumber=start+i; values=candidate.slice(); break; }
      }
    }
    if (action === 'LOGIN' && rowNumber >= 4) {
      if (boundSession && (!binding || binding.row !== rowNumber)) {
        registered.auditBinding = {row:rowNumber,stt:values[index.STT],openedAt:timeMs(values[index.Ngay_Gio_IN])};
        writeRegisteredSession_(registered);
      }
      return {success:true,alreadyRecorded:true};
    }
    let append = false;
    if (rowNumber < 0) {
      if (action === 'LOGOUT' && !boundSession) { removeAuditActiveRowCache_(maNv); return {success:true,alreadyClosed:true}; }
      const lastStt = lastRow > 3 ? sheet.getRange(lastRow,index.STT+1).getValue() : 0;
      values = new Array(width).fill('');
      values[index.STT] = (parseInt(lastStt) || 0) + 1;
      values[index.Ma_NV_Ref] = maNv; values[index.Vai_Tro] = role;
      values[index.Ngay_Gio_IN] = openedMs ? new Date(openedMs) : new Date();
      values[index.Sheet_Bi_Anh_Huong] = 'SYSTEM'; values[index.Chi_Tiet] = 'LOGIN: ' + role;
      rowNumber = Math.max(4,lastRow+1); append = true;
    }
    const original = values.slice();
    if (action === 'LOGOUT') values[index.Ngay_Gio_OUT] = new Date();
    else if (action !== 'LOGIN') {
      let sheets = String(values[index.Sheet_Bi_Anh_Huong]).split(',').map(s=>s.trim()).filter(s=>s && s !== 'SYSTEM');
      let detail = String(values[index.Chi_Tiet]).trim();
      if (detail.startsWith('LOGIN:')) detail = '';
      entries.forEach(entry=>{
        if (!sheets.includes(entry.sheetName)) sheets.push(entry.sheetName);
        const text = entry.action + ' ' + entry.sheetName + ' PK:' + formatAsText(entry.pkValue) + ' (' + (entry.details || '') + ')';
        detail = detail ? detail + ' | ' + text : text;
      });
      values[index.Sheet_Bi_Anh_Huong] = sheets.join(', '); values[index.Chi_Tiet] = detail;
    }
    if (!append) snapshotTransactionRowValues_(sheet,SHEET_NAMES.LS_AUDIT_LOG,rowNumber,width,original);
    prepareEmployeeCodeColumnsForWrite_(sheet,headers,rowNumber,1);
    sheet.getRange(rowNumber,1,1,width).setValues([values]);
    if (append) recordTransactionAppend_(sheet,SHEET_NAMES.LS_AUDIT_LOG,rowNumber);
    if (boundSession) {
      registered.auditBinding = {row:rowNumber,stt:values[index.STT],openedAt:timeMs(values[index.Ngay_Gio_IN])};
      writeRegisteredSession_(registered);
    }
    if (action === 'LOGOUT') removeAuditActiveRowCache_(maNv); else cacheAuditActiveRow_(maNv,rowNumber);
    invalidateSheetCaches_(SHEET_NAMES.LS_AUDIT_LOG);
    return {success:true};
  } catch (error) {
    Logger.log('CRITICAL ERROR: Lỗi khi ghi Audit Log vào Sheet: ' + error.message);
    if (inWriteTransaction) throw new Error('Chưa lưu giao dịch vì không ghi được nhật ký: ' + error.message);
    AUDIT_WRITE_WARNINGS_.push(error.message);
    return {success:false,message:'Chưa ghi được nhật ký: ' + error.message};
  } finally {
    if (lock && lock.hasLock()) lock.releaseLock();
  }
}

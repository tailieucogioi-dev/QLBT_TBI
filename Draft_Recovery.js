// Biên nhận lưu bền vững; không lưu token hoặc toàn bộ nội dung bản nháp trên máy chủ.
const DRAFT_REQUEST_METHODS_ = Object.freeze(['submitStartRepair','submitStartRepairForBacklog','submitAdditionalRepair','submitEndRepair','submitEndRepairBatch','submitHourLog','importHourLogBatch','saveEmployeeRecord','startEngineOverhaul']);
const DRAFT_REQUEST_PREFIX_ = 'QLBT_DRAFT_REQUEST_V1_';
const DRAFT_REQUEST_SHEET_ = '_QLBT_SAVE_REQUESTS';
var DRAFT_REQUEST_EXECUTION_ = null;

function draftRequestHash_(value) {
  return Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, String(value), Utilities.Charset.UTF_8)
    .map(function(b) { return ('0' + ((b + 256) % 256).toString(16)).slice(-2); }).join('');
}

function draftRequestSheet_(create) {
  const ss=typeof getSS_ === 'function'?getSS_():SpreadsheetApp.openById(SPREADSHEET_ID);
  let sheet=ss.getSheetByName(DRAFT_REQUEST_SHEET_);
  if (!sheet && create) {
    sheet=ss.insertSheet(DRAFT_REQUEST_SHEET_);
  }
  if (sheet && sheet.getLastRow() === 0 && create) {
    sheet.getRange(3,1,1,4).setValues([['Request_Key','Updated_At','State','Receipt_JSON']]);
    sheet.setFrozenRows(3);sheet.hideSheet();
  }
  if (sheet && sheet.getLastRow() === 0 && !create) return null;
  if (sheet) {
    const headers=sheet.getRange(3,1,1,4).getValues()[0];
    if (headers.join('|') !== 'Request_Key|Updated_At|State|Receipt_JSON') throw new Error('Nhật ký kết quả lưu chưa đúng cấu trúc. Nội dung chưa được gửi; hãy báo quản lý kiểm tra.');
  }
  return sheet;
}

function draftRequestRow_(sheet,key) {
  if (!sheet || sheet.getLastRow()<4) return null;
  return sheet.getRange(4,1,sheet.getLastRow()-3,1).createTextFinder(key).matchEntireCell(true).findNext();
}

function draftRequestWrite_(key, record) {
  const lock = LockService.getScriptLock();
  lock.waitLock(30000);
  try {
    const sheet=draftRequestSheet_(true),found=draftRequestRow_(sheet,key);
    draftRequestWriteRow_(sheet, found, key, record);
  } finally {lock.releaseLock();}
}

function draftRequestWriteRow_(sheet, found, key, record) {
  const rowNumber = found ? found.getRow() : Math.max(4, sheet.getLastRow() + 1);
  sheet.getRange(rowNumber, 1, 1, 4)
    .setValues([[key, new Date(record.updatedAt), record.state, JSON.stringify(record)]]);
}

function draftRequestAccess_(method) {
  if (!DRAFT_REQUEST_METHODS_.includes(method)) throw new Error('Chức năng lưu nháp không hợp lệ.');
  return method === 'saveEmployeeRecord' || method === 'submitHourLog' || method === 'importHourLogBatch' || method === 'submitStartRepairForBacklog' || method === 'startEngineOverhaul'
    ? requireManagerSession_() : requireAuthenticatedSession_([ROLE_MANAGER, ROLE_OPERATOR]);
}

function draftRequestKey_(maNv, id) {
  if (!/^\d{13}-[A-Za-z0-9_-]{16,80}$/.test(String(id || ''))) throw new Error('Mã yêu cầu lưu không hợp lệ.');
  const environment=typeof QLBT_ENVIRONMENT_CONFIG_ !== 'undefined' ? QLBT_ENVIRONMENT_CONFIG_.environment+'|'+QLBT_ENVIRONMENT_CONFIG_.spreadsheetId : 'LOCAL_TEST';
  return DRAFT_REQUEST_PREFIX_ + draftRequestHash_(environment+'|'+String(maNv) + '|' + id);
}

function draftRequestRead_(key) {
  const sheet=draftRequestSheet_(false),found=draftRequestRow_(sheet,key);
  return draftRequestReadRow_(sheet, found);
}

function draftRequestReadRow_(sheet, found) {
  if (!found) return null;
  const raw=sheet.getRange(found.getRow(),4).getValue();
  try { return JSON.parse(raw); } catch (error) { throw new Error('Biên nhận lưu bị lỗi. Hãy kiểm tra dữ liệu trước khi thao tác tiếp.'); }
}

function draftRequestResponse_(record) {
  if (record.state === 'DONE') return Object.assign({}, record.result, { recoveredRequest: true });
  if (record.state === 'REJECTED') return {success:false, code:'DRAFT_REQUEST_REJECTED', message:record.message || 'Yêu cầu chưa ghi dữ liệu. Bạn có thể kiểm tra và gửi lại.'};
  return {success:false, code:'DRAFT_REQUEST_UNCERTAIN', message:'Chưa xác định được kết quả lượt lưu trước. Nội dung vẫn được giữ; hãy kiểm tra kết quả lưu trước khi tạo lượt gửi mới.'};
}

function draftRequestCompactResult_(result) {
  const compact = {success:true, message:String(result.message || 'Đã lưu dữ liệu thành công.').slice(0,1200)};
  ['maNk','maDaiTu','hasOpenRepairs','maTd','maHs','schemaVersion'].forEach(function(key) {
    if (typeof result[key] === 'string' || typeof result[key] === 'boolean') compact[key] = result[key];
  });
  if (typeof result.imported === 'number') {
    compact.imported=result.imported;compact.skipped=Number(result.skipped)||0;
    compact.errorCount=Array.isArray(result.errors)?result.errors.length:0;
    compact.errors=(result.errors||[]).slice(0,50).map(function(e){return {row:e.row,maPt:String(e.maPt||'').slice(0,120),reason:String(e.reason||'').slice(0,500)};});
    if(compact.errorCount>compact.errors.length)compact.receiptSummary='Biên nhận hiển thị '+compact.errors.length+'/'+compact.errorCount+' dòng lỗi; dữ liệu hợp lệ đã được xử lý, không nhập lại toàn bộ file.';
  }
  if (typeof AUDIT_WRITE_WARNINGS_ !== 'undefined' && AUDIT_WRITE_WARNINGS_.length) {
    compact.auditWarning='Đã lưu dữ liệu nhưng chưa ghi được nhật ký. Không lưu lại; báo quản lý kiểm tra LS_AUDIT_LOG.';
    compact.message+=' '+compact.auditWarning;
  }
  // Các màn hình sẽ đọc lại trạng thái hiện tại khi khôi phục một biên nhận cũ.
  return compact;
}

function runDraftSaveRequest_(method, args, meta, handler) {
  const session = draftRequestAccess_(method);
  const id = String(meta && meta.requestId || '');
  const key = draftRequestKey_(session.maNv, id);
  const fingerprint = draftRequestHash_(JSON.stringify([method,args]));
  const lock = LockService.getScriptLock();
  let record;
  if (method === 'submitStartRepair') {
    if (!lock.tryLock(30000)) {
      return {
        success: false,
        code: 'DRAFT_REQUEST_BUSY',
        message: 'Hệ thống đang xử lý lượt lưu khác. Lượt này chưa ghi dữ liệu. Hãy thử lại sau ít giây.'
      };
    }
  } else {
    lock.waitLock(30000);
  }
  try {
    const sheet = draftRequestSheet_(true);
    const found = draftRequestRow_(sheet, key);
    record = draftRequestReadRow_(sheet, found);
    if (record) {
      if (record.fingerprint !== fingerprint || record.method !== method) throw new Error('Mã yêu cầu đã gắn với nội dung khác. Hãy kiểm tra lượt lưu trước.');
      return draftRequestResponse_(record);
    }
    record = {version:1,method:method,fingerprint:fingerprint,state:'PENDING',createdAt:Date.now(),updatedAt:Date.now()};
    draftRequestWriteRow_(sheet, found, key, record);
  } finally {lock.releaseLock();}

  // Không giữ khóa trong lúc gọi nghiệp vụ: các giao dịch hiện có tự lấy khóa.
  // Một lượt gọi khác cùng mã chỉ đọc PENDING và không được thực thi lần nữa.
  const previous = DRAFT_REQUEST_EXECUTION_;
  DRAFT_REQUEST_EXECUTION_ = {writeStarted:false};
  let result;
  try {
    if (method === 'submitHourLog') {
      result = runSheetWriteTransaction_(function() {
        clearExecCache();
        const saved=handler.apply(null,args);
        if (saved && saved.success === false && DRAFT_REQUEST_EXECUTION_.writeStarted) {
          const error=new Error(saved.message || 'Không ghi trọn lô giờ hoạt động.');
          error.draftRollback=true; throw error;
        }
        return saved;
      });
    } else result = handler.apply(null,args);
    if (result && result.success === true) {
      record.state='DONE'; record.result=draftRequestCompactResult_(result);
    } else {
      // Ghi giờ có bước ghi trực tiếp: lỗi sau bước đó chưa bảo đảm hoàn tác.
      const unsafe = method === 'submitHourLog' && DRAFT_REQUEST_EXECUTION_.writeStarted
        || typeof QLBT_RECOVERY_WRITE_FAILED_ !== 'undefined' && QLBT_RECOVERY_WRITE_FAILED_;
      record.state=unsafe?'UNCERTAIN':'REJECTED';
      record.message=String(result && result.message || 'Chưa ghi dữ liệu.').slice(0,1200);
      if (unsafe) result=draftRequestResponse_(record);
    }
  } catch(error) {
    // Khi không có phản hồi nghiệp vụ rõ ràng, giữ PENDING/UNCERTAIN và chặn gửi lặp.
    record.message=String(error.message || error).slice(0,1200);
    if (error.draftRollback && !(typeof QLBT_RECOVERY_WRITE_FAILED_ !== 'undefined' && QLBT_RECOVERY_WRITE_FAILED_)) {
      record.state='REJECTED';result={success:false,message:record.message};
    } else {record.state='UNCERTAIN';throw error;}
  } finally {
    DRAFT_REQUEST_EXECUTION_=previous;
    record.updatedAt=Date.now();
    try {draftRequestWrite_(key, record);}
    catch(receiptError) {
      // PENDING đã ghi trước nghiệp vụ vẫn còn, không mở đường chạy lại yêu cầu.
      if (result && result.success === true) result.receiptWarning='Đã lưu nhưng chưa cập nhật được biên nhận. Không gửi lại; kiểm tra dữ liệu nếu cần.';
    }
  }
  return result;
}

function markDraftSaveWriteStarted_() {
  if (DRAFT_REQUEST_EXECUTION_) DRAFT_REQUEST_EXECUTION_.writeStarted=true;
}

function getDraftSaveRequestStatus(requestId, method) {
  const session=draftRequestAccess_(String(method || ''));
  const record=draftRequestRead_(draftRequestKey_(session.maNv,requestId));
  if (!record) return {state:'NOT_FOUND'};
  if (record.method !== method) throw new Error('Yêu cầu lưu không khớp chức năng.');
  const result=draftRequestResponse_(record);
  if (record.state === 'DONE' && typeof getClientDataVersions_ === 'function') result.dataVersions=getClientDataVersions_();
  return {state:record.state,result:result,updatedAt:record.updatedAt};
}

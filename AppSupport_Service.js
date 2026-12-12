const APP_ISSUE_SHEET_ = 'LOI_UNG_DUNG';
const APP_ISSUE_HEADERS_ = Object.freeze(['Ma_Bao_Cao','Khoa_Nhan_Dien','Thoi_Diem','Loai_Ghi_Nhan','Ma_NV_Ref','Chuc_Nang','Thao_Tac','Ma_Tham_Chieu','Phien_Ban_App','Thong_Bao_App','Noi_Dung','Minh_Chung','Trang_Thai','Ghi_Chu_Xu_Ly','Ngay_Cap_Nhat']);
const APP_ISSUE_TYPES_ = Object.freeze(['Lỗi tự động','Báo lỗi','Tình huống chưa hỗ trợ','Góp ý']);
const APP_ISSUE_STATUSES_ = Object.freeze(['Mới nhận','Đang xử lý','Cần bổ sung']);
const APP_ISSUE_TZ_ = 'Asia/Ho_Chi_Minh';
const APP_ISSUE_FILE_LIMITS_ = Object.freeze({count:10,each:10*1024*1024,total:20*1024*1024});

function appIssueFunction_(data) {
  if(data.functionSelection!==true)return appIssueText_(data.functionName,120); // Compatibility with queued .1/.2 reports.
  const name=String(data.functionName||'');
  if(name==='OTHER'){
    const other=appIssueRedact_(data.functionOther,100);
    if(!other)throw new Error('Vui lòng nhập chức năng khác.');return 'Khác: '+other;
  }
  const allowed=MANAGER_VIEW_NAMES.concat(OPERATOR_VIEW_NAMES,typeof VIEW_HTML_CACHE_VERSIONS==='undefined'?[]:Object.keys(VIEW_HTML_CACHE_VERSIONS),['MaintenanceForecast']);
  if(allowed.indexOf(name)<0)throw new Error('Vui lòng chọn chức năng trong danh sách hoặc chọn Khác.');
  return name;
}
function appIssueEvidence_(raw) {
  const text=String(raw||'').trim();
  if(!text)return {links:[],files:[]};
  if(text.charAt(0)==='{'){
    const value=JSON.parse(text);
    if(value.v!==1||!Array.isArray(value.files)||!Array.isArray(value.links))throw new Error('Danh sách minh chứng không hợp lệ.');
    return value;
  }
  return {links:text.split(/\s+/).filter(Boolean),files:[]};
}
function appIssuePrepareFiles_(files) {
  if(files==null)return [];
  if(!Array.isArray(files)||files.length>APP_ISSUE_FILE_LIMITS_.count)throw new Error('Mỗi báo cáo tối đa 10 tệp.');
  let total=0;
  return files.map(function(f){
    const name=String(f&&f.name||'').trim(),mime=String(f&&f.mimeType||''),base64=String(f&&f.base64||'');
    if(!name||name.length>255||!base64||base64.length>Math.ceil(APP_ISSUE_FILE_LIMITS_.each/3)*4||!/^[A-Za-z0-9+/]*={0,2}$/.test(base64))throw new Error('Tên hoặc dữ liệu tệp không hợp lệ.');
    const bytes=Utilities.base64Decode(base64),u=bytes.slice(0,12).map(function(b){return (b+256)%256;}),ascii=function(at,n){return u.slice(at,at+n).map(function(b){return String.fromCharCode(b);}).join('');};
    const valid=mime==='application/pdf'&&ascii(0,5)==='%PDF-'||mime==='image/png'&&u.slice(0,8).join(',')==='137,80,78,71,13,10,26,10'||mime==='image/jpeg'&&u[0]===255&&u[1]===216&&u[2]===255||mime==='image/gif'&&/^GIF8[79]a$/.test(ascii(0,6))||mime==='image/webp'&&ascii(0,4)==='RIFF'&&ascii(8,4)==='WEBP';
    if(!valid)throw new Error('Chỉ nhận ảnh JPEG/PNG/GIF/WebP hoặc PDF có nội dung đúng định dạng.');
    total+=bytes.length;if(!bytes.length||bytes.length>APP_ISSUE_FILE_LIMITS_.each||total>APP_ISSUE_FILE_LIMITS_.total)throw new Error('Mỗi tệp tối đa 10 MB, tổng tối đa 20 MB.');
    return {name:name,mimeType:mime,size:bytes.length,hash:appIssueHash_(base64),bytes:bytes};
  });
}
function appIssueUploadFiles_(files,created) {
  if(!files.length)return [];
  const props=PropertiesService.getScriptProperties(),key='QLBT_APP_ISSUE_FOLDER_'+getSS_().getId(),id=props.getProperty(key);
  const folder=id?DriveApp.getFolderById(id):DriveApp.createFolder('QLBT_TBI_Minh_chung_loi_app');
  if(!id)props.setProperty(key,folder.getId());
  return files.map(function(f){const file=folder.createFile(Utilities.newBlob(f.bytes,f.mimeType,f.name));created.push(file.getId());return {fileId:file.getId(),name:f.name,mimeType:f.mimeType,size:f.size,hash:f.hash};});
}
function getAppIssueFile(reportId,fileId) {
  requireManagerSession_();
  const row=appIssueRows_().find(function(r){return String(r.Ma_Bao_Cao)===String(reportId);});
  const ref=row&&appIssueEvidence_(row.Minh_Chung).files.find(function(f){return f.fileId===String(fileId);});
  if(!ref)throw new Error('Tệp không thuộc báo cáo này hoặc báo cáo không còn trong danh sách.');
  const file=DriveApp.getFileById(ref.fileId),bytes=file.getBlob().getBytes();
  if(bytes.length>APP_ISSUE_FILE_LIMITS_.each)throw new Error('Tệp quá lớn để tải trong app.');
  return {name:ref.name,mimeType:ref.mimeType,base64:Utilities.base64Encode(bytes)};
}

function appIssueText_(value, limit) {
  return String(value == null ? '' : value).trim().slice(0,limit || 12000);
}
function appIssueRedact_(value, limit) {
  return appIssueText_(value,limit)
    .replace(/\bBearer\s+[A-Za-z0-9._~+\/-]+/gi,'Bearer [ẩn]')
    .replace(/(["']?(?:access_?token|refresh_?token|session_?token|password|mat_khau|mật khẩu)["']?\s*[=:]\s*)(?:"[^"]*"|'[^']*'|[^\s&,;]+)/gi,'$1[ẩn]')
    .replace(/([?&](?:token|key|auth|code)=)[^&#\s]+/gi,'$1[ẩn]');
}
function appIssueHash_(value) {
  return Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256,String(value),Utilities.Charset.UTF_8)
    .map(function(b){return ('0'+((b+256)%256).toString(16)).slice(-2);}).join('');
}
function appIssueGetSheet_() {
  const sheet=getSS_().getSheetByName(APP_ISSUE_SHEET_);
  if(!sheet)throw new Error('Chưa có sheet LOI_UNG_DUNG. Quản lý cần tạo sheet và dán đúng 15 tiêu đề vào hàng 3.');
  return sheet;
}
function appIssueValidateHeaders_(values) {
  const headers=(values||[]).map(function(v){return String(v||'').trim();});
  if(headers.length!==APP_ISSUE_HEADERS_.length||headers.some(function(h,i){return h!==APP_ISSUE_HEADERS_[i];}))throw new Error('Sheet LOI_UNG_DUNG chưa đúng 15 cột đã duyệt ở hàng 3. Chưa thay đổi dữ liệu.');
}
function appIssueSheet_() {
  const sheet=appIssueGetSheet_();
  const width=sheet.getLastColumn();
  appIssueValidateHeaders_(sheet.getLastRow()>=3&&width?sheet.getRange(3,1,1,width).getValues()[0]:[]);
  return sheet;
}
function appIssueRows_() {
  const sheet=appIssueGetSheet_(),lastRow=sheet.getLastRow(),width=sheet.getLastColumn();
  const allRows=lastRow>=3&&width===APP_ISSUE_HEADERS_.length?sheet.getRange(3,1,lastRow-2,width).getValues():[];
  appIssueValidateHeaders_(allRows[0]);
  return allRows.slice(1).map(function(values,index){
    const row={__rowNumber:index+4};APP_ISSUE_HEADERS_.forEach(function(h,i){row[h]=values[i];});return row;
  }).filter(function(row){return !!row.Ma_Bao_Cao;});
}
function appIssueSnapshot_(row) {
  return appIssueHash_(JSON.stringify(APP_ISSUE_HEADERS_.map(function(h){const v=row[h];return v instanceof Date?v.toISOString():v==null?'':v;})));
}
function appIssueModel_(row) {
  const model={};APP_ISSUE_HEADERS_.forEach(function(h){const v=row[h];model[h]=v instanceof Date?v.toISOString():String(v==null?'':v);});
  model.snapshotHash=appIssueSnapshot_(row);return model;
}
function appIssueNextId_(rows) {
  const day=Utilities.formatDate(new Date(),APP_ISSUE_TZ_,'yyMMdd'),prefix='BL-'+day+'-';
  const props=PropertiesService.getScriptProperties();let previous={};
  try{previous=JSON.parse(props.getProperty('QLBT_APP_ISSUE_SEQUENCE')||'{}');}catch(ignore){}
  let sequence=previous.day===day?Number(previous.sequence)||0:0;
  rows.forEach(function(row){const id=String(row.Ma_Bao_Cao||'');if(id.indexOf(prefix)===0)sequence=Math.max(sequence,Number(id.slice(prefix.length))||0);});
  sequence++;props.setProperty('QLBT_APP_ISSUE_SEQUENCE',JSON.stringify({day:day,sequence:sequence}));
  return prefix+String(sequence).padStart(3,'0');
}
function appIssueAutoKey_(data) {
  // Không dùng NV/PT/thời điểm/phiên bản trong khóa lỗi. Chỉ bỏ mã tham chiếu
  // đã biết và các thành phần thay đổi của cùng một lần gọi.
  let message=appIssueRedact_(data.message,5000);
  String(data.references||'').split(/[;,\n]/).forEach(function(ref){
    const value=ref.replace(/^[^:=]+[:=]\s*/,'').trim();
    if(value.length>=3)message=message.split(value).join('[tham chiếu]');
  });
  message=message.replace(/^(?:(?:Error|Exception|ScriptError):\s*)+/i,'').replace(/\b\d{4}-\d{2}-\d{2}[T ][\d:.+Z-]+/g,'[thời điểm]').replace(/\b\d{13}-[A-Za-z0-9_-]{16,80}\b/g,'[yêu cầu]').replace(/\s+/g,' ').trim();
  return 'AUTO:'+appIssueHash_(JSON.stringify([appIssueText_(data.functionName,120),appIssueText_(data.action,160),appIssueText_(data.code,120),message]));
}
function appIssueResolvedRetry_(key,version) {
  return QLBT_APP_RELEASE_.resolutions.some(function(r){
    return r.verified===true&&r.reportId&&/^[a-f0-9]{64}$/.test(String(r.snapshotHash||''))&&r.key===key&&(key.indexOf('MANUAL:')===0||r.reportedVersion===version&&version!==QLBT_APP_RELEASE_.version);
  });
}
function appIssueMatchesResolution_(row, fix) {
  return fix && fix.verified === true && row.Ma_Bao_Cao === fix.reportId &&
    row.Khoa_Nhan_Dien === fix.key && String(row.Phien_Ban_App) === String(fix.reportedVersion) &&
    appIssueSnapshot_(row) === fix.snapshotHash;
}
function appIssueRecord_(data,session,automatic) {
  const kind=automatic?'Lỗi tự động':appIssueText_(data.type,80);
  if(!automatic&&APP_ISSUE_TYPES_.slice(1).indexOf(kind)<0)throw new Error('Loại báo cáo không hợp lệ.');
  const text=appIssueRedact_(data.content,12000),message=appIssueRedact_(data.message,8000);
  const diagnostic=automatic?appIssueRedact_(data.diagnostics,3000):'';
  const storedMessage=message+(diagnostic?'\n\n'+diagnostic:'');
  if(!automatic&&!text)throw new Error('Vui lòng nhập nội dung báo lỗi hoặc góp ý.');
  if(automatic&&!message)throw new Error('Thiếu thông tin lỗi kỹ thuật.');
  const version=appIssueText_(data.version,80)||QLBT_APP_RELEASE_.version;
  const requestId=appIssueText_(data.requestId,100);
  if(!automatic&&!/^[A-Za-z0-9_-]{16,100}$/.test(requestId))throw new Error('Mã yêu cầu báo cáo không hợp lệ.');
  if(automatic&&(data.files||[]).length)throw new Error('Lỗi tự động không nhận tệp tải lên.');
  const functionName=automatic?appIssueText_(data.functionName,120):appIssueFunction_(data);
  const links=appIssueRedact_(data.evidence,2000).split(/\s+/).filter(Boolean);
  if(links.some(function(link){return !/^https?:\/\/[^\s]+$/i.test(link);}))throw new Error('Minh chứng cần là link http hoặc https, mỗi link một dòng.');
  const files=automatic?[]:appIssuePrepareFiles_(data.files),created=[];
  const key=automatic?appIssueAutoKey_(data):'MANUAL:'+appIssueHash_(session.maNv+'|'+requestId);
  try{return runSheetWriteTransaction_(function(){
    const rows=appIssueRows_();
    const existing=rows.find(function(row){
      if(String(row.Khoa_Nhan_Dien)!==key)return false;
      if(!automatic||String(row.Phien_Ban_App)===version)return true;
      // A verified old row may still be waiting for the manager's release sync.
      return !QLBT_APP_RELEASE_.resolutions.some(function(fix){return appIssueMatchesResolution_(row,fix);});
    });
    if(existing){
      const expected={Loai_Ghi_Nhan:kind,Noi_Dung:text,Chuc_Nang:functionName,Thao_Tac:appIssueText_(data.action,160),Ma_Tham_Chieu:appIssueRedact_(data.references,600),Thong_Bao_App:storedMessage,Phien_Ban_App:version};
      if(!automatic&&Object.keys(expected).some(function(k){return String(existing[k]||'')!==expected[k];}))throw new Error('Mã yêu cầu đã gắn với nội dung khác. Hãy kiểm tra lần gửi trước.');
      if(!automatic){const old=appIssueEvidence_(existing.Minh_Chung),describe=function(list){return list.map(function(f){return [f.name,f.mimeType,f.size,f.hash];});};if(JSON.stringify(old.links)!==JSON.stringify(links)||JSON.stringify(describe(old.files))!==JSON.stringify(describe(files)))throw new Error('Mã yêu cầu đã gắn với minh chứng khác. Hãy kiểm tra lần gửi trước.');}
      return {success:true,duplicate:true,maBaoCao:String(existing.Ma_Bao_Cao),message:'Đã ghi nhận báo cáo '+existing.Ma_Bao_Cao+'.'};
    }
    if(appIssueResolvedRetry_(key,version))return {success:true,resolved:true,message:'Mục này đã được bản nâng cấp xử lý.'};
    const added=appIssueUploadFiles_(files,created),evidence=added.length?JSON.stringify({v:1,links:links,files:added}):links.join('\n');
    const now=new Date(),occurred=new Date(data.occurredAt||''),id=appIssueNextId_(rows),row={Ma_Bao_Cao:id,Khoa_Nhan_Dien:key,Thoi_Diem:!isNaN(occurred.getTime())&&occurred.getTime()<=now.getTime()+300000?occurred:now,Loai_Ghi_Nhan:kind,Ma_NV_Ref:String(session.maNv||''),Chuc_Nang:functionName,Thao_Tac:appIssueText_(data.action,160),Ma_Tham_Chieu:appIssueRedact_(data.references,600),Phien_Ban_App:version,Thong_Bao_App:storedMessage,Noi_Dung:text,Minh_Chung:evidence,Trang_Thai:'Mới nhận',Ghi_Chu_Xu_Ly:'',Ngay_Cap_Nhat:now};
    appendRowToSheet_(APP_ISSUE_SHEET_,row);
    const saved=appIssueRows_().find(function(r){return String(r.Ma_Bao_Cao)===id;});
    if(!saved||String(saved.Minh_Chung||'')!==evidence)throw new Error('Chưa xác nhận lưu đủ báo cáo và minh chứng.');
    return {success:true,maBaoCao:id,message:'Đã ghi nhận báo cáo '+id+'.'};
  }, automatic || data.background===true ? {nonBlocking:true} : undefined);}catch(error){
    // Only discard files created by this attempt and proven unreferenced after rollback.
    if(created.length&&!(typeof QLBT_RECOVERY_WRITE_FAILED_!=='undefined'&&QLBT_RECOVERY_WRITE_FAILED_))try{const raw=appIssueRows_().map(function(r){return String(r.Minh_Chung||'');}).join('\n');created.forEach(function(id){if(raw.indexOf(id)<0)try{DriveApp.getFileById(id).setTrashed(true);}catch(ignore){}});}catch(ignore){}
    throw error;
  }
}
function saveAppIssue(data) {
  const session=requireManagerSession_();
  try{return appIssueRecord_(data||{},session,false);}catch(error){return {success:false,code:error.code||'',retryable:error.code==='APP_SUPPORT_BUSY',message:String(error.message||error)};}
}
function recordAppClientIssue(data) {
  const session=requireAuthenticatedSession_([ROLE_MANAGER,ROLE_OPERATOR]);
  try{return appIssueRecord_(data||{},session,true);}catch(error){return {success:false,code:error.code||'',retryable:error.code==='APP_SUPPORT_BUSY',message:String(error.message||error)};}
}
function updateAppIssue(data) {
  requireManagerSession_();
  try{return runSheetWriteTransaction_(function(){
    const row=appIssueRows_().find(function(r){return String(r.Ma_Bao_Cao)===String(data&&data.id||'');});
    if(!row)throw new Error('Báo cáo không còn trong danh sách. Hãy tải lại.');
    if(appIssueSnapshot_(row)!==String(data.snapshotHash||''))throw new Error('Báo cáo đã được cập nhật ở phiên khác. Nội dung đang nhập được giữ; hãy tải lại trước khi cập nhật.');
    if(APP_ISSUE_STATUSES_.indexOf(data.status)<0)throw new Error('Trạng thái xử lý không hợp lệ.');
    updateRowsByNumberCheckedBatch_(APP_ISSUE_SHEET_,'Ma_Bao_Cao',[{rowNumber:row.__rowNumber,pkValue:String(row.Ma_Bao_Cao),updateData:{Trang_Thai:data.status,Ghi_Chu_Xu_Ly:appIssueRedact_(data.note,12000),Ngay_Cap_Nhat:new Date()}}]);
    return {success:true,message:'Đã cập nhật '+row.Ma_Bao_Cao+'.'};
  });}catch(error){return {success:false,message:String(error.message||error)};}
}
function appIssueApplyRelease_(background) {
  const fixes=QLBT_APP_RELEASE_.resolutions.filter(function(r){return r&&r.verified===true&&r.reportId&&/^[a-f0-9]{64}$/.test(String(r.snapshotHash||''))&&r.key;});
  if(!fixes.length)return {removed:0};
  return runSheetWriteTransaction_(function(){
    const rows=appIssueRows_(),ids=[],deletions=[];
    fixes.forEach(function(fix){
      const row=rows.find(function(r){return appIssueMatchesResolution_(r,fix);});
      if(!row||ids.indexOf(row.Ma_Bao_Cao)>=0)return;
      deletions.push(row);
      ids.push(row.Ma_Bao_Cao);
    });
    deletions.sort(function(a,b){return b.__rowNumber-a.__rowNumber;}).forEach(appIssueDeleteRow_);
    if(deletions.length)invalidateSheetCaches_(APP_ISSUE_SHEET_);
    return {removed:ids.length};
  }, background ? {nonBlocking:true} : undefined);
}
function appIssueDeleteRow_(row) {
  if(!ACTIVE_SHEET_WRITE_TRANSACTION_)throw new Error('Chưa có khóa giao dịch xóa báo cáo.');
  const sheet=appIssueSheet_(),range=sheet.getRange(row.__rowNumber,1,1,APP_ISSUE_HEADERS_.length),values=range.getValues(),formulas=typeof range.getFormulas==='function'?range.getFormulas():[];
  if(String(values[0][0])!==String(row.Ma_Bao_Cao))throw new Error('Vị trí báo cáo đã thay đổi. Chưa xóa dữ liệu.');
  values[0]=values[0].map(function(v,i){return formulas[0]&&formulas[0][i]?formulas[0][i]:v;});
  const before=sheet.getLastRow();let deleted=false;
  try{sheet.deleteRow(row.__rowNumber);deleted=true;}
  catch(error){deleted=sheet.getLastRow()===before-1;throw error;}
  finally{if(deleted)ACTIVE_SHEET_WRITE_TRANSACTION_.deletedRows.push({sheet:sheet,sheetName:APP_ISSUE_SHEET_,rowNum:row.__rowNumber,width:APP_ISSUE_HEADERS_.length,values:values});}
}
function syncAppSupportRelease() {
  requireManagerSession_();
  try{const cleanup=appIssueApplyRelease_(true);return {success:true,version:QLBT_APP_RELEASE_.version,removed:cleanup.removed};}
  catch(error){return {success:false,code:error.code||'',retryable:error.code==='APP_SUPPORT_BUSY',version:QLBT_APP_RELEASE_.version,message:String(error.message||error)};}
}
function getAppSupportData() {
  requireManagerSession_();
  return {version:QLBT_APP_RELEASE_.version,rows:appIssueRows_().map(appIssueModel_)};
}

function getAppSupportExportWorkbook(tab, values) {
  requireManagerSession_();
  if (!['send', 'track'].includes(tab) || !Array.isArray(values) || values.length < 2 || values.length > 1048576 ||
      values.some(row => !Array.isArray(row) || row.length !== 15 || row.some(cell => typeof cell !== 'string' || cell.length > 32767))) {
    throw new Error('Dữ liệu xuất báo cáo Excel không hợp lệ.');
  }
  const automatic = tab === 'track';
  const name = automatic ? 'Loi-tu-dong.xlsx' : 'Bao-loi-gop-y.xlsx';
  const sheet = {
    name: automatic ? 'Lỗi tự động' : 'Báo lỗi và góp ý',
    widths: [20, 21, 23, 12, 28, 24, 20, 20, 52, 52, 42, 19, 45, 21, 45],
    autoFilter: true,
    rows: values.map((row, index) => ({ values: row, style: index === 0 ? 'header' : '' }))
  };
  const blob = buildQlbtxlsxBlob_([sheet], name);
  return {name, mimeType: QLBT_XLSX_MIME_, base64: Utilities.base64Encode(blob.getBytes())};
}
function appIssueReferences_(args) {
  const refs=[];function walk(v,depth){if(!v||typeof v!=='object'||depth>2)return;Object.keys(v).slice(0,30).forEach(function(k){if(/^(maPt|maNk|sourceMaNk|maTd|maHs|requestId)$/i.test(k)&&refs.length<8)refs.push(k+':'+appIssueText_(v[k],80));else if(typeof v[k]==='object')walk(v[k],depth+1);});}walk(args,0);return refs.join('; ');
}
function appIssueBuildServerDiagnostic_(method,error,args,isResult) {
  // Chỉ dựng metadata trong bộ nhớ: không đọc Sheet, Properties hoặc lấy khóa.
  // Trình duyệt nhận kết quả trước và gửi metadata bằng yêu cầu riêng lúc rảnh.
  if(/AppIssue|AppSupport|recordAppClientIssue/.test(method))return null;
  if(method==='updateHourLogsBatch' && error?.code==='HOUR_LOG_DUPLICATE_DAY' ||
     method==='deleteHourLog' && error?.code==='HOUR_LOG_DELETE_MISSING')return null;
  const message=String(error&&error.message||error||'');
  if(/SESSION_|không có quyền|không được phép|Vui lòng|phải sau|không được.*tương lai|không hợp lệ|Lỗi R\d/i.test(message))return null;
  if(isResult&&!/giao dịch.*bị lỗi|INTERNAL_ERROR|CRITICAL|không tìm thấy sheet|thiếu cột|Sheet .*not found|Chưa cập nhật đủ bộ mã/i.test(message))return null;
  return {functionName:appIssueText_(method,120),action:appIssueText_(method,160),code:appIssueText_(error&&error.code,120),message:appIssueRedact_(message,8000),diagnostics:appIssueRedact_(error&&error.stack,3000),references:appIssueReferences_(args),version:QLBT_APP_RELEASE_.version};
}

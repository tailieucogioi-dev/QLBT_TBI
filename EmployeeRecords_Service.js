// Hồ sơ nhân viên: thông tin tham khảo; chứng từ chính thức do bộ phận cảng lưu.
const EMPLOYEE_RECORD_HEADERS_ = Object.freeze(['Ma_HS','Loai_HS','Ma_NV_Ref','Ma_PT_Ref','Vi_Tri','Trang_Thai','Han_Theo_Doi','Ket_Qua_Theo_Doi','Thiet_Hai','Ket_Luan_Xu_Ly','Ma_HS_Lien_Quan_Ref','Tep_Dinh_Kem','Thong_Tin_Nguon','Ngay_Tao','Ngay_Cap_Nhat']);
const EMPLOYEE_DETAIL_HEADERS_ = Object.freeze(['Ma_CT_HS','Ma_HS_Ref','Loai_Ghi_Nhan','Thoi_Diem','Nguoi_Thuc_Hien','Noi_Dung','Trang_Thai','Ngay_Ghi_Nhan']);
const EMPLOYEE_RECORD_SCHEMA_VERSION_ = '15_8_20261022';
const EMPLOYEE_RECORD_TZ_ = 'Asia/Ho_Chi_Minh';
const EMPLOYEE_RECORD_STATUSES_ = Object.freeze({CANH_BAO:['Đã nhắc','Đang theo dõi','Đã khắc phục'],VI_PHAM:['Chờ xử lý','Đã hoàn tất']});
const EMPLOYEE_RECORD_FILE_TYPES_ = Object.freeze(['image/jpeg','image/png','image/gif','image/webp','application/pdf','application/msword','application/vnd.openxmlformats-officedocument.wordprocessingml.document']);

function employeeRecordText_(v) { return String(v == null ? '' : v).trim(); }
function employeeRecordActor_(s) { return employeeRecordText_(s.tenNv || s.tenNV || s.maNv); }
// Eligibility applies to every operator selection/search, and new-case writes.
// Keep the complete people catalog separately for historical case references.
function employeeRecordOperatorSuggestion_(row) {
  var key=function(v){return employeeRecordText_(v).normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/đ/gi,'d').toLowerCase().replace(/\s+/g,' ');};
  var role=key(row.Vai_Tro);
  return role==='dieu khien'||(role==='van hanh'&&/\b(?:xu ly|xl) nuoc thai\b/.test(key(row.Chuc_Danh)));
}
function employeeRecordOperatorGroup_(title) {
  var text=employeeRecordText_(title).replace(/^(?:điều\s+khiển|dieu\s+khien|vận\s+hành|van\s+hanh|tổ\s+trưởng|to\s+truong|tổ\s+phó|to\s+pho|trưởng\s+ca|truong\s+ca)(?=[\s:–-]|$)[\s:–-]*/i,'').trim();
  return text?text.charAt(0).toLocaleUpperCase('vi')+text.slice(1):'';
}
function employeeRecordRequired_(v, label, maxLength) {
  var text=employeeRecordText_(v);if(!text)throw new Error('Vui lòng nhập '+label+'.');
  if(text.length>(maxLength||15000))throw new Error(label+' quá dài.');return text;
}
function employeeRecordDate_(v, label, optional, dateOnly) {
  if((v===''||v==null)&&optional)return '';
  if(v instanceof Date&&!isNaN(v.getTime()))return new Date(v.getTime());
  var text=employeeRecordText_(v),pattern=dateOnly?'yyyy-MM-dd':"yyyy-MM-dd'T'HH:mm";
  if(!(dateOnly?/^\d{4}-\d{2}-\d{2}$/:/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/).test(text))throw new Error(label+' không hợp lệ.');
  var d;try{d=Utilities.parseDate(text,EMPLOYEE_RECORD_TZ_,pattern);}catch(e){throw new Error(label+' không hợp lệ.');}
  if(!d||isNaN(d.getTime())||Utilities.formatDate(d,EMPLOYEE_RECORD_TZ_,pattern)!==text||Number(text.slice(0,4))<2000)throw new Error(label+' không hợp lệ.');
  return d;
}
function employeeRecordFormat_(v, dateOnly) {
  if(v===''||v==null)return '';
  var d=v instanceof Date?v:new Date(v);if(isNaN(d.getTime()))throw new Error('Ngày trong dữ liệu hồ sơ không hợp lệ.');
  return Utilities.formatDate(d,EMPLOYEE_RECORD_TZ_,dateOnly?'yyyy-MM-dd':"yyyy-MM-dd'T'HH:mm");
}
function employeeRecordStamp_(v) { var d=v instanceof Date?v:new Date(v);if(isNaN(d.getTime()))throw new Error('Mốc cập nhật hồ sơ không hợp lệ.');return d.toISOString(); }
function employeeRecordReadTable_(ss, sheetName, headers, includeRows) {
  var sheet = ss.getSheetByName(sheetName);
  if (!sheet) throw new Error('Chưa khởi tạo dữ liệu Hồ sơ nhân viên. Liên hệ quản trị app.');
  var lastRow = sheet.getLastRow();
  var width = Math.max(sheet.getLastColumn(), headers.length);
  if (lastRow < 3 || width !== headers.length) throw new Error('Cấu trúc '+sheetName+' chưa đúng. Liên hệ quản trị app; chưa ghi dữ liệu.');
  var range = sheet.getRange(3, 1, includeRows ? lastRow - 2 : 1, width);
  var read = function() { return range.getValues(); };
  var values = typeof operationPerformanceStage_ === 'function' ? operationPerformanceStage_('sheetReadMs', read) : read();
  var actualHeaders = values.shift().map(employeeRecordText_);
  if (actualHeaders.length !== headers.length || actualHeaders.some(function(value, index) { return value !== headers[index]; })) {
    throw new Error('Cấu trúc '+sheetName+' chưa đúng. Liên hệ quản trị app; chưa ghi dữ liệu.');
  }
  return values.map(function(row) {
    var record = {};
    headers.forEach(function(header, index) { record[header] = row[index] == null ? '' : row[index]; });
    return record;
  });
}
function employeeRecordSchema_() {
  var ss = getSS_();
  employeeRecordReadTable_(ss, SHEET_NAMES.NDK_HO_SO, EMPLOYEE_RECORD_HEADERS_, false);
  employeeRecordReadTable_(ss, SHEET_NAMES.CHI_TIET_HS, EMPLOYEE_DETAIL_HEADERS_, false);
}
// Chạy thủ công trong Apps Script sau khi quản trị đã duyệt cập nhật. Hàm private,
// không cấp qua RPC; tạo sheet thiếu hoặc chỉnh tiêu đề sheet trống, không chuyển/xóa dữ liệu.
function setupEmployeeRecordSheets_() {
  return runSheetWriteTransaction_(function(){
    var ss=getSS_(),created=[],updated=[];
    [[SHEET_NAMES.NDK_HO_SO,EMPLOYEE_RECORD_HEADERS_],[SHEET_NAMES.CHI_TIET_HS,EMPLOYEE_DETAIL_HEADERS_]].forEach(function(def){
      var existing=ss.getSheetByName(def[0]);if(!existing)return;
      var h=existing.getLastRow()>=3?existing.getRange(3,1,1,Math.max(existing.getLastColumn(),def[1].length)).getValues()[0]:[];
      if((h.length!==def[1].length||h.some(function(x,i){return employeeRecordText_(x)!==def[1][i];}))&&existing.getLastRow()>3)throw new Error('Sheet '+def[0]+' đã có dữ liệu và cấu trúc khác. Chưa thay đổi sheet; hàm này chỉ khởi tạo sheet trống.');
    });
    [[SHEET_NAMES.NDK_HO_SO,EMPLOYEE_RECORD_HEADERS_],[SHEET_NAMES.CHI_TIET_HS,EMPLOYEE_DETAIL_HEADERS_]].forEach(function(def){
      var sh=ss.getSheetByName(def[0]),width=def[1].length;
      if(sh){
        var existingHeaders=sh.getLastRow()>=3?sh.getRange(3,1,1,Math.max(sh.getLastColumn(),width)).getValues()[0].map(employeeRecordText_):[];
        if(existingHeaders.length===width&&existingHeaders.every(function(h,i){return h===def[1][i];}))return;
        width=Math.max(sh.getLastColumn(),width);snapshotTransactionRow_(sh,def[0],3,width);updated.push(def[0]);
      }else{sh=ss.insertSheet(def[0]);created.push(def[0]);}
      var header=def[1].slice();while(header.length<width)header.push('');sh.getRange(3,1,1,width).setValues([header]);sh.setFrozenRows(3);
      def[1].forEach(function(h,i){sh.getRange(4,i+1,sh.getMaxRows()-3,1).setNumberFormat(h==='Han_Theo_Doi'?'dd/MM/yyyy':/^(Thoi_Diem|Ngay_)/.test(h)?'dd/MM/yyyy HH:mm':'@');});
      invalidateSheetCaches_(def[0]);
    });employeeRecordSchema_();return {success:true,created:created,updated:updated};
  });
}
function employeeRecordRows_() {
  var ss = getSS_();
  return {
    cases: employeeRecordReadTable_(ss, SHEET_NAMES.NDK_HO_SO, EMPLOYEE_RECORD_HEADERS_, true),
    details: employeeRecordReadTable_(ss, SHEET_NAMES.CHI_TIET_HS, EMPLOYEE_DETAIL_HEADERS_, true)
  };
}
function employeeRecordFiles_(raw) {
  var files;try{files=raw?JSON.parse(raw):[];}catch(e){throw new Error('Danh sách tệp hồ sơ bị lỗi. Hãy kiểm tra dữ liệu trước khi cập nhật.');}
  if(!Array.isArray(files)||files.some(function(f){return !f||!f.fileId||!f.name;}))throw new Error('Tham chiếu tệp hồ sơ không hợp lệ.');return files;
}
function employeeRecordModel_(rows) {
  var result={risks:[],incidents:[]},byId={},seen={};
  rows.cases.forEach(function(r){
    var id=employeeRecordText_(r.Ma_HS);if(!id||seen[id])throw new Error('Thiếu hoặc trùng mã hồ sơ.');seen[id]=true;
    if(!EMPLOYEE_RECORD_STATUSES_[r.Loai_HS]||EMPLOYEE_RECORD_STATUSES_[r.Loai_HS].indexOf(r.Trang_Thai)<0)throw new Error('Loại hoặc trạng thái hồ sơ không hợp lệ: '+id);
    var m={id:id,nv:employeeRecordText_(r.Ma_NV_Ref),pt:employeeRecordText_(r.Ma_PT_Ref),place:employeeRecordText_(r.Vi_Tri),status:r.Trang_Thai,source:employeeRecordText_(r.Thong_Tin_Nguon),evidence:employeeRecordFiles_(r.Tep_Dinh_Kem),createdAt:employeeRecordStamp_(r.Ngay_Tao),updatedAt:employeeRecordStamp_(r.Ngay_Cap_Nhat),notes:[],entries:[]};
    if(r.Loai_HS==='CANH_BAO'){m.due=employeeRecordFormat_(r.Han_Theo_Doi,true);m.result=employeeRecordText_(r.Ket_Qua_Theo_Doi);m.history=[];result.risks.push(m);}
    else{m.damage=employeeRecordText_(r.Thiet_Hai);m.handling=employeeRecordText_(r.Ket_Luan_Xu_Ly);m.linked=employeeRecordText_(r.Ma_HS_Lien_Quan_Ref);result.incidents.push(m);}byId[id]={model:m,type:r.Loai_HS};
  });
  var detailIds={};rows.details.slice().sort(function(a,b){return new Date(a.Ngay_Ghi_Nhan)-new Date(b.Ngay_Ghi_Nhan)||employeeRecordDetailSequence_(a.Ma_CT_HS)-employeeRecordDetailSequence_(b.Ma_CT_HS);}).forEach(function(r){
    var id=employeeRecordText_(r.Ma_CT_HS),parent=byId[employeeRecordText_(r.Ma_HS_Ref)],kind=employeeRecordText_(r.Loai_Ghi_Nhan);
    if(!id||detailIds[id]||!parent||id.indexOf(parent.model.id+':CT:')!==0||!employeeRecordDetailSequence_(id))throw new Error('Chi tiết hồ sơ thiếu liên kết hoặc trùng mã.');detailIds[id]=true;
    if(['NHAC_NHO','GHI_NHAN'].indexOf(kind)<0||(kind==='NHAC_NHO'&&parent.type!=='CANH_BAO'))throw new Error('Loại chi tiết không khớp hồ sơ.');
    var n={id:id,kind:kind,at:employeeRecordFormat_(r.Thoi_Diem),by:employeeRecordRequired_(r.Nguoi_Thuc_Hien,'người ghi nhận trong '+id),text:employeeRecordRequired_(r.Noi_Dung,'nội dung trong '+id,49000),status:employeeRecordText_(r.Trang_Thai),recordedAt:employeeRecordStamp_(r.Ngay_Ghi_Nhan)};
    parent.model.entries.push(n);
    if(parent.type==='VI_PHAM'||kind==='NHAC_NHO')parent.model.notes.push(n);
  });
  Object.keys(byId).forEach(function(id){
    var parent=byId[id],m=parent.model;
    if(!m.entries.length)throw new Error('Hồ sơ '+id+' thiếu lần ghi nhận đầu tiên. Chưa thay đổi dữ liệu.');
    // CT:01 always owns the original event fields; later/backdated entries cannot replace it.
    var first=m.entries.find(function(n){return employeeRecordDetailSequence_(n.id)===1;});
    if(!first)throw new Error('Hồ sơ '+id+' thiếu chi tiết đầu tiên :CT:01. Chưa thay đổi dữ liệu.');
    m.at=first.at;m.content=first.text;m.manager=first.by;m.initialEntryId=first.id;
    if(parent.type==='CANH_BAO')m.history=m.entries.filter(function(n){return n.kind==='GHI_NHAN'&&n.id!==first.id;});
  });return result;
}
function getEmployeeRecordsData() {
  var s=requireManagerSession_();
  return {schemaVersion:EMPLOYEE_RECORD_SCHEMA_VERSION_,data:employeeRecordModel_(employeeRecordRows_()),actor:employeeRecordActor_(s),today:Utilities.formatDate(new Date(),EMPLOYEE_RECORD_TZ_,'yyyy-MM-dd'),
    people:(getSheetDataOptimized_(SHEET_NAMES.DM_NV)||[]).map(function(r){return {id:employeeRecordText_(r.Ma_NV),name:employeeRecordText_(r.Ten_NV),team:employeeRecordText_(r.Bo_Phan||r.Chuc_Danh),operatorGroup:employeeRecordOperatorGroup_(r.Chuc_Danh),suggestInOperatorPicker:employeeRecordOperatorSuggestion_(r)};}),
    vehicles:(getSheetDataOptimized_(SHEET_NAMES.DM_PT)||[]).map(function(r){return {id:employeeRecordText_(r.Ma_PT),name:employeeRecordText_(r.Ten_PT),group:employeeRecordText_(r.Nhom_PT)};})};
}
function employeeRecordNextCode_(rows,type,now) {
  var prefix=(type==='CANH_BAO'?'CB':'BB')+'-'+Utilities.formatDate(now,EMPLOYEE_RECORD_TZ_,'yyMMdd')+'-',max=0;
  rows.forEach(function(r){var id=employeeRecordText_(r.Ma_HS);if(id.indexOf(prefix)!==0)return;var tail=id.slice(prefix.length);if(/^\d{2,}$/.test(tail))max=Math.max(max,Number(tail));});return prefix+String(max+1).padStart(2,'0');
}
function employeeRecordDetailSequence_(id) { var m=String(id||'').match(/:CT:(\d{2,})$/);return m?Number(m[1]):0; }
function employeeRecordNextDetail_(rows,id) {
  var max=0;rows.forEach(function(r){if(employeeRecordText_(r.Ma_HS_Ref)===id)max=Math.max(max,employeeRecordDetailSequence_(r.Ma_CT_HS));});return id+':CT:'+String(max+1).padStart(2,'0');
}
function employeeRecordPrepareUploads_(files) {
  var total=0;if(files==null)return [];if(!Array.isArray(files)||files.length>10)throw new Error('Mỗi lượt chọn tối đa 10 tệp.');
  return files.map(function(f){
    var name=employeeRecordRequired_(f.name,'tên tệp'),mime=employeeRecordText_(f.mimeType),b64=employeeRecordText_(f.base64);
    if(name.length>255||EMPLOYEE_RECORD_FILE_TYPES_.indexOf(mime)<0||!b64||!/^[A-Za-z0-9+/]*={0,2}$/.test(b64))throw new Error('Tệp không hợp lệ hoặc loại tệp chưa được hỗ trợ.');
    var bytes=Utilities.base64Decode(b64);total+=bytes.length;if(bytes.length>10*1024*1024||total>20*1024*1024)throw new Error('Tệp tối đa 10 MB; tổng mỗi lượt tối đa 20 MB.');return {name:name,mime:mime,bytes:bytes};
  });
}
// Run in the Apps Script editor as the account that deploys the web app.
function authorizeEmployeeRecordDrive_() {
  ScriptApp.requireScopes(ScriptApp.AuthMode.FULL, ['https://www.googleapis.com/auth/drive']);
  Logger.log('Đã cấp quyền Drive cho tệp minh chứng Hồ sơ nhân viên.');
}
function employeeRecordUpload_(files,created) {
  if (!files.length) return [];
  try {
    var props = PropertiesService.getScriptProperties();
    var key = 'QLBT_NDK_FILE_FOLDER_' + getSS_().getId();
    var id = props.getProperty(key);
    if (!id) {
      // Only the first folder creation needs coordination across requests.
      var lock = LockService.getScriptLock();
      lock.waitLock(30000);
      try {
        id = props.getProperty(key);
        if (!id) {
          id = DriveApp.createFolder('QLBT_TBI_Ho_so_nhan_vien').getId();
          props.setProperty(key, id);
        }
      } finally { lock.releaseLock(); }
    }
    var folder = DriveApp.getFolderById(id);
    return files.map(function(f) {
      var file = folder.createFile(Utilities.newBlob(f.bytes, f.mime, f.name));
      var fileId = file.getId();
      created.push(fileId);
      return {fileId:fileId, name:f.name, mimeType:f.mime, url:file.getUrl()};
    });
  } catch (error) {
    var message = String(error.message || error);
    if (/https:\/\/www\.googleapis\.com\/auth\/drive\b/i.test(message) ||
        /insufficient authentication scopes|authorization is required|cần cấp quyền truy cập|quyền được chỉ định không đủ/i.test(message)) {
      throw new Error('Chưa lưu hồ sơ kèm tệp. Tài khoản triển khai cần cấp quyền Drive cho app. Giữ biểu mẫu và lưu lại sau khi quản trị xác nhận.');
    }
    throw error;
  }
}
function saveEmployeeRecord(input) {
  requireManagerSession_();input=input||{};
  if(typeof DRAFT_REQUEST_EXECUTION_!=='undefined'&&DRAFT_REQUEST_EXECUTION_)return employeeRecordSaveImpl_(input);
  // Reuse durable receipts; a retry with the same ID never executes a second write.
  if(typeof runDraftSaveRequest_!=='function')throw new Error('Chưa cập nhật đủ bộ mã lưu hồ sơ. Liên hệ quản trị app.');
  return runDraftSaveRequest_('saveEmployeeRecord',[input],{requestId:input.requestId},employeeRecordSaveImpl_);
}
function employeeRecordSaveImpl_(input) {
  var s=requireManagerSession_(),created=[],started=false;
  try {
    if(input.schemaVersion!==EMPLOYEE_RECORD_SCHEMA_VERSION_)throw new Error('Biểu mẫu đang dùng cấu trúc cũ. Giữ nội dung và tải lại app trước khi lưu.');
    var uploads = employeeRecordPrepareUploads_(input.files);
    if (uploads.length && input.kind !== 'case' && input.kind !== 'treatment') throw new Error('Thao tác này không nhận tệp.');
    // Prepare files before taking the Sheet transaction lock. The transaction
    // still checks the current record and revision before attaching the files.
    var added = employeeRecordUpload_(uploads, created);
    return runSheetWriteTransaction_(function(){
      var rows=employeeRecordRows_(),now=new Date(),actor=employeeRecordActor_(s),kind=employeeRecordText_(input.kind),type=input.type==='risk'?'CANH_BAO':input.type==='incident'?'VI_PHAM':'';
      if(!type)throw new Error('Loại hồ sơ không hợp lệ.');var current=null,patch={},detail=null,id=employeeRecordText_(input.id);
      if(kind==='case'){
        var nv=employeeRecordRequired_(input.nv,'người điều khiển'),pt=employeeRecordRequired_(input.pt,'phương tiện');
        if(typeof clearExecCache==='function')clearExecCache(SHEET_NAMES.DM_NV);
        var employee=(getSheetDataOptimized_(SHEET_NAMES.DM_NV)||[]).find(function(r){return employeeRecordText_(r.Ma_NV)===nv;});
        if(!employee)throw new Error('Người điều khiển không có trong danh mục.');
        if(!employeeRecordOperatorSuggestion_(employee))throw new Error('Chỉ chọn nhân viên Điều khiển PT hoặc Vận hành hệ thống xử lý nước thải; không chọn người quản lý.');
        if(!(getSheetDataOptimized_(SHEET_NAMES.DM_PT)||[]).some(function(r){return employeeRecordText_(r.Ma_PT)===pt;}))throw new Error('Phương tiện không có trong danh mục.');
        id=employeeRecordNextCode_(rows.cases,type,now);
        patch={Ma_HS:id,Loai_HS:type,Ma_NV_Ref:nv,Ma_PT_Ref:pt,Vi_Tri:employeeRecordRequired_(input.place,'vị trí'),Thong_Tin_Nguon:employeeRecordText_(input.source),Ngay_Tao:now,Ngay_Cap_Nhat:now};
        detail={Loai_Ghi_Nhan:type==='CANH_BAO'&&input.reminded===true?'NHAC_NHO':'GHI_NHAN',Thoi_Diem:employeeRecordDate_(input.at,'Thời điểm'),Nguoi_Thuc_Hien:actor,Noi_Dung:employeeRecordRequired_(input.content,'nội dung')};
        if(type==='CANH_BAO'){
          patch.Trang_Thai=input.reminded===true?'Đã nhắc':'Đang theo dõi';patch.Han_Theo_Doi=employeeRecordDate_(input.due,'Thời hạn theo dõi',true,true);patch.Ket_Qua_Theo_Doi='';
        }else{
          patch.Trang_Thai=employeeRecordText_(input.conclusionState)||'Chờ xử lý';patch.Thiet_Hai=employeeRecordText_(input.damage);patch.Ket_Luan_Xu_Ly=employeeRecordText_(input.handling);patch.Ma_HS_Lien_Quan_Ref=employeeRecordText_(input.linked);
          if(patch.Ma_HS_Lien_Quan_Ref&&!rows.cases.some(function(r){return employeeRecordText_(r.Ma_HS)===patch.Ma_HS_Lien_Quan_Ref&&r.Loai_HS==='CANH_BAO'&&employeeRecordText_(r.Ma_NV_Ref)===nv;}))throw new Error('Cảnh báo liên quan không khớp người điều khiển.');
        }
      }else{
        current=rows.cases.find(function(r){return employeeRecordText_(r.Ma_HS)===id;});if(!current||current.Loai_HS!==type)throw new Error('Không tìm thấy hồ sơ phù hợp.');
        if(input.expectedUpdatedAt&&employeeRecordStamp_(current.Ngay_Cap_Nhat)!==input.expectedUpdatedAt)throw new Error('Hồ sơ vừa được cập nhật. Tải lại dữ liệu và kiểm tra trước khi lưu.');
        now=new Date(Math.max(now.getTime(),new Date(current.Ngay_Cap_Nhat).getTime()+1));
        patch.Ngay_Cap_Nhat=now;
        if(kind==='note'){
          detail={Loai_Ghi_Nhan:type==='CANH_BAO'?'NHAC_NHO':'GHI_NHAN',Thoi_Diem:employeeRecordDate_(input.noteAt,'Thời điểm'),Nguoi_Thuc_Hien:actor,Noi_Dung:employeeRecordRequired_(input.noteText,'nội dung')};
          if(type==='CANH_BAO'){patch.Trang_Thai='Đang theo dõi';patch.Ket_Qua_Theo_Doi='';}
        }
        else if(kind==='outcome'){
          patch.Trang_Thai=employeeRecordRequired_(input.newStatus,'trạng thái');var result=employeeRecordRequired_(input.result,'kết quả theo dõi hoặc kết luận xử lý',type==='VI_PHAM'?45000:15000);
          patch[type==='CANH_BAO'?'Ket_Qua_Theo_Doi':'Ket_Luan_Xu_Ly']=result;detail={Loai_Ghi_Nhan:'GHI_NHAN',Thoi_Diem:now,Nguoi_Thuc_Hien:actor,Noi_Dung:result};
        }else if(kind==='treatment'&&type==='VI_PHAM'){
          patch.Ket_Luan_Xu_Ly=employeeRecordText_(input.handling);patch.Thong_Tin_Nguon=employeeRecordText_(input.source);patch.Trang_Thai=employeeRecordRequired_(input.newStatus,'trạng thái kết luận');
          if(patch.Ket_Luan_Xu_Ly===employeeRecordText_(current.Ket_Luan_Xu_Ly)&&patch.Thong_Tin_Nguon===employeeRecordText_(current.Thong_Tin_Nguon)&&patch.Trang_Thai===current.Trang_Thai&&!(input.files||[]).length)throw new Error('Chưa có thay đổi kết quả, trạng thái, nguồn tham chiếu hoặc tệp.');
          detail={Loai_Ghi_Nhan:'GHI_NHAN',Thoi_Diem:now,Nguoi_Thuc_Hien:actor,Noi_Dung:'Nguyên nhân / kết luận / kết quả xử lý: '+(patch.Ket_Luan_Xu_Ly||'Chưa có kết quả.')+'\nNguồn tham chiếu: '+(patch.Thong_Tin_Nguon||'Chưa có thông tin.')};
        }else throw new Error('Thao tác hồ sơ không hợp lệ.');
      }
      var status=patch.Trang_Thai||(current&&current.Trang_Thai);
      if(EMPLOYEE_RECORD_STATUSES_[type].indexOf(status)<0)throw new Error('Trạng thái không phù hợp loại hồ sơ.');
      if(type==='VI_PHAM'&&status==='Đã hoàn tất'&&!employeeRecordText_(patch.Ket_Luan_Xu_Ly||(current&&current.Ket_Luan_Xu_Ly)))throw new Error('Ghi rõ nguyên nhân, kết luận xác định người có lỗi và kết quả xử lý đã biết trước khi hoàn tất.');
      ['Thong_Tin_Nguon','Thiet_Hai','Ket_Luan_Xu_Ly'].forEach(function(k){if(String(patch[k]||'').length>(k==='Ket_Luan_Xu_Ly'?45000:15000))throw new Error('Nội dung quá dài.');});
      var existing=current?employeeRecordFiles_(current.Tep_Dinh_Kem):[],files=existing.concat(added);
      if(kind==='case'||kind==='treatment')patch.Tep_Dinh_Kem=JSON.stringify(files);
      if(String(patch.Tep_Dinh_Kem||'').length>45000)throw new Error('Hồ sơ đã có quá nhiều tệp tham chiếu.');
      if(detail&&added.length&&kind!=='case')detail.Noi_Dung+='\nTệp bổ sung: '+added.map(function(f){return f.name+' ['+f.fileId+']';}).join('; ');
      if(detail&&detail.Noi_Dung.length>49000)throw new Error('Nội dung kết quả, nguồn và tệp quá dài cho một lần ghi nhận. Rút gọn nội dung rồi lưu lại.');
      if(detail){detail.Ma_CT_HS=employeeRecordNextDetail_(rows.details,id);detail.Ma_HS_Ref=id;detail.Trang_Thai=status;detail.Ngay_Ghi_Nhan=now;}
      started=true;markDraftSaveWriteStarted_();
      if(kind==='case')appendRowToSheet_(SHEET_NAMES.NDK_HO_SO,patch);
      else{var updated=updateRowInSheet_(SHEET_NAMES.NDK_HO_SO,'Ma_HS',id,patch);if(!updated.success)throw new Error(updated.message);}
      if(detail)appendRowToSheet_(SHEET_NAMES.CHI_TIET_HS,detail);
      // Re-read the saved rows while still in the transaction. A read failure rolls back.
      var data=employeeRecordModel_(employeeRecordRows_());
      return {success:true,schemaVersion:EMPLOYEE_RECORD_SCHEMA_VERSION_,maHs:id,data:data,message:(kind==='case'?'Đã tạo ':'Đã cập nhật ')+id+'.'};
    });
  }catch(e){
    // Only remove newly uploaded files proven to be unreferenced after rollback.
    if(created.length&&!(typeof QLBT_RECOVERY_WRITE_FAILED_!=='undefined'&&QLBT_RECOVERY_WRITE_FAILED_))try{var all=employeeRecordReadTable_(getSS_(),SHEET_NAMES.NDK_HO_SO,EMPLOYEE_RECORD_HEADERS_,true).map(function(r){return employeeRecordText_(r.Tep_Dinh_Kem);}).join('');created.forEach(function(id){if(all.indexOf(id)<0)try{DriveApp.getFileById(id).setTrashed(true);}catch(ignore){}});}catch(ignore){}
    if(!started||!(typeof QLBT_RECOVERY_WRITE_FAILED_!=='undefined'&&QLBT_RECOVERY_WRITE_FAILED_))e.draftRollback=true;
    throw e;
  }
}
function getEmployeeRecordFile(maHs,fileId) {
  requireManagerSession_();
  var ss = getSS_();
  var cases = employeeRecordReadTable_(ss, SHEET_NAMES.NDK_HO_SO, EMPLOYEE_RECORD_HEADERS_, true);
  employeeRecordReadTable_(ss, SHEET_NAMES.CHI_TIET_HS, EMPLOYEE_DETAIL_HEADERS_, false);
  var r=cases.find(function(r){return employeeRecordText_(r.Ma_HS)===employeeRecordText_(maHs);});
  var ref=r&&employeeRecordFiles_(r.Tep_Dinh_Kem).find(function(f){return f.fileId===employeeRecordText_(fileId);});
  if(!ref)throw new Error('Tệp không thuộc hồ sơ này.');
  var bytes = DriveApp.getFileById(ref.fileId).getBlob().getBytes();
  if(bytes.length>10*1024*1024)throw new Error('Tệp quá lớn để xem trong app. Tra cứu tại nguồn lưu chứng từ.');
  return {name:ref.name,mimeType:ref.mimeType,base64:Utilities.base64Encode(bytes)};
}

/** Read-only equipment history and data checks. No migration or automatic repair. */
const EQUIPMENT_INSIGHT_KEYS_ = Object.freeze({
  DM_PT:'Ma_PT', DM_NV:'Ma_NV', DM_HU_HONG:'Ma_HH', PHAN_CONG_PT:'Ma_PC',
  NK_SC:'Ma_NK', LS_CV_SC:'Ma_LS_CV', LS_GH:'Ma_LSGH', LS_GIO_HD:'Ma_LSGH',
  LS_GIO_DC:'Ma_LSGDC', DM_DAC_TINH_PT:'Ma_Dac_Tinh', NK_BD:'Ma_NK_BD',
  LS_PHIEN_BD:'Ma_Phien_BD', LS_DAI_TU_DC:'Ma_Dai_Tu', TON_DONG_PT:'Ma_TD'
});

function equipmentInsightText_(value) { return String(value == null ? '' : value).trim(); }
function equipmentInsightCode_(value) { return equipmentInsightText_(value).toUpperCase(); }
function equipmentInsightDate_(value) {
  if (value === '' || value == null) return null;
  const date = parseDateSafe(value);
  return date && !isNaN(date.getTime()) ? date : null;
}
function equipmentInsightDateText_(value, time) {
  const date = equipmentInsightDate_(value);
  return date ? Utilities.formatDate(date, Session.getScriptTimeZone(), time ? 'dd/MM/yyyy HH:mm' : 'dd/MM/yyyy') : '';
}
function equipmentInsightRange_(input) {
  const now = new Date(), defaultStart = new Date(now.getFullYear(), now.getMonth(), 1);
  const from = equipmentInsightDate_(input && input.from || defaultStart);
  const to = equipmentInsightDate_(input && input.to || now);
  if (!from || !to) throw new Error('Vui lòng chọn đủ ngày bắt đầu và kết thúc hợp lệ.');
  from.setHours(0,0,0,0); to.setHours(23,59,59,999);
  const today = new Date(now); today.setHours(23,59,59,999);
  if (from > to || to > today) throw new Error('Khoảng ngày không hợp lệ hoặc nằm trong tương lai.');
  if (to - from > 3660 * 86400000) throw new Error('Mỗi lần xem hồ sơ tối đa 10 năm; chọn từng khoảng để xem lịch sử cũ hơn.');
  return {from:from,to:to};
}

/** Physical sources are read independently, including two copies of the same archive name.
 * Missing optional modules are disclosed; unreadable configured sources never become an empty success. */
function equipmentInsightStore_() {
  const main = getSS_(), deep = getDeepSS_();
  return {stores:[{ss:main,label:'File chính'}, ...(deep ? [{ss:deep,label:'Kho sâu'}] : [])], sources:[], warnings:[], snapshots:new Map()};
}
/** Snapshot chỉ dùng trong lượt chạy, giữ riêng từng file/sheet và vị trí dòng gốc. */
function equipmentInsightPhysicalKey_(sheet) {
  if (typeof EXEC_DATA_CACHE === 'undefined' || !sheet || typeof sheet.getParent !== 'function') return '';
  return '__INSIGHT_PHYSICAL__' + sheet.getName() + '__' + sheet.getParent().getId();
}
function equipmentInsightRememberPhysicalRead_(sheet, headers, values) {
  const key = equipmentInsightPhysicalKey_(sheet);
  if (key) EXEC_DATA_CACHE[key] = {headers:headers,values:values};
}
function equipmentInsightPhysicalRead_(context, sheet, label) {
  const key = equipmentInsightPhysicalKey_(sheet);
  let snapshot = key ? EXEC_DATA_CACHE[key] : context.snapshots && context.snapshots.get(sheet);
  if (snapshot) return snapshot;
  const columns = sheet.getLastColumn(), lastRow = sheet.getLastRow();
  if (lastRow < 3 || !columns) throw new Error(label + ': ' + sheet.getName() + ' chưa có tiêu đề tại dòng 3.');
  snapshot = {headers:sheet.getRange(3,1,1,columns).getValues()[0].map(equipmentInsightText_),
    values:lastRow > 3 ? sheet.getRange(4,1,lastRow-3,columns).getValues() : []};
  if (key) EXEC_DATA_CACHE[key] = snapshot;
  if (context.snapshots) context.snapshots.set(sheet,snapshot);
  return snapshot;
}
function equipmentInsightStable_(row) {
  return JSON.stringify(Object.keys(row).filter(k=>k!=='STT' && !k.startsWith('__') && row[k]!=='' && row[k]!=null)
    .sort().map(k=>[k,row[k] instanceof Date ? row[k].toISOString() : row[k]]));
}
function equipmentInsightRead_(context, base, predicate, range, required) {
  const rows = [], seen = new Map(), pk = EQUIPMENT_INSIGHT_KEYS_[base];
  let exists = false;
  context.stores.forEach(store=>{
    if (!store.sheets) store.sheets = store.ss.getSheets();
    store.sheets.forEach(sheet=>{
    const name = sheet.getName();
    if (name !== base && !new RegExp('^'+base+'_\\d{4}$').test(name)) return;
    const year = name === base ? null : Number(name.slice(-4));
    if (range && year && (year < range.from.getFullYear() || year > range.to.getFullYear())) return;
    exists = true;
    const snapshot = equipmentInsightPhysicalRead_(context,sheet,store.label), headers = snapshot.headers;
    if (pk && !headers.includes(pk)) throw new Error(store.label + ': ' + name + ' thiếu cột ' + pk + '.');
    context.sources.push(store.label + ' / ' + name);
    snapshot.values.forEach((values,index)=>{
      if (values.every(v=>v==='' || v==null)) return;
      const row = {}; headers.forEach((h,i)=>{if(h) row[h]=values[i];});
      const id = pk ? equipmentInsightText_(row[pk]) : equipmentInsightStable_(row);
      if (!id) {
        if(context.conflictMode==='report') {
          if(!predicate||predicate(row)){
            context.warnings.push(name+' dòng '+(index+4)+' thiếu '+pk+'; chưa đưa dòng này vào hồ sơ.');
            if(context.trackCompleteness){context.omittedRows=context.omittedRows||[];context.omittedRows.push({base:base,equipmentCodes:[equipmentInsightCode_(row.Ma_PT_Ref||row.Ma_PT)],maintenanceIds:[equipmentInsightText_(row.Ma_NK_BD_Ref)]});}
          }
          return;
        }
        throw new Error(name + ' dòng ' + (index+4) + ' thiếu ' + pk + '.');
      }
      const stable = equipmentInsightStable_(row);
      const entries=seen.get(id)||[];
      entries.push({row:row,stable:stable,location:store.label+' / '+name+' dòng '+(index+4)});
      seen.set(id,entries);
    });
    });
  });
  seen.forEach((entries,id)=>{
    const related=entries.some(entry=>!predicate||predicate(entry.row));
    if(new Set(entries.map(entry=>entry.stable)).size>1){
      if(context.conflictMode!=='report')throw new Error('Xung đột mã '+id+' trong '+base+'; '+entries.map(e=>e.location).join('; ')+'. Kiểm tra dữ liệu trước khi tổng hợp.');
      if(related){
        context.conflicts=context.conflicts||[];context.conflicts.push({base:base,id:id,locations:entries.map(e=>e.location),equipmentCodes:entries.map(e=>equipmentInsightCode_(e.row.Ma_PT_Ref||e.row.Ma_PT)),maintenanceIds:entries.map(e=>equipmentInsightText_(e.row.Ma_NK_BD_Ref))});
        context.warnings.push(base+': mã '+id+' có dữ liệu khác nhau tại '+entries.map(e=>e.location).join('; ')+'. Tạm không hiển thị các dòng mang mã này; xem Kiểm tra dữ liệu để đối chiếu.');
      }
      return;
    }
    if(related)rows.push(entries[0].row);
  });
  if (!exists) {
    if (required) throw new Error('Không tìm thấy nguồn ' + base + '.');
    context.warnings.push('Chưa có nguồn ' + base + '; phần này chưa có dữ liệu để đối chiếu.');
  }
  return rows;
}
function equipmentInsightSort_(rows, field) {
  return rows.slice().sort((a,b)=>(equipmentInsightDate_(b[field]) || 0) - (equipmentInsightDate_(a[field]) || 0));
}
function equipmentInsightSection_(key, title, columns, rows) {
  return {key:key,title:title,columns:columns.map(([field,label])=>({field:field,label:label})),rows:rows};
}
function equipmentInsightSerialize_(rows, dates) {
  return rows.map(row=>Object.keys(row).reduce((out,key)=>{
    if (dates.includes(key)) out[key]=equipmentInsightDateText_(row[key], !['Ngay_Ghi_Nhan','Ngay_Hieu_Luc','Ngay_Bat_Dau','Ngay_Ket_Thuc'].includes(key));
    else if (row[key] instanceof Date) out[key]=equipmentInsightDateText_(row[key],true);
    else out[key]=row[key];
    return out;
  },{}));
}

function getEquipmentInsightCatalog() {
  requireManagerSession_();
  const equipment=(getCachedSheetData_(SHEET_NAMES.DM_PT) || []).map(pt=>({
    maPt:equipmentInsightText_(pt.Ma_PT),tenPt:equipmentInsightText_(pt.Ten_PT),
    nhomPt:equipmentInsightText_(pt.Nhom_PT),trangThai:equipmentInsightText_(pt.Trang_thai)
  })).sort((a,b)=>a.nhomPt.localeCompare(b.nhomPt,'vi') || a.maPt.localeCompare(b.maPt,'vi',{numeric:true}));
  const groups=typeof equipmentGroupCatalog_==='function'?equipmentGroupCatalog_().map(g=>g.Ten_Nhom):equipment.map(pt=>pt.nhomPt);
  return {equipment:equipment,groups:Array.from(new Set(groups.filter(Boolean))).sort((a,b)=>a.localeCompare(b,'vi'))};
}

function getEquipmentProfileData(input) {
  requireManagerSession_();
  const query = input || {}, code = equipmentInsightCode_(query.maPt), range = equipmentInsightRange_(query);
  if (!code) throw new Error('Vui lòng chọn Mã PT trong danh mục.');
  const pt = (getCachedSheetData_(SHEET_NAMES.DM_PT) || []).find(r=>equipmentInsightCode_(r.Ma_PT)===code);
  if (!pt) throw new Error('Mã PT không có trong danh mục.');
  const context = equipmentInsightStore_();
  context.conflictMode='report';
  const belongs = row=>equipmentInsightCode_(row.Ma_PT_Ref || row.Ma_PT)===code;
  const inRange = (row,field)=>{const d=equipmentInsightDate_(row[field]);return d && d>=range.from && d<=range.to;};
  const overlap = (row,start,end)=>{
    const a=equipmentInsightDate_(row[start]), b=equipmentInsightDate_(row[end]);
    return a && a<=range.to && (!b || b>=range.from);
  };
  const repairs = equipmentInsightRead_(context,'NK_SC',r=>belongs(r)&&overlap(r,'Ngay_Gio_BD','Ngay_Gio_HT'),null,true);
  const repairIds = new Set(repairs.map(r=>equipmentInsightText_(r.Ma_NK)));
  const bd = equipmentInsightRead_(context,'NK_BD',belongs);
  const bdIds = new Set(bd.map(r=>equipmentInsightText_(r.Ma_NK_BD)));
  const sessions = equipmentInsightRead_(context,'LS_PHIEN_BD',r=>bdIds.has(equipmentInsightText_(r.Ma_NK_BD_Ref))&&overlap(r,'Ngay_Gio_BD','Ngay_Gio_KT'));
  const displayedBdIds = new Set(sessions.map(r=>equipmentInsightText_(r.Ma_NK_BD_Ref)));
  const sections = [];
  const add = (key,title,columns,rows,order,dates)=>sections.push(equipmentInsightSection_(key,title,columns,equipmentInsightSerialize_(equipmentInsightSort_(rows,order),dates||[])));
  add('SC','Sửa chữa',[['Ma_NK','Mã NK'],['Ma_HH_Ref','Mã HH'],['Ngay_Gio_BD','Bắt đầu'],['Ngay_Gio_HT','Hoàn thành'],['Trang_Thai','Trạng thái'],['Mo_Ta_HH','Mô tả HH'],['Ket_Qua_SC','Kết quả SC']],repairs,'Ngay_Gio_BD',['Ngay_Gio_BD','Ngay_Gio_HT']);
  add('CV','Công việc SC',[['Ma_LS_CV','Mã công việc'],['Ma_NK_Ref','Mã NK'],['Ngay_Ghi_Nhan','Ngày ghi'],['Mo_Ta_Cong_Viec','Nội dung công việc'],['Nguoi_Ghi_Nhan_Ref','Người ghi']],equipmentInsightRead_(context,'LS_CV_SC',r=>repairIds.has(equipmentInsightText_(r.Ma_NK_Ref))),'Ngay_Ghi_Nhan',['Ngay_Ghi_Nhan']);
  add('GH','Gia hạn SC',[['Ma_LSGH','Mã gia hạn'],['Ma_NK_Ref','Mã NK'],['Ngay_Gio_Ghi_Nhan','Ngày ghi nhận'],['Ngay_KT_Moi','Hẹn hoàn thành'],['Ly_Do_GH','Lý do']],equipmentInsightRead_(context,'LS_GH',r=>repairIds.has(equipmentInsightText_(r.Ma_NK_Ref))),'Ngay_Gio_Ghi_Nhan',['Ngay_Gio_Ghi_Nhan','Ngay_KT_Moi']);
  add('BD','Các kỳ BD',[['Ma_NK_BD','Mã kỳ BD'],['Phan_He','Phân hệ'],['Cap_BD','Cấp BD'],['Trang_Thai','Trạng thái'],['Ma_Dai_Tu_Ref','Mã đại tu']],bd.filter(r=>displayedBdIds.has(equipmentInsightText_(r.Ma_NK_BD))),'Ma_NK_BD');
  const sessionHistory = sessions.map(row => Object.assign({}, row, {
    Ket_Qua_Phien: ({ HUY:'Đã hủy', TAM_DUNG_KHAI_THAC:'Tạm dừng', HOAN_THANH_CAP_BD:'Hoàn thành' })[equipmentInsightText_(row.Loai_KT_Phien)] || 'Đang mở',
    Ghi_Chu: typeof maintenanceSessionNote_ === 'function' ? maintenanceSessionNote_(row.Ghi_Chu) : row.Ghi_Chu
  }));
  add('PHIEN','Các phiên BD',[['Ma_Phien_BD','Mã phiên'],['Ma_NK_BD_Ref','Mã kỳ BD'],['Ngay_Gio_BD','Bắt đầu'],['Ngay_Gio_KT','Kết thúc'],['CS_Gio_BD','Chỉ số đầu'],['CS_Gio_KT','Chỉ số cuối'],['Ket_Qua_Phien','Kết quả'],['Ghi_Chu','Ghi chú']],sessionHistory,'Ngay_Gio_BD',['Ngay_Gio_BD','Ngay_Gio_KT']);
  ['LS_GIO_HD','LS_GIO_DC'].forEach(base=>add(base,base==='LS_GIO_HD'?'Giờ hoạt động':'Giờ động cơ',[[EQUIPMENT_INSIGHT_KEYS_[base],'Mã ghi nhận'],['Ngay_Ghi_Nhan','Ngày ghi'],['Chi_So_Moi','Chỉ số'],['Loai_Ghi_Nhan','Loại ghi nhận'],['Chi_So_Cu','Đồng hồ cũ']],equipmentInsightRead_(context,base,r=>belongs(r)&&inRange(r,'Ngay_Ghi_Nhan'),range),'Ngay_Ghi_Nhan',['Ngay_Ghi_Nhan']));
  add('DAC_TINH','Các phiên bản đặc tính',[['Ma_Dac_Tinh','Mã đặc tính'],['Phien_Ban','Phiên bản'],['Ngay_Hieu_Luc','Ngày áp dụng'],['Nguon_Nang_Luong','Năng lượng'],['Co_Cau_BD','Cơ cấu BD'],['Trang_Thai','Trạng thái']],equipmentInsightRead_(context,'DM_DAC_TINH_PT',r=>belongs(r)&&(!equipmentInsightDate_(r.Ngay_Hieu_Luc)||equipmentInsightDate_(r.Ngay_Hieu_Luc)<=range.to)),'Ngay_Hieu_Luc',['Ngay_Hieu_Luc']);
  add('DAI_TU','Đại tu động cơ',[['Ma_Dai_Tu','Mã đại tu'],['Ma_NK_SC_Ref','Mã NK SC'],['Ngay_Gio_BD_Dai_Tu','Bắt đầu'],['Ngay_Gio_HT_Dai_Tu','Hoàn thành'],['Ngay_Gio_Huy','Ngày hủy'],['CS_Gio_BD_Dai_Tu','Chỉ số đầu'],['CS_Gio_HT_Dai_Tu','Chỉ số cuối'],['Ghi_Chu','Ghi chú']],equipmentInsightRead_(context,'LS_DAI_TU_DC',r=>belongs(r)&&overlap(r,'Ngay_Gio_BD_Dai_Tu',r.Ngay_Gio_HT_Dai_Tu?'Ngay_Gio_HT_Dai_Tu':'Ngay_Gio_Huy')),'Ngay_Gio_BD_Dai_Tu',['Ngay_Gio_BD_Dai_Tu','Ngay_Gio_HT_Dai_Tu','Ngay_Gio_Huy']);
  const backlogLabels={CHUA_KHAC_PHUC:'Chưa khắc phục',DA_KHAC_PHUC:'Đã khắc phục',HUY:'Đã hủy'};
  const backlogs=equipmentInsightRead_(context,'TON_DONG_PT',r=>belongs(r)&&overlap(r,'Ngay_Bat_Dau','Ngay_Ket_Thuc'));
  const backlogHistory=backlogs.map(row=>{
    const status=equipmentBacklogStatus_(row);
    const start=equipmentInsightDate_(row.Ngay_Bat_Dau), end=equipmentInsightDate_(row.Ngay_Ket_Thuc);
    const through=end && end<range.to ? end : range.to;
    return Object.assign({},row,{
      So_Ngay_Ton:start ? Math.max(0,equipmentBacklogDaysInclusive_(start,through)) : '',
      Trang_Thai_Ton_Dong:backlogLabels[status]
    });
  });
  add('TON_DONG','Tồn đọng',[['Ma_TD','Mã tồn đọng'],['Nhom_Ton_Dong','Nhóm tồn đọng'],['Ngay_Bat_Dau','Bắt đầu'],['Ngay_Ket_Thuc','Kết thúc'],['So_Ngay_Ton','Số ngày tồn'],['Noi_Dung_Ton_Dong','Nội dung'],['Ket_Qua_Khac_Phuc','Kết quả khắc phục'],['Trang_Thai_Ton_Dong','Trạng thái'],['Huy_Ghi_Nhan','Hủy']],backlogHistory,'Ngay_Bat_Dau',['Ngay_Bat_Dau','Ngay_Ket_Thuc']);
  const sectionBases={SC:'NK_SC',CV:'LS_CV_SC',GH:'LS_GH',BD:'NK_BD',PHIEN:'LS_PHIEN_BD',DAC_TINH:'DM_DAC_TINH_PT',DAI_TU:'LS_DAI_TU_DC',TON_DONG:'TON_DONG_PT'};
  sections.forEach(section=>{const conflicts=(context.conflicts||[]).filter(c=>c.base===(sectionBases[section.key]||section.key));section.omittedCodes=conflicts.map(c=>c.id);section.note=conflicts.length?'Chưa hiển thị '+conflicts.length+' mã bị trùng/xung đột: '+section.omittedCodes.join(', ')+'. Xem Nguồn và phạm vi dữ liệu.':'';});
  return {equipment:equipmentInsightSerialize_([pt],[])[0],sections:sections,sources:Array.from(new Set(context.sources)),warnings:context.warnings,partial:Boolean((context.conflicts||[]).length),checkedAt:new Date().toISOString()};
}

/** Approved profile roll-up: count valid distinct record codes with the same
 * overlap scope as the PT profile. Each physical source is scanned once/base.
 * Incomplete counts remain lower bounds; a missing source never means zero. */
function getEquipmentProfileSummary(input) {
  requireManagerSession_();
  const range=equipmentInsightRange_(input||{}), catalog=getEquipmentInsightCatalog();
  const context=equipmentInsightStore_();context.conflictMode='report';context.trackCompleteness=true;
  const byCode=new Map();
  catalog.equipment.filter(pt=>isEquipmentAssignable_({Trang_thai:pt.trangThai})).forEach(pt=>byCode.set(equipmentInsightCode_(pt.maPt),Object.assign({},pt,{sc:0,bd:0,daiTu:0,tonDong:0,incomplete:[]})));
  const belongs=row=>byCode.has(equipmentInsightCode_(row.Ma_PT_Ref||row.Ma_PT));
  const overlap=(row,start,end)=>{const a=equipmentInsightDate_(row[start]),b=equipmentInsightDate_(row[end]);return a&&a<=range.to&&(!b||b>=range.from);};
  const reads={};
  reads.NK_SC=equipmentInsightRead_(context,'NK_SC',r=>belongs(r)&&overlap(r,'Ngay_Gio_BD','Ngay_Gio_HT'),null,true);
  reads.NK_BD=equipmentInsightRead_(context,'NK_BD',belongs);
  const bdToPt=new Map(reads.NK_BD.filter(r=>equipmentInsightText_(r.Trang_Thai)!=='HUY').map(r=>[equipmentInsightText_(r.Ma_NK_BD),equipmentInsightCode_(r.Ma_PT_Ref||r.Ma_PT)]));
  reads.LS_PHIEN_BD=equipmentInsightRead_(context,'LS_PHIEN_BD',r=>equipmentInsightText_(r.Loai_KT_Phien)!=='HUY'&&bdToPt.has(equipmentInsightText_(r.Ma_NK_BD_Ref))&&overlap(r,'Ngay_Gio_BD','Ngay_Gio_KT'));
  reads.LS_DAI_TU_DC=equipmentInsightRead_(context,'LS_DAI_TU_DC',r=>belongs(r)&&overlap(r,'Ngay_Gio_BD_Dai_Tu',r.Ngay_Gio_HT_Dai_Tu?'Ngay_Gio_HT_Dai_Tu':'Ngay_Gio_Huy'));
  reads.TON_DONG_PT=equipmentInsightRead_(context,'TON_DONG_PT',r=>belongs(r)&&overlap(r,'Ngay_Bat_Dau','Ngay_Ket_Thuc'));
  [['NK_SC','sc'],['LS_DAI_TU_DC','daiTu'],['TON_DONG_PT','tonDong']].forEach(([base,field])=>reads[base].forEach(row=>byCode.get(equipmentInsightCode_(row.Ma_PT_Ref||row.Ma_PT))[field]++));
  new Set(reads.LS_PHIEN_BD.map(r=>equipmentInsightText_(r.Ma_NK_BD_Ref))).forEach(id=>{const pt=byCode.get(bdToPt.get(id));if(pt)pt.bd++;});
  const baseFields={NK_SC:'sc',NK_BD:'bd',LS_PHIEN_BD:'bd',LS_DAI_TU_DC:'daiTu',TON_DONG_PT:'tonDong'};
  const mark=(field,codes)=>codes.forEach(code=>{const pt=byCode.get(code);if(pt&&!pt.incomplete.includes(field))pt.incomplete.push(field);});
  Object.keys(baseFields).forEach(base=>{if(!context.sources.some(s=>new RegExp(' / '+base+'(?:_\\d{4})?$').test(s)))mark(baseFields[base],[...byCode.keys()]);});
  [...(context.conflicts||[]),...(context.omittedRows||[])].forEach(item=>{
    const codes=[...(item.equipmentCodes||[]),...(item.maintenanceIds||[]).map(id=>bdToPt.get(id))].filter(Boolean);
    mark(baseFields[item.base],codes);
  });
  const equipmentRows=[...byCode.values()].map(pt=>({maPt:pt.maPt,tenPt:pt.tenPt,nhomPt:pt.nhomPt||'Chưa khai báo nhóm',trangThai:pt.trangThai,sc:pt.sc,bd:pt.bd,daiTu:pt.daiTu,tonDong:pt.tonDong,incomplete:pt.incomplete}));
  const groups=new Map();
  equipmentRows.forEach(pt=>{let group=groups.get(pt.nhomPt);if(!group){group={nhomPt:pt.nhomPt,ptCount:0,sc:0,bd:0,daiTu:0,tonDong:0,incomplete:[]};groups.set(pt.nhomPt,group);}group.ptCount++;['sc','bd','daiTu','tonDong'].forEach(field=>{group[field]+=pt[field];if(pt.incomplete.includes(field)&&!group.incomplete.includes(field))group.incomplete.push(field);});});
  return {equipmentRows:equipmentRows,groupRows:[...groups.values()].sort((a,b)=>a.nhomPt.localeCompare(b.nhomPt,'vi')),sources:[...new Set(context.sources)],warnings:context.warnings,partial:equipmentRows.some(pt=>pt.incomplete.length>0),checkedAt:new Date().toISOString()};
}

/** Checklist answers stay in their original source. Loaded on demand to avoid scanning them on every profile open. */
function getEquipmentProfileChecklist(input) {
  requireManagerSession_();
  const query=input||{}, range=equipmentInsightRange_(query), code=equipmentInsightCode_(query.maPt);
  const pt=(getCachedSheetData_(SHEET_NAMES.DM_PT)||[]).find(r=>equipmentInsightCode_(r.Ma_PT)===code);
  if(!pt) throw new Error('Mã PT không có trong danh mục.');
  if(range.to-range.from>31*86400000) throw new Error('Checklist xem tối đa 31 ngày mỗi lần; thu gọn khoảng ngày rồi tải Checklist.');
  const end=new Date(Math.min(range.to.getTime(),Date.now()));
  const result=getChecklistAbnormalReport(range.from,end);
  const section=equipmentInsightSection_('CHECKLIST','Checklist: câu trả lời cần xem xét', [['checklistDate','Ngày Checklist'],['submittedAt','Gửi lúc'],['hourValue','Chỉ số giờ'],['question','Câu hỏi'],['answer','Câu trả lời']], (result.rows||[]).filter(r=>equipmentInsightCode_(r.maPt)===code));
  return {section:section,missing:(result.missingChecklist||[]).filter(r=>equipmentInsightCode_(r.maPt)===code),sources:result.fileStatus||[],configSource:result.configSource};
}

/** Diagnostic suggestions only. Resolve formatting candidates only when there is
 * exactly one matching catalog code; never rewrite or silently fix a reference. */
function equipmentInsightReferenceKey_(value, parent) {
  const text=equipmentInsightCode_(value).normalize('NFC');
  if(parent==='DM_NV'&&/^\d+$/.test(text))return text.replace(/^0+(?=\d)/,'');
  return parent==='DM_HU_HONG'?text.replace(/\s*-\s*/g,'-'):text;
}
function equipmentInsightQualityLinks_(stores) {
  const keys=Object.assign({},EQUIPMENT_INSIGHT_KEYS_,{DM_NHOM_PT:'Ma_Nhom',KH_BD_PT:'Ma_KH_BD'});
  const relations={
    PHAN_CONG_PT:[['Ma_PT_Ref','DM_PT'],['Ma_NV_Ref','DM_NV']],
    NK_SC:[['Ma_PT_Ref','DM_PT'],['Ma_HH_Ref','DM_HU_HONG'],['Nguoi_BC_Ref','DM_NV'],['Nguoi_HT_Ref','DM_NV']],
    LS_GH:[['Ma_NK_Ref','NK_SC'],['Nguoi_Ghi_Nhan_Ref','DM_NV']],LS_CV_SC:[['Ma_NK_Ref','NK_SC'],['Nguoi_Ghi_Nhan_Ref','DM_NV']],
    LS_GIO_HD:[['Ma_PT_Ref','DM_PT'],['Nguoi_Ghi_Nhan_Ref','DM_NV']],LS_GIO_DC:[['Ma_PT_Ref','DM_PT'],['Nguoi_Ghi_Nhan_Ref','DM_NV']],
    DM_DAC_TINH_PT:[['Ma_PT_Ref','DM_PT'],['Nguoi_Duyet_Ref','DM_NV']],DM_NHOM_PT:[['Nguoi_Tao','DM_NV']],KH_BD_PT:[['Ma_PT_Ref','DM_PT']],
    NK_BD:[['Ma_PT_Ref','DM_PT'],['Ma_KH_BD_Ref','KH_BD_PT'],['Ma_Dai_Tu_Ref','LS_DAI_TU_DC']],
    LS_PHIEN_BD:[['Ma_NK_BD_Ref','NK_BD'],['Ma_NV_BD','DM_NV'],['Ma_NV_KT','DM_NV']],
    LS_DAI_TU_DC:[['Ma_PT_Ref','DM_PT'],['Ma_KH_BD_Ref','KH_BD_PT'],['Ma_NK_SC_Ref','NK_SC']],
    TON_DONG_PT:[['Ma_PT','DM_PT']],LK_TD_NK_SC:[['Ma_TD_Ref','TON_DONG_PT'],['Ma_NK_SC_Ref','NK_SC']],LS_AUDIT_LOG:[['Ma_NV_Ref','DM_NV']]
  };
  const entries=[],indexes={},groups=new Map();
  const add=(key,meta,item)=>{
    let group=groups.get(key);if(!group){group=Object.assign({count:0,locations:[],maPt:''},meta);groups.set(key,group);}
    group.count++;
    if(group.locations.length<20){
      const location={source:item.source,sheet:item.sheet,row:item.line,code:item.id,field:meta.field||'',value:meta.value||'',maPt:equipmentInsightText_(item.data.Ma_PT_Ref||item.data.Ma_PT),differences:meta.differences||''};
      if(meta.differences)location.differenceValues=meta.differences.split(', ').map(field=>({field:field,value:item.data[field] instanceof Date?item.data[field].toISOString():item.data[field]==null?'':item.data[field]}));
      group.locations.push(location);
    }
  };
  stores.forEach((ss,i)=>ss.getSheets().forEach(sheet=>{
    const name=sheet.getName(),base=name.replace(/_\d{4}$/,''),pk=keys[base];
    if((!pk&&!relations[base])||sheet.getLastRow()<=3)return;
    const h=sheet.getRange(3,1,1,sheet.getLastColumn()).getValues()[0].map(equipmentInsightText_);
    sheet.getRange(4,1,sheet.getLastRow()-3,h.length).getValues().forEach((values,index)=>{
      if(values.every(v=>v===''||v==null))return;
      const row={};h.forEach((k,j)=>{if(k)row[k]=values[j];});
      const id=equipmentInsightText_(pk?row[pk]:row.Ma_NV_Ref||[row.Ma_TD_Ref,row.Ma_NK_SC_Ref].join('|'));
      const item={data:row,id:id,base:base,source:i===0?'File chính':'Kho sâu',sheet:name,line:index+4};entries.push(item);
      if(!pk)return;
      if(!id){add(base+'|NO_KEY',{level:'ERROR',category:'Khóa dữ liệu',detail:base+' có dòng thiếu '+pk+'.',proposal:'Bổ sung mã còn thiếu theo hồ sơ gốc.',field:pk},item);return;}
      indexes[base]=indexes[base]||new Map();const list=indexes[base].get(id)||[];list.push(item);indexes[base].set(id,list);
    });
  }));
  Object.keys(indexes).forEach(base=>indexes[base].forEach((items,id)=>{
    if(new Set(items.map(item=>equipmentInsightStable_(item.data))).size<2)return;
    const fields=Array.from(new Set(items.flatMap(item=>Object.keys(item.data)))).filter(k=>k!=='STT');
    const changes=fields.filter(k=>new Set(items.map(item=>equipmentInsightStable_({[k]:item.data[k]}))).size>1);
    const proposal=base==='PHAN_CONG_PT'?'Kiểm tra từng cặp NV–PT trước khi sửa Mã PC trùng.':'So sánh các hồ sơ cùng mã trước khi sửa mã trùng.';
    items.forEach(item=>add(base+'|DUP|'+id,{level:'ERROR',category:'Khóa dữ liệu',detail:base+': mã '+id+' trùng nhưng khác dữ liệu.',proposal:proposal,differences:changes.join(', ')},item));
  }));
  const aliases={};Object.keys(indexes).forEach(base=>{aliases[base]=new Map();indexes[base].forEach((items,id)=>{const key=equipmentInsightReferenceKey_(id,base),set=aliases[base].get(key)||new Set();set.add(id);aliases[base].set(key,set);});});
  entries.forEach(item=>(relations[item.base]||[]).forEach(([field,parent])=>{
    const refs=item.base==='PHAN_CONG_PT'&&field==='Ma_PT_Ref'?equipmentInsightText_(item.data[field]).split(/[,;]/).map(s=>s.trim()).filter(Boolean):[equipmentInsightText_(item.data[field])];
    refs.forEach(ref=>{
    // AUTO_Checklist is the explicit writer identity used by Checklist_Service,
    // not a personnel code. Scope this exception to that exact history field.
    if(!ref||parent==='DM_NV'&&(/^SYSTEM(?:_|$)/i.test(ref)||item.base==='LS_GIO_HD'&&field==='Nguoi_Ghi_Nhan_Ref'&&ref==='AUTO_Checklist'))return;
    if(indexes[parent]&&indexes[parent].has(ref))return;
    const candidates=Array.from(aliases[parent]&&aliases[parent].get(equipmentInsightReferenceKey_(ref,parent))||[]);
    const formatting=candidates.length===1;
    const fieldNames={Ma_PT_Ref:'Mã PT',Ma_PT:'Mã PT',Ma_HH_Ref:'Mã hư hỏng',Nguoi_BC_Ref:'Người báo cáo',Nguoi_HT_Ref:'Người hoàn thành',Nguoi_Ghi_Nhan_Ref:'Người ghi nhận',Nguoi_Duyet_Ref:'Người duyệt',Nguoi_Tao:'Người tạo',Ma_NV_Ref:'Nhân viên',Ma_NV_BD:'Nhân viên BD',Ma_NV_KT:'Nhân viên kiểm tra',Ma_NK_Ref:'Phiếu SC',Ma_NK_SC_Ref:'Phiếu SC',Ma_KH_BD_Ref:'Kế hoạch BD',Ma_NK_BD_Ref:'Kỳ BD',Ma_Dai_Tu_Ref:'Mã đại tu',Ma_TD_Ref:'Mã tồn đọng'};
    const subject=(fieldNames[field]||field)+(parent==='DM_NV'?' (Mã NV)':'');
    const detail=item.base+': '+subject+' '+ref+' không có trong '+parent+(formatting?'; có mã '+candidates[0]:'' )+'.';
    const invalid=/^(undefined|null|nan)$/i.test(ref);
    const proposal=formatting?'Kiểm tra đúng '+(parent==='DM_NV'?'nhân viên':'đối tượng')+'; nếu đúng, sửa mã '+ref+' thành '+candidates[0]+'.':invalid?'Tra hồ sơ gốc để thay '+ref+' bằng mã đúng.':candidates.length>1?'Có nhiều mã gần giống: '+candidates.join(', ')+'. Kiểm tra mã đúng trước khi sửa.':'Tra hồ sơ gốc để sửa mã hoặc bổ sung danh mục còn thiếu.';
    add([item.base,field,parent,ref].join('|'),{level:formatting?'FORMAT':invalid?'ERROR':'WARNING',category:formatting?'Định dạng mã':'Liên kết dữ liệu',detail:detail,proposal:proposal,field:field,value:ref},item);
    });
  }));
  return Array.from(groups.values());
}

function getEquipmentDataQuality() {
  requireManagerSession_();
  const issues=[], add=(level,category,detail,maPt)=>issues.push({level:level,category:category,detail:detail,maPt:maPt||''});
  const main=getSS_(); let deep=null, complete=true;
  try { deep=getDeepSS_(); } catch(error) { complete=false;add('ERROR','Nguồn dữ liệu','Không đọc được kho sâu: '+error.message); }
  const stores=[main,deep].filter(Boolean);
  stores.forEach((ss,i)=>qlbtSchemaErrors_(ss,i===0).forEach(msg=>add('ERROR','Cấu trúc',(i===0?'File chính: ':'Kho sâu: ')+msg)));
  try {
    issues.push(...equipmentInsightQualityLinks_(stores));
  } catch(error) { complete=false;add('ERROR','Nguồn dữ liệu','Chưa kiểm tra đủ liên kết: '+error.message); }
  let pts=[], traits=[];
  try {
    const current={stores:[{ss:main,label:'File chính'}],sources:[],warnings:[]};
    pts=equipmentInsightRead_(current,'DM_PT',null,null,true);
    traits=equipmentInsightRead_(current,'DM_DAC_TINH_PT');
  }
  catch(error){complete=false;add('ERROR','Nguồn dữ liệu',error.message);}
  const now=new Date(), traitCodes=new Set(traits.filter(r=>{
    const d=equipmentInsightDate_(r.Ngay_Hieu_Luc);return d&&d<=now&&equipmentInsightCode_(r.Trang_Thai||'DA_DUYET')==='DA_DUYET';
  }).map(r=>equipmentInsightCode_(r.Ma_PT_Ref)));
  const active=pts.filter(isEquipmentAssignable_);
  active.forEach(pt=>{if(!traitCodes.has(equipmentInsightCode_(pt.Ma_PT)))add('WARNING','Đặc tính','PT chưa có hồ sơ đặc tính đang áp dụng.',equipmentInsightText_(pt.Ma_PT));});
  try {
    const config=getChecklistConfigFromSheet_(), configs=config.configs||[];
    if(!config.fromSheet)add('WARNING','Checklist','Checklist đang dùng cấu hình dự phòng.');
    active.forEach(pt=>{
      const match=configs.some(cfg=>equipmentInsightCode_(cfg.nhom)===equipmentInsightCode_(pt.Nhom_PT)&&(!cfg.maPtFixed||equipmentInsightCode_(cfg.maPtFixed)===equipmentInsightCode_(pt.Ma_PT)));
      if(!match)add('WARNING','Checklist','PT/nhóm chưa có cấu hình file Checklist.',equipmentInsightText_(pt.Ma_PT));
    });
    (getChecklistMeterConfirmations_()||[]).filter(isPendingChecklistMeterConfirmation_).forEach(r=>add('WARNING','Đồng hồ','Chỉ số giảm/thay đồng hồ chưa được xác nhận.',equipmentInsightText_(r.maPt)));
  }catch(error){complete=false;add('ERROR','Checklist','Chưa kiểm tra đủ nguồn/cấu hình: '+error.message);}
  issues.forEach((r,i)=>{r.id='DQ'+(i+1);r.count=r.count||1;r.locations=r.locations||[];r.proposal=r.proposal||(r.category==='Đặc tính'?'Khai báo và duyệt đặc tính tại Thiết lập bảo dưỡng.':r.category==='Checklist'?'Kiểm tra nhóm/PT trong cấu hình file Checklist.':r.category==='Đồng hồ'?'Xác nhận đồng hồ tại Auto Checklist & Thiếu giờ HĐ.':'Kiểm tra quyền truy cập file và các cột bắt buộc.');});
  issues.forEach(r=>r.proposalShort=r.proposal);
  issues.sort((a,b)=>({ERROR:0,WARNING:1,FORMAT:2}[a.level]-{ERROR:0,WARNING:1,FORMAT:2}[b.level])||a.category.localeCompare(b.category,'vi'));
  return {issues:issues,complete:complete,checkedAt:new Date().toISOString(),stores:deep?['File chính','Kho sâu']:['File chính'],equipmentCount:pts.length,summary:{errors:issues.filter(r=>r.level==='ERROR').length,warnings:issues.filter(r=>r.level==='WARNING').length,formats:issues.filter(r=>r.level==='FORMAT').length,occurrences:issues.reduce((n,r)=>n+r.count,0)}};
}

/** New advisory calculation approved by the user. It never advances an existing BD deadline. */
function equipmentInsightForecast_(plan, history, windowDays, nowValue) {
  const now=equipmentInsightDate_(nowValue)||new Date(), cutoff=new Date(now.getTime()-windowDays*86400000);
  cutoff.setHours(0,0,0,0);
  const result={maPt:plan.maPt,nhomPt:plan.nhomPt,phanHe:plan.phanHe,capKeTiep:plan.capKeTiep,
    maKhBd:plan.maKhBd,mocGioDenHan:plan.mocGioDenHan,chiSoHienTai:plan.chiSoHienTai,
    ngayChiSo:plan.ngayChiSo||'',windowDays:windowDays,points:0,spanDays:0,rate:null,remaining:null,
    forecastDate:'',status:'INSUFFICIENT',note:'Cần ít nhất 2 mốc hợp lệ cách nhau 7 ngày trong kỳ đã chọn.'};
  const blocked={KE_HOACH_TAM_KHOA:'Kế hoạch đang tạm khóa.',DANG_BAO_DUONG:'Đã có phiên BD đang thực hiện.',TAM_DUNG:'Kỳ BD đang tạm dừng.',LECH_TRANG_THAI:'Cần đối chiếu trạng thái PT trước.',CHO_XAC_NHAN_DONG_HO:'Đồng hồ đang chờ xác nhận.'};
  if(blocked[plan.category])return Object.assign(result,{status:'BLOCKED',note:blocked[plan.category]});
  const due=maintenanceNumber_(plan.mocGioDenHan);
  if(due==null)return Object.assign(result,{status:'CALENDAR',note:'Kế hoạch theo ngày; xem ngày đến hạn hiện hành, không ngoại suy từ giờ.'});
  const points=(history||[]).map(r=>({at:equipmentInsightDate_(r.Ngay_Ghi_Nhan),value:maintenanceNumber_(r.Chi_So_Moi),
    replacement:/thay.*dong\s*ho|reset/.test(equipmentInsightText_(r.Loai_Ghi_Nhan).normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[đĐ]/g,'d').toLowerCase())}))
    .filter(p=>p.at && p.at<=now && p.value!=null && p.value>=0).sort((a,b)=>a.at-b.at);
  const latest=points[points.length-1];
  if(latest){result.chiSoHienTai=latest.value;result.ngayChiSo=latest.at.toISOString();result.remaining=due-latest.value;}
  let segment=points.filter(p=>p.at>=cutoff);
  let resetIndex=-1;segment.forEach((p,i)=>{if(p.replacement)resetIndex=i;});
  if(resetIndex>=0)segment=segment.slice(resetIndex);
  const unique=[];
  for(const point of segment){
    const previous=unique[unique.length-1];
    if(previous && previous.at.getTime()===point.at.getTime()){
      if(previous.value!==point.value)return Object.assign(result,{status:'REVIEW',note:'Cùng thời điểm có nhiều chỉ số khác nhau; cần đối chiếu.'});
      continue;
    }
    if(previous && point.value<previous.value)return Object.assign(result,{status:'REVIEW',note:'Chỉ số giảm chưa có ghi nhận thay/reset; cần đối chiếu trước khi dự báo.'});
    unique.push(point);
  }
  result.points=unique.length;
  if(unique.length){
    result.firstPointDate=unique[0].at.toISOString();
    result.firstPointMeter=unique[0].value;
  }
  if(latest && result.remaining<=0)return Object.assign(result,{status:'REACHED',note:'Chỉ số đã chạm/vượt mốc BD; xem Theo dõi kỳ bảo dưỡng kế tiếp.'});
  if(unique.length<2)return result;
  const first=unique[0],last=unique[unique.length-1],span=(last.at-first.at)/86400000;
  result.spanDays=span;
  if(span<7)return result;
  result.rate=(last.value-first.value)/span;
  if(result.rate<=0)return Object.assign(result,{status:'NO_GROWTH',note:'Chỉ số không tăng trong đoạn hợp lệ; chưa thể dự báo ngày chạm mốc.'});
  const estimated=new Date(last.at.getTime()+result.remaining/result.rate*86400000);
  if(isNaN(estimated.getTime()))return Object.assign(result,{status:'REVIEW',note:'Tốc độ quá nhỏ để ngoại suy ngày hợp lệ; cần thêm dữ liệu.'});
  const ageDays=Math.floor((now-last.at)/86400000),stale=ageDays>=7 || estimated<now;
  return Object.assign(result,{forecastDate:estimated.toISOString(),status:stale?'STALE':'FORECAST',
    note:(resetIndex>=0?'Chỉ dùng đoạn sau lần thay/reset. ':'')+(stale?'Mốc giờ đã cũ hoặc ngày dự kiến đã qua; cập nhật chỉ số để đối chiếu.':'Ước tính từ mốc giờ cuối; mức sử dụng thực tế có thể thay đổi.')});
}

function equipmentInsightForecastSchedule_(plan, row, now, endDay, configs) {
  const events = [];
  const answer = {events:events, cycleCaps:[], review:''};
  const calendar = row.status === 'CALENDAR';
  const today = maintenanceDayKey_(now);
  const firstDate = equipmentInsightDate_(calendar ? plan.ngayDenHan : row.forecastDate);
  if (row.status !== 'FORECAST' && !calendar) {
    answer.review = row.note;
    return answer;
  }
  if (!firstDate || maintenanceDayKey_(firstDate) < today || (calendar && maintenanceDayKey_(firstDate) === today)) {
    answer.review = firstDate ? 'Kỳ hiện hành đã đến hạn hoặc quá hạn.' : 'Chưa có ngày đến hạn.';
    return answer;
  }

  const equipment = {Ma_PT:plan.maPt, Nhom_PT:plan.nhomPt};
  const current = {Ma_PT_Ref:plan.maPt, Phan_He:plan.phanHe, Buoc_Chu_Ky_Hien_Tai:plan.buocChuKy || 0};
  let date = firstDate;
  let meter = calendar ? null : maintenanceNumber_(row.mocGioDenHan);
  let cap = plan.isPostOverhaul ? 'SDT' : maintenanceCap_(plan.capKeTiep);
  try {
    const cycleConfigs = plan.isPostOverhaul ? [] : maintenanceConfigsForCycle_(current, equipment, configs);
    answer.cycleCaps = cycleConfigs.map(config => maintenanceCap_(config.Cap_BD));
    if (!plan.isPostOverhaul) {
      const cycle = maintenanceCycleState_(cycleConfigs);
      if (!cycle || (cycle.type === 'THANG') !== calendar) throw new Error('Thiếu cấu hình chu kỳ phù hợp.');
      const position = maintenanceNextCyclePosition_(current.Buoc_Chu_Ky_Hien_Tai, maintenanceCycleLength_(cycle));
      const expected = calendar ? cycle.rows[position - 1].Cap_BD : maintenanceCycleCapAtPosition_(cycle, position);
      if (cap !== expected) throw new Error('Cấp kế tiếp không khớp bước chu kỳ.');
    }
    while (maintenanceDayKey_(date) <= endDay) {
      if (events.length >= 1000) throw new Error('Số mốc dự báo vượt giới hạn. Kiểm tra lại chu kỳ.');
      events.push({date:date.toISOString(), meter:meter, cap:cap, dayKey:maintenanceDayKey_(date)});
      if (plan.isPostOverhaul) break;
      const next = calculateNextMaintenancePlan_(current, equipment, cycleConfigs, meter, date);
      const nextMeter = maintenanceNumber_(next.Moc_Gio_Den_Han);
      const nextDate = calendar ? maintenanceDate_(next.Ngay_Den_Han)
        : new Date(firstDate.getTime() + (nextMeter - row.mocGioDenHan) / row.rate * 86400000);
      if (!nextDate || !isFinite(nextDate.getTime()) || nextDate <= date || (!calendar && nextMeter <= meter)) {
        throw new Error('Mốc bảo dưỡng kế tiếp không tăng.');
      }
      date = nextDate;
      meter = nextMeter;
      cap = maintenanceCap_(next.Cap_Ke_Tiep);
      current.Buoc_Chu_Ky_Hien_Tai = next.Buoc_Chu_Ky_Hien_Tai;
    }
  } catch (error) {
    answer.events = [];
    answer.review = error.message;
  }
  return answer;
}

function getMaintenanceForecastData(input) {
  requireManagerSession_();
  const days=Number(input&&input.windowDays||30);
  if(![30,60,90,180,365].includes(days))throw new Error('Kỳ dự báo chỉ chọn 30, 60, 90, 180 hoặc 365 ngày.');
  const includeSchedule = Boolean(input && input.includeSchedule === true);
  const now=new Date(),range={from:new Date(now.getTime()-days*86400000),to:now},context=equipmentInsightStore_();
  const endDay=maintenanceDayKey_(new Date(now.getTime()+days*86400000));
  const pending=new Set((getChecklistMeterConfirmations_()||[]).filter(isPendingChecklistMeterConfirmation_).map(r=>equipmentInsightCode_(r.maPt)));
  const histories={};
  const plans=getMaintenancePlanDataMeasuredImpl_(false, '', true).rows;
  const configs=includeSchedule ? maintenanceRows_(SHEET_NAMES.DM_CAP_BD, false) : [];
  const sourcesByPlan=plans.map(plan=>maintenanceMeterSheetForPhase_(plan.phanHe,plan.maPt));
  Array.from(new Set(sourcesByPlan)).forEach(base=>{
    histories[base]=Object.create(null);
    equipmentInsightRead_(context,base,r=>{const date=equipmentInsightDate_(r.Ngay_Ghi_Nhan);return date&&date<=now;},range).forEach(row=>{
      const code=equipmentInsightCode_(row.Ma_PT_Ref);(histories[base][code]||(histories[base][code]=[])).push(row);
    });
  });
  const rows=plans.map((plan,index)=>{
    const base=sourcesByPlan[index],code=equipmentInsightCode_(plan.maPt);
    const safePlan=base==='LS_GIO_HD'&&pending.has(code)?Object.assign({},plan,{category:'CHO_XAC_NHAN_DONG_HO'}):plan;
    const row=Object.assign(equipmentInsightForecast_(safePlan,histories[base][code]||[],days,now),{meterSource:base});
    if(includeSchedule)Object.assign(row,equipmentInsightForecastSchedule_(safePlan,row,now,endDay,configs));
    return row;
  });
  return {rows:rows,windowDays:days,checkedAt:now.toISOString(),historyStartDay:maintenanceDayKey_(range.from),
    forecastStartDay:maintenanceDayKey_(now),forecastEndDay:endDay,sources:Array.from(new Set(context.sources)),warnings:context.warnings};
}

/** Ordered categories, not a new risk score. Existing BD/open-SC/recurrent definitions are reused. */
function getEquipmentPriorityData(input) {
  requireManagerSession_();
  const query=input||{},range=equipmentInsightRange_(query),context=equipmentInsightStore_();
  const pts=(getCachedSheetData_(SHEET_NAMES.DM_PT)||[]).filter(isEquipmentAssignable_);
  const map=Object.create(null);pts.forEach(pt=>{const code=equipmentInsightCode_(pt.Ma_PT);map[code]={maPt:equipmentInsightText_(pt.Ma_PT),nhomPt:equipmentInsightText_(pt.Nhom_PT),tenPt:equipmentInsightText_(pt.Ten_PT),overdue:[],repairs:[],backlogs:[],recurrences:[],category:0};});
  const repairs=equipmentInsightRead_(context,'NK_SC',null,null,true);
  repairs.filter(isRepairRecordOpen_).forEach(r=>{const pt=map[equipmentInsightCode_(r.Ma_PT_Ref)];if(pt)pt.repairs.push(equipmentInsightText_(r.Ma_NK));});
  equipmentInsightRead_(context,'TON_DONG_PT').forEach(r=>{const pt=map[equipmentInsightCode_(r.Ma_PT)];if(pt&&equipmentBacklogStatus_(r)==='CHUA_KHAC_PHUC')pt.backlogs.push(equipmentInsightText_(r.Ma_TD));});
  getMaintenancePlanDataMeasuredImpl_(false, '', true).rows.filter(r=>r.category==='QUA_HAN').forEach(r=>{const pt=map[equipmentInsightCode_(r.maPt)];if(pt)pt.overdue.push(r.maKhBd+' · '+r.capKeTiep+' · '+r.phanHe);});
  const timezone=Session.getScriptTimeZone();
  getRecurrentFailureAnalysis(Utilities.formatDate(range.from,timezone,'yyyy-MM-dd'),Utilities.formatDate(range.to,timezone,'yyyy-MM-dd'),'ALL','',{recurrenceDays:30,includePlanned:false}).filter(r=>r.recurrenceCount>0).forEach(r=>{const pt=map[equipmentInsightCode_(r.maPt)];if(pt)pt.recurrences.push({maHh:r.maHh,count:r.recurrenceCount});});
  const rows=Object.values(map).filter(r=>r.overdue.length||r.repairs.length||r.backlogs.length||r.recurrences.length);
  rows.forEach(r=>{r.category=r.overdue.length?1:r.repairs.length?2:r.backlogs.length?3:4;});
  rows.sort((a,b)=>a.category-b.category||a.maPt.localeCompare(b.maPt,'vi',{numeric:true}));
  return {rows:rows,checkedAt:new Date().toISOString(),from:equipmentInsightDateText_(range.from),to:equipmentInsightDateText_(range.to),sources:Array.from(new Set(context.sources)),warnings:context.warnings,
    recurrenceRule:'Dùng quy tắc lỗi lặp hiện hành: SC Đột xuất/Chủ động, cùng Mã HH, lần trước đã hoàn thành và lần sau bắt đầu trong 30 ngày; cả hai lần nằm trong kỳ chọn.'};
}

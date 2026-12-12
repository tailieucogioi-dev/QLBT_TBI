// Editor-only preparation/conversion. No public RPC and no automatic invocation.
function assignmentGroupingPlan_(rows, people, equipment) {
  const errors = [], warnings = [];
  const owners=new Map();
  (rows||[]).forEach(function(row){
    const code=String(row.Ma_PC||'').trim(),nv=String(row.Ma_NV_Ref||'').trim();
    if(!code){errors.push('Có dòng trống Mã PC của NV '+nv+'.');return;}
    if(owners.has(code)&&owners.get(code)!==nv)errors.push('Mã PC '+code+' đang dùng cho hai nhân viên khác nhau; cần đối chiếu trước khi gộp.');
    owners.set(code,nv);
  });
  const groups = assignmentGroupRows_(rows);
  try { assignmentAssertUniqueKeys_(groups); } catch(error){errors.push(error.message);}
  groups.forEach(function(group) {
    const nv = String(group.Ma_NV_Ref || '').trim();
    try {
      const staff=people.find(row => String(row.Ma_NV || '').trim() === nv), codes=assignmentPtCodes_(group.Ma_PT_Ref);
      assignmentValidateSelection_(staff, codes, equipment, {preserveExisting:true});
      if(!isStaffAvailable_(staff))warnings.push({maNv:nv,message:'Giữ tham chiếu cũ của nhân viên đã nghỉ/chuyển công tác; không cấp phân công mới.'});
      codes.forEach(code=>{const pt=equipment.find(row=>String(row.Ma_PT||'').trim()===code);if(!isEquipmentAssignable_(pt))warnings.push({maNv:nv,maPt:code,message:'Giữ tham chiếu cũ của PT thanh lý/chuyển đơn vị; không tạo quyền dùng PT này.'});});
      assignmentExtraValuesAgree_(rows.filter(row => String(row.Ma_NV_Ref || '').trim() === nv));
    } catch (error) { errors.push({maNv:nv, maPc:group.Ma_PC, message:error.message}); }
  });
  return {ready:errors.length === 0, before:rows.length, after:groups.length, errors:errors, warnings:warnings,
    rows:groups.map(function(row) { const copy=Object.assign({},row);delete copy.Ma_PC_Cu;return copy; }),
    codeMapping:groups.map(row=>({maNv:row.Ma_NV_Ref, keptMaPc:row.Ma_PC, oldMaPc:row.Ma_PC_Cu}))};
}

function assignmentConversionSnapshot_() {
  const sheet = getSS_().getSheetByName(SHEET_NAMES.PHAN_CONG_PT);
  if (!sheet) throw new Error('Không có sheet PHAN_CONG_PT.');
  const width = sheet.getLastColumn(), count = Math.max(0, sheet.getLastRow() - 3);
  const headers = sheet.getRange(3,1,1,width).getValues()[0].map(v=>String(v||'').trim());
  ['Ma_PC','Ma_NV_Ref','Ma_PT_Ref'].forEach(key=>{if(headers.filter(header=>header===key).length!==1)throw new Error('Hàng 3 phải có đúng một cột '+key+'.');});
  const values = count ? sheet.getRange(4,1,count,width).getValues() : [];
  const formulas = count ? sheet.getRange(4,1,count,width).getFormulas() : [];
  if (formulas.some(row=>row.some(Boolean))) throw new Error('PHAN_CONG_PT có công thức; cần đối chiếu trước khi chuyển.');
  const rows=values.filter(row=>row.some(v=>v!==''&&v!=null)).map(row=>{const obj={};headers.forEach((key,i)=>{if(key)obj[key]=row[i];});return obj;});
  const people=getSheetDataOptimized_(SHEET_NAMES.DM_NV), equipment=getSheetDataOptimized_(SHEET_NAMES.DM_PT);
  const source=JSON.stringify({headers:headers,values:values,people:people,equipment:equipment});
  const fingerprint=Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256,source,Utilities.Charset.UTF_8).map(b=>('0'+((b+256)%256).toString(16)).slice(-2)).join('');
  return {sheet:sheet,headers:headers,values:values,rows:rows,fingerprint:fingerprint,plan:assignmentGroupingPlan_(rows,people,equipment)};
}

function previewAssignmentGrouping_() {
  const state=assignmentConversionSnapshot_();
  const result=Object.assign({fingerprint:state.fingerprint},state.plan);
  Logger.log(JSON.stringify(result));
  return result;
}

// Run only after explicit approval of the preview and fingerprint, using an editor wrapper.
// The backup JSON is intentionally kept; no automatic deletion policy is introduced.
function applyAssignmentGrouping_(approvedFingerprint) {
  if (!approvedFingerprint) throw new Error('Cần mã đối chiếu của bản xem trước đã duyệt.');
  return runSheetWriteTransaction_(function() {
    clearExecCache(SHEET_NAMES.PHAN_CONG_PT);clearExecCache(SHEET_NAMES.DM_NV);clearExecCache(SHEET_NAMES.DM_PT);
    const state=assignmentConversionSnapshot_();
    if (state.fingerprint!==approvedFingerprint) throw new Error('Dữ liệu đã thay đổi. Hãy xem trước và duyệt lại.');
    if (!state.plan.ready) throw new Error('Chưa chuyển vì còn dữ liệu cần kiểm tra: '+JSON.stringify(state.plan.errors));
    if (state.plan.before===state.plan.after && state.plan.rows.every((row,i)=>String(row.Ma_PT_Ref)===String(state.rows[i].Ma_PT_Ref))) return {success:true,changed:false,message:'Dữ liệu đã ở dạng một nhân viên một dòng.'};
    const backup=DriveApp.createFile(Utilities.newBlob(JSON.stringify({spreadsheetId:getSS_().getId(),sheet:SHEET_NAMES.PHAN_CONG_PT,createdAt:new Date().toISOString(),headers:state.headers,values:state.values,codeMapping:state.plan.codeMapping,fingerprint:state.fingerprint},null,2),'application/json','PHAN_CONG_PT_before_grouping_'+Date.now()+'.json'));
    const width=state.headers.length, count=state.values.length;
    for (let i=0;i<count;i++) snapshotTransactionRowValues_(state.sheet,SHEET_NAMES.PHAN_CONG_PT,i+4,width,state.values[i]);
    const output=state.plan.rows.map((row,i)=>state.headers.map(key=>key==='STT'?i+1:literalSheetText_(row[key]==null?'':row[key])));
    while(output.length<count)output.push(new Array(width).fill(''));
    if(count){
      prepareEmployeeCodeColumnsForWrite_(state.sheet,state.headers,4,count);
      state.sheet.getRange(4,1,count,width).setValues(output);
    }
    invalidateSheetCaches_(SHEET_NAMES.PHAN_CONG_PT);
    const reread=getSheetDataOptimized_(SHEET_NAMES.PHAN_CONG_PT);
    if(reread.length!==state.plan.after||new Set(reread.map(row=>String(row.Ma_NV_Ref).trim())).size!==state.plan.after)throw new Error('Đối chiếu sau chuyển không đạt; hoàn tác dữ liệu.');
    state.plan.rows.forEach(expected=>{
      const actual=reread.find(row=>String(row.Ma_PC).trim()===String(expected.Ma_PC).trim());
      if(!actual||String(actual.Ma_NV_Ref)!==String(expected.Ma_NV_Ref)||assignmentPtCodes_(actual.Ma_PT_Ref).join('; ')!==assignmentPtCodes_(expected.Ma_PT_Ref).join('; '))throw new Error('Sai dữ liệu sau chuyển ở PC '+expected.Ma_PC+'; hoàn tác.');
    });
    logAuditActionToSheet_('UPDATE',SHEET_NAMES.PHAN_CONG_PT,'GROUP_BY_STAFF','Trước: '+state.plan.before+'; sau: '+state.plan.after+'; backup: '+backup.getId());
    return {success:true,changed:true,before:state.plan.before,after:state.plan.after,backupFileId:backup.getId()};
  });
}

/** Điều chỉnh hàng loạt PT hiện có; dùng cùng bộ kiểm tra cấp và mốc với hồ sơ đặc tính. */
function maintenanceAdjustmentContext_() {
  return {
    equipment: maintenanceEquipmentMap_(),
    configs: maintenanceRows_(SHEET_NAMES.DM_CAP_BD, true),
    plans: maintenanceRows_(SHEET_NAMES.KH_BD_PT, true),
    records: maintenanceHistoryRows_(SHEET_NAMES.NK_BD, true),
    sessions: maintenanceHistoryRows_(SHEET_NAMES.LS_PHIEN_BD, true),
    traits: maintenanceCharacteristicRows_(true)
  };
}

function maintenanceAdjustmentBasis_(context, items) {
  // Bao gồm lịch sử dùng suy ra cơ sở và các kỳ mở: không duyệt một bản xem trước đã cũ.
  return digestToHex_(JSON.stringify({context:context,items:items || []}));
}

function getMaintenanceAdjustmentData() {
  requireManagerSession_();
  try {
    const context = maintenanceAdjustmentContext_(), items = [];
    Object.keys(context.equipment).sort().forEach(function(code) {
      const pt = context.equipment[code];
      if (!isEquipmentAssignable_(pt)) return;
      ['CHUNG', 'DONG_CO'].forEach(function(phase) {
        const configs = maintenanceConfigsForCycle_({Phan_He:phase}, pt, context.configs);
        const plan = context.plans.find(function(row) { return maintenanceUpper_(row.Ma_PT_Ref) === code && maintenancePhaseSlot_(row.Phan_He) === phase && !maintenanceIsPostOverhaulPlan_(row); });
        if (!configs.length && phase === 'DONG_CO' && !plan && (maintenanceCharacteristicCurrent_(code) || {}).Che_Do_BD_Dong_Co !== 'RIENG') return;
        const cycle = configs.length ? maintenanceCycleState_(configs) : {type:'GIO',rows:[],maxMultiple:0};
        const basis = plan && maintenanceLatestCompletedBasis_(plan.Ma_KH_BD, context.records, context.sessions);
        const trait = maintenanceCharacteristicCurrent_(code);
        const stored = trait ? JSON.parse(trait.Co_So_Ke_Hoach || '[]').find(function(row) { return maintenancePhaseSlot_(row.phanHe) === phase; }) : null;
        // Chỉ lấy cơ sở đã ghi nhận; không thay bằng số đọc hiện tại của đồng hồ.
        const source = Object.assign({}, stored || {}, {
          phanHe:phase, buocChuKyHienTai:plan ? Number(plan.Buoc_Chu_Ky_Hien_Tai || 0) : '',
          capKeTiep:plan ? plan.Cap_Ke_Tiep : '',
          mocGioDenHan:plan ? plan.Moc_Gio_Den_Han : '',
          ngayDenHan:plan && plan.Ngay_Den_Han ? maintenanceDayKey_(plan.Ngay_Den_Han) : '', mocTuDong:false
        });
        if (basis) { source.chiSoCoSo = basis.firstMeter; source.ngayCoSo = maintenanceDayKey_(basis.completedAt); source.capBdDaLamGanNhat = basis.cap; }
        const displayStep = source.buocChuKyHienTai;
        const blocked = plan && (maintenanceUpper_(plan.Trang_Thai) !== MAINTENANCE_STATUS.ACTIVE_PLAN || context.records.some(function(row) {
          return maintenanceNormalize_(row.Ma_KH_BD_Ref) === maintenanceNormalize_(plan.Ma_KH_BD) &&
            [MAINTENANCE_STATUS.IN_PROGRESS, MAINTENANCE_STATUS.PAUSED].indexOf(maintenanceUpper_(row.Trang_Thai)) >= 0;
        }));
        const separate = trait ? trait.Che_Do_BD_Dong_Co !== 'CHUNG' : maintenanceConfigsForCycle_({Phan_He:'DONG_CO'},pt,context.configs).length > 0;
        items.push({maPt:code, tenPt:pt.Ten_PT, nhomPt:pt.Nhom_PT, phanHe:phase==='DONG_CO'?'DONG_CO':plan?maintenancePhase_(plan.Phan_He):maintenancePhase_(maintenancePhaseForMode_(phase,trait?trait.Che_Do_BD_Dong_Co:maintenanceEngineWithCommon_(pt)?'CHUNG':'RIENG')),
          workOptions:phase === 'DONG_CO' ? ['DONG_CO'] : separate ? ['CO_CAU'] : ['CO_CAU','CA_HAI'],
          sourceConfigIds:configs.map(function(r){return r.Ma_CH_BD;}), cycleType:cycle.type, blocked:Boolean(blocked),
          blockReason:blocked ? maintenanceUpper_(plan.Trang_Thai) !== MAINTENANCE_STATUS.ACTIVE_PLAN ? 'Kế hoạch tạm khóa / ngừng theo dõi' : 'Đang BD / tạm dừng' : '',
          displayStep:displayStep, plan:plan || null, planInput:source,
          configs:configs.map(function(row) { return {capBd:row.Cap_BD, loaiChuKy:row.Loai_Chu_Ky,
            giaTriChuKy:row.Gia_Tri_Chu_Ky, canhBaoTruoc:row.Canh_Bao_Truoc,
            phamViCongViec:maintenanceCharacteristicGradeScope_(code, phase, row.Cap_BD) ||
              (phase === 'DONG_CO' ? 'DONG_CO' : trait && trait.Che_Do_BD_Dong_Co === 'CHUNG' ? 'CA_HAI' : 'CO_CAU')}; })});
      });
    });
    return {success:true, items:maintenanceSerializableForClient_(items), basis:maintenanceAdjustmentBasis_(context)};
  } catch (error) { return {success:false, message:error.message}; }
}

function maintenanceBuildAdjustment_(input) {
  const context = maintenanceAdjustmentContext_(), rows = input && Array.isArray(input.items) ? input.items.map(function(r){return Object.assign({},r,{declaredPhase:r.phanHe,phanHe:maintenancePhaseSlot_(r.phanHe)});}) : null;
  if (!Array.isArray(rows) || !rows.length) throw new Error('Chọn PT và nhập thông số cần điều chỉnh.');
  const mode=maintenanceUpper_(input.mode||'IMPORT'),targetMode=maintenanceUpper_(input.targetMode||'');
  if(!['PLAN','PROCESS','IMPORT'].includes(mode)||targetMode&&mode!=='PROCESS')throw new Error('Phạm vi điều chỉnh không hợp lệ.');
  let processCodes=[];
  if(mode==='PLAN'){
    if(rows.length!==1)throw new Error('Chỉ sửa một mã kế hoạch.');
    const selected=context.plans.find(function(p){return p.Ma_KH_BD===input.maKhBd;});
    if(!selected||selected.Ma_PT_Ref!==rows[0].maPt||maintenancePhaseSlot_(selected.Phan_He)!==rows[0].phanHe||maintenanceIsPostOverhaulPlan_(selected))throw new Error('Mã kế hoạch không khớp dòng được sửa.');
  }
  if(mode==='PROCESS'){
    const selected=context.configs.find(function(c){return c.Ma_CH_BD===input.maChBd&&!maintenanceConfigIsInactive_(c);});if(!selected)throw new Error('Bộ quy trình đã đổi. Tải lại danh mục.');
    processCodes=Object.keys(context.equipment).filter(function(code){const pt=context.equipment[code];return isEquipmentAssignable_(pt)&&maintenanceConfigsForCycle_({Phan_He:selected.Phan_He},pt,context.configs).some(function(g){return g.Ma_CH_BD===selected.Ma_CH_BD;});});
    if(!processCodes.length||processCodes.some(function(code){return !rows.some(function(r){return r.maPt===code&&r.phanHe===(targetMode==='CHUNG'?'CHUNG':maintenancePhaseSlot_(selected.Phan_He));});})||rows.some(function(r){return !processCodes.includes(r.maPt)||(!targetMode&&r.phanHe!==maintenancePhaseSlot_(selected.Phan_He));}))throw new Error('Cần xác nhận kế hoạch của đúng toàn bộ PT dùng bộ quy trình được chọn.');
    if(targetMode&&!['CHUNG','RIENG'].includes(targetMode))throw new Error('Chế độ BD không hợp lệ.');
    if(targetMode==='RIENG'&&processCodes.some(function(code){return !rows.some(function(r){return r.maPt===code&&r.phanHe==='CHUNG';})||!rows.some(function(r){return r.maPt===code&&r.phanHe==='DONG_CO';});}))throw new Error('Tách riêng cần bộ cấp và cơ sở kế hoạch cho cả cơ cấu và động cơ.');
  }
  if(mode==='PROCESS'){
    ['CHUNG','DONG_CO'].forEach(function(phase){const same=rows.filter(function(r){return r.phanHe===phase;});if(same.length>1){const sig=function(r){return JSON.stringify((r.configs||[]).map(function(g){return [maintenanceCap_(g.capBd),maintenanceUpper_(g.loaiChuKy),Number(g.giaTriChuKy),g.canhBaoTruoc===''||g.canhBaoTruoc==null?'':Number(g.canhBaoTruoc),maintenanceUpper_(g.phamViCongViec)];}).sort(function(a,b){return a[0].localeCompare(b[0]);}));};if(same.some(function(r){return sig(r)!==sig(same[0]);}))throw new Error('Một bộ quy trình phải có cùng bộ cấp cho toàn bộ PT trong phạm vi được chọn.');}});
  }
  const seen = new Set(), changes = [], profileRows = [];
  let prospective = context.configs.slice();
  rows.forEach(function(item) {
    if (['CHUNG','DONG_CO'].indexOf(maintenanceUpper_(item.phanHe)) < 0) throw new Error('Phần BD không hợp lệ.');
    const code = maintenanceUpper_(item.maPt), phase = maintenancePhaseSlot_(item.phanHe), key = code + ':' + phase;
    const pt = context.equipment[code];
    if (!pt || !isEquipmentAssignable_(pt)) throw new Error(code + ': PT không còn trong danh mục đang quản lý.');
    if (seen.has(key)) throw new Error(key + ': nhập trùng phần BD.');
    seen.add(key);
    try {
    const oldConfigs = maintenanceConfigsForCycle_({Phan_He:phase}, pt, context.configs);
    const trait = maintenanceCharacteristicCurrent_(code);
    if(targetMode&&!trait)throw new Error(code+': khai báo đặc tính PT trước khi tách/nhập BD động cơ và cơ cấu.');
    if(!targetMode&&trait&&maintenancePhase_(item.declaredPhase)!==maintenancePhase_(maintenancePhaseForMode_(phase,trait.Che_Do_BD_Dong_Co)))throw new Error(code+': Phan_He không khớp chế độ BD đã khai báo. Kiểm tra CHUNG/Cac co cau/DONG_CO trong cấp, kế hoạch và hồ sơ.');
    const declaredSeparate = targetMode ? targetMode==='RIENG' : trait && trait.Che_Do_BD_Dong_Co === 'RIENG';
    if (phase === 'DONG_CO' && targetMode==='CHUNG') throw new Error('BD chung không có kế hoạch động cơ riêng trong dữ liệu nhập.');
    if (trait && phase === 'DONG_CO' && !declaredSeparate) throw new Error(key + ': hồ sơ không khai báo BD động cơ riêng.');
    const knownMode = targetMode || (trait ? trait.Che_Do_BD_Dong_Co : phase === 'DONG_CO' || maintenanceConfigsForCycle_({Phan_He:'DONG_CO'},pt,context.configs).length ? 'RIENG' : 'CHUNG');
    if ((item.configs || []).some(function(g) { return !maintenanceUpper_(g.phamViCongViec); })) throw new Error(key + ': xác nhận phần công việc của mỗi cấp BD.');
    maintenanceCharacteristicGradeScopes_({gradeScopes:(item.configs || []).map(function(g) { return Object.assign({phanHe:phase},g); })},knownMode);
    (item.configs || []).forEach(function(g) {
      if (g.canhBaoTruoc !== '' && g.canhBaoTruoc != null && maintenanceNumber_(g.canhBaoTruoc) == null) throw new Error('Cảnh báo trước của '+g.capBd+' phải là số không âm.');
    });
    const normalized = maintenancePrepareCycleChange_({nhomPt:pt.Nhom_PT, phamViPt:code, phanHe:phase,
      configs:(item.configs || []).map(function(g) { return Object.assign({},g,{nhomPt:pt.Nhom_PT,phamViPt:code,phanHe:phase}); })},
      {allowSeparateEngine:Boolean(declaredSeparate || phase === 'DONG_CO' && oldConfigs.length)});
    const newConfigs = normalized.prepared.map(function(g) { return g.rowData; });
    const oldState = oldConfigs.length ? maintenanceCycleState_(oldConfigs) : null, newState = normalized.newState;
    if(mode==='PLAN'&&(!oldState||maintenanceCycleFullSignature_(oldState)!==maintenanceCycleFullSignature_(newState)||(item.configs||[]).some(function(g){return maintenanceCharacteristicGradeScope_(code,phase,g.capBd)&&maintenanceCharacteristicGradeScope_(code,phase,g.capBd)!==maintenanceUpper_(g.phamViCongViec);})))throw new Error('Sửa kế hoạch không được thay đổi danh mục cấp.');
    const procedureChanged = !oldState || maintenanceCycleFullSignature_(oldState) !== maintenanceCycleFullSignature_(newState) || Boolean(targetMode&&oldConfigs.some(function(g){return maintenancePhase_(g.Phan_He)!==maintenancePhase_(maintenancePhaseForMode_(phase,targetMode));}));
    // Tách PT khỏi phạm vi đang dùng trong bộ nhớ, giữ nguyên quy tắc của PT còn lại.
    if (procedureChanged) {
      const effective = maintenanceConfigsForCycle_({Phan_He:phase}, pt, prospective);
      effective.forEach(function(old) {
        const oldScope = maintenancePtScope_(old.Pham_Vi_PT);
        const remaining = oldScope === MAINTENANCE_ALL_PT_SCOPE ? Object.keys(context.equipment).filter(function(other) {
          return other !== code && isEquipmentAssignable_(context.equipment[other]) &&
            maintenanceNormalize_(context.equipment[other].Nhom_PT) === maintenanceNormalize_(pt.Nhom_PT) &&
            maintenanceConfigsForCycle_({Phan_He:phase},context.equipment[other],prospective).some(function(g) { return g.Ma_CH_BD === old.Ma_CH_BD; });
        }) : maintenancePtScopeCodes_(oldScope).filter(function(other) { return other !== code; });
        prospective = prospective.map(function(g) { return g.Ma_CH_BD === old.Ma_CH_BD ? Object.assign({},g,{Trang_Thai:MAINTENANCE_CONFIG_PAUSED}) : g; });
        if (remaining.length) {
          const clone = Object.assign({},old,{Pham_Vi_PT:maintenancePtScope_(remaining.join(',')),Trang_Thai:MAINTENANCE_CONFIG_ACTIVE});
          clone.Ma_CH_BD = maintenanceNextConfigVersionId_(maintenanceConfigId_(clone.Nhom_PT,clone.Cap_BD,phase,clone.Pham_Vi_PT),prospective);
          prospective.push(clone);
        }
      });
      newConfigs.forEach(function(g) {
        const copy = Object.assign({},g);
        copy.Ma_CH_BD = maintenanceNextConfigVersionId_(maintenanceConfigId_(copy.Nhom_PT,copy.Cap_BD,phase,code),prospective);
        prospective.push(copy);
      });
    }
    const source = Object.assign({},item.planInput,{phanHe:phase});
    const patch = maintenanceCharacteristicPlanPatch_(source,phase,pt,prospective,trait || {},true);
    const basisMeter = maintenanceNumber_(source.chiSoCoSo);
    if (patch.Moc_Gio_Den_Han !== '' && basisMeter != null && patch.Moc_Gio_Den_Han < basisMeter) throw new Error(key + ': mốc kế tiếp thấp hơn chỉ số BD lần cuối.');
    const plan = context.plans.find(function(p) { return (mode!=='PLAN'||p.Ma_KH_BD===input.maKhBd)&&maintenanceUpper_(p.Ma_PT_Ref) === code && maintenancePhaseSlot_(p.Phan_He) === phase && !maintenanceIsPostOverhaulPlan_(p); });
    const revive=mode==='PROCESS'&&targetMode==='RIENG'&&phase==='DONG_CO'&&plan&&maintenanceUpper_(plan.Trang_Thai)===MAINTENANCE_STATUS.STOPPED_PLAN;
    const planChanged = revive || !plan || ['Buoc_Chu_Ky_Hien_Tai','Cap_Ke_Tiep','Moc_Gio_Den_Han','Ngay_Den_Han'].some(function(k) {
      return k === 'Ngay_Den_Han' ? maintenanceDayKey_(plan[k]) !== maintenanceDayKey_(patch[k]) : String(plan[k] == null ? '' : plan[k]) !== String(patch[k]);
    });
    const scopeChanged = trait && (item.configs || []).some(function(g) { return maintenanceCharacteristicGradeScope_(code,phase,g.capBd) !== maintenanceUpper_(g.phamViCongViec); });
    if (!procedureChanged && !planChanged && !scopeChanged && !(targetMode&&trait&&trait.Che_Do_BD_Dong_Co!==targetMode)) return;
    if (plan && ((maintenanceUpper_(plan.Trang_Thai) !== MAINTENANCE_STATUS.ACTIVE_PLAN && !(mode==='PROCESS'&&targetMode==='RIENG'&&phase==='DONG_CO'&&maintenanceUpper_(plan.Trang_Thai)===MAINTENANCE_STATUS.STOPPED_PLAN)) || context.records.some(function(r) {
      return maintenanceNormalize_(r.Ma_KH_BD_Ref) === maintenanceNormalize_(plan.Ma_KH_BD) &&
        [MAINTENANCE_STATUS.IN_PROGRESS,MAINTENANCE_STATUS.PAUSED].indexOf(maintenanceUpper_(r.Trang_Thai)) >= 0;
    }))) throw new Error(key + ': kế hoạch bị khóa/ngừng hoặc còn kỳ BD đang làm, tạm dừng.');
    changes.push({maPt:code,phase:phase,procedureChanged:procedureChanged,before:plan || null,
      after:Object.assign({},plan || {Ma_KH_BD:maintenancePlanId_(code,phase),Ma_PT_Ref:code,Phan_He:phase,Trang_Thai:MAINTENANCE_STATUS.ACTIVE_PLAN},patch,revive?{Trang_Thai:MAINTENANCE_STATUS.ACTIVE_PLAN}:{}),source:source,grades:item.configs});
    } catch (error) { throw new Error(error.message.indexOf(key+':') === 0 ? error.message : key+': '+error.message); }
  });
  if(mode==='PROCESS'&&targetMode==='CHUNG')processCodes.forEach(function(code){
    const pt=context.equipment[code],engine=context.plans.find(function(p){return p.Ma_PT_Ref===code&&maintenancePhaseSlot_(p.Phan_He)==='DONG_CO'&&!maintenanceIsPostOverhaulPlan_(p);});
    if(engine&&![MAINTENANCE_STATUS.ACTIVE_PLAN,MAINTENANCE_STATUS.STOPPED_PLAN].includes(maintenanceUpper_(engine.Trang_Thai)))throw new Error(code+': kế hoạch động cơ đang khóa, chưa thể nhập chung.');
    if(engine&&context.records.some(function(r){return r.Ma_KH_BD_Ref===engine.Ma_KH_BD&&[MAINTENANCE_STATUS.IN_PROGRESS,MAINTENANCE_STATUS.PAUSED].includes(maintenanceUpper_(r.Trang_Thai));}))throw new Error(code+': động cơ còn kỳ BD mở/tạm dừng.');
    maintenanceConfigsForCycle_({Phan_He:'DONG_CO'},pt,prospective).forEach(function(old){
      const scope=maintenancePtScope_(old.Pham_Vi_PT),remaining=(scope==='TAT_CA'?Object.keys(context.equipment).filter(function(c){return isEquipmentAssignable_(context.equipment[c])&&context.equipment[c].Nhom_PT===pt.Nhom_PT&&maintenanceConfigsForCycle_({Phan_He:'DONG_CO'},context.equipment[c],prospective).some(function(g){return g.Ma_CH_BD===old.Ma_CH_BD;});}):maintenancePtScopeCodes_(scope)).filter(function(c){return c!==code;});
      prospective=prospective.map(function(g){return g.Ma_CH_BD===old.Ma_CH_BD?Object.assign({},g,{Trang_Thai:MAINTENANCE_CONFIG_PAUSED}):g;});
      if(remaining.length){const clone=Object.assign({},old,{Pham_Vi_PT:maintenancePtScope_(remaining.join(',')),Trang_Thai:MAINTENANCE_CONFIG_ACTIVE});clone.Ma_CH_BD=maintenanceNextConfigVersionId_(maintenanceConfigId_(clone.Nhom_PT,clone.Cap_BD,'DONG_CO',clone.Pham_Vi_PT),prospective);prospective.push(clone);}
    });
    if(engine&&maintenanceUpper_(engine.Trang_Thai)!==MAINTENANCE_STATUS.STOPPED_PLAN)changes.push({maPt:code,phase:'DONG_CO',procedureChanged:true,before:engine,after:Object.assign({},engine,{Trang_Thai:MAINTENANCE_STATUS.STOPPED_PLAN}),source:{},grades:[],stopped:true});
  });
  maintenanceAssertNoScopeOverlap_(prospective);
  // Chỉ ghi chênh lệch cuối cùng, không tạo các dòng trung gian khi nhiều PT cùng một phạm vi.
  const originalIds = new Set(context.configs.map(function(g) { return g.Ma_CH_BD; }));
  const paused = prospective.filter(function(g) { return originalIds.has(g.Ma_CH_BD) && maintenanceConfigIsInactive_(g) && !maintenanceConfigIsInactive_(context.configs.find(function(old) { return old.Ma_CH_BD === g.Ma_CH_BD; })); });
  let created = prospective.filter(function(g) { return !originalIds.has(g.Ma_CH_BD) && !maintenanceConfigIsInactive_(g); });
  if(mode==='PROCESS'){
    const merged={};created.forEach(function(g){const key=[g.Nhom_PT,g.Phan_He,g.Cap_BD,g.Loai_Chu_Ky,g.Gia_Tri_Chu_Ky,g.Canh_Bao_Truoc,g.Boi_So_Moc_Co_So].join('|');(merged[key]||(merged[key]=[])).push(g);});
    created=Object.keys(merged).map(function(key){const list=merged[key];if(list.length===1)return list[0];const combined=Object.assign({},list[0],{Pham_Vi_PT:maintenancePtScope_(list.flatMap(function(g){return maintenancePtScopeCodes_(g.Pham_Vi_PT);}).join(','))});combined.Ma_CH_BD=maintenanceNextConfigVersionId_(maintenanceConfigId_(combined.Nhom_PT,combined.Cap_BD,combined.Phan_He,combined.Pham_Vi_PT),context.configs.concat(created));return combined;});
  }
  new Set(changes.map(function(c) { return c.maPt; })).forEach(function(code) {
    if(mode==='PLAN')return;
    const current = maintenanceCharacteristicCurrent_(code);
    if (!current) return; // Không suy đoán nguồn năng lượng/đồng hồ cho PT chưa khai báo đặc tính.
    const all = context.traits.filter(function(t) { return maintenanceUpper_(t.Ma_PT_Ref) === code; });
    const future = all.some(function(t) { return maintenanceDate_(t.Ngay_Hieu_Luc) > new Date(); });
    if (future) throw new Error(code + ': có hồ sơ hiệu lực tương lai; xử lý hồ sơ đó trước khi điều chỉnh hàng loạt.');
    const row = Object.assign({},current,targetMode?{Che_Do_BD_Dong_Co:targetMode}:{}), bundles = JSON.parse(current.Quy_Trinh_BD || '[]'), bases = JSON.parse(current.Co_So_Ke_Hoach || '[]');
    changes.filter(function(c) { return c.maPt === code; }).forEach(function(c) {
      if(c.stopped){const bi=bundles.findIndex(function(b){return maintenancePhaseSlot_(b.phanHe)==='DONG_CO';});if(bi>=0)bundles.splice(bi,1);const pi=bases.findIndex(function(b){return maintenancePhaseSlot_(b.phanHe)==='DONG_CO';});if(pi>=0)bases.splice(pi,1);return;}
      const grades = c.grades.map(function(g) { return {capBd:maintenanceCap_(g.capBd),loaiChuKy:maintenanceUpper_(g.loaiChuKy),giaTriChuKy:Number(g.giaTriChuKy),canhBaoTruoc:g.canhBaoTruoc === '' ? '' : Number(g.canhBaoTruoc),phamViCongViec:g.phamViCongViec}; });
      if (grades.some(function(g) { return !g.phamViCongViec; })) throw new Error(code + ': xác nhận phần công việc của mỗi cấp BD.');
      maintenanceCharacteristicGradeScopes_({gradeScopes:grades.map(function(g) { return Object.assign({phanHe:c.phase},g); })},row.Che_Do_BD_Dong_Co);
      if (c.phase === 'CHUNG' && row.Che_Do_BD_Dong_Co === 'CHUNG' && !grades.some(function(g) { return g.phamViCongViec === 'CA_HAI'; })) throw new Error(code + ': BD chung cần cấp làm cả động cơ và cơ cấu.');
      const bundle = {phanHe:c.phase,configs:grades}, basis = Object.assign({},c.source,{capKeTiep:c.after.Cap_Ke_Tiep,mocGioDenHan:c.after.Moc_Gio_Den_Han,ngayDenHan:c.after.Ngay_Den_Han ? maintenanceDayKey_(c.after.Ngay_Den_Han) : ''});
      const bi = bundles.findIndex(function(b) { return maintenancePhaseSlot_(b.phanHe) === c.phase; });
      const pi = bases.findIndex(function(b) { return maintenancePhaseSlot_(b.phanHe) === c.phase; });
      if (bi < 0) bundles.push(bundle); else bundles[bi] = bundle;
      if (pi < 0) bases.push(basis); else bases[pi] = basis;
    });
    row.Phien_Ban = Math.max.apply(null,all.map(function(t) { return Number(t.Phien_Ban) || 0; })) + 1;
    row.Ma_Dac_Tinh = 'DTPT-' + code + '-V' + String(row.Phien_Ban).padStart(3,'0');
    row.Ngay_Hieu_Luc = new Date(); row.Quy_Trinh_BD = JSON.stringify(bundles); row.Co_So_Ke_Hoach = JSON.stringify(bases);
    profileRows.push(row);
  });
  function modeFor(code){const p=profileRows.find(function(r){return r.Ma_PT_Ref===code;}),t=maintenanceCharacteristicCurrent_(code);return targetMode||(p||t||{}).Che_Do_BD_Dong_Co||(maintenanceEngineWithCommon_(context.equipment[code])?'CHUNG':'RIENG');}
  changes.forEach(function(c){if(!c.stopped)c.after.Phan_He=maintenancePhaseForMode_(c.phase,modeFor(c.maPt));});
  created.forEach(function(g){const codes=maintenancePtScopeCodes_(g.Pham_Vi_PT);if(!codes.length){g.Phan_He=maintenanceStoredPhase_(g.Phan_He);return;}const phases=codes.map(function(code){return maintenancePhaseForMode_(g.Phan_He,modeFor(code));});if(!phases.every(function(p){return p===phases[0];}))throw new Error('Không gộp bộ cấp có phân hệ CHUNG và Các cơ cấu khác nhau.');g.Phan_He=phases[0];});
  profileRows.forEach(function(r){['Quy_Trinh_BD','Co_So_Ke_Hoach'].forEach(function(k){r[k]=JSON.stringify(JSON.parse(r[k]||'[]').map(function(b){return Object.assign({},b,{phanHe:maintenancePhaseForMode_(b.phanHe,r.Che_Do_BD_Dong_Co)});}));});});
  return {context:context,changes:changes,paused:paused,created:created,profiles:profileRows,basis:maintenanceAdjustmentBasis_(context,{items:rows,mode:mode,targetMode:targetMode,maKhBd:input.maKhBd||'',maChBd:input.maChBd||''})};
}

function previewMaintenanceAdjustment(input) {
  requireManagerSession_();
  try {
    const built = maintenanceBuildAdjustment_(input);
    return {success:true,basis:built.basis,preview:maintenanceSerializableForClient_({changes:built.changes,
      pausedConfigs:built.paused.length,newConfigs:built.created.length,profiles:built.profiles.map(function(p) { return {maPt:p.Ma_PT_Ref,version:p.Phien_Ban}; })})};
  } catch (error) { return {success:false,message:error.message}; }
}

function applyMaintenanceAdjustment(input) {
  const manager = requireManagerSession_();
  try {
    return runSheetWriteTransaction_(function() {
      const built = maintenanceBuildAdjustment_(input);
      if (!input.expectedBasis || input.expectedBasis !== built.basis) throw new Error('Dữ liệu đã thay đổi. Hãy tải và xem trước lại.');
      built.paused.forEach(function(g) {
        const result = maintenanceUpdateRowStrict_(SHEET_NAMES.DM_CAP_BD,'Ma_CH_BD',g.Ma_CH_BD,{Trang_Thai:MAINTENANCE_CONFIG_PAUSED});
        if (!result.success) throw new Error('Không cập nhật được bộ cấp '+g.Ma_CH_BD+'.');
      });
      built.created.forEach(function(g) { maintenanceAppendRowStrict_(SHEET_NAMES.DM_CAP_BD,g); });
      built.changes.forEach(function(c) {
        if (!c.before) maintenanceAppendRowStrict_(SHEET_NAMES.KH_BD_PT,c.after);
        else {
          const result = maintenanceUpdateRowStrict_(SHEET_NAMES.KH_BD_PT,'Ma_KH_BD',c.before.Ma_KH_BD,c.after);
          if (!result.success) throw new Error('Không cập nhật được kế hoạch '+c.before.Ma_KH_BD+'.');
        }
      });
      if (built.profiles.length) maintenanceEnsureCharacteristicSheet_();
      built.profiles.forEach(function(p) {
        p.Nguoi_Duyet_Ref = manager.maNv; p.Ngay_Duyet = new Date();
        maintenanceAppendRowStrict_(SHEET_NAMES.DM_DAC_TINH_PT,Object.fromEntries(MAINTENANCE_CHARACTERISTIC_HEADERS.map(function(k) { return [k,p[k] == null ? '' : p[k]]; })));
      });
      MAINTENANCE_CHARACTERISTIC_ROWS_CACHE_ = null;
      if (built.changes.length) logAuditActionToSheet_('UPDATE',SHEET_NAMES.KH_BD_PT,built.changes.map(function(c) { return c.after.Ma_KH_BD; }).join(','),'Điều chỉnh thông số BD đồng bộ cấp/mốc; hồ sơ phiên bản='+built.profiles.map(function(p) { return p.Ma_Dac_Tinh; }).join(','));
      return {success:true,message:'Đã điều chỉnh '+built.changes.length+' kế hoạch và đồng bộ '+built.profiles.length+' phiên bản đặc tính.'};
    });
  } catch (error) { return {success:false,message:error.message}; }
}

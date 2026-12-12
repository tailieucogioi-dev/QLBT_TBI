const QLBT_OPTIONAL_SCHEMA_ = Object.freeze({
  LOI_UNG_DUNG: ['Ma_Bao_Cao','Khoa_Nhan_Dien','Thoi_Diem','Loai_Ghi_Nhan','Ma_NV_Ref','Chuc_Nang','Thao_Tac','Ma_Tham_Chieu','Phien_Ban_App','Thong_Bao_App','Noi_Dung','Minh_Chung','Trang_Thai','Ghi_Chu_Xu_Ly','Ngay_Cap_Nhat'],
  DM_NHOM_PT: ['Ma_Nhom','Ten_Nhom','Bo_Ma_HH','Trang_Thai','Nhom_Cu','Ngay_Tao','Nguoi_Tao'],
  LS_GIO_DC: ['Ma_LSGDC','Ma_PT_Ref','Ngay_Ghi_Nhan','Chi_So_Moi','Loai_Ghi_Nhan','Chi_So_Cu','Nguoi_Ghi_Nhan_Ref'],
  DM_CAP_BD: ['Ma_CH_BD','Nhom_PT','Pham_Vi_PT','Phan_He','Cap_BD','Loai_Chu_Ky','Gia_Tri_Chu_Ky','Boi_So_Moc_Co_So','Canh_Bao_Truoc','Trang_Thai'],
  DM_DAC_TINH_PT: ['Ma_Dac_Tinh','Ma_PT_Ref','Phien_Ban','Ngay_Hieu_Luc','Nguon_Nang_Luong','Co_Cau_BD','Che_Do_BD_Dong_Co','Dong_Ho','Van_Hanh_Khi_Dai_Tu_DC','Quy_Trinh_BD','Co_So_Ke_Hoach','Can_Cu_Xac_Nhan','Ghi_Chu','Trang_Thai','Nguoi_Duyet_Ref','Ngay_Duyet'],
  KH_BD_PT: ['Ma_KH_BD','Ma_PT_Ref','Phan_He','Buoc_Chu_Ky_Hien_Tai','Cap_Ke_Tiep','Moc_Gio_Den_Han','Ngay_Den_Han','Trang_Thai'],
  NK_BD: ['Ma_NK_BD','Ma_KH_BD_Ref','Ma_PT_Ref','Phan_He','Cap_BD','Moc_Gio_Den_Han_KH','Ngay_Den_Han_KH','Ly_Do_Qua_Han','Trang_Thai','Ma_Dai_Tu_Ref'],
  LS_PHIEN_BD: ['Ma_Phien_BD','Ma_NK_BD_Ref','Ngay_Gio_BD','CS_Gio_BD','Ngay_Gio_KT','CS_Gio_KT','Loai_KT_Phien','Ma_NV_BD','Ma_NV_KT','Ghi_Chu'],
  LS_DAI_TU_DC: ['Ma_Dai_Tu','Ma_PT_Ref','Ma_KH_BD_Ref','Ma_NK_SC_Ref','Ngay_Gio_BD_Dai_Tu','CS_Gio_BD_Dai_Tu','Ngay_Gio_HT_Dai_Tu','CS_Gio_HT_Dai_Tu','So_Gio_Chay_Ra','Ngay_Gio_Huy','Ghi_Chu'],
  NDK_HO_SO: ['Ma_HS','Loai_HS','Ma_NV_Ref','Ma_PT_Ref','Vi_Tri','Trang_Thai','Han_Theo_Doi','Ket_Qua_Theo_Doi','Thiet_Hai','Ket_Luan_Xu_Ly','Ma_HS_Lien_Quan_Ref','Tep_Dinh_Kem','Thong_Tin_Nguon','Ngay_Tao','Ngay_Cap_Nhat'],
  Chi_tiet_HS: ['Ma_CT_HS','Ma_HS_Ref','Loai_Ghi_Nhan','Thoi_Diem','Nguoi_Thuc_Hien','Noi_Dung','Trang_Thai','Ngay_Ghi_Nhan'],
  TON_DONG_PT: ['Ma_TD','Ma_PT','Nhom_Ton_Dong','Noi_Dung_Ton_Dong','Ghi_Chu','Ngay_Bat_Dau','Ngay_Ket_Thuc','Ket_Qua_Khac_Phuc','Huy_Ghi_Nhan'],
  LK_TD_NK_SC: ['Ma_TD_Ref','Ma_NK_SC_Ref'],
  CONFIG_CHECKLIST: ['Nhom_PT','SSID','SheetName','Col_MaPT','Col_Gio','Col_Ngay','Status','ExpectedHeaders_MaPT','ExpectedHeaders_Gio','ExpectedHeaders_Ngay']
});

function qlbtOptionalSchemaDefinitions_(ss, requireActiveModules) {
  const definitions = [];
  ss.getSheets().forEach(sheet => {
    const name = sheet.getName(), base = name.replace(/_\d{4}$/, '');
    if (QLBT_OPTIONAL_SCHEMA_[base]) definitions.push({name:name, headers:QLBT_OPTIONAL_SCHEMA_[base]});
  });
  const used = name => ss.getSheets().some(sheet => sheet.getName().replace(/_\d{4}$/, '') === name && sheet.getLastRow() > 3);
  const requireModuleSheet = name => {
    if (!ss.getSheetByName(name) && !definitions.some(d => d.name === name)) definitions.push({name:name, headers:QLBT_OPTIONAL_SCHEMA_[name]});
  };
  if (requireActiveModules !== false) {
    if (used('NK_BD') || used('LS_PHIEN_BD')) ['KH_BD_PT','NK_BD','LS_PHIEN_BD'].forEach(requireModuleSheet);
    if (used('LK_TD_NK_SC')) requireModuleSheet('TON_DONG_PT');
    if (used('NDK_HO_SO') || used('Chi_tiet_HS')) ['NDK_HO_SO','Chi_tiet_HS'].forEach(requireModuleSheet);
  }
  return definitions;
}

const QLBT_CORE_SCHEMA_ = Object.freeze({
  DM_PT:['Ma_PT'], DM_NV:['Ma_NV','Vai_Tro'], DM_HU_HONG:['Ma_HH'],
  PHAN_CONG_PT:['Ma_PC','Ma_NV_Ref','Ma_PT_Ref'], NK_SC:['Ma_NK','Ma_PT_Ref'],
  LS_GH:['Ma_LSGH','Ma_NK_Ref'], LS_GIO_HD:['Ma_LSGH','Ma_PT_Ref'],
  LS_CV_SC:['Ma_LS_CV','Ma_NK_Ref'], LS_AUDIT_LOG:['Ma_NV_Ref','Ngay_Gio_IN']
});

function qlbtSchemaErrors_(ss, requireCore) {
  const definitions = qlbtOptionalSchemaDefinitions_(ss, requireCore), errors = [];
  const required = ['DM_PT','DM_NV','DM_HU_HONG','NK_SC','LS_GH','LS_GIO_HD','PHAN_CONG_PT'];
  ss.getSheets().forEach(sheet => {
    const base = sheet.getName().replace(/_\d{4}$/, '');
    if (QLBT_CORE_SCHEMA_[base]) definitions.push({name:sheet.getName(), headers:QLBT_CORE_SCHEMA_[base]});
  });
  if (requireCore) required.forEach(name => {
    if (!ss.getSheetByName(name)) definitions.push({name:name, headers:QLBT_CORE_SCHEMA_[name]});
  });
  definitions.forEach(def => {
    const sheet = ss.getSheetByName(def.name);
    if (!sheet) { errors.push('Thiếu sheet ' + def.name); return; }
    const headers = sheet.getLastRow() >= 3 && sheet.getLastColumn()
      ? sheet.getRange(3,1,1,sheet.getLastColumn()).getValues()[0].map(v=>String(v||'').trim()) : [];
    const aliases = def.name === 'CONFIG_CHECKLIST' ? {Nhom_PT:['Nhom_PT','Nhom PT','Nhóm PT'],SSID:['SSID','SSId','ssId'],SheetName:['SheetName','Sheet_Name','Sheet Name'],Col_MaPT:['Col_MaPT','ColMaPT','Col_Ma_PT'],Col_Gio:['Col_Gio','ColGio'],Col_Ngay:['Col_Ngay','ColNgay'],Status:['Status','Trang_Thai','Trạng thái'],ExpectedHeaders_MaPT:['ExpectedHeaders_MaPT','Headers_MaPT','Headers_Ma_PT'],ExpectedHeaders_Gio:['ExpectedHeaders_Gio','Headers_Gio'],ExpectedHeaders_Ngay:['ExpectedHeaders_Ngay','Headers_Ngay']} : {};
    def.headers.forEach(h=>{if (!(aliases[h]||[h]).some(name=>headers.includes(name))) errors.push(def.name + ' thiếu cột ' + h);});
  });
  return errors;
}

/** Read-only across both stores. Historical orphans are reported, never repaired
 * or discarded by backup; conflicting duplicate keys are reported separately. */
function qlbtRelationshipDiagnostics_(stores) {
  const keys = {DM_PT:'Ma_PT',DM_NV:'Ma_NV',DM_HU_HONG:'Ma_HH',PHAN_CONG_PT:'Ma_PC',
    NK_SC:'Ma_NK',LS_GH:'Ma_LSGH',LS_CV_SC:'Ma_LS_CV',LS_GIO_HD:'Ma_LSGH',LS_GIO_DC:'Ma_LSGDC',
    DM_NHOM_PT:'Ma_Nhom',DM_DAC_TINH_PT:'Ma_Dac_Tinh',KH_BD_PT:'Ma_KH_BD',NK_BD:'Ma_NK_BD',
    LS_PHIEN_BD:'Ma_Phien_BD',LS_DAI_TU_DC:'Ma_Dai_Tu',TON_DONG_PT:'Ma_TD',NDK_HO_SO:'Ma_HS',Chi_tiet_HS:'Ma_CT_HS'};
  const relations = {
    PHAN_CONG_PT:[['Ma_PT_Ref','DM_PT'],['Ma_NV_Ref','DM_NV']],
    NK_SC:[['Ma_PT_Ref','DM_PT'],['Ma_HH_Ref','DM_HU_HONG'],['Nguoi_BC_Ref','DM_NV'],['Nguoi_HT_Ref','DM_NV']],
    LS_GH:[['Ma_NK_Ref','NK_SC'],['Nguoi_Ghi_Nhan_Ref','DM_NV']], LS_CV_SC:[['Ma_NK_Ref','NK_SC'],['Nguoi_Ghi_Nhan_Ref','DM_NV']],
    LS_GIO_HD:[['Ma_PT_Ref','DM_PT'],['Nguoi_Ghi_Nhan_Ref','DM_NV']], LS_GIO_DC:[['Ma_PT_Ref','DM_PT'],['Nguoi_Ghi_Nhan_Ref','DM_NV']],
    DM_DAC_TINH_PT:[['Ma_PT_Ref','DM_PT'],['Nguoi_Duyet_Ref','DM_NV']], DM_NHOM_PT:[['Nguoi_Tao','DM_NV']], KH_BD_PT:[['Ma_PT_Ref','DM_PT']],
    NK_BD:[['Ma_PT_Ref','DM_PT'],['Ma_KH_BD_Ref','KH_BD_PT'],['Ma_Dai_Tu_Ref','LS_DAI_TU_DC']],
    LS_PHIEN_BD:[['Ma_NK_BD_Ref','NK_BD'],['Ma_NV_BD','DM_NV'],['Ma_NV_KT','DM_NV']],
    LS_DAI_TU_DC:[['Ma_PT_Ref','DM_PT'],['Ma_KH_BD_Ref','KH_BD_PT'],['Ma_NK_SC_Ref','NK_SC']],
    NDK_HO_SO:[['Ma_NV_Ref','DM_NV'],['Ma_PT_Ref','DM_PT'],['Ma_HS_Lien_Quan_Ref','NDK_HO_SO']], Chi_tiet_HS:[['Ma_HS_Ref','NDK_HO_SO']],
    TON_DONG_PT:[['Ma_PT','DM_PT']], LK_TD_NK_SC:[['Ma_TD_Ref','TON_DONG_PT'],['Ma_NK_SC_Ref','NK_SC']], LS_AUDIT_LOG:[['Ma_NV_Ref','DM_NV']]
  };
  const rows = [], indexes = {}, errors = [], warnings = [];
  const stable = row => JSON.stringify(Object.keys(row).filter(k=>k!=='STT'&&row[k]!==''&&row[k]!=null).sort().map(k=>[k,row[k] instanceof Date ? row[k].toISOString() : row[k]]));
  (stores || []).filter(Boolean).forEach(ss=>ss.getSheets().forEach(sheet=>{
    const base = sheet.getName().replace(/_\d{4}$/, ''), pk = keys[base];
    if ((!pk && !relations[base]) || sheet.getLastRow() <= 3) return;
    const h = sheet.getRange(3,1,1,sheet.getLastColumn()).getValues()[0].map(v=>String(v||'').trim());
    sheet.getRange(4,1,sheet.getLastRow()-3,h.length).getValues().forEach((r,i)=>{
      if (r.every(v=>v===''||v==null)) return;
      const row={}; h.forEach((k,j)=>row[k]=r[j]);
      const id = String(pk ? row[pk] || '' : base === 'LS_AUDIT_LOG' ? row.Ma_NV_Ref : [row.Ma_TD_Ref,row.Ma_NK_SC_Ref].join('|')).trim();
      const location = sheet.getName() + ' dòng ' + (i+4);
      if (pk) {
        indexes[base] = indexes[base] || new Map();
        if (!id) errors.push(location + ' thiếu ' + pk);
        else if (indexes[base].has(id) && stable(indexes[base].get(id)) !== stable(row)) errors.push(location + ': xung đột mã ' + id + ' giữa các nguồn.');
        else indexes[base].set(id,row);
      }
      rows.push({base:base,row:row,id:id,location:location});
    });
  }));
  let checkedReferences = 0;
  rows.forEach(item=>(relations[item.base]||[]).forEach(([field,parent])=>{
    const refs = item.base === 'PHAN_CONG_PT' && field === 'Ma_PT_Ref' ? String(item.row[field]||'').split(/[,;]/).map(s=>s.trim()).filter(Boolean) : [String(item.row[field]||'').trim()];
    refs.forEach(ref=>{
    if (!ref) return;
    if (parent === 'DM_NV' && /^SYSTEM(?:_|$)/.test(ref)) return;
    checkedReferences++;
    if (!indexes[parent] || !indexes[parent].has(ref)) warnings.push(item.location + ' (mã ' + item.id + '): ' + field + '=' + ref + ' không có trong ' + parent + '.');
    });
  }));
  return {errors:errors,warnings:warnings,checkedRows:rows.length,checkedReferences:checkedReferences};
}

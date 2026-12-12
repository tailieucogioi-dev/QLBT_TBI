/** Đặc tính PT có phiên bản; chỉ bản đã duyệt và đến ngày hiệu lực mới chi phối BD. */
const MAINTENANCE_CHARACTERISTIC_HEADERS = Object.freeze([
  'Ma_Dac_Tinh', 'Ma_PT_Ref', 'Phien_Ban', 'Ngay_Hieu_Luc',
  'Nguon_Nang_Luong', 'Co_Cau_BD', 'Che_Do_BD_Dong_Co', 'Dong_Ho',
  'Van_Hanh_Khi_Dai_Tu_DC', 'Quy_Trinh_BD', 'Co_So_Ke_Hoach',
  'Can_Cu_Xac_Nhan', 'Ghi_Chu', 'Trang_Thai', 'Nguoi_Duyet_Ref', 'Ngay_Duyet'
]);

// Chuẩn đọc tương thích: chỉ tạo trường dẫn xuất trong bộ nhớ, không ghi lại phiên bản cũ.
function maintenanceCharacteristicReadable_(source) {
  const row = Object.assign({}, source);
  if (row.Nguon_Nang_Luong) row.Nguon_Nang_Luong = maintenanceEnergy_(row.Nguon_Nang_Luong);
  if (row.Dong_Ho) {
    const meters = JSON.parse(row.Dong_Ho);
    row.So_Dong_Ho = meters.length;
    meters.forEach(function(meter, index) {
      row['Co_Cau_DH' + (index + 1)] = meter.coCau;
      row['Chi_So_Hien_Tai_DH' + (index + 1)] = meter.chiSoHienTai == null ? '' : meter.chiSoHienTai;
      if ((meter.dungCho || []).indexOf('CHUNG') >= 0) { row.Dong_Ho_PT = meter.ma; row.Nguon_Chi_So_PT = meter.nguon; }
      if ((meter.dungCho || []).indexOf('DONG_CO') >= 0) { row.Dong_Ho_DC = meter.ma; row.Nguon_Chi_So_DC = meter.nguon; }
    });
  }
  if (row.Van_Hanh_Khi_Dai_Tu_DC != null) row.Su_Dung_Nguon_Ngoai = row.Van_Hanh_Khi_Dai_Tu_DC;
  return row;
}
let MAINTENANCE_CHARACTERISTIC_ROWS_CACHE_ = null;

function maintenanceCharacteristicRows_(fresh) {
  if (fresh !== true && MAINTENANCE_CHARACTERISTIC_ROWS_CACHE_) return MAINTENANCE_CHARACTERISTIC_ROWS_CACHE_;
  const ss = getSS_();
  if (!ss || !ss.getSheetByName(SHEET_NAMES.DM_DAC_TINH_PT)) return [];
  const rows = maintenanceRows_(SHEET_NAMES.DM_DAC_TINH_PT, fresh).map(maintenanceCharacteristicReadable_);
  MAINTENANCE_CHARACTERISTIC_ROWS_CACHE_ = rows;
  return rows;
}

// Chỉ số trong bộ nhớ lượt gọi, gắn với đúng snapshot; không kéo dài TTL.
const MAINTENANCE_CHARACTERISTIC_INDEX_ = new WeakMap();
const MAINTENANCE_CHARACTERISTIC_SCOPE_INDEX_ = new WeakMap();
function maintenanceCharacteristicCurrent_(maPt, at) {
  const rows = maintenanceCharacteristicRows_(false), target = maintenanceUpper_(maPt), cutoff = maintenanceDate_(at) || new Date();
  let index = MAINTENANCE_CHARACTERISTIC_INDEX_.get(rows);
  if (!index) {
    index = Object.create(null);
    rows.forEach(function(row) {
      const effective=maintenanceDate_(row.Ngay_Hieu_Luc), key=maintenanceUpper_(row.Ma_PT_Ref);
      if (!effective || maintenanceUpper_(row.Trang_Thai || 'DA_DUYET') !== 'DA_DUYET') return;
      (index[key] || (index[key]=[])).push({row:row, at:effective.getTime()});
    });
    Object.keys(index).forEach(function(key) { index[key].sort(function(a,b) { return b.at-a.at || Number(b.row.Phien_Ban||0)-Number(a.row.Phien_Ban||0); }); });
    MAINTENANCE_CHARACTERISTIC_INDEX_.set(rows,index);
  }
  const match=(index[target]||[]).find(function(item) { return item.at<=cutoff.getTime(); });
  return match ? match.row : null;
}

function maintenanceCharacteristicGradeScope_(maPt, phase, cap) {
  const current = maintenanceCharacteristicCurrent_(maPt);
  if (!current) return '';
  try {
    const signature=String(current.Quy_Trinh_BD||'[]');
    let parsed=MAINTENANCE_CHARACTERISTIC_SCOPE_INDEX_.get(current);
    if (!parsed || parsed.signature!==signature) {
      parsed={signature:signature,bundles:JSON.parse(signature)};
      MAINTENANCE_CHARACTERISTIC_SCOPE_INDEX_.set(current,parsed);
    }
    const bundle=parsed.bundles.find(function(item) { return maintenancePhaseSlot_(item.phanHe)===maintenancePhaseSlot_(phase); });
    const grade=bundle&&(bundle.configs||[]).find(function(item) { return maintenanceCap_(item.capBd)===maintenanceCap_(cap); });
    if (grade&&grade.phamViCongViec) return maintenanceUpper_(grade.phamViCongViec);
    const map=JSON.parse(current.Pham_Vi_Tung_Cap||'{}');
    return maintenanceUpper_(map[maintenancePhaseSlot_(phase)+':'+maintenanceCap_(cap)]);
  } catch(error) { return ''; }
}

function maintenanceCharacteristicValidate_(input) {
  const data = input || {};
  if (Array.isArray(data.meterUses)) {
    ['CHUNG', 'DONG_CO'].forEach(function(role) {
      const matches = data.meterUses.filter(function(use) { return use === role || use === 'CA_HAI'; });
      if (matches.length > 1) throw new Error('Hai đồng hồ không được chọn trùng bộ phận; chọn riêng động cơ và các cơ cấu PT.');
    });
  }
  const maPt = maintenanceUpper_(data.maPt);
  const equipment = maintenanceEquipmentMap_()[maPt];
  if (!equipment || !isEquipmentAssignable_(equipment)) throw new Error('Mã PT không tồn tại hoặc không thuộc diện theo dõi.');
  const energy = maintenanceEnergy_(data.nguonNangLuong);
  const mode = maintenanceUpper_(data.cheDoBdDongCo);
  if (['DONG_CO', 'DIEN', 'CA_HAI'].indexOf(energy) < 0) throw new Error('Chọn nguồn năng lượng của PT.');
  if (['CHUNG', 'RIENG', 'KHONG_CO'].indexOf(mode) < 0) throw new Error('Chọn chế độ bảo dưỡng động cơ.');
  if ((energy === 'DIEN') !== (mode === 'KHONG_CO')) throw new Error('PT chỉ dùng điện phải chọn không có BD động cơ; PT có động cơ phải chọn BD chung hoặc riêng.');
  const structures = maintenanceNormalize_(data.coCauBd) || (energy === 'DIEN' ? 'Các cơ cấu PT' : 'Động cơ và các cơ cấu PT');
  const count = Number(data.soDongHo);
  const ptMeter = maintenanceUpper_(data.dongHoPt);
  const engineMeter = maintenanceUpper_(data.dongHoDc);
  const meter1Structure = maintenanceNormalize_(data.coCauDh1);
  const meter2Structure = maintenanceNormalize_(data.coCauDh2);
  if (count !== 1 && count !== 2) throw new Error('Số đồng hồ vật lý phải là 1 hoặc 2.');
  if (!meter1Structure || (count === 2 && !meter2Structure)) throw new Error('Khai báo cơ cấu được từng đồng hồ vật lý theo dõi.');
  if (count === 1 && meter2Structure) throw new Error('PT một đồng hồ không được khai báo cơ cấu cho đồng hồ 2.');
  if (['DH1', 'DH2'].indexOf(ptMeter) < 0 || (count === 1 && ptMeter !== 'DH1')) throw new Error('Chọn đồng hồ ghi giờ PT hợp lệ.');
  if (engineMeter && (['DH1', 'DH2'].indexOf(engineMeter) < 0 || (count === 1 && engineMeter !== 'DH1'))) throw new Error('Đồng hồ động cơ không phù hợp số đồng hồ vật lý.');
  if (energy === 'DIEN' && engineMeter) throw new Error('PT không có động cơ không được gán đồng hồ động cơ.');
  if (count === 2 && engineMeter && engineMeter === ptMeter) throw new Error('Hai đồng hồ không được cùng theo dõi cả động cơ và các cơ cấu PT.');
  const ptSource = maintenanceUpper_(data.nguonChiSoPt);
  const engineSource = maintenanceUpper_(data.nguonChiSoDc);
  if (ptSource !== 'LS_GIO_HD') throw new Error('Nguồn chỉ số giờ PT hiện phải là LS_GIO_HD.');
  if (energy === 'DIEN' && engineSource) throw new Error('PT không có động cơ không được gán nguồn giờ động cơ.');
  if (engineSource && ['LS_GIO_HD', 'LS_GIO_DC'].indexOf(engineSource) < 0) throw new Error('Nguồn giờ động cơ không hợp lệ.');
  if (mode === 'RIENG' && !engineSource) throw new Error('BD động cơ riêng cần khai báo nguồn chỉ số động cơ.');
  if (engineSource === 'LS_GIO_DC' && (!engineMeter || engineMeter === ptMeter)) throw new Error('LS_GIO_DC cần đồng hồ động cơ riêng với đồng hồ PT.');
  if (engineSource === 'LS_GIO_HD' && engineMeter && engineMeter !== ptMeter) throw new Error('Đồng hồ động cơ khác đồng hồ PT cần nguồn LS_GIO_DC.');
  const outside = maintenanceUpper_(data.suDungNguonNgoai);
  if (['CO', 'KHONG'].indexOf(outside) < 0) throw new Error('Xác nhận khả năng vận hành bằng nguồn ngoài khi đại tu.');
  if (energy === 'DIEN' && outside === 'CO') throw new Error('PT không có động cơ không cần khai báo nguồn ngoài khi đại tu.');
  const effective = maintenanceDate_(data.ngayHieuLuc);
  if (!effective) throw new Error('Nhập ngày hiệu lực hợp lệ.');
  const today = new Date();
  today.setHours(23, 59, 59, 999);
  if (effective.getTime() > today.getTime()) throw new Error('Ngày hiệu lực tương lai cần quy trình kích hoạt riêng; chưa thể áp dụng ngay.');
  const evidence = maintenanceNormalize_(data.canCuXacNhan);
  const meters = [];
  for (let index = 1; index <= count; index++) {
    const code = 'DH' + index, uses = [];
    if (ptMeter === code) uses.push('CHUNG');
    if (engineMeter === code) uses.push('DONG_CO');
    const readingInput = (data.meterReadings || [])[index - 1];
    const reading = readingInput === '' || readingInput == null ? null : maintenanceNumber_(readingInput);
    if (readingInput !== '' && readingInput != null && (reading == null || reading < 0)) throw new Error('Chỉ số hiện tại của đồng hồ ' + index + ' phải là số không âm.');
    meters.push({ ma: code, chiSoHienTai: reading, coCau: index === 1 ? meter1Structure : meter2Structure,
      dungCho: uses, nguon: ptMeter === code ? ptSource : engineMeter === code ? engineSource : '' });
  }
  return {
    equipment: equipment,
    row: {
      Ma_PT_Ref: maPt, Ngay_Hieu_Luc: effective,
      Nguon_Nang_Luong: energy, Co_Cau_BD: structures, Che_Do_BD_Dong_Co: mode,
      Dong_Ho: JSON.stringify(meters), Van_Hanh_Khi_Dai_Tu_DC: outside,
      Can_Cu_Xac_Nhan: evidence, Ghi_Chu: maintenanceNormalize_(data.ghiChu)

    }
  };
}

function maintenanceCharacteristicPlanInput_(input, phase) {
  const rows = Array.isArray(input.planInputs) ? input.planInputs : [];
  return rows.filter(function(row) { return maintenancePhaseSlot_(row.phanHe) === phase; })[0] || null;
}

function maintenanceCharacteristicGradeScopes_(input, mode) {
  const rows = Array.isArray(input.gradeScopes) ? input.gradeScopes : [];
  const scopes = {};
  rows.forEach(function(item) {
    const phase = maintenancePhaseSlot_(item.phanHe);
    const cap = maintenanceCap_(item.capBd);
    const work = maintenanceUpper_(item.phamViCongViec);
    if (!phase || !maintenanceValidCap_(cap)) throw new Error('Mã cấp hoặc phân hệ trong phạm vi công việc không hợp lệ.');
    if (work && ['CO_CAU', 'DONG_CO', 'CA_HAI'].indexOf(work) < 0) throw new Error('Phạm vi công việc cấp ' + cap + ' không hợp lệ.');
    if (work && phase === 'DONG_CO' && work !== 'DONG_CO') throw new Error('Cấp động cơ riêng ' + cap + ' phải có phạm vi động cơ.');
    if (work && mode === 'KHONG_CO' && work !== 'CO_CAU') throw new Error('PT chỉ dùng điện không được khai báo cấp làm động cơ.');
    if (work && mode === 'RIENG' && phase === 'CHUNG' && work !== 'CO_CAU') throw new Error('BD động cơ riêng: cấp CHUNG chỉ khai báo cơ cấu.');
    if (work && mode === 'CHUNG' && phase === 'CHUNG' && work === 'DONG_CO') throw new Error('Cấp CHUNG chỉ làm động cơ cần tách sang quy trình riêng hoặc khai báo cả hai.');
    if (work) scopes[phase + ':' + cap] = work;
  });
  return scopes;
}

function maintenanceCharacteristicBasis_(maPt, configs, plans, traits) {
  const equipment = maintenanceEquipmentMap_()[maPt];
  const group = equipment && maintenanceNormalize_(equipment.Nhom_PT);
  const members=Object.values(maintenanceEquipmentMap_()).filter(function(pt){return maintenanceNormalize_(pt.Nhom_PT)===group;}),codes=members.map(function(pt){return maintenanceUpper_(pt.Ma_PT);});
  return JSON.stringify({configs:configs.filter(function(r){return maintenanceNormalize_(r.Nhom_PT)===group;}),plans:plans,members:members,traits:(traits || maintenanceCharacteristicRows_(true)).filter(function(t){return codes.includes(maintenanceUpper_(t.Ma_PT_Ref));})});
}

// Hồ sơ là đầu vào bộ cấp. Các bản thay thế chỉ có phạm vi một PT;
// helper chu kỳ giữ lại cấu hình cho những PT khác trước khi tạo phiên bản mới.
function maintenanceFindSharedCharacteristicCycle_(prepared,phase,grades,configs) {
  const wanted=maintenancePrepareCycleChange_({nhomPt:prepared.equipment.Nhom_PT,phamViPt:prepared.row.Ma_PT_Ref,phanHe:phase,configs:grades},{allowSeparateEngine:prepared.row.Che_Do_BD_Dong_Co==='RIENG'}).newState;
  const groups={};configs.filter(function(r){return !maintenanceConfigIsInactive_(r)&&maintenanceNormalize_(r.Nhom_PT)===maintenanceNormalize_(prepared.equipment.Nhom_PT)&&maintenancePhaseSlot_(r.Phan_He)===phase&&maintenancePtScope_(r.Pham_Vi_PT)!=='TAT_CA';}).forEach(function(r){const scope=maintenancePtScope_(r.Pham_Vi_PT);(groups[scope]||(groups[scope]=[])).push(r);});
  for(const scope of Object.keys(groups).sort()) {
    const rows=groups[scope];if(maintenanceCycleFullSignature_(maintenanceCycleState_(rows))!==maintenanceCycleFullSignature_(wanted))continue;
    const codes=maintenancePtScopeCodes_(scope),equipment=maintenanceEquipmentMap_();
    const matches=codes.length&&codes.every(function(code){
      if(!equipment[code]||!isEquipmentAssignable_(equipment[code]))return false;
      const profile=maintenanceCharacteristicCurrent_(code),separate=maintenanceConfigsForCycle_({Phan_He:'DONG_CO'},equipment[code],configs).length>0;
      const knownMode=profile?profile.Che_Do_BD_Dong_Co:separate?'RIENG':maintenanceEngineWithCommon_(equipment[code])?'CHUNG':'';if(knownMode!==prepared.row.Che_Do_BD_Dong_Co)return false;
      const effective=maintenanceConfigsForCycle_({Phan_He:phase},equipment[code],configs);
      return effective.length===rows.length&&effective.every(function(r){return rows.some(function(x){return x.Ma_CH_BD===r.Ma_CH_BD;});})&&grades.every(function(g){return (maintenanceCharacteristicGradeScope_(code,phase,g.capBd)||(phase==='DONG_CO'?'DONG_CO':separate?'CO_CAU':knownMode==='CHUNG'?'CA_HAI':''))===maintenanceUpper_(g.phamViCongViec);});
    });
    if(matches)return rows;
  }
  return null;
}

function maintenanceCharacteristicSemanticPhases_(built) {
  const mode=built.row.Che_Do_BD_Dong_Co;
  ['Quy_Trinh_BD','Co_So_Ke_Hoach'].forEach(function(key){built.row[key]=JSON.stringify(JSON.parse(built.row[key]||'[]').map(function(item){return Object.assign({},item,{phanHe:maintenancePhaseForMode_(item.phanHe,mode)});}));});
  (built.configChanges||[]).forEach(function(c){(c.newRows||[]).forEach(function(r){r.Phan_He=maintenancePhaseForMode_(r.Phan_He,mode);});});
  (built.planChanges||[]).forEach(function(c){if(c.action!=='STOP')c.after.Phan_He=maintenancePhaseForMode_(c.after.Phan_He,mode);});
  return built;
}

function maintenanceCharacteristicProcedure_(input, prepared, originalConfigs) {
  const inputs = Array.isArray(input.procedureInputs) ? input.procedureInputs : null;
  const desired = prepared.row.Che_Do_BD_Dong_Co === 'RIENG' ? ['CHUNG', 'DONG_CO'] : ['CHUNG'];
  if (!inputs) {
    const scopeMap = maintenanceCharacteristicGradeScopes_(input, prepared.row.Che_Do_BD_Dong_Co);
    const snapshot = desired.map(function(phase) {
      return { phanHe: phase, configs: maintenanceConfigsForCycle_({ Phan_He: phase }, prepared.equipment, originalConfigs).map(function(item) {
        return { capBd: item.Cap_BD, loaiChuKy: item.Loai_Chu_Ky, giaTriChuKy: item.Gia_Tri_Chu_Ky,
          canhBaoTruoc: item.Canh_Bao_Truoc, phamViCongViec: scopeMap[phase + ':' + maintenanceCap_(item.Cap_BD)] || '' };
      }) };
    });
    return { configs: originalConfigs, changes: [], snapshot: snapshot, scopes: input.gradeScopes || [], incomplete: [] };
  }
  if (inputs.some(function(item) { return desired.indexOf(maintenancePhaseSlot_(item.phanHe)) < 0; })) throw new Error('Bộ cấp có phân hệ không phù hợp đặc tính PT.');
  const snapshot = [], scopes = [], changes = [], incomplete = [];
  let prospective = originalConfigs.slice();
  desired.forEach(function(phase) {
    const matches = inputs.filter(function(item) { return maintenancePhaseSlot_(item.phanHe) === phase; });
    if (matches.length > 1) throw new Error('Phân hệ ' + phase + ' bị khai báo trùng.');
    const items = matches.length && Array.isArray(matches[0].configs) ? matches[0].configs : [];
    snapshot.push({ phanHe: phase, configs: items });
    if (!items.length || items.some(function(item) {
      return !maintenanceNormalize_(item.capBd) || maintenanceNumber_(item.giaTriChuKy) == null;
    })) { incomplete.push(phase); return; }
    items.forEach(function(item) { scopes.push({ phanHe: phase, capBd: item.capBd, phamViCongViec: item.phamViCongViec }); });
    const changeInput = { nhomPt: prepared.equipment.Nhom_PT, phamViPt: prepared.row.Ma_PT_Ref,
      phanHe: phase, configs: items.map(function(item) {
        return Object.assign({}, item, { nhomPt: prepared.equipment.Nhom_PT, phamViPt: prepared.row.Ma_PT_Ref, phanHe: phase });
      }) };
    const options = { configOnly: true, allowSeparateEngine: prepared.row.Che_Do_BD_Dong_Co === 'RIENG' };
    const normalized = maintenancePrepareCycleChange_(changeInput, options);
    const oldRows = maintenanceConfigsForCycle_({ Phan_He: phase }, prepared.equipment, originalConfigs);
    const oldState = oldRows.length ? maintenanceCycleState_(oldRows) : null;
    const previousTrait=maintenanceCharacteristicCurrent_(prepared.row.Ma_PT_Ref),phaseModeChanged=previousTrait&&previousTrait.Che_Do_BD_Dong_Co!==prepared.row.Che_Do_BD_Dong_Co&&oldRows.some(function(r){return maintenancePhase_(r.Phan_He)!==maintenancePhase_(maintenancePhaseForMode_(phase,prepared.row.Che_Do_BD_Dong_Co));});
    if (!phaseModeChanged && maintenanceCycleFullSignature_(oldState) === maintenanceCycleFullSignature_(normalized.newState)) return;
    // PT chưa có kế hoạch/hồ sơ có thể gia nhập một bộ cấp giống hệt đã xác nhận.
    const newProfile=!maintenanceCharacteristicCurrent_(prepared.row.Ma_PT_Ref) && !maintenanceRows_(SHEET_NAMES.KH_BD_PT,true).some(function(p){return maintenanceUpper_(p.Ma_PT_Ref)===prepared.row.Ma_PT_Ref;});
    const share = input.shareExisting !== false && newProfile ? maintenanceFindSharedCharacteristicCycle_(prepared,phase,items,originalConfigs) : null;
    if(share){
      const updates=share.map(function(r){return Object.assign({},r,{Pham_Vi_PT:maintenancePtScope_((maintenancePtScopeCodes_(r.Pham_Vi_PT).concat(prepared.row.Ma_PT_Ref)).join(','))});});
      const ids=new Set(updates.map(function(r){return r.Ma_CH_BD;}));
      prospective=prospective.map(function(r){return ids.has(r.Ma_CH_BD)?updates.find(function(u){return u.Ma_CH_BD===r.Ma_CH_BD;}):r;});
      changes.push({phase:phase,pauseRows:[],remainderRows:[],newRows:[],sharedRows:updates,sharedWith:share[0].Pham_Vi_PT});return;
    }
    const built = maintenanceBuildCycleChange_(changeInput, options);
    const pauseIds = new Set(built.pauseRows.map(function(item) { return maintenanceNormalize_(item.Ma_CH_BD); }));
    prospective = prospective.map(function(item) {
      return pauseIds.has(maintenanceNormalize_(item.Ma_CH_BD)) ? Object.assign({}, item, { Trang_Thai: MAINTENANCE_CONFIG_PAUSED }) : item;
    }).concat(built.remainderRows, built.newRows);
    changes.push({ phase: phase, pauseRows: built.pauseRows, remainderRows: built.remainderRows, newRows: built.newRows });
  });
  if (incomplete.length) return { configs: originalConfigs, changes: [], snapshot: snapshot, scopes: scopes, incomplete: incomplete };
  return { configs: prospective, changes: changes, snapshot: snapshot, scopes: scopes, incomplete: [] };
}

function maintenanceCharacteristicPlanPatch_(source, phase, equipment, configs, characteristic, allowSuggest) {
  if (source.buocChuKyHienTai === '' || source.buocChuKyHienTai == null) throw new Error('Xác nhận bước chu kỳ hiện tại cho ' + phase + '.');
  if (source.capBdDaLamGanNhat && !maintenanceValidCap_(source.capBdDaLamGanNhat)) throw new Error('Cấp BD cơ sở không hợp lệ cho ' + phase + '.');
  const step = Number(source.buocChuKyHienTai);
  if (!Number.isInteger(step) || step < 0) throw new Error('Nhập bước chu kỳ hợp lệ cho ' + phase + '.');
  const cycle = maintenanceCycleState_(maintenanceConfigsForCycle_({ Phan_He: phase }, equipment, configs));
  if (!cycle || !cycle.rows.length) throw new Error('Thiếu bộ cấp BD ' + phase + ' cho PT.');
  const maxStep = cycle.type === 'THANG' ? cycle.rows.length : cycle.maxMultiple;
  if (step > maxStep) throw new Error('Bước chu kỳ ' + phase + ' vượt chiều dài chu kỳ hiện hành.');
  const expected = cycle.type === 'THANG' ? cycle.rows[step % maxStep].Cap_BD : maintenanceCycleCapAtPosition_(cycle, step % maxStep + 1);
  const cap = maintenanceCap_(source.capKeTiep || expected);
  if (cap !== maintenanceCap_(expected)) throw new Error('Cấp kế tiếp ' + phase + ' không khớp bước chu kỳ: dự kiến ' + expected + '.');
  const config = maintenanceConfigForPlan_({ Phan_He: phase, Cap_Ke_Tiep: cap }, equipment, configs);
  if (!config) throw new Error('Cấp kế tiếp chưa thuộc quy trình đề xuất.');
  const explicitMeter = source.mocTuDong === true ? null : maintenanceNumber_(source.mocGioDenHan);
  const explicitDate = source.mocTuDong === true ? null : maintenanceDate_(source.ngayDenHan);
  const sourceBasis = maintenanceNumber_(source.chiSoCoSo);
  if (source.chiSoCoSo !== '' && source.chiSoCoSo != null && (sourceBasis == null || sourceBasis < 0)) throw new Error('Chỉ số cơ sở ' + phase + ' không hợp lệ.');
  const sourceDate = maintenanceDate_(source.ngayCoSo);
  if (source.ngayCoSo && (!sourceDate || sourceDate.getTime() > Date.now())) throw new Error('Ngày cơ sở ' + phase + ' không hợp lệ hoặc ở tương lai.');
  const basisMeter = sourceBasis;
  const basisDate = sourceDate;
  const meter = explicitMeter != null ? explicitMeter : (allowSuggest || source.mocTuDong === true) && basisMeter != null ? basisMeter + cycle.baseValue : null;
  const date = explicitDate || (cycle.type === 'THANG' && (allowSuggest || source.mocTuDong === true) && basisDate ? maintenanceAddMonths_(basisDate, maintenanceMonthStepInterval_(cycle, step % maxStep)) : null);
  if (cycle.type === 'GIO' && (meter == null || meter < 0)) throw new Error('Nhập mốc giờ đến hạn cho ' + phase + '.');
  if (cycle.type === 'THANG' && !date) throw new Error('Nhập ngày đến hạn cho ' + phase + '.');
  if (cycle.type === 'THANG' && basisDate && maintenanceDayKey_(date) < maintenanceDayKey_(basisDate)) throw new Error('Ngày đến hạn ' + phase + ' không được trước ngày BD cơ sở.');
  return {
    Buoc_Chu_Ky_Hien_Tai: step, Cap_Ke_Tiep: cap,
    Moc_Gio_Den_Han: cycle.type === 'GIO' ? meter : '',
    Ngay_Den_Han: cycle.type === 'THANG' ? date : ''
  };
}

function maintenanceBuildCharacteristicChange_(input) {
  const invoke=()=>maintenanceBuildCharacteristicChange_MeasuredImpl_(input);
  return typeof operationPerformanceStage_==='function'?operationPerformanceStage_("buildChangeMs",invoke):invoke();
}

function maintenanceBuildCharacteristicChange_MeasuredImpl_(input) {
  // Nhận payload từ phiên bản giao diện cũ nhưng chỉ lưu cơ sở tại một nơi.
  input = Object.assign({}, input, { planInputs: (input.planInputs || []).map(function(source) {
    return Object.assign({}, source, {
      chiSoCoSo: source.chiSoCoSo != null ? source.chiSoCoSo : source.phanHe === 'DONG_CO' && input.nguonChiSoDc === 'LS_GIO_DC' ? input.chiSoCoSoDc : input.chiSoCoSoPt,
      ngayCoSo: source.ngayCoSo || input.ngayBdGanNhat || input.ngayTiepNhan || '',
      capBdDaLamGanNhat: source.capBdDaLamGanNhat || input.capBdDaLamGanNhat || ''
    });
  }) });
  const prepared = maintenanceCharacteristicValidate_(input);
  const row = maintenanceCharacteristicReadable_(prepared.row);
  const maPt = row.Ma_PT_Ref;
  const traitRows = maintenanceCharacteristicRows_(true);
  const versions = traitRows.filter(function(item) { return maintenanceUpper_(item.Ma_PT_Ref) === maPt; });
  const current = versions.sort(function(a, b) { return Number(b.Phien_Ban || 0) - Number(a.Phien_Ban || 0); })[0] || null;
  if (current && !maintenanceNormalize_(input.coCauBd) && current.Co_Cau_BD) row.Co_Cau_BD = current.Co_Cau_BD;
  const active = maintenanceCharacteristicCurrent_(maPt);
  const currentVersion = current ? Number(current.Phien_Ban || 0) : 0;
  if (input.expectedVersion != null && Number(input.expectedVersion) !== currentVersion) throw new Error('Đặc tính PT đã thay đổi; vui lòng xem trước lại.');
  const previousEffective = current && maintenanceDate_(current.Ngay_Hieu_Luc);
  if (previousEffective && maintenanceDate_(row.Ngay_Hieu_Luc).getTime() < previousEffective.getTime()) throw new Error('Ngày hiệu lực phiên bản mới không được trước phiên bản hiện hành.');
  row.Phien_Ban = currentVersion + 1;
  row.Ma_Dac_Tinh = 'DTPT-' + maPt + '-V' + String(row.Phien_Ban).padStart(3, '0');
  const existing = maintenanceRows_(SHEET_NAMES.KH_BD_PT, true).filter(function(plan) {
    return maintenanceUpper_(plan.Ma_PT_Ref) === maPt && !maintenanceIsPostOverhaulPlan_(plan);
  });
  const originalConfigs = maintenanceRows_(SHEET_NAMES.DM_CAP_BD, true);
  const engineHourChange = maintenanceCharacteristicEngineHourChange_(row, current, input.engineHourEdited);
  const basis = JSON.stringify({source:maintenanceCharacteristicBasis_(maPt, originalConfigs, existing, traitRows),shareExisting:input.shareExisting!==false,engineHourBasis:engineHourChange.basis});
  const procedure = maintenanceCharacteristicProcedure_(input, prepared, originalConfigs);
  const configs = procedure.configs;
  row.Quy_Trinh_BD = JSON.stringify(procedure.snapshot);
  row.Co_So_Ke_Hoach = JSON.stringify(Array.isArray(input.planInputs) && input.planInputs.length ? input.planInputs : current ? JSON.parse(current.Co_So_Ke_Hoach || '[]') : []);
  const desired = row.Che_Do_BD_Dong_Co === 'RIENG' ? ['CHUNG', 'DONG_CO'] : ['CHUNG'];
  const gradeScopes = maintenanceCharacteristicGradeScopes_({ gradeScopes: procedure.scopes }, row.Che_Do_BD_Dong_Co);

  const configSummary = desired.map(function(phase) {
    const rows = maintenanceConfigsForCycle_({ Phan_He: phase }, prepared.equipment, configs).map(function(config) {
      const copy = Object.assign({}, config);
      copy.Pham_Vi_Cong_Viec = gradeScopes[phase + ':' + maintenanceCap_(config.Cap_BD)] || '';
      return copy;
    });
    return { phase: phase, rows: rows };
  });
  const missingPhases = Array.from(new Set(procedure.incomplete.concat(configSummary.filter(function(item) { return !item.rows.length; }).map(function(item) { return item.phase; }))));
  const missingGrades = configSummary.reduce(function(items, item) {
    item.rows.filter(function(config) { return !config.Pham_Vi_Cong_Viec; }).forEach(function(config) {
      items.push(item.phase + ':' + maintenanceCap_(config.Cap_BD));
    });
    return items;
  }, []);
  if (row.Che_Do_BD_Dong_Co === 'CHUNG' && !missingPhases.length && !missingGrades.length &&
      !configSummary[0].rows.some(function(config) { return config.Pham_Vi_Cong_Viec === 'CA_HAI'; })) {
    throw new Error('BD động cơ chung cần ít nhất một cấp CHUNG làm cả cơ cấu và động cơ.');
  }
  row.Trang_Thai = missingPhases.length || missingGrades.length ? 'CHO_QUY_TRINH' : 'DA_DUYET';
  if (row.Trang_Thai === 'CHO_QUY_TRINH') {
    const changedFields = MAINTENANCE_CHARACTERISTIC_HEADERS.filter(function(key) {
      return ['Ma_Dac_Tinh', 'Phien_Ban', 'Ngay_Duyet', 'Nguoi_Duyet_Ref'].indexOf(key) < 0 &&
        String(current && current[key] || '') !== String(row[key] || '');
    });
    return maintenanceCharacteristicSemanticPhases_({ row: row, current: current, currentVersion: currentVersion, basis: basis,
      changedFields: changedFields, planChanges: [], configs: configSummary,
      configChanges: [], engineHourChange: engineHourChange, missingPhases: missingPhases, missingGrades: missingGrades });
  }
  const activeRecordIds = new Set(maintenanceHistoryRows_(SHEET_NAMES.NK_BD, true).filter(function(record) {
    return maintenanceUpper_(record.Ma_PT_Ref) === maPt &&
      [MAINTENANCE_STATUS.IN_PROGRESS, MAINTENANCE_STATUS.PAUSED].indexOf(maintenanceUpper_(record.Trang_Thai)) !== -1;
  }).map(function(record) { return maintenanceNormalize_(record.Ma_KH_BD_Ref); }));
  const planChanges = [];
  desired.forEach(function(phase) {
    const old = existing.filter(function(plan) { return maintenancePhaseSlot_(plan.Phan_He) === phase; })[0] || null;
    const applicable = maintenanceConfigsForCycle_({ Phan_He: phase }, prepared.equipment, configs);
    if (!applicable.length) throw new Error('Chưa có quy trình ' + phase + ' phù hợp PT. Hãy tạo bộ cấp trước.');
    maintenanceCycleState_(applicable);
    const source = maintenanceCharacteristicPlanInput_(input, phase);
    const changedProcedure = procedure.changes.some(function(item) { return item.phase === phase; });
    const previousSource = active ? (phase === 'DONG_CO' ? active.Nguon_Chi_So_DC : active.Nguon_Chi_So_PT) :
      (phase === 'DONG_CO' && MAINTENANCE_ENGINE_HOUR_PT_CODES.indexOf(maPt) >= 0 ? 'LS_GIO_DC' : 'LS_GIO_HD');
    const nextSource = phase === 'DONG_CO' ? row.Nguon_Chi_So_DC : row.Nguon_Chi_So_PT;
    if (!old && !source) throw new Error('PT chưa có kế hoạch ' + phase + '. Nhập bước, cấp kế tiếp và mốc ban đầu để tạo.');
    if (old && changedProcedure && !source) throw new Error('Quy trình ' + phase + ' thay đổi; cần xác nhận bước và cơ sở tính mốc trong hồ sơ.');
    if (old && previousSource !== nextSource && !source) throw new Error('Nguồn chỉ số ' + phase + ' thay đổi; cần xác nhận lại cấp và mốc đến hạn.');
    const patch = source ? maintenanceCharacteristicPlanPatch_(source, phase, prepared.equipment, configs, row, !old || changedProcedure) : null;
    const changedPlan = patch && (!old || ['Buoc_Chu_Ky_Hien_Tai','Cap_Ke_Tiep','Moc_Gio_Den_Han','Ngay_Den_Han'].some(function(key) {
      const before = key === 'Ngay_Den_Han' ? maintenanceDayKey_(old[key]) : String(old[key] == null ? '' : old[key]);
      const after = key === 'Ngay_Den_Han' ? maintenanceDayKey_(patch[key]) : String(patch[key] == null ? '' : patch[key]);
      return before !== after;
    }));
    if (old && activeRecordIds.has(maintenanceNormalize_(old.Ma_KH_BD)) && (changedPlan || changedProcedure || previousSource !== nextSource)) throw new Error('Kỳ BD ' + phase + ' đang mở; chưa thể đổi quy trình, mốc hoặc nguồn chỉ số.');
    if (patch && patch.Moc_Gio_Den_Han !== '') {
      const sourceBasis = maintenanceNumber_(source.chiSoCoSo);
      const basisMeter = sourceBasis;
      if (basisMeter != null && patch.Moc_Gio_Den_Han < basisMeter) throw new Error('Mốc ' + phase + ' không được thấp hơn chỉ số cơ sở đã xác nhận.');
    }
    if (old && maintenanceUpper_(old.Trang_Thai) === MAINTENANCE_STATUS.STOPPED_PLAN && !patch) throw new Error('Kế hoạch ' + phase + ' đã ngừng; cần khai báo lại bước và mốc để kích hoạt.');
    if (!old || changedPlan || patch && maintenanceUpper_(old.Trang_Thai) === MAINTENANCE_STATUS.STOPPED_PLAN) planChanges.push({ action: old ? 'UPDATE' : 'CREATE', phase: phase,
      suggestedDue: (!old || changedProcedure) && source && (source.mocTuDong === true || !source.mocGioDenHan && !source.ngayDenHan),
      before: old, after: Object.assign({}, old || {
      Ma_KH_BD: maintenancePlanId_(maPt, phase), Ma_PT_Ref: maPt, Phan_He: phase
    }, patch || {}, { Trang_Thai: MAINTENANCE_STATUS.ACTIVE_PLAN }) });
  });
  existing.filter(function(plan) { return desired.indexOf(maintenancePhaseSlot_(plan.Phan_He)) < 0 && maintenanceUpper_(plan.Trang_Thai) !== MAINTENANCE_STATUS.STOPPED_PLAN; }).forEach(function(plan) {
    if (activeRecordIds.has(maintenanceNormalize_(plan.Ma_KH_BD))) throw new Error('Còn kỳ BD động cơ đang mở; chưa thể ngừng kế hoạch riêng.');
    planChanges.push({ action: 'STOP', phase: maintenancePhaseSlot_(plan.Phan_He), before: plan,
      after: Object.assign({}, plan, { Trang_Thai: MAINTENANCE_STATUS.STOPPED_PLAN }) });
  });
  // Lưu cùng cấp/mốc đã xem trước và áp dụng, giữ cơ sở xác nhận theo từng phân hệ.
  const savedBases = JSON.parse(current && current.Co_So_Ke_Hoach || '[]');
  (input.planInputs || []).forEach(function(item) {
    const index = savedBases.findIndex(function(saved) { return maintenancePhaseSlot_(saved.phanHe) === maintenancePhaseSlot_(item.phanHe); });
    if (index < 0) savedBases.push(item); else savedBases[index] = item;
  });
  row.Co_So_Ke_Hoach = JSON.stringify(desired.map(function(phase) {
    const saved = savedBases.find(function(item) { return maintenancePhaseSlot_(item.phanHe) === phase; }) || {};
    const change = planChanges.find(function(item) { return item.phase === phase && item.action !== 'STOP'; });
    const plan = change ? change.after : existing.find(function(item) { return maintenancePhaseSlot_(item.Phan_He) === phase; });
    return Object.assign({}, saved, { phanHe: phase,
      buocChuKyHienTai: Number(plan.Buoc_Chu_Ky_Hien_Tai), capKeTiep: plan.Cap_Ke_Tiep,
      mocGioDenHan: plan.Moc_Gio_Den_Han === '' ? '' : maintenanceNumber_(plan.Moc_Gio_Den_Han),
      ngayDenHan: plan.Ngay_Den_Han ? maintenanceDayKey_(plan.Ngay_Den_Han) : ''
    });
  }));
  const changedFields = MAINTENANCE_CHARACTERISTIC_HEADERS.filter(function(key) {
    return ['Ma_Dac_Tinh', 'Phien_Ban', 'Ngay_Duyet', 'Nguoi_Duyet_Ref'].indexOf(key) < 0 &&
      String(current && current[key] || '') !== String(row[key] || '');
  });
  return maintenanceCharacteristicSemanticPhases_({ row: row, current: current, currentVersion: currentVersion, basis: basis, changedFields: changedFields,
    planChanges: planChanges, configs: configSummary, configChanges: procedure.changes, engineHourChange: engineHourChange, missingPhases: [], missingGrades: [] });
}

// Chỉ số hiện tại là ghi nhận hôm nay, độc lập với Ngày áp dụng/cơ sở BD.
function maintenanceCharacteristicEngineHourChange_(row, current, edited) {
  const meter = JSON.parse(row.Dong_Ho || '[]').find(function(m) { return m.nguon === 'LS_GIO_DC' && (m.dungCho || []).includes('DONG_CO'); });
  if (!meter || meter.chiSoHienTai == null) return { basis:null, input:null };
  const code = maintenanceUpper_(row.Ma_PT_Ref);
  const allHistory = maintenanceHistoryRows_(SHEET_NAMES.LS_GIO_DC, true);
  const history = allHistory.filter(function(r) { return maintenanceUpper_(r.Ma_PT_Ref) === code; });
  const today = new Date(), day = maintenanceDayKey_(today);
  const basis = { day:day, history:history };
  // Khởi tạo lần đầu giữ helper seed đã có; không sửa hồ sơ/giờ lịch sử.
  if (!history.length) return { basis:basis, input:null };
  const oldMeter = JSON.parse(current && current.Dong_Ho || '[]').find(function(m) { return m.nguon === 'LS_GIO_DC' && (m.dungCho || []).includes('DONG_CO'); });
  if (edited === false || (edited !== true && oldMeter && oldMeter.chiSoHienTai === meter.chiSoHienTai)) return { basis:basis, input:null };
  const latest = maintenanceLatestMeter_(code, history);
  if (latest && latest.value === meter.chiSoHienTai) return { basis:basis, input:null };
  if (history.some(function(r) { return maintenanceDayKey_(r.Ngay_Ghi_Nhan) === day && r.Loai_Ghi_Nhan === MAINTENANCE_ENGINE_HOUR_TYPES.REPLACEMENT; })) {
    throw new Error('Ngày hôm nay có bản ghi thay đồng hồ động cơ. Hãy sửa tại mục Giờ động cơ để giữ chỉ số đồng hồ cũ.');
  }
  const input = { maPt:code, ngayGhiNhan:today, chiSoGio:meter.chiSoHienTai, loaiGhiNhan:MAINTENANCE_ENGINE_HOUR_TYPES.PERIODIC };
  const sameDay = history.find(function(r) { return maintenanceDayKey_(r.Ngay_Ghi_Nhan) === day; });
  const previous = maintenanceLatestMeterBeforeDay_(code, day, history);
  // Không cho giảm xuống dưới mốc ngày trước, kể cả hôm nay đã nhập sai.
  if (previous && meter.chiSoHienTai < previous.value) throw new Error('Chỉ số giờ động cơ của ' + code + ' thấp hơn chỉ số ngày trước (' + previous.value + ' giờ). Không thể lưu.');
  let decreaseConfirmation = null;
  if (latest && meter.chiSoHienTai < latest.value) {
    if (!sameDay) throw new Error('Chỉ được sửa giảm bản ghi giờ động cơ của ngày hôm nay; không giảm so với bản ghi ngày trước.');
    const oldValue = maintenanceNumber_(sameDay.Chi_So_Moi);
    const message = 'Sửa giảm giờ động cơ ' + code + ' trong ngày: ' + oldValue + ' → ' + meter.chiSoHienTai + ' giờ. Hãy xác nhận đây là sửa chỉ số nhập sai trong ngày.';
    decreaseConfirmation = { key:JSON.stringify({maPt:code,day:day,id:sameDay.Ma_LSGDC,oldValue:oldValue,newValue:meter.chiSoHienTai,previousValue:previous ? previous.value : null}), message:message };
  }
  const prepared = maintenancePrepareEngineHourLogs_([input], [code], {maNv:''}, allHistory, {allowSameDayDecrease:Boolean(decreaseConfirmation)});
  return { basis:basis, input:input, warnings:prepared.warnings, decreaseConfirmation:decreaseConfirmation, historySnapshot:allHistory };
}

function maintenanceCharacteristicChecklistReminder_(maPt) {
  const code=maintenanceUpper_(maPt);
  if(!code)return '';
  const exists=maintenanceHistoryRows_(SHEET_NAMES.LS_GIO_HD,false).some(function(row){return maintenanceUpper_(row.Ma_PT_Ref)===code;});
  return exists?'':code+' chưa có mã trong LS_GIO_HD. Hãy tạo/kiểm tra checklist và ghi nhận giờ hoạt động cho PT mới.';
}

function getMaintenanceCharacteristicData(input) {
  const invoke=()=>getMaintenanceCharacteristicDataMeasuredImpl_(input);
  return typeof withOperationPerformance_==='function'?withOperationPerformance_(invoke):invoke();
}

function getMaintenanceCharacteristicDataMeasuredImpl_(input) {
  requireManagerSession_();
  const rows = maintenanceCharacteristicRows_(false);
  const equipmentMap = maintenanceEquipmentMap_();
  const latest = {};
  rows.forEach(function(row) {
    const key = maintenanceUpper_(row.Ma_PT_Ref);
    if (!latest[key] || Number(row.Phien_Ban || 0) > Number(latest[key].Phien_Ban || 0)) latest[key] = row;
  });
  const configs = maintenanceRows_(SHEET_NAMES.DM_CAP_BD, false);
  const engineHourCurrent = {};
  if (rows.some(function(r) { return r.Nguon_Chi_So_DC === 'LS_GIO_DC'; })) {
    const engineRows = maintenanceHistoryRows_(SHEET_NAMES.LS_GIO_DC, false);
    const readings = maintenanceLatestMetersByPt_(engineRows);
    Object.keys(latest).forEach(function(code) {
      const reading = readings[code];
      if (reading) {
         engineHourCurrent[code] = reading.value;
         // Giá trị hiện tại chỉ dùng cho màn hình; JSON/lịch sử hồ sơ vẫn nguyên.
         const display = Object.assign({}, latest[code]);
         JSON.parse(display.Dong_Ho || '[]').forEach(function(meter,index) {
           if(meter.nguon==='LS_GIO_DC' && (meter.dungCho||[]).indexOf('DONG_CO')>=0) display['Chi_So_Hien_Tai_DH'+(index+1)] = reading.value;
         });
         latest[code] = display;
       }
    });
  }
  const scopeReview = {};
  Object.keys(latest).forEach(function(maPt) {
    const characteristic = maintenanceCharacteristicCurrent_(maPt);
    if (!characteristic || !equipmentMap[maPt]) return;
    const phases = maintenanceUpper_(characteristic.Che_Do_BD_Dong_Co) === 'RIENG' ? ['CHUNG', 'DONG_CO'] : ['CHUNG'];
    const missing = [];
    phases.forEach(function(phase) {
      maintenanceConfigsForCycle_({ Phan_He: phase }, equipmentMap[maPt], configs).forEach(function(config) {
        if (!maintenanceCharacteristicGradeScope_(maPt, phase, config.Cap_BD)) missing.push(phase + ':' + maintenanceCap_(config.Cap_BD));
      });
    });
    if (missing.length) scopeReview[maPt] = missing;
  });
  return maintenanceSerializableForClient_({
    equipment: Object.keys(equipmentMap).filter(function(key) {
      return isEquipmentAssignable_(equipmentMap[key]);
    }).map(function(key) {
      const item = equipmentMap[key];
      return { maPt: key, tenPt: maintenanceNormalize_(item.Ten_PT), nhomPt: maintenanceNormalize_(item.Nhom_PT) };
    }),
    latest: latest, versions: rows, scopeReview: scopeReview,
    engineHourCurrent: engineHourCurrent,
    hourHistoryCodes: input && input.newEquipmentCode ? Array.from(new Set(maintenanceHistoryRows_(SHEET_NAMES.LS_GIO_HD,false).map(function(r){return maintenanceUpper_(r.Ma_PT_Ref);}))) : [],
    checklistReminder:input&&input.newEquipmentCode?maintenanceCharacteristicChecklistReminder_(input.newEquipmentCode):'',
    configs: configs,
    plans: maintenanceRows_(SHEET_NAMES.KH_BD_PT, false).filter(function(plan) { return !maintenanceIsPostOverhaulPlan_(plan); })
  });
}

function previewMaintenanceCharacteristic(input) {
  const invoke=()=>previewMaintenanceCharacteristicMeasuredImpl_(input);
  return typeof withOperationPerformance_==='function'?withOperationPerformance_(invoke):invoke();
}

function previewMaintenanceCharacteristicMeasuredImpl_(input) {
  requireManagerSession_();
  try {
    const built = maintenanceBuildCharacteristicChange_(input || {});
    return { success: true, preview: maintenanceSerializableForClient_({
      maPt: built.row.Ma_PT_Ref, version: built.row.Phien_Ban, status: built.row.Trang_Thai,
      missingPhases: built.missingPhases, missingGrades: built.missingGrades, expectedVersion: built.currentVersion,
      basis: built.basis,
      changedFields: built.changedFields, configs: built.configs, configChanges: built.configChanges, plans: built.planChanges,
      engineHourChange: built.engineHourChange && built.engineHourChange.input ? {chiSoGio:built.engineHourChange.input.chiSoGio,ngayGhiNhan:built.engineHourChange.input.ngayGhiNhan,warnings:built.engineHourChange.warnings,decreaseConfirmation:built.engineHourChange.decreaseConfirmation} : null,
      before: built.current, after: built.row
    }) };
  } catch (error) { return { success: false, message: error.message }; }
}

function maintenanceEnsureCharacteristicSheet_() {
  const ss = getSS_();
  let sheet = ss.getSheetByName(SHEET_NAMES.DM_DAC_TINH_PT);
  if (!sheet) {
    sheet = ss.insertSheet(SHEET_NAMES.DM_DAC_TINH_PT);
    sheet.getRange(3, 1, 1, MAINTENANCE_CHARACTERISTIC_HEADERS.length).setValues([MAINTENANCE_CHARACTERISTIC_HEADERS]);
    sheet.setFrozenRows(3);
  }
  const headers = sheet.getRange(3, 1, 1, sheet.getLastColumn()).getValues()[0];
  const missing = MAINTENANCE_CHARACTERISTIC_HEADERS.filter(function(key) { return headers.indexOf(key) < 0; });
  if (missing.length) {
    sheet.getRange(3, headers.length + 1, 1, missing.length).setValues([missing]);
    delete MAINTENANCE_WRITE_HEADER_CACHE_[SHEET_NAMES.DM_DAC_TINH_PT];
  }
  maintenanceAssertWriteColumns_(SHEET_NAMES.DM_DAC_TINH_PT, MAINTENANCE_CHARACTERISTIC_HEADERS);
}


// Khởi tạo một lần cho đồng hồ động cơ riêng; không sửa lịch sử đã có.
function maintenanceSeedCharacteristicEngineHour_(row, manager) {
  const meter=JSON.parse(row.Dong_Ho||'[]').find(function(item){return item.nguon==='LS_GIO_DC'&&(item.dungCho||[]).indexOf('DONG_CO')>=0;});
  if(!meter || meter.chiSoHienTai==null)return false;
  const sheet=SHEET_NAMES.LS_GIO_DC,code=maintenanceUpper_(row.Ma_PT_Ref);
  const history=maintenanceHistoryRows_(sheet,false);
  if(history.some(function(item){return maintenanceUpper_(item.Ma_PT_Ref)===code;}))return false;
  const at=row.Ngay_Duyet,day=maintenanceDayKey_(at).replace(/-/g,'').slice(2),prefix='GDC'+day+'-';
  const sequence=history.reduce(function(max,item){const id=maintenanceUpper_(item.Ma_LSGDC);return id.indexOf(prefix)===0?Math.max(max,Number(id.slice(prefix.length))||0):max;},0)+1;
  if(sequence>99)throw new Error('Số bản ghi giờ động cơ trong ngày vượt giới hạn 99.');
  const id=prefix+String(sequence).padStart(2,'0');
  maintenanceAppendRowStrict_(sheet,{Ma_LSGDC:id,Ma_PT_Ref:code,Ngay_Ghi_Nhan:at,Chi_So_Moi:meter.chiSoHienTai,Loai_Ghi_Nhan:MAINTENANCE_ENGINE_HOUR_TYPES.PERIODIC,Chi_So_Cu:'',Nguoi_Ghi_Nhan_Ref:manager.maNv});
  invalidateSheetCaches_(sheet);
  logAuditActionToSheet_('CREATE',sheet,id,'Khởi tạo chỉ số động cơ từ hồ sơ đặc tính '+row.Ma_Dac_Tinh+'.');
  return true;
}

function applyMaintenanceCharacteristic(input) {
  const invoke=()=>applyMaintenanceCharacteristicMeasuredImpl_(input);
  return typeof withOperationPerformance_==='function'?withOperationPerformance_(invoke):invoke();
}

function applyMaintenanceCharacteristicMeasuredImpl_(input) {
  const manager=requireManagerSession_();
  try {
    return runSheetWriteTransaction_(function() {
      return maintenanceApplyCharacteristicBuilt_(input,manager,maintenanceBuildCharacteristicChange_(input||{}));
    });
  } catch(error) { return {success:false,message:error.message}; }
}

// Chỉ gọi với built vừa đọc/kiểm tra trong cùng khóa ghi; không nhận built từ RPC.
function maintenanceApplyCharacteristicBuilt_(input,manager,built) {
      if (Number(input.expectedVersion) !== built.currentVersion) throw new Error('Vui lòng xem trước tác động trước khi áp dụng.');
      if (!input.expectedBasis || input.expectedBasis !== built.basis) throw new Error('Quy trình, kế hoạch hoặc giờ động cơ đã thay đổi; vui lòng xem trước lại.');
      const decreaseConfirmation = built.engineHourChange && built.engineHourChange.decreaseConfirmation;
      if (decreaseConfirmation && input.engineHourDecreaseConfirmation !== decreaseConfirmation.key) throw new Error('Vui lòng xác nhận sửa giảm chỉ số giờ động cơ trong ngày trước khi lưu.');
      maintenanceEnsureCharacteristicSheet_();
      const configUpdates=[], configCreates=[];
      built.configChanges.forEach(function(change) {
        (change.sharedRows||[]).forEach(function(config) { configUpdates.push({pkValue:config.Ma_CH_BD,updateData:{Pham_Vi_PT:config.Pham_Vi_PT}}); });
        change.pauseRows.forEach(function(config) { configUpdates.push({pkValue:config.Ma_CH_BD,updateData:{Trang_Thai:MAINTENANCE_CONFIG_PAUSED}}); });
        configCreates.push.apply(configCreates,change.remainderRows.concat(change.newRows));
      });
      maintenanceApplyRowsStrict_(SHEET_NAMES.DM_CAP_BD,'Ma_CH_BD',configUpdates,configCreates);
      built.configChanges.forEach(function(change) {
        logAuditActionToSheet_('UPDATE', SHEET_NAMES.DM_CAP_BD, change.newRows.concat(change.sharedRows||[]).map(function(config) { return config.Ma_CH_BD; }).join(', '),
          'Xây dựng từ hồ sơ ' + built.row.Ma_Dac_Tinh + '; PT=' + built.row.Ma_PT_Ref + '; giữ cấu hình PT khác=' + change.remainderRows.length + '; gia nhập phạm vi=' + (change.sharedRows||[]).map(function(c){return c.Pham_Vi_PT;}).join(' | ') + '.');
      });
      const row = Object.assign({}, built.row, { Nguoi_Duyet_Ref: manager.maNv, Ngay_Duyet: new Date() });
      maintenanceAppendRowStrict_(SHEET_NAMES.DM_DAC_TINH_PT, Object.fromEntries(MAINTENANCE_CHARACTERISTIC_HEADERS.map(function(key) { return [key, row[key] == null ? '' : row[key]]; })));
      MAINTENANCE_CHARACTERISTIC_ROWS_CACHE_ = null;
      // Trong cùng khóa ghi, lịch sử vừa đọc đã đủ xác định có cần seed.
      // Hồ sơ sửa đã có giờ không cần đọc lại LS_GIO_DC chỉ để bỏ qua seed.
      if (!built.engineHourChange || !built.engineHourChange.basis || !built.engineHourChange.basis.history.length) {
        maintenanceSeedCharacteristicEngineHour_(row,manager);
      }
      if (built.engineHourChange && built.engineHourChange.input) {
        const hourResult = decreaseConfirmation
          ? maintenanceSubmitEngineHourLogs_([built.engineHourChange.input], {historySnapshot:built.engineHourChange.historySnapshot,allowSameDayDecrease:true,correctionNote:decreaseConfirmation.message + ' Đã xác nhận trong hồ sơ ' + row.Ma_Dac_Tinh + '.'})
          : maintenanceSubmitEngineHourLogs_([built.engineHourChange.input], {historySnapshot:built.engineHourChange.historySnapshot});
        if (!hourResult.success) throw new Error(hourResult.message);
      }
      const planUpdates=[],planCreates=[];
      built.planChanges.forEach(function(change) {
        if (change.action==='CREATE') planCreates.push(change.after);
        else {
          const patch=change.action==='STOP'?{Trang_Thai:MAINTENANCE_STATUS.STOPPED_PLAN}:{
            Phan_He:change.after.Phan_He,Buoc_Chu_Ky_Hien_Tai:change.after.Buoc_Chu_Ky_Hien_Tai,
            Cap_Ke_Tiep:change.after.Cap_Ke_Tiep,Moc_Gio_Den_Han:change.after.Moc_Gio_Den_Han,
            Ngay_Den_Han:change.after.Ngay_Den_Han,Trang_Thai:change.after.Trang_Thai
          };
          planUpdates.push({pkValue:change.before.Ma_KH_BD,updateData:patch});
        }
      });
      maintenanceApplyRowsStrict_(SHEET_NAMES.KH_BD_PT,'Ma_KH_BD',planUpdates,planCreates);
      logAuditActionToSheet_('CREATE', SHEET_NAMES.DM_DAC_TINH_PT, row.Ma_Dac_Tinh,
        'Duyệt phiên bản ' + row.Phien_Ban + ' PT ' + row.Ma_PT_Ref + '; các trường đổi=' + built.changedFields.join(', ') + '; kế hoạch=' + built.planChanges.map(function(item) { return item.action + ':' + item.phase; }).join(', ') + '; người duyệt=' + manager.maNv + '.');
      return { success: true, message: (row.Trang_Thai === 'CHO_QUY_TRINH' ?
        'Đã lưu đặc tính phiên bản ' + row.Phien_Ban + ' cho ' + row.Ma_PT_Ref + ' ở trạng thái chờ quy trình. Chưa đổi kế hoạch.' :
        'Đã áp dụng đặc tính phiên bản ' + row.Phien_Ban + ' cho ' + row.Ma_PT_Ref +
        ', xây dựng ' + built.configChanges.length + ' bộ cấp và đồng bộ ' + built.planChanges.length + ' kế hoạch.') + (built.engineHourChange && built.engineHourChange.input ? ' Đã ghi nhận giờ động cơ hôm nay: ' + built.engineHourChange.input.chiSoGio + ' giờ.' : ''), version: row.Phien_Ban,
        characteristic:maintenanceSerializableForClient_(maintenanceCharacteristicReadable_(row)),
        engineHourCurrent:built.engineHourChange&&built.engineHourChange.input?{maPt:row.Ma_PT_Ref,value:built.engineHourChange.input.chiSoGio}:null };
}

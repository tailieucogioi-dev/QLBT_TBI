const assert = require('assert');
const fs = require('fs');
const vm = require('vm');

const context = { console };
vm.createContext(context);
['KTPT_PlanService.js', 'KTPT_AllocationService.js', 'KTPT_ImportService.js', 'KTPT_ReportService.js'].forEach(file => {
  vm.runInContext(fs.readFileSync(file, 'utf8'), context, { filename: file });
});

const requiredServerFunctions = [
  'KTPT_getPlanInitData',
  'KTPT_getPlanManagementData',
  'KTPT_updateTauPlan',
  'KTPT_updateBoTriPlan',
  'KTPT_adjustAllocation',
  'KTPT_cancelBoTriPlan',
  'KTPT_getPlanDeletePreview',
  'KTPT_deletePlan',
  'KTPT_getAllocationAdjustmentTypes',
  'KTPT_getImportTemplateInfo',
  'KTPT_previewImportFile',
  'KTPT_resolveSourcePlanMatch',
  'KTPT_getReportInitData',
  'KTPT_getReportFilterData',
  'KTPT_previewTerminalDepartureReport',
  'KTPT_confirmTerminalDepartureReport',
  'KTPT_getReportData'
];

requiredServerFunctions.forEach(name => {
  assert.strictEqual(typeof context[name], 'function', 'Thieu ham server global: ' + name);
});

const planHtml = fs.readFileSync('KTPT_Plan.html', 'utf8');
assert.ok(planHtml.includes('.ktpt-page{margin-top:-20px}'), 'Man hinh KT_PT chua duoc day len sat dau vung noi dung.');
assert.ok(planHtml.includes('@media(max-width:700px){.ktpt-page{margin-top:-12px}}'), 'Khoang cach tren KT_PT chua duoc dieu chinh an toan tren man hinh hep.');
requiredServerFunctions.forEach(name => {
  const serverOnly = ['KTPT_getPlanInitData', 'KTPT_getAllocationAdjustmentTypes', 'KTPT_getImportTemplateInfo', 'KTPT_getReportInitData', 'KTPT_getReportFilterData', 'KTPT_previewTerminalDepartureReport', 'KTPT_confirmTerminalDepartureReport', 'KTPT_getReportData'];
  assert.ok(planHtml.includes(name) || serverOnly.includes(name), 'Client/chuc nang chua tham chieu: ' + name);
});

const reportHtml = fs.readFileSync('KTPT_Report.html', 'utf8');
assert.ok(reportHtml.includes('.ktpt-report-page{margin-top:-20px'));
assert.ok(reportHtml.includes('id="ktptReportMessage"'));
assert.ok(reportHtml.includes('id="ktptReportFrom"') && reportHtml.includes('id="ktptReportTo"') && reportHtml.includes('id="ktptReportType"'));
assert.ok(reportHtml.includes('id="ktptReportAuxFilters" class="ktpt-report-aux-grid hidden"'));
assert.ok(!reportHtml.includes('ktptReportBerth') && !reportHtml.includes('Cầu cảng:'));
assert.ok(reportHtml.includes('id="ktptReportVesselButton" class="ktpt-multi-button"'));
assert.ok(reportHtml.includes('id="ktptReportGroupButton" class="ktpt-multi-button"'));
assert.ok(reportHtml.includes('id="ktptReportResultModal" class="ktpt-report-modal hidden"'));
assert.ok(reportHtml.includes("selectedValues('ktptReportGroup').length===1"));
assert.ok(reportHtml.includes('Từ ngày không được vượt ngày hiện tại.') && reportHtml.includes('Đến ngày không được vượt ngày hiện tại.'));
assert.ok(reportHtml.includes("reportServerCall('KTPT_getReportFilterData',{Tu_Ngay:from,Den_Ngay:to},20000)"));
assert.ok(reportHtml.includes('id="ktptReportResultHeader"') && reportHtml.includes('Kỳ ngày: ') && reportHtml.includes('Điều kiện lọc: '));
assert.ok(reportHtml.includes('class="ktpt-report-code"') && reportHtml.includes('ktptReportDetailModal'));
assert.ok(reportHtml.includes("reportServerCall('KTPT_getReportData',collectFilters(),60000)"));
assert.ok(!reportHtml.includes('id="ktptTdrOpen"') && !reportHtml.includes('id="ktptTdrModal"'), 'Bao cao chi doc ket qua, khong con la noi nap TDR.');
assert.ok(planHtml.includes('id="ktptTimeConfirmTdrOpen"') && planHtml.includes('Đọc Terminal Departure Report'));
assert.ok(planHtml.includes('id="ktptTimeConfirmTdrFile"') && planHtml.includes('accept=".xlsx'));
assert.ok(planHtml.includes("timeConfirmTdrServerCall('KTPT_previewTerminalDepartureReport'"));
assert.ok(planHtml.includes("timeConfirmTdrServerCall('KTPT_confirmTerminalDepartureReport'"));
assert.ok(planHtml.includes("row.La_Tau_Container===true") && planHtml.includes('File sẽ được đối chiếu với đúng lượt tàu'));
assert.ok(planHtml.includes('id="ktptTimeConfirmTdrTimeConfirm"') && planHtml.includes('Xac_Nhan_Thoi_Gian_TDR'), 'UI TDR thiếu xác nhận riêng khi ATB/ATD khác kế hoạch.');
assert.ok(planHtml.includes('Tên kế hoạch') && planHtml.includes('Tên trong TDR') && planHtml.includes('Cách khớp tên'), 'Bản xem trước TDR chưa hiển thị căn cứ khớp tên tàu.');
assert.ok(planHtml.includes('Lệch ATB') && planHtml.includes('Quy tắc ngày ATB'), 'Bản xem trước TDR chưa hiển thị căn cứ khớp thời gian.');
assert.ok(planHtml.includes('Cập nhật ATB/ATD, cont đầu/cuối'));assert.ok(reportHtml.includes("formatDisplayDateTime(v)"));
assert.ok(reportHtml.includes('var defaultTypes='));
assert.ok(reportHtml.includes("function resetFilters(){state.vesselRequest++;state.reportRequest++;state.vesselsLoading=false;"));
assert.ok(reportHtml.includes('function reportServerCall(name,payload,timeoutMs)'));
assert.ok(reportHtml.includes("reportServerCall('KTPT_getReportData',collectFilters(),60000)"));
const webAppHtml = fs.readFileSync('WebAppUI.html', 'utf8');
assert.ok(webAppHtml.includes("VIEW_HTML_CACHE_20260822_PERFORMANCE_FIX_V49_"), 'Cache view chua duoc doi phien ban sau khi sua bieu do va loc trang thai PT.');
assert.ok(reportHtml.includes("p.Ma_CC=(s.vessels||[]).slice()"), 'Bo loc tau phai gui Ma_CC de phan biet tung lan cap.');
assert.ok(reportHtml.includes("function vesselChoice(item)") && reportHtml.includes("item?[item.Ten_Tau,item.TG_CC?reportDateTime(item.TG_CC)"), 'Nhan chon tau phai gan Ten tau voi TG cap cau.');
const configSource = fs.readFileSync('KTPT_Config.js', 'utf8');
const vesselTimeSource = fs.readFileSync('KTPT_VesselTimeService.js', 'utf8');
assert.ok(configSource.includes("'TG_CC_Du_Kien'") && configSource.includes("'TG_RC_Du_Kien'") && configSource.includes("'Thoi_Diem_Xac_Nhan'"), 'KH_Tau thieu cac cot thoi gian du kien/xac nhan da chot.');
assert.ok(configSource.includes("'TG_Cont_Dau_Tien'") && configSource.includes("'TG_Cont_Cuoi_Cung'") && configSource.includes("'TG_Cho_Hu_Hong_PT_Gio'") && configSource.includes("'TG_Cho_Ly_Do_Khac_Gio'"), 'KH_Tau thieu cot TDR va thoi gian cho.');
assert.ok(configSource.includes("['Loai_Xac_Nhan', 'Ma_Doi_Tuong', 'Noi_Dung_Can_Xac_Nhan', 'Lan_Dau_Phat_Hien', 'Lan_Quet_Gan_Nhat', 'Trang_Thai']"), 'Sheet theo doi xac nhan chung chua dung schema.');
assert.ok(vesselTimeSource.includes("[7, 19]") && vesselTimeSource.includes("nearMinute(0)"), 'Lich quet 07:00/19:00 chua duoc cau hinh.');
assert.ok(vesselTimeSource.includes("KTPT_updateOperationalRecord(SHEET_NAMES.BO_TRI_PT") && !vesselTimeSource.includes("KTPT_appendOperationalRow(SHEET_NAMES.BO_TRI_PT"), 'Xac nhan gio tau phai cap nhat Ma_BT cu, khong phat sinh dong bo tri moi.');
assert.ok(planHtml.includes('id="ktptOpenTimeConfirmBtn"') && planHtml.includes("googleScriptRunPromise('KTPT_confirmVesselTimes'"), 'UI thieu luong xac nhan TG cap/roi.');
assert.ok(reportHtml.includes('ktpt-provisional-time') && reportHtml.includes('row.Thoi_Gian_Tam_Tinh'), 'Bao cao chua to vang thoi gian tam tinh.');
assert.ok(configSource.includes("'Ma_PT_Bo_Sung'"), 'Bo_Tri_PT thieu cot luu dau vet PT bo sung bo qua NK_SC.');
assert.strictEqual((configSource.match(/'Ma_Ke_Hoach'/g) || []).length, 0, 'Khong them Ma_Ke_Hoach trung lap voi Ma_CC.');
assert.strictEqual((configSource.match(/'Trang_Thai_Ke_Hoach'/g) || []).length, 0, 'Khong them cot trang thai cua template V2 cu.');
assert.ok(planHtml.includes('accept=".xlsx,.pdf'), 'UI chua cho chon ca Excel va PDF.');
assert.ok(!planHtml.includes('id="ktptImportConfirmBtn"'), 'Preview khong duoc ghi truc tiep vao sheet.');
assert.ok(planHtml.includes('Nhập kế hoạch'), 'Preview chua dung nhan nghiep vu Nhap ke hoach.');
assert.ok(!planHtml.includes('>Mở modal<'), 'Khong dung nhan ky thuat Mo modal cho nguoi dung.');
assert.ok(planHtml.includes('File kế hoạch không có sản lượng'), 'UI chua bat buoc nhap SL_XD sau khi doc file.');
assert.ok(planHtml.includes('id="ktptBackImportBtn"'), 'Modal tao ke hoach tu file chua co nut quay lai preview.');
assert.ok(planHtml.includes('ktpt-review-field'), 'UI chua co mau danh dau truong can kiem tra.');
assert.ok(planHtml.includes('ktptPlanContextMenu') && planHtml.includes('ktptBoTriContextMenu'), 'Ma ke hoach/bo tri chua co menu thao tac bang chu.');
assert.ok(planHtml.includes('function showKtptContextMenu(event,target,menuId){event.preventDefault();event.stopPropagation();'),'Click Ma_BT phai chan su kien noi bot de menu khong bi dong ngay lap tuc.');
assert.ok(planHtml.includes('function defaultAdjustmentAt(row)') && planHtml.includes("toDateTimeLocal(defaultAdjustmentAt(row))"), 'Dieu chinh dong lich su phai mac dinh thoi diem nam trong khoang hieu luc.');
assert.ok(planHtml.includes('var ktptMessageTimers={}') && planHtml.includes("type==='error'||type==='warn')?7000:4500"), 'Thong bao KTPT phai tu xoa sau vai giay.');
assert.ok(!/context-menu li\.disabled\{[^}]*pointer-events:none/.test(planHtml), 'Menu bi khoa van phai nhan click de thong bao ly do.');
assert.ok(planHtml.includes("item.title||'Thao tác này hiện không thực hiện được'"), 'Thao tac bi khoa phai hien thong bao ly do.');
assert.ok(!/#ktptAllocationModalMessage[^\n]*position:sticky/.test(planHtml), 'Thong bao modal khong duoc sticky che noi dung.');
[
  ['ktptPlanModalTitle', 'ktptPlanModalMessage', 'ktptClosePlanModalBtn'],
  ['ktptAllocationModalTitle', 'ktptAllocationModalMessage', 'ktptCloseAllocationModalBtn'],
  [null, 'ktptImportMessage', 'ktptImportClose'],
  [null, 'ktptManageMessage', 'ktptCloseManageBtn'],
  [null, 'ktptDeleteMessage', 'ktptDeleteClose']
].forEach(([, messageId, closeId]) => {
  const headerPattern = new RegExp('ktpt-modal-header[^>]*>[\\s\\S]{0,500}id="' + messageId + '"[\\s\\S]{0,300}id="' + closeId + '"');
  assert.ok(headerPattern.test(planHtml), 'Thong bao phai nam cung hang tieu de modal: ' + messageId);
});
assert.ok(!/ktpt-modal-body"><div id="ktpt(?:PlanModalMessage|AllocationModalMessage|ImportMessage|ManageMessage|DeleteMessage)"/.test(planHtml), 'Khong dat lai thong bao lon trong than modal.');
['KH mới', 'KH tiếp tục', 'Cần bổ sung', 'Cảnh báo', 'Lỗi không xử lý'].forEach(label => {
  assert.ok(planHtml.includes("label:'" + label + "'"), 'Thieu the loc import: ' + label);
});
assert.ok(planHtml.includes("function renderImportDetail(tab)"), 'The import chua loc mot vung noi dung theo thao tac click.');
assert.ok(planHtml.includes("p.matchStatus==='CHUA_XAC_DINH'"), 'Dong thieu TG_CC dang bi an khoi preview PDF/Excel.');
assert.ok(planHtml.includes("(s.pendingPlans||0)?'PENDING'"), 'Preview chua tu mo nhom can bo sung.');
assert.ok(planHtml.includes("dataset.provisionalUnconfirmed=row&&row.TG_CC_Tam_Tu_Du_Kien_Lam?'true':'false'") && planHtml.includes("dataset.provisionalUnconfirmed==='true'") && planHtml.includes('Hãy kiểm tra và xác nhận hoặc sửa lại giờ cập'), 'UI chua bat buoc xac nhan TG_CC tam lay theo D kien lam.');
assert.ok(planHtml.includes("byId('ktptAllocationModalTitle').textContent='Bố trí phương tiện'+") && planHtml.includes("byId('ktptTenTau').value.trim()"), 'Tieu de modal bo tri chua kem ten tau.');
assert.ok(planHtml.includes('sourceRow.importSaved=true') && planHtml.includes("renderImportDetail(state.importPreviewTab||'NEW');openModal('ktptImportModal')"), 'Luu tu file chua quay lai modal doc file va giu preview.');
assert.ok(planHtml.includes('done=p.alreadyImported||p.importSaved') && planHtml.includes('p.canOpen&&!done'), 'Dong da nhap tu file chua duoc danh dau va khoa nhap lap.');
assert.ok(planHtml.includes("row.useStoredTau&&row.matchedTau") && planHtml.includes("item.Ma_PT||''"), 'KH tiep tuc chua nap KH_Tau va Ma_PT ky truoc.');
assert.ok(planHtml.includes('Source_Import:!!state.importSourceRow') && planHtml.includes("updateExisting=state.planMode==='UPDATE_FROM_SOURCE'&&!useStoredTau"), 'Payload KH tiep tuc chua giu nguyen thong tin KH_Tau da luu.');
assert.ok(planHtml.includes('function prepareNextDayShift(') && planHtml.includes("String(payload.Ca_KH||'').toUpperCase()!=='DEM'") && planHtml.includes("state.planMode='NEXT_SHIFT'"), 'Sau ca dem chua tao san du thao ca ngay ke tiep.');
assert.ok(planHtml.includes('Đã sao chép bố trí ca đêm sang ca ngày kế tiếp') && planHtml.includes("state.returnImportAfterSave=!!returnToImport"), 'Luong ca ngay ke tiep chua giu dung ngu canh import/app.');
assert.ok(planHtml.includes("status!==normalizeText('Thanh lý')") && planHtml.includes("status!==normalizeText('Chuyển đơn vị')"), 'Danh sach PT lich su van loc sai theo trang thai sua chua hien tai.');
assert.ok(planHtml.includes("KTPT_getEquipmentAvailabilityForPlan") && planHtml.includes('state.equipmentAvailability[code]'), 'Danh sach PT chua dung cung logic NK_SC voi buoc luu.');
assert.ok(planHtml.includes('item.Ma_PT_Bo_Sung=') && planHtml.includes('prepareNextDayShiftSupplementBase'), 'UI chua giu dau vet PT bo sung qua payload va ca ngay ke tiep.');
assert.ok(planHtml.includes("el.addEventListener('focus',confirmExisting)") && planHtml.includes("tgCc.addEventListener('click',confirmArrival)"), 'O can xac nhan co du lieu chua chap nhan thao tac bam/focus ma khong doi gia tri.');
assert.ok(!planHtml.includes("['Dòng kế hoạch',s.planRows"), 'Khong hien lai the Dong ke hoach.');
assert.ok(!planHtml.includes("['Nhóm nhu cầu',s.demandGroups"), 'Khong hien lai the Nhom nhu cau.');
assert.ok(!planHtml.includes("var warning=(p.warnings||[]).join"), 'Bang KH moi/tiep tuc khong duoc lap lai canh bao trong cot thao tac.');
assert.ok(planHtml.includes('.ktpt-modal .ktpt-btn{font-size:13px;min-height:34px'), 'Nut trong modal chua dung kich thuoc gon theo skill Bao cao.');
assert.ok(planHtml.includes('.ktpt-modal-header>.ktpt-close-btn{grid-column:3;grid-row:1;justify-self:end}'), 'Nut dong modal chua duoc khoa o cot phai khi thong bao an.');
assert.ok(planHtml.includes('class="ktpt-import-file-row"'), 'Nut doc file chua nam cung hang voi o chon file.');
assert.ok(!planHtml.includes('id="ktptAllocationHint"'), 'Huong dan bo tri PT khong duoc chiem mot dong rieng trong than modal.');
assert.ok(planHtml.includes("byId('ktptPlannedAt').onchange=syncPlanningDateFromPlannedAt"), 'Thoi diem lap ke hoach chua dong bo Ngay ca.');
assert.ok(planHtml.includes("byId('ktptCaKh').onchange=syncPlanningDateFromPlannedAt"), 'Doi ca chua dong bo lai Ngay ca va khung gio.');
assert.ok(planHtml.includes("if(shift==='NGAY')shiftDay.setDate(shiftDay.getDate()+1)"), 'Ca ngay phai lay Ngay ca D+1 so voi thoi diem lap ke hoach D.');
assert.ok(planHtml.includes("shiftDisplay(p.Ca_KH)+' '+formatDisplayDate(p.Ngay_Ca)"), 'Ngay ca preview chua hien dd/MM/yyyy.');

const syncPlanningDateSource = (planHtml.match(/function syncPlanningDateFromPlannedAt\(\)\{[^\r\n]+\}/) || [])[0];
assert.ok(syncPlanningDateSource, 'Khong trich duoc logic dong bo Ngay ca.');
const planningFields = {
  ktptPlannedAt: { value: '2026-08-12T14:00' },
  ktptCaKh: { value: 'DEM' },
  ktptNgayCa: { value: '' }
};
let planningWindowSyncs = 0;
const planningContext = {
  byId(id) { return planningFields[id]; },
  parseClientDate(value) { return new Date(value); },
  toDateTimeLocal(value) {
    const pad = number => String(number).padStart(2, '0');
    return value.getFullYear() + '-' + pad(value.getMonth() + 1) + '-' + pad(value.getDate()) + 'T' + pad(value.getHours()) + ':' + pad(value.getMinutes());
  },
  syncPlanningPeriod() { planningWindowSyncs += 1; }
};
vm.runInNewContext(syncPlanningDateSource, planningContext);
planningContext.syncPlanningDateFromPlannedAt();
assert.strictEqual(planningFields.ktptNgayCa.value, '2026-08-12', 'Ca dem phai lay Ngay ca D.');
planningFields.ktptCaKh.value = 'NGAY';
planningContext.syncPlanningDateFromPlannedAt();
assert.strictEqual(planningFields.ktptNgayCa.value, '2026-08-13', 'Ca ngay phai lay Ngay ca D+1.');
assert.strictEqual(planningWindowSyncs, 2, 'Moi thay doi phai tinh lai TGBD/TGKT.');

const ktptDateTimeSource = (planHtml.match(/function formatKtptDateTime\(v\)\{[^\r\n]+\}/) || [])[0];
assert.ok(ktptDateTimeSource, 'Thieu helper ngay gio rieng cua KTPT.');
const ktptDateTimeContext = {
  formatDisplayDateTime() { return '12/08/2026 14:05:09'; }
};
vm.runInNewContext(ktptDateTimeSource, ktptDateTimeContext);
assert.strictEqual(ktptDateTimeContext.formatKtptDateTime('ignored'), '12/08/2026 14:05', 'Ngay gio KTPT chi hien den phut.');
assert.strictEqual((planHtml.match(/formatDisplayDateTime\(/g) || []).length, 1, 'KTPT con goi truc tiep helper hien giay thay vi formatKtptDateTime.');

const adjustmentStateSource = (planHtml.match(/function adjustmentState\(row\)\{[^\r\n]+\}/) || [])[0];
assert.ok(adjustmentStateSource, 'Thieu logic khoa Dieu chinh PT trong ca.');
const adjustmentContext = { parseClientDate(value) { return new Date(value); } };
vm.runInNewContext(adjustmentStateSource, adjustmentContext);
assert.strictEqual(adjustmentContext.adjustmentState({ TG_BD: '2999-01-01T00:00', TG_KT: '2999-01-01T06:00', Trang_Thai_Dong: 'HIEU_LUC' }).enabled, false, 'Ke hoach chua bat dau phai khoa dieu chinh.');
assert.strictEqual(adjustmentContext.adjustmentState({ TG_BD: '2000-01-01T00:00', TG_KT: '2000-01-01T06:00', Trang_Thai_Dong: 'HIEU_LUC' }).enabled, true, 'Ke hoach da bat dau hoac da ket thuc phai cho dieu chinh.');
assert.strictEqual(adjustmentContext.adjustmentState({ TG_BD: '2000-01-01T00:00', Trang_Thai_Dong: 'HUY' }).enabled, false, 'Dong khong hieu luc khong duoc dieu chinh.');
assert.ok(planHtml.includes("setContextActionState('ktptPlanContextMenu','ADJUST_ALLOCATION'"), 'Menu ke hoach chua hien trang thai dieu chinh bi khoa.');
assert.ok(planHtml.includes('ktpt-menu-reason'), 'Menu bi khoa chua hien ly do cho nguoi dung.');

['clearManageFieldState', 'markManageInvalid', 'failManage', 'requireManageField', 'validateManageEdit', 'markManageServerError', 'bindManageFieldMarkers'].forEach(name => {
  assert.ok(planHtml.includes('function ' + name + '('), 'Thieu xu ly field validation quan ly: ' + name);
});
assert.ok(planHtml.includes('try{validateManageEdit(sel,action)}'), 'Luu quan ly chua validate client truoc khi goi server.');
assert.ok(planHtml.includes('markManageServerError(e.message||e)'), 'Loi server chua duoc anh xa vao field lien quan.');
assert.ok(planHtml.includes("clearManageResults('Dang tai du lieu ke hoach...") || planHtml.includes("clearManageResults('Đang tải dữ liệu kế hoạch..."), 'Tim kiem moi chua xoa ket qua cu truoc khi tai.');
assert.ok(planHtml.includes("clearManageResults('Không hiển thị kết quả vì lần tải dữ liệu này bị lỗi.')"), 'Loi tim kiem chua xoa/danh dau ket qua cu.');

const uiSkill = fs.readFileSync('skills/design-qlbt-tbi-ui/SKILL.md', 'utf8');
assert.ok(uiSkill.includes('same row as the modal title'), 'Skill giao dien chua chot thong bao cung hang tieu de modal.');
assert.ok(uiSkill.includes('clickable summary cards'), 'Skill giao dien chua chot the tom tat click de xem chi tiet.');
assert.ok(uiSkill.includes('large empty band above the page title'), 'Skill giao dien chua chot quy tac tiet kiem khoang trong dau trang.');

const importSource = fs.readFileSync('KTPT_ImportService.js', 'utf8');
assert.ok(importSource.includes("version: 'KTPT_SOURCE_PLAN_V6_20260813'"), 'Sai contract doc file nguon.');
assert.ok(importSource.includes('function KTPT_importSourceCraneDemand_'), 'Thieu mapping GW/LB/QC.');
assert.ok(importSource.includes('function KTPT_importSourceFromPdfPages_'), 'Thieu parser PDF.');
assert.ok(importSource.includes('const layout = width > 820 ?'), 'Parser PDF chua tach bo cuc A4 ngang va Letter.');
assert.ok(importSource.includes('function KTPT_importSourceFromXlsx_'), 'Thieu parser Excel.');
assert.ok(importSource.includes("Utilities.newBlob(bytes, 'application/zip', fileName)"), 'XLSX phai dung application/zip khi goi Utilities.unzip.');
assert.ok(importSource.includes("KTPT_normalizeText_(value).replace(/\\s+/g, ' ').trim()"), 'Header Excel xuong dong chua duoc chuan hoa.');
assert.ok(importSource.includes('function KTPT_importSourceArrivalFromNote_'), 'Thieu mapping gio cap tu ghi chu xH Cap.');
assert.ok(importSource.includes('function KTPT_importSourcePlanStatusCounts_'), 'Thieu thong ke dong can bo sung TG_CC.');
assert.ok(importSource.includes('const plannedStart = KTPT_importSourceDateTime_(raw.arrival'), 'D kien lam chua duoc tach khoi TG_CC.');
assert.ok(importSource.includes('plannedStart.value ? new Date(plannedStart.value.getTime())'), 'Thieu TG_CC tam lay theo D kien lam khi ghi chu khong co gio cap.');
assert.ok(importSource.includes("reviewFields.push('TG_CC')"), 'TG_CC tam chua duoc danh dau mau vang de nguoi dung xac nhan.');
assert.ok(importSource.includes('function KTPT_resolveSourcePlanMatch'), 'Thieu doi chieu ten tau va ngay cap.');
assert.ok(importSource.includes('function KTPT_importSourceSamePeriod_') && importSource.includes("matchStatus: alreadyImported ? 'DA_NHAP' : match.status"), 'Preview chua loai ky KH tiep tuc da nhap.');
assert.ok(importSource.includes('function KTPT_importSourcePreviousAllocations_') && importSource.includes('previousAllocations: previousAllocations'), 'KH tiep tuc chua nap bo tri PT ky truoc.');

const planService = fs.readFileSync('KTPT_PlanService.js', 'utf8');
assert.ok(planService.includes('sourcePlanImport: true'), 'Server chua cong bo capability sourcePlanImport.');
assert.ok(planService.includes('Update_Existing_Tau'), 'Luong tiep tuc chua cho cap nhat SL_XD/thong tin nguon tren dong KH_Tau hien co.');
assert.ok(planService.includes('KTPT_commitPlanEntriesAtomic_'), 'Luu ke hoach chua dung giao dich chong ghi do dang.');
assert.ok(planService.includes('So Ma_PT da chon'), 'Server chua chan so Ma_PT vuot nhu cau.');
assert.ok(planService.includes('Ma_BT ') && planService.includes('Phương tiện đang sửa chữa') && planService.includes('tại thời điểm lập kế hoạch'), 'Loi trung lich chua neu Ma_BT/Ma_NK va che do kiem tra cu the.');
assert.ok(planService.includes('KTPT_parseMaPtList(row.Ma_PT_Bo_Sung)') && planService.includes('KTPT_checkEquipmentRepairOverlap(repairCheckRow)'), 'Save chua loai rieng PT bo sung khoi kiem tra NK_SC.');
const confirmationService = fs.readFileSync('KTPT_VesselTimeService.js', 'utf8');
assert.ok(confirmationService.includes("KTPT_CONFIRMATION_QUEUE_SHEET_ = 'KTPT_Xac_Nhan_KTPT'"), 'Chua hop nhat sheet hang doi xac nhan.');
assert.ok(confirmationService.includes('function KTPT_scanPendingConfirmations()') && confirmationService.includes('function KTPT_getPendingAllocationConfirmations()') && confirmationService.includes('function KTPT_confirmAllocationDispatch('), 'Thieu API quet/xac nhan dieu dong PT.');
assert.ok(confirmationService.includes("events = (input.Su_Kien || []).slice().sort") && confirmationService.includes('du lieu cu da duoc khoi phuc'), 'Chuoi dieu dong sau ca chua sap xep va rollback toan bo.');
assert.ok(planHtml.includes('id="ktptConfirmDispatchTab"') && planHtml.includes('id="ktptDispatchConfirmEditor"') && planHtml.includes('function saveDispatchConfirmation('), 'UI chua co nhom xac nhan dieu dong PT.');
assert.ok(planService.includes('unifiedConfirmationQueue: true') && planService.includes('allocationDispatchConfirmation: true'), 'Server chua cong bo capability xac nhan chung.');
const dataSource = fs.readFileSync('KTPT_DataSource.js', 'utf8');
assert.ok(dataSource.includes('const ss = getSS_();') && dataSource.includes('ss.getSheetByName(SHEET_NAMES.KH_TAU)'), 'Transaction dang goi helper getSheet khong ton tai.');
assert.ok(!/\bgetSheet\s*\(/.test(dataSource), 'KTPT_DataSource khong duoc goi getSheet vi project khong dinh nghia ham nay.');
assert.ok(dataSource.includes('tx.planPeriod || tx.sourceImportPeriod') && dataSource.includes('khong tao them du lieu trung'), 'Transaction chua chan luu trung ky theo Ma_CC + Ngay_Ca + Ca_KH.');
assert.ok(dataSource.includes('function KTPT_checkEquipmentRepairOverlap') && dataSource.includes('row.Ngay_Gio_HT'), 'Kiem tra PT chua doi chieu NK_SC tai thoi diem lap ke hoach.');
assert.ok(dataSource.includes("mode: 'PLANNED_AT'") && dataSource.includes('repairStart.getTime() <= checkAt.getTime()'), 'Moi ky phai kiem tra PT tai Thoi_Diem_Lap_KH.');
assert.ok(!dataSource.includes("usePlannedAt ? 'PLANNED_AT' : 'INTERVAL'") && !dataSource.includes('end.getTime() < Date.now()'), 'Khong duoc tach logic NK_SC theo ky qua khu/tuong lai.');

const claspIgnore = fs.readFileSync('.claspignore', 'utf8');
assert.ok(/tests\/\*\*/.test(claspIgnore), 'Thu muc tests chua duoc loai khoi clasp push.');

console.log('KTPT client-server contract tests: OK');

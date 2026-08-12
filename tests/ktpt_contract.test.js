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
  'KTPT_previewWaitingTimeImport',
  'KTPT_getReportData'
];

requiredServerFunctions.forEach(name => {
  assert.strictEqual(typeof context[name], 'function', 'Thieu ham server global: ' + name);
});

const planHtml = fs.readFileSync('KTPT_Plan.html', 'utf8');
assert.ok(planHtml.includes('.ktpt-page{margin-top:-20px}'), 'Man hinh KT_PT chua duoc day len sat dau vung noi dung.');
assert.ok(planHtml.includes('@media(max-width:700px){.ktpt-page{margin-top:-12px}}'), 'Khoang cach tren KT_PT chua duoc dieu chinh an toan tren man hinh hep.');
requiredServerFunctions.forEach(name => {
  const serverOnly = ['KTPT_getPlanInitData', 'KTPT_getAllocationAdjustmentTypes', 'KTPT_getImportTemplateInfo', 'KTPT_getReportInitData', 'KTPT_getReportFilterData', 'KTPT_previewWaitingTimeImport', 'KTPT_getReportData'];
  assert.ok(planHtml.includes(name) || serverOnly.includes(name), 'Client/chuc nang chua tham chieu: ' + name);
});

const reportHtml = fs.readFileSync('KTPT_Report.html', 'utf8');
assert.ok(reportHtml.includes('.ktpt-report-page{margin-top:-20px'));
assert.ok(reportHtml.includes('id="ktptReportMessage"'));
assert.ok(reportHtml.includes('id="ktptReportFrom"') && reportHtml.includes('id="ktptReportTo"') && reportHtml.includes('id="ktptReportType"'));
assert.ok(reportHtml.includes('id="ktptReportAuxFilters" class="ktpt-report-aux-grid hidden"'));
assert.ok(!reportHtml.includes('ktptReportBerth') && !reportHtml.includes('Cầu cảng:'));
assert.ok(reportHtml.includes('id="ktptReportVessel" class="form-select" multiple'));
assert.ok(reportHtml.includes('id="ktptReportGroup" class="form-select" multiple'));
assert.ok(reportHtml.includes("selectedValues('ktptReportGroup').length===1"));
assert.ok(reportHtml.includes('Từ ngày không được vượt ngày hiện tại.') && reportHtml.includes('Đến ngày không được vượt ngày hiện tại.'));
assert.ok(reportHtml.includes("reportServerCall('KTPT_getReportFilterData',{Tu_Ngay:from,Den_Ngay:to},20000)"));
assert.ok(reportHtml.includes('id="ktptReportResultHeader"') && reportHtml.includes('Kỳ ngày: ') && reportHtml.includes('Điều kiện lọc: '));
assert.ok(reportHtml.includes('class="ktpt-report-code"') && reportHtml.includes('ktptReportDetailModal'));
assert.ok(reportHtml.includes("reportServerCall('KTPT_getReportData',collectFilters(),60000)"));
assert.ok(reportHtml.includes('id="ktptWaitingTimeOpen"') && reportHtml.includes('Nhập thời gian chờ'));
assert.ok(reportHtml.includes('id="ktptWaitingTimeFile"') && reportHtml.includes('accept=".xlsx'));
assert.ok(reportHtml.includes("googleScriptRunPromise('KTPT_previewWaitingTimeImport'"));
assert.ok(reportHtml.includes("state.activeType!=='NANG_SUAT_KHAI_THAC'"));
assert.ok(reportHtml.includes('Bước này chỉ xem trước, chưa ghi dữ liệu.'));assert.ok(reportHtml.includes("formatDisplayDateTime(v)"));
assert.ok(reportHtml.includes('var defaultTypes='));
assert.ok(reportHtml.includes("function resetFilters(){state.vesselRequest++;state.reportRequest++;state.vesselsLoading=false;"));
assert.ok(reportHtml.includes('function reportServerCall(name,payload,timeoutMs)'));
assert.ok(reportHtml.includes("reportServerCall('KTPT_getReportData',collectFilters(),60000)"));
const webAppHtml = fs.readFileSync('WebAppUI.html', 'utf8');
assert.ok(webAppHtml.includes("VIEW_HTML_CACHE_20260812_KTPT_REPORT_V15_"), 'Cache view chua duoc doi phien ban sau khi sua report.');
const configSource = fs.readFileSync('KTPT_Config.js', 'utf8');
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
assert.ok(!/#ktptAllocationModalMessage[^\n]*position:sticky/.test(planHtml), 'Thong bao modal khong duoc sticky che noi dung.');
[
  ['ktptPlanModalTitle', 'ktptPlanModalMessage', 'ktptClosePlanModalBtn'],
  [null, 'ktptAllocationModalMessage', 'ktptCloseAllocationModalBtn'],
  [null, 'ktptImportMessage', 'ktptImportClose'],
  [null, 'ktptManageMessage', 'ktptCloseManageBtn'],
  [null, 'ktptDeleteMessage', 'ktptDeleteClose']
].forEach(([, messageId, closeId]) => {
  const headerPattern = new RegExp('ktpt-modal-header[^>]*>[\\s\\S]{0,500}id="' + messageId + '"[\\s\\S]{0,300}id="' + closeId + '"');
  assert.ok(headerPattern.test(planHtml), 'Thong bao phai nam cung hang tieu de modal: ' + messageId);
});
assert.ok(!/ktpt-modal-body"><div id="ktpt(?:PlanModalMessage|AllocationModalMessage|ImportMessage|ManageMessage|DeleteMessage)"/.test(planHtml), 'Khong dat lai thong bao lon trong than modal.');
['KH mới', 'KH tiếp tục', 'Cảnh báo', 'Lỗi không xử lý'].forEach(label => {
  assert.ok(planHtml.includes("label:'" + label + "'"), 'Thieu the loc import: ' + label);
});
assert.ok(planHtml.includes("function renderImportDetail(tab)"), 'The import chua loc mot vung noi dung theo thao tac click.');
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
assert.strictEqual(adjustmentContext.adjustmentState({ TG_BD: '2999-01-01T00:00', Trang_Thai_Dong: 'HIEU_LUC' }).enabled, false, 'Ke hoach chua bat dau phai khoa dieu chinh.');
assert.strictEqual(adjustmentContext.adjustmentState({ TG_BD: '2000-01-01T00:00', Trang_Thai_Dong: 'HIEU_LUC' }).enabled, true, 'Ke hoach da bat dau phai cho dieu chinh.');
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
assert.ok(importSource.includes("version: 'KTPT_SOURCE_PLAN_V1_20260811'"), 'Sai contract doc file nguon.');
assert.ok(importSource.includes('function KTPT_importSourceCraneDemand_'), 'Thieu mapping GW/LB/QC.');
assert.ok(importSource.includes('function KTPT_importSourceFromPdfPages_'), 'Thieu parser PDF.');
assert.ok(importSource.includes('const layout = width > 820 ?'), 'Parser PDF chua tach bo cuc A4 ngang va Letter.');
assert.ok(importSource.includes('function KTPT_importSourceFromXlsx_'), 'Thieu parser Excel.');
assert.ok(importSource.includes('function KTPT_resolveSourcePlanMatch'), 'Thieu doi chieu ten tau va ngay cap.');

const planService = fs.readFileSync('KTPT_PlanService.js', 'utf8');
assert.ok(planService.includes('sourcePlanImport: true'), 'Server chua cong bo capability sourcePlanImport.');
assert.ok(planService.includes('Update_Existing_Tau'), 'Luong tiep tuc chua cho cap nhat SL_XD/thong tin nguon tren dong KH_Tau hien co.');
assert.ok(planService.includes('KTPT_commitPlanEntriesAtomic_'), 'Luu ke hoach chua dung giao dich chong ghi do dang.');
assert.ok(planService.includes('So Ma_PT da chon'), 'Server chua chan so Ma_PT vuot nhu cau.');

const claspIgnore = fs.readFileSync('.claspignore', 'utf8');
assert.ok(/tests\/\*\*/.test(claspIgnore), 'Thu muc tests chua duoc loai khoi clasp push.');

console.log('KTPT client-server contract tests: OK');

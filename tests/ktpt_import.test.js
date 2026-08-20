const assert = require('assert');
const fs = require('fs');
const vm = require('vm');

function normalizeText(value) {
  return String(value || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D').trim().toLowerCase();
}

const rows = {
  DM_Loai_Hang_Hoa: [
    { Loai_Hang_Hoa: 'Container', Don_Vi_SL_Mac_Dinh: 'TEU' },
    { Loai_Hang_Hoa: 'Sắt thép', Don_Vi_SL_Mac_Dinh: 'TAN' }
  ],
  DM_Cau_Cang: [{ Cau_Cang: 'K12A' }, { Cau_Cang: 'K12B' }],
  DM_Nhom_PT_KT: [
    { Nhom_PT: 'Cần cẩu bờ di động' },
    { Nhom_PT: 'Cần cẩu Gantry' },
    { Nhom_PT: 'Xe Đầu kéo' },
    { Nhom_PT: 'Cần cẩu RTG' },
    { Nhom_PT: 'Xe nâng' },
    { Nhom_PT: 'Xe Nâng container' }
  ],
  KH_Tau: [],
  Bo_Tri_PT: []
};

const context = {
  console,
  parseDateSafe(value) { return value ? (value instanceof Date ? new Date(value.getTime()) : new Date(value)) : new Date(NaN); },
  KTPT_normalizeText_: normalizeText,
  SHEET_NAMES: {
    DM_LOAI_HANG_HOA: 'DM_Loai_Hang_Hoa',
    DM_CAU_CANG: 'DM_Cau_Cang',
    DM_NHOM_PT_KT: 'DM_Nhom_PT_KT',
    DM_PT: 'DM_PT',
    KH_TAU: 'KH_Tau',
    BO_TRI_PT: 'Bo_Tri_PT'
  },
  KTPT_LOAI_BO_TRI: { TAU: 'TAU', BAI: 'BAI', KHAC: 'KHAC' },
  KTPT_getCachedRowsSafe_(sheet) { return rows[sheet] || []; },
  KTPT_getTauTgCc_(row) { return row && (row.TG_CC || row.TG_CC_Du_Kien); },
  KTPT_getTauTgRc_(row) { return row && (row.TG_RC || row.TG_RC_Du_Kien); },
  KTPT_toClientValue_(value) { return value; }
};
vm.createContext(context);
vm.runInContext(fs.readFileSync('KTPT_ImportService.js', 'utf8'), context, { filename: 'KTPT_ImportService.js' });

function add(items, text, x, y, width = 10) {
  items.push({ text, x, y, width, height: 8 });
}

function makePdfPage() {
  const items = [];
  add(items, 'Ca ngày 11 tháng 08 năm 2026', 335, 52, 130);
  add(items, 'TÊN TÀU', 90, 97, 28);
  add(items, 'VIMC', 60, 118, 18); add(items, 'PIONEER', 83, 118, 29);
  add(items, 'CONT', 118, 118, 18); add(items, 'K12A', 145, 118, 17);
  add(items, 'TÀU/BÃI', 180, 118, 28); add(items, '5H-11/8', 265, 118, 23);
  add(items, '23H30-11/8', 307, 118, 33); add(items, '3H Cập', 350, 118, 25);
  add(items, '2GW+QC', 425, 118, 28);
  add(items, '6', 466, 118, 4); add(items, '2', 493, 126, 4);
  add(items, '4', 519, 126, 4); add(items, '4', 540, 126, 4);
  add(items, '8', 566, 118, 4);
  add(items, 'TỔNG PHƯƠNG TIỆN THAM GIA SẢN XUẤT', 164, 255, 140);
  return { pageNumber: 1, width: 792, height: 612, items };
}

(function testCraneAndHandlerMapping() {
  const demands = context.KTPT_importSourceDemands_({
    craneShore: '2GW+1LB+QC', tractor: '6', emptyHandler: '2', fullHandler: '4', rtg: '4', forklift: '8'
  });
  const byAlias = Object.fromEntries(demands.map(item => [item.alias, item.demand]));
  assert.strictEqual(byAlias.MOBILE_CRANE, 3, 'GW and LB must be summed into mobile shore cranes');
  assert.strictEqual(byAlias.QC_CRANE, 1);
  assert.strictEqual(byAlias.CONTAINER_HANDLER, 6, 'empty and full handlers must be summed');
  assert.strictEqual(byAlias.TRACTOR, 6);
  assert.strictEqual(byAlias.RTG, 4);
  assert.strictEqual(byAlias.FORKLIFT, 8);
})();

(function testShiftDefaultsRemainAvailableWhenVesselWindowDoesNotOverlap() {
  const shift = { caKh: 'DEM', ngayCa: new Date('2026-08-10T00:00:00') };
  const window = context.KTPT_importSourceShiftWindow_(
    shift,
    new Date('2026-08-09T08:00:00'),
    new Date('2026-08-10T06:00:00')
  );
  assert.strictEqual(window.needsReview, true);
  assert.strictEqual(window.start.getHours(), 18);
  assert.strictEqual(window.start.getDate(), 10);
  assert.strictEqual(window.end.getHours(), 6);
  assert.strictEqual(window.end.getDate(), 11);
})();

(function testPdfPlanPreviewAndBlankProduction() {
  rows.KH_Tau = [];
  const raw = context.KTPT_importSourceFromPdfPages_([makePdfPage()]);
  assert.strictEqual(raw.length, 1);
  assert.strictEqual(raw[0].vessel, 'VIMC PIONEER');
  assert.strictEqual(raw[0].cargo, 'CONT');
  assert.strictEqual(raw[0].pier, 'K12A');
  assert.strictEqual(raw[0].pa, 'TÀU/BÃI');
  assert.strictEqual(raw[0].arrival, '5H-11/8');
  assert.strictEqual(raw[0].departure, '23H30-11/8');
  assert.strictEqual(normalizeText(raw[0].note), '3h cap');
  const result = context.KTPT_importSourceNormalizeRows_(raw);
  assert.strictEqual(result.plans.length, 1);
  const plan = result.plans[0];
  assert.strictEqual(plan.SL_XD, '', 'source production plan has no SL_XD');
  assert.strictEqual(plan.Ca_KH, 'NGAY');
  assert.strictEqual(plan.matchStatus, 'TAO_MOI');
  assert.strictEqual(plan.TG_CC.getHours(), 3, 'PDF note 3H Cap must supply TG_CC');
  assert.strictEqual(plan.TG_BD.getHours(), 6, 'planned work is clipped to the current day-shift start');
  assert.strictEqual(plan.Du_Kien_Lam_Nguon, '5H-11/8');
  const demandMap = Object.fromEntries(plan.demands.map(item => [normalizeText(item.Nhom_PT), item.Nhu_Cau_Khai_Thac]));
  assert.strictEqual(demandMap['can cau bo di dong'], 2);
  assert.strictEqual(demandMap['can cau gantry'], 1);
  assert.strictEqual(demandMap['xe nang container'], 6);
})();

(function testPdfWithoutArrivalNoteRemainsActionable() {
  rows.KH_Tau = [];
  const page = makePdfPage();
  page.items = page.items.filter(item => Number(item.x) !== 350);
  const raw = context.KTPT_importSourceFromPdfPages_([page]);
  assert.strictEqual(raw[0].note, '');
  const result = context.KTPT_importSourceNormalizeRows_(raw);
  assert.strictEqual(result.plans.length, 1, 'PDF vessel row must not disappear when TG_CC is absent');
  assert.strictEqual(result.plans[0].matchStatus, 'TAO_MOI');
  assert.strictEqual(result.plans[0].canOpen, true, 'user must be able to open the modal and supply TG_CC');
  assert.ok(result.plans[0].TG_CC && !isNaN(result.plans[0].TG_CC.getTime()), 'PDF must also use D kien lam as provisional TG_CC');
  assert.strictEqual(result.plans[0].TG_CC_Tam_Tu_Du_Kien_Lam, true);
  assert.ok(result.plans[0].reviewFields.includes('TG_CC'), 'provisional PDF arrival must be highlighted for confirmation');
  const counts = context.KTPT_importSourcePlanStatusCounts_(result.plans);
  assert.strictEqual(counts.pendingPlans, 0);
  assert.strictEqual(counts.newPlans, 1);
})();

(function testSameNameAndArrivalDateContinuationRule() {
  rows.KH_Tau = [{
    Ma_CC: 'T2A-CT-260811-01', Ten_Tau: 'VIMC PIONEER',
    TG_CC: new Date('2026-08-11T15:00:00'), TG_RC: new Date('2026-08-12T23:30:00'), SL_XD: 1500
  }];
  let match = context.KTPT_importSourceMatch_(' vimc pioneer ', new Date('2026-08-11T05:00:00'));
  assert.strictEqual(match.status, 'TIEP_TUC');
  assert.strictEqual(match.Ma_CC, 'T2A-CT-260811-01');
  match = context.KTPT_importSourceMatch_('VIMC PIONEER', new Date('2026-08-12T05:00:00'));
  assert.strictEqual(match.status, 'TAO_MOI', 'same vessel with another arrival date is a new call');
  match = context.KTPT_importSourceMatch_('BD NAVIGATOR', new Date('2026-08-11T05:00:00'));
  assert.strictEqual(match.status, 'TAO_MOI', 'different vessel is new without considering the date');
})();

(function testDuplicateSameNameAndDateIsNotGuessed() {
  rows.KH_Tau = [1, 2].map(index => ({
    Ma_CC: 'T2A-CT-260811-0' + index, Ten_Tau: 'VIMC PIONEER', TG_CC: new Date('2026-08-11T0' + index + ':00:00')
  }));
  const match = context.KTPT_importSourceMatch_('VIMC PIONEER', new Date('2026-08-11T18:00:00'));
  assert.strictEqual(match.status, 'TRUNG_NHIEU');
})();

(function testExcelProductionPlanLayout() {
  rows.KH_Tau = [];
  const cells = {
    A2: 'KẾ HOẠCH SẢN XUẤT', A3: 'Ca đêm 10 tháng 08 năm 2026',
    A6: 'TÊN TÀU', B6: 'HÀNG', C6: 'CẦU', D6: 'PHƯƠNG ÁN', E6: 'MÁNG',
    F6: 'DKIẾN\nLÀM', G6: 'DKIẾN\nRỜI', H6: 'GHI CHÚ',
    J6: 'CẨU\nTÀU', K6: 'CẨU\nBỜ', L6: 'ĐẦU\nKÉO', M6: 'CHỤP\nRỖNG',
    N6: 'CHỤP\nHÀNG', O6: 'RTG', P6: 'XE NÂNG',
    A7: 'VIMC PIONEER', B7: 'CONT', C7: 'K12A', D7: 'TÀU/BÃI', E7: '2',
    F7: '5H-11/8', G7: '23H30-11/8', H7: '3H Cập', K7: '2GW', L7: '6', M7: '2', N7: '4', O7: '4', P7: '8',
    A18: 'TỔNG PHƯƠNG TIỆN THAM GIA SẢN XUẤT',
    A27: 'KẾ HOẠCH SẢN XUẤT', A28: 'Ca ngày 13 tháng 08 năm 2026',
    A31: 'TÊN TÀU', B31: 'HÀNG', C31: 'CẦU', D31: 'PHƯƠNG ÁN', E31: 'MÁNG',
    F31: 'DKIẾN\nLÀM', G31: 'DKIẾN\nRỜI', H31: 'GHI CHÚ', J31: 'CẨU\nTÀU',
    K31: 'CẨU\nBỜ', L31: 'ĐẦU\nKÉO', M31: 'CHỤP\nRỖNG', N31: 'CHỤP\nHÀNG', O31: 'RTG', P31: 'XE NÂNG',
    A32: 'KARISMA', B32: 'SẮT', C32: 'K12B', D32: 'XE,XL/TÀU', E32: '3',
    F32: '7H-13/8', G32: '15/8', P32: '5',
    A41: 'TỔNG PHƯƠNG TIỆN THAM GIA SẢN XUẤT'
  };
  const sourceRows = context.KTPT_importSourceFromXlsx_({ sheets: { 'KH 10-8': cells } });
  assert.strictEqual(sourceRows.length, 2, 'both shift sections in the real A1:V47 layout must be read');
  assert.strictEqual(sourceRows[0].vessel, 'VIMC PIONEER');
  assert.strictEqual(sourceRows[0].shift.caKh, 'DEM');
  assert.strictEqual(sourceRows[0].craneShore, '2GW');
  assert.strictEqual(normalizeText(sourceRows[0].note), '3h cap');
  assert.strictEqual(sourceRows[1].vessel, 'KARISMA');
  assert.strictEqual(sourceRows[1].shift.caKh, 'NGAY');
  assert.strictEqual(sourceRows[1].forklift, '5');
})();

(function testAppsScriptUnzipReceivesZipContentType() {
  let receivedContentType = '';
  function part(name, xml) {
    return { getName() { return name; }, getDataAsString() { return xml; } };
  }
  context.Utilities = {
    base64Decode() { return [0x50, 0x4b, 0x03, 0x04]; },
    newBlob(bytes, contentType, name) {
      receivedContentType = contentType;
      return { bytes, contentType, name };
    },
    unzip(blob) {
      assert.strictEqual(blob.contentType, 'application/zip', 'Apps Script Utilities.unzip rejects the XLSX MIME type');
      return [
        part('xl/workbook.xml', '<workbook xmlns:r="r"><sheets><sheet name="Sheet1" r:id="rId1"/></sheets></workbook>'),
        part('xl/_rels/workbook.xml.rels', '<Relationships><Relationship Id="rId1" Target="worksheets/sheet1.xml"/></Relationships>'),
        part('xl/worksheets/sheet1.xml', '<worksheet><sheetData><row r="1"><c r="A1" t="inlineStr"><is><t>OK</t></is></c></row></sheetData></worksheet>')
      ];
    }
  };
  const parsed = context.KTPT_importReadXlsx_({ fileName: '12.8.xlsx', base64: 'UEsDBA==' });
  assert.strictEqual(receivedContentType, 'application/zip');
  assert.strictEqual(parsed.sheets.Sheet1.A1, 'OK');
})();

(function testApprovedSourceTimeMappingAndReplacementNote() {
  rows.KH_Tau = [];
  const shift = { caKh: 'NGAY', ngayCa: new Date(2026, 7, 13) };
  const result = context.KTPT_importSourceNormalizeRows_([{
    source: '12.8.xlsx!7', shift,
    vessel: 'KARISMA', cargo: 'CONT', pier: 'K12B', pa: 'TÀU/BÃI',
    arrival: '7H-13/8', departure: '15/8', note: '3H Cập | Thay Punta',
    craneShore: '2GW', tractor: '4', emptyHandler: '', fullHandler: '', rtg: '', forklift: ''
  }]);
  assert.strictEqual(result.plans.length, 1);
  const plan = result.plans[0];
  assert.strictEqual(plan.TG_CC.getFullYear(), 2026);
  assert.strictEqual(plan.TG_CC.getMonth(), 7);
  assert.strictEqual(plan.TG_CC.getDate(), 13);
  assert.strictEqual(plan.TG_CC.getHours(), 3, '3H Cap supplies arrival, not D kien lam');
  assert.strictEqual(plan.TG_BD.getHours(), 7, 'D kien lam supplies allocation start');
  assert.strictEqual(plan.TG_RC.getDate(), 15);
  assert.strictEqual(plan.TG_RC.getHours(), 18, 'date-only departure keeps a visible suggested hour');
  assert.ok(plan.reviewFields.includes('TG_RC'), 'date-only departure must be highlighted for review');
  assert.ok(!plan.reviewFields.includes('TG_CC'), 'recognized arrival note does not need review');
  assert.ok(plan.Ghi_Chu.includes('Thay Punta'), 'replacement-vessel note must be preserved verbatim');
  assert.strictEqual(plan.matchStatus, 'TAO_MOI');
})();

(function testMissingArrivalNoteUsesPlannedStartProvisionallyAndWarns() {
  rows.KH_Tau = [];
  const result = context.KTPT_importSourceNormalizeRows_([{
    source: '12.8.xlsx!8', shift: { caKh: 'NGAY', ngayCa: new Date(2026, 7, 12) },
    vessel: 'GIA LINH 888', cargo: 'CONT', pier: 'K12A', pa: 'TÀU/BÃI',
    arrival: '7H-12/8', departure: '13/8', note: 'Thay VIMC PIONEER',
    craneShore: '', tractor: '2', emptyHandler: '', fullHandler: '', rtg: '', forklift: ''
  }]);
  const plan = result.plans[0];
  assert.ok(plan.TG_CC && !isNaN(plan.TG_CC.getTime()), 'D kien lam must provisionally supply TG_CC when the note has no arrival hour');
  assert.strictEqual(plan.TG_CC.getDate(), 12);
  assert.strictEqual(plan.TG_CC.getHours(), 7);
  assert.strictEqual(plan.TG_CC.getMinutes(), 0);
  assert.strictEqual(plan.TG_CC_Tam_Tu_Du_Kien_Lam, true);
  assert.ok(plan.reviewFields.includes('TG_CC'));
  assert.ok(plan.warnings.some(message => /D.*ki.*n l.*m/i.test(message)));
  assert.strictEqual(plan.canOpen, true, 'missing fields are completed in the existing modal workflow');
  const counts = context.KTPT_importSourcePlanStatusCounts_(result.plans);
  assert.strictEqual(counts.newPlans, 1, 'provisional TG_CC date is sufficient for the new/continued comparison');
  assert.strictEqual(counts.pendingPlans, 0);
})();

(function testNightShiftArrivalAfterMidnightUsesNextDate() {
  const parsed = context.KTPT_importSourceArrivalFromNote_('3H30 Cập', {
    caKh: 'DEM', ngayCa: new Date(2026, 7, 12)
  });
  assert.strictEqual(parsed.value.getDate(), 13);
  assert.strictEqual(parsed.value.getHours(), 3);
  assert.strictEqual(parsed.value.getMinutes(), 30);
})();

(function testContinuationLoadsStoredTauAndPreviousAllocationAndSkipsImportedPeriod() {
  rows.KH_Tau = [{
    Ma_CC: 'T2A-CT-260811-01', Ten_Tau: 'VIMC PIONEER', Loai_Hang_Hoa: 'Container',
    Cau_Cang: 'K12A', TG_CC: new Date('2026-08-11T03:00:00'),
    TG_RC: new Date('2026-08-13T18:00:00'), SL_XD: 1500, Don_Vi_SL: 'TEU'
  }];
  rows.Bo_Tri_PT = [{
    Ma_BT: 'BT-OLD-01', Ma_KH_Ca: 'KH-OLD', Ma_CC: 'T2A-CT-260811-01',
    Loai_Bo_Tri: 'TAU', Trang_Thai_Dong: 'HIEU_LUC', Ngay_Ca: new Date('2026-08-10'),
    Ca_KH: 'DEM', Nhom_PT: 'Xe Đầu kéo', Ma_PT: 'TB01,TB02',
    Nhu_Cau_Khai_Thac: 2, TG_BD: new Date('2026-08-10T18:00:00'), TG_KT: new Date('2026-08-11T06:00:00')
  }];
  const raw = [{
    source: '12.8.xlsx!7', shift: { caKh: 'NGAY', ngayCa: new Date(2026, 7, 11) },
    vessel: 'VIMC PIONEER', cargo: 'CONT', pier: 'K12A', pa: 'TÀU/BÃI',
    arrival: '7H-11/8', departure: '13/8', note: '3H Cập', tractor: '4'
  }];
  let result = context.KTPT_importSourceNormalizeRows_(raw);
  let plan = result.plans[0];
  assert.strictEqual(plan.matchStatus, 'TIEP_TUC');
  assert.strictEqual(plan.useStoredTau, true);
  assert.strictEqual(plan.SL_XD, 1500, 'continuation must reuse KH_Tau production');
  assert.strictEqual(plan.TG_CC.getHours(), 3, 'continuation must reuse KH_Tau arrival');
  assert.strictEqual(plan.previousAllocations[0].Ma_PT, 'TB01,TB02');
  assert.strictEqual(plan.demands[0].Nhu_Cau_Khai_Thac, 2, 'previous allocation replaces source demand for minimal editing');
  assert.ok(!plan.reviewFields.includes('TG_CC') && !plan.reviewFields.includes('TG_RC') && !plan.reviewFields.includes('SL_XD'));
  assert.strictEqual(context.KTPT_importSourcePlanStatusCounts_(result.plans).continuedPlans, 1);

  rows.Bo_Tri_PT.push({
    Ma_BT: 'BT-EXACT-01', Ma_CC: 'T2A-CT-260811-01', Loai_Bo_Tri: 'TAU',
    Trang_Thai_Dong: 'HIEU_LUC', Ngay_Ca: new Date('2026-08-11'), Ca_KH: 'NGAY',
    Nhom_PT: 'Xe Đầu kéo', Ma_PT: 'TB01,TB02', TG_BD: new Date('2026-08-11T06:00:00')
  });
  result = context.KTPT_importSourceNormalizeRows_(raw);
  plan = result.plans[0];
  assert.strictEqual(plan.alreadyImported, true);
  assert.strictEqual(plan.matchStatus, 'DA_NHAP');
  assert.strictEqual(plan.canOpen, false);
  const counts = context.KTPT_importSourcePlanStatusCounts_(result.plans);
  assert.strictEqual(counts.continuedPlans, 0, 'already imported period must not count as continuation');
  assert.strictEqual(counts.alreadyImportedPlans, 1);
  rows.Bo_Tri_PT = [];
})();

(function testDirectWriteIsDisabled() {
  assert.throws(() => context.KTPT_confirmImport('token'), /không ghi trực tiếp/i);
  const info = context.KTPT_getImportTemplateInfo();
  assert.strictEqual(info.directWrite, false);
  assert.deepStrictEqual(Array.from(info.acceptedExtensions), ['xlsx', 'pdf']);
  assert.strictEqual(info.version, 'KTPT_SOURCE_PLAN_V6_20260813');
})();

console.log('KTPT source plan Excel/PDF import tests: OK');

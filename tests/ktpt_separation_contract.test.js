const assert = require('assert');
const fs = require('fs');
const path = require('path');

const root = path.resolve(__dirname, '..');
const standaloneRoot = path.resolve(root, '..', 'KTPT_STANDALONE');
const standaloneFiles = [
  'KTPT_Config.js',
  'KTPT_DataSource.js',
  'KTPT_CodeGen.js',
  'KTPT_MasterDataService.js',
  'KTPT_PlanService.js',
  'KTPT_AllocationService.js',
  'KTPT_ImportService.js',
  'KTPT_VesselTimeService.js',
  'KTPT_ReportService.js',
  'KTPT_Plan.html',
  'KTPT_Report.html',
  'KTPT_MasterData.html',
  '_Utils.html'
];

standaloneFiles.forEach(fileName => {
  assert(fs.existsSync(path.join(standaloneRoot, fileName)), `App độc lập thiếu file: ${fileName}`);
  if (/^KTPT_.*\.(?:js|html)$/.test(fileName)) {
    assert(!fs.existsSync(path.join(root, fileName)), `QLBT_TBI không được còn file: ${fileName}`);
  }
});

const adaptedDataSource = fs.readFileSync(path.join(standaloneRoot, 'KTPT_DataSource.js'), 'utf8');
assert(adaptedDataSource.includes('KTPT_getStandaloneRuntimeConfig_()'), 'Nguồn dữ liệu độc lập phải lấy cấu hình riêng.');
assert(adaptedDataSource.includes('KTPT_isReferenceSheetName_(baseSheetName)'), 'Nguồn dữ liệu độc lập phải định tuyến sheet tham chiếu.');
assert(adaptedDataSource.includes('KTPT_assertWritableSheet_(baseSheetName)'), 'Luồng xóa phải chặn sheet tham chiếu.');

const rootClaspIgnore = fs.readFileSync(path.join(root, '.claspignore'), 'utf8');
assert(/^KTPT_\*\.js$/m.test(rootClaspIgnore), 'QLBT_TBI phải loại file máy chủ KTPT khỏi clasp push.');
assert(/^KTPT_\*\.html$/m.test(rootClaspIgnore), 'QLBT_TBI phải loại màn hình KTPT khỏi clasp push.');

const plan = fs.readFileSync(path.join(root, 'KTPT_APP_SEPARATION_20260830.md'), 'utf8');
[
  'KTPT_DATA_SPREADSHEET_ID',
  'KTPT_REFERENCE_SPREADSHEET_ID',
  'Không để hai app cùng ghi một sheet',
  '`KH_Tau`',
  '`Bo_Tri_PT`',
  '`DM_PT`',
  '`NK_SC`'
].forEach(text => assert(plan.includes(text), `Thiếu nguyên tắc tách: ${text}`));

const standaloneClasp = JSON.parse(fs.readFileSync(path.join(standaloneRoot, '.clasp.json'), 'utf8'));
const rootClasp = JSON.parse(fs.readFileSync(path.join(root, '.clasp.json'), 'utf8'));
assert.strictEqual(standaloneClasp.scriptId, '1DmE6-gYvKNvWLS7SoHjbOknl4Xgp4uDGM4cMuMUyAed2cg3moDlYpmq0');
assert.notStrictEqual(standaloneClasp.scriptId, rootClasp.scriptId, 'App KT_PT phải dùng Apps Script project riêng.');

[
  'KTPT_StandaloneConfig.js',
  'KTPT_StandaloneCore.js',
  'KTPT_StandaloneAuth.js',
  'KTPT_StandaloneSetup.js',
  'KTPT_Index.html',
  'appsscript.json'
].forEach(fileName => assert(fs.existsSync(path.join(standaloneRoot, fileName)), `Thiếu lớp chạy độc lập: ${fileName}`));

console.log('ktpt_separation_contract.test.js: OK');

const assert = require('assert');
const fs = require('fs');
const vm = require('vm');

const code = fs.readFileSync('Code.js', 'utf8');
const marker = '// ====================================================================\n// TỐI ƯU HÓA:';
const environmentSource = code.slice(0, code.indexOf(marker));

const PROD_SHEET = '1JaVQvyMH1NJLxsiGpbKW8cl3cUyP-3A5AVMi7DiPjuo';
const PROD_SCRIPT = '1UWvzB1ERrP0CR_FKt9j0zjdyXS2fDCYsfkYsdrY0-JPmee1QvLC-wPcN';
const TEST_SHEET = '1Tv4urk2GP0FjIxZiWG82j91Y7d_zCFP5qjC_XsvyLIc';
const TEST_SCRIPT = '1OXQmayE_gHNBU58s5gdWT6WzHGuYtxT8D0kSqSwKOaeB0t4apPPmnZ3w';

function evaluate(properties, currentScriptId) {
  const context = {
    PropertiesService: {
      getScriptProperties: () => ({
        getProperty: key => Object.prototype.hasOwnProperty.call(properties, key) ? properties[key] : null
      })
    },
    ScriptApp: { getScriptId: () => currentScriptId }
  };
  vm.createContext(context);
  vm.runInContext(environmentSource, context);
  return context;
}

function props(environment, spreadsheetId, scriptId) {
  return {
    QLBT_ENVIRONMENT: environment,
    QLBT_DATA_SPREADSHEET_ID: spreadsheetId,
    QLBT_EXPECTED_SCRIPT_ID: scriptId
  };
}

{
  const env = evaluate(props('TEST', TEST_SHEET, TEST_SCRIPT), TEST_SCRIPT);
  assert.strictEqual(env.getQlbtEnvironmentConfig_().environment, 'TEST');
  assert.strictEqual(env.getQlbtEnvironmentConfig_().spreadsheetId, TEST_SHEET);
  assert.deepStrictEqual(
    JSON.parse(JSON.stringify(env.getQlbtEnvironmentDiagnostic_())),
    { environment: 'TEST', configured: true, scriptMatched: true, productionIsolationPassed: true }
  );
}

{
  const recoveryScript = 'RECOVERY_SCRIPT_20260823';
  const recoverySheet = 'RECOVERY_SHEET_20260823';
  const env = evaluate(props('RECOVERY', recoverySheet, recoveryScript), recoveryScript);
  assert.strictEqual(env.getQlbtEnvironmentConfig_().environment, 'RECOVERY');
}

{
  const env = evaluate(props('PRODUCTION', PROD_SHEET, PROD_SCRIPT), PROD_SCRIPT);
  assert.strictEqual(env.getQlbtEnvironmentConfig_().environment, 'PRODUCTION');
  assert.strictEqual(env.getQlbtEnvironmentDiagnostic_().productionIsolationPassed, true);
}

assert.throws(() => evaluate({}, TEST_SCRIPT), /Môi trường chưa được cấu hình an toàn/);
assert.throws(
  () => evaluate(props('TEST', PROD_SHEET, TEST_SCRIPT), TEST_SCRIPT),
  /TEST\/RECOVERY không được phép dùng Spreadsheet hoặc Script ID của Production/
);
assert.throws(
  () => evaluate(props('TEST', TEST_SHEET, PROD_SCRIPT), PROD_SCRIPT),
  /TEST\/RECOVERY không được phép dùng Spreadsheet hoặc Script ID của Production/
);
assert.throws(
  () => evaluate(props('PRODUCTION', TEST_SHEET, PROD_SCRIPT), PROD_SCRIPT),
  /Cấu hình PRODUCTION không khớp/
);
assert.throws(
  () => evaluate(props('TEST', TEST_SHEET, TEST_SCRIPT), 'SCRIPT_KHAC'),
  /Script ID hiện tại không khớp/
);

assert.strictEqual(
  (code.match(new RegExp(PROD_SHEET, 'g')) || []).length,
  1,
  'Production Spreadsheet ID chỉ được xuất hiện một lần làm chốt an toàn, không được dùng làm ID vận hành.'
);
assert.ok(code.includes('const SPREADSHEET_ID = QLBT_ENVIRONMENT_CONFIG_.spreadsheetId;'));

const diagnostics = fs.readFileSync('System_Diagnostics.js', 'utf8');
assert.ok(diagnostics.includes('environment: environmentDiagnostic'));

console.log('environment_config_stage3b.test.js: OK');

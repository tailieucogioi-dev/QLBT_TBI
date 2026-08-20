const assert = require('assert');
const fs = require('fs');

const htmlFiles = fs.readdirSync('.').filter(name => name.endsWith('.html'));
const serverFiles = fs.readdirSync('.').filter(name => name.endsWith('.js'));
const serverSource = serverFiles.map(name => fs.readFileSync(name, 'utf8')).join('\n');

const calls = new Map();
htmlFiles.forEach(file => {
  const source = fs.readFileSync(file, 'utf8');
  for (const match of source.matchAll(/googleScriptRunPromise\(\s*['"]([A-Za-z_$][\w$]*)['"]/g)) {
    const name = match[1];
    if (name.startsWith('KTPT_')) continue;
    if (!calls.has(name)) calls.set(name, new Set());
    calls.get(name).add(file);
  }
});

assert.ok(calls.size >= 99, 'So API client ngoai KT_PT giam bat thuong; can ra soat lai bo quet hop dong.');
const missing = [];
calls.forEach((files, name) => {
  const definition = new RegExp('function\\s+' + name + '\\s*\\(');
  if (!definition.test(serverSource)) missing.push({ name, files: Array.from(files) });
});
assert.deepStrictEqual(missing, [], 'Client dang goi ham server khong ton tai: ' + JSON.stringify(missing));

function sourceFromFunction(name, length = 700) {
  const marker = 'function ' + name + '(';
  const index = serverSource.indexOf(marker);
  assert.ok(index >= 0, 'Khong tim thay ham ' + name);
  return serverSource.slice(index, index + length);
}

assert.ok(sourceFromFunction('diagnoseExportToLog').includes('requireAuthenticatedSession_([ROLE_MANAGER, ROLE_OPERATOR]);'));
assert.ok(!sourceFromFunction('diagnoseExportToLog').includes('spreadsheetId:'), 'API chan doan khong duoc tra Spreadsheet ID ra client.');
assert.ok(sourceFromFunction('generateNewMaHH').includes('requireManagerSession_();'));
assert.ok(sourceFromFunction('getAgeFactorConfig').includes('requireManagerSession_();'));
assert.ok(sourceFromFunction('getConversionThreshold').includes('requireManagerSession_();'));

const authSource = fs.readFileSync('Auth_Session.js', 'utf8');
assert.ok(authSource.includes('function getSessionConfig_()'), 'Cau hinh phien noi bo phai tach khoi API cong khai.');
assert.ok(authSource.includes('function getSessionConfig() {\n    requireManagerSession_();\n    return getSessionConfig_();'));
['isMaNvActive_', 'registerActiveSession_', 'updateLastActivity_', 'updateActiveSessionIdentity_'].forEach(name => {
  const start = authSource.indexOf('function ' + name + '(');
  assert.ok(start >= 0);
  const section = authSource.slice(start, start + 1200);
  assert.ok(!/\bgetSessionConfig\(\)/.test(section), name + ' dang goi nham API cong khai co guard trong luong noi bo.');
});
assert.ok(sourceFromFunction('updateLastActivity').includes('requireAuthenticatedSession_([ROLE_MANAGER, ROLE_OPERATOR]);'));

const hostDirectCalls = [
  'checkSessionStatus', 'forceLogoutSession', 'getCurrentUserSession', 'loadView',
  'loginWithWarmView', 'logout', 'recordLoginAuditEvent', 'setTempViewParams', 'updateLastActivity'
];
hostDirectCalls.forEach(name => {
  assert.ok(new RegExp('function\\s+' + name + '\\s*\\(').test(serverSource), 'Shell goi thieu ham server ' + name);
});

console.log('release_readiness_stage7.test.js: OK (' + calls.size + ' API ngoai KT_PT)');

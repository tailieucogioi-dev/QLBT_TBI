const assert = require('assert');
const fs = require('fs');
const path = require('path');

const root = path.resolve(__dirname, '..');
const standaloneRoot = path.resolve(root, '..', 'KTPT_STANDALONE');
const read = file => fs.readFileSync(path.join(root, file), 'utf8');
const readStandalone = file => fs.readFileSync(path.join(standaloneRoot, file), 'utf8');

const webApp = read('WebAppUI.html');
const auth = read('Auth_Session.js');
const dashboard = read('Dashboard.html');
const dashboardService = read('Dashboard_Service.js');
const code = read('Code.js');
const ignore = read('.claspignore');
const recovery = read('dr/recovery-bootstrap/DR_RecoveryBootstrap.gs');
const setup = readStandalone('KTPT_StandaloneSetup.js');
const config = readStandalone('KTPT_StandaloneConfig.js');

assert(!webApp.includes('data-toggle-menu="ktptMenu"'), 'QLBT_TBI không được còn menu KT_PT.');
assert(!webApp.includes('data-view-name="KTPT_'), 'QLBT_TBI không được còn màn hình KT_PT.');
assert(!auth.includes("'KTPT_Plan'"), 'QLBT_TBI không được còn quyền view KT_PT.');
const rpcBlock = (auth.match(/const AUTHENTICATED_RPC_METHODS = Object\.freeze\(\[([\s\S]*?)\]\);/) || [])[1] || '';
assert(!rpcBlock.match(/'KTPT_[A-Za-z0-9_]+'/), 'QLBT_TBI không được còn RPC KT_PT.');
assert(auth.includes('cleanupKtptTriggersAfterCutover_();'), 'QLBT_TBI phải dọn trigger KTPT cũ khi app được mở sau cutover.');
assert(auth.includes("ScriptApp.deleteTrigger(trigger)"), 'Dọn trigger KTPT phải xóa trigger đã cài của tài khoản deployment.');
assert(!dashboard.includes('cardActiveVessels'), 'Dashboard QLBT_TBI không được còn thẻ tàu.');
assert(!dashboardService.includes('SHEET_NAMES.KH_TAU'), 'Dashboard QLBT_TBI không được đọc KH_Tau.');
assert(!code.includes("KH_TAU: 'KH_Tau'"), 'QLBT_TBI không còn khai báo sheet sở hữu của KT_PT.');
assert(!code.includes("BO_TRI_PT: 'Bo_Tri_PT'"), 'QLBT_TBI không còn khai báo sheet bố trí của KT_PT.');
assert(!recovery.includes('KTPT_scanPendingConfirmations'), 'Recovery QLBT_TBI không được cài trigger KT_PT.');
assert(/^KTPT_\*\.js$/m.test(ignore) && /^KTPT_\*\.html$/m.test(ignore), 'clasp QLBT_TBI phải loại các file KTPT.');
assert(!fs.readdirSync(root).some(fileName => /^KTPT_.*\.(?:js|html)$/.test(fileName)), 'Thư mục QLBT_TBI không được còn mã nguồn KTPT.');

assert(config.includes("dataSpreadsheetId: '1-sXqO3iKStzo69ZXIjQib9VTodawIg6zVd62UQgcL1A'"));
assert(config.includes("referenceSpreadsheetId: '1JaVQvyMH1NJLxsiGpbKW8cl3cUyP-3A5AVMi7DiPjuo'"));
assert(config.includes("expectedScriptId: '1DmE6-gYvKNvWLS7SoHjbOknl4Xgp4uDGM4cMuMUyAed2cg3moDlYpmq0'"));
assert(setup.includes('sourceSheet.copyTo(target)'), 'Chuyển dữ liệu phải sao chép sheet sang file riêng.');
assert(setup.includes('if (target.getSheetByName(sheetName))'), 'Chuyển dữ liệu không được ghi đè sheet đã có.');
assert(setup.includes('KTPT_setupFoundationSheets()'), 'Sau chuyển dữ liệu phải kiểm tra sheet nền.');

console.log('ktpt_cutover_contract.test.js: OK');

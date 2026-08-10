const assert = require('assert');
const fs = require('fs');
const vm = require('vm');

const context = { console: console };
vm.createContext(context);
[
  'KTPT_PlanService.js',
  'KTPT_AllocationService.js'
].forEach(function(file) {
  vm.runInContext(fs.readFileSync(file, 'utf8'), context, { filename: file });
});

const requiredServerFunctions = [
  'KTPT_getPlanInitData',
  'KTPT_getPlanManagementData',
  'KTPT_updateTauPlan',
  'KTPT_updateBoTriPlan',
  'KTPT_adjustAllocation',
  'KTPT_cancelBoTriPlan'
];

requiredServerFunctions.forEach(function(name) {
  assert.strictEqual(typeof context[name], 'function', 'Thieu ham server global: ' + name);
});

const planHtml = fs.readFileSync('KTPT_Plan.html', 'utf8');
requiredServerFunctions.forEach(function(name) {
  assert.ok(planHtml.indexOf(name) !== -1 || name === 'KTPT_getPlanInitData', 'Client/chuc nang chua tham chieu: ' + name);
});

const claspIgnore = fs.readFileSync('.claspignore', 'utf8');
assert.ok(/tests\/\*\*/.test(claspIgnore), 'Thu muc tests chua duoc loai khoi clasp push.');

console.log('KTPT client-server contract tests: OK');

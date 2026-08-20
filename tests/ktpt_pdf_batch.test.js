const assert = require('assert');
const fs = require('fs');
const vm = require('vm');

function normalizeText(value) {
  return String(value || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D').trim().toLowerCase();
}

let input = '';
process.stdin.setEncoding('utf8');
process.stdin.on('data', chunk => { input += chunk; });
process.stdin.on('end', () => {
  const files = JSON.parse(input);
  const context = {
    console,
    parseDateSafe(value) { return value instanceof Date ? new Date(value.getTime()) : new Date(value); },
    KTPT_normalizeText_: normalizeText,
    SHEET_NAMES: { KH_TAU: 'KH_Tau' },
    KTPT_getCachedRowsSafe_() { return []; },
    KTPT_toClientValue_(value) { return value; }
  };
  vm.createContext(context);
  vm.runInContext(fs.readFileSync('KTPT_ImportService.js', 'utf8'), context);
  const expected = {
    'KH_01-8-2026.pdf': 10,
    'KH_03-8-2026.pdf': 8,
    'KH_04-8-2026.pdf': 10,
    'KH_09-8-2026.pdf': 6,
    'KH_10-8-2026.pdf': 10
  };
  files.forEach(file => {
    const rows = context.KTPT_importSourceFromPdfPages_(file.pages);
    assert.strictEqual(rows.length, expected[file.name], file.name + ' parsed vessel-row count');
    assert.ok(rows.every(row => row.shift && row.shift.caKh), file.name + ' must identify both shift headers');
    if (file.name === 'KH_04-8-2026.pdf') {
      const navigator = rows.find(row => row.vessel === 'F.NAVIGATOR');
      assert.ok(navigator, 'KH_04 must contain F.NAVIGATOR');
      assert.strictEqual(navigator.cargo, 'CONT');
      assert.strictEqual(navigator.pier, 'K12B');
      assert.strictEqual(navigator.pa, 'TÀU/BÃI');
      assert.strictEqual(navigator.arrival, '4H30-5/8');
      assert.strictEqual(navigator.departure, '17H-5/8');
      assert.strictEqual(navigator.craneShore, '2GW+QC');
      assert.strictEqual(navigator.tractor, '9');
      assert.strictEqual(navigator.emptyHandler, '2');
      assert.strictEqual(navigator.fullHandler, '3');
      assert.strictEqual(navigator.rtg, '4');
    }
  });
  console.log('KTPT five actual PDF files: OK');
});

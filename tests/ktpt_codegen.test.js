const assert = require('assert');
const fs = require('fs');
const vm = require('vm');

const storedRows = [
  { Ma_BT: 'BT-TA-260810-001', Ma_KH_Ca: 'KH-TA-260810-D-001' }
];
const context = {
  console: console,
  SHEET_NAMES: { BO_TRI_PT: 'Bo_Tri_PT', DM_LOAI_BO_TRI: 'DM_Loai_Bo_Tri' },
  KTPT_LOAI_BO_TRI: { TAU: 'TAU', BAI: 'BAI', KHAC: 'KHAC' },
  parseDateSafe: function(value) { return new Date(value); },
  KTPT_normalizeText_: function(value) { return String(value || '').trim().toLowerCase(); },
  KTPT_getCachedRowsSafe_: function(sheetName) { return sheetName === 'Bo_Tri_PT' ? storedRows : []; }
};
vm.createContext(context);
vm.runInContext(fs.readFileSync('KTPT_CodeGen.js', 'utf8'), context);

(function testPlanningPeriodCode() {
  const id = context.KTPT_generateMaKHC({ Loai_Bo_Tri: 'TAU', Ngay_Ca: '2026-08-10', Ca_KH: 'DEM' });
  assert.strictEqual(id, 'KH-TA-260810-D-002');
})();

(function testUniqueAllocationCodesWithinOneSave() {
  const rows = [
    { Ma_BT: 'BT-TA-260810-002', Loai_Bo_Tri: 'TAU', Ngay_Ca: '2026-08-10' },
    { Ma_BT: 'BT-TA-260810-002', Loai_Bo_Tri: 'TAU', Ngay_Ca: '2026-08-10' },
    { Ma_BT: '', Loai_Bo_Tri: 'TAU', Ngay_Ca: '2026-08-10' }
  ];
  context.KTPT_assignUniqueMaBTs(rows);
  assert.deepStrictEqual(Array.from(rows, function(row) { return row.Ma_BT; }), [
    'BT-TA-260810-002',
    'BT-TA-260810-003',
    'BT-TA-260810-004'
  ]);
})();

console.log('KTPT code generation tests: OK');

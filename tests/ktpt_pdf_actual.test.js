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
  const pages = JSON.parse(input);
  const data = {
    DM_Loai_Hang_Hoa: [
      { Loai_Hang_Hoa: 'Container', Don_Vi_SL_Mac_Dinh: 'TEU' },
      { Loai_Hang_Hoa: 'Sắt thép', Don_Vi_SL_Mac_Dinh: 'TAN' }
    ],
    DM_Cau_Cang: ['K12', 'K12A', 'K12B', 'K12C', 'T2'].map(Cau_Cang => ({ Cau_Cang })),
    DM_Nhom_PT_KT: [
      'Cần cẩu bờ di động', 'Cần cẩu RTG', 'Cần cẩu Gantry', 'Xe Đầu kéo', 'Xe nâng container', 'Xe nâng'
    ].map(Nhom_PT => ({ Nhom_PT })),
    KH_Tau: [], Bo_Tri_PT: []
  };
  const context = {
    console,
    parseDateSafe(value) { return value ? (value instanceof Date ? new Date(value.getTime()) : new Date(value)) : new Date(NaN); },
    KTPT_normalizeText_: normalizeText,
    SHEET_NAMES: {
      DM_LOAI_HANG_HOA: 'DM_Loai_Hang_Hoa', DM_CAU_CANG: 'DM_Cau_Cang',
      DM_NHOM_PT_KT: 'DM_Nhom_PT_KT', KH_TAU: 'KH_Tau', BO_TRI_PT: 'Bo_Tri_PT'
    },
    KTPT_getCachedRowsSafe_(sheet) { return data[sheet] || []; },
    KTPT_toClientValue_(value) { return value; }
  };
  vm.createContext(context);
  vm.runInContext(fs.readFileSync('KTPT_ImportService.js', 'utf8'), context);
  const raw = context.KTPT_importSourceFromPdfPages_(pages);
  assert.strictEqual(raw.length, 10, 'KH_10-8-2026.pdf should expose 4 night rows and 6 day rows');
  const rawPioneer = raw.find(row => row.vessel === 'VIMC PIONEER' && row.shift && row.shift.caKh === 'NGAY');
  assert.ok(rawPioneer, 'Missing raw VIMC PIONEER day-shift row');
  assert.strictEqual(rawPioneer.cargo, 'CONT');
  assert.strictEqual(rawPioneer.pier, 'K12A');
  assert.strictEqual(rawPioneer.pa, 'TÀU/BÃI');
  assert.strictEqual(rawPioneer.arrival, '5H-11/8');
  assert.strictEqual(rawPioneer.departure, '23H30-11/8');
  const normalized = context.KTPT_importSourceNormalizeRows_(raw);
  const pioneer = normalized.plans.find(row => row.Ten_Tau === 'VIMC PIONEER' && row.Ca_KH === 'NGAY');
  assert.ok(pioneer, 'Missing VIMC PIONEER day-shift row');
  assert.strictEqual(pioneer.SL_XD, '');
  assert.strictEqual(pioneer.canOpen, true, 'PDF row missing TG_CC must still open the plan modal');
  if (!pioneer.TG_CC) assert.strictEqual(pioneer.matchStatus, 'CHUA_XAC_DINH');
  const counts = context.KTPT_importSourcePlanStatusCounts_(normalized.plans);
  assert.strictEqual(counts.newPlans + counts.continuedPlans + counts.pendingPlans, normalized.plans.length, 'every PDF plan must appear in a plan card');
  const demands = Object.fromEntries(pioneer.demands.map(row => [normalizeText(row.Nhom_PT), row.Nhu_Cau_Khai_Thac]));
  assert.strictEqual(demands['can cau bo di dong'], 2);
  assert.strictEqual(demands['xe dau keo'], 6);
  assert.strictEqual(demands['xe nang container'], 6);
  assert.strictEqual(demands['can cau rtg'], 4);
  console.log('KTPT actual PDF source test: OK');
});

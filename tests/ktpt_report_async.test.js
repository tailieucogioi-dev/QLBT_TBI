const assert = require('assert');
const fs = require('fs');
const vm = require('vm');

(async function() {
  const html = fs.readFileSync('KTPT_Report.html', 'utf8');
  const timeoutMatches = Array.from(html.matchAll(/function reportServerCall\(name,payload,timeoutMs\)\{[^\r\n]+\}/g));
  const timeoutSource = timeoutMatches.length ? timeoutMatches[timeoutMatches.length - 1][0] : '';
  assert.ok(timeoutSource, 'Không trích được helper timeout của báo cáo.');

  let serverMode = 'success';
  const context = {
    Promise,
    setTimeout,
    clearTimeout,
    window: {
      googleScriptRunPromise() {
        if (serverMode === 'success') return Promise.resolve({ success: true });
        return new Promise(() => {});
      }
    }
  };
  vm.createContext(context);
  vm.runInContext(timeoutSource, context);
  assert.deepStrictEqual(await context.reportServerCall('OK', {}, 50), { success: true });
  serverMode = 'hang';
  await assert.rejects(context.reportServerCall('HANG', {}, 15), /phản hồi quá lâu/i);

  const filterSource = (html.match(/function reportFilterKeys\(type\)\{[^\r\n]+\}/) || [])[0];
  const syncSource = (html.match(/function syncRunState\(\)\{[^\r\n]+\}/) || [])[0];
  const loadMatches = Array.from(html.matchAll(/function loadRangeVessels\(\)\{[^\r\n]+\}/g));
  const loadSource = loadMatches.length ? loadMatches[loadMatches.length - 1][0] : '';
  assert.ok(filterSource && syncSource && loadSource, 'Không trích được luồng tải tàu.');
  let calls = 0;
  const fields = {
    ktptReportFrom: { value: '2026-08-12' },
    ktptReportTo: { value: '2026-08-12' },
    ktptReportRun: { disabled: false },
    ktptReportVessel: { disabled: false, innerHTML: '' }
  };
  Object.assign(context, {
    state: { activeType: 'PT_KHONG_BO_TRI', vesselRequest: 0, vesselsLoading: false, master: { vessels: [] } },
    byId(id) { return fields[id]; },
    fieldValue(id) { return fields[id].value; },
    localDate() { return '2026-08-12'; },
    populateVessels() { fields.ktptReportVessel.disabled = false; },
    syncMultiPicker() {},
    showMessage() {},
    reportServerCall() { calls += 1; return Promise.resolve({ success: true, masterData: { vessels: ['TÀU A'] } }); }
  });
  vm.runInContext(filterSource + '\n' + syncSource + '\n' + loadSource, context);
  context.loadRangeVessels();
  assert.strictEqual(calls, 0, 'BC3 không được tải danh sách tàu.');
  context.state.activeType = 'DAP_UNG_KHAI_THAC';
  context.loadRangeVessels();
  assert.strictEqual(calls, 1);
  assert.strictEqual(context.state.vesselsLoading, true);
  await new Promise(resolve => setTimeout(resolve, 0));
  assert.strictEqual(context.state.vesselsLoading, false);
  assert.strictEqual(fields.ktptReportRun.disabled, false);
  console.log('KTPT report async/loading tests: OK');
})().catch(error => {
  console.error(error);
  process.exitCode = 1;
});

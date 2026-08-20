const assert = require('assert');
const fs = require('fs');
const path = require('path');

const source = fs.readFileSync(path.resolve(__dirname, '..', 'WebAppUI.html'), 'utf8');

function between(startText, endText) {
  const start = source.indexOf(startText);
  const end = source.indexOf(endText, start + startText.length);
  assert.ok(start >= 0 && end > start, `cannot find block ${startText}`);
  return source.slice(start, end);
}

const loginBlock = between('function handleLogin()', 'function handleForceLogin');
const forceLoginBlock = between('function handleForceLogin', 'function handleLogout');
const prefetchBlock = between('function prefetchViewsInBackground()', 'function prewarmManageRepairDataInBackground');

// Trạng thái chờ chỉ nằm trên nút; vùng message dành cho lỗi/xung đột phiên.
assert.match(source, /#loginMessage:empty\s*\{\s*display:\s*none;/);
assert.match(loginBlock, /setLoginPending\(true, 'Đang đăng nhập\.\.\.'\)/);
assert.match(loginBlock, /loginMessageDiv\.replaceChildren\(\)/);
assert.doesNotMatch(loginBlock, /loginMessageDiv\.innerHTML\s*=\s*['"`][\s\S]*Đang đăng nhập/);
assert.doesNotMatch(loginBlock, /loginMessageDiv\.className\s*=\s*'message info'/);
assert.match(forceLoginBlock, /loginMessageDiv\.replaceChildren\(\)/);
assert.doesNotMatch(forceLoginBlock, /Đang buộc đăng xuất phiên cũ/);

// Giai đoạn 4: không bắn nhiều request nền cạnh tranh với màn hình đầu tiên.
assert.match(source, /const ENABLE_BACKGROUND_DATA_PREWARM = false;/);
assert.match(source, /window\.requestIdleCallback/);
assert.match(prefetchBlock, /const workerCount = 1;/);
assert.match(prefetchBlock, /document\.hidden \|\| isViewLoading \|\| globalHydrationPromise/);

const managerListEnd = prefetchBlock.indexOf('];\n            let idx = 0;');
const managerListStart = prefetchBlock.lastIndexOf(': [', managerListEnd);
assert.ok(managerListStart >= 0 && managerListEnd > managerListStart, 'manager prefetch list not found');
const managerListSource = prefetchBlock.slice(managerListStart + 3, managerListEnd);
const managerViews = [...managerListSource.matchAll(/'([A-Za-z][A-Za-z0-9_]*)'/g)].map(match => match[1]);
assert.ok(managerViews.length <= 8, `manager prefetch still too broad: ${managerViews.length} views`);

// Chỉ hydrate full một lần sau khi view đầu tiên sẵn sàng; không gọi lite rồi full liên tiếp.
assert.doesNotMatch(source, /initGlobalData\(false, 'lite'\)\s*\.then\(\(\) => hydrateGlobalDataInBackground\(\)\)/);
assert.ok((source.match(/scheduleGlobalHydrationAfterFirstView\(\);/g) || []).length >= 2,
  'both cached and server-loaded first view must schedule hydration');

console.log('performance_stage4.test.js: OK');

// 线上或本机：同一隔离上下文先冷启动，再回访；不改变服务器、响应内容或产品缓存策略。
// 在仓库根目录串行运行，生产地址须显式 ALLOW_PRODUCTION=1：
// $env:NODE_PATH='D:\CodexData\tools\shanzhong-playwright\node_modules'; $env:VIEW='mobile375'; $env:ALLOW_PRODUCTION='1'; node v2/test/run_online_loading_probe.js https://yunqi-shanzhong-v2.vercel.app/
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const { chromium } = require(require.resolve('playwright', { paths: [path.join(__dirname, '../../test')] }));

const base = new URL(process.argv[2] || 'http://127.0.0.1:18943/');
const isLocal = base.protocol === 'http:' && ['127.0.0.1', 'localhost'].includes(base.hostname);
const isProduction = process.env.ALLOW_PRODUCTION === '1' && base.origin === 'https://yunqi-shanzhong-v2.vercel.app';
assert((isLocal || isProduction) && base.pathname === '/' && !base.search && !base.hash && !base.username && !base.password,
  '仅允许本机或显式允许的 v2 生产站根地址');
const views = { desktop: [1280, 800], mobile375: [375, 667] };
const view = process.env.VIEW || 'desktop';
assert(views[view], 'VIEW 仅支持 desktop 或 mobile375');
const [width, height] = views[view], mobile = view === 'mobile375';
const out = path.join(__dirname, '../../shots');
fs.mkdirSync(out, { recursive: true });
const prefix = `online-loading-${Date.now()}-${view}-`;
const reportPath = path.join(out, prefix + 'report.json');
const report = {
  ok: false, base: base.origin, viewport: { view, width, height, mobile },
  network: { downloadMbps: 4, uploadMbps: 1.5, latencyMs: 150, source: 'Chromium CDP 模拟，吞吐为十进制字节每秒，非真实移动网络' },
  fixture: '同一全新非持久化 Chromium 上下文顺序运行冷启动与回访；均使用 ?dev&days=1&hour=10 隔离测试存档，回访保留同一上下文缓存和测试进度，不模拟真实用户资料。首次上下文缓存为空，不代表操作系统 DNS、连接或 CDN 全部冷缓存。',
  limitation: '每种状态仅一次采样，网络节流、客户端算力、浏览器缓存与截图会影响结果；模拟移动端不代表实体手机。bootReadyMs 为脚本初始化完成时刻，interactiveReadyMs 包含自动填写昵称、选角和关闭提示所用时间，movementConfirmedMs 还包含真实输入和等待；不可把它们直接等同纯网络下载时间、用户等待或线上首屏承诺。资源计量取 CDP/Resource Timing；浏览器缓存与网络响应语义可能使数值为零或不完整，CDP ExtraInfo 事件可能乱序、重定向可能复用标识。',
  visits: {}, errors: []
};
console.log('REPORT', reportPath);

function safeUrl(value) {
  try {
    const u = new URL(value);
    // 不记录查询参数、认证信息或响应体，避免把与本测无关的内容写入报告。
    return { origin: u.origin, path: u.pathname };
  } catch { return { origin: '', path: '' }; }
}
function header(headers, name) {
  const item = Object.entries(headers || {}).find(([key]) => key.toLowerCase() === name.toLowerCase());
  return item ? String(item[1]) : null;
}
function sum(items, field) { return items.reduce((total, item) => total + (Number(item[field]) || 0), 0); }

(async () => {
  let browser, context, page, cdp, activeVisit = null;
  const requests = new Map();
  try {
    browser = await chromium.launch();
    context = await browser.newContext({ viewport: { width, height }, isMobile: mobile, hasTouch: mobile });
    await context.addInitScript(() => {
      performance.setResourceTimingBufferSize(3000);
      const monitor = window.__loadingMeasurement = { marks: {}, inputs: [], active: true };
      for (const type of ['pointerdown', 'keydown']) document.addEventListener(type, event => {
        if (!monitor.active) return;
        monitor.inputs.push({ type, trusted: event.isTrusted, target: event.target && event.target.tagName,
          pointerType: event.pointerType || null, key: event.key || null, t: performance.now() });
      }, true);
      const visible = element => !!element && !element.classList.contains('hidden') && element.getClientRects().length > 0;
      const sample = () => {
        if (!monitor.active) return;
        const now = performance.now();
        if (monitor.marks.loginVisibleMs === undefined && visible(document.getElementById('login'))) monitor.marks.loginVisibleMs = now;
        if (monitor.marks.bootReadyMs === undefined && window.__booted) monitor.marks.bootReadyMs = now;
        if (monitor.marks.worldReadyMs === undefined && window.Game && Game.started && window.__world && __world.hero) monitor.marks.worldReadyMs = now;
        requestAnimationFrame(sample);
      };
      requestAnimationFrame(sample);
    });
    page = await context.newPage();
    page.setDefaultTimeout(30000);
    page.on('console', message => { if (message.type() === 'error' && activeVisit) activeVisit.errors.push('console: ' + message.text()); });
    page.on('pageerror', error => { if (activeVisit) activeVisit.errors.push('pageerror: ' + String(error)); });
    cdp = await context.newCDPSession(page);
    await cdp.send('Network.enable', { maxTotalBufferSize: 0, maxResourceBufferSize: 0 });
    await cdp.send('Network.setCacheDisabled', { cacheDisabled: false });
    await cdp.send('Network.emulateNetworkConditions', {
      offline: false, latency: 150, downloadThroughput: 500000, uploadThroughput: 187500, connectionType: 'cellular4g'
    });
    cdp.on('Network.requestWillBeSent', e => {
      if (!activeVisit) return;
      // Redirects reuse a CDP request id. Preserve each hop and associate later events with the latest one.
      const previous = requests.get(e.requestId);
      if (e.redirectResponse && previous) {
        previous.status = e.redirectResponse.status;
        previous.redirected = true;
        previous.contentEncoding = header(e.redirectResponse.headers, 'content-encoding');
        previous.cacheControl = header(e.redirectResponse.headers, 'cache-control');
      }
      const url = safeUrl(e.request.url);
      const entry = { ...url, method: e.request.method, resourceType: e.type || null,
        startedEpochMs: Number.isFinite(e.wallTime) ? e.wallTime * 1000 : null, status: null,
        statusFromExtraInfo: null, encodedDataLength: null, dataReceivedEncodedBytes: 0, dataReceivedDecodedBytes: 0,
        fromDiskCache: false, fromServiceWorker: false, servedFromCacheEvent: false, failed: null };
      activeVisit.requests.push(entry); requests.set(e.requestId, entry);
    });
    cdp.on('Network.requestServedFromCache', e => { const item = requests.get(e.requestId); if (item) item.servedFromCacheEvent = true; });
    cdp.on('Network.responseReceived', e => {
      const item = requests.get(e.requestId); if (!item) return;
      item.status = e.response.status;
      item.protocol = e.response.protocol || null;
      item.mimeType = e.response.mimeType || null;
      item.fromDiskCache = !!e.response.fromDiskCache;
      item.fromServiceWorker = !!e.response.fromServiceWorker;
      item.contentEncoding = header(e.response.headers, 'content-encoding');
      item.cacheControl = header(e.response.headers, 'cache-control');
      item.vary = header(e.response.headers, 'vary');
    });
    cdp.on('Network.responseReceivedExtraInfo', e => {
      const item = requests.get(e.requestId); if (!item) return;
      // May show 304 even when responseReceived reports a cached 200. CDP may deliver this event out of order.
      item.statusFromExtraInfo = e.statusCode;
      item.extraContentEncoding = header(e.headers, 'content-encoding');
      item.extraCacheControl = header(e.headers, 'cache-control');
    });
    cdp.on('Network.dataReceived', e => {
      const item = requests.get(e.requestId); if (!item) return;
      item.dataReceivedEncodedBytes += e.encodedDataLength || 0;
      item.dataReceivedDecodedBytes += e.dataLength || 0;
    });
    cdp.on('Network.loadingFinished', e => { const item = requests.get(e.requestId); if (item) item.encodedDataLength = e.encodedDataLength; });
    cdp.on('Network.loadingFailed', e => { const item = requests.get(e.requestId); if (item) item.failed = { errorText: e.errorText, canceled: !!e.canceled }; });

    const click = async selector => {
      const target = page.locator(selector).first();
      if (mobile) await target.tap(); else await target.click();
    };
    const measureVisit = async name => {
      const visit = report.visits[name] = { ok: false, requests: [], errors: [], screenshots: {} };
      activeVisit = visit;
      const url = new URL(base); url.search = '?dev&days=1&hour=10';
      await page.goto(url.href, { waitUntil: 'domcontentloaded', timeout: 120000 });
      await page.waitForFunction(() => window.__booted && window.Store && window.Game, null, { timeout: 120000 });
      const boot = await page.evaluate(() => ({
        namespace: Store.NS, formalKeys: Object.keys(localStorage).filter(k => k.startsWith('yq2_')),
        status: document.getElementById('loadStatus').textContent,
        assetErrors: window.__assetErrors || [], marks: { ...window.__loadingMeasurement.marks }
      }));
      visit.boot = boot;
      assert.equal(boot.namespace, 'yq2t_', '必须使用隔离测试命名空间');
      assert.deepEqual(boot.formalKeys, [], '不得创建或访问真实存档');
      assert.deepEqual(boot.assetErrors, [], '启动资源不得加载失败');
      const nickname = page.locator('#nick');
      if (!await nickname.inputValue()) await nickname.fill('山中客');
      await click('#enter');
      if (await page.locator('#lookPicker').isVisible()) {
        await click('[data-look-id="m_short"]'); await click('#lookConfirm');
      }
      await page.waitForFunction(() => window.__world && __world.hero && Game.started, null, { timeout: 60000 });
      if (await page.locator('#tripSkip').isVisible()) await click('#tripSkip');
      if (await page.locator('#coachOk').isVisible()) await click('#coachOk');
      await page.waitForFunction(() => !Game.ui.blocked(), null, { timeout: 30000 });
      visit.interactiveReadyMs = await page.evaluate(() => performance.now());
      const before = await page.evaluate(() => ({ x: __world.hero.x, y: __world.hero.y }));
      if (mobile) {
        const rect = await page.locator('#game canvas').boundingBox();
        assert(rect, '游戏画布未显示');
        const start = { x: rect.x + rect.width * .5, y: rect.y + rect.height * .70 };
        const end = { x: start.x, y: start.y - 60 };
        await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ id: 1, ...start }] });
        await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ id: 1, ...end }] });
        await page.waitForTimeout(500);
        await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
      } else {
        await page.keyboard.down('ArrowUp'); await page.waitForTimeout(500); await page.keyboard.up('ArrowUp');
      }
      const after = await page.evaluate(() => ({ x: __world.hero.x, y: __world.hero.y, at: performance.now(), inputs: window.__loadingMeasurement.inputs }));
      visit.movement = { before, after, distance: Math.hypot(after.x - before.x, after.y - before.y), input: mobile ? 'CDP touch drag' : 'keyboard ArrowUp' };
      assert(after.inputs.some(e => e.trusted && (mobile ? e.type === 'pointerdown' && e.target === 'CANVAS' && e.pointerType === 'touch' : e.type === 'keydown' && e.key === 'ArrowUp')),
        '未观察到达游戏的可信移动输入');
      assert(visit.movement.distance > 2, '真实输入后角色没有移动，无法证明可操作');
      visit.movementConfirmedMs = after.at;
      const screenshot = path.join(out, prefix + name + '-playable.png');
      await page.screenshot({ path: screenshot }); visit.screenshots.playable = screenshot;
      // Wait for late in-flight resources without promising network idle when streaming audio is active.
      try { await page.waitForLoadState('networkidle', { timeout: 6000 }); visit.networkIdleObserved = true; }
      catch { visit.networkIdleObserved = false; }
      visit.browserTiming = await page.evaluate(() => {
        const nav = performance.getEntriesByType('navigation')[0];
        const fields = e => ({ name: new URL(e.name).origin + new URL(e.name).pathname,
          initiatorType: e.initiatorType || 'navigation', startTime: e.startTime, duration: e.duration,
          transferSize: e.transferSize, encodedBodySize: e.encodedBodySize, decodedBodySize: e.decodedBodySize });
        return { navigation: nav ? fields(nav) : null, resources: performance.getEntriesByType('resource').map(fields),
          finalMarks: { ...window.__loadingMeasurement.marks }, timeOrigin: performance.timeOrigin };
      });
      const sameOrigin = visit.requests.filter(request => request.origin === base.origin);
      const bootReadyMs = visit.browserTiming.finalMarks.bootReadyMs;
      for (const request of sameOrigin) {
        request.startedAfterNavigationMs = request.startedEpochMs === null ? null : request.startedEpochMs - visit.browserTiming.timeOrigin;
        request.startedBeforeBootReady = Number.isFinite(bootReadyMs) && request.startedAfterNavigationMs !== null
          ? request.startedAfterNavigationMs <= bootReadyMs : null;
      }
      const beforeBoot = sameOrigin.filter(request => request.startedBeforeBootReady === true);
      const afterBoot = sameOrigin.filter(request => request.startedBeforeBootReady === false);
      visit.summary = {
        capturedRequestHops: visit.requests.length, sameOriginRequestHops: sameOrigin.length,
        requestHopsStartedBeforeBootReady: beforeBoot.length,
        requestHopsStartedAfterBootReady: afterBoot.length,
        bytesOfFinishedRequestsStartedBeforeBoot: sum(beforeBoot, 'encodedDataLength'),
        bytesOfFinishedRequestsStartedAfterBoot: sum(afterBoot, 'encodedDataLength'),
        // 上述是该组请求最终结束时的字节，不代表 boot 时已传完的字节数。
        requestsStartedBeforeBootWithoutFinishedBytes: beforeBoot.filter(r => r.encodedDataLength === null).length,
        requestsStartedAfterBootWithoutFinishedBytes: afterBoot.filter(r => r.encodedDataLength === null).length,
        statusesFromResponse: Object.fromEntries([...new Set(sameOrigin.map(r => String(r.status)))].map(k => [k, sameOrigin.filter(r => String(r.status) === k).length])),
        statusesFromExtraInfo: Object.fromEntries([...new Set(sameOrigin.map(r => String(r.statusFromExtraInfo)))].map(k => [k, sameOrigin.filter(r => String(r.statusFromExtraInfo) === k).length])),
        servedFromCacheEvent: sameOrigin.filter(r => r.servedFromCacheEvent).length,
        diskCache: sameOrigin.filter(r => r.fromDiskCache).length,
        serviceWorker: sameOrigin.filter(r => r.fromServiceWorker).length,
        failed: sameOrigin.filter(r => r.failed).length,
        finishedEncodedDataBytes: sum(sameOrigin, 'encodedDataLength'),
        dataReceivedEncodedBytes: sum(sameOrigin, 'dataReceivedEncodedBytes'),
        dataReceivedDecodedBytes: sum(sameOrigin, 'dataReceivedDecodedBytes'),
        resourceTiming: {
          navigationTransferBytes: visit.browserTiming.navigation && visit.browserTiming.navigation.transferSize,
          resourcesTransferBytes: sum(visit.browserTiming.resources, 'transferSize'),
          resourcesEncodedBodyBytes: sum(visit.browserTiming.resources, 'encodedBodySize'),
          resourcesDecodedBodyBytes: sum(visit.browserTiming.resources, 'decodedBodySize')
        }
      };
      assert.deepEqual(visit.errors, [], 'console/pageerror 应为零');
      visit.ok = true;
    };

    // A new context is cold; keeping the same page/context makes the second navigation a cache revisit.
    await measureVisit('cold');
    await measureVisit('warm');
    report.ok = true;
  } catch (error) {
    report.error = String(error.stack || error); process.exitCode = 1;
    if (page) {
      const failure = path.join(out, prefix + 'failure.png');
      await page.screenshot({ path: failure }).catch(() => {}); report.failureScreenshot = failure;
    }
  } finally {
    activeVisit = null;
    if (cdp) await cdp.detach().catch(() => {});
    if (context) await context.close();
    if (browser) await browser.close();
    fs.writeFileSync(reportPath, JSON.stringify(report, null, 2));
    console.log(JSON.stringify({ ok: report.ok, error: report.error,
      visits: Object.fromEntries(Object.entries(report.visits).map(([name, visit]) => [name, {
        ok: visit.ok, marks: visit.boot && visit.boot.marks, interactiveReadyMs: visit.interactiveReadyMs,
        movementConfirmedMs: visit.movementConfirmedMs, summary: visit.summary
      }])), report: reportPath }, null, 2));
  }
})().catch(error => { console.error(error); process.exitCode = 1; });

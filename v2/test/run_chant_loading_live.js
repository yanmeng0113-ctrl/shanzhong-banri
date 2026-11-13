// 线上派生版：复用run_chant_loading.js，仅对本测试浏览器注入清单响应，不修改服务器。
// 线上佛堂清单加载专项：一个浏览器、三尺寸串行，首错停止。
// 以场景前置站到佛堂门前；打开、重试、开始及退出均使用真实点击/触摸。
// route 只控制现有清单的响应时序/HTTP失败，不改经文或模拟产品加载状态。
const fs = require('fs'), path = require('path'), assert = require('node:assert/strict');
const { chromium } = require(require.resolve('playwright', { paths: [path.join(__dirname, '../../test')] }));
const base = new URL(process.argv[2] || 'https://yunqi-shanzhong-v2.vercel.app/');
if (base.origin !== 'https://yunqi-shanzhong-v2.vercel.app' || base.username || base.password) throw Error('仅允许精确v2生产HTTPS域名');
const originalManifest = JSON.parse(fs.readFileSync(path.join(__dirname, '../audio/chant/xinjing/manifest.json'), 'utf8'));
const out = path.join(__dirname, '../../shots'), prefix = 'live-chant-loading-' + Date.now() + '-'; fs.mkdirSync(out, { recursive: true });
const reportPath = path.join(out, prefix + 'report.json'); console.log('REPORT', reportPath);

(async () => {
  let browser, context, page, name, pendingPlans = [];
  const report = { ok: false, base: base.href, fixture: '线上真实页面与测试新号；所有延迟、503及恢复均由测试客户端route注入，不代表服务器自然故障；每次通过World重启在小院(240,374)近门前置，此处默认更靠近求签热点。随后枚举佛堂原热点内部候选，记录遮挡并真实点击无遮挡画布点，使用产品寻路/主动选中机制，再真实点上方互动进入；不直接调用小游戏。route返回仓库已核对清单，经文不改，只用测试id区别响应。503是故意注入并单列预期console/HTTP错误；旧请求在退出时可能被浏览器取消，报告不将取消后不能交付的响应说成实际到达。', cases: {} };
  try {
    browser = await chromium.launch();
    for (const [label, width, height] of [['desktop', 1280, 800], ['mobile375', 375, 667], ['landscape1024', 1024, 572]]) {
      name = label; const mobile = width < 500, errors = [], consoleErrors = [], pageErrors = [], requests = [], network = [], shots = {}, queue = [];
      const result = report.cases[name] = { ok: false, errors, consoleErrors, pageErrors, requests, network, shots, states: {}, hallOpens: [] };
      context = await browser.newContext({ viewport: { width, height }, isMobile: mobile, hasTouch: mobile, deviceScaleFactor: mobile ? 2 : 1 });
      page = await context.newPage(); page.setDefaultTimeout(20000);
      let phase = 'login', injectedFailure = null;
      page.on('console', message => {
        if (message.type() !== 'error') return;
        const entry = { text: message.text(), location: message.location(), phase };
        entry.expected = !!injectedFailure && entry.location.url === injectedFailure.url && /503/.test(entry.text);
        consoleErrors.push(entry); if (!entry.expected) errors.push('console: ' + entry.text);
      });
      page.on('pageerror', error => { pageErrors.push(String(error)); errors.push('pageerror: ' + error); });
      page.on('response', response => {
        if (!response.url().includes('/audio/')) return;
        const entry = { url: response.url(), status: response.status(), phase, expected: response.status() === 503 && response.url() === injectedFailure?.url };
        network.push(entry); if (entry.status >= 400 && !entry.expected) errors.push('HTTP ' + entry.status + ': ' + entry.url);
      });
      page.on('requestfailed', request => network.push({ url: request.url(), error: request.failure()?.errorText, phase }));
      const plan = (label, kind = 'hold') => {
        let arrived, release; const entry = { label, kind, id: 'test-' + label, state: 'queued', arrived: new Promise(resolve => { arrived = resolve; }), release: new Promise(resolve => { release = resolve; }), arrivedResolve: arrived, releaseResolve: release };
        queue.push(entry); pendingPlans.push(entry); return entry;
      };
      await context.route(/\/audio\/chant\/xinjing\/manifest\.json(?:\?.*)?$/, async route => {
        const entry = queue.shift();
        if (!entry) { errors.push('出现未安排的清单请求'); await route.abort(); return; }
        const trace = { label: entry.label, kind: entry.kind, url: route.request().url(), startedAt: new Date().toISOString(), state: 'held' };
        entry.trace = trace; requests.push(trace); entry.state = 'held'; entry.arrivedResolve();
        if (entry.kind !== 'http503') await entry.release;
        if (entry.kind === 'http503') {
          injectedFailure = { url: route.request().url(), label: entry.label };
          trace.state = 'fulfilled-503'; entry.state = trace.state;
          await route.fulfill({ status: 503, contentType: 'application/json', body: '{"error":"injected-client-live-test-failure"}' }); return;
        }
        try {
          await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ ...originalManifest, id: entry.id }) });
          trace.state = 'fulfilled-200'; entry.state = trace.state;
        } catch (error) {
          trace.state = 'delivery-rejected'; trace.error = String(error); entry.state = trace.state;
          if (!entry.allowCancelledDelivery) errors.push('清单响应交付失败: ' + error);
        }
        trace.finishedAt = new Date().toISOString();
      });
      const waitArrival = async entry => {
        let timer; try { await Promise.race([entry.arrived, new Promise((_, reject) => { timer = setTimeout(() => reject(Error('未收到预期清单请求: ' + entry.label)), 12000); })]); } finally { clearTimeout(timer); }
      };
      const release = entry => entry.releaseResolve();
      const click = async selector => { const el = page.locator(selector).first(); await el.waitFor({ state: 'visible' }); if (mobile) await el.tap(); else await el.click(); };
      const shot = async label => { const p = path.join(out, prefix + name + '-' + label + '.png'); await page.screenshot({ path: p }); shots[label] = p; };
      const state = () => page.evaluate(() => ({
        mg: Game.mg, map: window.__world?.mapId, namespace: Store.NS, loadState: window.__muyu?._chantLoadState,
        sceneClosed: window.__muyu?._chantClosed, version: window.__muyu?._chantLoadVersion,
        hasManifest: !!window.__muyu?.man, manifestId: window.__muyu?.man?.id || null,
        chantManifestId: window.__muyu?.chant?.man?.id || null, running: !!window.__muyu?.running,
        info: document.getElementById('mgInfo').innerText, subtitle: document.getElementById('subtitle').innerText,
        buttons: [...document.querySelectorAll('#mgBtnRow button')].map(el => ({ id: el.dataset.id, text: el.textContent, disabled: el.disabled })),
        old: window.__oldChant ? { aborted: __oldChant.controller.signal.aborted, hasManifest: !!__oldChant.player.man, audioCount: __oldChant.player.audios.length } : null
      }));
      const loading = async label => {
        await page.waitForFunction(() => Game.mg === 'muyu' && __muyu._chantLoadState === 'loading');
        const s = await state(); assert.equal(s.hasManifest, false); assert.equal(s.running, false); assert.match(s.info, /正在加载|请稍候/);
        assert.equal(await page.locator('#mgBtnRow [data-id="start"]').count(), 0); assert.equal(await page.locator('#mgBtnRow [data-id="retry"]').count(), 0);
        await page.keyboard.press('Space'); assert.equal((await state()).running, false, '加载时按空格不得开始练习');
        result.states[label] = await state(); await shot(label);
      };
      const ready = async entry => {
        await page.waitForFunction(id => __muyu._chantLoadState === 'ready' && __muyu.man?.id === id, entry.id, { timeout: 10000 });
        assert.equal(await page.locator('#mgBtnRow [data-id="start"]').isVisible(), true); result.states[entry.label + '-ready'] = await state();
      };
      const openHall = async () => {
        await page.evaluate(() => {
          if (Store.NS !== 'yq2t_') throw Error('unsafe namespace');
          window.__oldHero = __world.hero; window.__hallCameraProbe = null; Game.game.scene.getScene('World').scene.restart({ map: 'court', spawn: { x: 240, y: 374, face: 'up' } });
        });
        await page.waitForFunction(() => __world.mapId === 'court' && __world.hero !== window.__oldHero);
        await page.waitForFunction(() => {
          const camera = __world.cameras.main, old = window.__hallCameraProbe;
          const stable = old && Math.abs(old.x - camera.worldView.x) < .1 && Math.abs(old.y - camera.worldView.y) < .1 ? old.stable + 1 : 0;
          window.__hallCameraProbe = { x: camera.worldView.x, y: camera.worldView.y, stable }; return stable >= 3;
        });
        const selected = await page.evaluate(() => {
          const scene = __world, hall = scene.hots.find(h => h.id === 'hall'), camera = scene.cameras.main;
          const rect = Game.game.canvas.getBoundingClientRect();
          const candidates = [[.5, .5], [.1, .5], [.9, .5], [.25, .5], [.75, .5], [.1, .8], [.9, .8], [.5, .85]].map(([fx, fy]) => {
            const wx = hall.x + hall.w * fx, wy = hall.y + hall.h * fy;
            const x = rect.left + (wx - camera.worldView.x) * camera.zoom * rect.width / scene.scale.width;
            const y = rect.top + (wy - camera.worldView.y) * camera.zoom * rect.height / scene.scale.height;
            const hit = document.elementFromPoint(x, y), hitRect = hit?.getBoundingClientRect();
            const inViewport = x > 0 && x < innerWidth && y > 0 && y < innerHeight;
            return { world: { x: wx, y: wy }, screen: { x, y }, inViewport, unobstructed: inViewport && hit === Game.game.canvas,
              hit: hit ? { tag: hit.tagName, id: hit.id, className: String(hit.className), pointerEvents: getComputedStyle(hit).pointerEvents, rect: { x: hitRect.x, y: hitRect.y, width: hitRect.width, height: hitRect.height } } : null };
          });
          return { ...(candidates.find(point => point.unobstructed) || candidates[0]), hotBefore: scene.hot?.id || null, candidates };
        });
        result.hallOpens.push(selected);
        assert(selected.screen.x > 0 && selected.screen.x < width && selected.screen.y > 0 && selected.screen.y < height, '佛堂点击点应位于可视画面');
        assert(selected.unobstructed, '佛堂点击点必须是未被DOM控件覆盖的画布');
        if (mobile) await page.touchscreen.tap(selected.screen.x, selected.screen.y); else await page.mouse.click(selected.screen.x, selected.screen.y);
        await page.waitForFunction(() => !__world.target && __world._selectedHot?.id === 'hall' && __world.hot?.id === 'hall');
        selected.after = await page.evaluate(() => ({ hot: __world.hot?.id, selectedHot: __world._selectedHot?.id, hero: { x: __world.hero.x, y: __world.hero.y }, act: document.getElementById('act').textContent }));
        assert.match(selected.after.act, /入殿|跟唱|木鱼/);
        await click('#act'); await page.waitForFunction(() => Game.mg === 'muyu' && window.__muyu && !__muyu._chantClosed);
      };
      const exitHall = async () => { await click('#mgExit'); await page.waitForFunction(() => !Game.mg && Game.game.scene.isActive('World')); };
      const startPractice = async label => {
        await click('#mgBtnRow [data-id="start"]'); await page.waitForFunction(() => __muyu.running);
        const s = await state(); assert.equal(s.loadState, 'ready'); assert.equal(s.hasManifest, true); result.states[label] = s; await shot(label);
      };

      const url = new URL(base); url.search = '?dev&reset&days=1&date=2026-11-12&hour=10';
      await page.goto(url.href, { waitUntil: 'domcontentloaded' }); await page.waitForFunction(() => window.__booted, null, { timeout: 30000 });
      await page.fill('#nick', '听雨客'); await click('#enter');
      if (await page.locator('#lookPicker').isVisible()) { await click('[data-look-id="m_short"]'); await click('#lookConfirm'); }
      await page.waitForFunction(() => Game.started && window.__world?.hero);
      if (await page.locator('#tripSkip').isVisible()) await click('#tripSkip'); if (await page.locator('#coachOk').isVisible()) await click('#coachOk');
      assert.equal(await page.evaluate(() => Store.NS), 'yq2t_');

      phase = 'delayed-manifest'; const delayed = plan('delayed'); await openHall(); await waitArrival(delayed); await loading('delayed-loading');
      await page.waitForTimeout(900); assert.equal((await state()).loadState, 'loading', '响应尚未释放时必须保持加载态');
      release(delayed); await ready(delayed); await startPractice('delayed-practice-started'); await exitHall();

      phase = 'injected-http503'; const failed = plan('http503', 'http503'); await openHall(); await waitArrival(failed);
      await page.waitForFunction(() => __muyu._chantLoadState === 'error');
      const failedState = result.states.failed = await state(); assert.equal(failedState.hasManifest, false); assert.equal(failedState.running, false); assert.match(failedState.info, /未能加载|重试/);
      assert.equal(await page.locator('#mgBtnRow [data-id="start"]').count(), 0); assert.equal(await page.locator('#mgBtnRow [data-id="retry"]').isVisible(), true); await shot('load-failed');
      await page.keyboard.press('Space'); assert.equal((await state()).running, false, '失败时按空格不得开始');
      phase = 'retry-success'; const retry = plan('retry'); await click('#mgBtnRow [data-id="retry"]'); await waitArrival(retry); await loading('retry-loading');
      release(retry); await ready(retry); await startPractice('retry-practice-started'); await exitHall();

      phase = 'exit-while-loading'; const old = plan('old-before-exit'); old.allowCancelledDelivery = true;
      await openHall(); await waitArrival(old); await loading('loading-before-exit');
      await page.evaluate(() => { window.__oldChant = { player: __muyu.chant, controller: __muyu._chantLoadController }; });
      await exitHall(); const closed = result.states.closedWhileLoading = await state(); assert.equal(closed.old.aborted, true); assert.equal(closed.old.hasManifest, false); await shot('exited-while-loading');
      phase = 'reenter-new-request'; const fresh = plan('fresh-after-reenter'); await openHall(); await waitArrival(fresh); await loading('reenter-loading');
      release(fresh); await ready(fresh); await shot('reenter-ready');
      phase = 'late-old-response'; release(old); await page.waitForTimeout(500);
      const isolated = result.states.lateOldIsolated = await state(); assert.equal(isolated.manifestId, fresh.id); assert.equal(isolated.chantManifestId, fresh.id); assert.equal(isolated.old.hasManifest, false); assert.equal(isolated.old.audioCount, 0);
      assert.equal(isolated.loadState, 'ready'); assert.equal(isolated.running, false); await shot('late-old-isolated');
      await startPractice('reenter-practice-started'); await exitHall();

      assert.deepEqual(pageErrors, []); assert.deepEqual(errors, []);
      assert(network.some(entry => entry.status === 503 && entry.expected), '需要证明已注入预期503响应');
      result.ok = true; await context.close(); context = null; page = null; pendingPlans = [];
    }
    report.ok = true;
  } catch (error) {
    report.error = String(error?.stack || error); process.exitCode = 1;
    if (page) {
      report.failureState = await page.evaluate(() => ({ mg: window.Game?.mg, map: window.__world?.mapId, loadState: window.__muyu?._chantLoadState, hasManifest: !!window.__muyu?.man, running: window.__muyu?.running, version: window.__muyu?._chantLoadVersion, info: document.getElementById('mgInfo')?.innerText, buttons: document.getElementById('mgBtnRow')?.innerText })).catch(error => ({ captureError: String(error) }));
      const p = path.join(out, prefix + name + '-failure.png'); await page.screenshot({ path: p }).catch(() => {}); report.failureScreenshot = p;
    }
  } finally {
    pendingPlans.forEach(entry => entry.releaseResolve());
    if (context) await context.close(); if (browser) await browser.close();
    fs.writeFileSync(reportPath, JSON.stringify(report, null, 2)); console.log(JSON.stringify({ ok: report.ok, report: reportPath, error: report.error }, null, 2));
  }
})().catch(error => { console.error(error); process.exitCode = 1; });

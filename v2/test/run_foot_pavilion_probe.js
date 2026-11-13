// 山脚凉亭诊断：真实界面带路往返；不注入场景、人物坐标或游戏状态。
// 单次仅启动一个浏览器。截图需人工核对，脚本通过不代表视觉验收通过。
const fs = require('fs');
const path = require('path');
const assert = require('node:assert/strict');
const { chromium } = require(require.resolve('playwright', { paths: [path.join(__dirname, '../../test')] }));

const base = new URL(process.argv[2] || 'http://127.0.0.1:18943/');
assert((base.protocol === 'http:' && ['127.0.0.1', 'localhost'].includes(base.hostname)) ||
  (process.env.ALLOW_PRODUCTION === '1' && base.origin === 'https://yunqi-shanzhong-v2.vercel.app'), '只允许本地或明确许可的 v2 生产站');
assert(base.pathname === '/' && !base.search && !base.hash && !base.username && !base.password, '请输入站点根地址');
const views = { desktop: [1280, 800], mobile390: [390, 844], mobile375: [375, 667], wide1024: [1024, 572] };
const view = process.env.VIEW || 'desktop';
assert(views[view], '未知 VIEW');
const [width, height] = views[view], mobile = width < 500;
const timeout = Number(process.env.ROUTE_TIMEOUT_MS || 120000);
assert(Number.isFinite(timeout) && timeout >= 10000 && timeout <= 300000, '无效的路线超时');
const out = path.join(__dirname, '../../shots');
fs.mkdirSync(out, { recursive: true });
const prefix = `foot-pavilion-${Date.now()}-${view}-`;
const reportFile = path.join(out, prefix + 'report.json');
const report = { base: base.href, view, width, height, ok: false, errors: [], actions: [], stages: {}, screenshots: {},
  fixture: '独立非持久化上下文；dev、reset、days、date、hour 为测试参数；通过真实 UI 输入昵称、选形象、地图带路与采药，不设置坐标、场景或库存。',
  limitations: '记录指定往返路线；脚点进入疑似交叠框时测试插桩会暂时暂停 World 场景以截图，然后恢复；截图与逐帧采样会影响时间。凉亭遮挡须人工判断，脚本通过不等于视觉验收通过。移动端为 Chromium 模拟触摸，不代表真机。' };
console.log('REPORT', reportFile);

(async () => {
  let browser, context, page;
  const started = Date.now();
  try {
    browser = await chromium.launch();
    context = await browser.newContext({ viewport: { width, height }, isMobile: mobile, hasTouch: mobile });
    page = await context.newPage();
    page.setDefaultTimeout(15000);
    page.on('console', message => { if (message.type() === 'error') report.errors.push(message.text()); });
    page.on('pageerror', error => report.errors.push(String(error)));
    const click = async selector => {
      const el = page.locator(selector).first();
      if (mobile) await el.tap(); else await el.click();
      report.actions.push({ selector, atMs: Date.now() - started, input: mobile ? 'touch' : 'mouse' });
    };
    const shot = async label => {
      const file = path.join(out, `${prefix}${label}.png`);
      await page.screenshot({ path: file });
      report.screenshots[label] = file;
    };
    const state = () => page.evaluate(() => {
      const w = window.__world, c = w && w.cameras && w.cameras.main;
      return { map: w && w.mapId, x: w && w.hero && w.hero.x, y: w && w.hero && w.hero.y,
        target: w && w.target && { x: w.target.x, y: w.target.y }, guide: !!Game._taskGuide,
        camera: c && { x: c.worldView.x, y: c.worldView.y, zoom: c.zoom }, toast: document.getElementById('toast').textContent };
    });
    const url = new URL(base); url.search = '?dev&reset&days=1&date=2026-11-13&hour=10';
    await page.goto(url.href); await page.waitForFunction(() => window.__booted);
    await page.locator('#nick').fill('山中客'); await click('#enter');
    if (await page.locator('#lookPicker').isVisible()) { await click('[data-look-id="m_short"]'); await click('#lookConfirm'); }
    await page.waitForFunction(() => window.__world && __world.hero && Game.started);
    if (await page.locator('#tripSkip').isVisible()) await click('#tripSkip');
    if (await page.locator('#coachOk').isVisible()) await click('#coachOk');
    assert.equal(await page.evaluate(() => Store.NS), 'yq2t_', '必须使用隔离测试存档');
    assert.deepEqual(await page.evaluate(() => Object.keys(localStorage).filter(k => k.startsWith('yq2_'))), [], '不得创建正式存档');
    report.stages.spawn = await state();
    assert.equal(report.stages.spawn.map, 'foot', '新档应从山脚开始');
    await page.evaluate(() => {
      const rec = window.__footPavilionProbe = { active: true, phase: null, hold: null, holds: {}, samples: [], inputs: [] };
      for (const type of ['pointerdown', 'pointerup', 'click', 'keydown']) document.addEventListener(type, event => {
        if (!rec.active) return;
        const target = event.target;
        rec.inputs.push({ type, t: performance.now(), trusted: event.isTrusted, pointerType: event.pointerType || null,
          key: event.key || null, tag: target && target.tagName, id: target && target.id,
          guide: target && target.dataset && (target.dataset.guide || target.dataset.go) || null });
      }, true);
      function frame(t) {
        if (!rec.active) return;
        const w = window.__world, h = w && w.hero, c = w && w.cameras && w.cameras.main, target = w && w.target;
        if (h && c) rec.samples.push({ t, map: w.mapId, x: h.x, y: h.y,
          target: target && { x: target.x, y: target.y, remaining: Array.isArray(target.path) ? target.path.length : null },
          guide: Game._taskGuide && { map: Game._taskGuide.map, expectedMap: Game._taskGuide.expectedMap },
          camera: { x: c.worldView.x, y: c.worldView.y, width: c.worldView.width, height: c.worldView.height, zoom: c.zoom } });
        // 只在真实行走触及疑似交叠框时暂停，记录请求时脚点；不改变人物位置或导航。
        if (w && h && w.mapId === 'foot' && target && rec.phase && !rec.hold && !rec.holds[rec.phase] &&
            h.x >= 305 && h.x <= 345 && h.y >= 270 && h.y <= 305) {
          rec.hold = { phase: rec.phase, requestedAt: t, requestedX: h.x, requestedY: h.y };
          rec.holds[rec.phase] = rec.hold;
          w.scene.pause();
        }
        requestAnimationFrame(frame);
      }
      requestAnimationFrame(frame);
    });
    await shot('foot-spawn');
    const captureHold = async () => {
      const hold = await page.evaluate(() => window.__footPavilionProbe.hold);
      assert(hold, '没有待截图的冻结请求');
      const startedHold = Date.now();
      try {
        await page.waitForFunction(() => window.__world && __world.scene.isPaused(), null, { timeout: 10000 });
        const frozen = await state();
        report.stages[`${hold.phase}Frozen`] = { requested: hold, actual: frozen,
          inRegion: frozen.map === 'foot' && frozen.x >= 305 && frozen.x <= 345 && frozen.y >= 270 && frozen.y <= 305 };
        await shot(`${hold.phase}-pavilion-frozen`);
      } finally {
        await page.evaluate(() => {
          const rec = window.__footPavilionProbe, w = window.__world;
          if (w && w.scene.isPaused()) w.scene.resume();
          if (rec) rec.hold = null;
        });
        report.stages[`${hold.phase}PauseMs`] = Date.now() - startedHold;
      }
    };
    const route = async (destination, from, label) => {
      await click('#btnMap');
      if (label === 'outbound') await page.evaluate(() => { window.__footPavilionProbe.phase = 'outbound'; });
      await click(`#mapBody .mpGo[data-go="${destination}"], #mapBody .mpGo[data-guide="${destination}"]`);
      // 未进入疑似交叠框时不把到达截图冒充凉亭截图。
      const near = await page.waitForFunction(({ from, destination }) => {
        const w = window.__world;
        if (!w || !w.hero) return false;
        if (window.__footPavilionProbe.hold) return 'held';
        if (w.mapId === destination && from !== destination) return 'arrived';
        return false;
      }, { from, destination }, { timeout }).then(h => h.jsonValue());
      report.stages[`${label}NearResult`] = near;
      if (near === 'held') await captureHold();
      await page.waitForFunction(map => window.__world && __world.mapId === map, destination, { timeout });
      if (label === 'outbound') await page.evaluate(() => { window.__footPavilionProbe.phase = null; });
      if (destination === 'dao' && await page.locator('#daoGuide').isVisible()) await click('#daoSkip');
      await page.waitForFunction(map => __world.mapId === map && !Game._taskGuide && !__world.target && !__world._routeTransition, destination, { timeout });
      report.stages[`${label}Arrival`] = await state();
      await shot(`${label}-arrival`);
    };
    await route('dao', 'foot', 'outbound');
    await route('foot', 'dao', 'return');
    // 仅回到山脚会停在道观出口；选择南侧采药点，继续向南行走并记录是否经过凉亭附近。
    await click('#btnMap');
    await page.evaluate(() => { window.__footPavilionProbe.phase = 'returnSouth'; });
    await click('#mapBody .mpAct[data-map="foot"][data-hot="wild"]');
    const returnSouthStart = await state();
    report.stages.returnSouthStart = returnSouthStart;
    assert.equal(returnSouthStart.map, 'foot', '反向行走应从山脚出发');
    assert(returnSouthStart.target, '选择采药后应开始地图寻路');
    for (const y of [220, 280, 350]) {
      let result;
      do {
        result = await page.waitForFunction(y => {
          const w = window.__world;
          if (!w || !w.hero || w.mapId !== 'foot') return false;
          if (window.__footPavilionProbe.hold) return 'held';
          if (w.hero.y >= y) return 'crossed';
          if (!w.target && !Game._taskGuide) return 'stopped';
          return false;
        }, y, { timeout }).then(h => h.jsonValue());
        if (result === 'held') await captureHold();
      } while (result === 'held');
      report.stages[`returnSouth${y}Result`] = result;
      if (result === 'crossed') {
        report.stages[`returnSouth${y}`] = await state();
        await shot(`return-south-y${y}`);
      }
      if (result === 'stopped') break;
    }
    let southDone;
    do {
      southDone = await page.waitForFunction(() => {
        if (window.__footPavilionProbe.hold) return 'held';
        if (__world.mapId === 'foot' && !__world.target && !Game._taskGuide) return 'done';
        return false;
      }, null, { timeout }).then(h => h.jsonValue());
      if (southDone === 'held') await captureHold();
    } while (southDone === 'held');
    await page.evaluate(() => { window.__footPavilionProbe.phase = null; });
    report.stages.returnSouthArrival = await state();
    report.stages.returnSouthCollected = await page.evaluate(() => Dao.wildDoneToday());
    await shot('return-south-arrival');
    assert.equal(report.stages.returnSouthCollected, true, '应通过真实采药到达山脚南侧目的地');
    assert(report.stages.returnSouthArrival.y > returnSouthStart.y + 50, '返程应实际向南行走');
    const trace = await page.evaluate(() => { const p = window.__footPavilionProbe; p.active = false; return p; });
    report.trace = trace;
    const maps = trace.samples.reduce((a, s) => a.at(-1) === s.map ? a : [...a, s.map], []);
    report.observedMaps = maps;
    assert.deepEqual(maps, ['foot', 'dao', 'foot'], '应实际往返山脚和道观');
    const firstDao = trace.samples.findIndex(s => s.map === 'dao');
    const outboundFoot = trace.samples.slice(0, firstDao).filter(s => s.map === 'foot');
    assert(outboundFoot.length >= 3 && Math.hypot(outboundFoot.at(-1).x - outboundFoot[0].x,
      outboundFoot.at(-1).y - outboundFoot[0].y) > 20, '去道观前应在山脚实际行走');
    for (let i = 1; i < trace.samples.length; i++) {
      const a = trace.samples[i - 1], b = trace.samples[i];
      if (a.map === b.map) assert(Math.hypot(b.x - a.x, b.y - a.y) <= 72 * (b.t - a.t) / 1000 + 18,
        '同一地图内出现异常位移，需人工核查');
    }
    assert(trace.inputs.some(e => e.type === 'pointerdown' && e.trusted), '未检测到可信指针输入');
    assert.deepEqual(report.errors, [], 'console 和页面错误须为零');
    report.ok = true;
  } catch (error) {
    report.error = String(error.stack || error); process.exitCode = 1;
    if (page) {
      report.lastState = await page.evaluate(() => ({ map: window.__world && __world.mapId,
        x: window.__world && __world.hero && __world.hero.x, y: window.__world && __world.hero && __world.hero.y,
        guide: !!window.Game && !!Game._taskGuide, target: !!(window.__world && __world.target) })).catch(() => null);
      const file = path.join(out, `${prefix}failure.png`);
      try { await page.screenshot({ path: file }); report.screenshots.failure = file; } catch (_) {}
    }
  } finally {
    report.elapsedMs = Date.now() - started;
    if (page && !report.trace) report.trace = await page.evaluate(() => { const p = window.__footPavilionProbe; if (p) p.active = false; return p || null; }).catch(() => null);
    fs.writeFileSync(reportFile, JSON.stringify(report, null, 2));
    if (context) await context.close();
    if (browser) await browser.close();
    console.log(JSON.stringify({ ok: report.ok, error: report.error, report: reportFile }, null, 2));
  }
})();




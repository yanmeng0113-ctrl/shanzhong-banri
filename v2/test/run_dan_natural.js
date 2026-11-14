// 首日新档实际地图路线：山脚 → 道观 → 药圃领取既有草药篮 → 丹房制作四味香囊。
// 不注入库存、每日任务、角色位置或场景；严格串行运行，每次只启动一个浏览器。
const fs = require('fs');
const path = require('path');
const assert = require('node:assert/strict');
const { chromium } = require(require.resolve('playwright', { paths: [path.join(__dirname, '../../test')] }));

const base = new URL(process.argv[2] || 'http://127.0.0.1:18943/');
assert((base.protocol === 'http:' && ['127.0.0.1', 'localhost'].includes(base.hostname)) ||
  (process.env.ALLOW_PRODUCTION === '1' && base.origin === 'https://yunqi-shanzhong-v2.vercel.app'), '只允许本地或显式许可的 v2 生产站');
assert(base.pathname === '/' && !base.search && !base.hash && !base.username && !base.password, '请输入站点根地址');
const views = { desktop: [1280, 800], mobile390: [390, 844], mobile375: [375, 667], wide1024: [1024, 572] };
const view = process.env.VIEW || 'desktop';
assert(views[view], '未知 VIEW');
const [width, height] = views[view], mobile = width < 500;
const timeout = Number(process.env.ROUTE_TIMEOUT_MS || 120000);
assert(Number.isFinite(timeout) && timeout >= 10000 && timeout <= 300000, '无效的路线超时');
const out = path.join(__dirname, '../../shots');
fs.mkdirSync(out, { recursive: true });
const prefix = `dan-natural-${Date.now()}-${view}-`;
const reportFile = path.join(out, prefix + 'report.json');
const report = { base: base.href, viewport: { view, width, height }, namespace: 'yq2t_', ok: false,
  fixture: '独立浏览器上下文，?dev&reset&days=1&date=2026-11-13&hour=10 测试日期和天数；昵称与选角由真实界面输入。地图带路、活动进入和制作均经游戏界面，不设置库存、每日任务、人物坐标或场景。',
  limitations: '测试日期和天数为隔离参数；记录一条实际地图路线，不代表所有路线均畅通或真实跨日。移动尺寸使用 Chromium 模拟触摸，不代表 iPhone 真机。截图、采样及进程调度可能影响运行耗时。',
  errors: [], events: [], stages: {}, screenshots: {}, elapsedMs: null };
console.log('REPORT', reportFile);

(async () => {
  let browser, context, page;
  const started = Date.now();
  try {
    browser = await chromium.launch();
    context = await browser.newContext({ viewport: { width, height }, isMobile: mobile, hasTouch: mobile });
    page = await context.newPage();
    page.setDefaultTimeout(15000);
    page.on('console', m => { if (m.type() === 'error') report.errors.push(m.text()); });
    page.on('pageerror', e => report.errors.push(String(e)));
    const click = async selector => {
      const el = page.locator(selector).first();
      if (mobile) await el.tap(); else await el.click();
      report.events.push({ action: 'click', selector, atMs: Date.now() - started });
    };
    const shot = async label => {
      const file = path.join(out, `${prefix}${label}.png`);
      await page.screenshot({ path: file }); report.screenshots[label] = file;
    };
    const state = () => page.evaluate(() => ({
      map: window.__world && __world.mapId,
      x: window.__world && __world.hero && __world.hero.x,
      y: window.__world && __world.hero && __world.hero.y,
      hot: window.__world && __world.hot && __world.hot.id,
      target: window.__world && !!__world.target,
      guide: !!Game._taskGuide, mg: Game.mg,
      inventory: Dao.readInventory(), starter: Store.get('herb_starter', 0),
      danTotal: Store.get('dan_total', 0), daily: Tasks.dailyView(), marks: Tasks.activitySnapshot().done,
      toast: document.getElementById('toast').textContent
    }));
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
    assert.equal(report.stages.spawn.map, 'foot', '新档必须从山脚开始');
    assert.equal(report.stages.spawn.starter, 0, '开始前不能已有药篮');
    assert.deepEqual(report.stages.spawn.inventory.herbs, {}, '开始前药材库存应为空');
    assert.deepEqual(report.stages.spawn.inventory.goods, {}, '开始前成品库存应为空');
    await page.evaluate(() => {
      window.__danNaturalTrace = [];
      window.__danNaturalTimer = setInterval(() => {
        const w = window.__world;
        if (w && w.hero) window.__danNaturalTrace.push({ t: performance.now(), map: w.mapId, x: w.hero.x, y: w.hero.y,
          hot: w.hot && w.hot.id, target: !!w.target, guide: !!Game._taskGuide, mg: Game.mg });
      }, 150);
    });
    await shot('foot');

    // 地点带路先走到未到访的道观，不使用 Game.goHot 或 scene.restart 前置。
    await click('#btnMap');
    await click('#mapBody .mpGo[data-guide="dao"]');
    await page.waitForFunction(() => window.__world && __world.mapId === 'dao', null, { timeout });
    if (await page.locator('#daoGuide').isVisible()) await click('#daoSkip');
    await page.waitForFunction(() => __world.mapId === 'dao' && !Game._taskGuide && !__world.target && !__world._routeTransition, null, { timeout });
    report.stages.dao = await state();
    await shot('dao-arrival');

    // 已实际到访道观，地图内药圃活动应可点击并导航至其入口。
    await click('#btnMap');
    await click('#mapBody .mpAct[data-map="dao"][data-hot="herb"]');
    await page.waitForFunction(() => Game.mg === 'herb' && window.__herb && !__herb.storageError, null, { timeout });
    report.stages.herb = await state();
    assert.equal(report.stages.herb.map, 'dao', '须在道观通过活动入口进入药圃');
    assert.equal(report.stages.herb.starter, 1, '首次进入药圃须自然发放一次草药篮');
    for (const herb of ['mint', 'ju', 'ai', 'jyh']) assert.equal(report.stages.herb.inventory.herbs[herb], 1, `${herb} 须有一份`);
    assert.deepEqual(report.stages.herb.inventory.goods, {}, '进入药圃不应凭空获得成品');
    await shot('herb-starter');
    await click('#mgExit'); await page.waitForFunction(() => !Game.mg && __world.mapId === 'dao');

    // 通过地图活动按钮实际寻路至丹房，再使用真实按钮选方和真实指针完成缝制。
    await click('#btnMap');
    await click('#mapBody .mpAct[data-map="dao"][data-hot="dan"]');
    await page.waitForFunction(() => Game.mg === 'dan' && window.__dan && __dan.state === 'pick', null, { timeout });
    report.stages.danBefore = await state();
    assert.equal(report.stages.danBefore.map, 'dao');
    await click('#mgPick .pk[data-k="sachet_mix"]');
    await click('#mgBtnRow button[data-id="make"]');
    await page.waitForFunction(() => __dan.state === 'work');
    await shot('dan-work');
    const point = await page.evaluate(() => {
      const cam = Game.game.scene.getScene('Dan').cameras.main;
      const r = document.querySelector('#game canvas').getBoundingClientRect();
      return { x: r.left + (__dan.workX - cam.worldView.x) * cam.zoom * r.width / cam.width,
        y: r.top + (__dan.workY - cam.worldView.y) * cam.zoom * r.height / cam.height };
    });
    report.stages.workPoint = point;
    for (let i = 1; i <= 6; i++) {
      if (mobile) await page.touchscreen.tap(point.x, point.y); else await page.mouse.click(point.x, point.y);
      report.events.push({ action: mobile ? 'touch' : 'mouse', point, stitch: i, atMs: Date.now() - started });
      await page.waitForFunction(n => __dan.n >= n, i, { timeout: 8000 });
    }
    await page.locator('#result').waitFor({ state: 'visible' });
    report.stages.result = await state();
    report.stages.resultText = await page.locator('#result').innerText();
    const result = report.stages.result;
    for (const herb of ['mint', 'ju', 'ai', 'jyh']) assert.equal(result.inventory.herbs[herb] || 0, 0, `${herb} 应各消耗一份`);
    assert.equal(result.inventory.goods.sachet_mix, 1, '应得到一份四味香囊');
    assert.equal(result.danTotal, 1, '累计制作应增加一次');
    assert.equal(!!result.marks.dan, true, '丹房活动体验应被记录');
    const beforeTask = report.stages.spawn.daily.tasks.find(t => t.id === 'dan');
    const afterTask = result.daily.tasks.find(t => t.id === 'dan');
    if (beforeTask) assert.equal(afterTask && afterTask.done, true, '若丹房是今日小事应正确完成');
    else assert.equal(afterTask, undefined, '不应额外添加今日任务');
    assert.match(report.stages.resultText, /四味香囊/, '结果卡应显示本次成品');
    assert.deepEqual(report.errors, [], 'console 与页面错误须为零');
    await shot('made-sachet');
    report.trace = await page.evaluate(() => { clearInterval(window.__danNaturalTimer); return window.__danNaturalTrace || []; });
    const maps = report.trace.reduce((a, sample) => a.at(-1) === sample.map ? a : [...a, sample.map], []);
    report.observedMaps = maps;
    assert.deepEqual(maps, ['foot', 'dao'], '实际路线须从山脚经过道观，不能传送或跳场景');
    const foot = report.trace.filter(sample => sample.map === 'foot');
    assert(foot.length >= 3 && Math.hypot(foot.at(-1).x - foot[0].x, foot.at(-1).y - foot[0].y) > 20, '山脚须实际行走到出口');
    for (let i = 1; i < report.trace.length; i++) {
      const a = report.trace[i - 1], b = report.trace[i];
      if (a.map === b.map && !a.mg && !b.mg)
        assert(Math.hypot(b.x - a.x, b.y - a.y) <= 72 * (b.t - a.t) / 1000 + 18, '同图路线不应出现瞬移');
    }
    report.ok = true;
  } catch (e) {
    report.error = String(e.stack || e); process.exitCode = 1;
    if (page) {
      report.lastState = await page.evaluate(() => ({ map: window.__world && __world.mapId,
        x: window.__world && __world.hero && __world.hero.x, y: window.__world && __world.hero && __world.hero.y,
        hot: window.__world && __world.hot && __world.hot.id, target: window.__world && !!__world.target,
        guide: !!window.Game && !!Game._taskGuide, mg: window.Game && Game.mg,
        toast: document.getElementById('toast') && document.getElementById('toast').textContent })).catch(() => null);
      const file = path.join(out, `${prefix}failure.png`); await page.screenshot({ path: file }).catch(() => {}); report.screenshots.failure = file;
    }
  } finally {
    report.elapsedMs = Date.now() - started;
    if (page && !report.trace) report.trace = await page.evaluate(() => { clearInterval(window.__danNaturalTimer); return window.__danNaturalTrace || []; }).catch(() => []);
    fs.writeFileSync(reportFile, JSON.stringify(report, null, 2));
    if (context) await context.close();
    if (browser) await browser.close();
    console.log(JSON.stringify({ ok: report.ok, elapsedMs: report.elapsedMs, error: report.error, report: reportFile }, null, 2));
  }
})();

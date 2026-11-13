// 地形观察：各案例仅以前置出生点缩短路程，使用真实鼠标拖动或触摸拖动移动。
// 实际脚点、截图须结合原图人工判断；碰撞与分层不是同一个问题。
// 按 VIEW 单次只启动一个浏览器：desktop、mobile375 或 wide1024。
const fs = require('fs');
const path = require('path');
const assert = require('node:assert/strict');
const { chromium } = require(require.resolve('playwright', { paths: [path.join(__dirname, '../../test')] }));

const base = new URL(process.argv[2] || 'http://127.0.0.1:18943/');
assert((base.protocol === 'http:' && ['localhost', '127.0.0.1'].includes(base.hostname)) ||
  (process.env.ALLOW_PRODUCTION === '1' && base.origin === 'https://yunqi-shanzhong-v2.vercel.app'), '只允许本地或明确许可的 v2 生产站');
assert(base.pathname === '/' && !base.search && !base.hash && !base.username && !base.password, '请使用站点根地址');
const views = { desktop: [1280, 800], mobile390: [390, 844], mobile375: [375, 667], wide1024: [1024, 572] };
const name = process.env.VIEW || 'desktop';
assert(views[name], '未知 VIEW');
const [width, height] = views[name], mobile = width < 500;
const out = path.join(__dirname, '../../shots');
fs.mkdirSync(out, { recursive: true });
const prefix = `terrain-probe-${Date.now()}-${name}-`;
const reportFile = path.join(out, prefix + 'report.json');
const report = { base: base.href, viewport: { name, width, height }, cases: [], errors: [], ok: false,
  fixture: '独立测试存档；各案例重启至指定测试出生点，之后仅使用可信鼠标或触摸拖动移动；不代表自然到达路线。',
  limitation: '报告记录有限轨迹，不对整栋建筑的所有边界、材质或层级下结论；截图须结合地图原图、脚点及碰撞体人工核验。模拟移动不是实体手机手感。' };
console.log('REPORT', reportFile);

const cases = [
  { id: 'dao-roof-left', label: '道观牌坊左侧屋顶区域观察', map: 'dao', spawn: { x: 180, y: 612, face: 'down' }, direction: [0, 1], duration: 650 },
  { id: 'dao-wall-left', label: '道观南墙左侧碰撞观察', map: 'dao', spawn: { x: 190, y: 650, face: 'down' }, direction: [0, 1], duration: 1100 },
  { id: 'dao-roof-right', label: '道观牌坊右侧屋顶区域观察', map: 'dao', spawn: { x: 295, y: 612, face: 'down' }, direction: [0, 1], duration: 650 },
  { id: 'dao-wall-right', label: '道观南墙右侧碰撞观察', map: 'dao', spawn: { x: 285, y: 650, face: 'down' }, direction: [0, 1], duration: 1100 },
  { id: 'dao-gate', label: '道观南门洞向北走', map: 'dao', spawn: { x: 238, y: 745, face: 'up' }, direction: [0, -1], duration: 6500, goal: { op: 'le', y: 620 } },
  { id: 'dao-gate-south', label: '道观南门洞由院内向南走', map: 'dao', spawn: { x: 238, y: 615, face: 'down' }, direction: [0, 1], duration: 6500, goal: { op: 'ge', y: 745 } },
  { id: 'east-wall-right', label: '东院月洞门右侧墙体观察', map: 'east', spawn: { x: 110, y: 520, face: 'up' }, direction: [0, -1], duration: 1100 },
  { id: 'east-door', label: '东院月洞门由南往北走', map: 'east', spawn: { x: 44, y: 525, face: 'up' }, direction: [0, -1], duration: 1650 }
];

(async () => {
  let browser, context, page, cdp;
  try {
    browser = await chromium.launch();
    context = await browser.newContext({ viewport: { width, height }, isMobile: mobile, hasTouch: mobile });
    page = await context.newPage();
    page.setDefaultTimeout(12000);
    page.on('console', m => { if (m.type() === 'error') report.errors.push(m.text()); });
    page.on('pageerror', e => report.errors.push(String(e)));
    const click = async selector => mobile ? page.locator(selector).first().tap() : page.locator(selector).first().click();
    const shot = async (item, label) => {
      const file = path.join(out, `${prefix}${item.id}-${label}.png`);
      await page.screenshot({ path: file }); item.screenshots[label] = file;
    };
    const url = new URL(base); url.search = '?dev&reset&days=1&date=2026-11-13&hour=10';
    await page.goto(url.href); await page.waitForFunction(() => window.__booted);
    await page.fill('#nick', '山中客'); await click('#enter');
    if (await page.locator('#lookPicker').isVisible()) { await click('[data-look-id="m_short"]'); await click('#lookConfirm'); }
    await page.waitForFunction(() => window.__world && __world.hero);
    if (await page.locator('#tripSkip').isVisible()) await click('#tripSkip');
    if (await page.locator('#coachOk').isVisible()) await click('#coachOk');
    assert.equal(await page.evaluate(() => Store.NS), 'yq2t_', '需要隔离测试存档');
    assert.deepEqual(await page.evaluate(() => Object.keys(localStorage).filter(k => k.startsWith('yq2_'))), [], '不得创建正式存档');
    if (mobile) cdp = await context.newCDPSession(page);
    for (const spec of cases) {
      const item = { ...spec, screenshots: {} }; report.cases.push(item);
      await page.evaluate(({ map, spawn }) => Game.game.scene.getScene('World').scene.restart({ map, spawn }), spec);
      await page.waitForFunction(map => window.__world && __world.mapId === map && __world.hero, spec.map);
      await page.waitForTimeout(700);
      // 首次到道观会弹出全屏引导，需要通过真实按钮关闭后才能操作画布。
      item.skippedDaoGuide = await page.locator('#daoGuide').isVisible();
      if (item.skippedDaoGuide) {
        await click('#daoSkip');
        await page.waitForFunction(() => document.getElementById('daoGuide').classList.contains('hidden'));
      }
      const point = await page.evaluate(() => {
        const canvas = document.querySelector('#game canvas'), r = canvas.getBoundingClientRect();
        for (const [fx, fy] of [[.5,.72],[.3,.72],[.7,.72],[.5,.5],[.3,.5],[.7,.5]]) {
          const x = r.left + r.width * fx, y = r.top + r.height * fy;
          if (document.elementFromPoint(x, y) === canvas) return { x, y };
        }
        return null;
      });
      assert(point, '未找到不被 HUD 遮挡的画布输入点');
      item.pointer = { ...point, type: mobile ? 'touch' : 'mouse' };
      await page.evaluate(() => {
        const r = window.__terrain = { samples: [], events: [], active: true };
        const snap = () => { const w = window.__world, h = w && w.hero; return { t: performance.now(), map: w && w.mapId,
          x: h && h.x, y: h && h.y, body: h && h.body && { x: h.body.x, y: h.body.y, width: h.body.width, height: h.body.height },
          heroDepth: h && h.depth, doorDepth: w && w.doorOccluder && w.doorOccluder.depth,
          daoGateDepth: w && w.daoGateOccluder && w.daoGateOccluder.depth,
          blocked: h && h.body && { ...h.body.blocked }, toast: document.getElementById('toast').innerText }; };
        r.snap = snap;
        const sample = () => { if (!r.active) return; r.samples.push(snap()); requestAnimationFrame(sample); }; requestAnimationFrame(sample);
        for (const type of ['pointerdown', 'pointermove', 'pointerup']) document.addEventListener(type, e => {
          if (r.active) r.events.push({ type, trusted: e.isTrusted, pointerType: e.pointerType, target: e.target && e.target.tagName, t: performance.now() });
        }, true);
      });
      item.before = await page.evaluate(() => window.__terrain.snap());
      await shot(item, 'before');
      const end = { x: point.x + spec.direction[0] * 50, y: point.y + spec.direction[1] * 50 };
      if (mobile) {
        await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ id: 1, ...point }] });
        await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ id: 1, ...end }] });
      } else { await page.mouse.move(point.x, point.y); await page.mouse.down(); await page.mouse.move(end.x, end.y, { steps: 4 }); }
      if (spec.goal) {
        // 门洞路线持续拖动至实际脚点越过另一侧；慢帧设备最多等待 duration 毫秒。
        // 截图本身可能耗时，故从逐帧记录查找阈值，不以截图完成时的当前位置代替。
        await page.waitForTimeout(400); await shot(item, 'during');
        await page.waitForFunction(goal => window.__terrain.samples.some(s => s.map === 'dao' &&
          (goal.op === 'le' ? s.y <= goal.y : s.y >= goal.y)), spec.goal, { timeout: spec.duration });
      } else {
        await page.waitForTimeout(spec.duration / 2); await shot(item, 'during');
        await page.waitForTimeout(spec.duration / 2);
      }
      if (mobile) await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
      else await page.mouse.up();
      await page.waitForTimeout(250);
      item.after = await page.evaluate(() => window.__terrain.snap());
      await shot(item, 'after');
      item.trace = await page.evaluate(() => { const r = window.__terrain; r.active = false; return { samples: r.samples, events: r.events }; });
      assert(item.trace.events.some(e => e.type === 'pointerdown' && e.trusted && e.target === 'CANVAS'), '未观察到真实画布按下');
      assert(item.trace.events.some(e => e.type === 'pointermove' && e.trusted), '未观察到真实拖动');
      if (spec.goal) {
        item.goalSample = item.trace.samples.find(s => s.map === 'dao' && (spec.goal.op === 'le' ? s.y <= spec.goal.y : s.y >= spec.goal.y));
        assert(item.goalSample, `门洞另一侧的脚点未达到 y ${spec.goal.op} ${spec.goal.y}`);
      }
      item.distance = Math.hypot(item.after.x - item.before.x, item.after.y - item.before.y);
      item.changedMap = item.after.map !== item.before.map;
    }
    assert.deepEqual(report.errors, [], 'console 和页面错误应为零');
    report.ok = true; // 仅证明观察步骤执行，具体地形结论需要人工查看截图和轨迹。
  } catch (e) {
    report.error = String(e.stack || e);
    if (page) {
      report.lastState = await page.evaluate(() => window.__terrain && window.__terrain.snap()).catch(() => null);
      await page.screenshot({ path: path.join(out, prefix + 'failure.png') }).catch(() => {});
    }
    process.exitCode = 1;
  } finally {
    if (cdp) await cdp.detach().catch(() => {});
    fs.writeFileSync(reportFile, JSON.stringify(report, null, 2));
    if (context) await context.close(); if (browser) await browser.close();
    console.log(JSON.stringify({ ok: report.ok, error: report.error, report: reportFile }, null, 2));
  }
})();

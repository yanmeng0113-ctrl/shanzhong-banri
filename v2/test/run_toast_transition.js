// 真实点击/触摸和键盘：在东院月洞门旁点击墙，再走过门返回小院，观察导航提示是否跨图残留。
// 单次只运行一个浏览器；场景重启仅作为测试前置，不代表自然抵达。
const fs = require('fs');
const path = require('path');
const assert = require('node:assert/strict');
const { chromium } = require(require.resolve('playwright', { paths: [path.join(__dirname, '../../test')] }));

const base = new URL(process.argv[2] || 'http://127.0.0.1:18943/');
const local = base.protocol === 'http:' && ['127.0.0.1', 'localhost'].includes(base.hostname);
assert((local || (process.env.ALLOW_PRODUCTION === '1' && base.origin === 'https://yunqi-shanzhong-v2.vercel.app')) &&
  base.pathname === '/' && !base.search && !base.hash && !base.username && !base.password, '仅允许本机或明确许可的生产站根地址');
const views = { desktop: [1280, 800], mobile390: [390, 844], mobile375: [375, 667] };
const view = process.env.VIEW || 'desktop';
assert(views[view], '未知尺寸');
const [width, height] = views[view], mobile = width < 500;
const out = path.join(__dirname, '../../shots');
fs.mkdirSync(out, { recursive: true });
const prefix = `toast-transition-${Date.now()}-${view}-`;
const file = path.join(out, prefix + 'report.json');
const report = { base: base.href, view, viewport: { width, height }, namespace: 'yq2t_', errors: [], screenshots: {},
  fixture: '隔离测试存档，重启世界至东院 (112,515)；等待已有进入提示消失。真实指针点击月洞门墙 (108,500)，出现提示后按住键盘左方向键走过门。',
  limitation: '定位为场景前置；手机尺寸以触摸点墙、键盘走动，不代表纯触屏操作；本次仅测试相邻东院和小院的快速切图，不代表从出生地自然行走，亦不证明所有“过不去”误报的原因。',
  ok: false };
console.log('REPORT', file);

(async () => {
  let browser, context, page;
  try {
    browser = await chromium.launch();
    context = await browser.newContext({ viewport: { width, height }, isMobile: mobile, hasTouch: mobile });
    page = await context.newPage();
    page.setDefaultTimeout(12000);
    page.on('console', m => { if (m.type() === 'error') report.errors.push(m.text()); });
    page.on('pageerror', e => report.errors.push(String(e)));
    const click = async selector => { const el = page.locator(selector).first(); if (mobile) await el.tap(); else await el.click(); };
    const shot = async name => { const f = path.join(out, prefix + name + '.png'); await page.screenshot({ path: f }); report.screenshots[name] = f; };
    const url = new URL(base); url.search = '?dev&reset&days=1&date=2026-11-13&hour=10';
    await page.goto(url.href); await page.waitForFunction(() => window.__booted);
    await page.fill('#nick', '山中客'); await click('#enter');
    if (await page.locator('#lookPicker').isVisible()) { await click('[data-look-id="m_short"]'); await click('#lookConfirm'); }
    await page.waitForFunction(() => window.__world && __world.hero);
    if (await page.locator('#tripSkip').isVisible()) await click('#tripSkip');
    if (await page.locator('#coachOk').isVisible()) await click('#coachOk');
    assert.equal(await page.evaluate(() => Store.NS), 'yq2t_', '必须使用隔离测试存档');
    assert.deepEqual(await page.evaluate(() => Object.keys(localStorage).filter(k => k.startsWith('yq2_'))), [], '不得创建正式存档');
    await page.evaluate(() => Game.game.scene.getScene('World').scene.restart({ map: 'east', spawn: { x: 112, y: 515, face: 'up' } }));
    await page.waitForFunction(() => window.__world && __world.mapId === 'east' && __world.hero);
    await page.waitForTimeout(4500); // 等待入场提示，不改变游戏状态或计时。
    report.route = await page.evaluate(() => {
      const w = __world, p = WorldPath.find(w.navMap, { x: w.hero.x, y: w.hero.y }, { x: 108, y: 500 });
      return { start: { x: w.hero.x, y: w.hero.y }, reached: p.reached, points: p.points };
    });
    assert.equal(report.route.reached, false, '选点必须被寻路判为不可达，否则本次无结论');
    assert(report.route.points.length, '必须有行走到最近点的路径');
    await page.evaluate(() => {
      const r = window.__toastTransition = { frames: [], pointerEvents: [], keyEvents: [], start: performance.now(), active: true };
      const snap = () => {
        const w = window.__world, el = document.getElementById('toast'), style = getComputedStyle(el);
        return { t: performance.now(), map: w && w.mapId, hero: w && w.hero ? { x: w.hero.x, y: w.hero.y } : null,
          toast: el.textContent, on: el.classList.contains('on'), opacity: +style.opacity, target: !!(w && w.target) };
      };
      r.snapshot = snap;
      const frame = () => { if (!r.active) return; r.frames.push(snap()); requestAnimationFrame(frame); };
      document.addEventListener('pointerdown', e => { if (r.active) r.pointerEvents.push({ t: performance.now(), trusted: e.isTrusted,
        type: e.pointerType, target: e.target && e.target.tagName, x: e.clientX, y: e.clientY, state: snap() }); }, true);
      document.addEventListener('keydown', e => { if (r.active && e.key === 'ArrowLeft') r.keyEvents.push({ t: performance.now(), trusted: e.isTrusted, key: e.key, state: snap() }); }, true);
      requestAnimationFrame(frame);
    });
    const tapWorld = async (x, y) => {
      const p = await page.evaluate(([x, y]) => {
        const scene = __world, c = scene.cameras.main, el = scene.game.canvas, r = el.getBoundingClientRect();
        const px = r.left + (x - c.worldView.x) * c.zoom * r.width / scene.scale.width;
        const py = r.top + (y - c.worldView.y) * c.zoom * r.height / scene.scale.height;
        const target = document.elementFromPoint(px, py);
        return { x: px, y: py, tag: target && target.tagName, id: target && target.id };
      }, [x, y]);
      assert(p.x >= 0 && p.x < width && p.y >= 0 && p.y < height && p.tag === 'CANVAS', `目标被遮挡或不可见：${JSON.stringify(p)}`);
      if (mobile) await page.touchscreen.tap(p.x, p.y); else await page.mouse.click(p.x, p.y);
      return p;
    };
    await shot('before');
    report.blockedPoint = await tapWorld(108, 500);
    await page.waitForFunction(() => document.getElementById('toast').classList.contains('on') &&
      document.getElementById('toast').textContent.includes('那里过不去'), null, { timeout: 12000, polling: 'raf' });
    // 先发出真实按键，再等待门开始过渡并释放；期间不截屏或作额外页面往返，以免提示自然到期。
    await page.keyboard.down('ArrowLeft');
    try { await page.waitForFunction(() => (__world.mapId === 'east' && __world._routeTransition) || __world.mapId === 'court', null, { timeout: 10000, polling: 'raf' }); }
    finally { await page.keyboard.up('ArrowLeft'); }
    await page.waitForFunction(() => window.__world && __world.mapId === 'court', null, { timeout: 10000, polling: 'raf' });
    report.afterTransition = await page.evaluate(() => __toastTransition.snapshot());
    await shot('court');
    report.capture = await page.evaluate(() => { const r = __toastTransition; r.active = false; return { frames: r.frames, pointerEvents: r.pointerEvents, keyEvents: r.keyEvents }; });
    const blockedFrame = report.capture.frames.find(f => f.map === 'east' && f.on && f.toast.includes('那里过不去'));
    const courtFrame = report.capture.frames.find(f => f.map === 'court');
    assert(blockedFrame && courtFrame, '必须观测到源地图提示和目标地图');
    assert(report.capture.pointerEvents.some(e => e.trusted && e.target === 'CANVAS'), '点击墙面必须为可信画布指针事件');
    assert(report.capture.keyEvents.some(e => e.trusted && e.key === 'ArrowLeft'), '经过出口必须使用可信键盘按键');
    assert.deepEqual(report.errors, [], 'console/pageerror 必须为零');
    report.elapsedMs = courtFrame.t - blockedFrame.t;
    report.residual = courtFrame.on && courtFrame.toast.includes('那里过不去');
    // 如切图太慢，旧提示已经自然到期，不能把该结果当作修复证据。
    if (report.elapsedMs >= 3000) { report.inconclusive = true; report.reason = '切图耗时接近提示的 3200ms 到期时间'; process.exitCode = 1; }
    else { report.ok = !report.residual; if (report.residual) { report.reason = '导航提示在进入小院时仍处于显示状态'; process.exitCode = 1; } }
  } catch (e) {
    report.inconclusive = true; report.error = String(e.stack || e); process.exitCode = 1;
    if (page) {
      report.capture = await page.evaluate(() => { const r = window.__toastTransition; if (!r) return null; r.active = false; return { frames: r.frames, pointerEvents: r.pointerEvents, keyEvents: r.keyEvents }; }).catch(() => null);
      report.lastState = await page.evaluate(() => window.__toastTransition && __toastTransition.snapshot()).catch(() => null);
      await shotFailure(page, report, out, prefix);
    }
  } finally {
    fs.writeFileSync(file, JSON.stringify(report, null, 2));
    if (context) await context.close(); if (browser) await browser.close();
    console.log(JSON.stringify({ ok: report.ok, residual: report.residual, inconclusive: report.inconclusive, reason: report.reason, error: report.error, report: file }, null, 2));
  }
})();

async function shotFailure(page, report, out, prefix) {
  const f = path.join(out, prefix + 'failure.png');
  try { await page.screenshot({ path: f }); report.screenshots.failure = f; } catch (_) {}
}

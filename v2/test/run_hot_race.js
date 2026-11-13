// 池塘与阿墨热点竞态诊断。真实指针按住按钮时用键盘移动；不伪造 DOM 事件。
// 每次只启动一个浏览器；仅场景/出生点前置，不作为完整行路证据。
const fs = require('fs');
const path = require('path');
const assert = require('node:assert/strict');
const { chromium } = require(require.resolve('playwright', { paths: [path.join(__dirname, '../../test')] }));

const base = new URL(process.argv[2] || 'http://127.0.0.1:18943/');
assert((base.protocol === 'http:' && ['127.0.0.1', 'localhost'].includes(base.hostname)) ||
  (process.env.ALLOW_PRODUCTION === '1' && base.origin === 'https://yunqi-shanzhong-v2.vercel.app'), '仅允许本机或显式许可的 v2 生产站');
assert(base.pathname === '/' && !base.search && !base.hash && !base.username && !base.password, '请使用站点根地址');
const views = { desktop: [1280, 800], mobile390: [390, 844], mobile375: [375, 667] };
const name = process.env.VIEW || 'desktop';
assert(views[name], '未知 VIEW');
const [width, height] = views[name];
const mobile = width < 500;
const out = path.join(__dirname, '../../shots');
fs.mkdirSync(out, { recursive: true });
const prefix = 'hot-race-' + Date.now() + '-' + name + '-';
const reportFile = path.join(out, prefix + 'report.json');
const report = { base: base.href, viewport: { name, width, height }, namespace: 'yq2t_',
  fixture: '登录后仅重启至小院 (150,624)；此位置为测试前置，不代表自然到达。随后使用真实指针按住互动按钮和键盘向上移动，观察池塘/阿墨目标切换。手机使用 Chromium 原生触摸协议及键盘；不代表纯触屏用户操作。',
  limitations: '这是主动制造按下与松开之间角色移动的竞态实验，不说明普通静止点击一定会复现；日志仅观察，不改动游戏状态、计时或事件处理。',
  errors: [], screenshots: {}, expected: '按下时显示钓鱼，松开后不应打开阿墨；可以执行原目标或安全取消。' };
console.log('REPORT', reportFile);

(async () => {
  let browser, context, page, cdp, held = false;
  try {
    browser = await chromium.launch();
    context = await browser.newContext({ viewport: { width, height }, isMobile: mobile, hasTouch: mobile });
    page = await context.newPage();
    page.setDefaultTimeout(12000);
    page.on('console', m => { if (m.type() === 'error') report.errors.push(m.text()); });
    page.on('pageerror', e => report.errors.push(String(e)));
    const click = async selector => { const l = page.locator(selector).first(); if (mobile) await l.tap(); else await l.click(); };
    const shot = async label => { const f = path.join(out, prefix + label + '.png'); await page.screenshot({ path: f }); report.screenshots[label] = f; };
    const url = new URL(base); url.search = '?dev&reset&days=1&date=2026-11-13&hour=10';
    await page.goto(url.href); await page.waitForFunction(() => window.__booted);
    await page.fill('#nick', '山中客'); await click('#enter');
    if (await page.locator('#lookPicker').isVisible()) { await click('[data-look-id="m_short"]'); await click('#lookConfirm'); }
    await page.waitForFunction(() => window.__world && __world.hero);
    if (await page.locator('#tripSkip').isVisible()) await click('#tripSkip');
    if (await page.locator('#coachOk').isVisible()) await click('#coachOk');
    assert.equal(await page.evaluate(() => Store.NS), 'yq2t_', '只能使用隔离测试存档');
    assert.deepEqual(await page.evaluate(() => Object.keys(localStorage).filter(k => k.startsWith('yq2_'))), [], '不得写入正式存档');
    await page.evaluate(() => Game.game.scene.getScene('World').scene.restart({ map: 'court', spawn: { x: 150, y: 624, face: 'up' } }));
    await page.waitForFunction(() => window.__world && __world.mapId === 'court' && __world.hero && __world.hot && __world.hot.id === 'pond' && !document.getElementById('act').classList.contains('hidden'));
    await page.waitForTimeout(400); // 等待入场淡入与按钮布局稳定，不暂停游戏。
    const before = await page.evaluate(() => {
      const w = __world, a = document.getElementById('act'), r = a.getBoundingClientRect();
      return { map: w.mapId, x: w.hero.x, y: w.hero.y, hot: w.hot && w.hot.id, text: a.textContent,
        hidden: a.classList.contains('hidden'), rect: { x: r.x, y: r.y, width: r.width, height: r.height } };
    });
    report.before = before;
    assert.equal(before.hot, 'pond', '实验按下前必须实际显示钓鱼热点');
    assert.match(before.text, /钓鱼/, '实验按下前按钮文案必须为钓鱼');
    assert(before.rect.width > 0 && before.rect.height > 0, '互动按钮必须可见');
    const x = before.rect.x + before.rect.width / 2, y = before.rect.y + before.rect.height / 2;
    report.pointer = { x, y, type: mobile ? 'cdp-touch' : 'mouse' };
    await page.evaluate(([px, py]) => {
      const rec = window.__hotRace = { frames: [], events: [], active: true, point: { x: px, y: py } };
      const snap = () => {
        const w = window.__world, a = document.getElementById('act'), e = document.elementFromPoint(px, py), r = a.getBoundingClientRect();
        return { t: performance.now(), map: w && w.mapId, x: w && w.hero && w.hero.x, y: w && w.hero && w.hero.y,
          hot: w && w.hot && w.hot.id, selectedHot: w && w._selectedHot && w._selectedHot.id,
          text: a.textContent, hidden: a.classList.contains('hidden'), rect: { x: r.x, y: r.y, width: r.width, height: r.height },
          atPoint: e && { tag: e.tagName, id: e.id, className: typeof e.className === 'string' ? e.className : '' },
          mg: Game.mg, dialogOpen: Dialog.open, dialogWho: Dialog.open ? Dialog.who : null };
      };
      rec.snapshot = snap;
      const frame = () => { if (!rec.active) return; rec.frames.push(snap()); requestAnimationFrame(frame); };
      for (const type of ['pointerdown', 'pointerup', 'click']) document.addEventListener(type, event => {
        if (!rec.active) return;
        const target = event.target, inAct = !!(target && target.closest && target.closest('#act'));
        rec.events.push({ type, trusted: event.isTrusted, pointerType: event.pointerType || null, inAct,
          target: target && { tag: target.tagName, id: target.id }, snapshot: snap() });
        if (type === 'click') setTimeout(() => rec.events.push({ type: 'after-click', snapshot: snap() }), 0);
      }, true);
      requestAnimationFrame(frame);
    }, [x, y]);
    await shot('before');
    if (mobile) { cdp = await context.newCDPSession(page); await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ id: 1, x, y }] }); }
    else { await page.mouse.move(x, y); await page.mouse.down(); }
    held = true;
    await page.keyboard.down('ArrowUp');
    try {
      await page.waitForFunction(() => __world.hot && __world.hot.id === 'npc_amo', null, { timeout: 5000, polling: 'raf' });
    } finally { await page.keyboard.up('ArrowUp'); }
    report.heldState = await page.evaluate(() => window.__hotRace.snapshot());
    if (mobile) await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    else await page.mouse.up();
    held = false;
    await page.waitForTimeout(350);
    report.after = await page.evaluate(() => window.__hotRace.snapshot());
    await shot('after');
    report.capture = await page.evaluate(() => { const r = window.__hotRace; r.active = false; return { point: r.point, frames: r.frames, events: r.events }; });
    const down = report.capture.events.find(e => e.type === 'pointerdown' && e.inAct);
    const clickEvent = report.capture.events.find(e => e.type === 'click' && e.inAct);
    report.observed = { pressedFishing: !!down && down.snapshot.hot === 'pond' && /钓鱼/.test(down.snapshot.text),
      changedDuringHold: report.heldState.hot === 'npc_amo', clickReachedButton: !!clickEvent,
      openedAmo: report.after.dialogOpen && report.after.dialogWho === 'amo', startedFishing: report.after.mg === 'fishing' };
    assert(down && down.trusted, '必须记录到达按钮的真实指针按下事件');
    assert(report.observed.pressedFishing, '按下时必须是钓鱼文案和热点');
    assert(report.observed.changedDuringHold, '按住期间必须通过真实移动跨过目标分界');
    assert(clickEvent && clickEvent.trusted, '必须记录到达按钮的真实 click；若目标移位导致未触发，实验不具结论');
    assert.deepEqual(report.errors, [], 'console/pageerror 必须为零');
    report.reproduced = !!report.observed.openedAmo;
    report.passed = !report.reproduced;
    if (report.reproduced) { report.error = '复现：按下钓鱼后松开却打开阿墨对话'; process.exitCode = 1; }
  } catch (e) {
    report.error = String(e.stack || e); report.inconclusive = true; process.exitCode = 1;
    if (page) {
      report.capture = await page.evaluate(() => { const r = window.__hotRace; if (!r) return null; r.active = false; return { point: r.point, frames: r.frames, events: r.events }; }).catch(() => null);
      report.lastState = await page.evaluate(() => window.__hotRace && window.__hotRace.snapshot()).catch(() => null);
      const f = path.join(out, prefix + 'failure.png'); await page.screenshot({ path: f }).catch(() => {}); report.screenshots.failure = f;
    }
  } finally {
    if (page) { await page.keyboard.up('ArrowUp').catch(() => {}); if (held) { if (mobile && cdp) await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }).catch(() => {}); else await page.mouse.up().catch(() => {}); } }
    if (cdp) await cdp.detach().catch(() => {});
    fs.writeFileSync(reportFile, JSON.stringify(report, null, 2));
    if (context) await context.close(); if (browser) await browser.close();
    console.log(JSON.stringify({ passed: report.passed || false, reproduced: report.reproduced || false, inconclusive: report.inconclusive || false, error: report.error, report: reportFile }, null, 2));
  }
})();

// 正常互动回归：分别从固定场景前置，使用真实鼠标/触摸或键盘打开钓鱼和阿墨。
// 每次只启动一个浏览器；不同用例依次创建隔离上下文，不验证自然行路。
const fs = require('fs');
const path = require('path');
const assert = require('node:assert/strict');
const { chromium } = require(require.resolve('playwright', { paths: [path.join(__dirname, '../../test')] }));

const base = new URL(process.argv[2] || 'http://127.0.0.1:18943/');
assert((base.protocol === 'http:' && ['127.0.0.1', 'localhost'].includes(base.hostname)) ||
  (process.env.ALLOW_PRODUCTION === '1' && base.origin === 'https://yunqi-shanzhong-v2.vercel.app'), '仅允许本机或显式许可的 v2 生产站');
assert(base.pathname === '/' && !base.search && !base.hash && !base.username && !base.password, '请使用站点根地址');
const views = { desktop: [1280, 800], mobile390: [390, 844], mobile375: [375, 667] };
const view = process.env.VIEW || 'desktop';
assert(views[view], '未知 VIEW');
const [width, height] = views[view], mobile = width < 500;
const out = path.join(__dirname, '../../shots');
fs.mkdirSync(out, { recursive: true });
const prefix = 'act-normal-' + Date.now() + '-' + view + '-';
const reportFile = path.join(out, prefix + 'report.json');
const report = { ok: false, base: base.href, viewport: { view, width, height }, cases: [],
  fixture: '每项使用独立隔离存档登录，重启至小院指定坐标后以真实鼠标、触摸或键盘激活互动；直接定位是测试前置，不代表自然行路。',
  limitation: '移动尺寸触摸在 Chromium 模拟，不代表真实手机；键盘用例程序设焦后发送真实键盘事件，不代表键盘导航完整路径。' };
console.log('REPORT', reportFile);

(async () => {
  let browser, context, page, active;
  try {
    browser = await chromium.launch();
    for (const target of [
      { id: 'pond', x: 150, y: 624, label: /钓鱼/ },
      { id: 'npc_amo', x: 150, y: 610, label: /阿墨/ }
    ]) for (const input of [mobile ? 'touch' : 'mouse', 'button-keyboard', 'world-keyboard']) {
      active = { target: target.id, input, ok: false, errors: [], screenshots: {} };
      report.cases.push(active);
      context = await browser.newContext({ viewport: { width, height }, isMobile: mobile, hasTouch: mobile });
      page = await context.newPage();
      page.setDefaultTimeout(12000);
      page.on('console', m => { if (m.type() === 'error') active.errors.push(m.text()); });
      page.on('pageerror', e => active.errors.push(String(e)));
      const click = async selector => mobile ? page.locator(selector).first().tap() : page.locator(selector).first().click();
      const shot = async suffix => {
        const f = path.join(out, prefix + target.id + '-' + input + '-' + suffix + '.png');
        await page.screenshot({ path: f }); active.screenshots[suffix] = f;
      };
      const url = new URL(base); url.search = '?dev&reset&days=1&date=2026-11-13&hour=10';
      await page.goto(url.href); await page.waitForFunction(() => window.__booted);
      await page.fill('#nick', '山中客'); await click('#enter');
      if (await page.locator('#lookPicker').isVisible()) { await click('[data-look-id="m_short"]'); await click('#lookConfirm'); }
      await page.waitForFunction(() => window.__world && __world.hero);
      if (await page.locator('#tripSkip').isVisible()) await click('#tripSkip');
      if (await page.locator('#coachOk').isVisible()) await click('#coachOk');
      assert.equal(await page.evaluate(() => Store.NS), 'yq2t_', '必须使用隔离测试存档');
      assert.deepEqual(await page.evaluate(() => Object.keys(localStorage).filter(k => k.startsWith('yq2_'))), [], '不得写入正式存档');
      await page.evaluate(({ x, y }) => Game.game.scene.getScene('World').scene.restart({ map: 'court', spawn: { x, y, face: 'up' } }), target);
      await page.waitForFunction(id => window.__world && __world.mapId === 'court' && __world.hero && __world.hot && __world.hot.id === id && !document.getElementById('act').classList.contains('hidden'), target.id);
      await page.waitForTimeout(400); // 入场淡入结束，游戏时钟保持运行。
      active.before = await page.evaluate(() => ({ hot: __world.hot && __world.hot.id, text: document.getElementById('act').textContent, x: __world.hero.x, y: __world.hero.y }));
      assert.equal(active.before.hot, target.id); assert.match(active.before.text, target.label);
      await page.evaluate(() => {
        window.__actNormalEvents = [];
        for (const type of ['pointerdown', 'click', 'keydown']) document.addEventListener(type, e => {
          if (type === 'keydown' || (e.target && e.target.closest && e.target.closest('#act'))) {
            window.__actNormalEvents.push({ type, trusted: e.isTrusted, detail: e.detail, key: e.key || null,
              pointerType: e.pointerType || null, target: e.target && e.target.id, hot: window.__world && __world.hot && __world.hot.id });
          }
        }, true);
      });
      await shot('before');
      if (input === 'button-keyboard') { await page.locator('#act').focus(); await page.keyboard.press('Enter'); }
      else if (input === 'world-keyboard') { await page.evaluate(() => document.activeElement && document.activeElement.blur()); await page.keyboard.press('e'); }
      else await click('#act');
      if (target.id === 'pond') await page.waitForFunction(() => Game.mg === 'fishing' && window.__fishing);
      else await page.waitForFunction(() => Dialog.open && Dialog.who === 'amo');
      active.after = await page.evaluate(() => ({ game: Game.mg, dialogOpen: Dialog.open, dialogWho: Dialog.who, events: window.__actNormalEvents }));
      await shot('after');
      if (input === 'world-keyboard') assert(active.after.events.some(e => e.type === 'keydown' && e.trusted && e.key.toLowerCase() === 'e'), '缺少可信世界快捷键');
      else if (input === 'button-keyboard') {
        // 游戏的统一键盘处理器将可信 keydown 转为 button.click()，后者按浏览器规范是不可信事件。
        assert(active.after.events.some(e => e.type === 'keydown' && e.trusted && e.target === 'act' && e.key === 'Enter'), '缺少按钮上的可信 Enter');
        assert(active.after.events.some(e => e.type === 'click' && e.target === 'act' && e.detail === 0), '缺少键盘触发的按钮 click');
      }
      else assert(active.after.events.some(e => e.type === 'pointerdown' && e.trusted && e.pointerType === input), '缺少可信指针事件');
      if (target.id === 'pond') assert.equal(active.after.game, 'fishing');
      else { assert.equal(active.after.dialogWho, 'amo'); assert(!active.after.game); }
      assert.deepEqual(active.errors, [], 'console/pageerror 必须为零');
      active.ok = true;
      await context.close(); context = null; page = null;
    }
    report.ok = true;
  } catch (e) {
    report.error = String(e.stack || e); process.exitCode = 1;
    if (active) active.error = report.error;
    if (page) {
      if (active) active.lastState = await page.evaluate(() => ({ hot: window.__world && __world.hot && __world.hot.id, game: window.Game && Game.mg, dialogOpen: window.Dialog && Dialog.open, dialogWho: window.Dialog && Dialog.who, events: window.__actNormalEvents || [] })).catch(() => null);
      const f = path.join(out, prefix + 'failure.png'); await page.screenshot({ path: f }).catch(() => {});
      if (active) active.screenshots.failure = f;
    }
  } finally {
    fs.writeFileSync(reportFile, JSON.stringify(report, null, 2));
    if (context) await context.close(); if (browser) await browser.close();
    console.log(JSON.stringify({ ok: report.ok, cases: report.cases.map(c => ({ target: c.target, input: c.input, ok: c.ok, error: c.error })), error: report.error, report: reportFile }, null, 2));
  }
})();

// 八段锦方向按钮专项：仅记录真实指针/键盘事件及游戏时序，不修改计时、节拍或计分。
// 每个用例独立非持久化上下文；只运行一个浏览器。移动视口为 Chromium 模拟触摸，不是真机。
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const { chromium } = require(require.resolve('playwright', { paths: [path.join(__dirname, '../../test')] }));

const base = new URL(process.argv[2] || 'http://127.0.0.1:18943/');
const local = base.protocol === 'http:' && ['localhost', '127.0.0.1'].includes(base.hostname);
const production = process.env.ALLOW_PRODUCTION === '1' && base.origin === 'https://yunqi-shanzhong-v2.vercel.app';
assert((local || production) && base.pathname === '/' && !base.search && !base.hash && !base.username && !base.password,
  '仅允许本地或显式许可的 v2 生产站根地址');
const views = { desktop: [1280, 800], mobile390: [390, 844], mobile375: [375, 667], wide1024: [1024, 572] };
const view = process.env.VIEW || 'desktop';
assert(views[view], 'VIEW 只能是 desktop、mobile390、mobile375 或 wide1024');
const [width, height] = views[view];
const mobile = view === 'mobile390' || view === 'mobile375';
const out = path.join(__dirname, '../../shots');
fs.mkdirSync(out, { recursive: true });
const prefix = `taiji-pad-${Date.now()}-${view}-`;
const reportFile = path.join(out, prefix + 'report.json');
const report = { ok: false, base: base.href, viewport: { view, width, height }, cases: [],
  fixture: '每项独立非持久化浏览器上下文，?dev 测试存档；登录后 Game.startMinigame("taiji") 直接进入为场景前置。之后使用可信鼠标/模拟触摸或 Tab、Enter/空格，不改游戏时钟、拍序、方向或分数。',
  limitation: '为选择按钮读取当前方向和状态；等待、跨进程取样和截图可能导致跨拍，事件未到预期拍时标记无结论。移动尺寸为 Chromium 模拟触摸和键盘，不代表实体手机、自然到达或真人手感。', errors: [] };
console.log('REPORT', reportFile);

function inconclusive(message) { const e = new Error(message); e.inconclusive = true; throw e; }
function check(condition, message) { if (!condition) throw new Error(message); }

(async () => {
  let browser, context, page, cdp, pointerHeld = false;
  try {
    browser = await chromium.launch();
    const run = async (id, exercise) => {
      const item = { id, ok: false, errors: [], screenshots: {} }; report.cases.push(item);
      try {
        context = await browser.newContext({ viewport: { width, height }, isMobile: mobile, hasTouch: mobile });
        page = await context.newPage();
        page.setDefaultTimeout(12000);
        page.on('console', m => { if (m.type() === 'error') item.errors.push(m.text()); });
        page.on('pageerror', e => item.errors.push(String(e)));
        const click = async selector => mobile ? page.locator(selector).first().tap() : page.locator(selector).first().click();
        const url = new URL(base); url.search = '?dev&reset&days=1&date=2026-11-13&hour=10';
        await page.goto(url.href, { waitUntil: 'domcontentloaded' });
        await page.waitForFunction(() => window.__booted);
        await page.locator('#nick').fill('山中客'); await click('#enter');
        if (await page.locator('#lookPicker').isVisible()) { await click('[data-look-id="m_short"]'); await click('#lookConfirm'); }
        await page.waitForFunction(() => window.__world && __world.hero);
        if (await page.locator('#tripSkip').isVisible()) await click('#tripSkip');
        if (await page.locator('#coachOk').isVisible()) await click('#coachOk');
        assert.equal(await page.evaluate(() => Store.NS), 'yq2t_', '须使用测试命名空间');
        assert.deepEqual(await page.evaluate(() => Object.keys(localStorage).filter(k => k.startsWith('yq2_'))), [], '不能写正式存档');
        await page.evaluate(() => Game.startMinigame('taiji')); // 仅场景前置。
        await page.waitForFunction(() => Game.mg === 'taiji' && window.__taiji && __taiji.state === 'ready');
        await page.evaluate(() => {
          const rec = window.__padProbe = { events: [] };
          rec.snap = () => { const s = window.__taiji, c = s && s.cur; return {
            perf: performance.now(), sceneNow: s && s.time.now, state: s && s.state, i: s && s.i,
            direction: c && c.d, done: c && c.done, elapsed: c ? s.time.now - c.t0 : null,
            win: s && s.WIN, score: s && s.ok, log: s ? [...s.log] : [],
            cue: s && s.cue ? s.cue.innerText : null,
            focus: document.activeElement && document.activeElement.dataset ? document.activeElement.dataset.d || null : null
          }; };
          for (const type of ['pointerdown', 'pointerup', 'click', 'keydown', 'keyup']) document.addEventListener(type, e => {
            const button = e.target && e.target.closest && e.target.closest('.taiji-pad button');
            if (!button) return;
            rec.events.push({ type, trusted: e.isTrusted, detail: e.detail, pointerType: e.pointerType || null,
              key: e.key || null, target: button.dataset.d, before: rec.snap() });
          }, true);
        });
        await click('#mgBtnRow button[data-id="go"]');
        await page.locator('.taiji-pad button[data-d="up"]').waitFor({ state: 'visible' });
        if (mobile) cdp = await context.newCDPSession(page);
        const get = () => page.evaluate(() => window.__padProbe.snap());
        const events = () => page.evaluate(() => window.__padProbe.events);
        const point = async direction => {
          const box = await page.locator(`.taiji-pad button[data-d="${direction}"]`).boundingBox();
          assert(box && box.width > 0 && box.height > 0, '方向按钮不可见');
          return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
        };
        const down = async p => {
          if (mobile) await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ id: 1, ...p }] });
          else { await page.mouse.move(p.x, p.y); await page.mouse.down(); }
          pointerHeld = true;
        };
        const up = async () => {
          if (mobile) await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
          else await page.mouse.up();
          pointerHeld = false;
        };
        await exercise({ item, page, get, events, point, down, up });
        item.final = await get(); item.events = await events();
        assert.deepEqual(item.errors, [], 'console/pageerror 必须为零');
        assert.deepEqual(await page.evaluate(() => Object.keys(localStorage).filter(k => k.startsWith('yq2_'))), [], '不得写正式存档');
        item.ok = true;
      } catch (e) {
        item.error = String(e.stack || e); item.inconclusive = !!e.inconclusive;
        if (page) {
          item.final = await page.evaluate(() => window.__padProbe && window.__padProbe.snap()).catch(() => null);
          item.events = await page.evaluate(() => window.__padProbe && window.__padProbe.events).catch(() => null);
          const file = path.join(out, prefix + id + '-failure.png');
          await page.screenshot({ path: file }).then(() => { item.screenshots.failure = file; }).catch(() => {});
        }
      } finally {
        if (pointerHeld && page) {
          if (mobile && cdp) await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }).catch(() => {});
          else await page.mouse.up().catch(() => {});
          pointerHeld = false;
        }
        if (cdp) await cdp.detach().catch(() => {}); cdp = null;
        if (context) await context.close(); context = null; page = null;
      }
    };
    const save = async (page, item, label) => {
      const file = path.join(out, prefix + item.id + '-' + label + '.png');
      await page.screenshot({ path: file }); item.screenshots[label] = file;
    };
    const validEvent = (event, direction, beat) => event && event.trusted && event.target === direction &&
      event.before.state === 'play' && event.before.i === beat && event.before.direction === (beat === 0 ? 'up' : 'right') &&
      !event.before.done && event.before.elapsed >= 0 && event.before.elapsed < event.before.win;

    await run('pointer-once', async ({ item, page, get, events, point, down, up }) => {
      const p = await point('up');
      await page.waitForFunction(() => __taiji.state === 'play' && __taiji.i === 0 && __taiji.cur && __taiji.cur.d === 'up' && !__taiji.cur.done, null, { timeout: 7000 });
      item.before = await get(); await down(p); await up();
      await page.waitForTimeout(100); item.after = await get(); item.events = await events();
      const pd = item.events.find(e => e.type === 'pointerdown'), ck = item.events.find(e => e.type === 'click');
      if (!validEvent(pd, 'up', 0) || !ck || !ck.trusted || ck.target !== 'up' || ck.detail !== 1 || item.after.i !== 0) inconclusive('真实指针事件未在第1拍窗口内完整送达，或采样已跨拍');
      check(item.after.score === pd.before.score + 1 && item.after.log.length === pd.before.log.length + 1 && item.after.log[0] === 1, '正确指针应只计一次分');
      check(/稍候，准备下一式/.test(item.after.cue), '正确输入后应显示等待文案');
      await save(page, item, 'after');
    });

    await run('hold-across-next', async ({ item, page, get, events, point, down, up }) => {
      // 第1拍为上、第2拍为右。第1拍按住“右”不计分；第2拍松开若错误处理 click 才会误计。
      const p = await point('right');
      await page.waitForFunction(() => __taiji.state === 'play' && __taiji.i === 0 && __taiji.cur && __taiji.cur.d === 'up' && !__taiji.cur.done, null, { timeout: 7000 });
      item.before = await get(); await down(p);
      await page.waitForFunction(() => __taiji.state === 'play' && __taiji.i === 1 && __taiji.cur && __taiji.cur.d === 'right' && !__taiji.cur.done && __taiji.time.now - __taiji.cur.t0 < 1000, null, { timeout: 7000 });
      item.beforeRelease = await get(); await up(); await page.waitForTimeout(100);
      item.after = await get(); item.events = await events();
      const pd = item.events.find(e => e.type === 'pointerdown'), pu = item.events.find(e => e.type === 'pointerup'), ck = item.events.find(e => e.type === 'click');
      if (!validEvent(pd, 'right', 0) || !validEvent(pu, 'right', 1) || !validEvent(ck, 'right', 1) || ck.detail !== 1 || item.after.i !== 1) inconclusive('长按松手或 click 未在下一拍窗口内送达，无法判断');
      check(item.after.score === 0 && item.after.log.length === 1 && item.after.log[0] === 0 && !item.after.done, '上一拍指针松开不应计入下一拍');
      await save(page, item, 'after');
    });

    for (const [id, key] of [['keyboard-enter', 'Enter'], ['keyboard-space', 'Space']]) {
      await run(id, async ({ item, page, get, events }) => {
        // 使用真实 Tab 循环到上方向按钮，再等待实际出现的上方向拍。
        item.tabCount = 0;
        while (item.tabCount < 30 && !await page.evaluate(() => document.activeElement && document.activeElement.matches('.taiji-pad button[data-d="up"]'))) {
          await page.keyboard.press('Tab'); item.tabCount++;
        }
        if (!await page.evaluate(() => document.activeElement && document.activeElement.matches('.taiji-pad button[data-d="up"]'))) inconclusive('真实 Tab 未能在套动作结束前聚焦上方向按钮');
        await page.waitForFunction(() => __taiji.state === 'done' || (__taiji.state === 'play' && __taiji.cur && __taiji.cur.d === 'up' && !__taiji.cur.done && __taiji.time.now - __taiji.cur.t0 < 1000), null, { timeout: 18000 });
        item.before = await get();
        if (item.before.state !== 'play' || item.before.direction !== 'up' || item.before.done) inconclusive('焦点准备完毕时已无可用的上方向拍');
        await page.keyboard.press(key); await page.waitForTimeout(100);
        item.after = await get(); item.events = await events();
        const kd = item.events.find(e => e.type === 'keydown' && e.key === (key === 'Space' ? ' ' : 'Enter'));
        const ck = item.events.find(e => e.type === 'click' && e.detail === 0);
        if (!kd || !kd.trusted || kd.target !== 'up' || !ck || ck.target !== 'up' || kd.before.i !== item.before.i || kd.before.done || item.after.i !== item.before.i) inconclusive('可信键盘输入或对应 click 未在同一有效拍送达');
        check(item.after.score === kd.before.score + 1 && item.after.log.length === kd.before.log.length + 1, '键盘激活应准确计分一次');
        check(/稍候，准备下一式/.test(item.after.cue), '键盘激活后应显示等待文案');
        await save(page, item, 'after');
      });
    }
    report.ok = report.cases.length === 4 && report.cases.every(c => c.ok);
    if (!report.ok) process.exitCode = 1;
  } catch (error) {
    report.error = String(error.stack || error); process.exitCode = 1;
  } finally {
    if (context) await context.close().catch(() => {});
    if (browser) await browser.close().catch(() => {});
    fs.writeFileSync(reportFile, JSON.stringify(report, null, 2));
    console.log(JSON.stringify({ ok: report.ok, cases: report.cases.map(c => ({ id: c.id, ok: c.ok, inconclusive: c.inconclusive, error: c.error })), error: report.error, report: reportFile }, null, 2));
  }
})().catch(error => { console.error(error); process.exitCode = 1; });

// 撞钟结果排序诊断：场景测试前置，按住/松开均使用真实浏览器鼠标或模拟触摸。
// 请与其他 Playwright 脚本串行运行；VIEW=desktop|mobile390|mobile375|wide1024。
const fs = require('fs');
const path = require('path');
const assert = require('node:assert/strict');
const { chromium } = require(require.resolve('playwright', { paths: [path.join(__dirname, '../../test')] }));

const base = new URL(process.argv[2] || 'http://127.0.0.1:18943/');
assert((base.protocol === 'http:' && ['127.0.0.1', 'localhost'].includes(base.hostname)) ||
  (process.env.ALLOW_PRODUCTION === '1' && base.origin === 'https://yunqi-shanzhong-v2.vercel.app'), '仅允许本机或明确许可的 v2 生产站');
assert(base.pathname === '/' && !base.search && !base.hash && !base.username && !base.password, '请使用站点根地址');
const views = { desktop: [1280, 800], mobile390: [390, 844], mobile375: [375, 667], wide1024: [1024, 572] };
const view = process.env.VIEW || 'desktop';
assert(views[view], '未知 VIEW');
const [width, height] = views[view], mobile = width < 500;
const rawHoldMs = process.env.BELL_HOLD_MS || '200,375,600';
assert(/^\d+,\d+,\d+$/.test(rawHoldMs), 'BELL_HOLD_MS 需为三个逗号分隔的整数毫秒数');
const holdTimes = rawHoldMs.split(',').map(Number);
assert(holdTimes.every(n => Number.isSafeInteger(n) && n >= 0 && n <= 2000), '每次等待必须在 0–2000 毫秒内');
const output = path.join(__dirname, '../../shots');
fs.mkdirSync(output, { recursive: true });
const prefix = `bell-best-${Date.now()}-${view}-`, reportFile = path.join(output, prefix + 'report.json');
const report = {
  base: base.href, view, viewport: { width, height }, namespace: 'yq2t_', requestedHoldTimesMs: holdTimes, errors: [], attempts: [], screenshots: {},
  fixture: '新隔离存档登录后直接进入撞钟场景；该场景前置不代表自然到达。力度随游戏自然计时变化，脚本按固定等待时间发送真实鼠标或模拟触摸按下、松开，不在按住期间读取页面状态。',
  limitation: '只观察本次尝试；固定等待及浏览器、系统调度可能使松手跨过目标区间。移动尺寸为 Chromium 模拟触摸，不是真机；pointerup 记录在 document 捕获阶段，实际结算以 strikes 为准。',
  ok: false, inconclusive: true, reproduced: false
};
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
    const click = async selector => mobile ? page.locator(selector).first().tap() : page.locator(selector).first().click();
    const shot = async label => { const f = path.join(output, prefix + label + '.png'); await page.screenshot({ path: f }); report.screenshots[label] = f; };
    const url = new URL(base); url.search = '?dev&reset&days=1&date=2026-11-13&hour=10';
    await page.goto(url.href); await page.waitForFunction(() => window.__booted);
    await page.fill('#nick', '山中客'); await click('#enter');
    if (await page.locator('#lookPicker').isVisible()) { await click('[data-look-id="m_short"]'); await click('#lookConfirm'); }
    await page.waitForFunction(() => window.__world && __world.hero);
    if (await page.locator('#tripSkip').isVisible()) await click('#tripSkip');
    if (await page.locator('#coachOk').isVisible()) await click('#coachOk');
    assert.equal(await page.evaluate(() => Store.NS), 'yq2t_', '需要隔离测试存档');
    assert.deepEqual(await page.evaluate(() => Object.keys(localStorage).filter(k => k.startsWith('yq2_'))), [], '不得写入正式存档');
    await page.evaluate(() => Game.startMinigame('bell'));
    await page.waitForFunction(() => Game.mg === 'bell' && window.__bell && __bell.state === 'idle');
    await page.waitForTimeout(400); // 等待场景淡入，不修改游戏计时。
    const point = await page.evaluate(() => {
      const canvas = document.querySelector('#game canvas'), r = canvas.getBoundingClientRect();
      for (const [fx, fy] of [[.5,.55],[.3,.55],[.7,.55],[.5,.7],[.3,.7],[.7,.7]]) {
        const x = r.left + r.width * fx, y = r.top + r.height * fy;
        if (document.elementFromPoint(x, y) === canvas) return { x, y };
      }
      return null;
    });
    assert(point, '找不到未被界面遮挡的画布输入点');
    report.point = { ...point, type: mobile ? 'touch' : 'mouse' };
    await page.evaluate(() => {
      const rec = window.__bellProbe = { active: true, events: [], samples: [] };
      const snap = () => {
        const s = window.__bell;
        return { t: performance.now(), state: s && s.state, power: s && s.power, hold: s && s.hold,
          strikes: s ? s.strikes.map(v => ({ ...v })) : null };
      };
      rec.snapshot = snap;
      const sample = () => { if (!rec.active) return; rec.samples.push(snap()); requestAnimationFrame(sample); };
      for (const type of ['pointerdown', 'pointerup', 'pointercancel']) document.addEventListener(type, event => {
        if (!rec.active) return;
        rec.events.push({ type, trusted: event.isTrusted, pointerType: event.pointerType,
          target: event.target && event.target.tagName, snapshot: snap() });
      }, true);
      requestAnimationFrame(sample);
    });
    await shot('before');
    if (mobile) cdp = await context.newCDPSession(page);
    // 避免跨进程轮询和额外 evaluate 在按住期间造成明显延迟。
    // 这只是输入的预估时间；由可信 pointerup 和 strikes 判定真实结果。
    for (const [index, holdMs] of holdTimes.entries()) {
      const a = { index: index + 1, requestedHoldMs: holdMs }; report.attempts.push(a);
      await page.waitForFunction(() => __bell.state === 'idle' && __bell.power < 0.02);
      a.downCommandAt = Date.now();
      if (mobile) await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ id: 1, ...point }] });
      else { await page.mouse.move(point.x, point.y); await page.mouse.down(); }
      held = true;
      try {
        await new Promise(resolve => setTimeout(resolve, holdMs));
      } finally {
        a.upCommandAt = Date.now();
        if (mobile) await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
        else await page.mouse.up();
        held = false;
      }
      await page.waitForFunction(n => __bell.strikes.length === n, index + 1);
      a.strike = await page.evaluate(index => ({ ...__bell.strikes[index] }), index);
    }
    await page.locator('#result').waitFor({ state: 'visible' });
    report.result = await page.evaluate(() => ({ strikes: __bell.strikes.map(s => ({ ...s })),
      why: document.getElementById('resWhy').innerText, got: document.getElementById('resGot').innerText,
      total: Store.get('bell_total', 0) }));
    await shot('result');
    report.capture = await page.evaluate(() => { const rec = window.__bellProbe; rec.active = false; return { events: rec.events, samples: rec.samples }; });
    const downs = report.capture.events.filter(e => e.type === 'pointerdown' && e.trusted && e.target === 'CANVAS');
    const ups = report.capture.events.filter(e => e.type === 'pointerup' && e.trusted && e.target === 'CANVAS');
    assert.equal(downs.length, 3, '必须观察到三次可信画布按下');
    assert.equal(ups.length, 3, '必须观察到三次可信画布松开');
    assert.deepEqual(report.errors, [], 'console/pageerror 必须为零');
    assert.equal(report.result.strikes.length, 3, '需要三声实际结算');
    const [light, clear, harsh] = report.result.strikes;
    const desired = light.q === '轻了' && clear.q === '清亮' && harsh.q === '太急了';
    const closer = Math.abs(harsh.p - .81) < Math.abs(clear.p - .81);
    report.combination = { desired, harshCloserTo081: closer,
      clearDistance: Math.abs(clear.p - .81), harshDistance: Math.abs(harsh.p - .81) };
    if (!desired || !closer) {
      report.reason = '实际结算未形成指定的轻了、清亮、太急且太急更接近 0.81 的组合；本次无结论。';
    } else {
      report.inconclusive = false;
      report.reproduced = /最好的一声[：:]\s*「太急了」/.test(report.result.got);
      report.clearSelected = /最好的一声[：:]\s*「清亮」/.test(report.result.got);
      report.ok = report.clearSelected;
      if (report.reproduced) report.reason = '复现：结果卡将太急了列为最好的一声。';
      else if (!report.ok) { report.inconclusive = true; report.reason = '组合已形成，但结果卡没有识别到清亮或太急；请人工核查。'; }
    }
    if (!report.ok) process.exitCode = 1;
  } catch (e) {
    report.error = String(e.stack || e); report.inconclusive = true; process.exitCode = 1;
    if (page) {
      report.capture = await page.evaluate(() => { const rec = window.__bellProbe; if (!rec) return null; rec.active = false; return { events: rec.events, samples: rec.samples }; }).catch(() => null);
      report.lastState = await page.evaluate(() => window.__bellProbe && __bellProbe.snapshot()).catch(() => null);
      await shotFailure(page, report, output, prefix);
    }
  } finally {
    if (held && page) { if (mobile && cdp) await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }).catch(() => {}); else await page.mouse.up().catch(() => {}); }
    if (cdp) await cdp.detach().catch(() => {});
    fs.writeFileSync(reportFile, JSON.stringify(report, null, 2));
    if (context) await context.close(); if (browser) await browser.close();
    console.log(JSON.stringify({ ok: report.ok, reproduced: report.reproduced, inconclusive: report.inconclusive,
      reason: report.reason, error: report.error, report: reportFile }, null, 2));
  }
})();

async function shotFailure(page, report, output, prefix) {
  const file = path.join(output, prefix + 'failure.png');
  await page.screenshot({ path: file }).catch(() => {}); report.screenshots.failure = file;
}

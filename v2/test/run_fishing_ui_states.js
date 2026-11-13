// 钓鱼界面状态回归。依次使用一个浏览器和独立的非持久化存档；不要与其他浏览器测试并行。
// PowerShell: $env:NODE_PATH='D:\CodexData\tools\shanzhong-playwright\node_modules';
// $env:VIEW='desktop'; node v2/test/run_fishing_ui_states.js http://127.0.0.1:18943/
// VIEW 可选 desktop、mobile390、mobile375、wide1024；生产站须设置 ALLOW_PRODUCTION=1。
const fs = require('fs');
const path = require('path');
const assert = require('node:assert/strict');
const { chromium } = require(require.resolve('playwright', { paths: [path.join(__dirname, '../../test')] }));

const base = new URL(process.argv[2] || 'http://127.0.0.1:18943/');
assert((base.protocol === 'http:' && ['localhost', '127.0.0.1'].includes(base.hostname)) ||
  (process.env.ALLOW_PRODUCTION === '1' && base.origin === 'https://yunqi-shanzhong-v2.vercel.app'), '只允许本机或显式许可的 v2 生产站');
assert(base.pathname === '/' && !base.search && !base.hash && !base.username && !base.password, '请输入站点根地址');
const views = { desktop: [1280, 800], mobile390: [390, 844], mobile375: [375, 667], wide1024: [1024, 572] };
const view = process.env.VIEW || 'desktop';
assert(views[view], '未知尺寸');
const [width, height] = views[view], mobile = width < 500;
const out = path.join(__dirname, '../../shots');
fs.mkdirSync(out, { recursive: true });
const prefix = `fishing-ui-states-${Date.now()}-${view}-`, reportFile = path.join(out, prefix + 'report.json');
const report = { ok: false, base: base.href, viewport: { view, width, height }, screenshots: {}, stages: {}, checks: {}, errors: [],
  fixture: '全新非持久化上下文，测试 URL 参数仅隔离存档和固定日期；通过真实界面选角、地图带路至钓鱼及重进，鼠标或模拟触摸抛竿、关闭结果、退出，不注入场景、位置、时钟、随机数或钓鱼状态。',
  limitations: '移动端为 Chromium 模拟触摸，非真机；截图及浏览器调度可能影响时序。记录自然等待和超时，不评价真人起竿手感、音频或成功率。' };
console.log('REPORT', reportFile);

(async () => {
  let browser, context, page;
  try {
    browser = await chromium.launch();
    context = await browser.newContext({ viewport: { width, height }, isMobile: mobile, hasTouch: mobile });
    page = await context.newPage();
    page.setDefaultTimeout(15000);
    page.on('console', m => { if (m.type() === 'error') report.errors.push(m.text()); });
    page.on('pageerror', e => report.errors.push(String(e)));
    const click = async selector => { const el = page.locator(selector).first(); if (mobile) await el.tap(); else await el.click(); };
    const shot = async label => { const file = path.join(out, prefix + label + '.png'); await page.screenshot({ path: file }); report.screenshots[label] = file; };
    const state = () => page.evaluate(() => {
      function visibleText(id) {
        const el = document.getElementById(id);
        if (!el) return '';
        const s = getComputedStyle(el), r = el.getBoundingClientRect();
        return s.display !== 'none' && s.visibility !== 'hidden' && r.width > 0 && r.height > 0 ? el.innerText.trim() : '';
      }
      return { at: performance.now(), scene: window.Game && Game.mg, state: window.__fishing && __fishing.state,
        info: visibleText('mgInfo'), rule: visibleText('fishRule'), result: visibleText('result'),
        resultWhy: visibleText('resWhy'), buttons: [...document.querySelectorAll('#mgBtnRow button')].filter(el => el.getClientRects().length).map(el => ({ id: el.dataset.id, text: el.innerText.trim() })) };
    });
    const capture = async name => { report.stages[name] = await state(); await shot(name); };
    const url = new URL(base); url.search = '?dev&reset&days=1&date=2026-11-13&hour=10';
    await page.goto(url.href); await page.waitForFunction(() => window.__booted);
    await page.fill('#nick', '山中客'); await click('#enter');
    if (await page.locator('#lookPicker').isVisible()) { await click('[data-look-id="m_short"]'); await click('#lookConfirm'); }
    await page.waitForFunction(() => window.__world && __world.hero && Game.started);
    if (await page.locator('#tripSkip').isVisible()) await click('#tripSkip');
    if (await page.locator('#coachOk').isVisible()) await click('#coachOk');
    assert.equal(await page.evaluate(() => Store.NS), 'yq2t_', '必须使用隔离测试存档');
    assert.deepEqual(await page.evaluate(() => Object.keys(localStorage).filter(k => k.startsWith('yq2_'))), [], '不得创建正式存档');
    await page.evaluate(() => {
      window.__fishingUiInputs = [];
      document.addEventListener('pointerdown', e => {
        const b = e.target && e.target.closest && e.target.closest('button');
        window.__fishingUiInputs.push({ t: performance.now(), trusted: e.isTrusted, pointerType: e.pointerType,
          id: b && b.id, action: b && b.dataset.id, map: b && b.dataset.map, hotspot: b && b.dataset.hot });
      }, true);
    });
    const enterByMap = async () => {
      await click('#btnMap');
      await click('#mapBody .mpAct[data-map="court"][data-hot="pond"]');
      await page.waitForFunction(() => window.Game && Game.mg === 'fishing' && window.__fishing && __fishing.state === 'idle', null, { timeout: 150000 });
    };
    await enterByMap();
    await capture('entry');
    await click('#mgBtnRow button[data-id="cast"]');
    await page.waitForFunction(() => window.__fishing && __fishing.state === 'wait', null, { timeout: 15000 });
    await capture('waiting');
    await page.waitForFunction(() => window.__fishing && __fishing.state === 'bite', null, { timeout: 15000, polling: 'raf' });
    await capture('bite');
    await page.waitForFunction(() => !document.getElementById('result').classList.contains('hidden'), null, { timeout: 15000 });
    await capture('failure-result');
    await click('#resClose');
    await capture('closed-result');
    await click('#mgBtnRow button[data-id="cast"]');
    await page.waitForFunction(() => window.__fishing && ['cast', 'wait'].includes(__fishing.state));
    await capture('recast');
    await click('#mgExit');
    await page.waitForFunction(() => !Game.mg);
    await enterByMap();
    await capture('reentry');
    report.inputs = await page.evaluate(() => window.__fishingUiInputs);
    const s = report.stages;
    const instructions = x => [x.info, x.rule].filter(t => t.includes('浮漂') && t.includes('起竿'));
    const hasButton = (x, id) => x.buttons.some(b => b.id === id);
    report.checks = {
      entrySingleRule: s.entry.state === 'idle' && instructions(s.entry).length === 1 && hasButton(s.entry, 'cast'),
      waitingState: s.waiting.state === 'wait' && /等待/.test(s.waiting.info + s.waiting.rule),
      biteState: s.bite.state === 'bite' && /起竿/.test(s.bite.info + s.bite.rule) && hasButton(s.bite, 'hook'),
      ongoingInstructions: ['waiting', 'bite', 'recast'].every(name => /起竿/.test(s[name].info + s[name].rule) && /绿框/.test(s[name].info + s[name].rule)),
      timeoutFailure: s['failure-result'].state === 'idle' && /没赶上起竿/.test(s['failure-result'].resultWhy),
      closedReady: s['closed-result'].state === 'idle' && hasButton(s['closed-result'], 'cast') &&
        instructions(s['closed-result']).length === 1 && !/浮漂下沉了！马上点|现在点「起竿」/.test(s['closed-result'].info + s['closed-result'].rule),
      recast: ['cast', 'wait'].includes(s.recast.state) && /等待/.test(s.recast.info + s.recast.rule),
      reentrySingleRule: s.reentry.state === 'idle' && instructions(s.reentry).length === 1 && hasButton(s.reentry, 'cast'),
      realInputs: report.inputs.some(x => x.trusted && x.map === 'court' && x.hotspot === 'pond') &&
        report.inputs.filter(x => x.trusted && x.action === 'cast').length >= 2 &&
        report.inputs.some(x => x.trusted && x.id === 'resClose') && report.inputs.some(x => x.trusted && x.id === 'mgExit'),
      console: report.errors.length === 0
    };
    report.ok = Object.values(report.checks).every(Boolean);
    if (!report.ok) { report.error = '一个或多个界面状态断言未通过，详见 checks 和截图'; process.exitCode = 1; }
  } catch (e) {
    report.error = String(e.stack || e); process.exitCode = 1;
    if (page) { const file = path.join(out, prefix + 'failure.png'); await page.screenshot({ path: file }).catch(() => {}); report.screenshots.failure = file; }
  } finally {
    fs.writeFileSync(reportFile, JSON.stringify(report, null, 2));
    if (context) await context.close();
    if (browser) await browser.close();
    console.log(JSON.stringify({ ok: report.ok, checks: report.checks, error: report.error, report: reportFile }, null, 2));
  }
})().catch(e => { console.error(e); process.exitCode = 1; });

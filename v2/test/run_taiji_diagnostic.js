// 八段锦真实鼠标输入与逐拍时序诊断。严格串行运行；只观察事件，不改变游戏节拍。
// node v2/test/run_taiji_diagnostic.js [http://127.0.0.1:18943/|https://yunqi-shanzhong-v2.vercel.app/]
const fs = require('fs');
const path = require('path');
const assert = require('node:assert/strict');
const { chromium } = require(require.resolve('playwright', { paths: [path.join(__dirname, '../../test')] }));

const base = new URL(process.argv[2] || 'http://127.0.0.1:18943/');
const local = base.protocol === 'http:' && ['127.0.0.1', 'localhost'].includes(base.hostname);
const production = base.origin === 'https://yunqi-shanzhong-v2.vercel.app';
assert((local || production) && base.pathname === '/' && !base.search && !base.hash && !base.username && !base.password,
  '仅允许本机 HTTP 或指定 v2 生产站根地址');
const input = process.env.INPUT || 'locator';
assert(['locator', 'mouse'].includes(input), 'INPUT 只支持 locator 或 mouse');
const views = { desktop: [1280, 800], mobile375: [375, 667], wide1024: [1024, 572] };
const view = process.env.VIEW || 'desktop';
assert(views[view], 'VIEW 只支持 desktop、mobile375 或 wide1024');
const [width, height] = views[view], mobile = view === 'mobile375';
const inputMethod = input === 'locator' ? 'locator.click' : mobile ? 'touchscreen.tap' : 'mouse.click';
const out = path.join(__dirname, '../../shots');
fs.mkdirSync(out, { recursive: true });
const prefix = 'taiji-diagnostic-' + Date.now() + '-';
const reportFile = path.join(out, prefix + 'report.json');
const report = {
  base: base.href, view, viewport: { width, height }, namespace: 'yq2t_', input, inputMethod, ok: false,
  fixture: '新隔离浏览器上下文、days=1 测试存档；Game.startMinigame("taiji") 为场景前置。方向按钮使用真实鼠标或触摸，不修改游戏状态、速度或时钟。',
  limitation: '浏览器内观察监听器与跨进程取样本身可能带来开销；本报告只能证明本次运行的时序，不能反推历史失败时的事件。',
  errors: [], attempts: [], screenshots: {}
};
console.log('REPORT', reportFile);

(async () => {
  let browser, context, page;
  try {
    browser = await chromium.launch();
    context = await browser.newContext({ viewport: report.viewport, isMobile: mobile, hasTouch: mobile });
    page = await context.newPage();
    page.setDefaultTimeout(12000);
    page.on('console', message => { if (message.type() === 'error') report.errors.push(message.text()); });
    page.on('pageerror', error => report.errors.push(String(error)));
    const url = new URL(base);
    url.search = '?dev&reset&days=1&date=2026-11-13&hour=10';
    await page.goto(url.href, { waitUntil: 'domcontentloaded' });
    await page.waitForFunction(() => window.__booted);
    await page.locator('#nick').fill('山中客');
    const click = async selector => mobile ? page.locator(selector).tap() : page.locator(selector).click();
    await click('#enter');
    if (await page.locator('#lookPicker').isVisible()) {
      await click('[data-look-id="m_short"]');
      await click('#lookConfirm');
    }
    await page.waitForFunction(() => window.__world && __world.hero);
    if (await page.locator('#tripSkip').isVisible()) await click('#tripSkip');
    if (await page.locator('#coachOk').isVisible()) await click('#coachOk');
    assert.equal(await page.evaluate(() => Store.NS), 'yq2t_', '必须使用隔离测试存档');
    assert.deepEqual(await page.evaluate(() => Object.keys(localStorage).filter(k => k.startsWith('yq2_'))), [], '不得创建正式存档');
    await page.evaluate(() => Game.startMinigame('taiji'));
    await page.waitForFunction(() => Game.mg === 'taiji' && window.__taiji && __taiji.state === 'ready');

    // 仅监听和记录，不覆写 input_、next、计时器、cur、日志或其他游戏状态。
    await page.evaluate(() => {
      const diagnostic = window.__taijiDiagnostic = { timeOrigin: performance.timeOrigin, transitions: [], pointers: [] };
      const snapshot = () => {
        const s = window.__taiji, c = s && s.cur;
        return { perf: performance.now(), epoch: Date.now(), sceneNow: s && s.time.now,
          state: s && s.state, i: s && s.i, direction: c && c.d, done: c && c.done,
          beatT0Scene: c && c.t0, elapsedScene: c ? s.time.now - c.t0 : null,
          log: s ? [...s.log] : null, ok: s && s.ok };
      };
      diagnostic.snapshot = snapshot;
      let lastCur = null, lastIndex = null, lastState = null, lastDone = null, lastLogLength = -1;
      const sample = () => {
        const s = window.__taiji;
        if (s) {
          if (s.cur !== lastCur || s.i !== lastIndex || s.state !== lastState ||
              (s.cur && s.cur.done) !== lastDone || s.log.length !== lastLogLength) {
            diagnostic.transitions.push({ ...snapshot(), type: s.cur !== lastCur ? 'new-beat-observed' : 'state-change' });
            lastCur = s.cur; lastIndex = s.i; lastState = s.state;
            lastDone = s.cur && s.cur.done; lastLogLength = s.log.length;
          }
          if (s.state === 'done') return;
        }
        requestAnimationFrame(sample);
      };
      document.addEventListener('pointerdown', event => {
        if (!window.Game || Game.mg !== 'taiji') return;
        const button = event.target && event.target.closest && event.target.closest('.taiji-pad button');
        const record = { eventType: event.type, pointerType: event.pointerType, trusted: event.isTrusted, button: event.button,
          targetTag: event.target && event.target.tagName, targetId: event.target && event.target.id,
          targetClass: event.target && typeof event.target.className === 'string' ? event.target.className : null,
          clientX: event.clientX, clientY: event.clientY,
          isDirectionButton: !!button, targetDirection: button ? button.dataset.d : null, beforeHandler: snapshot() };
        diagnostic.pointers.push(record);
        setTimeout(() => { record.afterHandler = snapshot(); }, 0);
      }, true);
      requestAnimationFrame(sample);
    });

    await click('#mgBtnRow button[data-id="go"]');
    // pad 在开始后才可见。仅 mouse 模式预先读取四个真实按钮的屏幕框，
    // 逐拍时仍像原测试一样读取当前方向，不强制点击或改动游戏计时。
    let buttonBoxes;
    if (input === 'mouse') {
      await page.locator('.taiji-pad button[data-d="up"]').waitFor({ state: 'visible' });
      const directions = ['up', 'right', 'down', 'left'];
      buttonBoxes = Object.fromEntries(await Promise.all(directions.map(async direction => {
        const box = await page.locator('.taiji-pad button[data-d="' + direction + '"]').boundingBox();
        assert(box && box.width > 0 && box.height > 0, direction + ' 方向按钮不可见');
        return [direction, box];
      })));
      report.initialButtonBoxes = buttonBoxes;
      report.boxesMeasuredAt = new Date().toISOString();
    }
    for (let i = 0; i < 8; i++) {
      const attempt = { beat: i + 1 };
      report.attempts.push(attempt);
      try {
        await page.waitForFunction(i => __taiji.state === 'done' || __taiji.i > i ||
          (__taiji.state === 'play' && __taiji.i === i && __taiji.cur && !__taiji.cur.done), i, { timeout: 6500 });
        // 同原回归一样先读取方向再调用真实 Playwright 鼠标点击；额外字段仅记录。
        attempt.selection = await page.evaluate(() => window.__taijiDiagnostic.snapshot());
        if (attempt.selection.state !== 'play' || attempt.selection.i !== i || attempt.selection.done) {
          attempt.skipped = '观察到本拍已结束或场景已结束';
          continue;
        }
        attempt.nodeBeforeClick = new Date().toISOString();
        if (input === 'mouse') {
          const box = buttonBoxes[attempt.selection.direction];
          assert(box, '没有当前方向的预先测量坐标');
          attempt.clickCoordinates = { x: box.x + box.width / 2, y: box.y + box.height / 2 };
          if (mobile) await page.touchscreen.tap(attempt.clickCoordinates.x, attempt.clickCoordinates.y);
          else await page.mouse.click(attempt.clickCoordinates.x, attempt.clickCoordinates.y);
        } else {
          await page.locator('.taiji-pad button[data-d="' + attempt.selection.direction + '"]').click({ timeout: 4000 });
        }
        attempt.nodeAfterClick = new Date().toISOString();
        await page.waitForFunction(i => __taiji.log.length > i || __taiji.state === 'done', i, { timeout: 6500 });
        attempt.after = await page.evaluate(() => window.__taijiDiagnostic.snapshot());
        attempt.result = await page.evaluate(i => __taiji.log[i] ?? null, i);
      } catch (error) {
        attempt.error = String(error);
        attempt.afterError = await page.evaluate(() => window.__taijiDiagnostic.snapshot()).catch(() => null);
      }
    }
    await page.waitForFunction(() => __taiji.state === 'done', null, { timeout: 12000 });
    await page.waitForTimeout(100); // 仅在整套结束后等待指针事件记录落盘。
    report.diagnostic = await page.evaluate(() => {
      const d = window.__taijiDiagnostic;
      return { timeOrigin: d.timeOrigin, transitions: d.transitions, pointers: d.pointers, final: d.snapshot(), win: __taiji.WIN, beat: __taiji.BEAT };
    });
    report.resultVisible = await page.locator('#result').isVisible();
    report.screenshots.final = path.join(out, prefix + 'final.png');
    await page.screenshot({ path: report.screenshots.final });
    report.formalStorageKeys = await page.evaluate(() => Object.keys(localStorage).filter(k => k.startsWith('yq2_')));
    const directionPointers = report.diagnostic.pointers.filter(p => p.isDirectionButton);
    report.ok = report.resultVisible && report.attempts.length === 8 &&
      report.attempts.every(a => !a.error && !a.skipped && a.result === 1) && report.diagnostic.final.log.length === 8 &&
      report.diagnostic.final.log.every(n => n === 1) && directionPointers.length === 8 &&
      directionPointers.every(p => p.trusted && (input !== 'mouse' || p.pointerType === (mobile ? 'touch' : 'mouse'))) &&
      report.formalStorageKeys.length === 0 && report.errors.length === 0;
    if (!report.ok) process.exitCode = 1;
  } catch (error) {
    report.error = String(error && error.stack || error);
    process.exitCode = 1;
    if (page) {
      report.diagnosticAtFailure = await page.evaluate(() => {
        const d = window.__taijiDiagnostic;
        return d ? { timeOrigin: d.timeOrigin, transitions: d.transitions, pointers: d.pointers, final: d.snapshot() } : null;
      }).catch(() => null);
      report.screenshots.failure = path.join(out, prefix + 'failure.png');
      await page.screenshot({ path: report.screenshots.failure }).catch(() => {});
    }
  } finally {
    fs.writeFileSync(reportFile, JSON.stringify(report, null, 2));
    if (context) await context.close();
    if (browser) await browser.close();
    console.log(JSON.stringify({ ok: report.ok, error: report.error, report: reportFile }, null, 2));
  }
})();

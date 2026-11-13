// 正门往返后不退离缓冲区的再次进入诊断。一次仅启动一个浏览器。
// 可用 VIEW=desktop/mobile390/mobile375/wide1024；生产须 ALLOW_PRODUCTION=1。
const fs = require('fs');
const path = require('path');
const assert = require('node:assert/strict');
const { chromium } = require(require.resolve('playwright', { paths: [path.join(__dirname, '../../test')] }));

const base = new URL(process.argv[2] || 'http://127.0.0.1:18943/');
const local = base.protocol === 'http:' && ['localhost', '127.0.0.1'].includes(base.hostname);
const production = process.env.ALLOW_PRODUCTION === '1' && base.origin === 'https://yunqi-shanzhong-v2.vercel.app';
assert((local || production) && base.pathname === '/' && !base.search && !base.hash && !base.username && !base.password, '仅允许本机或明确许可的 v2 生产根地址');
const views = { desktop: [1280, 800], mobile390: [390, 844], mobile375: [375, 667], wide1024: [1024, 572] };
const view = process.env.VIEW || 'desktop';
assert(views[view], '未知 VIEW');
const [width, height] = views[view], mobile = width < 500;
const out = path.join(__dirname, '../../shots'); fs.mkdirSync(out, { recursive: true });
const prefix = `gate-reentry-${Date.now()}-${view}-`, reportFile = path.join(out, prefix + 'report.json');
const report = { base: base.href, viewport: { view, width, height }, namespace: 'yq2t_', ok: false, errors: [], screenshots: {},
  fixture: '独立测试存档；方向与点击两轮往返各以前置出生点山门外 (188,280) 开始，之后首次进门、原路返回及再次进门均用可信鼠标/触摸或键盘操作。另三个点击观察案例各自前置在山门外的指定位置，不设置目标或路径。',
  limitations: '移动视口使用 Chromium 模拟触摸，并非实体手机；各案例的起点是测试前置，不能证明从山脚自然到门的路线。截图与自动化调度可能影响耗时；点击坐标为地图世界像素，需结合碰撞矩形和轨迹解释。',
  expected: '原路返回后无需先后退，主动朝门行走或点击门均应可再次进入；静止等待及持续朝远离门的方向移动时不得自动回跳。' };
console.log('REPORT', reportFile);

(async () => {
  let browser, context, page, cdp, touchHeld = false, keyHeld = null;
  try {
    browser = await chromium.launch();
    context = await browser.newContext({ viewport: { width, height }, isMobile: mobile, hasTouch: mobile });
    page = await context.newPage(); page.setDefaultTimeout(15000);
    page.on('console', m => { if (m.type() === 'error') report.errors.push('console: ' + m.text()); });
    page.on('pageerror', e => report.errors.push('pageerror: ' + String(e)));
    const click = async selector => mobile ? page.locator(selector).first().tap() : page.locator(selector).first().click();
    const shot = async name => { const f = path.join(out, prefix + name + '.png'); await page.screenshot({ path: f }); report.screenshots[name] = f; };
    const url = new URL(base); url.search = '?dev&reset&days=1&date=2026-11-13&hour=10';
    await page.goto(url.href, { waitUntil: 'domcontentloaded' }); await page.waitForFunction(() => window.__booted);
    await page.fill('#nick', '山中客'); await click('#enter');
    if (await page.locator('#lookPicker').isVisible()) { await click('[data-look-id="m_short"]'); await click('#lookConfirm'); }
    await page.waitForFunction(() => window.Game && Game.started && window.__world && __world.hero);
    if (await page.locator('#tripSkip').isVisible()) await click('#tripSkip');
    if (await page.locator('#coachOk').isVisible()) await click('#coachOk');
    assert.equal(await page.evaluate(() => Store.NS), 'yq2t_', '须使用隔离存档');
    assert.deepEqual(await page.evaluate(() => Object.keys(localStorage).filter(k => k.startsWith('yq2_'))), [], '不得使用正式存档');
    await page.evaluate(() => { window.__gatePrevHero = __world.hero; __world.scene.restart({ map: 'outer', spawn: { x: 188, y: 280, face: 'up' } }); });
    await page.waitForFunction(() => __world.mapId === 'outer' && __world.hero && __world.hero !== window.__gatePrevHero);
    await page.waitForTimeout(500);
    await page.evaluate(() => {
      const r = window.__gateProbe = { frames: [], events: [], active: true };
      const snap = () => { const w = window.__world, h = w && w.hero, toast = document.getElementById('toast');
        const gate = w && w.hots && w.hots.find(x => x.id === (w.mapId === 'outer' ? 'gate' : 'exit'));
        return { t: performance.now(), map: w && w.mapId, x: h && h.x, y: h && h.y,
          blocked: w && w._portalBlocked ? [...w._portalBlocked] : [], gateDistance: gate && w.portalDistance(gate),
          routeTransition: !!(w && w._routeTransition), target: w && w.target ? { x: w.target.x, y: w.target.y } : null,
          toast: toast && toast.innerText, toastOn: !!(toast && toast.classList.contains('on')),
          game: Game.mg, uiBlocked: Game.ui.blocked() }; };
      r.snap = snap;
      const frame = () => { if (!r.active) return; r.frames.push(snap()); requestAnimationFrame(frame); }; requestAnimationFrame(frame);
      for (const type of ['keydown', 'keyup', 'pointerdown', 'pointerup', 'click']) document.addEventListener(type, e => {
        if (r.active) r.events.push({ type, t: performance.now(), trusted: e.isTrusted, key: e.key || null,
          pointerType: e.pointerType || null, target: e.target && { tag: e.target.tagName, id: e.target.id }, state: snap() });
      }, true);
    });
    const snap = () => page.evaluate(() => window.__gateProbe.snap());
    const canvasPoint = async () => page.evaluate(() => { const c = Game.game.canvas, r = c.getBoundingClientRect();
      for (const [fx, fy] of [[.5,.7],[.3,.7],[.7,.7],[.5,.5]]) { const x=r.left+r.width*fx,y=r.top+r.height*fy;
        if(document.elementFromPoint(x,y)===c)return { x,y }; } return null; });
    if (mobile) cdp = await context.newCDPSession(page);
    const startDirection = async direction => {
      if (!mobile) { keyHeld = direction === 'up' ? 'w' : 's'; await page.keyboard.down(keyHeld); return; }
      const p = await canvasPoint(); assert(p, '找不到未遮挡的画布输入位置');
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ id: 1, ...p }] }); touchHeld = true;
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ id: 1, x: p.x, y: p.y + (direction === 'up' ? -60 : 60) }] });
    };
    const stopDirection = async () => {
      if (keyHeld) { await page.keyboard.up(keyHeld); keyHeld = null; }
      if (touchHeld) { await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); touchHeld = false; }
    };
    // 切换开始时即松开，避免持续按键穿过返回点，导致缓冲区测试不成立。
    const moveToTransition = async (direction, from, destination) => {
      await startDirection(direction);
      try { await page.waitForFunction(id => __world.mapId === id && !!__world._routeTransition, from, { polling: 'raf', timeout: 7000 }); }
      finally { await stopDirection(); }
      await page.waitForFunction(id => __world.mapId === id && __world.hero, destination, { timeout: 10000 });
      await page.waitForTimeout(550);
    };
    report.beforeFirstEntry = await snap(); await shot('outer-start');
    await moveToTransition('up', 'outer', 'court'); report.inCourt = await snap(); await shot('entered-court');
    const idleReturnFrameStart = await page.evaluate(() => __gateProbe.frames.length);
    await moveToTransition('down', 'court', 'outer'); report.afterReturn = await snap(); await shot('returned-outer');
    // 静止等候必须稳定；只观察，不用输入来离开缓冲区。
    await page.waitForTimeout(1200); report.afterIdle = await snap(); await shot('idle');
    report.idleReturnTrace = await page.evaluate(start => __gateProbe.frames.slice(start), idleReturnFrameStart);
    const idleOuter = report.idleReturnTrace.findIndex(f => f.map === 'outer');
    const idleBounced = idleOuter >= 0 && report.idleReturnTrace.slice(idleOuter + 1).some(f => f.map === 'court');
    if (report.afterReturn.map !== 'outer' || report.afterIdle.map !== 'outer' || idleBounced) {
      report.reproduced = true; report.bouncedWhileIdle = true;
      throw Error('原路返回后静止时发生回跳，无法继续原位重入操作');
    }
    report.returnWasInsideBuffer = report.afterReturn.gateDistance <= 18 && report.afterIdle.gateDistance <= 18;
    await startDirection('up');
    let reenteredByMove = false;
    try { await page.waitForFunction(() => __world.mapId === 'court' || !!__world._routeTransition, null, { polling: 'raf', timeout: 3500 }); reenteredByMove = true; }
    catch (e) { if (!String(e).includes('Timeout')) throw e; }
    finally { await stopDirection(); }
    if (reenteredByMove) await page.waitForFunction(() => __world.mapId === 'court', null, { timeout: 10000 });
    await page.waitForTimeout(350); report.afterDirectMove = await snap(); await shot('after-direct-move');
    report.reenteredByMove = report.afterDirectMove.map === 'court';
    // 独立第二轮验证返回后立即点击，避免第一轮按住 W 改变位置后影响结论。
    await page.evaluate(() => { window.__gatePrevHero = __world.hero; Game.game.scene.getScene('World').scene.restart({map:'outer',spawn:{x:188,y:280,face:'up'}}); });
    await page.waitForFunction(() => __world.mapId === 'outer' && __world.hero && __world.hero !== window.__gatePrevHero);
    await page.waitForTimeout(450); await moveToTransition('up', 'outer', 'court');
    const clickReturnFrameStart = await page.evaluate(() => __gateProbe.frames.length);
    await moveToTransition('down', 'court', 'outer');
    await page.waitForTimeout(1200); report.beforeGateClick = await snap(); await shot('before-return-click');
    report.clickReturnTrace = await page.evaluate(start => __gateProbe.frames.slice(start), clickReturnFrameStart);
    const clickOuter = report.clickReturnTrace.findIndex(f => f.map === 'outer');
    const clickBounced = clickOuter >= 0 && report.clickReturnTrace.slice(clickOuter + 1).some(f => f.map === 'court');
    if (report.beforeGateClick.map !== 'outer' || clickBounced) {
      report.reproduced = true; report.bouncedWhileIdle = true;
      throw Error('点击用例原路返回后静止时发生回跳');
    }
    report.clickReturnWasInsideBuffer = report.beforeGateClick.gateDistance <= 18;
    {
      const point = await page.evaluate(() => { const w=__world, c=Game.game.canvas, r=c.getBoundingClientRect(), cam=w.cameras.main;
        const x=r.left+(188-cam.worldView.x)*cam.zoom*r.width/cam.width, y=r.top+(240-cam.worldView.y)*cam.zoom*r.height/cam.height;
        const e=document.elementFromPoint(x,y); return { x,y, atPoint:e&&{tag:e.tagName,id:e.id}, inside:x>=r.left&&x<r.right&&y>=r.top&&y<r.bottom }; });
      report.gateClick = point; assert(point.inside && point.atPoint && point.atPoint.tag === 'CANVAS', '门点不在可操作画布内，点击测试无结论');
      if (mobile) await page.touchscreen.tap(point.x, point.y); else await page.mouse.click(point.x, point.y);
      try { await page.waitForFunction(() => __world.mapId === 'court', null, { timeout: 7500 }); }
      catch (e) { if (!String(e).includes('Timeout')) throw e; }
      report.afterGateClick = await snap(); await shot('after-gate-click');
      report.reenteredByClick = report.afterGateClick.map === 'court';
    }
    // 第三次进门后持续向下：返回时不松键/触摸，确认持续远离及随后静止均不回弹。
    await page.evaluate(() => { window.__gatePrevHero = __world.hero; Game.game.scene.getScene('World').scene.restart({map:'outer',spawn:{x:188,y:280,face:'up'}}); });
    await page.waitForFunction(() => __world.mapId === 'outer' && __world.hero && __world.hero !== window.__gatePrevHero);
    await page.waitForTimeout(450); await moveToTransition('up', 'outer', 'court');
    const continuedFrameStart = await page.evaluate(() => __gateProbe.frames.length);
    await startDirection('down');
    try {
      await page.waitForFunction(() => __world.mapId === 'outer' && __world.hero, null, {timeout:10000});
      report.continuedDownOnReturn = await snap();
      await page.waitForTimeout(1800); report.afterContinuedDown = await snap();
    } finally { await stopDirection(); }
    await page.waitForTimeout(1200); report.afterContinuedIdle = await snap(); await shot('continued-down');
    report.continuedDownTrace = await page.evaluate(start => __gateProbe.frames.slice(start), continuedFrameStart);
    const firstOuter = report.continuedDownTrace.findIndex(f => f.map === 'outer');
    report.bouncedDuringContinuedDown = firstOuter >= 0 && report.continuedDownTrace.slice(firstOuter + 1).some(f => f.map === 'court');
    report.stayedOutsideAfterContinuedDown = report.afterContinuedDown.map === 'outer' && report.afterContinuedIdle.map === 'outer' && !report.bouncedDuringContinuedDown;
    // 三个独立的点击观察：门扇被烘在墙体里；门前路面与香炉附近的绕行单独记录。
    // 每次只改变初始位置，之后用真实指针点击，不直接改角色、路径或门状态。
    report.clickCases = [];
    for (const spec of [
      { id:'visible-door', label:'点击可见门扇', spawn:{x:188,y:280,face:'up'}, point:{x:240,y:185} },
      { id:'door-ground', label:'点击门前左侧地面', spawn:{x:188,y:280,face:'up'}, point:{x:188,y:256} },
      { id:'around-incense', label:'从香炉南侧点击门前左侧地面，观察绕障', spawn:{x:240,y:330,face:'up'}, point:{x:188,y:256} }
    ]) {
      const item = { ...spec, observationOnly:true }; report.clickCases.push(item);
      await page.evaluate(spawn => { window.__gatePrevHero = __world.hero; Game.game.scene.getScene('World').scene.restart({map:'outer',spawn}); }, spec.spawn);
      await page.waitForFunction(() => __world.mapId === 'outer' && __world.hero && __world.hero !== window.__gatePrevHero);
      await page.waitForTimeout(450); item.before = await snap();
      const frameStart = await page.evaluate(() => __gateProbe.frames.length), eventStart = await page.evaluate(() => __gateProbe.events.length);
      const target = await page.evaluate(({x:wx,y:wy}) => {const w=__world,c=Game.game.canvas,r=c.getBoundingClientRect(),cam=w.cameras.main;
        const x=r.left+(wx-cam.worldView.x)*cam.zoom*r.width/cam.width, y=r.top+(wy-cam.worldView.y)*cam.zoom*r.height/cam.height;
        const e=document.elementFromPoint(x,y);return {x,y,atPoint:e&&{tag:e.tagName,id:e.id},inside:x>=r.left&&x<r.right&&y>=r.top&&y<r.bottom};}, spec.point);
      item.screenPoint = target;
      assert(target.inside && target.atPoint && target.atPoint.tag === 'CANVAS', spec.id + ' 的目标不在可操作画布上');
      await shot(spec.id + '-before');
      if (mobile) await page.touchscreen.tap(target.x,target.y); else await page.mouse.click(target.x,target.y);
      await page.waitForTimeout(350);
      try { await page.waitForFunction(() => __world.mapId === 'court' || (__world.mapId === 'outer' && !__world.target && !__world._routeTransition), null, {timeout:12000}); }
      catch (e) { if (!String(e).includes('Timeout')) throw e; item.timedOut = true; }
      await page.waitForTimeout(300); item.after = await snap(); await shot(spec.id + '-after');
      item.enteredCourt = item.after.map === 'court';
      item.trace = await page.evaluate(({frameStart,eventStart}) => ({frames:__gateProbe.frames.slice(frameStart),events:__gateProbe.events.slice(eventStart)}), {frameStart,eventStart});
      item.trustedClick = item.trace.events.some(e => e.trusted && e.type === 'pointerdown' && e.target && e.target.tag === 'CANVAS');
      assert(item.trustedClick, spec.id + ' 未记录可信画布输入');
    }
    report.capture = await page.evaluate(() => { const r = window.__gateProbe; r.active=false; return { frames:r.frames, events:r.events }; });
    assert(report.capture.events.some(e => e.trusted && (mobile ? e.type === 'pointerdown' && e.pointerType === 'touch' : e.type === 'keydown' && ['w','s'].includes(e.key))), '缺少可信方向输入');
    assert.deepEqual(report.errors, [], '控制台和页面错误应为零');
    report.ok = report.reenteredByMove && report.reenteredByClick && report.stayedOutsideAfterContinuedDown;
    report.reproduced = !report.ok;
    if (!report.ok) { report.error = '正门往返存在异常：' +
      [!report.reenteredByMove && '返回后直接朝门移动未重入', !report.reenteredByClick && '返回后直接点击门热点未重入',
        !report.stayedOutsideAfterContinuedDown && '持续向下或停止后发生回跳'].filter(Boolean).join('、'); process.exitCode = 1; }
  } catch (e) {
    report.inconclusive = !report.reproduced; report.error = String(e.stack || e); process.exitCode = 1;
    if (page) { report.lastState = await page.evaluate(() => window.__gateProbe && window.__gateProbe.snap()).catch(() => null);
      report.capture = await page.evaluate(() => { const r=window.__gateProbe; if(!r)return null; r.active=false; return {frames:r.frames,events:r.events}; }).catch(() => null);
      const f = path.join(out, prefix + 'failure.png'); await page.screenshot({ path:f }).catch(() => {}); report.screenshots.failure=f; }
  } finally {
    if (page) { if (keyHeld) await page.keyboard.up(keyHeld).catch(() => {}); if (touchHeld && cdp) await cdp.send('Input.dispatchTouchEvent', { type:'touchEnd', touchPoints:[] }).catch(() => {}); }
    if (cdp) await cdp.detach().catch(() => {});
    fs.writeFileSync(reportFile, JSON.stringify(report, null, 2));
    if (context) await context.close(); if (browser) await browser.close();
    console.log(JSON.stringify({ ok: report.ok, reproduced: report.reproduced || false, inconclusive: report.inconclusive || false,
      reenteredByMove: report.reenteredByMove, reenteredByClick: report.reenteredByClick, error: report.error, report: reportFile }, null, 2));
  }
})();

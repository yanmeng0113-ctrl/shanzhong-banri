// 世界、山中记、地图、静室及结果卡的控件叠层诊断。每次只启动一个浏览器。
// 例：$env:NODE_PATH='D:\CodexData\tools\shanzhong-playwright\node_modules'; $env:VIEW='mobile390'; node v2/test/run_overlay_inventory.js
// 静室使用场景前置；之后的按钮均真实鼠标或 Chromium 模拟触摸操作，不代表自然走到静室或 iPhone 真机。
const fs = require('fs');
const path = require('path');
const assert = require('node:assert/strict');
const { chromium } = require(require.resolve('playwright', { paths: [path.join(__dirname, '../../test')] }));
const base = new URL(process.argv[2] || 'http://127.0.0.1:18943/');
assert((base.protocol === 'http:' && ['localhost', '127.0.0.1'].includes(base.hostname)) ||
  (process.env.ALLOW_PRODUCTION === '1' && base.origin === 'https://yunqi-shanzhong-v2.vercel.app'), '只允许本机或显式允许的指定 v2 生产站');
assert(base.pathname === '/' && !base.search && !base.hash && !base.username && !base.password, '请使用站点根地址');
const views = { desktop: [1280, 800], mobile390: [390, 844], mobile375: [375, 667], wide844: [844, 390], wide1024: [1024, 572] };
const name = process.env.VIEW || 'desktop';
assert(views[name], '未知 VIEW');
const [width, height] = views[name], mobile = name.startsWith('mobile');
const out = path.join(__dirname, '../../shots'); fs.mkdirSync(out, { recursive: true });
const prefix = `overlay-inventory-${Date.now()}-${name}-`, reportFile = path.join(out, prefix + 'report.json');
const report = { base: base.href, viewport: { name, width, height }, namespace: 'yq2t_', ok: false, errors: [], states: {}, actions: {},
  fixture: '新隔离测试存档，登录后直接进入静室作为场景前置。静坐不使用 fastsit；其余操作使用真实鼠标或 Chromium 模拟触摸，离开确认只点取消。',
  limitation: '当前浏览器的可视点抽样不代表全部可点区域；场景前置不证明自然路线，模拟触摸与视口不代表 iPhone 真机、安全区或真人手感。计时记录是本次自然运行的观测，不证明后台或锁屏行为。' };
console.log('REPORT', reportFile);
(async () => {
  let browser, context, page;
  try {
    browser = await chromium.launch(); context = await browser.newContext({ viewport: { width, height }, isMobile: mobile, hasTouch: mobile });
    page = await context.newPage(); page.setDefaultTimeout(12000);
    page.on('console', m => { if (m.type() === 'error') report.errors.push(m.text()); });
    page.on('pageerror', e => report.errors.push(String(e)));
    const click = async selector => { const el = page.locator(selector).first(); if (mobile) await el.tap(); else await el.click(); };
    const shot = async label => { const file = path.join(out, prefix + label + '.png'); await page.screenshot({ path: file }); return file; };
    const u = new URL(base); u.search = '?dev&reset&days=1&date=2026-11-13&hour=10';
    await page.goto(u.href); await page.waitForFunction(() => window.__booted);
    await page.fill('#nick', '山中客'); await click('#enter');
    if (await page.locator('#lookPicker').isVisible()) { await click('[data-look-id="m_short"]'); await click('#lookConfirm'); }
    await page.waitForFunction(() => window.__world && __world.hero);
    if (await page.locator('#tripSkip').isVisible()) await click('#tripSkip');
    if (await page.locator('#coachOk').isVisible()) await click('#coachOk');
    assert.equal(await page.evaluate(() => Store.NS), 'yq2t_', '必须使用隔离存档');
    assert.deepEqual(await page.evaluate(() => Object.keys(localStorage).filter(k => k.startsWith('yq2_'))), [], '不得写入正式存档');
    await page.evaluate(() => {
      window.__overlayEvents = [];
      for (const type of ['pointerdown', 'pointerup', 'click']) document.addEventListener(type, e => {
        const b = e.target && e.target.closest && e.target.closest('button');
        if (b) window.__overlayEvents.push({ type, trusted: e.isTrusted, pointerType: e.pointerType || null,
          id: b.id || null, dataId: b.dataset.id || null, text: b.innerText, at: performance.now() });
      }, true);
    });
    const capture = async label => {
      // 分别记录 CSS 可见性、容器裁剪后几何、采样点命中，避免把被遮挡或完全透明的控件算成可触达。
      const state = await page.evaluate(() => {
        const ids = ['btnMute','btnExit','mapMute','mapExit','mgMute','mgLeave','mgExit','overlayMute','overlayExit','exitMute','exitAccept'];
        const rect = r => ({ left:r.left, top:r.top, right:r.right, bottom:r.bottom, width:r.width, height:r.height });
        const controls = ids.map(id => {
          const e = document.getElementById(id), r = e.getBoundingClientRect();
          let clip = { left: Math.max(0,r.left), top: Math.max(0,r.top), right: Math.min(innerWidth,r.right), bottom: Math.min(innerHeight,r.bottom) };
          let hidden = false, opacity = 1;
          for (let n=e; n; n=n.parentElement) {
            const s=getComputedStyle(n); if (s.display==='none'||s.visibility==='hidden'||s.visibility==='collapse') hidden=true;
            opacity*=Number(s.opacity);
            if (n!==e && /(hidden|auto|scroll|clip)/.test(s.overflowX+' '+s.overflowY)) {
              const b=n.getBoundingClientRect(); clip={left:Math.max(clip.left,b.left),top:Math.max(clip.top,b.top),right:Math.min(clip.right,b.right),bottom:Math.min(clip.bottom,b.bottom)};
            }
          }
          const inView = clip.right>clip.left && clip.bottom>clip.top;
          const visible = !hidden && opacity>0.01 && r.width>0 && r.height>0 && inView;
          const samples = [];
          if (visible) for (const [fx,fy] of [[.5,.5],[.2,.2],[.8,.2],[.2,.8],[.8,.8]]) {
            const x=clip.left+(clip.right-clip.left)*fx,y=clip.top+(clip.bottom-clip.top)*fy, top=document.elementFromPoint(x,y);
            samples.push({x,y,target:top&&{id:top.id,tag:top.tagName,className:typeof top.className==='string'?top.className:''},hits:!!top&&(top===e||e.contains(top))});
          }
          const aria = e.getAttribute('aria-label');
          return { id, text:e.innerText, aria, disabled:e.disabled, rect:rect(r), clipped:clip, visible, opacity,
            pointerEvents:getComputedStyle(e).pointerEvents, sampledReachable:!e.disabled && samples.some(x=>x.hits), samples };
        });
        const isMute = c => /Mute$/.test(c.id), isExit = c => ['btnExit','mapExit','mgLeave','overlayExit','exitAccept'].includes(c.id);
        const count = predicate => ({ cssVisible:controls.filter(c=>predicate(c)&&c.visible).length,
          sampledReachable:controls.filter(c=>predicate(c)&&c.visible&&c.sampledReachable).length });
        const who=document.getElementById('who').getBoundingClientRect();
        return { at:performance.now(), map:window.__world&&__world.mapId, game:Game.mg,
          sitting:window.__jingshi&&Game.mg==='jingshi'?{state:__jingshi.state,elapsed:__jingshi.elapsed,saved:__jingshi.saved}:null,
          layers:{bag:!document.getElementById('bag').classList.contains('hidden'),map:!document.getElementById('map').classList.contains('hidden'),
            result:!document.getElementById('result').classList.contains('hidden'),exitConfirm:!document.getElementById('exitConfirm').classList.contains('hidden')},
          who:rect(who), mute:count(isMute), exit:count(isExit), controls };
      });
      state.screenshot = await shot(label); report.states[label] = state;
    };
    await capture('world');
    await click('#btnBag'); await page.waitForFunction(() => !document.getElementById('bag').classList.contains('hidden') && !document.getElementById('overlayControls').classList.contains('hidden'));
    await capture('bag'); await click('#bag .x');
    await click('#btnMap'); await page.waitForFunction(() => !document.getElementById('map').classList.contains('hidden'));
    await capture('world-map'); await click('#map .x');
    await page.evaluate(() => Game.startMinigame('jingshi'));
    await page.waitForFunction(() => Game.mg==='jingshi' && window.__jingshi && __jingshi.state==='ready');
    await capture('jingshi-ready');
    await click('#mgBtnRow [data-id="sit"]'); await page.waitForFunction(() => __jingshi.state==='sitting');
    const startAt = Date.now(); await page.waitForTimeout(2500);
    report.actions.beforeLeave = await page.evaluate(() => ({state:__jingshi.state,elapsed:__jingshi.elapsed,saved:__jingshi.saved,total:Sit.total(),by:Sit.by()}));
    report.actions.beforeLeave.wallMs = Date.now() - startAt;
    await click('#mgLeave'); await page.waitForFunction(() => !document.getElementById('exitConfirm').classList.contains('hidden'));
    report.actions.leave = {title: await page.locator('#exitTitle').innerText(), game:await page.evaluate(() => Game.mg), screenshot:await shot('exit-confirm')};
    assert.match(report.actions.leave.title, /离开山中/, '静室离开应展示整局离开确认');
    await click('#exitCancel'); await page.waitForFunction(() => document.getElementById('exitConfirm').classList.contains('hidden'));
    report.actions.afterCancel = await page.evaluate(() => ({started:Game.started,game:Game.mg,state:__jingshi.state,elapsed:__jingshi.elapsed}));
    assert.equal(report.actions.afterCancel.started, true); assert.equal(report.actions.afterCancel.game, 'jingshi');
    await click('#mgMap'); await page.waitForFunction(() => !document.getElementById('map').classList.contains('hidden'));
    await capture('jingshi-map'); await click('#map .x');
    await page.waitForFunction(() => document.getElementById('map').classList.contains('hidden') && Game.mg==='jingshi');
    await click('#mgBtnRow [data-id="rise"]'); await page.waitForFunction(() => !document.getElementById('result').classList.contains('hidden'));
    report.actions.rise = await page.evaluate(() => ({state:__jingshi.state,elapsed:__jingshi.elapsed,saved:__jingshi.saved,total:Sit.total(),by:Sit.by(),why:document.getElementById('resWhy').innerText}));
    await page.waitForFunction(() => !document.getElementById('overlayControls').classList.contains('hidden'));
    await capture('jingshi-result'); await click('#resClose');
    await click('#mgBtnRow [data-id="again"]'); await page.waitForFunction(() => __jingshi.state==='ready');
    await click('#mgBtnRow [data-id="sit"]'); await page.waitForFunction(() => __jingshi.state==='sitting'); await page.waitForTimeout(2500);
    report.actions.beforeEnd = await page.evaluate(() => ({elapsed:__jingshi.elapsed,saved:__jingshi.saved,total:Sit.total(),by:Sit.by()}));
    await click('#mgExit'); await page.waitForFunction(() => Game.mg===null && !Game.game.scene.isActive('Jingshi'));
    report.actions.end = await page.evaluate(() => ({started:Game.started,game:Game.mg,total:Sit.total(),by:Sit.by(),resultOpen:!document.getElementById('result').classList.contains('hidden')}));
    assert.equal(report.actions.end.started,true,'结束活动不应离开整个游戏');
    await capture('world-after-end');
    report.events = await page.evaluate(() => window.__overlayEvents);
    assert(report.events.some(e=>e.id==='mgLeave'&&e.type==='click'&&e.trusted),'缺少可信的静室离开点击');
    assert(report.events.some(e=>e.id==='mgExit'&&e.type==='click'&&e.trusted),'缺少可信的静室结束点击');
    assert.deepEqual(report.errors,[],'console/pageerror 应为零');
    report.ok = true; // 仅表示诊断执行完成；重复控件和遮挡需结合每层采样与截图判断。
  } catch (e) {
    report.error = String(e.stack || e); process.exitCode = 1;
    if (page) { report.screenshotFailure = await shotFailure(page); report.events = await page.evaluate(() => window.__overlayEvents || []).catch(() => []); }
  } finally {
    fs.writeFileSync(reportFile, JSON.stringify(report,null,2)); if (context) await context.close(); if (browser) await browser.close();
    console.log(JSON.stringify({ok:report.ok,error:report.error,states:Object.fromEntries(Object.entries(report.states).map(([k,v])=>[k,{mute:v.mute,exit:v.exit}])),actions:report.actions,report:reportFile},null,2));
  }
  async function shotFailure(p){ const file=path.join(out,prefix+'failure.png'); await p.screenshot({path:file}).catch(()=>{}); return file; }
})().catch(e => { console.error(e); process.exitCode=1; });

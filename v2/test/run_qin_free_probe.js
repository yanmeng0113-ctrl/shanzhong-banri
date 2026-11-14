// 随手抚琴静音与画面观察：不替换事件、修改游戏状态或伪造音效。
// 每次只启动一个浏览器；逐个 VIEW 由主代理串行运行并人工审阅截图。
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const { chromium } = require(require.resolve('playwright', { paths: [path.join(__dirname, '../../test')] }));

const base = new URL(process.argv[2] || 'http://127.0.0.1:18943/');
const local = base.protocol === 'http:' && ['localhost', '127.0.0.1'].includes(base.hostname);
const production = process.env.ALLOW_PRODUCTION === '1' && base.origin === 'https://yunqi-shanzhong-v2.vercel.app';
assert((local || production) && base.pathname === '/' && !base.search && !base.hash && !base.username && !base.password,
  '仅允许本机或显式许可的 v2 生产站根地址');
const views = { desktop: [1280, 800], mobile390: [390, 844], mobile375: [375, 667], wide1024: [1024, 572], wide1908: [1908, 918] };
const name = process.env.VIEW || 'desktop';
assert(views[name], '未知 VIEW');
const [width, height] = views[name], mobile = width < 500;
const motionSetting = process.env.REDUCED_MOTION || '0';
assert(['0','1'].includes(motionSetting), 'REDUCED_MOTION 只支持 0 或 1');
const reducedMotion = motionSetting === '1';
const out = path.join(__dirname, '../../shots');
fs.mkdirSync(out, { recursive: true });
const prefix = `qin-free-probe-${Date.now()}-${name}-${reducedMotion?'reduced-':''}`, reportFile = path.join(out, prefix + 'report.json');
const report = { base: base.href, viewport: { name, width, height }, requestedReducedMotion: reducedMotion, ok: false, errors: [], actions: [], screenshots: {},
  fixture: '每次使用全新非持久化 Chromium 上下文、?dev 隔离测试存档；登录后以 Game.startMinigame("qin") 前置进入琴亭，随后通过真实按钮进入随手抚琴和静音，再以可信鼠标或模拟触摸逐弦、跨弦与左右滑动。',
  limitation: '场景前置不代表从山脚自然到达；手机为 Chromium 模拟触摸而非真机；静音状态不证明人耳听感。背景琴范围按原图估计 x=50..185、y=230..250，仅用于几何参考；真实美术轮廓、动画是否明显及底部是否裁切须人工看截图。伪元素的计算样式仅表示可能可见，不证明最终画面未遮挡；屏幕与进程采样可能错过短动画或音符，未捕获不能证明没有反馈。' };
console.log('REPORT', reportFile);

(async () => {
  let browser, context, page, cdp, held = false;
  try {
    browser = await chromium.launch();
    context = await browser.newContext({ viewport: { width, height }, isMobile: mobile, hasTouch: mobile,
      ...(reducedMotion ? { reducedMotion: 'reduce' } : {}) });
    page = await context.newPage();
    page.setDefaultTimeout(15000);
    page.on('console', m => { if (m.type() === 'error') report.errors.push(m.text()); });
    page.on('pageerror', e => report.errors.push(String(e)));
    const click = async selector => mobile ? page.locator(selector).first().tap() : page.locator(selector).first().click();
    const shot = async label => { const f = path.join(out, `${prefix}${label}.png`); await page.screenshot({ path: f }); report.screenshots[label] = f; };
    const url = new URL(base); url.search = '?dev&reset&days=1&date=2026-11-13&hour=10';
    await page.goto(url.href); await page.waitForFunction(() => window.__booted);
    report.reducedMotionMatches = await page.evaluate(() => matchMedia('(prefers-reduced-motion: reduce)').matches);
    if (reducedMotion) assert.equal(report.reducedMotionMatches, true, '浏览器未启用要求的减少动态效果前置');
    await page.locator('#nick').fill('山中客'); await click('#enter');
    if (await page.locator('#lookPicker').isVisible()) { await click('[data-look-id="m_short"]'); await click('#lookConfirm'); }
    await page.waitForFunction(() => window.__world && __world.hero);
    if (await page.locator('#tripSkip').isVisible()) await click('#tripSkip');
    if (await page.locator('#coachOk').isVisible()) await click('#coachOk');
    assert.equal(await page.evaluate(() => Store.NS), 'yq2t_', '必须使用测试存档');
    assert.deepEqual(await page.evaluate(() => Object.keys(localStorage).filter(k => k.startsWith('yq2_'))), [], '不得写正式存档');
    await page.evaluate(() => Game.startMinigame('qin'));
    await page.waitForFunction(() => Game.mg === 'qin' && window.__qin && __qin.line && __qin.tiles);
    report.beforeFree = await page.evaluate(() => ({ plucks: __qin.plucks || 0, activity: Tasks.activitySnapshot(), daily: Tasks.dailyView() }));
    await shot('qin-copy'); await click('#mgBtnRow button[data-id="free"]');
    await page.waitForFunction(() => __qin.free && document.querySelectorAll('#qinFree .qf-s').length === 7);
    report.afterOpen = await page.evaluate(() => ({ plucks: __qin.plucks || 0, activity: Tasks.activitySnapshot(), daily: Tasks.dailyView() }));
    if (!await page.evaluate(() => Sfx.muted)) await click('#mgMute');
    assert.equal(await page.evaluate(() => Sfx.muted), true, '必须通过真实按钮进入静音');
    report.muted = true;
    report.geometry = await page.evaluate(() => {
      const box = e => { const r=e.getBoundingClientRect(); return {left:r.left,top:r.top,right:r.right,bottom:r.bottom,width:r.width,height:r.height}; };
      const board=document.getElementById('qinFree'), canvas=document.querySelector('#game canvas'), footer=document.getElementById('disclaimer');
      const c=box(canvas), scene=window.__qin, cam=scene.cameras.main, view=cam.worldView;
      const pt=(x,y)=>({x:c.left+(x-view.x)*cam.zoom*c.width/cam.width,y:c.top+(y-view.y)*cam.zoom*c.height/cam.height});
      const a=pt(50,230),b=pt(185,250), boardBox=box(board), footerBox=box(footer);
      const info=document.getElementById('mgInfo'), row=document.getElementById('mgBtnRow');
      return {canvas:c,board:boardBox,footer:footerBox,info:box(info),buttonRow:box(row),
        backgroundInstrumentEstimate:{left:a.x,top:a.y,right:b.x,bottom:b.y,world:{left:50,top:230,right:185,bottom:250}},
        boardWithinViewport:boardBox.left>=0&&boardBox.top>=0&&boardBox.right<=innerWidth&&boardBox.bottom<=innerHeight,
        boardAboveFooter:boardBox.bottom<=footerBox.top,
        strings:[...board.querySelectorAll('.qf-s')].map(e=>({i:Number(e.dataset.i),box:box(e),stringBox:box(e.querySelector('b'))}))};
    });
    report.openChangedActivity = JSON.stringify(report.beforeFree.activity) !== JSON.stringify(report.afterOpen.activity);
    await shot('muted-ready');
    // 观察可信输入和浏览器自身启动的 CSS 动画；不更换监听器，不调用游戏方法。
    await page.evaluate(() => {
      const rec=window.__qinProbe={active:true,events:[],frames:[]};
      const styles=s=>({animationName:s.animationName,opacity:s.opacity,transform:s.transform,display:s.display,visibility:s.visibility});
      const snap=()=>({t:performance.now(),plucks:window.__qin?.plucks||0,muted:window.Sfx?.muted,
        ring:[...document.querySelectorAll('#qinFree .qf-s')].map(e=>{
          const stringStyle=styles(getComputedStyle(e.querySelector('b'))), afterStyle=getComputedStyle(e,'::after');
          const pseudo={...styles(afterStyle),content:afterStyle.content};
          const computedNoteCandidate=pseudo.content!=='none'&&pseudo.content!=='normal'&&pseudo.content!=='""'&&
            pseudo.display!=='none'&&pseudo.visibility==='visible'&&Number(pseudo.opacity)>0.05;
          return {i:Number(e.dataset.i),ring:e.classList.contains('ring'),animation:stringStyle.animationName,
            transform:stringStyle.transform,stringStyle,pseudo,computedNoteCandidate};
        }),
        info:document.getElementById('mgInfo')?.innerText,activity:Tasks.activitySnapshot()});
      rec.snap=snap;
      const frame=()=>{if(!rec.active)return;rec.frames.push(snap());requestAnimationFrame(frame)};requestAnimationFrame(frame);
      for(const type of ['pointerdown','pointermove','pointerup','animationstart']) document.addEventListener(type,e=>{
        if(!rec.active)return;const el=e.target, board=el&&el.closest&&el.closest('#qinFree');if(!board)return;
        rec.events.push({type,trusted:e.isTrusted,t:performance.now(),pointerType:e.pointerType||null,
          x:Number.isFinite(e.clientX)?e.clientX:null,y:Number.isFinite(e.clientY)?e.clientY:null,
          target:el.tagName,string:el.closest('.qf-s')?.dataset.i??null,animation:e.animationName||null,snapshot:snap()});
      },true);
    });
    if (mobile) cdp=await context.newCDPSession(page);
    const getPoint = async i => page.evaluate(i => {
      const line=document.querySelector(`#qinFree .qf-s[data-i="${i}"]`), r=line.getBoundingClientRect();
      const x=r.left+r.width*.55,y=r.top+r.height/2,at=document.elementFromPoint(x,y);
      return {x,y,at:at&&{tag:at.tagName,string:at.closest('.qf-s')?.dataset.i??null,board:!!at.closest('#qinFree')}};
    },i);
    const start = async p => { if(mobile)await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{id:1,x:p.x,y:p.y}]});else{await page.mouse.move(p.x,p.y);await page.mouse.down()}held=true; };
    const move = async p => { if(mobile)await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{id:1,x:p.x,y:p.y}]});else await page.mouse.move(p.x,p.y,{steps:3}); };
    const end = async () => { if(mobile)await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});else await page.mouse.up();held=false; };
    for (let i=0;i<7;i++) {
      const point=await getPoint(i); assert(point.at?.board, `第 ${i+1} 根弦被遮挡或不在画面`);
      const before=await page.evaluate(()=>window.__qinProbe.snap());
      await start(point); await end();
      const after=await page.evaluate(()=>window.__qinProbe.snap());
      await shot(`string-${i+1}`);
      report.actions.push({kind:'single',i,point,before,after});
      assert(after.plucks>before.plucks,`第 ${i+1} 根弦没有观察到拨弦计数增加`);
    }
    const top=await getPoint(1),bottom=await getPoint(5), beforeAcross=await page.evaluate(()=>window.__qinProbe.snap());
    assert(top.at?.board&&bottom.at?.board,'跨弦起点/终点不可触达');
    await start(top);
    for (let i=2;i<=5;i++) await move(await getPoint(i));
    await end();
    const afterAcross=await page.evaluate(()=>window.__qinProbe.snap());
    report.actions.push({kind:'across',from:top,to:bottom,before:beforeAcross,after:afterAcross,
      pluckDelta:afterAcross.plucks-beforeAcross.plucks});
    await shot('across'); assert(afterAcross.plucks>=beforeAcross.plucks+2,'跨弦除按下外没有观察到后续拨弦');
    const mid=await getPoint(3), beforeGlide=await page.evaluate(()=>window.__qinProbe.snap());
    const glide={x:Math.min(report.geometry.board.right-12,mid.x+50),y:mid.y};
    assert(glide.x-mid.x>=34,'屏幕空间不足以测左右滑音');
    await start(mid); await move(glide); await end();
    const afterGlide=await page.evaluate(()=>window.__qinProbe.snap());
    report.actions.push({kind:'glide',from:mid,to:glide,before:beforeGlide,after:afterGlide});
    await shot('glide'); assert(afterGlide.plucks>=beforeGlide.plucks+2,'左右滑动没有观察到额外拨弦');
    report.capture=await page.evaluate(()=>{const r=window.__qinProbe;r.active=false;return{events:r.events,frames:r.frames}});
    const downs=report.capture.events.filter(e=>e.type==='pointerdown'&&e.trusted);
    assert(downs.length>=9,'未观察到全部可信画布琴板按下事件');
    const acrossMoves=report.capture.events.filter(e=>e.type==='pointermove'&&e.trusted&&e.t>=beforeAcross.t&&e.t<=afterAcross.t);
    report.acrossInput={trustedMoves:acrossMoves.length,verticalTravel:acrossMoves.reduce((n,e)=>Math.max(n,Math.abs(e.y-top.y)),0)};
    assert(report.acrossInput.trustedMoves>0&&report.acrossInput.verticalTravel>10,'没有观察到可信的跨弦移动');
    report.animationStarts=report.capture.events.filter(e=>e.type==='animationstart').map(e=>({t:e.t,animation:e.animation,string:e.string}));
    report.anyRingFrame=report.capture.frames.some(f=>f.ring.some(x=>x.ring));
    report.noteSampling=report.actions.filter(a=>a.kind==='single').map(a=>{
      const next=report.actions.find(b=>b.before.t>a.before.t);
      const end=Math.min(a.after.t+1000,next?.before.t??Infinity);
      const samples=[a.after,...report.capture.frames.filter(f=>f.t>=a.after.t&&f.t<=end)]
        .map(f=>({t:f.t,...f.ring.find(x=>x.i===a.i)})).filter(f=>f.computedNoteCandidate);
      return {i:a.i,observedComputedCandidate:samples.length>0,sample:samples[0]||null,
        interpretation:samples.length?'计算样式显示音符可能可见；仍需看截图确认未遮挡':'本次未采到可见候选，可能错过短暂效果，视觉结论未定'};
    });
    report.final=await page.evaluate(()=>({plucks:__qin.plucks||0,activity:Tasks.activitySnapshot(),daily:Tasks.dailyView(),muted:Sfx.muted}));
    assert.equal(report.final.muted,true,'测试期间应保持静音');
    assert.deepEqual(report.errors,[],'console/pageerror 必须为零');
    report.visualReviewRequired=true; report.ok=true; // 仅表示操作及采样执行，非主观视觉/音效验收。
  } catch(e) {
    report.error=String(e.stack||e);report.inconclusive=true;process.exitCode=1;
    if(page) {
      report.capture=await page.evaluate(()=>{const r=window.__qinProbe;if(!r)return null;r.active=false;return{events:r.events,frames:r.frames}}).catch(()=>null);
      const f=path.join(out,`${prefix}failure.png`);await page.screenshot({path:f}).catch(()=>{});report.screenshots.failure=f;
    }
  } finally {
    if(held){if(mobile&&cdp)await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]}).catch(()=>{});else if(page)await page.mouse.up().catch(()=>{});}
    if(cdp)await cdp.detach().catch(()=>{});if(context)await context.close();if(browser)await browser.close();
    fs.writeFileSync(reportFile,JSON.stringify(report,null,2));
    console.log(JSON.stringify({ok:report.ok,inconclusive:!!report.inconclusive,error:report.error,visualReviewRequired:!!report.visualReviewRequired,report:reportFile},null,2));
  }
})().catch(e=>{console.error(e);process.exitCode=1});

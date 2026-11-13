// 木鱼真实输入诊断：只读取音频时钟、拍点与画面对象，不改动节拍、时间或游戏状态。
// 每次只开一个浏览器；由主代理依次运行不同 VIEW。
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const { chromium } = require(require.resolve('playwright', { paths: [path.join(__dirname, '../../test')] }));

const base = new URL(process.argv[2] || 'http://127.0.0.1:18943/');
const local = base.protocol === 'http:' && ['127.0.0.1', 'localhost'].includes(base.hostname);
const production = process.env.ALLOW_PRODUCTION === '1' && base.origin === 'https://yunqi-shanzhong-v2.vercel.app';
assert((local || production) && base.pathname === '/' && !base.search && !base.hash && !base.username && !base.password,
  '仅允许本机或显式允许的 v2 生产站根地址');
const views = { desktop: [1280, 800], mobile390: [390, 844], mobile375: [375, 667], wide1024: [1024, 572] };
const name = process.env.VIEW || 'desktop';
assert(views[name], '未知 VIEW');
const [width, height] = views[name], mobile = width < 500;
const out = path.join(__dirname, '../../shots');
fs.mkdirSync(out, { recursive: true });
const prefix = `muyu-input-${Date.now()}-${name}-`, reportFile = path.join(out, prefix + 'report.json');
const report = { base: base.href, viewport: { name, width, height }, ok: false, inconclusive: false, errors: [], attempts: [], screenshots: {},
  fixture: '全新隔离浏览器上下文，?dev 测试存档；每次尝试单独以前置进入木鱼场景、真实按钮开始跟唱，尝试间真实结束活动并重新前置场景。之后使用可信鼠标或模拟触摸及键盘空格，不直接调用 strike。',
  limitation: '读取音频 currentTime 与未命中拍点只用于观察和决定何时发送真实输入；进程调度、帧率、网络及浏览器音频播放可能影响时序。首次观察和事件捕获不是绝对精确的音频事件时刻；手机模拟不代表真机，也不证明人工听感。截图和定时采样可能错过短暂动画或文字，此时记为无结论。' };
console.log('REPORT', reportFile);

(async () => {
  let browser, context, page;
  try {
    browser = await chromium.launch();
    context = await browser.newContext({ viewport: { width, height }, isMobile: mobile, hasTouch: mobile });
    page = await context.newPage(); page.setDefaultTimeout(20000);
    page.on('console', m => { if (m.type() === 'error') report.errors.push(m.text()); });
    page.on('pageerror', e => report.errors.push(String(e)));
    const click = async selector => mobile ? page.locator(selector).first().tap() : page.locator(selector).first().click();
    const shot = async label => { const f = path.join(out, prefix + label + '.png'); await page.screenshot({ path: f }); report.screenshots[label] = f; };
    const url = new URL(base); url.search = '?dev&reset&days=1&date=2026-11-13&hour=10';
    await page.goto(url.href); await page.waitForFunction(() => window.__booted);
    await page.locator('#nick').fill('山中客'); await click('#enter');
    if (await page.locator('#lookPicker').isVisible()) { await click('[data-look-id="m_short"]'); await click('#lookConfirm'); }
    await page.waitForFunction(() => window.__world && __world.hero);
    if (await page.locator('#tripSkip').isVisible()) await click('#tripSkip');
    if (await page.locator('#coachOk').isVisible()) await click('#coachOk');
    assert.equal(await page.evaluate(() => Store.NS), 'yq2t_', '必须使用测试命名空间');
    assert.deepEqual(await page.evaluate(() => Object.keys(localStorage).filter(k => k.startsWith('yq2_'))), [], '不得创建正式存档');
    await page.evaluate(() => Game.startMinigame('muyu'));
    await page.waitForFunction(() => Game.mg === 'muyu' && window.__muyu && ['ready','error'].includes(__muyu._chantLoadState), null, { timeout: 30000 });
    if (await page.evaluate(() => __muyu._chantLoadState !== 'ready')) throw Error('唱诵清单未就绪，无法观察拍点');
    const point = await page.evaluate(() => {
      const canvas = document.querySelector('#game canvas'), r = canvas.getBoundingClientRect();
      for (const [fx, fy] of [[.5,.55],[.7,.55],[.3,.55],[.5,.7]]) {
        const x = r.left + r.width * fx, y = r.top + r.height * fy, el = document.elementFromPoint(x,y);
        if (el === canvas) return { x, y, target: el.tagName };
      }
      return null;
    });
    assert(point, '未找到可接收真实输入的画布点'); report.point = point;
    // 捕获阶段与下一个宏任务只读采样。对象 ID 仅用于分辨新出现的文字，不覆盖 Phaser 行为。
    await page.evaluate(() => {
      const ids = new WeakMap(); let next = 1;
      const id = o => { if (!ids.has(o)) ids.set(o,next++); return ids.get(o); };
      const snap = () => {
        const s=window.__muyu, b=s && s.running && s.man && s.chant ? s.beatsNow() : null;
        const pending=b ? b.beats.map((beat,j)=>({key:b.i+':'+j, beat, delta:b.t-beat}))
          .filter(x=>!s.hit.has(x.key)).sort((a,c)=>Math.abs(a.delta)-Math.abs(c.delta)) : [];
        const feedback=s && s.children ? s.children.list.filter(o=>typeof o.text==='string' && ['妙','好','早','晚','轻轻一敲'].includes(o.text))
          .map(o=>({id:id(o),text:o.text,type:o.type,visible:o.visible,alpha:o.alpha,x:o.x,y:o.y,depth:o.depth})) : [];
        return { t:performance.now(), sceneTime:s && s.time.now, running:!!s?.running,
          seg:s?.chant?.seg ?? null, audioTime:s?.chant?.time() ?? null, audioPaused:s?.chant?.audio?.paused ?? null,
          audioReadyState:s?.chant?.audio?.readyState ?? null, nearest:pending[0] || null,
          stats:s?.stats ? {...s.stats} : null, hitCount:s?.hit?.size ?? null,
          combo:s?.combo?.text ?? null, malletAngle:s?.mallet?.angle ?? null,
          muyuScale:s?.muyu ? {x:s.muyu.scaleX,y:s.muyu.scaleY} : null,
          muyuTweens:s?.muyu && s?.tweens ? s.tweens.getTweensOf(s.muyu).length : null, waveN:s?.waveN || 0,
          info:document.getElementById('mgInfo')?.innerText, subtitle:document.getElementById('subtitle')?.innerText,
          feedback, blocked:window.Game ? Game.ui.blocked(true) : null };
      };
      const d=window.__muyuInputProbe={events:[], active:true, snapshot:snap};
      for (const type of ['pointerdown','keydown']) document.addEventListener(type,e=>{
        if(!d.active || !window.Game || Game.mg!=='muyu' || (type==='keydown' && e.code!=='Space')) return;
        const event={type, trusted:e.isTrusted, pointerType:e.pointerType || null, code:e.code || null,
          target:{tag:e.target?.tagName || null,id:e.target?.id || null},before:snap()};
        d.events.push(event);
        const hitSelected=()=>{const key=event.before.nearest?.key,s=window.__muyu;return key&&s?.hit ? s.hit.has(key) : null};
        setTimeout(()=>{event.after=snap();event.nearestHitAfter=hitSelected()},0);
        setTimeout(()=>{event.after120ms=snap();event.nearestHitAfter120ms=hitSelected()},120);
      },true);
    });
    await shot('ready');
    // 每项重新开始一段，避免前一项截图与等待耗尽段落开始的远拍窗口。
    // 重新进入是明确的场景前置，时间、拍点与计分均由游戏自然运行。
    const plan = [
      { kind:'pointer', desired:'far' }, { kind:'pointer', desired:'near' },
      { kind:'keyboard', desired:'far' }, { kind:'keyboard', desired:'near' }
    ];
    for (const [attemptIndex,spec] of plan.entries()) {
      const a = { ...spec, attemptIndex, independentRun:true }; report.attempts.push(a);
      try {
        if(attemptIndex>0) {
          await click('#mgExit');
          await page.waitForFunction(() => Game.mg===null);
          await page.evaluate(() => Game.startMinigame('muyu'));
          await page.waitForFunction(() => Game.mg==='muyu' && window.__muyu && ['ready','error'].includes(__muyu._chantLoadState), null, {timeout:30000});
          if(await page.evaluate(() => __muyu._chantLoadState!=='ready')) throw Error('重新进入后唱诵清单未就绪');
        }
        await click('#mgBtnRow button[data-id="start"]');
        await page.waitForFunction(() => __muyu.running && __muyu.chant.audio && !__muyu.chant.audio.paused && __muyu.chant.time()>0,
          null, {timeout:20000});
        // 在等待条件前确定日志起点；选择时机后不再额外跨进程读取，缩短输入延迟。
        a.eventIndex = await page.evaluate(() => window.__muyuInputProbe.events.length);
        await page.waitForFunction(desired => {
          const s=window.__muyu, b=s && s.running && s.man && s.chant && s.beatsNow();
          if(!b || !s.chant.audio || s.chant.audio.paused) return false;
          const pending=b.beats.map((beat,j)=>({key:b.i+':'+j,d:b.t-beat})).filter(x=>!s.hit.has(x.key));
          const d=pending.length ? Math.min(...pending.map(x=>Math.abs(x.d))) : Infinity;
          return desired==='near' ? d<.06 : d>.40;
        }, spec.desired, { timeout: 12000, polling:'raf' });
        if (spec.kind==='keyboard') await page.keyboard.press('Space');
        else if (mobile) await page.touchscreen.tap(point.x,point.y);
        else await page.mouse.click(point.x,point.y);
        // 尽早截图以捕获持续 700ms 的文字；截图仍可能错过，不能替代对象采样。
        await shot(`${spec.kind}-${spec.desired}`);
        await page.waitForTimeout(180);
        a.event = await page.evaluate(i => window.__muyuInputProbe.events[i] || null, a.eventIndex);
        if (!a.event || !a.event.trusted || !a.event.before.running || a.event.before.blocked ||
            (spec.kind==='pointer' && (a.event.type!=='pointerdown' || a.event.target.tag!=='CANVAS' || a.event.pointerType!==(mobile?'touch':'mouse'))) ||
            (spec.kind==='keyboard' && (a.event.type!=='keydown' || a.event.code!=='Space'))) {
          a.inconclusive='未记录到运行中抵达预期目标的可信输入'; continue;
        }
        const delta=a.event.before.nearest?.delta;
        a.actualClass=Number.isFinite(delta) ? (Math.abs(delta)<.18?'near':Math.abs(delta)>.32?'far':'edge') : 'no-pending';
        a.matchedDesired=spec.desired==='near' ? a.actualClass==='near' : ['far','no-pending'].includes(a.actualClass);
        if (!a.matchedDesired) a.inconclusive='事件到达时已错过预选时机；以实际偏差为准';
        const seen=new Map([...(a.event.after?.feedback || []),...(a.event.after120ms?.feedback || [])].map(x=>[x.id,x]));
        a.newFeedback=[...seen.values()].filter(x=>!(a.event.before.feedback || []).some(y=>y.id===x.id));
        // 木槌有自动摆动，单靠角度或声波数变化不能证明这次输入被处理。
        // 空闲缩放为 (1,1)，bonk() 同步改为 (1.06,.92)；若采样错过则保持无结论。
        const beforeScale=a.event.before.muyuScale,afterScale=a.event.after?.muyuScale;
        a.animationObserved=!!beforeScale && !!afterScale &&
          a.event.before.muyuTweens===0 && a.event.after.muyuTweens>0 &&
          Math.abs(beforeScale.x-1)<.005 && Math.abs(beforeScale.y-1)<.005 &&
          afterScale.x>1.005 && afterScale.y<.995;
        const beforeStats=a.event.before.stats,afterStats=a.event.after120ms?.stats || a.event.after?.stats;
        a.statChanges=beforeStats && afterStats ? {
          perfect:afterStats.perfect-beforeStats.perfect, good:afterStats.good-beforeStats.good,
          miss:afterStats.miss-beforeStats.miss
        } : null;
        a.feedbackObserved=a.newFeedback.some(x=>x.visible && x.alpha>0 && (spec.desired==='near'
          ? (x.text==='妙'||x.text==='好') : x.text==='轻轻一敲'));
        a.nearestHitObserved=a.event.nearestHitAfter===true || a.event.nearestHitAfter120ms===true;
        a.scoreUnchanged=!!a.statChanges && a.statChanges.perfect===0 && a.statChanges.good===0;
        a.inputHandled=spec.desired==='near'
          ? !!(a.nearestHitObserved && a.feedbackObserved && a.statChanges &&
              ((a.statChanges.perfect>0 && a.newFeedback.some(x=>x.text==='妙')) ||
               (a.statChanges.good>0 && a.newFeedback.some(x=>x.text==='好'))))
          : !!(a.feedbackObserved && a.scoreUnchanged);
        if (a.matchedDesired && !a.inputHandled)
          a.inconclusive=spec.desired==='near'
            ? '可信输入已采样，但未同时观察到目标拍记命中、妙/好统计增加及对应新文字，不能证明游戏处理该输入'
            : '可信远拍输入已采样，但未同时观察到新「轻轻一敲」文字及妙/好分数未增加，不能证明该次响应符合预期';
      } catch(e) { a.inconclusive=String(e); }
    }
    report.events=await page.evaluate(() => { const d=window.__muyuInputProbe; d.active=false; return d.events; });
    report.formalStorageKeys=await page.evaluate(() => Object.keys(localStorage).filter(k=>k.startsWith('yq2_')));
    assert.deepEqual(report.formalStorageKeys, [], '不得写入正式存档');
    assert.deepEqual(report.errors, [], 'console/pageerror 必须为零');
    report.samplingValid=report.attempts.every(a=>!!a.event?.trusted && a.matchedDesired && !!a.event?.after);
    report.inputHandled=report.attempts.every(a=>a.inputHandled===true);
    report.feedbackObserved=report.attempts.every(a=>a.feedbackObserved===true);
    report.inconclusive=report.attempts.some(a=>a.inconclusive || !a.matchedDesired || !a.event?.after || !a.inputHandled);
    report.ok=!report.inconclusive;
    if(report.inconclusive) process.exitCode=1;
  } catch(e) {
    report.error=String(e.stack||e); report.inconclusive=true; process.exitCode=1;
    if(page) { report.lastState=await page.evaluate(() => window.__muyuInputProbe?.snapshot()).catch(()=>null); await shotFailure(); }
    async function shotFailure(){const f=path.join(out,prefix+'failure.png');await page.screenshot({path:f}).catch(()=>{});report.screenshots.failure=f}
  } finally {
    if(context) await context.close(); if(browser) await browser.close();
    fs.writeFileSync(reportFile, JSON.stringify(report,null,2));
    console.log(JSON.stringify({ok:report.ok,inconclusive:report.inconclusive,samplingValid:report.samplingValid,
      inputHandled:report.inputHandled,feedbackObserved:report.feedbackObserved,error:report.error,
      attempts:report.attempts.map(a=>({kind:a.kind,desired:a.desired,actualClass:a.actualClass,matchedDesired:a.matchedDesired,
        inputHandled:a.inputHandled,feedbackObserved:a.feedbackObserved,inconclusive:a.inconclusive})), report:reportFile},null,2));
  }
})().catch(e=>{console.error(e);process.exitCode=1});

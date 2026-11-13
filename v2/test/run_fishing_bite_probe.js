// 咬钩时序诊断：真实鼠标/模拟触摸抛竿与起竿；只读观察，不改游戏时钟或随机数。
// 串行运行：VIEW=desktop|mobile390|mobile375|wide1024 HOOK_DELAY_MS=2500 node v2/test/run_fishing_bite_probe.js [站点根 URL]
// 对生产站必须显式 ALLOW_PRODUCTION=1；各案例使用独立隔离存档，禁止与其他浏览器测试并行。
const fs=require('fs'),path=require('path'),assert=require('node:assert/strict');
const {chromium}=require(require.resolve('playwright',{paths:[path.join(__dirname,'../../test')]}));
const base=new URL(process.argv[2]||'http://127.0.0.1:18943/');
assert((base.protocol==='http:'&&['127.0.0.1','localhost'].includes(base.hostname))||
  (process.env.ALLOW_PRODUCTION==='1'&&base.origin==='https://yunqi-shanzhong-v2.vercel.app'), '仅允许本机或显式许可的指定生产站');
assert(base.pathname==='/'&&!base.search&&!base.hash&&!base.username&&!base.password,'必须使用站点根 URL');
const views={desktop:[1280,800],mobile390:[390,844],mobile375:[375,667],wide1024:[1024,572]};
const view=process.env.VIEW||'desktop';assert(views[view],'未知视口');
const delayText=process.env.HOOK_DELAY_MS||'0';
assert(/^\d+$/.test(delayText),'HOOK_DELAY_MS 必须为非负整数毫秒');
const hookDelayMs=Number(delayText);assert(Number.isSafeInteger(hookDelayMs)&&hookDelayMs<=10000,'HOOK_DELAY_MS 须在 0 到 10000 毫秒内');
const [width,height]=views[view],mobile=width<500,out=path.join(__dirname,'../../shots');
fs.mkdirSync(out,{recursive:true});
const prefix=`fishing-bite-${Date.now()}-${view}-`,reportFile=path.join(out,prefix+'report.json');
const report={ok:false,base:base.href,viewport:{view,width,height},namespace:'yq2t_',cases:[],
 fixture:'各案例独立隔离新存档；登录后以 Game.startMinigame("fishing") 前置场景，使用真实鼠标或模拟触摸抛竿和起竿，不改计时、状态、随机数或游戏速度。',
 limitations:'requestAnimationFrame 首次观察状态可能滞后真实事件；页面进程与自动化进程调度、帧率会影响时长及点按到达，不能据一次测量否定其他环境的卡顿或误判历史体验。移动端是 Chromium 模拟触摸，不是真机；无法证明真人听感。',
 measurement:'记录 performance.now 与 Phaser 场景时钟的状态切换观测值，区分抛竿动画+等待及咬钩窗口；按钮指针在 document 捕获阶段记录可信度、坐标和实际命中元素。',
 requestedHookDelayMs:hookDelayMs};
console.log('REPORT',reportFile);
(async()=>{
 let browser,context,page,active;
 try{
  browser=await chromium.launch();
  for(const kind of ['natural-timeout','timely-hook']){
   active={kind,ok:false,errors:[],screenshots:{}};report.cases.push(active);
   context=await browser.newContext({viewport:{width,height},isMobile:mobile,hasTouch:mobile});
   page=await context.newPage();page.setDefaultTimeout(15000);
   page.on('console',m=>{if(m.type()==='error')active.errors.push(m.text())});page.on('pageerror',e=>active.errors.push(String(e)));
   const click=async selector=>{const el=page.locator(selector).first();if(mobile)await el.tap();else await el.click()};
   const shot=async label=>{const f=path.join(out,prefix+kind+'-'+label+'.png');await page.screenshot({path:f});active.screenshots[label]=f};
   const url=new URL(base);url.search='?dev&reset&days=1&date=2026-11-13&hour=10';
   await page.goto(url.href);await page.waitForFunction(()=>window.__booted);
   await page.fill('#nick','山中客');await click('#enter');
   if(await page.locator('#lookPicker').isVisible()){await click('[data-look-id="m_short"]');await click('#lookConfirm')}
   await page.waitForFunction(()=>window.__world&&__world.hero);
   if(await page.locator('#tripSkip').isVisible())await click('#tripSkip');
   if(await page.locator('#coachOk').isVisible())await click('#coachOk');
   assert.equal(await page.evaluate(()=>Store.NS),'yq2t_','必须使用隔离存档');
   assert.deepEqual(await page.evaluate(()=>Object.keys(localStorage).filter(k=>k.startsWith('yq2_'))),[],'不得写入正式存档');
   await page.evaluate(()=>Game.startMinigame('fishing'));
   await page.waitForFunction(()=>window.__fishing&&Game.mg==='fishing'&&__fishing.state==='idle');
   await page.evaluate(()=>{
    const record=window.__biteProbe={active:true,transitions:[],events:[],timeOrigin:performance.timeOrigin};
    const snapshot=()=>{
     const s=window.__fishing,button=document.querySelector('#mgBtnRow button[data-id="hook"]'),r=button&&button.getBoundingClientRect();
     const x=r&&r.left+r.width/2,y=r&&r.top+r.height/2,top=r&&document.elementFromPoint(x,y);
     return {t:performance.now(),epoch:Date.now(),sceneNow:s&&s.time.now,state:s&&s.state,
      result:!document.getElementById('result').classList.contains('hidden'),
      info:document.getElementById('mgInfo')?.innerText,rule:document.getElementById('fishRule')?.innerText,
      hook:button?{text:button.innerText,rect:{left:r.left,top:r.top,width:r.width,height:r.height},
        display:getComputedStyle(button).display,visibility:getComputedStyle(button).visibility,
        pointerEvents:getComputedStyle(button).pointerEvents,
        atCenter:top&&{tag:top.tagName,id:top.id,button:top.closest&&top.closest('#mgBtnRow button')?.dataset.id}}:null};
    };
    record.snapshot=snapshot;
    let previous=null;
    const sample=()=>{if(!record.active)return;const x=snapshot();
     if(x.state!==previous){record.transitions.push(x);previous=x.state}requestAnimationFrame(sample)};
    for(const type of ['pointerdown','pointerup','click'])document.addEventListener(type,e=>{
     if(!record.active)return;const b=e.target&&e.target.closest&&e.target.closest('#mgBtnRow button');
     record.events.push({type,t:performance.now(),epoch:Date.now(),trusted:e.isTrusted,pointerType:e.pointerType||null,
      x:e.clientX,y:e.clientY,target:e.target&&{tag:e.target.tagName,id:e.target.id},button:b&&b.dataset.id,snapshot:snapshot()});
    },true);
    requestAnimationFrame(sample);
   });
   await shot('ready');
   await click('#mgBtnRow button[data-id="cast"]');
   // 允许观察 Muse 提及的较长等待；不因理论常数提前判定失败。
   await page.waitForFunction(()=>window.__biteProbe.transitions.some(t=>t.state==='bite'),null,{timeout:65000,polling:'raf'});
   if(kind==='natural-timeout'){
    // 截图不停止游戏，若截图耗时跨过窗口仍可由浏览器内轨迹记录。
    await shot('bite');
    await page.waitForFunction(()=>!document.getElementById('result').classList.contains('hidden'),null,{timeout:20000});
    await shot('timeout-result');
   }else{
    // 从观察到 bite 后真实等待指定时长；计时和游戏保持自然运行。
    // 观察/跨进程调度可能延后输入，最终以可信 pointerdown 的页面时钟为准。
    if(hookDelayMs)await page.waitForTimeout(hookDelayMs);
    const attempt=await page.evaluate(()=>{const b=document.querySelector('#mgBtnRow button[data-id="hook"]');
     const state=window.__fishing&&__fishing.state,at=performance.now();if(!b)return {at,state,point:null};
     const r=b.getBoundingClientRect(),x=r.left+r.width/2,y=r.top+r.height/2,e=document.elementFromPoint(x,y);
     return {at,state,point:{x,y,width:r.width,height:r.height,atCenter:e&&{tag:e.tagName,id:e.id,button:e.closest&&e.closest('#mgBtnRow button')?.dataset.id}}};});
    active.hookAttempt=attempt;
    const point=active.point=attempt.point;
    if(attempt.state==='bite'&&point&&point.width>0&&point.height>0){
     if(mobile)await page.touchscreen.tap(point.x,point.y);else await page.mouse.click(point.x,point.y);
    }else active.inputUnavailable='尝试起竿时已不在咬钩状态，或按钮不存在/无尺寸';
    await page.waitForTimeout(350);
    await shot('after-input');
   }
   active.capture=await page.evaluate(()=>{const r=window.__biteProbe;r.active=false;return {timeOrigin:r.timeOrigin,transitions:r.transitions,events:r.events,last:r.snapshot()}});
   const cast=active.capture.events.find(e=>e.type==='pointerdown'&&e.trusted&&e.button==='cast'&&e.snapshot.state==='idle');
   const states=active.capture.transitions,castState=states.find(t=>t.state==='cast'),wait=states.find(t=>t.state==='wait'),bite=states.find(t=>t.state==='bite');
   const afterBite=states.find(t=>t.t>bite?.t&&t.state!=='bite');
   const hook=active.capture.events.find(e=>e.type==='pointerdown'&&e.trusted&&e.button==='hook');
   active.timing={castInputToBiteMs:cast&&bite?bite.t-cast.t:null,castStateToBiteMs:castState&&bite?bite.t-castState.t:null,
    waitToBiteMs:wait&&bite?bite.t-wait.t:null,biteToNextStateWallMs:bite&&afterBite?afterBite.t-bite.t:null,
    biteToNextStateSceneMs:bite&&afterBite?afterBite.sceneNow-bite.sceneNow:null,
    biteToAttemptMs:bite&&active.hookAttempt?active.hookAttempt.at-bite.t:null,
    biteToHookInputMs:bite&&hook?hook.t-bite.t:null};
   active.observed={castTrusted:!!cast,biteObserved:!!bite,hookButton:bite&&bite.hook,
    hookTrusted:!!hook,hookInputState:hook&&hook.snapshot.state,finalState:active.capture.last.state,
    timeoutResult:active.capture.last.result,enteredReel:states.some(t=>t.state==='reel')||active.capture.last.state==='reel'};
   assert(cast,'必须记录实际到达抛竿按钮的可信指针事件');assert(bite,'必须实际观察到咬钩状态');
   assert.deepEqual(active.errors,[],'console/pageerror 必须为零');
   if(kind==='natural-timeout'){
    assert(afterBite&&afterBite.state==='idle'&&active.capture.last.result,'未观察到自然超时并出现结果卡');
    active.ok=true;
   }else{
    // 如果真实输入因调度或遮挡未命中，只作为本次失败/无结论，不篡改时间或重试冒充成功。
    active.ok=!!(hook&&hook.snapshot.state==='bite'&&active.observed.enteredReel);
    if(!active.ok){active.inconclusive=true;active.reason='等待及调度后，实际按钮输入未在咬钩状态命中并进入收线；请核对请求延迟、实际时间和命中元素。';process.exitCode=1;}
   }
   await context.close();context=null;page=null;
  }
  report.ok=report.cases.length===2&&report.cases.every(c=>c.ok);
 }catch(e){report.error=String(e.stack||e);if(active)active.error=report.error;process.exitCode=1;
  if(page){const f=path.join(out,prefix+'failure.png');await page.screenshot({path:f}).catch(()=>{});if(active)active.screenshots.failure=f;
   if(active&&!active.capture)active.capture=await page.evaluate(()=>{const r=window.__biteProbe;if(!r)return null;r.active=false;return {timeOrigin:r.timeOrigin,transitions:r.transitions,events:r.events,last:r.snapshot()}}).catch(()=>null);}}
 finally{fs.writeFileSync(reportFile,JSON.stringify(report,null,2));if(context)await context.close();if(browser)await browser.close();
  console.log(JSON.stringify({ok:report.ok,cases:report.cases.map(c=>({kind:c.kind,ok:c.ok,inconclusive:c.inconclusive,timing:c.timing,observed:c.observed,error:c.error})),error:report.error,report:reportFile},null,2));}
})().catch(e=>{console.error(e);process.exitCode=1});

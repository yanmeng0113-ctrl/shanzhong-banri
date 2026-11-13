// 自然钓鱼失败：仅小游戏场景前置，真实鼠标/触摸抛竿、起竿、操作画布。
// 用法：VIEW=desktop|mobile390|mobile375|wide1024 node v2/test/run_fishing_failure.js [站点根地址]
// 一次只启动一个浏览器；不同用例独立上下文。不得并行运行其他浏览器测试。
const fs=require('fs'),path=require('path'),assert=require('node:assert/strict');
const {chromium}=require(require.resolve('playwright',{paths:[path.join(__dirname,'../../test')]}));
const base=new URL(process.argv[2]||'http://127.0.0.1:18943/');
assert((base.protocol==='http:'&&['localhost','127.0.0.1'].includes(base.hostname))||
 (process.env.ALLOW_PRODUCTION==='1'&&base.origin==='https://yunqi-shanzhong-v2.vercel.app'),'仅允许本机或显式许可的 v2 生产站');
assert(base.pathname==='/'&&!base.search&&!base.hash&&!base.username&&!base.password,'请使用站点根地址');
const views={desktop:[1280,800],mobile390:[390,844],mobile375:[375,667],wide1024:[1024,572]};
const view=process.env.VIEW||'desktop';assert(views[view],'未知尺寸');
const [width,height]=views[view],mobile=width<500,out=path.join(__dirname,'../../shots');fs.mkdirSync(out,{recursive:true});
const prefix='fishing-failure-'+Date.now()+'-'+view+'-',reportFile=path.join(out,prefix+'report.json');
const report={ok:false,base:base.href,viewport:{view,width,height},cases:[],
 fixture:'每项在新浏览器隔离存档登录后通过 Game.startMinigame 前置钓鱼场景；抛竿、起竿及画布操作使用真实鼠标或触摸，不改游戏状态、速度或随机数。',
 limitations:'浏览器模拟触摸并非真机；为验证脱框失败，脚本读取鱼的位置选择按住或松开，不代表自然玩家的手感或成功率。若随机运动先导致成功则本次不通过，不能证明失败路径。'};
console.log('REPORT',reportFile);
(async()=>{
 let browser,context,page,cdp,held=false,active;
 try{
  browser=await chromium.launch();
  for(const kind of ['bite-timeout','reel-miss']){
   active={kind,ok:false,errors:[],screenshots:{}};report.cases.push(active);
   context=await browser.newContext({viewport:{width,height},isMobile:mobile,hasTouch:mobile});page=await context.newPage();page.setDefaultTimeout(15000);
   page.on('console',m=>{if(m.type()==='error')active.errors.push(m.text())});page.on('pageerror',e=>active.errors.push(String(e)));
   const click=async selector=>{const l=page.locator(selector).first();if(mobile)await l.tap();else await l.click()};
   const shot=async label=>{const f=path.join(out,prefix+kind+'-'+label+'.png');await page.screenshot({path:f});active.screenshots[label]=f};
   const url=new URL(base);url.search='?dev&reset&days=1&date=2026-11-13&hour=10';
   await page.goto(url.href);await page.waitForFunction(()=>window.__booted);await page.fill('#nick','山中客');await click('#enter');
   if(await page.locator('#lookPicker').isVisible()){await click('[data-look-id="m_short"]');await click('#lookConfirm')}
   await page.waitForFunction(()=>window.__world&&__world.hero);if(await page.locator('#tripSkip').isVisible())await click('#tripSkip');if(await page.locator('#coachOk').isVisible())await click('#coachOk');
   assert.equal(await page.evaluate(()=>Store.NS),'yq2t_');assert.deepEqual(await page.evaluate(()=>Object.keys(localStorage).filter(k=>k.startsWith('yq2_'))),[]);
   await page.evaluate(()=>Game.startMinigame('fishing'));await page.waitForFunction(()=>window.__fishing&&Game.mg==='fishing'&&__fishing.state==='idle');
   const snapshot=()=>page.evaluate(()=>({book:Store.get('fishbook',{}),dailyFish:!!Tasks.state().done.fish,activityFish:Tasks.activityToday().fish,markedFish:Tasks.activityDone('fish')}));
   active.before=await snapshot();
   await page.evaluate(()=>{window.__fishFailureEvents=[];document.addEventListener('pointerdown',e=>{if(Game.mg==='fishing'){const btn=e.target&&e.target.closest&&e.target.closest('#mgBtnRow button');window.__fishFailureEvents.push({t:performance.now(),type:e.type,trusted:e.isTrusted,pointerType:e.pointerType,target:e.target&&e.target.id,button:btn&&btn.dataset.id,state:window.__fishing&&__fishing.state})}},true)});
   await click('#mgBtnRow button[data-id="cast"]');
   await page.waitForFunction(()=>__fishing.state==='bite',null,{timeout:11000});
   if(kind==='reel-miss'){
    await click('#mgBtnRow button[data-id="hook"]');await page.waitForFunction(()=>__fishing.state==='reel');await shot('reel');
    const pt=await page.evaluate(()=>{const canvas=document.querySelector('#game canvas'),r=canvas.getBoundingClientRect();for(const fy of [.48,.55,.4,.65])for(const fx of [.5,.35,.65,.2,.8]){const x=r.left+r.width*fx,y=r.top+r.height*fy;if(document.elementFromPoint(x,y)===canvas)return {x,y}}return null});
    assert(pt,'画布上没有可用的真实指针坐标');active.point=pt;cdp=mobile?await context.newCDPSession(page):null;
    const press=async down=>{if(held===down)return;held=down;if(mobile)await cdp.send('Input.dispatchTouchEvent',{type:down?'touchStart':'touchEnd',touchPoints:down?[{id:1,x:pt.x,y:pt.y}]:[]});else if(down){await page.mouse.move(pt.x,pt.y);await page.mouse.down()}else await page.mouse.up()};
    active.samples=[];await press(true);
    for(let i=0;i<250;i++){
     const s=await page.evaluate(()=>({state:__fishing.state,fish:__fishing.fishPos.y,zone:__fishing.zone.y,zoneH:__fishing.zone.h,progress:__fishing.progress,result:!document.getElementById('result').classList.contains('hidden')}));
     if(i%10===0)active.samples.push(s);if(s.state!=='reel'||s.result)break;
     await press(s.fish<.5);await page.waitForTimeout(70);
    }
    await press(false);if(cdp){await cdp.detach();cdp=null}
   }
   await page.waitForFunction(()=>!document.getElementById('result').classList.contains('hidden'),null,{timeout:12000});
   active.after=await snapshot();active.result=await page.evaluate(()=>({why:document.getElementById('resWhy').innerText,got:document.getElementById('resGot').innerText,task:document.getElementById('resTask').innerText,state:__fishing.state,catch:__fishing.lastCatch||null,events:window.__fishFailureEvents}));
   await shot('result');assert.equal(active.result.state,'idle','自然失败应回到待抛竿状态');assert.equal(active.result.catch,null,'失败不得产生渔获');
   assert.match(active.result.why,kind==='bite-timeout'?/没赶上起竿/:/游出了绿框/);assert.match(active.result.task,/再试一竿/);assert.doesNotMatch(active.result.task,/图鉴还是/);
   assert.deepEqual(active.after,active.before,'失败前后的图鉴、钓鱼数量与任务状态应一致');
   const events=active.result.events;assert(events.some(e=>e.trusted&&e.button==='cast'&&e.state==='idle'),'抛竿需要可信指针事件');
   if(kind==='reel-miss')assert(events.some(e=>e.trusted&&e.button==='hook'&&e.state==='bite')&&events.some(e=>e.trusted&&e.state==='reel'),'起竿及拉力阶段需要可信指针事件');
   assert.deepEqual(active.errors,[],'console/pageerror 必须为零');active.ok=true;
   await context.close();context=null;page=null;
  }
  report.ok=true;
 }catch(e){report.error=String(e.stack||e);if(active)active.error=report.error;process.exitCode=1;if(page){const f=path.join(out,prefix+'failure.png');await page.screenshot({path:f}).catch(()=>{});if(active)active.screenshots.failure=f}}
 finally{if(held&&page){if(mobile&&cdp)await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]}).catch(()=>{});else await page.mouse.up().catch(()=>{})}if(cdp)await cdp.detach().catch(()=>{});fs.writeFileSync(reportFile,JSON.stringify(report,null,2));if(context)await context.close();if(browser)await browser.close();console.log(JSON.stringify({ok:report.ok,cases:report.cases.map(c=>({kind:c.kind,ok:c.ok,error:c.error})),error:report.error,report:reportFile},null,2))}
})().catch(e=>{console.error(e);process.exitCode=1});

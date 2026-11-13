// 地图活动带路观察：每次只运行一个视口、目标和模式，严格串行。
// 不调用带路函数、设置场景/坐标/库存或修改游戏时钟；所有出发操作均经过真实地图输入。
// CASE=sweep|zen|jingshi|dan|star MODE=unvisited|visited VIEW=desktop|mobile390|mobile375|wide1024
const fs = require('fs');
const path = require('path');
const assert = require('node:assert/strict');
const { chromium } = require(require.resolve('playwright', { paths: [path.join(__dirname, '../../test')] }));

const base = new URL(process.argv[2] || 'http://127.0.0.1:18943/');
assert((base.protocol === 'http:' && ['127.0.0.1', 'localhost'].includes(base.hostname)) ||
  (process.env.ALLOW_PRODUCTION === '1' && base.origin === 'https://yunqi-shanzhong-v2.vercel.app'), '只允许本地或显式许可的 v2 生产站');
assert(base.pathname === '/' && !base.search && !base.hash && !base.username && !base.password, '请输入站点根地址');
const views = { desktop: [1280,800], mobile390: [390,844], mobile375: [375,667], wide1024: [1024,572] };
const cases = {
  sweep: { map:'court', hot:'sweep', mg:'sweep', node:[210,167], hour:10 },
  zen: { map:'east', hot:'zen', mg:'zen', node:[695,167], hour:10 },
  jingshi: { map:'dao', hot:'jingshi', mg:'jingshi', node:[695,577], hour:10 },
  dan: { map:'dao', hot:'dan', mg:'dan', node:[695,577], hour:10 },
  star: { map:'dao', hot:'star', mg:'star', node:[695,577], hour:20 }
};
const view = process.env.VIEW || 'desktop', caseId = process.env.CASE || 'sweep', mode = process.env.MODE || 'unvisited';
assert(views[view] && cases[caseId] && ['unvisited','visited'].includes(mode), '无效 VIEW、CASE 或 MODE');
const timeout = Number(process.env.ROUTE_TIMEOUT_MS || 120000);
assert(Number.isFinite(timeout) && timeout >= 10000 && timeout <= 300000, '路线超时应为 10000–300000 毫秒');
const spec = cases[caseId], [width,height] = views[view], mobile = width < 500;
const out = path.join(__dirname, '../../shots'); fs.mkdirSync(out, { recursive: true });
const prefix = `activity-route-${Date.now()}-${view}-${caseId}-${mode}-`, reportFile = path.join(out, prefix+'report.json');
const report = { base:base.href, viewport:{view,width,height}, caseId, mode, expected:spec, ok:false, errors:[],
  fixture:'独立新浏览器上下文，测试日期、登录天数和小时由 URL 指定；以真实界面输入昵称、选择外观、点选全景地点和活动。visited 模式先通过地图地点带路自然到访，再选择活动；不前置坐标、库存、场景或任务。',
  limitation:'方向选择为测试人员操作；自动等待、采样和截图会影响耗时。手机为 Chromium 模拟触摸，不代表真实手机。测试日期/夜间为隔离参数，不代表自然跨日或自然夜晚。仅覆盖本次路线。',
  actions:[], stages:{}, screenshots:{} };
console.log('REPORT', reportFile);

(async () => {
  let browser, context, page;
  const started=Date.now();
  try {
    browser=await chromium.launch();
    context=await browser.newContext({viewport:{width,height},isMobile:mobile,hasTouch:mobile});
    page=await context.newPage();page.setDefaultTimeout(15000);
    page.on('console',m=>{if(m.type()==='error')report.errors.push(m.text())});
    page.on('pageerror',e=>report.errors.push(String(e)));
    const click=async selector=>{const e=page.locator(selector).first();if(mobile)await e.tap();else await e.click();report.actions.push({kind:mobile?'touch':'mouse',selector,t:Date.now()-started})};
    const shot=async label=>{const f=path.join(out,prefix+label+'.png');await page.screenshot({path:f});report.screenshots[label]=f};
    const snapshot=()=>page.evaluate(()=>{
      const w=window.__world, a=document.getElementById('act'), t=document.getElementById('toast'),g=Game._taskGuide;
      return {t:performance.now(),map:w&&w.mapId,x:w&&w.hero&&w.hero.x,y:w&&w.hero&&w.hero.y,
        hot:w&&w.hot&&w.hot.id,act:a&&{text:a.textContent,hidden:a.classList.contains('hidden')},
        target:w&&w.target&&{x:w.target.x,y:w.target.y,reached:w.target.reached,remaining:w.target.path&&w.target.path.length},
        transition:!!(w&&w._routeTransition), guide:g&&{map:g.map,key:g.key,id:g.id,expectedMap:g.expectedMap},
        mg:Game.mg,visited:Store.get('visited',[]),toast:t&&{text:t.textContent,on:t.classList.contains('on')},
        daoGuide:!document.getElementById('daoGuide').classList.contains('hidden')};
    });
    const url=new URL(base);url.search=`?dev&reset&days=1&date=2026-11-13&hour=${spec.hour}`;
    await page.goto(url.href);await page.waitForFunction(()=>window.__booted);
    await page.locator('#nick').fill('山中客');await click('#enter');
    if(await page.locator('#lookPicker').isVisible()){await click('[data-look-id="m_short"]');await click('#lookConfirm')}
    await page.waitForFunction(()=>window.__world&&__world.hero&&Game.started);
    if(await page.locator('#tripSkip').isVisible())await click('#tripSkip');
    if(await page.locator('#coachOk').isVisible())await click('#coachOk');
    assert.equal(await page.evaluate(()=>Store.NS),'yq2t_','必须使用隔离测试存档');
    assert.deepEqual(await page.evaluate(()=>Object.keys(localStorage).filter(k=>k.startsWith('yq2_'))),[],'不得创建正式存档');
    report.stages.spawn=await snapshot();assert.equal(report.stages.spawn.map,'foot','必须从山脚新档出发');
    await page.evaluate(()=>{
      const trace=window.__activityRouteTrace={samples:[],events:[],active:true};
      const snap=()=>{const w=window.__world,a=document.getElementById('act'),t=document.getElementById('toast'),g=Game._taskGuide;
        return {t:performance.now(),map:w&&w.mapId,x:w&&w.hero&&w.hero.x,y:w&&w.hero&&w.hero.y,
          hot:w&&w.hot&&w.hot.id,act:a&&{text:a.textContent,hidden:a.classList.contains('hidden')},
          target:w&&w.target&&{x:w.target.x,y:w.target.y,reached:w.target.reached,remaining:w.target.path&&w.target.path.length},
          transition:!!(w&&w._routeTransition),guide:g&&{map:g.map,key:g.key,id:g.id,expectedMap:g.expectedMap},mg:Game.mg,
          visited:Store.get('visited',[]),toast:t&&{text:t.textContent,on:t.classList.contains('on')}}};
      trace.timer=setInterval(()=>{if(trace.active)trace.samples.push(snap())},150);
      for(const type of ['pointerdown','pointerup','click','keydown'])document.addEventListener(type,e=>{
        if(!trace.active)return;const el=e.target;
        const activity=el&&el.closest&&el.closest('[data-activity-id]');
        trace.events.push({type,t:performance.now(),trusted:e.isTrusted,pointerType:e.pointerType||null,key:e.key||null,
          activityId:activity&&activity.dataset.activityId,onWorldCanvas:!!(el&&el.closest&&el.closest('#game')),
          target:el&&{tag:el.tagName,id:el.id,className:typeof el.className==='string'?el.className:'',text:(el.textContent||'').slice(0,80)},snapshot:snap()});
      },true);
    });
    const chooseNode=async()=>{
      await click('#btnMap');
      const p=await page.evaluate(([x,y])=>{const cv=document.getElementById('mapCv'),r=cv.getBoundingClientRect(),o=Panorama.origin();
        return {x:r.left+o.x+x*o.s,y:r.top+o.y+y*o.s,rect:{left:r.left,top:r.top,right:r.right,bottom:r.bottom}}},spec.node);
      assert(p.x>=p.rect.left&&p.x<=p.rect.right&&p.y>=p.rect.top&&p.y<=p.rect.bottom,'目标节点中心须位于地图画布');
      if(mobile)await page.touchscreen.tap(p.x,p.y);else await page.mouse.click(p.x,p.y);
      report.actions.push({kind:mobile?'touch':'mouse',target:'map-node',point:p,t:Date.now()-started});
      await page.waitForFunction(id=>Panorama.selected&&Panorama.selected.id===id,spec.map);
      report.stages.selected=await page.locator('#mapSelection').innerText();
    };
    const observe=async phase=>{
      const begun=Date.now();let lastMoving=Date.now(),previous=null,last=null;
      while(Date.now()-begun<timeout){
        if(await page.locator('#daoGuide').isVisible()){await click('#daoSkip');lastMoving=Date.now()}
        last=await snapshot();
        if(last.mg===spec.mg)return {status:'arrived',elapsedMs:Date.now()-begun,state:last};
        if(previous&&(last.map!==previous.map||Math.hypot((last.x||0)-(previous.x||0),(last.y||0)-(previous.y||0))>0.6))lastMoving=Date.now();
        if(last.target||last.guide||last.transition)lastMoving=Date.now();
        if(Date.now()-begun>5000&&Date.now()-lastMoving>5000&&!last.daoGuide&&!last.mg)
          return {status:'stopped',elapsedMs:Date.now()-begun,state:last};
        previous=last;await page.waitForTimeout(200);
      }
      return {status:'timeout',elapsedMs:Date.now()-begun,state:last};
    };
    await shot('spawn');
    if(mode==='visited'){
      await chooseNode();await click('#mapSelection [data-place-go]');
      report.stages.visit=await observe('visit');
      assert.equal(report.stages.visit.state.map,spec.map,'地点带路须自然到目标场景');
      assert.equal(report.stages.visit.status,'stopped','先到访时应到场景并停下，不应提前开始指定活动');
      assert(report.stages.visit.state.visited.includes(spec.map),'到访状态应由实际走路产生');
      await shot('visited');
    }
    await chooseNode();
    const selector=`#mapSelection [data-activity-id="${spec.hot}"]`;
    assert.equal(await page.locator(selector).count(),1,'所选地点须有目标活动按钮');
    report.stages.beforeActivity=await snapshot();await shot('activity-before');
    await click(selector);report.stages.activity=await observe('activity');
    await shot('activity-after');
    report.capture=await page.evaluate(()=>{const r=window.__activityRouteTrace;r.active=false;clearInterval(r.timer);return {samples:r.samples,events:r.events}});
    assert(report.capture.events.some(e=>e.type==='pointerdown'&&e.trusted&&e.target&&e.target.id==='mapCv'),'必须有可信全景地图输入');
    assert(report.capture.events.some(e=>e.type==='click'&&e.trusted&&e.activityId===spec.hot),'必须有可信活动按钮点击');
    report.manualWorldInputs=report.capture.events.filter(e=>e.trusted&&((e.type==='pointerdown'&&e.onWorldCanvas)||e.type==='keydown'));
    report.arrived=report.stages.activity.status==='arrived';
    report.expectedMap=spec.map;report.actualMap=report.stages.activity.state.map;
    report.ok=report.arrived&&report.actualMap===spec.map&&report.errors.length===0;
    if(!report.ok){report.error='未自然到达指定活动，详见路线状态和事件轨迹';process.exitCode=1}
  }catch(e){
    report.error=String(e.stack||e);process.exitCode=1;
    if(page){report.lastState=await page.evaluate(()=>({map:window.__world&&__world.mapId,x:window.__world&&__world.hero&&__world.hero.x,
      y:window.__world&&__world.hero&&__world.hero.y,hot:window.__world&&__world.hot&&__world.hot.id,mg:window.Game&&Game.mg,
      guide:window.Game&&Game._taskGuide,toast:document.getElementById('toast')&&document.getElementById('toast').textContent})).catch(()=>null);
      const f=path.join(out,prefix+'failure.png');await page.screenshot({path:f}).catch(()=>{});report.screenshots.failure=f}
  }finally{
    report.elapsedMs=Date.now()-started;
    if(page&&!report.capture)report.capture=await page.evaluate(()=>{const r=window.__activityRouteTrace;if(!r)return null;r.active=false;clearInterval(r.timer);return {samples:r.samples,events:r.events}}).catch(()=>null);
    fs.writeFileSync(reportFile,JSON.stringify(report,null,2));if(context)await context.close();if(browser)await browser.close();
    console.log(JSON.stringify({ok:report.ok,arrived:report.arrived,status:report.stages.activity&&report.stages.activity.status,
      actualMap:report.actualMap,expectedMap:report.expectedMap,error:report.error,report:reportFile},null,2));
  }
})().catch(e=>{console.error(e);process.exitCode=1});

// 南门屋檐复现：从明确的道观场景前置，通过真实地点按钮一次选择东院。
// 截图仅供人工判读；运行期间不暂停场景、不改变移动目标或角色位置。
const fs=require('fs'),path=require('path'),assert=require('node:assert/strict');
const {chromium}=require(require.resolve('playwright',{paths:[path.join(__dirname,'../../test')]}));
const base=new URL(process.argv[2]||'http://127.0.0.1:18943/');
assert(['127.0.0.1','localhost'].includes(base.hostname)||
 (process.env.ALLOW_PRODUCTION==='1'&&base.origin==='https://yunqi-shanzhong-v2.vercel.app'), '线上须显式 ALLOW_PRODUCTION=1 且为指定 v2');
const views={desktop:[1180,757],mobile375:[375,667],mobile390:[390,844],wide1024:[1024,572]};
const name=process.env.VIEW||'desktop';assert(views[name],'VIEW 不存在');
const [width,height]=views[name],timeout=Number(process.env.ROUTE_TIMEOUT_MS||150000);
const out=path.join(__dirname,'../../shots'),prefix='south-gate-'+Date.now()+'-'+name+'-';fs.mkdirSync(out,{recursive:true});
const report={base:base.href,view:{name,width,height},fixture:'在初始登录后 scene.restart 到道观默认出生点；仅证明此处一次真实选择之后的路线，不计为到达道观的证据。',visualReviewRequired:true,ok:false,errors:[],screenshots:[],routes:[],fixtures:[],walks:[]};
const reportFile=path.join(out,prefix+'report.json');console.log('REPORT',reportFile);
(async()=>{let browser,context,page;
 try{
  browser=await chromium.launch();context=await browser.newContext({viewport:{width,height},isMobile:width<500,hasTouch:width<500});page=await context.newPage();page.setDefaultTimeout(12000);
  page.on('console',m=>{if(m.type()==='error')report.errors.push(m.text())});page.on('pageerror',e=>report.errors.push(String(e)));
  const click=async selector=>{const e=page.locator(selector).first();if(width<500)await e.tap();else await e.click()};
  const shot=async suffix=>{const file=path.join(out,prefix+suffix+'.png');await page.screenshot({path:file});report.screenshots.push(file)};
  const state=()=>page.evaluate(()=>{const w=window.__world;return w&&w.hero?{map:w.mapId,x:w.hero.x,y:w.hero.y,depth:w.hero.depth,face:w.face,target:!!w.target,guide:!!Game._taskGuide,transition:!!w._routeTransition,mg:Game.mg,scenePaused:w.scene.isPaused(),loopNow:Game.game.loop.now}:null});
  const url=new URL(base);url.search='?dev&reset&days=1&date=2026-11-13&hour=10';await page.goto(url.href);await page.waitForFunction(()=>window.__booted);
  await page.fill('#nick','山中客');await click('#enter');if(await page.locator('#lookPicker').isVisible()){await click('[data-look-id="m_short"]');await click('#lookConfirm')}
  await page.waitForFunction(()=>window.__world&&__world.hero);if(await page.locator('#tripSkip').isVisible())await click('#tripSkip');if(await page.locator('#coachOk').isVisible())await click('#coachOk');
  assert.equal(await page.evaluate(()=>Store.NS),'yq2t_','必须使用隔离测试存档');
  await page.evaluate(()=>Game.game.scene.getScene('World').scene.restart({map:'dao',spawn:{x:238,y:800,face:'up'}}));await page.waitForFunction(()=>__world.mapId==='dao'&&__world.hero);await page.waitForTimeout(250);
  if(await page.locator('#daoGuide').isVisible())await click('#daoSkip');
  const route=async(destination,expected,thresholds,ascending)=>{
   const entry={destination,expected,listClicks:0,samples:[]};report.routes.push(entry);
   await page.evaluate(()=>{window.__southTrace=[];window.__southTimer=setInterval(()=>{const w=window.__world;if(w&&w.hero)__southTrace.push({map:w.mapId,x:w.hero.x,y:w.hero.y,depth:w.hero.depth,target:!!w.target,guide:!!Game._taskGuide,t:performance.now()})},100)});
   await click('#btnMap');await click('.mpGo[data-go="'+destination+'"],.mpGo[data-guide="'+destination+'"]');entry.listClicks++;
   let next=0,entered=false;const deadline=Date.now()+timeout;
   while(Date.now()<deadline){const s=await state();if(s&&s.map==='court'){
     entered=true;
     if(next<thresholds.length&&(ascending?s.y>=thresholds[next]:s.y<=thresholds[next])){
      const label=destination+'-court-y'+thresholds[next++],before=await state();await shot(label);const after=await state();entry.samples.push({label,before,after});
     }
    }
    if(s&&s.map===destination&&!s.guide&&!s.target&&!s.transition)break;
    await page.waitForTimeout(40);
   }
   entry.trace=await page.evaluate(()=>{clearInterval(window.__southTimer);return window.__southTrace});
   entry.sequence=entry.trace.reduce((a,p)=>(a.at(-1)!==p.map&&a.push(p.map),a),[]);entry.final=await state();
   assert(entered,'必须进入小院');assert.equal(entry.final.map,destination,'一次选择必须到目的地');assert.deepEqual(entry.sequence,expected,'必须实际按地图顺序经过');
   assert(entry.samples.length>=3,'须捕获门楼附近的行走画面');
   for(let i=1;i<entry.trace.length;i++){const a=entry.trace[i-1],b=entry.trace[i];if(a.map===b.map)assert(Math.hypot(a.x-b.x,a.y-b.y)<=72*(b.t-a.t)/1000+18,'同图禁止瞬移')}
   const portals=await page.evaluate(seq=>seq.slice(0,-1).map((map,i)=>({map,hot:MAPS[map].hotspots.find(h=>h.to===seq[i+1])})),expected);
   for(const {map,hot} of portals){assert(hot,map+' 缺出口');const pts=entry.trace.filter(p=>p.map===map);assert(pts.length>=3,'须有 '+map+' 的行走采样');const p=pts.at(-1),d=Math.hypot(Math.max(hot.x-p.x,0,p.x-hot.x-hot.w),Math.max(hot.y-p.y,0,p.y-hot.y-hot.h));assert(d<25,map+' 切图前必须走到出口')}
   await page.waitForTimeout(1100);assert.equal((await state()).map,destination,'抵达后不能反弹');await shot('arrival-'+destination);
  };
  await route('east',['dao','foot','outer','court','east'],[760,728,700],false);
  await route('dao',['east','court','outer','foot','dao'],[700,728,760,780,800],true);
  // 屋顶两侧与门洞：仅前置至小院，随后使用真实点击走到四个位置；不把前置当作跨图证据。
  report.fixtures.push({label:'门楼两侧与门洞短距离前置',map:'court',spawn:{x:240,y:650,face:'down'}});
  await page.evaluate(()=>Game.game.scene.getScene('World').scene.restart({map:'court',spawn:{x:240,y:650,face:'down'}}));await page.waitForFunction(()=>__world.mapId==='court'&&__world.hero);await page.waitForTimeout(400);
  const walk=async(x,y,label)=>{
   const start=await state(),point=await page.evaluate(([x,y])=>{const c=__world.cameras.main,r=document.querySelector('#game canvas').getBoundingClientRect();return{x:r.left+(x-c.worldView.x)*c.zoom,y:r.top+(y-c.worldView.y)*c.zoom}},[x,y]);
   assert(point.x>=0&&point.x<width&&point.y>=0&&point.y<height,label+' 点击目标应位于视口');if(width<500)await page.touchscreen.tap(point.x,point.y);else await page.mouse.click(point.x,point.y);
   await page.waitForFunction(([x,y])=>__world.mapId==='court'&&!__world.target&&Math.hypot(__world.hero.x-x,__world.hero.y-y)<14,[x,y],{timeout:20000});
   const end=await state();assert(Math.hypot(end.x-start.x,end.y-start.y)>5,label+' 须真实行走');await shot(label);report.walks.push({label,start,end,target:{x,y}});
  };
  await walk(180,710,'roof-left');await walk(300,710,'roof-right');await walk(240,720,'gate-behind');await walk(240,780,'gate-opening');await walk(240,804,'gate-front');
  assert.deepEqual(report.errors,[],'console/pageerror 必须为零');report.automationPassed=true;
 }catch(e){report.error=String(e.stack||e);process.exitCode=1;if(page){report.lastState=await page.evaluate(()=>{const w=window.__world;return w&&w.hero?{map:w.mapId,x:w.hero.x,y:w.hero.y,target:!!w.target,guide:!!Game._taskGuide}:null}).catch(()=>null);report.trace=await page.evaluate(()=>window.__southTrace||[]).catch(()=>[]);await shotOnError()}}
 finally{fs.writeFileSync(reportFile,JSON.stringify(report,null,2));if(context)await context.close();if(browser)await browser.close();console.log(JSON.stringify({automationPassed:report.automationPassed||false,visualReviewRequired:true,error:report.error},null,2))}
 async function shotOnError(){const f=path.join(out,prefix+'failure.png');await page.screenshot({path:f}).catch(()=>{});report.failureScreenshot=f}
})();

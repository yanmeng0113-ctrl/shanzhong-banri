// 首次从山脚经山门外走到小屋/田；三尺寸、真实鼠标/触摸、一个浏览器串行执行。
// 所有登录都使用测试命名空间，仅允许本机服务。失败时立即停止并保存截图与报告。
const path=require('path'),fs=require('fs'),assert=require('node:assert/strict');
const {chromium}=require(require.resolve('playwright',{paths:[path.join(__dirname,'../../test')]}));
const base=new URL(process.argv[2]||'http://127.0.0.1:18943/');
if(!['localhost','127.0.0.1','[::1]'].includes(base.hostname))throw Error('仅允许本机测试服务');
const out=path.join(__dirname,'../../shots'),prefix='home-route-'+Date.now()+'-';fs.mkdirSync(out,{recursive:true});
const file=path.join(out,prefix+'report.json');console.log('REPORT',file);
(async()=>{let browser,context,page,name;const report={ok:false,base:base.href,cases:{}};
 try{
  browser=await chromium.launch();
  for(const [size,width,height] of [['desktop',1280,800],['mobile390',390,844],['mobile375',375,667],['wide1024',1024,572]]){
   const mobile=width<500;
   for(const [id,days] of [['hut',3],['field',7]]){
    name=size+'-'+id;const errors=[],shots={};report.cases[name]={ok:false,errors,shots};
    context=await browser.newContext({viewport:{width,height},isMobile:mobile,hasTouch:mobile,deviceScaleFactor:mobile?2:1});page=await context.newPage();page.setDefaultTimeout(15000);
    page.on('console',m=>{if(m.type()==='error')errors.push('console: '+m.text())});page.on('pageerror',e=>errors.push('pageerror: '+e.message));
    const click=async sel=>{const l=page.locator(sel).first();await l.waitFor({state:'visible'});if(mobile)await l.tap();else await l.click()};
    const shot=async label=>{const p=path.join(out,prefix+name+'-'+label+'.png');await page.screenshot({path:p});shots[label]=p};
    const login=async()=>{const u=new URL(base);u.search='?dev&reset&days='+days+'&date=2026-11-12&hour=10';await page.goto(u.href,{waitUntil:'domcontentloaded'});await page.waitForFunction(()=>window.__booted,null,{timeout:30000});
     await page.fill('#nick','山中客');await click('#enter');
     if(await page.locator('#lookPicker').isVisible()){await click('[data-look-id="m_short"]');await click('#lookConfirm')}
     await page.waitForFunction(()=>window.__world&&__world.hero&&Game.started,null,{timeout:30000});
     if(await page.locator('#tripSkip').isVisible())await click('#tripSkip');if(await page.locator('#coachOk').isVisible())await click('#coachOk');
     // 初始出生点紧贴上山出口；在同一张山脚地图内设置起点，留出观察行走和取消的距离。
     await page.evaluate(()=>{window.__homeStartHero=__world.hero;__world.scene.restart({map:'foot',spawn:{x:96,y:400,face:'up'}})});
     await page.waitForFunction(()=>window.__world&&__world.mapId==='foot'&&__world.hero&&__world.hero!==window.__homeStartHero,null,{timeout:15000});
     const s=await page.evaluate(()=>({map:__world.mapId,visited:Store.get('visited',[]),ns:Store.NS}));assert.equal(s.map,'foot');assert(!s.visited.includes('court'),'小院必须尚未到访');assert.equal(s.ns,'yq2t_')};
    const start=async()=>{await click('#btnMap');await click(id==='hut'?'#mapLockHut':'#mapLockField');await click('#mapSelection [data-place-go]');assert.equal(await page.locator('#map').isVisible(),false)};
    await login();await page.evaluate(()=>{window.__homeRouteTrace=[];window.__homeRouteStarts=[];
     const old=Game.startMinigame;Game.startMinigame=function(id){window.__homeRouteStarts.push(id);return old.call(this,id)};
     window.__homeRouteTimer=setInterval(()=>{const w=window.__world;if(w&&w.hero)window.__homeRouteTrace.push({map:w.mapId,x:w.hero.x,y:w.hero.y,t:performance.now()})},120)});
    await start();await page.waitForFunction(id=>Game.mg===id,id,{timeout:90000});
    const state=await page.evaluate(()=>{clearInterval(window.__homeRouteTimer);return {trace:window.__homeRouteTrace,starts:window.__homeRouteStarts,portals:Object.fromEntries([['foot','up_left'],['outer','gate'],['court','home']].map(([m,id])=>[m,MAPS[m].hotspots.find(h=>h.id===id)]))}});
    const visited=[...new Set(state.trace.map(x=>x.map))];assert.deepEqual(visited,['foot','outer','court','home'],'必须按顺序实际经过每张地图');
    for(const map of visited){const points=state.trace.filter(x=>x.map===map);assert(points.length>=4,map+' 行走采样不足');assert(Math.hypot(points.at(-1).x-points[0].x,points.at(-1).y-points[0].y)>20,map+' 必须实际行走')}
    for(const [map,h] of Object.entries(state.portals)){const p=state.trace.filter(x=>x.map===map).at(-1);const dx=Math.max(h.x-p.x,0,p.x-h.x-h.w),dy=Math.max(h.y-p.y,0,p.y-h.y-h.h);assert(Math.hypot(dx,dy)<20,map+' 必须走近出口')}
    for(let i=1;i<state.trace.length;i++){const a=state.trace[i-1],b=state.trace[i];if(a.map===b.map)assert(Math.hypot(b.x-a.x,b.y-a.y)<=72*(b.t-a.t)/1000+18,'同图不得瞬移')}
    assert.equal(state.starts.filter(x=>x===id).length,1,'目的地只能启动一次');await shot('arrived');report.cases[name].trace=state.trace;
    // 再次从未到访的山脚出发：用方向键或触摸拖动取消引路。
    await login();await start();await page.waitForFunction(()=>!!Game._taskGuide&&!!__world.target);
    if(mobile){const p=await page.evaluate(()=>{const r=Game.game.canvas.getBoundingClientRect();for(const [fx,fy] of [[.45,.6],[.5,.7],[.4,.7],[.6,.6]]){const x=r.left+r.width*fx,y=r.top+r.height*fy;if(document.elementFromPoint(x,y)===Game.game.canvas)return{x,y}}return null});
     assert(p,'世界画布应有可触摸区域');const cdp=await context.newCDPSession(page);await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{id:1,x:p.x,y:p.y}]});
     await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{id:1,x:p.x+70,y:p.y+10}]});await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});await cdp.detach()}
    else{await page.keyboard.down('ArrowDown');await page.waitForTimeout(300);await page.keyboard.up('ArrowDown')}
    await page.waitForFunction(()=>!Game._taskGuide,null,{timeout:5000});await page.waitForFunction(()=>!__world.target,null,{timeout:5000});await page.waitForTimeout(400);
    const p=await page.evaluate(()=>({map:__world.mapId,x:__world.hero.x,y:__world.hero.y}));await page.waitForTimeout(1300);
    const q=await page.evaluate(()=>({map:__world.mapId,x:__world.hero.x,y:__world.hero.y,mg:Game.mg}));
    assert.equal(q.map,'foot');assert.equal(q.map,p.map);assert.equal(q.mg,null);assert(Math.hypot(q.x-p.x,q.y-p.y)<3,'取消后不得继续自动走动');await shot('cancelled');
    assert.deepEqual(errors,[],'console/pageerror 必须为零');report.cases[name].ok=true;await context.close();context=null;page=null;
   }
  }report.ok=true;
 }catch(e){report.error=String(e&&e.stack||e);process.exitCode=1;if(page){const p=path.join(out,prefix+name+'-failure.png');await page.screenshot({path:p}).catch(()=>{});report.failureScreenshot=p}}
 finally{if(context)await context.close();if(browser)await browser.close();fs.writeFileSync(file,JSON.stringify(report,null,2));console.log(JSON.stringify({ok:report.ok,report:file,error:report.error},null,2))}
})().catch(e=>{console.error(e);process.exitCode=1});

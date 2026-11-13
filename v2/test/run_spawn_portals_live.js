// 生产三尺寸串行复验：真实新开/续玩、靠近入口自动切图、返回防回跳、上方互动按钮。
// 所有页面使用 yq2t_；入口和按钮用场景前置放到附近，后续移动和点击均为真实输入。
const path=require('path'),fs=require('fs'),assert=require('node:assert/strict');
const {chromium}=require(require.resolve('playwright',{paths:[path.join(__dirname,'../../test')]}));
const base=new URL(process.argv[2]||'https://yunqi-shanzhong-v2.vercel.app/');
if(base.origin!=='https://yunqi-shanzhong-v2.vercel.app'||base.pathname!=='/'||base.username||base.password)throw Error('仅允许精确生产地址 https://yunqi-shanzhong-v2.vercel.app/');
const out=path.join(__dirname,'../../shots'),prefix='live-spawn-portals-ui-'+Date.now()+'-';fs.mkdirSync(out,{recursive:true});
const file=path.join(out,prefix+'report.json');console.log('REPORT',file);
(async()=>{let browser,context,page,name;const report={ok:false,base:base.href,fixture:'各入口检查使用明确的入口附近出生前置：foot (96,180)、outer (188,280)、foot (414,210)、court (420,566)；互动按钮从 court (360,594) 起步。前置后的移动与切图均由真实输入触发；新开局、续玩和从岔路口开始不使用场景重启。',cases:{}};
 try{
  browser=await chromium.launch();
  for(const [size,width,height] of [['desktop',1280,800],['mobile375',375,667],['landscape1024',1024,572]]){
   name=size;const mobile=width<500,errors=[],networkErrors=[],shots={};report.cases[name]={ok:false,errors,networkErrors,shots};
   context=await browser.newContext({viewport:{width,height},isMobile:mobile,hasTouch:mobile,deviceScaleFactor:mobile?2:1});page=await context.newPage();page.setDefaultTimeout(15000);
   page.on('console',m=>{if(m.type()==='error')errors.push('console: '+m.text())});page.on('pageerror',e=>errors.push('pageerror: '+e.message));
   page.on('response',response=>{if(response.status()>=400)networkErrors.push({url:response.url(),status:response.status(),statusText:response.statusText(),resourceType:response.request().resourceType()})});
   page.on('requestfailed',request=>networkErrors.push({url:request.url(),status:null,error:request.failure()?.errorText||'requestfailed',resourceType:request.resourceType()}));
   const click=async selector=>{const el=page.locator(selector).first();await el.waitFor({state:'visible'});if(mobile)await el.tap();else await el.click()};
   const shot=async label=>{const p=path.join(out,prefix+name+'-'+label+'.png');await page.screenshot({path:p});shots[label]=p};
   const state=()=>page.evaluate(()=>({map:__world.mapId,x:__world.hero.x,y:__world.hero.y,face:__world.face,ns:Store.NS}));
   const clearIntro=async()=>{if(await page.locator('#tripSkip').isVisible())await click('#tripSkip');if(await page.locator('#coachOk').isVisible())await click('#coachOk')};
   const waitWorld=async()=>{await page.waitForFunction(()=>Game.started&&window.__world&&__world.hero,null,{timeout:30000});await clearIntro();await page.waitForTimeout(450)};
   const hold=async(direction,ms)=>{
    if(!mobile){const key={up:'ArrowUp',down:'ArrowDown',left:'ArrowLeft',right:'ArrowRight'}[direction];await page.keyboard.down(key);try{await page.waitForTimeout(ms)}finally{await page.keyboard.up(key)}return}
    const p=await page.evaluate(()=>{const r=Game.game.canvas.getBoundingClientRect();for(const [fx,fy] of [[.5,.68],[.45,.72],[.6,.65],[.4,.6]]){const x=r.left+r.width*fx,y=r.top+r.height*fy;if(document.elementFromPoint(x,y)===Game.game.canvas)return{x,y}}return null});
    assert(p,'应有可触摸的世界画布区域');const v={up:[0,-60],down:[0,60],left:[-60,0],right:[60,0]}[direction],cdp=await context.newCDPSession(page);
    await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{id:1,x:p.x,y:p.y}]});
    try{await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{id:1,x:p.x+v[0],y:p.y+v[1]}]});await page.waitForTimeout(ms)}
    finally{await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});await cdp.detach()}
   };
   const exit=async()=>{await click('#btnExit');await page.locator('#exitConfirm').waitFor({state:'visible'});await click('#exitAccept');await page.locator('#login').waitFor({state:'visible'})};
   const freshState=async label=>{const s=await state();assert.equal(s.map,'foot');assert.equal(s.ns,'yq2t_');assert.ok(Math.abs(s.x-240)<3&&Math.abs(s.y-780)<3,`${label} 应在山下中央：${JSON.stringify(s)}`);assert.equal(s.face,'up');report.cases[name][label]=s;await shot(label)};
   const fixture=async(map,spawn)=>{await page.evaluate(({map,spawn})=>{if(Store.NS!=='yq2t_')throw Error('禁止操作正式存档');window.__spawnPortalOldHero=__world.hero;__world.scene.restart({map,spawn})},{map,spawn});await page.waitForFunction(map=>__world.mapId===map&&__world.hero&&__world.hero!==window.__spawnPortalOldHero,map);await page.waitForTimeout(500)};

   const u=new URL(base);u.search='?dev&reset&days=1&date=2026-11-12&hour=10';await page.goto(u.href,{waitUntil:'domcontentloaded'});await page.waitForFunction(()=>window.__booted,null,{timeout:30000});
   await page.fill('#nick','山下客');await click('#enter');await page.locator('#lookPicker').waitFor({state:'visible'});await click('[data-look-id="m_short"]');await click('#lookConfirm');await waitWorld();await freshState('new-start');
   // 顶栏点击只打开/关闭面板，不应把点击透传成世界移动或误入场景。
   const beforeHud=await state();await click('#btnMap');await page.locator('#map').waitFor({state:'visible'});await page.waitForTimeout(300);await click('#map .x');await page.locator('#map').waitFor({state:'hidden'});await page.waitForTimeout(400);
   const afterHud=await state();assert.equal(afterHud.map,beforeHud.map);assert.ok(Math.hypot(afterHud.x-beforeHud.x,afterHud.y-beforeHud.y)<3,'顶栏及地图关闭点击不得透传到世界');report.cases[name].hudNoClickThrough={before:beforeHud,after:afterHud};await shot('hud-no-click-through');
   await hold('up',700);await page.waitForTimeout(350);const before=await state();assert.ok(before.y<760,'续玩前必须真的离开出生点');await exit();
   assert.match(await page.locator('#enter').innerText(),/继续/);await click('#enter');await waitWorld();const continued=await state();assert.equal(continued.map,before.map);assert.ok(Math.hypot(continued.x-before.x,continued.y-before.y)<3,'继续应保留真实离开位置');assert.equal(await page.locator('#trip').isVisible(),false);report.cases[name].continued={before,after:continued};await shot('continued');
   await exit();await click('#startFresh');await waitWorld();await freshState('fresh-start');

   // 不点热点、不按互动键：真实走近左路入口，自动进入山门外。
   await fixture('foot',{x:96,y:180,face:'up'});await hold('up',750);await page.waitForFunction(()=>__world.mapId==='outer',null,{timeout:5000});await page.waitForTimeout(1600);assert.equal((await state()).map,'outer','进入后不应自动回跳');await shot('auto-enter');
   // 山门外底部入口下行；返回点紧贴原入口，停留也不应反复切换。
   await hold('down',1100);await page.waitForFunction(()=>__world.mapId==='foot',null,{timeout:5000});await page.waitForTimeout(1600);assert.equal((await state()).map,'foot','返回时应保持山脚，不能循环切图');await shot('returned-stable');
   // 离开缓冲区后可再次靠近同一入口，不应被永久锁住。
   await hold('down',900);await hold('up',1500);await page.waitForFunction(()=>__world.mapId==='outer',null,{timeout:5000});await page.waitForTimeout(600);assert.equal((await state()).map,'outer');await shot('re-enter');
   const roundTrip=async(from,spawn,direction,ms,to,backDirection,backMs,label)=>{
    await fixture(from,spawn);await hold(direction,ms);await page.waitForFunction(id=>__world.mapId===id,to,{timeout:5000});await page.waitForTimeout(1300);assert.equal((await state()).map,to,`${label} 到达后应稳定`);await shot(label+'-entered');
    // 首次进入道观会显示已有引导；用真实按钮关闭后再测试下山输入。
    if(to==='dao'&&await page.locator('#daoGuide').isVisible()){
     report.cases[name].daoGuide={shown:true};await shot('dao-guide');await click('#daoSkip');await page.locator('#daoGuide').waitFor({state:'hidden'});
     report.cases[name].daoGuide.closed=!(await page.locator('#daoGuide').isVisible());assert.equal(report.cases[name].daoGuide.closed,true);await shot('dao-guide-closed');
    }
    await hold(backDirection,backMs);await page.waitForFunction(id=>__world.mapId===id,from,{timeout:5000});await page.waitForTimeout(1300);assert.equal((await state()).map,from,`${label} 返回后不得回跳`);await shot(label+'-returned');
   };
   await roundTrip('outer',{x:188,y:280,face:'up'},'up',850,'court','down',1300,'court-gate');
   await roundTrip('foot',{x:414,y:210,face:'up'},'up',850,'dao','down',1000,'dao-path');
   // 东院的返回点就在月洞门口，先离开门口缓冲区，再真实走回入口。
   await fixture('court',{x:420,y:566,face:'right'});await hold('right',700);await page.waitForFunction(()=>__world.mapId==='east',null,{timeout:5000});await page.waitForTimeout(1300);assert.equal((await state()).map,'east');await shot('east-entered');
   await hold('down',650);await hold('up',1100);await page.waitForFunction(()=>__world.mapId==='court',null,{timeout:5000});await page.waitForTimeout(1300);assert.equal((await state()).map,'court');await shot('east-returned');

   await fixture('court',{x:360,y:594,face:'up'});await page.waitForFunction(()=>__world.hot&&__world.hot.id==='bell');await page.locator('#act').waitFor({state:'visible'});await page.waitForTimeout(3500);
   const layout=await page.evaluate(()=>{const el=document.getElementById('act'),r=el.getBoundingClientRect(),rect=s=>{const q=document.querySelector(s).getBoundingClientRect();return{x:q.x,y:q.y,width:q.width,height:q.height,right:q.right,bottom:q.bottom}};const hit=document.elementFromPoint(r.x+r.width/2,r.y+r.height/2);return{act:{x:r.x,y:r.y,width:r.width,height:r.height,right:r.right,bottom:r.bottom},hud:rect('#hud'),who:rect('#who'),buttons:rect('#hud .btns'),hit:hit===el||el.contains(hit),text:el.textContent}});
   const a=layout.act,overlap=b=>a.x<b.right&&a.right>b.x&&a.y<b.bottom&&a.bottom>b.y;
   assert.match(layout.text,/撞钟/);assert.ok(Math.abs(a.x+a.width/2-width/2)<width*.08,'互动按钮应水平居中');assert.ok(a.y>=layout.hud.bottom&&a.y<height*.4,'互动按钮应位于顶栏下方、中上区域');assert.ok(!overlap(layout.who)&&!overlap(layout.buttons),'互动按钮不得遮挡 HUD');assert.ok(layout.hit,'互动按钮中心应真实可点击');report.cases[name].layout=layout;await shot('act-upper-center');
   const beforeAct=await state();
   if(mobile)await page.touchscreen.tap(a.x+a.width/2,a.y+a.height/2);else await page.mouse.click(a.x+a.width/2,a.y+a.height/2);
   await page.waitForFunction(()=>Game.mg==='bell',null,{timeout:5000});await page.locator('#mg').waitFor({state:'visible'});await shot('activity-open');
   const afterAct=await state();assert.equal(afterAct.map,beforeAct.map);assert.ok(Math.hypot(afterAct.x-beforeAct.x,afterAct.y-beforeAct.y)<3,'互动点击不得透传为世界移动');report.cases[name].actNoClickThrough={before:beforeAct,after:afterAct};
   assert.deepEqual(errors,[]);report.cases[name].ok=true;await context.close();context=null;page=null;
  }
  report.ok=true;
 }catch(e){report.error=String(e&&e.stack||e);process.exitCode=1;if(page){
  report.failureState=await page.evaluate(()=>{
   const w=window.__world,visible=id=>{const e=document.getElementById(id);return !!e&&!e.classList.contains('hidden')};
   return{map:w&&w.mapId,hero:w&&w.hero?{x:w.hero.x,y:w.hero.y}:null,mg:window.Game&&Game.mg,blocked:window.Game&&Game.ui.blocked(),openPanels:['daoGuide','trip','coach','exitConfirm','lookPicker','map','result'].filter(visible),portalBlocked:w&&w._portalBlocked?[...w._portalBlocked]:[],target:w&&w.target?{x:w.target.x,y:w.target.y}:null};
  }).catch(error=>({captureError:String(error)}));
  const p=path.join(out,prefix+name+'-failure.png');await page.screenshot({path:p}).catch(()=>{});report.failureScreenshot=p}}
 finally{if(context)await context.close();if(browser)await browser.close();fs.writeFileSync(file,JSON.stringify(report,null,2));console.log(JSON.stringify({ok:report.ok,report:file,error:report.error},null,2))}
})().catch(e=>{console.error(e);process.exitCode=1});

// 每日任务一次点击连续带路：三尺寸真实跨出口；分别验证手动和跨日取消。
const path=require('path'),fs=require('fs'),assert=require('node:assert/strict');
const {chromium}=require(require.resolve('playwright',{paths:[path.join(__dirname,'../../test')]}));
const base=process.argv[2]||'http://127.0.0.1:18942/',out=path.join(__dirname,'../../shots'),prefix='task-route-'+Date.now()+'-';
fs.mkdirSync(out,{recursive:true});const file=path.join(out,prefix+'report.json');console.log('REPORT',file);
(async()=>{const browser=await chromium.launch(),report={ok:false,cases:{}};let context,page,name;
try{for(const [label,width,height] of [['desktop',1280,800],['mobile390',390,844],['mobile375',375,667]]){
 name=label;context=await browser.newContext({viewport:{width,height},isMobile:width<500,hasTouch:width<500});page=await context.newPage();page.setDefaultTimeout(12000);
 const errors=[];page.on('console',m=>{if(m.type()==='error')errors.push(m.text())});page.on('pageerror',e=>errors.push(String(e)));
 const click=async sel=>{const e=page.locator(sel).first();if(width<500)await e.tap();else await e.click()};
 const shot=s=>page.screenshot({path:path.join(out,prefix+name+'-'+s+'.png')});
 const login=async()=>{await page.goto(base+'?dev&reset&days=1&date=2026-11-12&hour=10');await page.waitForFunction(()=>window.__booted);await page.fill('#nick','山中客');await click('#enter');
  if(await page.locator('#lookPicker').isVisible()){await click('[data-look-id="m_short"]');await click('#lookConfirm')}
  await page.waitForFunction(()=>window.__world&&__world.hero);if(await page.locator('#tripSkip').isVisible())await click('#tripSkip');if(await page.locator('#coachOk').isVisible())await click('#coachOk');
  await page.evaluate(()=>{Store.set('coach_done',1);Store.set('dao_guide',1);Store.set('daily',{date:'2026-11-12',ids:['copy','qian','wild'],done:{}})})};
 const startTask=async id=>{await click('#btnBag');await click('.tabs button[data-tab="task"]');await click('#taskList button[data-id="'+id+'"]');assert.equal(await page.locator('#bag').isVisible(),false)};
 const still=async()=>{await page.waitForFunction(()=>!__world.target,null,{timeout:5000});await page.waitForTimeout(400);const p=await page.evaluate(()=>({map:__world.mapId,x:__world.hero.x,y:__world.hero.y}));await page.waitForTimeout(1300);
  const q=await page.evaluate(()=>({map:__world.mapId,x:__world.hero.x,y:__world.hero.y,mg:Game.mg}));assert.equal(q.map,p.map);assert.equal(q.mg,null);assert(Math.hypot(q.x-p.x,q.y-p.y)<3,'取消后角色不应继续自动走路')};

 await login();await page.evaluate(()=>{window.__routeStarts=[];const start=Game.startMinigame;Game.startMinigame=function(id){window.__routeStarts.push(id);return start.call(this,id)};
  window.__routeTrace=[];window.__routeTimer=setInterval(()=>{const w=window.__world;if(w&&w.hero)window.__routeTrace.push({map:w.mapId,x:w.hero.x,y:w.hero.y,t:performance.now()})},120)});
 await startTask('copy');await page.waitForFunction(()=>Game.mg==='copy',null,{timeout:90000});
 const trace=await page.evaluate(()=>{clearInterval(window.__routeTimer);return window.__routeTrace});
 const visited=[...new Set(trace.map(p=>p.map))];assert.deepEqual(visited,['foot','outer','court','east'],'须依次实际经过每一场景');
 for(const id of ['outer','court','east']){const pts=trace.filter(p=>p.map===id);assert(pts.length>=4,id+' 须有足够行走采样');
  const d=Math.hypot(pts.at(-1).x-pts[0].x,pts.at(-1).y-pts[0].y);assert(d>20,id+' 须实际走动而非直接传送')}
 const portals=await page.evaluate(()=>Object.fromEntries([['foot','up_left'],['outer','gate'],['court','east']].map(([map,id])=>[map,MAPS[map].hotspots.find(h=>h.id===id)])));
 for(const [id,h] of Object.entries(portals)){const p=trace.filter(x=>x.map===id).at(-1);assert(p,id+' 必须有轨迹采样');
  const dx=Math.max(h.x-p.x,0,p.x-h.x-h.w),dy=Math.max(h.y-p.y,0,p.y-h.y-h.h);
  assert(Math.hypot(dx,dy)<20,id+' 切场景前必须实际走到出口附近')}
 for(let i=1;i<trace.length;i++){const a=trace[i-1],b=trace[i];if(a.map!==b.map)continue;
  assert(Math.hypot(b.x-a.x,b.y-a.y)<=72*(b.t-a.t)/1000+18,'同一场景不得瞬移')}
 await page.waitForTimeout(600);assert.equal(await page.evaluate(()=>window.__routeStarts.filter(id=>id==='copy').length),1,'最终活动只能启动一次');
 await shot('one-click-arrival');

 // 首次到道观时引导会遮住世界；路线应暂停，引导结束后再继续到香炉。
 await login();await page.evaluate(()=>Store.set('dao_guide',0));await startTask('qian');await page.waitForFunction(()=>__world.mapId==='dao',null,{timeout:40000});
 await page.locator('#daoGuide').waitFor({state:'visible'});const guidePos=await page.evaluate(()=>({x:__world.hero.x,y:__world.hero.y}));await page.waitForTimeout(1400);
 const guideAfter=await page.evaluate(()=>({x:__world.hero.x,y:__world.hero.y,qian:!document.getElementById('qian').classList.contains('hidden')}));
 assert(Math.hypot(guideAfter.x-guidePos.x,guideAfter.y-guidePos.y)<3,'引导遮罩下不能继续走动');assert.equal(guideAfter.qian,false);
 await click('#daoSkip');await page.locator('#qian').waitFor({state:'visible',timeout:30000});await shot('guide-resume');

 await login();await startTask('qian');await page.waitForFunction(()=>!!__world.target);await page.keyboard.down('ArrowDown');await page.waitForTimeout(300);await page.keyboard.up('ArrowDown');await still();await shot('keyboard-cancel');
 await login();await startTask('qian');await page.waitForFunction(()=>!!__world.target);const canvas=await page.locator('#game canvas').boundingBox(),x=canvas.x+canvas.width*.45,y=canvas.y+canvas.height*.6;
 if(width<500){const cdp=await context.newCDPSession(page);await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{id:1,x,y}]});await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{id:1,x:x+70,y:y+10}]});await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});await cdp.detach()}
 else{await page.mouse.move(x,y);await page.mouse.down();await page.mouse.move(x+70,y+10,{steps:4});await page.mouse.up()}
 await still();await shot('drag-cancel');
 await login();await startTask('qian');await page.waitForFunction(()=>!!__world.target);await page.evaluate(()=>Store.P.set('date','2026-11-13'));await still();await shot('date-cancel');
 // 出口淡出 320ms 内介入：旧切图回调不能在取消后复活。
 await login();await page.evaluate(()=>{const w=__world,trigger=w.trigger;w.trigger=function(s,...args){if(s.to)window.__routeFadeStarted=true;return trigger.call(this,s,...args)}});
 await startTask('qian');await page.waitForFunction(()=>window.__routeFadeStarted,null,{timeout:40000});await page.keyboard.down('ArrowDown');await page.waitForTimeout(180);await page.keyboard.up('ArrowDown');await page.waitForTimeout(800);
 assert.equal(await page.evaluate(()=>__world.mapId),'foot','取消后不得执行旧出口切图');assert.equal(await page.evaluate(()=>Game.mg),null);await shot('fade-cancel');
 await login();await startTask('qian');await page.waitForFunction(()=>!!__world.target);await click('#btnMap');await click('#mapBody .mpAct[data-map="foot"][data-hot="wild"]');
 await page.waitForFunction(()=>Store.get('wild_date','')==='2026-11-12',null,{timeout:20000});assert.equal(await page.evaluate(()=>__world.mapId),'foot');assert.equal(await page.evaluate(()=>Game.mg),null);await shot('other-target');
 // 在独立测试前置中启动小游戏，结束后旧带路不能恢复。
 await login();await startTask('qian');await page.waitForFunction(()=>!!__world.target);await page.evaluate(()=>Game.startMinigame('bell'));
 await page.waitForFunction(()=>Game.mg==='bell');await click('#mgExit');await page.waitForFunction(()=>!Game.mg);await still();
 // 在独立测试前置中封锁全图，检查不可达不会残留跨场景回调。
 await login();await page.evaluate(()=>__world.navMap.blocks.push([0,0,__world.M.w,__world.M.h]));await startTask('qian');
 await page.waitForFunction(()=>document.getElementById('toast').textContent.includes('过不去'),null,{timeout:5000});
 await page.evaluate(()=>{__world.navMap.blocks.pop();Game.game.scene.getScene('World').scene.restart({map:'outer'})});await page.waitForFunction(()=>__world.mapId==='outer');await still();
 await login();await startTask('qian');await page.waitForFunction(()=>!!__world.target);await click('#btnExit');await click('#exitAccept');assert(await page.locator('#login').isVisible());await click('#enter');await page.waitForFunction(()=>Game.started&&__world&&__world.hero);if(await page.locator('#coachOk').isVisible())await click('#coachOk');await still();await shot('exit-cancel');
 assert.deepEqual(errors,[]);report.cases[name]={ok:true,errors,trace};await context.close();context=null;page=null;
}report.ok=true}catch(error){report.error=String(error&&error.stack||error);if(page){const f=path.join(out,prefix+name+'-failure.png');await page.screenshot({path:f}).catch(()=>{});report.failureScreenshot=f}process.exitCode=1}
finally{fs.writeFileSync(file,JSON.stringify(report,null,2));if(context)await context.close();await browser.close();console.log(JSON.stringify({ok:report.ok,cases:Object.keys(report.cases),error:report.error},null,2))}})();

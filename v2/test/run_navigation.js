// 逐尺寸顺序跑；UI 选地图并真实鼠标/触摸，不重置人物位置。
const path=require('path'),fs=require('fs'),assert=require('assert/strict');
const {chromium}=require(require.resolve('playwright',{paths:[path.join(__dirname,'../../test')]}));
const base=process.argv[2]||'http://127.0.0.1:18942/',out=path.join(__dirname,'../../shots'),pre='navigation-'+Date.now()+'-';fs.mkdirSync(out,{recursive:true});
const sizes=[['desktop',1280,800],['mobile390',390,844],['mobile375',375,667]];
if(process.env.VIEWPORT){const chosen=sizes.filter(s=>s[0]===process.env.VIEWPORT);sizes.splice(0,sizes.length,...chosen)}
(async()=>{const browser=await chromium.launch(),report={ok:false,cases:{}};console.log('REPORT',path.join(out,pre+'report.json'));
 try{for(const [name,width,height] of sizes){const context=await browser.newContext({viewport:{width,height},isMobile:width<500,hasTouch:width<500});const page=await context.newPage();const errors=[];page.on('console',m=>{if(m.type()==='error')errors.push(m.text())});page.on('pageerror',e=>errors.push(String(e)));const R=report.cases[name]={errors};
 const click=async sel=>{let e=page.locator(sel).first();if(width<500)await e.tap();else await e.click()};
 const shot=async label=>page.screenshot({path:path.join(out,pre+label+'-'+name+'.png')});
 const state=()=>page.evaluate(()=>({map:__world.mapId,x:__world.hero.x,y:__world.hero.y,target:__world.target,hot:__world.hot&&__world.hot.id,mg:Game.mg,toast:document.getElementById('toast').innerText}));
 try{
  await page.goto(base+'?dev&reset&days=1&date=2026-11-12&hour=10');await page.waitForFunction(()=>window.__booted);await page.fill('#nick','山中客');await click('#enter');if(await page.locator('#lookPicker').isVisible()){await click('[data-look-id="m_short"]');await click('#lookConfirm')};await page.waitForFunction(()=>window.__world&&__world.hero);if(await page.locator('#tripSkip').isVisible())await click('#tripSkip');if(await page.locator('#coachOk').isVisible())await click('#coachOk');
  await page.evaluate(()=>{window.__navTriggers=[];const old=__world.trigger;__world.trigger=function(s){window.__navTriggers.push({map:this.mapId,id:s.id,x:this.hero.x,y:this.hero.y,rect:{x:s.x,y:s.y,w:s.w,h:s.h},approach:s.approach||null});return old.call(this,s)};window.__navTrace=[];window.__navTraceTimer=setInterval(()=>{if(window.__world&&__world.hero)__navTrace.push({map:__world.mapId,x:__world.hero.x,y:__world.hero.y})},250)});
  const mapGo=async(x,y)=>{await click('#btnMap');const p=await page.evaluate(([x,y])=>{const r=Panorama.cv.getBoundingClientRect(),o=Panorama.origin();return{x:r.left+o.x+x*o.s,y:r.top+o.y+y*o.s}},[x,y]);if(width<500)await page.touchscreen.tap(p.x,p.y);else await page.mouse.click(p.x,p.y);await click('#mapSelection button')};
  await mapGo(200,170);await page.waitForFunction(()=>__world.mapId==='outer'||__world.mapId==='court',null,{timeout:35000});if(await page.evaluate(()=>__world.mapId==='outer'))await mapGo(200,170);await page.waitForFunction(()=>__world.mapId==='court',null,{timeout:35000});await shot('court');R.court=await state();
  await page.evaluate(()=>Game.goHot('court','hall'));await page.waitForFunction(()=>Game.mg==='muyu',null,{timeout:25000});
  R.hallTrigger=await page.evaluate(()=>window.__navTriggers.find(v=>v.id==='hall'));assert.ok(R.hallTrigger&&R.hallTrigger.approach,'大殿触发及站位');
  {const t=R.hallTrigger,a=t.approach,dx=Math.max(a.x-t.x,0,t.x-(a.x+a.w)),dy=Math.max(a.y-t.y,0,t.y-(a.y+a.h));assert.ok(Math.hypot(dx,dy)<23,`hall triggered too far from approach: ${JSON.stringify(t)}`)}
  await shot('hall');await click('#mgExit');await page.waitForFunction(()=>!Game.mg);
  await mapGo(690,170);await page.waitForFunction(()=>__world.mapId==='east',null,{timeout:35000});await shot('east');R.east=await state();
  R.trace=await page.evaluate(()=>window.__navTrace);assert.ok(R.trace.some(p=>p.map==='court'&&p.x>400),'应行走至东院入口');
  R.triggers=await page.evaluate(()=>window.__navTriggers);for(const id of ['gate','east']){const t=R.triggers.find(v=>v.id===id);assert.ok(t,`missing ${id} trigger`);const a=t.rect,dx=Math.max(a.x-t.x,0,t.x-(a.x+a.w)),dy=Math.max(a.y-t.y,0,t.y-(a.y+a.h));assert.ok(Math.hypot(dx,dy)<10,`${id} triggered too far from portal: ${JSON.stringify(t)}`)}
  const tapWorld=async(x,y)=>{const p=await page.evaluate(([x,y])=>{const c=__world.cameras.main,r=document.querySelector('#game canvas').getBoundingClientRect();return{x:r.left+(x-c.worldView.x)*c.zoom,y:r.top+(y-c.worldView.y)*c.zoom}},[x,y]);assert.ok(p.x>=0&&p.x<width&&p.y>=0&&p.y<height,`world point ${x},${y} outside viewport ${JSON.stringify(p)}`);if(width<500)await page.touchscreen.tap(p.x,p.y);else await page.mouse.click(p.x,p.y)};
  // 东院石桌不可走，连续点击后仍可继续走；不以位置重置代替路线。
  for(let i=0;i<3;i++)await tapWorld(210,500);
  await page.waitForFunction(()=>!__world.target,null,{timeout:20000});R.blocked=await state();await shot('blocked');
  assert.match(R.blocked.toast,/那里过不去/);
  await tapWorld(120,410);await page.waitForFunction(()=>!__world.target,null,{timeout:15000});R.afterBlocked=await state();
  assert.ok(Math.hypot(R.afterBlocked.x-R.blocked.x,R.afterBlocked.y-R.blocked.y)>5,'阻挡后仍能移动');
  await tapWorld(150,330);await page.waitForFunction(()=>Dialog.open&&Dialog.who==='master',null,{timeout:15000});await shot('npc');R.npc=await state();
  for(let n=0;n<8&&await page.evaluate(()=>Dialog.open);n++)await click('#dlg');
  await page.waitForFunction(()=>!Dialog.open);await page.evaluate(()=>Game.goHot('east','copy'));
  await page.waitForFunction(()=>Game.mg==='copy',null,{timeout:25000});await shot('copy');R.copy=true;await click('#mgExit');await page.waitForFunction(()=>!Game.mg);
  await mapGo(200,170);await page.waitForFunction(()=>__world.mapId==='court',null,{timeout:15000});await page.evaluate(()=>Game.goHot('court','pond'));
  await page.waitForFunction(()=>Game.mg==='fishing',null,{timeout:25000});await shot('fishing');R.fishing=true;
  R.ok=true;assert.deepEqual(errors,[]);
 }catch(e){R.failure=String(e);R.state=await state().catch(()=>null);await shot('failure').catch(()=>{});throw e}finally{await context.close()}
 }report.ok=true}catch(e){report.failure=String(e);console.error(e)}finally{fs.writeFileSync(path.join(out,pre+'report.json'),JSON.stringify(report,null,2));await browser.close()}if(!report.ok)process.exitCode=1})();

// 三尺寸：真实拨琴、地图当日勾选、每日任务前往与跨日重置。
const path=require('path'),fs=require('fs'),assert=require('assert/strict');
const {chromium}=require(require.resolve('playwright',{paths:[path.join(__dirname,'../../test')]}));
const base=process.argv[2]||'http://127.0.0.1:18942/',out=path.join(__dirname,'../../shots'),prefix='daily-map-'+Date.now()+'-';
fs.mkdirSync(out,{recursive:true});const reportPath=path.join(out,prefix+'report.json');console.log('REPORT',reportPath);
(async()=>{const browser=await chromium.launch(),report={ok:false,cases:{}};let page,context,name;
try{for(const [label,width,height] of [['desktop',1280,800],['mobile390',390,844],['mobile375',375,667]]){
 name=label;context=await browser.newContext({viewport:{width,height},isMobile:width<500,hasTouch:width<500});page=await context.newPage();const errors=[];
 page.on('console',m=>{if(m.type()==='error')errors.push(m.text())});page.on('pageerror',e=>errors.push(String(e)));
 const click=async sel=>{const e=page.locator(sel).first();if(width<500)await e.tap();else await e.click()};
 const login=async suffix=>{await page.goto(base+suffix);await page.waitForFunction(()=>window.__booted);await page.fill('#nick','山中客');await click('#enter');
  if(await page.locator('#lookPicker').isVisible()){await click('[data-look-id="m_short"]');await click('#lookConfirm')}
  await page.waitForFunction(()=>window.__world&&window.__world.hero);if(await page.locator('#tripSkip').isVisible())await click('#tripSkip');if(await page.locator('#coachOk').isVisible())await click('#coachOk')};
 const shot=label=>page.screenshot({path:path.join(out,prefix+name+'-'+label+'.png')});
 const hitNode=async(x,y)=>{const p=await page.evaluate(([x,y])=>{const o=Panorama.origin(),r=Panorama.cv.getBoundingClientRect();return{x:r.left+o.x+x*o.s,y:r.top+o.y+y*o.s}},[x,y]);if(width<500)await page.touchscreen.tap(p.x,p.y);else await page.mouse.click(p.x,p.y)};
 await login('?dev&reset&days=1&date=2026-11-12&hour=10');
 await page.evaluate(()=>{Store.set('daily',{date:'2026-11-12',ids:['fish','sweep','gift'],done:{}});Store.set('coach_done',1)});
 await click('#btnBag');await click('.tabs button[data-tab="task"]');
 assert.equal(await page.locator('#taskList button').count(),3);assert.match(await page.locator('#taskList').innerText(),/钓到一条鱼/);
 await click('#taskList button[data-id="gift"]');assert.equal(await page.locator('#bag').isVisible(),false);
 assert.match(await page.locator('#toast').innerText(),/先去丹房做茶或香囊/);assert.equal(await page.evaluate(()=>!!__world.target),false);
 await click('#btnBag');await click('.tabs button[data-tab="task"]');const before=await page.evaluate(()=>({map:__world.mapId,x:__world.hero.x,y:__world.hero.y}));
 await click('#taskList button[data-id="fish"]');assert.equal(await page.locator('#bag').isVisible(),false);assert.equal(await page.evaluate(()=>__world.mapId),before.map);
 await page.waitForFunction(p=>Math.hypot(__world.hero.x-p.x,__world.hero.y-p.y)>5,before,{timeout:8000});await shot('task-route');
 // 用真实方向键中断带路，再使用场景前置单独测试琴亭。
 await page.keyboard.down('ArrowDown');await page.waitForTimeout(120);await page.keyboard.up('ArrowDown');await page.waitForFunction(()=>!__world.target);
 // 使用场景前置进入琴亭，拨弦行为本身由真实鼠标或触摸完成。
 await page.evaluate(()=>Game.startMinigame('qin'));await page.waitForFunction(()=>window.__qin&&__qin.line);await click('#mgBtnRow button[data-id="free"]');
 assert.equal(await page.evaluate(()=>Tasks.activityDone('qin_free')),false,'未拨弦不可提前打勾');
 await click('#qinFree .qf-s');await page.waitForFunction(()=>Tasks.activityDone('qin_free'));await click('#mgExit');await page.waitForFunction(()=>!Game.mg);
 await click('#btnMap');await hitNode(620,500);assert.match(await page.locator('#mapSelection [data-activity-id="qin"]').innerText(),/✓/);
 assert.match(await page.locator('#mapBody .mpAct').filter({hasText:'抚琴'}).first().innerText(),/✓/);await shot('qin-done');
 assert.equal(await page.evaluate(()=>Tasks.state().done.qin_free||false),false,'非抽中活动不应改变三项任务');
 // 地图打开过午夜：选中地点、缩放和平移保留，两处列表即时去掉昨日勾。
 await click('#mapZoomIn');const view=await page.evaluate(()=>({zoom:Panorama.zoom,ox:Panorama.ox,oy:Panorama.oy}));
 await page.locator('#mapSelection [data-activity-id="qin"]').focus();
 await page.evaluate(()=>Store.P.set('date','2026-11-13'));
 await page.waitForFunction(()=>{const a=document.querySelector('#mapSelection [data-activity-id="qin"]'),b=[...document.querySelectorAll('#mapBody .mpAct')].find(e=>e.textContent.includes('抚琴'));return a&&b&&!a.textContent.includes('✓')&&!b.textContent.includes('✓')},null,{timeout:4000});
 assert.deepEqual(await page.evaluate(()=>({zoom:Panorama.zoom,ox:Panorama.ox,oy:Panorama.oy})),view,'跨日不应重置地图视图');
 assert.equal(await page.evaluate(()=>document.activeElement.dataset.activityId),'qin','跨日刷新后保留活动焦点');await shot('open-map-midnight');
 await page.evaluate(()=>Store.P.set('date','2026-11-12'));
 await page.waitForFunction(()=>document.querySelector('#mapSelection [data-activity-id="qin"]')?.textContent.includes('✓'),null,{timeout:4000});
 // 设置库存和到达山门外的场景前置；此后通过每日项真实点击并实际步行切场景。
 await page.evaluate(()=>{Game.closeMap();Store.set('daily',{date:'2026-11-12',ids:['fish','sweep','gift'],done:{}});Store.set('inv',{herbs:{},goods:{tea_mint:1}});Store.set('giftbook',{'zhiliao:tea_mint':'2026-11-12'});
  Game.game.scene.getScene('World').scene.restart({map:'outer',spawn:{x:220,y:340,face:'up'}})});
 await page.waitForFunction(()=>window.__world&&__world.mapId==='outer');await page.waitForTimeout(400);
 assert.equal(await page.evaluate(()=>Dao.giftFor('zhiliao')),null);assert.equal(await page.evaluate(()=>Dao.giftFor('master')),'tea_mint');
 await click('#btnBag');await click('.tabs button[data-tab="task"]');await click('#taskList button[data-id="gift"]');
 await page.waitForFunction(()=>__world.mapId==='court',null,{timeout:20000});
 assert.equal(await page.evaluate(()=>Dao.count('goods','tea_mint')),1,'途中不可提前消耗礼物');await shot('gift-route');
 await page.waitForFunction(()=>__world.mapId==='east',null,{timeout:25000});
 await page.waitForFunction(()=>Tasks.state().done.gift&&Dao.count('goods','tea_mint')===0,null,{timeout:25000});
 assert.equal(await page.evaluate(()=>Dialog.who),'master','知了收过后应送给其他可收礼朋友');await shot('gift-done');
 await login('?dev&days=1&date=2026-11-13&hour=10');assert.equal(await page.evaluate(()=>Tasks.activityDone('qin_free')),false);
 await click('#btnMap');await hitNode(620,500);assert.doesNotMatch(await page.locator('#mapSelection [data-activity-id="qin"]').innerText(),/✓/);await shot('next-day');
 await page.evaluate(()=>Game.closeMap());await page.evaluate(()=>Store.P.set('date','2026-11-12'));
 await click('#btnBag');await click('.tabs button[data-tab="task"]');assert.match(await page.locator('#taskSub').innerText(),/2026-11-12/);
 await page.evaluate(()=>Store.P.set('date','2026-11-13'));
 await page.waitForFunction(()=>document.getElementById('taskSub').textContent.includes('2026-11-13'),null,{timeout:4000});
 assert.equal(await page.locator('#taskList button').count(),3);await shot('open-bag-midnight');
 assert.deepEqual(errors,[]);report.cases[name]={ok:true,errors};await context.close();context=null;page=null;
}report.ok=true}catch(error){report.error=String(error&&error.stack||error);if(page){const f=path.join(out,prefix+name+'-failure.png');await page.screenshot({path:f}).catch(()=>{});report.failureScreenshot=f}process.exitCode=1}
finally{fs.writeFileSync(reportPath,JSON.stringify(report,null,2));if(context)await context.close();await browser.close();console.log(JSON.stringify(report,null,2))}})();

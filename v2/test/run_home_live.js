// 生产小屋/田专项：只使用隔离测试存档，一个浏览器、逐尺寸串行；失败立即停止。
// node v2/test/run_home_live.js [https://yunqi-shanzhong-v2.vercel.app/]
const path=require('path'),fs=require('fs'),assert=require('node:assert/strict');
const {chromium}=require(require.resolve('playwright',{paths:[path.join(__dirname,'../../test')]}));
const base=new URL(process.argv[2]||'https://yunqi-shanzhong-v2.vercel.app/');
if(base.origin!=='https://yunqi-shanzhong-v2.vercel.app'||base.pathname!=='/'||base.search||base.hash||base.username||base.password)throw Error('仅允许指定 v2 生产域名的 HTTPS 根地址');
const out=path.resolve(__dirname,'../../shots'),prefix='live-home-'+Date.now()+'-';fs.mkdirSync(out,{recursive:true});
const reportPath=path.join(out,prefix+'report.json');console.log('REPORT',reportPath);
const url=(days,date,reset=false)=>{const u=new URL(base);u.searchParams.set('dev','');u.searchParams.set('days',String(days));u.searchParams.set('date',date);u.searchParams.set('hour','10');if(reset)u.searchParams.set('reset','');return u.href};
(async()=>{let browser,context,page,name;const report={ok:false,base:base.href,namespace:'yq2t_',fixture:'每尺寸新浏览器上下文；所有登录带 days，仅清测试命名空间。鱼图鉴一条作为摆件前置，旧药圃和薄荷库存为隔离断言前置，不声称实际钓鱼/制茶。地图入口测试前置仅将世界放到小院并标记已到访；随后地图选点、引路、种浇收和摆放均真实鼠标/触摸。跨日通过 date 参数，不等待真实自然日。',cases:{}};
 try{
  browser=await chromium.launch();
  for(const [label,width,height] of [['desktop',1280,800],['mobile375',375,667],['landscape1024',1024,572]]){
   name=label;const mobile=width<500,errors=[],network=[],shots={},states={};const result=report.cases[name]={ok:false,errors,network,shots,states};
   context=await browser.newContext({viewport:{width,height},isMobile:mobile,hasTouch:mobile,deviceScaleFactor:mobile?2:1});page=await context.newPage();page.setDefaultTimeout(25000);
   page.on('console',m=>{if(m.type()==='error')errors.push('console: '+m.text())});page.on('pageerror',e=>errors.push('pageerror: '+e.message));
   page.on('response',r=>{if(r.status()>=400)network.push({url:r.url(),status:r.status(),type:r.request().resourceType()})});
   page.on('requestfailed',r=>network.push({url:r.url(),error:r.failure()?.errorText||'requestfailed',type:r.resourceType()}));
   const click=async selector=>{const el=page.locator(selector).first();await el.waitFor({state:'visible'});if(mobile)await el.tap();else await el.click()};
   const shot=async key=>{const file=path.join(out,prefix+name+'-'+key+'.png');await page.screenshot({path:file});shots[key]=file};
   const snapshot=()=>page.evaluate(()=>({ns:Store.NS,days:Robe.days,hut:Store.get('hut_layout',null),hutSeen:Store.get('hut_seen',false),field:Store.get('field_plots',null),fieldSeen:Store.get('field_seen',false),plots:Store.get('plots',null),inv:Store.get('inv',null),productionKeys:Object.keys(localStorage).filter(k=>k.startsWith('yq2_')).sort()}));
   const safe=async()=>{const s=await snapshot();assert.equal(s.ns,'yq2t_');assert.deepEqual(s.productionKeys,[],'不得创建或修改正式存档命名空间');return s};
   const login=async(days,date,reset=false)=>{
    await page.goto(url(days,date,reset),{waitUntil:'domcontentloaded'});await page.waitForFunction(()=>window.__booted,null,{timeout:45000});
    await page.fill('#nick','山中验收');await click('#enter');
    if(await page.locator('#lookPicker').isVisible()){if(await page.locator('#lookSkip').isVisible())await click('#lookSkip');else{await click('[data-look-id="m_short"]');await click('#lookConfirm')}}
    await page.waitForFunction(()=>Game.started&&window.__world&&__world.hero,null,{timeout:45000});
    if(await page.locator('#tripSkip').isVisible())await click('#tripSkip');if(await page.locator('#coachOk').isVisible())await click('#coachOk');await safe();
   };
   const checkLock=async(id,remaining)=>{await click('#btnMap');const selector=id==='hut'?'#mapLockHut':'#mapLockField';assert.match(await page.locator(selector).innerText(),new RegExp('再登录\\s*'+remaining+'\\s*天'));await click(selector);assert.match(await page.locator('#mapSelection').innerText(),new RegExp('再登录\\s*'+remaining+'\\s*天'));assert.equal(await page.locator('#mapSelection [data-place-go]').count(),0);await shot(id+'-locked-'+remaining);await click('#map .x')};
   const viaMap=async id=>{
    await page.evaluate(()=>{if(Store.NS!=='yq2t_')throw Error('unsafe namespace');Store.set('visited',['outer','court']);window.__homeOldHero=__world.hero;Game.game.scene.getScene('World').scene.restart({map:'court',spawn:{x:240,y:510,face:'up'}})});
    await page.waitForFunction(()=>__world.mapId==='court'&&__world.hero&&__world.hero!==window.__homeOldHero);await page.waitForTimeout(500);
    await click('#btnMap');await click(id==='hut'?'#mapLockHut':'#mapLockField');await click('#mapSelection [data-place-go]');
    await page.waitForFunction(id=>Game.mg===id&&!!window[id==='hut'?'__hut':'__field'],id,{timeout:30000});
   };
   const exitActivity=async()=>{await click('#mgExit');await page.waitForFunction(()=>!Game.mg&&Game.game.scene.isActive('World'))};
   const canvasPoint=async(scene,x,y)=>page.evaluate(({scene,x,y})=>{const s=Game.game.scene.getScene(scene),c=s.cameras.main,r=Game.game.canvas.getBoundingClientRect();return{x:r.left+(x-c.worldView.x)*c.zoom*r.width/s.scale.width,y:r.top+(y-c.worldView.y)*c.zoom*r.height/s.scale.height}}, {scene,x,y});
   const tapCanvas=async point=>{assert(point.x>0&&point.x<width&&point.y>0&&point.y<height,'测试点必须位于视口');assert.equal(await page.evaluate(({x,y})=>document.elementFromPoint(x,y)===Game.game.canvas,point),true,'测试点不得被界面遮挡');if(mobile)await page.touchscreen.tap(point.x,point.y);else await page.mouse.click(point.x,point.y)};
   const hutCell=async(x,y)=>tapCanvas(await canvasPoint('Hut',25+x*18,113+y*18));
   const fieldBed=async i=>{const bed=await page.evaluate(i=>Field.beds[i],i);await tapCanvas(await canvasPoint('Field',(bed[0]+bed[2])/2,(bed[1]+bed[3])/2))};
   const resultClose=async()=>{await page.locator('#result').waitFor({state:'visible'});await click('#resClose');await page.locator('#result').waitFor({state:'hidden'})};

   await login(2,'2026-11-12',true);await checkLock('hut',1);await checkLock('field',5);states.day2=await safe();
   await login(3,'2026-11-12');await checkLock('field',4);
   await page.evaluate(()=>{if(Store.NS!=='yq2t_')throw Error('unsafe namespace');if(!Store.set('fishbook',{jil:{n:1,max:24}}))throw Error('摆件前置写入失败')});
   await viaMap('hut');assert.equal(await page.locator('#mgBtnRow [data-id="skip"]').isVisible(),true);await shot('hut-intro');await click('#mgBtnRow [data-id="skip"]');
   assert.equal((await safe()).hutSeen,true);await click('#mgBtnRow [data-id="item:fish"]');await hutCell(3,4);await page.waitForFunction(()=>Store.get('hut_layout',null)?.placements?.fish?.x===3);states.hutPlaced=await safe();assert.deepEqual(states.hutPlaced.hut.placements.fish,{x:3,y:4});await shot('hut-placed');await exitActivity();
   await login(3,'2026-11-12');assert.deepEqual((await safe()).hut.placements.fish,{x:3,y:4});await viaMap('hut');assert.equal(await page.locator('#mgBtnRow [data-id="skip"]').count(),0);await shot('hut-reloaded');await exitActivity();

   await login(6,'2026-11-12');await checkLock('field',1);states.day6=await safe();
   await login(7,'2026-11-12');
   await page.evaluate(()=>{if(Store.NS!=='yq2t_')throw Error('unsafe namespace');if(!Store.set('plots',[{herb:'ju',date:'2026-11-11',water:false},null,null])||!Store.set('inv',{herbs:{mint:3},goods:{tea_mint:1}}))throw Error('隔离断言前置写入失败')});
   const before=await safe();states.fieldBefore=before;await viaMap('field');assert.equal(await page.locator('#mgBtnRow [data-id="skip"]').isVisible(),true);await shot('field-intro');await click('#mgBtnRow [data-id="skip"]');await click('#mgBtnRow [data-id="seed:mint"]');
   await fieldBed(0);await page.locator('#result').waitFor({state:'visible'});assert.match(await page.locator('#resWhy').innerText(),/种下了薄荷/);await shot('field-planted-result');await resultClose();
   let s=await safe();assert.equal(s.field.length,6);assert.deepEqual(s.field[0],{herb:'mint',date:'2026-11-12',water:false});assert.deepEqual(s.plots,before.plots);assert.deepEqual(s.inv,before.inv);
   await click('#mgBtnRow [data-id="water"]');s=await safe();assert.equal(s.field[0].water,true);assert.deepEqual(s.plots,before.plots);assert.deepEqual(s.inv,before.inv);states.fieldWatered=s;await shot('field-watered');await exitActivity();
   await login(7,'2026-11-13');s=await safe();assert.equal(s.field[0].water,true);assert.deepEqual(s.hut.placements.fish,{x:3,y:4});await viaMap('field');assert.equal(await page.locator('#mgBtnRow [data-id="skip"]').count(),0);await shot('field-next-day');
   await fieldBed(0);await page.locator('#result').waitFor({state:'visible'});assert.match(await page.locator('#resWhy').innerText(),/收获了薄荷/);assert.match(await page.locator('#resGot').innerText(),/药材\s*\+2/);await shot('field-harvest-result');await resultClose();
   s=await safe();assert.equal(s.field[0],null);assert.equal(s.inv.herbs.mint,5);assert.deepEqual(s.inv.goods,before.inv.goods);assert.deepEqual(s.plots,before.plots);states.fieldHarvested=s;await exitActivity();
   await login(7,'2026-11-13');s=await safe();assert.equal(s.field[0],null);assert.equal(s.inv.herbs.mint,5);assert.deepEqual(s.plots,before.plots);assert.deepEqual(s.hut.placements.fish,{x:3,y:4});states.reloaded=s;
   assert.deepEqual(errors,[],'console/pageerror必须为零');assert.deepEqual(network.filter(r=>r.status>=400||r.error&&r.error!=='net::ERR_ABORTED'),[],'只允许媒体停止导致的已记录取消，不允许HTTP失败');result.ok=true;await context.close();context=null;page=null;
  }
  report.ok=true;
 }catch(e){report.error=String(e&&e.stack||e);process.exitCode=1;if(page){report.failureState=await page.evaluate(()=>({map:window.__world?.mapId,mg:window.Game?.mg,ns:window.Store?.NS,title:document.querySelector('#mgTitle')?.textContent,info:document.querySelector('#mgInfo')?.textContent})).catch(()=>null);const file=path.join(out,prefix+name+'-failure.png');await page.screenshot({path:file}).catch(()=>{});report.failureScreenshot=file}}
 finally{if(context)await context.close();if(browser)await browser.close();fs.writeFileSync(reportPath,JSON.stringify(report,null,2));console.log(JSON.stringify({ok:report.ok,report:reportPath,error:report.error},null,2))}
})().catch(e=>{console.error(e);process.exitCode=1});

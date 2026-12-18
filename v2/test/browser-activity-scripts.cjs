// Run against v2/ or a built H5 site. Each journey uses a fresh Playwright save.
const assert=require('node:assert/strict');
const {chromium,webkit}=require('playwright');

const base=process.argv[2]||'http://127.0.0.1:18940/';
const entry=new URL('?dev&days=10&hour=21',base);
const places={
 trail:['foot',235,818],hut:['home',240,632],field:['home',240,327],
 dan:['dao',79,344],star:['dao',375,396],qin:['dao',375,566],herb:['dao',129,479],
 jingshi:['dao',298,239],taiji:['dao',213,436]
};
const keys={
 trail:'Trail',hut:'Hut',field:'Field',dan:'Dan',star:'Star',
 qin:'Qin',herb:'Herb',jingshi:'Jingshi',taiji:'Taiji'
};
// The existing local error log still records network failures.
const snapshot=page=>page.evaluate(()=>Object.entries(localStorage).filter(([key])=>key!=='yunqi_local_errors_v1').sort());
const worldReady=page=>page.waitForFunction(()=>Game.started&&window.__world?.hero&&__world.scene.isActive());

async function checkZoom(context,page){
 const cdp=await context.newCDPSession(page);
 const touch=(type,radius)=>cdp.send('Input.dispatchTouchEvent',{
  type:'touch'+type,touchPoints:radius==null?[]:[
   {x:160-radius,y:140,id:1},{x:160+radius,y:140,id:2}
  ]
 });
 await touch('Start',43);
 for(const radius of [48,57,66,75,84,92])await touch('Move',radius);
 await touch('End');
 await page.waitForFunction(()=>visualViewport.scale>1.12,null,{timeout:5000});
 console.log('PASS 320px title pinch zoom',await page.evaluate(()=>visualViewport.scale));
 await cdp.detach();
}

async function check(browser,browserName,viewport,mobile){
 const context=await browser.newContext({viewport,isMobile:mobile,hasTouch:mobile,deviceScaleFactor:1});
 try{
  if(mobile&&browserName==='Chromium'){
   const zoomPage=await context.newPage();
   await zoomPage.goto(entry.href);
   await zoomPage.waitForFunction(()=>window.__booted&&!window.__assetErrors.length);
   await checkZoom(context,zoomPage);
   await zoomPage.close();
  }
  const page=await context.newPage(), errors=[], requests=[];
  page.setDefaultTimeout(12000);
  page.on('pageerror',error=>errors.push(error.message));
  page.on('request',request=>requests.push(new URL(request.url())));
  const press=selector=>mobile?page.locator(selector).tap():page.locator(selector).click();
  await page.goto(entry.href+'&reset');
  await page.waitForFunction(()=>window.__booted&&!window.__assetErrors.length);
  const scripts=await page.evaluate(()=>JSON.parse(document.getElementById('activityScripts').textContent));
  assert.deepEqual(Object.keys(scripts).sort(),Object.keys(places).sort());
  const requestCount=id=>requests.filter(url=>url.pathname===new URL(scripts[id],entry).pathname).length;
  assert(Object.keys(scripts).every(id=>requestCount(id)===0),'在进入画面请求了玩法脚本');
  await page.locator('#nick').fill('首屏测试山客');
  await press('#enter');
  await press('[data-look-id="f_long"]');
  await press('#lookConfirm');
  await press('#tripSkip');
  await worldReady(page);
  await page.evaluate(()=>{
   Game.coachDone();
   Store.set('visited',['foot','home','dao']);
   Store.set('inv',{herbs:{ai:4},goods:{tea_mint:2}});
   Store.set('hut_layout',{v:1,placements:{tea_mint:{x:2,y:3}}});
   Store.set('field_plots',[{herb:'mint',date:'2026-01-01',water:false},null,null,null,null,null]);
   const scenes=Game.game.scene,run=scenes.run;
   window.activityRuns={};
   scenes.run=function(key,...args){
    activityRuns[key]=(activityRuns[key]||0)+1;
    return run.call(this,key,...args);
   };
  });
  assert(Object.keys(scripts).every(id=>requestCount(id)===0),'进山时请求了玩法脚本');
  assert.deepEqual(await page.evaluate(()=>[
   Hut.freeGoods('tea_mint'),Field.read().value[0].herb,
   Game.game.scene.getScene('Hut'),Game.game.scene.getScene('Field')
  ]),[1,'mint',null,null],'常驻模型在场景下载前应可用');

  // Use known visited locations and position the player at authored doorways.
  // All actual entries, cancellations and exits are through the visible controls.
  const go=async id=>{
   const [map,x,y]=places[id];
   await page.evaluate(map=>{if(__world.mapId!==map)Game.travel(map)},map);
   await page.waitForFunction(map=>__world.mapId===map&&__world.hero&&__world.scene.isActive(),map);
   await page.evaluate(([x,y])=>{__world.hero.body.reset(x,y)},[x,y]);
   await page.waitForFunction(id=>__world.hot?.game===id,id,{timeout:5000});
  };
  const active=id=>page.waitForFunction(([id,key])=>Game.mg===id&&Game.game.scene.isActive(key)&&
   document.querySelector('#mg').dataset.activity===id,[id,keys[id]]);
  const leave=async()=>{
   await press('#mgExit');
   await worldReady(page);
   assert.equal(await page.evaluate(()=>Game.mg),null);
  };
  const runs=id=>page.evaluate(key=>activityRuns[key]||0,keys[id]);
  const expectRoute=id=>url=>url.pathname===new URL(scripts[id],entry).pathname;
  const requestActivity=id=>Promise.all([
   page.waitForRequest(request=>expectRoute(id)(new URL(request.url()))),press('#act')
  ]);

  // Failed scripts must leave the profile and startup error state alone.
  await go('dan');
  await page.waitForFunction(()=>Store.get('activity_marks')?.done?.dao===true);
  const before=await snapshot(page);
  await page.route(expectRoute('dan'),route=>route.fulfill({
   status:404,headers:{'Cache-Control':'max-age=120'},body:''
  }),{times:1});
  await press('#act');
  await page.waitForFunction(()=>document.querySelector('#assetStatus').textContent.includes('再试一次'));
  assert.equal(await runs('dan'),0);
  assert.deepEqual(await snapshot(page),before);
  assert.equal(await page.evaluate(()=>!!window.__scriptLoadFailed),false);

  // Cancel the retry by opening the map while its script remains in flight.
  const releaseDan=Promise.withResolvers();
  await page.route(expectRoute('dan'),async route=>{
   await releaseDan.promise;
   await route.continue();
  },{times:1});
  try{
   await requestActivity('dan');
   await press('#btnMap');
   await page.locator('#mapClose').waitFor();
  }finally{releaseDan.resolve()}
  await page.waitForFunction(()=>Game.game.scene.getScene('Dan'));
  assert.equal(await runs('dan'),0);
  assert.deepEqual(await snapshot(page),before);
  assert.equal(requestCount('dan'),2);
  assert.equal(requests.filter(expectRoute('dan')).at(-1).searchParams.get('retry'),'1');
  await press('#mapClose');

  // A second press while a script is held shares the first request.
  await go('star');
  const releaseStar=Promise.withResolvers();
  await page.route(expectRoute('star'),async route=>{
   await releaseStar.promise;
   await route.continue();
  },{times:1});
  try{
   await requestActivity('star');
   await press('#act');
   assert.equal(requestCount('star'),1);
  }finally{releaseStar.resolve()}
  await active('star');
  assert.equal(await runs('star'),1);
  await leave();

  for(const id of Object.keys(places)){
   await go(id);
   await press('#act');
   await active(id);
   await leave();
   const entries=id==='star'?2:1;
   assert.equal(await runs(id),entries,id);
   if(id!=='star'){
    await press('#act');
    await active(id);
    await leave();
    assert.equal(await runs(id),2,id);
   }
   assert.equal(requestCount(id),id==='dan'?2:1,id);
  }
  await press('#btnExit');
  await press('#exitAccept');
  await page.locator('#login').waitFor();
  const saved=await page.evaluate(()=>Store.get('last_pos'));
  assert.equal(saved.map,'dao');
  await page.goto(entry.href);
  await page.waitForFunction(()=>window.__booted&&!window.__assetErrors.length);
  assert.equal(await page.locator('#nick').inputValue(),'首屏测试山客');
  await press('#enter');
  await worldReady(page);
  assert.equal(await page.evaluate(()=>__world.mapId),saved.map);
  assert.equal(await page.evaluate(()=>Hut.freeGoods('tea_mint')),1);
  assert.deepEqual(errors,[]);
  console.log('PASS',browserName,viewport,'all deferred entries and re-entries, retry, cancel, dedup and cold save');
 }finally{await context.close()}
}

(async()=>{
 for(const [name,engine,viewport,mobile] of [
  ['Chromium',chromium,{width:320,height:568},true],
  ['Chromium',chromium,{width:1363,height:900},false],
  ['WebKit',webkit,{width:390,height:844},true]
 ]){
  const browser=await engine.launch();
  try{await check(browser,name,viewport,mobile)}finally{await browser.close()}
 }
})().catch(error=>{console.error(error);process.exitCode=1});

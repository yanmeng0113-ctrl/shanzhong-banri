const assert=require('node:assert/strict');
const {chromium}=require('playwright');

const base=process.argv[2]||'http://127.0.0.1:18940/';
const entry=new URL('?dev&days=10&hour=21',base).href;
const viewport={width:390,height:844};

async function savedPage(browser){
 const context=await browser.newContext({viewport,isMobile:true,hasTouch:true});
 await context.addInitScript(()=>{
  const base='yq2t_',active=base+'slot-old003_';
  const save=(key,value)=>localStorage.setItem(key,JSON.stringify(value));
  save(base+'__active_slot',{active,previous:base});
  save(base+'last_pos',{map:'foot',x:235,y:818,face:'up'});
  save(active+'last_pos',{map:'dao',x:215,y:712,face:'up'});
  save(active+'nick','旧档山客');
  save(active+'visited',['foot','dao']);
 });
 const page=await context.newPage(),requests=[],errors=[];
 page.on('request',request=>requests.push(new URL(request.url()).pathname));
 page.on('pageerror',error=>errors.push(error.message));
 await page.goto(entry);
 await page.waitForFunction(()=>window.__booted&&!window.__assetErrors.length);
 assert.equal(await page.locator('#nick').inputValue(),'旧档山客');
 assert.equal(requests.filter(path=>path.endsWith('/assets/map_dao.webp')).length,1);
 assert(!requests.some(path=>/\/assets\/map_foot\.(webp|png)$/.test(path)), '旧存档在道观时仍请求了山脚地图');
 return {context,page,requests,errors};
}

async function enter(page,selector,map){
 await page.tap(selector);
 await page.waitForFunction(()=>Game.started||!document.getElementById('lookPicker').classList.contains('hidden'));
 if(await page.locator('#lookPicker').isVisible()){
  await page.tap('[data-look-id="m_short"]');
  await page.tap('#lookConfirm');
 }
 await page.waitForFunction(map=>Game.started&&window.__world?.mapId===map&&__world.scene.isActive(),map);
 if(await page.locator('#tripSkip').isVisible())await page.tap('#tripSkip');
}

async function freshFromSaved(browser){
 const {context,page,requests,errors}=await savedPage(browser);
 try{
  await enter(page,'#startFresh','foot');
  assert.equal(requests.filter(path=>path.endsWith('/assets/map_foot.webp')).length,1);
  assert.equal(await page.evaluate(()=>Game.game.textures.exists('map_foot')),true);
  assert.deepEqual(errors,[]);
  console.log('PASS 继续入口准备当前存档地图，重新开始时才请求山脚');
 }finally{await context.close()}
}

async function retryAfterTimeout(browser){
 const {context,page,requests,errors}=await savedPage(browser);
 const firstSeen=Promise.withResolvers();
 const releaseFirst=Promise.withResolvers(),releaseRetry=Promise.withResolvers();
 const continuedFirst=Promise.withResolvers();
 try{
  await enter(page,'#enter','dao');
  assert(!requests.some(path=>path.endsWith('/assets/map_foot.webp')));
  await page.evaluate(()=>{
   Game.coachDone();
   __world.hero.body.reset(79,344);
  });
  await page.waitForFunction(()=>__world.hot?.game==='dan');
  const scriptPath=await page.evaluate(()=>new URL(JSON.parse(document.getElementById('activityScripts').textContent).dan,location.href).pathname);
  await page.route(url=>url.pathname===scriptPath,async route=>{
   const url=new URL(route.request().url());
   if(url.searchParams.has('retry')){
    await releaseRetry.promise;
    await route.continue();
    return;
   }
   firstSeen.resolve(Date.now());
   await releaseFirst.promise;
   try{await route.continue()}finally{continuedFirst.resolve()}
  });
  const attempt=retry=>request=>{
   const url=new URL(request.url());
   return url.pathname===scriptPath&&url.searchParams.has('retry')===retry;
  };
  await Promise.all([page.waitForRequest(attempt(false)),page.tap('#act')]);
  const started=await firstSeen.promise;
  await page.evaluate(()=>{window.expiringScript=document.querySelector('script[data-activity-script="dan"]')});
  await page.waitForFunction(()=>document.getElementById('assetStatus').textContent.includes('再试一次'),{},{timeout:16000});
  const elapsed=Date.now()-started;
  assert(elapsed>=12000&&elapsed<15700,'实测超时 '+elapsed+' ms');
  const stillWorld=()=>page.evaluate(()=>Game.mg===null&&Game.game.scene.isActive('World')&&!Game.game.scene.getScene('Dan'));
  assert(await stillWorld());
  assert(await page.evaluate(()=>!expiringScript.isConnected&&expiringScript.onload===null&&
   expiringScript.onerror===null&&expiringScript.dataset.activityScriptExpired==='true'));

  const [retry]=await Promise.all([page.waitForRequest(attempt(true)),page.tap('#act')]);
  assert.equal(new URL(retry.url()).search,'?retry=1');
  releaseFirst.resolve();
  await continuedFirst.promise;
  await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
  assert(await stillWorld());
  assert.equal(await page.locator('script[data-activity-script="dan"]').count(),1);
  releaseRetry.resolve();
  await page.waitForFunction(()=>Game.mg==='dan'&&Game.game.scene.isActive('Dan'));
  assert.equal(await page.locator('script[data-activity-script="dan"]').count(),0);
  assert.deepEqual(errors,[]);
  await page.tap('#mgExit');
  await page.waitForFunction(()=>Game.mg===null&&Game.game.scene.isActive('World'));
  console.log('PASS 实时加载超时、旧请求迟到、重试进入丹房及退出，耗时 '+elapsed+' ms');
 }finally{
  releaseFirst.resolve();
  releaseRetry.resolve();
  await context.close();
 }
}

(async()=>{
 const browser=await chromium.launch();
 try{
  await freshFromSaved(browser);
  await retryAfterTimeout(browser);
 }finally{await browser.close()}
})().catch(error=>{console.error(error);process.exitCode=1});

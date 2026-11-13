// Z11：本地冷缓存模拟 4G 与加载失败检查；各浏览器用例严格顺序执行。
// 仅供本地测试：不能由本结果推断线上网络表现。
const path = require('path');
const fs = require('fs');
const assert = require('assert/strict');
const {chromium} = require(require.resolve('playwright', {paths:[path.join(__dirname,'../../test')]}));
const base = process.argv[2] || 'http://127.0.0.1:18942/';
const output = path.join(__dirname,'../../shots');
const prefix = 'loading-progress-' + Date.now() + '-';
const reportPath = path.join(output,prefix+'report.json');
fs.mkdirSync(output,{recursive:true});
console.log('REPORT',reportPath);

(async()=>{
 const browser=await chromium.launch();
 const report={ok:false,network:{downloadMbps:4,uploadMbps:1.5,latencyMs:150,cache:'disabled',scope:'本地冷缓存模拟，不代表线上'},cases:{}};
 let context,page,active;
 const save=()=>fs.writeFileSync(reportPath,JSON.stringify(report,null,2));
 try{
  // 人为阻塞一张角色图，验证资源尚未就绪时的可见进度与输入保留。
  active='delayed';context=await browser.newContext({viewport:{width:375,height:667}});page=await context.newPage();
  let release,seen;const gate=new Promise(r=>release=r),requested=new Promise(r=>seen=r);
  await page.route('**/assets/looks/m_short_walk.png',async route=>{seen();await gate;await route.continue()});
  try{
   await page.goto(base+'?dev&reset&days=1',{waitUntil:'domcontentloaded'});
   await requested;
   report.externalAppScripts=await page.evaluate(()=>[...document.scripts].some(s=>/\/js\/world\.js(?:\?|$)/.test(s.src)));
   const progress=page.locator('#loadProgress'),status=page.locator('#loadStatus');
   await progress.waitFor({state:'visible',timeout:5000});assert.equal(await progress.evaluate(e=>e.tagName),'PROGRESS','应使用原生进度条');
   assert.equal(await progress.getAttribute('max'),'100');
   const initial=await progress.evaluate(e=>e.value);assert(initial>=0&&initial<100,'未完成时不能显示 100%');
   assert.match(await status.innerText(),/加载|载入|准备/);
   await page.fill('#nick','山中客');
   assert.equal(await page.evaluate(()=>window.Sfx&&Sfx.ctx()),null,'首次点击前不可创建声音上下文');
   await page.screenshot({path:path.join(output,prefix+'delayed.png')});
   release();await page.waitForFunction(()=>window.__booted,null,{timeout:30000});
   assert.equal(await page.locator('#nick').inputValue(),'山中客','启动完成不能覆盖输入');
   assert.equal(await progress.evaluate(e=>e.value),100);
   assert.match(await status.innerText(),/就绪|完成/);
   report.cases.delayed={ok:true,initial};
  }catch(error){await page.screenshot({path:path.join(output,prefix+'delayed-failure.png')}).catch(()=>{});throw error}
  finally{release();await context.close();context=null;page=null}

  // 资源缺失时进度状态必须明确失败，不能显示就绪或进入空白选角。
  active='asset404';context=await browser.newContext({viewport:{width:375,height:667}});page=await context.newPage();
  await page.route('**/assets/looks/m_short_walk.png',route=>route.fulfill({status:404,body:''}));
  await page.goto(base+'?dev&reset&days=1',{waitUntil:'domcontentloaded'});await page.waitForFunction(()=>window.__booted,null,{timeout:30000});
  assert.match(await page.locator('#loadStatus').innerText(),/失败|未能|出错/);
  assert.doesNotMatch(await page.locator('#loadStatus').innerText(),/就绪|完成/);
  await page.fill('#nick','山中客');await page.click('#enter');assert.equal(await page.locator('#lookPicker').isVisible(),false);
  await page.screenshot({path:path.join(output,prefix+'asset404.png')});report.cases.asset404={ok:true};await context.close();context=null;page=null;

  // Phaser 脚本无法执行时，提示必须由它之前的 HTML 逻辑提供。
  active='phaser404';context=await browser.newContext({viewport:{width:375,height:667}});page=await context.newPage();
  await page.route('**/lib/phaser.min.js',route=>route.fulfill({status:404,body:''}));
  await page.goto(base+'?dev&reset&days=1',{waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>/失败|未能|出错/.test(document.querySelector('#loadStatus')?.textContent||''),null,{timeout:10000});
  assert.equal(await page.evaluate(()=>!!window.__booted),false);
  await page.screenshot({path:path.join(output,prefix+'phaser404.png')});report.cases.phaser404={ok:true};await context.close();context=null;page=null;

  // 应用脚本丢失时，包括仍能启动 Boot 的脚本，都不能误报已就绪。
  for(const script of report.externalAppScripts?['world','slips']:[]){
   active=script+'404';context=await browser.newContext({viewport:{width:375,height:667}});page=await context.newPage();
   await page.route('**/js/'+script+'.js',route=>route.fulfill({status:404,body:''}));
   await page.goto(base+'?dev&reset&days=1',{waitUntil:'domcontentloaded'});
   await page.waitForFunction(()=>/失败|未能|出错/.test(document.querySelector('#loadStatus')?.textContent||''),null,{timeout:10000});
   await page.waitForTimeout(1000);
   assert.doesNotMatch(await page.locator('#loadStatus').innerText(),/就绪|完成/);
   await page.fill('#nick','山中客');await page.click('#enter');
   assert.equal(await page.locator('#lookPicker').isVisible(),false,'应用脚本缺失时不能进入');
   await page.screenshot({path:path.join(output,prefix+active+'.png')});report.cases[active]={ok:true};await context.close();context=null;page=null;
  }
  if(!report.externalAppScripts)report.cases.appScripts404={skipped:'构建版本已内联应用脚本，不存在独立脚本请求'};

  active='phaserInvalid';context=await browser.newContext({viewport:{width:375,height:667}});page=await context.newPage();
  await page.route('**/lib/phaser.min.js',route=>route.fulfill({status:200,contentType:'application/javascript',body:'/* missing Phaser */'}));
  await page.goto(base+'?dev&reset&days=1',{waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>/失败|未能|出错/.test(document.querySelector('#loadStatus')?.textContent||''),null,{timeout:10000});
  assert.equal(await page.evaluate(()=>!!window.__booted),false);
  await page.screenshot({path:path.join(output,prefix+'phaserInvalid.png')});report.cases.phaserInvalid={ok:true};await context.close();context=null;page=null;

  for(const [name,width,height] of [['desktop',1280,800],['mobile390',390,844],['mobile375',375,667]]){
   active=name;context=await browser.newContext({viewport:{width,height},isMobile:width<500,hasTouch:width<500});page=await context.newPage();
   const errors=[];page.on('console',m=>{if(m.type()==='error')errors.push(m.text())});page.on('pageerror',e=>errors.push(String(e)));
   const cdp=await context.newCDPSession(page);await cdp.send('Network.enable');await cdp.send('Network.setCacheDisabled',{cacheDisabled:true});
   await cdp.send('Network.emulateNetworkConditions',{offline:false,latency:150,downloadThroughput:500000,uploadThroughput:187500,connectionType:'cellular4g'});
   await page.goto(base+'?dev&reset&days=1&hour=10',{waitUntil:'commit'});
   await page.locator('#login').waitFor({state:'visible'});await page.locator('#loadProgress').waitFor({state:'visible'});
   const firstVisibleMs=await page.evaluate(()=>Math.round(performance.now()));
   await page.screenshot({path:path.join(output,prefix+name+'-loading.png')});
   await page.fill('#nick','山中客');await page.waitForFunction(()=>window.__booted,null,{timeout:90000});
   const bootReadyMs=await page.evaluate(()=>Math.round(performance.now()));
   assert.equal(await page.locator('#nick').inputValue(),'山中客');
   assert.deepEqual(await page.evaluate(()=>window.__assetErrors||[]),[]);
   const tap=async sel=>width<500?page.locator(sel).first().tap():page.locator(sel).first().click();
   await tap('#enter');await tap('[data-look-id="m_short"]');await tap('#lookConfirm');
   await page.waitForFunction(()=>window.__world&&__world.hero&&Game.started,null,{timeout:30000});
   if(await page.locator('#tripSkip').isVisible())await tap('#tripSkip');
   if(await page.locator('#coachOk').isVisible())await tap('#coachOk');
   await page.waitForFunction(()=>!Game.ui.blocked(),null,{timeout:10000});
   const before=await page.evaluate(()=>({x:__world.hero.x,y:__world.hero.y}));
   for(const key of ['ArrowUp','ArrowLeft','ArrowRight','ArrowDown']){
    await page.keyboard.down(key);await page.waitForTimeout(350);await page.keyboard.up(key);
    const moved=await page.evaluate(p=>Math.hypot(__world.hero.x-p.x,__world.hero.y-p.y)>2,before);
    if(moved)break;
   }
   const moved=await page.evaluate(p=>Math.hypot(__world.hero.x-p.x,__world.hero.y-p.y)>2,before);
   assert(moved,'进入后应能真实移动');
   const playableMs=await page.evaluate(()=>Math.round(performance.now()));
   await page.screenshot({path:path.join(output,prefix+name+'-playable.png')});
   assert.deepEqual(errors,[],'正常加载不可有控制台或页面错误');
   report.cases[name]={ok:true,firstVisibleMs,bootReadyMs,playableMs,under3Seconds:playableMs<=3000,errors};
   await cdp.detach();await context.close();context=null;page=null;
  }
  report.ok=true;
 }catch(error){report.error=String(error&&error.stack||error);report.failedCase=active;process.exitCode=1;if(page)await page.screenshot({path:path.join(output,prefix+active+'-failure.png')}).catch(()=>{});
 }finally{save();if(context)await context.close();await browser.close();console.log(JSON.stringify({ok:report.ok,failedCase:report.failedCase,error:report.error,cases:report.cases},null,2))}
})().catch(e=>{console.error(e);process.exitCode=1});

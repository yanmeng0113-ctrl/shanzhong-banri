// 单浏览器串行；求签入口为受控调用，重试/关闭/登录是实际输入；仅隔离测试档。
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {chromium}=require(require.resolve('playwright',{paths:[path.join(__dirname,'../../test')]}));
const base=process.argv[2]||'http://127.0.0.1:18944/';
const out=path.resolve(__dirname,'../../shots/authorized-closeout-20261116');fs.mkdirSync(out,{recursive:true});
const stamp=Date.now(),file=path.join(out,'slip-recovery-'+stamp+'.json');
const R={base,at:new Date().toISOString(),ok:false,fixture:'三视口、全新上下文dev隔离档；求签入口调用真实模块以故障注入，实际点击/触摸重试关闭，刷新验证持久化。非真机/自然路线/人耳。故障注入503的console与请求单列，不称全程零网络错误。',cases:[]};
let browser,page;
(async()=>{try{
 browser=await chromium.launch();
 for(const [name,width,height] of [['desktop',1280,800],['mobile375',375,667],['landscape',1024,572]])for(const id of ['slip','qian']){
  const ctx=await browser.newContext({viewport:{width,height},isMobile:width<500,hasTouch:width<500});page=await ctx.newPage();page.setDefaultTimeout(15000);
  const row={name,id,errors:[],console:[],failedRequests:[],injected503:[],shots:[]};R.cases.push(row);let mode='503',held;
  page.on('pageerror',e=>row.errors.push(String(e)));page.on('console',m=>{if(m.type()==='error')row.console.push({text:m.text(),url:m.location().url})});
  page.on('requestfailed',r=>row.failedRequests.push({url:r.url(),error:r.failure()?.errorText}));
  await page.route('**/texts/daily_lines.json',async route=>{if(mode==='503'){row.injected503.push(route.request().url());await route.fulfill({status:503,body:'unavailable'})}else if(mode==='hold'){held=route}else await route.continue()});
  const click=async selector=>{const l=page.locator(selector).first();if(width<500)await l.tap();else await l.click()};
  const shot=async label=>{const f=path.join(out,stamp+'-'+name+'-'+id+'-'+label+'.png');await page.screenshot({path:f});row.shots.push(f)};
  await page.goto(base+'?dev&reset&days=7&date=2026-11-16&hour=20',{waitUntil:'domcontentloaded'});await page.waitForFunction(()=>window.__booted);
  assert.equal(await page.evaluate(()=>Store.NS),'yq2t_');await page.locator('#nick').fill('山中客');await click('#enter');
  if(await page.locator('#lookPicker').isVisible()){await click('[data-look-id="m_short"]');await click('#lookConfirm')}
  await page.waitForFunction(()=>Game.started&&window.__world?.hero);
  for(const [root,button] of [['#trip','#tripSkip'],['#coach','#coachOk']])if(await page.locator(root).isVisible())await click(button);
  const open=()=>page.evaluate(id=>{if(id==='slip')Slips.draw();else Dao.showQian()},id);
  await open();await page.locator('#'+id+'Retry').waitFor({state:'visible'});assert.match(await page.locator('#'+id+'Text').innerText(),/未能加载/);await shot('load-failure');
  row.errorPanel=await page.locator('#'+id+' .qc').evaluate(e=>{const r=e.getBoundingClientRect();return {left:r.left,top:r.top,right:r.right,bottom:r.bottom}});
  assert(row.errorPanel.left>=0&&row.errorPanel.top>=0&&row.errorPanel.right<=width+1&&row.errorPanel.bottom<=height+1);
  mode='ready';await click('#'+id+'Retry');await page.waitForFunction(id=>document.getElementById(id+'Close').textContent==='收下',id);
  row.first=await page.evaluate(id=>{const r=id==='slip'?Slips.todaySlip():Store.get('qian',null);return {rank:r.rank,text:r.text,count:id==='slip'?Slips.book().length:1}},id);assert.ok(['吉','小吉','大吉'].includes(row.first.rank));await shot('recovered');
  await click('#'+id+'Close');const key=id==='slip'?'slipbook':'qian';
  // 只删除本次虚构隔离档的签记录，模拟首次写失败；不注入完成结果。
  await page.evaluate(key=>{localStorage.removeItem(Store.NS+key);window.__slipOriginalSet=Storage.prototype.setItem;Storage.prototype.setItem=function(k,v){if(k===Store.NS+key)throw new DOMException('controlled quota','QuotaExceededError');return window.__slipOriginalSet.call(this,k,v)}},key);
  await open();await page.locator('#'+id+'Retry').waitFor({state:'visible'});assert.match(await page.locator('#'+id+'Text').innerText(),/未能保存/);
  assert.equal(await page.evaluate(key=>Store.read(key).found,key),false);await shot('save-failure');
  await page.evaluate(()=>Storage.prototype.setItem=window.__slipOriginalSet);await click('#'+id+'Retry');await page.waitForFunction(id=>document.getElementById(id+'Close').textContent==='收下',id);await click('#'+id+'Close');
  const resume=new URL(page.url());resume.searchParams.delete('reset');await page.goto(resume.href,{waitUntil:'domcontentloaded'});await page.waitForFunction(()=>window.__booted&&Dao.daily);await click('#enter');
  await page.waitForFunction(()=>Game.started&&window.__world?.hero);for(const [root,button] of [['#trip','#tripSkip'],['#coach','#coachOk']])if(await page.locator(root).isVisible())await click(button);
  // 打开求签可能重新生成确定性签文，因此必须在打开之前确认存档还在。
  row.reloaded=await page.evaluate(id=>{const r=id==='slip'?Slips.todaySlip():Store.get('qian',null);return r?{rank:r.rank,text:r.text,count:id==='slip'?Slips.book().length:1}:null},id);assert.deepEqual(row.reloaded,row.first);
  await open();await page.waitForFunction(id=>document.getElementById(id+'Close').textContent==='收下',id);await click('#'+id+'Close');
  await page.evaluate(key=>{localStorage.removeItem(Store.NS+key);Dao.daily=null},key);mode='hold';await open();await page.locator('#'+id+'Text').filter({hasText:'加载'}).waitFor();
  await click('#'+id+'Close');assert.ok(held);await held.continue();await page.waitForFunction(()=>Dao.daily);await page.waitForTimeout(100);
  assert.equal(await page.locator('#'+id).isVisible(),false);assert.equal(await page.evaluate(key=>Store.read(key).found,key),false);row.closedLate=true;
  assert.deepEqual(row.errors,[]);const unexpected=row.console.filter(x=>!(x.text.includes('503')&&x.url.includes('daily_lines.json')));assert.deepEqual(unexpected,[]);
  row.ok=true;await ctx.close();console.log(name,id,'PASS');
 }
 R.ok=true;
}catch(e){R.error=String(e.stack||e);if(page)try{await page.screenshot({path:path.join(out,stamp+'-failure.png')})}catch(_){}
}finally{if(browser)await browser.close();fs.writeFileSync(file,JSON.stringify(R,null,2));console.log(JSON.stringify({report:file,ok:R.ok,error:R.error}));if(!R.ok)process.exitCode=1}})();

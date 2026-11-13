// 离开确认保持打开时跨北京日期：今日摘要须更新，不能继续显示昨日内容。
const path=require('path'),fs=require('fs'),assert=require('assert/strict');
const {chromium}=require(require.resolve('playwright',{paths:[path.join(__dirname,'../../test')]}));
const base=process.argv[2]||'http://127.0.0.1:18942/';
const out=path.join(__dirname,'../../shots'),prefix='journal-exit-day-'+Date.now()+'-';fs.mkdirSync(out,{recursive:true});
const report={ok:false,cases:{},note:'在隔离 ?dev&days=1 测试存档中通过 date 切换模拟跨日，退出按钮使用真实点击。'};
(async()=>{const browser=await chromium.launch();let page,context,name;
 try{for(const [label,width,height] of [['desktop',1280,800],['mobile390',390,844],['mobile375',375,667]]){
  name=label;context=await browser.newContext({viewport:{width,height},isMobile:width<500,hasTouch:width<500});page=await context.newPage();
  const errors=[];page.on('console',m=>{if(m.type()==='error')errors.push(m.text())});page.on('pageerror',e=>errors.push(String(e)));
  await page.goto(base+'?dev&reset&days=1&date=2026-11-12&hour=10');await page.waitForFunction(()=>window.__booted);
  await page.fill('#nick','山中客');await page.locator('#enter').click();await page.locator('[data-look-id="m_short"]').click();await page.locator('#lookConfirm').click();
  await page.waitForFunction(()=>Game.started&&window.__world&&__world.hero);
  if(await page.locator('#tripSkip').isVisible())await page.locator('#tripSkip').click();
  if(await page.locator('#coachOk').isVisible())await page.locator('#coachOk').click();
  await page.evaluate(()=>{Tasks.trackActivity('sitSeconds',13);Tasks.trackActivity('fish',2);Journal.recordGoods('薄荷茶');Journal.recordBell()});
  await page.locator('#btnExit').click();await page.locator('#exitConfirm').waitFor({state:'visible'});
  const before=await page.locator('#exitConfirm').innerText();assert.match(before,/13\s*秒/);assert.match(before,/薄荷茶/);
  await page.evaluate(()=>Store.P.set('date','2026-11-13'));
  await page.waitForFunction(()=>{const el=document.getElementById('exitConfirm');return /0\s*秒/.test(el.innerText)&&!/薄荷茶/.test(el.innerText)},null,{timeout:4000});
  assert.equal(await page.locator('#exitConfirm').isVisible(),true,'跨日后确认卡保持打开');
  const after=await page.locator('#exitConfirm').innerText();assert.match(after,/0\s*条/);assert.doesNotMatch(after,/薄荷茶/);assert.deepEqual(errors,[]);
  report.cases[label]={ok:true,before,after,errors};await page.screenshot({path:path.join(out,prefix+label+'.png')});await context.close();context=null;page=null;
 }report.ok=true}catch(e){report.failedCase=name;report.error=String(e&&e.stack||e);if(page)await page.screenshot({path:path.join(out,prefix+name+'-failure.png')}).catch(()=>{});process.exitCode=1}
 finally{fs.writeFileSync(path.join(out,prefix+'report.json'),JSON.stringify(report,null,2));if(context)await context.close();await browser.close();console.log(JSON.stringify({ok:report.ok,case:report.failedCase,error:report.error}))}
})().catch(e=>{console.error(e);process.exitCode=1});

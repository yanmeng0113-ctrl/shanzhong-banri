// ?dev&fastsit 的端到端隔离与加速验证；真实点击坐下及起身。
const path=require('path'),fs=require('fs'),assert=require('assert/strict');
const {chromium}=require(require.resolve('playwright',{paths:[path.join(__dirname,'../../test')]}));
const base=process.argv[2]||'http://127.0.0.1:18942/',out=path.join(__dirname,'../../shots'),prefix='daily-fastsit-'+Date.now()+'-';
fs.mkdirSync(out,{recursive:true});const reportPath=path.join(out,prefix+'report.json');console.log('REPORT',reportPath);
(async()=>{const browser=await chromium.launch(),report={ok:false,cases:{}};let context,page,active;
try{for(const [name,width,height] of [['desktop',1280,800],['mobile390',390,844],['mobile375',375,667]]){
 active=name;const mobile=width<500;context=await browser.newContext({viewport:{width,height},isMobile:mobile,hasTouch:mobile});
 await context.addInitScript(()=>localStorage.setItem('yq2_nick',JSON.stringify('真实存档不变')));page=await context.newPage();const errors=[];
 page.on('console',m=>{if(m.type()==='error')errors.push(m.text())});page.on('pageerror',e=>errors.push(String(e)));
 const click=async s=>{const e=page.locator(s).first();if(mobile)await e.tap();else await e.click()};
 await page.goto(base+'?dev&reset&fastsit&date=2026-11-12&hour=10');await page.waitForFunction(()=>window.__booted);
 assert.equal(await page.evaluate(()=>Store.NS),'yq2t_');assert.equal(await page.evaluate(()=>Store.P.has('days')),false);
 await page.fill('#nick','山中客');await click('#enter');if(await page.locator('#lookPicker').isVisible()){await click('[data-look-id="m_short"]');await click('#lookConfirm')}
 await page.waitForFunction(()=>window.__world&&window.__world.hero);if(await page.locator('#tripSkip').isVisible())await click('#tripSkip');if(await page.locator('#coachOk').isVisible())await click('#coachOk');
 const R=report.cases[name]={errors,scenes:{}};
 for(const spec of [{id:'zen',g:'__zen',start:'sit'},{id:'rain',g:'__rain',start:'start'},{id:'jingshi',g:'__jingshi',start:'sit'}]){
  await page.evaluate(id=>Store.set('daily',{date:'2026-11-12',ids:[id,'fish','bell'],done:{}}),spec.id);
  await page.evaluate(id=>Game.startMinigame(id),spec.id);await page.waitForFunction(([id,g])=>Game.mg===id&&!!window[g],[spec.id,spec.g]);
  if(spec.id==='zen')await page.waitForFunction(()=>window.__zen.man);
  await click('#mgBtnRow button[data-id="'+spec.start+'"]');await page.waitForFunction(g=>window[g].state==='sitting',spec.g);
  await page.waitForFunction(g=>window[g].elapsed>=60,spec.g,{timeout:12000});
  assert.equal(await page.evaluate(id=>!!Tasks.state().done[id],spec.id),true,'模拟一分钟需按时完成');
  await click('#mgBtnRow button[data-id="rise"]');await page.locator('#result').waitFor({state:'visible'});
  const elapsed=await page.evaluate(g=>window[g].elapsed,spec.g);assert.ok(elapsed>=60);
  const shot=path.join(out,prefix+name+'-'+spec.id+'.png');await page.screenshot({path:shot});R.scenes[spec.id]={elapsed,shot};
  await click('#resClose');await click('#mgExit');await page.waitForFunction(()=>!Game.mg);
 }
 assert.equal(await page.evaluate(()=>JSON.parse(localStorage.getItem('yq2_nick'))),'真实存档不变');assert.deepEqual(errors,[]);R.ok=true;await context.close();context=null;page=null;
}report.ok=true}catch(e){report.error=String(e&&e.stack||e);if(page){report.failureScreenshot=path.join(out,prefix+active+'-failed.png');await page.screenshot({path:report.failureScreenshot}).catch(()=>{})}process.exitCode=1}
finally{fs.writeFileSync(reportPath,JSON.stringify(report,null,2));if(context)await context.close();await browser.close();console.log(JSON.stringify({ok:report.ok,error:report.error,report:reportPath}))}})();

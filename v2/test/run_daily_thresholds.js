// 三尺寸每日任务阈值：真实点击开始/结束；控制前置用于模拟阈值。
// desktop 禅堂额外自然计时满 60 秒，非禅堂达标边界与木鱼统计显式模拟。
const path=require('path'),fs=require('fs'),assert=require('assert/strict');
const {chromium}=require(require.resolve('playwright',{paths:[path.join(__dirname,'../../test')]}));
const base=process.argv[2]||'http://127.0.0.1:18942/',out=path.join(__dirname,'../../shots'),prefix='daily-thresholds-'+Date.now()+'-';
fs.mkdirSync(out,{recursive:true});const reportPath=path.join(out,prefix+'report.json');console.log('REPORT',reportPath);
(async()=>{const browser=await chromium.launch(),report={ok:false,cases:{},note:'场景通过测试前置进入；desktop 禅堂自然等待 60 秒，其他达标边界和木鱼统计为受控模拟。'};let context,page,active;
try{for(const [name,width,height] of [['desktop',1280,800],['mobile390',390,844],['mobile375',375,667]]){
 active=name;const mobile=width<500;context=await browser.newContext({viewport:{width,height},isMobile:mobile,hasTouch:mobile});page=await context.newPage();const errors=[];
 page.on('console',m=>{if(m.type()==='error')errors.push(m.text())});page.on('pageerror',e=>errors.push(String(e)));
 const click=async selector=>{const e=page.locator(selector).first();if(mobile)await e.tap();else await e.click()};
 const waitScene=async(id,globalName)=>{await page.evaluate(id=>Game.startMinigame(id),id);await page.waitForFunction(([id,g])=>Game.mg===id&&!!window[g], [id,globalName]);};
 const day=async id=>page.evaluate(id=>Store.set('daily',{date:'2026-11-12',ids:[id,'fish','bell'],done:{}}),id);
 const done=async id=>page.evaluate(id=>!!Tasks.state().done[id],id);
 const shot=async label=>{const p=path.join(out,prefix+name+'-'+label+'.png');await page.screenshot({path:p});return p};
 const close=async()=>{await click('#resClose');await click('#mgExit');await page.waitForFunction(()=>!Game.mg)};
 await page.goto(base+'?dev&reset&days=1&date=2026-11-12&hour=10');await page.waitForFunction(()=>window.__booted);await page.fill('#nick','山中客');await click('#enter');
 if(await page.locator('#lookPicker').isVisible()){await click('[data-look-id="m_short"]');await click('#lookConfirm')}
 await page.waitForFunction(()=>window.__world&&window.__world.hero);if(await page.locator('#tripSkip').isVisible())await click('#tripSkip');if(await page.locator('#coachOk').isVisible())await click('#coachOk');
 const R=report.cases[name]={errors,scenes:{}};
 for(const spec of [{id:'zen',g:'__zen',start:'sit'},{id:'rain',g:'__rain',start:'start'},{id:'jingshi',g:'__jingshi',start:'sit'}]){
  const S=R.scenes[spec.id]={};await day(spec.id);await waitScene(spec.id,spec.g);
  if(spec.id==='zen')await page.waitForFunction(()=>window.__zen.man);
  await click('#mgBtnRow button[data-id="'+spec.start+'"]');await page.waitForFunction(g=>window[g].state==='sitting',spec.g);
  await page.waitForTimeout(500);await click('#mgBtnRow button[data-id="rise"]');await page.locator('#result').waitFor({state:'visible'});
  S.shortMarked=await done(spec.id);S.shortTime=await page.evaluate(g=>window[g].elapsed,spec.g);assert.equal(S.shortMarked,false,spec.id+' 未满一分钟不能记为完成');S.shortShot=await shot(spec.id+'-short');await close();
  await day(spec.id);await waitScene(spec.id,spec.g);if(spec.id==='zen')await page.waitForFunction(()=>window.__zen.man);
  await click('#mgBtnRow button[data-id="'+spec.start+'"]');await page.waitForFunction(g=>window[g].state==='sitting',spec.g);
  const natural=name==='desktop'&&spec.id==='zen';if(!natural)await page.evaluate(g=>{window[g].elapsed=59.5;window[g]._sitDay.elapsed=59.5},spec.g);
  await page.waitForFunction(g=>window[g].elapsed>=60,spec.g,{timeout:natural?85000:10000});
  S.thresholdMarkedBeforeRise=await done(spec.id);assert.equal(S.thresholdMarkedBeforeRise,true,spec.id+' 达到 60 秒时应即时完成');
  await click('#mgBtnRow button[data-id="rise"]');await page.locator('#result').waitFor({state:'visible'});
  S.fullMarked=await done(spec.id);S.fullTime=await page.evaluate(g=>window[g].elapsed,spec.g);S.method=natural?'自然计时':'受控 elapsed 前置';assert.equal(S.fullMarked,true);S.fullShot=await shot(spec.id+'-full');await close();
 }
 for(const count of [9,10]){
  await day('muyu');await waitScene('muyu','__muyu');await page.waitForFunction(()=>window.__muyu.man);await click('#mgBtnRow button[data-id="start"]');await page.waitForFunction(()=>__muyu.running);
  await page.evaluate(count=>{__muyu.chant.stop();__muyu.stats={perfect:count,good:0,miss:0,combo:count,best:count};__muyu._taskDate=Tasks.today();__muyu._taskHits=count;__muyu.finish()},count);
  await page.locator('#result').waitFor({state:'visible'});const marked=await done('muyu');assert.equal(marked,count>=10,'木鱼任务应以十次合拍为界');
  R.scenes['muyu'+count]={marked,method:'真实开始后受控合拍统计并结束',shot:await shot('muyu-'+count)};await close();
 }
 assert.deepEqual(errors,[]);R.ok=true;await context.close();context=null;page=null;
}report.ok=true}catch(e){report.error=String(e&&e.stack||e);if(page){report.failureScreenshot=path.join(out,prefix+active+'-failed.png');await page.screenshot({path:report.failureScreenshot}).catch(()=>{})}process.exitCode=1}
finally{fs.writeFileSync(reportPath,JSON.stringify(report,null,2));if(context)await context.close();await browser.close();console.log(JSON.stringify({ok:report.ok,error:report.error,report:reportPath}))}})();

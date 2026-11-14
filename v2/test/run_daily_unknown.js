// daily 存档暂不可读时不得把临时抽取的任务显示成真实进度。
// 只在独立测试浏览器拦截 yq2t_daily 的读取，不触碰玩家真实存档。
const path=require('path'),fs=require('fs'),assert=require('assert/strict');
const {chromium}=require(require.resolve('playwright',{paths:[path.join(__dirname,'../../test')]}));
const base=process.argv[2]||'http://127.0.0.1:18942/',out=path.join(__dirname,'../../shots'),prefix='daily-unknown-'+Date.now()+'-';fs.mkdirSync(out,{recursive:true});
const report={ok:false,cases:{},note:'临时拦截测试命名空间 daily 的读取；任务 hit 与结果卡是隔离测试前置。'};
console.log('REPORT',path.join(out,prefix+'report.json'));
(async()=>{const browser=await chromium.launch();let context,page,name;
 try{for(const [label,width,height] of [['desktop',1280,800],['mobile390',390,844],['mobile375',375,667]]){
  name=label;context=await browser.newContext({viewport:{width,height},isMobile:width<500,hasTouch:width<500});
  await context.addInitScript(()=>{const read=Storage.prototype.getItem,write=Storage.prototype.setItem;
   window.__denyDailyRead=true;window.__writeDailyRaw=value=>write.call(localStorage,'yq2t_daily',JSON.stringify(value));
   window.__readDailyRaw=()=>JSON.parse(read.call(localStorage,'yq2t_daily'));
   Storage.prototype.getItem=function(key){if(key==='yq2t_daily'&&window.__denyDailyRead)throw new DOMException('temporarily denied','SecurityError');return read.call(this,key)};
  });
  page=await context.newPage();const errors=[];page.on('console',m=>{if(m.type()==='error')errors.push(m.text())});page.on('pageerror',e=>errors.push(String(e)));
  await page.goto(base+'?dev&days=1&date=2026-11-12&hour=10');await page.waitForFunction(()=>window.__booted);
  await page.fill('#nick','山中客');await page.locator('#enter').click();if(await page.locator('#lookPicker').isVisible()){
   await page.locator('[data-look-id="m_short"]').click();await page.locator('#lookConfirm').click()}
  await page.waitForFunction(()=>Game.started&&window.__world&&__world.hero);
  if(await page.locator('#tripSkip').isVisible()){
   assert.match(await page.locator('#tripTasks').innerText(),/待存档恢复后确认/,'去向卡不得展示未验证的任务');
   assert.equal(await page.locator('#tripTasks button').count(),0);await page.locator('#tripSkip').click()}
  if(await page.locator('#coachOk').isVisible())await page.locator('#coachOk').click();
  const setup=await page.evaluate(()=>{const provisional=Tasks.state().ids,actual=Tasks.POOL.map(p=>p.id).filter(id=>!provisional.includes(id)).slice(0,3);
   __writeDailyRaw({date:Tasks.today(),ids:actual,done:{}});for(const id of provisional)Tasks.hit(id,{quiet:true});return {provisional,actual,raw:__readDailyRaw()}});
  assert.equal(setup.provisional.length,3);assert.equal(setup.actual.length,3);assert(setup.actual.every(id=>!setup.provisional.includes(id)));
  assert.deepEqual(setup.raw.done,{},'不能覆盖不可读取的真实每日状态');
  await page.locator('#btnMap').click();await page.locator('#mapCv').waitFor({state:'visible',timeout:30000});assert.match(await page.locator('#mapSub').innerText(),/待存档恢复后确认/);
  assert.doesNotMatch(await page.locator('#mapSub').innerText(),/都做完了/);assert.equal(await page.evaluate(()=>Mini.target()),null,'未验证时不可指向临时任务');
  await page.locator('#map .x').click();await page.locator('#btnBag').click();await page.locator('.tabs button[data-tab="task"]').click();
  const pendingSub=await page.locator('#taskSub').innerText(),pendingList=await page.locator('#taskList').innerText();
  assert.match(pendingSub+' '+pendingList,/待存档恢复后确认/,'山中记应明确表示未确认');
  assert.doesNotMatch(pendingSub+' '+pendingList,/3\s*\/\s*3|✓/,'不可展示虚假的已完成');
  await page.screenshot({path:path.join(out,prefix+label+'-bag-pending.png')});await page.locator('#bag .x').click();
  await page.evaluate(id=>Game.ui.result({ok:true,why:'测试结果',taskId:id}),setup.provisional[0]);
  const pendingResult=await page.locator('#resTask').innerText();
  assert.match(pendingResult,/待存档恢复后确认/,'结果卡应明确表示未确认');
  assert.doesNotMatch(pendingResult,/3\s*\/\s*3|已打勾|已完成/,'结果卡不可假报进度');
  assert.equal(await page.evaluate(()=>Journal.pending()),false,'未知真实任务时不可排队今日圆满');
  await page.screenshot({path:path.join(out,prefix+label+'-result-pending.png')});
  await page.evaluate(()=>{window.__denyDailyRead=false});
  await page.waitForFunction(()=>Tasks.dailyView().verified,null,{timeout:5000});
  await page.waitForFunction(()=>Tasks.dailyView().verified&&document.getElementById('resTask').innerText.trim()==='',null,{timeout:4000});
  await page.locator('#resClose').click();
  await page.locator('#btnBag').click();await page.locator('.tabs button[data-tab="task"]').click();
  const restored=await page.evaluate(()=>({view:Tasks.dailyView(),raw:__readDailyRaw()}));
  assert.equal(restored.view.verified,true);assert.deepEqual(restored.view.tasks.map(t=>t.id),setup.actual);
  assert(restored.view.tasks.every(t=>!t.done));assert.deepEqual(restored.raw.done,{});
  const restoredText=await page.locator('#taskSub').innerText();assert.match(restoredText,/0\s*\/\s*3/);
  assert.doesNotMatch(restoredText,/待存档恢复后确认/);assert.deepEqual(errors,[]);
  await page.screenshot({path:path.join(out,prefix+label+'-restored.png')});
  report.cases[label]={ok:true,provisional:setup.provisional,actual:setup.actual,pendingSub,pendingResult,restoredText,errors};await context.close();context=null;page=null;
 }report.ok=true}catch(e){report.failedCase=name;report.error=String(e&&e.stack||e);if(page)await page.screenshot({path:path.join(out,prefix+name+'-failure.png')}).catch(()=>{});process.exitCode=1}
 finally{fs.writeFileSync(path.join(out,prefix+'report.json'),JSON.stringify(report,null,2));if(context)await context.close();await browser.close();console.log(JSON.stringify({ok:report.ok,case:report.failedCase,error:report.error}))}
})().catch(e=>{console.error(e);process.exitCode=1});

// 存档读取恢复时，用户不打开任何面板也应合并已完成任务并显示札记。
const path=require('path'),fs=require('fs'),assert=require('assert/strict');
const {chromium}=require(require.resolve('playwright',{paths:[path.join(__dirname,'../../test')]}));
const base=process.argv[2]||'http://127.0.0.1:18942/',out=path.join(__dirname,'../../shots'),prefix='daily-background-'+Date.now()+'-';fs.mkdirSync(out,{recursive:true});
const report={ok:false,cases:{},note:'隔离测试命名空间模拟 daily 读取暂时失败；三次 Tasks.hit 为测试前置，恢复后不再操作任何面板。'};
console.log('REPORT',path.join(out,prefix+'report.json'));
(async()=>{const browser=await chromium.launch();let context,page,name;
 try{for(const [label,width,height] of [['desktop',1280,800],['mobile390',390,844],['mobile375',375,667]]){
  name=label;context=await browser.newContext({viewport:{width,height},isMobile:width<500,hasTouch:width<500});
  await context.addInitScript(()=>{const read=Storage.prototype.getItem,write=Storage.prototype.setItem;
   // 旧存档可能保存了收起小地图；此时 Mini.tick 不应成为恢复的隐含前提。
   write.call(localStorage,'yq2t_mini_min','1');
   window.__denyDailyRead=true;window.__writeDailyRaw=value=>write.call(localStorage,'yq2t_daily',JSON.stringify(value));
   window.__readDailyRaw=()=>JSON.parse(read.call(localStorage,'yq2t_daily'));
   Storage.prototype.getItem=function(key){if(key==='yq2t_daily'&&window.__denyDailyRead)throw new DOMException('temporarily denied','SecurityError');return read.call(this,key)};
  });
  page=await context.newPage();const errors=[];page.on('console',m=>{if(m.type()==='error')errors.push(m.text())});page.on('pageerror',e=>errors.push(String(e)));
  await page.goto(base+'?dev&days=1&date=2026-11-12&hour=10');await page.waitForFunction(()=>window.__booted);
  await page.fill('#nick','山中客');await page.locator('#enter').click();if(await page.locator('#lookPicker').isVisible()){
   await page.locator('[data-look-id="m_short"]').click();await page.locator('#lookConfirm').click()}
  await page.waitForFunction(()=>Game.started&&window.__world&&__world.hero);
  assert.equal(await page.evaluate(()=>Mini.el.classList.contains('min')),true,'覆盖曾收起小地图的合法存档');
  if(await page.locator('#tripSkip').isVisible())await page.locator('#tripSkip').click();
  if(await page.locator('#coachOk').isVisible())await page.locator('#coachOk').click();
  const initial=await page.evaluate(()=>{const ids=Tasks.state().ids;__writeDailyRaw({date:Tasks.today(),ids,done:{}});for(const id of ids)Tasks.hit(id,{quiet:true});return {ids,raw:__readDailyRaw(),pending:Journal.pending()}});
  assert.equal(initial.ids.length,3);assert.deepEqual(initial.raw.done,{});assert.equal(initial.pending,false,'存档不可读时不能臆造今日圆满');
  assert.equal(await page.locator('#journal').isVisible(),false);
  await page.evaluate(()=>{window.__denyDailyRead=false});
  // 不调用 Tasks.state/dailyView，不打开面板；依靠产品自己的恢复流程。
  await page.locator('#journal').waitFor({state:'visible',timeout:6000});
  const state=await page.evaluate(()=>({raw:__readDailyRaw(),pending:Journal.pending()}));
  assert(initial.ids.every(id=>state.raw.done[id]===true),'恢复后真实三项均须落盘');assert.equal(state.pending,false,'实际显示后只标记一次');
  await page.locator('#journalClose').click();await page.waitForTimeout(1500);assert.equal(await page.locator('#journal').isVisible(),false,'不可重复弹出');
  assert.deepEqual(errors,[]);report.cases[label]={ok:true,ids:initial.ids,raw:state.raw,errors};await page.screenshot({path:path.join(out,prefix+label+'.png')});
  await context.close();context=null;page=null;
 }report.ok=true}catch(e){report.failedCase=name;report.error=String(e&&e.stack||e);if(page)await page.screenshot({path:path.join(out,prefix+name+'-failure.png')}).catch(()=>{});process.exitCode=1}
 finally{fs.writeFileSync(path.join(out,prefix+'report.json'),JSON.stringify(report,null,2));if(context)await context.close();await browser.close();console.log(JSON.stringify({ok:report.ok,case:report.failedCase,error:report.error}))}
})().catch(e=>{console.error(e);process.exitCode=1});

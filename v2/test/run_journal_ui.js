// 今日圆满和札记：仅场景及前两项任务使用隔离测试前置，其余由真实交互完成。
// 三尺寸顺序运行，报告和截图保存到 shots；不访问真实存档或生产站点。
const path=require('path'),fs=require('fs'),assert=require('assert/strict');
const {chromium}=require(require.resolve('playwright',{paths:[path.join(__dirname,'../../test')]}));
const base=process.argv[2]||'http://127.0.0.1:18942/';
const out=path.join(__dirname,'../../shots'),prefix='journal-ui-'+Date.now()+'-';
fs.mkdirSync(out,{recursive:true});
const reportPath=path.join(out,prefix+'report.json');console.log('REPORT',reportPath);

async function openGame(page,reset=true){
 await page.goto(base+'?dev&'+(reset?'reset&':'')+'days=1&date=2026-11-12&hour=10',{waitUntil:'domcontentloaded'});
 await page.waitForFunction(()=>window.__booted);
 await page.locator('#nick').fill('山中客');await page.locator('#enter').click();
 if(await page.locator('#lookPicker').isVisible()){
  await page.locator('[data-look-id="m_short"]').click();await page.locator('#lookConfirm').click();
 }
 await page.waitForFunction(()=>Game.started&&window.__world&&__world.hero);
 if(await page.locator('#tripSkip').isVisible())await page.locator('#tripSkip').click();
 if(await page.locator('#coachOk').isVisible())await page.locator('#coachOk').click();
}

(async()=>{
 const browser=await chromium.launch(),report={ok:false,cases:{},notes:[
  '前两项每日任务和札记中的静坐、钓鱼、抄句、茶为隔离测试前置；三声撞钟及 UI 操作为真实输入。',
  '抄句中的 HTML 字符是仅用于测试文本安全的合成数据，不进入生产存档。'
 ]};
 let context,page,name;
 try{
  for(const [label,width,height] of [['desktop',1280,800],['mobile390',390,844],['mobile375',375,667]]){
   name=label;context=await browser.newContext({viewport:{width,height},isMobile:width<500,hasTouch:width<500});
   page=await context.newPage();const c=report.cases[label]={ok:false,errors:[]};
   page.on('console',m=>{if(m.type()==='error')c.errors.push(m.text())});page.on('pageerror',e=>c.errors.push(String(e)));
   await openGame(page);
   assert.equal(await page.locator('#journal').count(),1,'游戏须提供札记弹层');
   await page.evaluate(()=>{
    Store.set('daily',{date:Tasks.today(),ids:['fish','gift','bell'],done:{fish:true,gift:true}});
    Tasks.trackActivity('sitSeconds',13);Tasks.trackActivity('fish',2);
    Journal.recordCopy('测试文字 <b data-test-unsafe>原样显示</b>','copy');Journal.recordGoods('薄荷茶');
    Game.startMinigame('bell');
   });
   await page.waitForFunction(()=>Game.mg==='bell'&&window.__bell&&__bell.state==='idle');
   // 三次按住再松开是玩家输入；等待击钟动作复位，不直接调用 strike。
   await page.evaluate(()=>document.activeElement.blur());
   for(let n=1;n<=3;n++){
    await page.waitForFunction(()=>__bell.state==='idle');await page.keyboard.down('Space');
    await page.waitForFunction(()=>__bell.state==='charge');await page.waitForTimeout(300);await page.keyboard.up('Space');
    await page.waitForFunction(n=>__bell.strikes.length===n,n);
    if(n===1){assert.equal(await page.evaluate(()=>Journal.pending()),true,'第三项完成须排队');
     assert.equal(await page.locator('#journal').isVisible(),false,'小游戏中不得抢弹札记');}
   }
   await page.locator('#result').waitFor({state:'visible'});
   assert.equal(await page.locator('#journal').isVisible(),false,'原结果卡必须先呈现');
   await page.locator('#resClose').click();
   assert.equal(await page.locator('#journal').isVisible(),false,'小游戏尚未结束时不得打断');
   await page.locator('#mgExit').click();await page.locator('#journal').waitFor({state:'visible',timeout:8000});
   const body=await page.locator('#journal').innerText();
   assert.match(body,/今日圆满/);assert.match(body,/山中札记/);assert.match(body,/13\s*秒/);assert.match(body,/2\s*条/);
   assert.match(body,/薄荷茶/);assert.match(body,/撞钟/);assert.match(body,/测试文字 <b data-test-unsafe>原样显示<\/b>/);
   assert.equal(await page.locator('#journal [data-test-unsafe]').count(),0,'札记文本不得作为 HTML 解析');
   const snap=await page.evaluate(()=>Journal.snapshot());assert.equal(snap.sitSeconds,13);assert.equal(snap.fish,2);assert.equal(snap.bell,3);
   c.snapshot=snap;await page.screenshot({path:path.join(out,prefix+label+'-journal.png')});
   const muteBefore=await page.evaluate(()=>Sfx.muted);await page.locator('#overlayMute').click();
   assert.equal(await page.evaluate(()=>Sfx.muted),!muteBefore,'札记打开时静音仍可操作');
   await page.locator('#overlayMute').click();await page.locator('#overlayExit').click();
   assert.equal(await page.locator('#exitConfirm').isVisible(),true,'札记打开时离开仍可操作');
   await page.locator('#exitCancel').click();assert.equal(await page.locator('#journal').isVisible(),true);
   await page.locator('#journalClose').click();await page.locator('#journal').waitFor({state:'hidden'});
   await page.locator('#btnExit').click();await page.locator('#exitConfirm').waitFor({state:'visible'});
   const summary=await page.locator('#exitConfirm').innerText();
   for(const token of ['13 秒','2 条','薄荷茶','撞钟'])assert(summary.includes(token),'离开小结缺少 '+token);
   assert(summary.includes('测试文字 <b data-test-unsafe>原样显示</b>'),'离开小结须复用札记内容');
   assert.equal(await page.locator('#exitConfirm [data-test-unsafe]').count(),0);
   await page.screenshot({path:path.join(out,prefix+label+'-exit.png')});await page.locator('#exitCancel').click();
   await page.evaluate(()=>Tasks.hit('bell',{quiet:true}));await page.waitForTimeout(400);
   assert.equal(await page.locator('#journal').isVisible(),false,'同一天不得重复弹出');
   assert.deepEqual(c.errors,[]);c.ok=true;await context.close();context=null;page=null;
  }
  // 待展示在刷新后保留，直到原有去向卡等弹层关闭；日期变更后旧待办不得出现。
  name='pending-reload';context=await browser.newContext({viewport:{width:375,height:667}});page=await context.newPage();
  await openGame(page);await page.evaluate(()=>{
   Store.set('journal_notice',{date:Tasks.today(),status:'pending'});
   Store.set('journal_today',{date:Tasks.today(),copies:[],goods:['薄荷茶'],bell:1,copiesTotal:0,goodsTotal:1});
  });
  await openGame(page,false);await page.locator('#journal').waitFor({state:'visible',timeout:8000});
  assert.match(await page.locator('#journal').innerText(),/薄荷茶/);await page.locator('#journalClose').click();
  await page.evaluate(()=>Store.set('journal_notice',{date:'2026-11-12',status:'pending'}));
  await page.goto(base+'?dev&days=1&date=2026-11-13&hour=10');await page.waitForFunction(()=>window.__booted);
  await page.locator('#nick').fill('山中客');await page.locator('#enter').click();
  await page.waitForFunction(()=>Game.started&&window.__world&&__world.hero);
  if(await page.locator('#tripSkip').isVisible())await page.locator('#tripSkip').click();
  if(await page.locator('#coachOk').isVisible())await page.locator('#coachOk').click();
  await page.waitForTimeout(500);assert.equal(await page.locator('#journal').isVisible(),false,'跨日不得展示昨日待办');
  report.cases[name]={ok:true};await context.close();context=null;page=null;

  // 写入失败时，三次任务完成用 API 模拟；仅验证会话 UI 排队和防重。
  name='storage-failure';context=await browser.newContext({viewport:{width:375,height:667}});
  await context.addInitScript(()=>{
   localStorage.setItem('yq2t_daily',JSON.stringify({date:'2026-11-12',ids:['fish','gift','bell'],done:{}}));
   Storage.prototype.setItem=function(){throw new DOMException('denied','QuotaExceededError')};
  });
  page=await context.newPage();await openGame(page,false);
  await page.evaluate(()=>{for(const id of ['fish','gift','bell'])Tasks.hit(id,{quiet:true})});
  await page.locator('#journal').waitFor({state:'visible',timeout:8000});await page.locator('#journalClose').click();
  await page.evaluate(()=>Tasks.hit('bell',{quiet:true}));await page.waitForTimeout(400);
  assert.equal(await page.locator('#journal').isVisible(),false,'存储失败时同会话也不可重复展示');
  report.cases[name]={ok:true,simulated:true};await context.close();context=null;page=null;
  report.ok=true;
 }catch(error){
  report.error=String(error&&error.stack||error);report.failedCase=name;
  if(page){report.failureScreenshot=path.join(out,prefix+name+'-failure.png');await page.screenshot({path:report.failureScreenshot}).catch(()=>{})}
  process.exitCode=1;
 }finally{
  fs.writeFileSync(reportPath,JSON.stringify(report,null,2));if(context)await context.close();await browser.close();
  console.log(JSON.stringify({ok:report.ok,failedCase:report.failedCase,error:report.error}));
 }
})().catch(error=>{console.error(error);process.exitCode=1});

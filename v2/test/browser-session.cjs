// node v2/test/browser-session.cjs http://127.0.0.1:18940/
// 新建隔离上下文。覆盖星图离线重试、后台整秒保存、跨标签页切档及恢复。
const assert=require('node:assert/strict'),path=require('node:path');
const {chromium}=require(require.resolve('playwright',{paths:[__dirname,path.resolve(__dirname,'../../test')]}));
async function check(browser,base,width,height){
 const mobile=width<500;
 const ctx=await browser.newContext({viewport:{width,height},isMobile:mobile,hasTouch:mobile});
 try{
  const errors=[];
  const newPage=async()=>{
   const p=await ctx.newPage();
   p.on('pageerror',e=>errors.push(e.message));
   await p.goto(new URL('?dev&hour=21&days=10',base).href,{waitUntil:'domcontentloaded'});
   await p.waitForFunction(()=>window.__booted&&!window.__assetErrors.length);
   return p;
  };
  const a=await newPage();
  await a.fill('#nick','夜游山客');await a.click('#enter');
  await a.click('[data-look-id="m_short"]');await a.click('#lookConfirm');await a.click('#tripSkip');
  await a.waitForFunction(()=>window.__world?.hero);
  await a.evaluate(()=>Game.coachDone());
  assert.equal(await a.evaluate(()=>Dao.xiu),null);
  await a.route('**/texts/xiu28.json',route=>route.fulfill({status:503,body:''}),{times:1});
  await a.evaluate(()=>Game.startMinigame('star'));
  await a.click('#mgBtnRow [data-id="retryStars"]');
  await a.waitForFunction(()=>window.__star?.X&&document.querySelectorAll('#mgPick .pk').length===4);
  await a.click('#mgExit');await a.waitForFunction(()=>Game.game.scene.isActive('World'));
  await a.evaluate(()=>Game.startMinigame('rain'));
  await a.click('#mgBtnRow [data-id="start"]');
  await a.waitForFunction(()=>window.__rain?.elapsed>=1.2||Game.game.scene.getScene('Rain').elapsed>=1.2);
  const seconds=await a.evaluate(()=>{
   const s=Game.game.scene.getScene('Rain');
   window.dispatchEvent(new Event('pagehide'));window.dispatchEvent(new Event('pagehide'));
   return [Math.floor(s.elapsed),Store.get('sit_total',0),Store.get('sit_by',{}).rain];
  });
  assert.ok(seconds[0]>=1);assert.deepEqual(seconds,[seconds[0],seconds[0],seconds[0]]);
  await a.click('#mgExit');
  const old=await a.evaluate(()=>{
   Store.set('last_pos',{map:'foot',x:201,y:432,face:'up'});
   return Store.get('last_pos');
  });
  const b=await newPage();
  const code=await b.evaluate(()=>GameSave.encode({...Store.snapshot(),nick:'另一位山客'}));
  await b.click('#loginSaveTools summary');await b.fill('#loginSaveCode',code);
  await b.click('#loginSavePreview');await b.click('#loginSaveConfirm');
  await b.waitForFunction(()=>window.__booted&&Store.get('nick')==='另一位山客');
  await a.waitForFunction(()=>!Store.slotStatus().current);
  const wrote=await a.evaluate(()=>{window.dispatchEvent(new Event('pagehide'));return Store.set('nick','迟到的修改')});
  assert.equal(wrote,false);
  await b.click('#loginSaveTools summary');b.once('dialog',d=>d.accept());
  await b.click('#loginSaveUndo');await b.waitForFunction(()=>window.__booted&&Store.get('nick')==='夜游山客');
  assert.deepEqual(await b.evaluate(()=>Store.get('last_pos')),old);
  assert.deepEqual(errors,[]);
  console.log('PASS',width,height,'star retry, rain checkpoint, stale tab, restore');
 }finally{await ctx.close()}
}
(async()=>{
 const b=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined});
 try{for(const [w,h] of [[390,844],[375,667],[1280,800]])await check(b,process.argv[2]||'http://127.0.0.1:18940/',w,h)}
 finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1});

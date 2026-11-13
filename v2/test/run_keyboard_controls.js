// 世界启动后，使用真实键盘操作常驻控件，同时确认没有触发游戏内动作。
const path=require('path'),fs=require('fs'),assert=require('assert/strict');
const {chromium}=require(require.resolve('playwright',{paths:[path.join(__dirname,'../../test')]}));
const base=process.argv[2]||'http://127.0.0.1:18942/',out=path.join(__dirname,'../../shots'),prefix='keyboard-controls-'+Date.now()+'-';
fs.mkdirSync(out,{recursive:true});
(async()=>{const browser=await chromium.launch(),report={ok:false,cases:{}};
 try{for(const [name,width,height] of [['desktop',1280,800],['mobile390',390,844],['mobile375',375,667]]){
  const context=await browser.newContext({viewport:{width,height},isMobile:width<500,hasTouch:width<500}),page=await context.newPage(),errors=[];
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text())});page.on('pageerror',e=>errors.push(String(e)));
  const key=async(selector,k)=>{await page.locator(selector).focus();await page.keyboard.press(k)};
  await page.goto(base+'?dev&reset&days=1&date=2026-11-12&hour=10');await page.waitForFunction(()=>window.__booted);await page.fill('#nick','山中客');await page.click('#enter');await page.click('[data-look-id="m_short"]');await page.click('#lookConfirm');
  await page.waitForFunction(()=>window.__world&&window.__world.hero&&Game.started);assert(await page.locator('#trip').isVisible());
  const pos=await page.evaluate(()=>({map:__world.mapId,x:__world.hero.x,y:__world.hero.y,muted:Sfx.muted}));
  await key('#tripMute','Enter');assert.equal(await page.evaluate(()=>Sfx.muted),!pos.muted,'去向卡 Enter 应切换静音');
  await key('#tripMute','Space');assert.equal(await page.evaluate(()=>Sfx.muted),pos.muted,'去向卡空格应恢复原状态');
  await key('#tripExit','Enter');assert(await page.locator('#exitConfirm').isVisible(),'去向卡离开 Enter 应打开确认');
  await key('#exitMute','Space');assert.equal(await page.evaluate(()=>Sfx.muted),!pos.muted,'退出确认空格应切换静音');
  await key('#exitMute','Enter');assert.equal(await page.evaluate(()=>Sfx.muted),pos.muted,'退出确认 Enter 应恢复声音');
  await key('#exitCancel','Space');assert(await page.locator('#trip').isVisible(),'取消离开后保留去向卡');
  await key('#tripSkip','Enter');assert.equal(await page.locator('#trip').isVisible(),false,'Enter 可跳过去向卡');
  if(await page.locator('#coachOk').isVisible())await key('#coachOk','Space');
  await key('#btnMute','Enter');assert.equal(await page.evaluate(()=>Sfx.muted),!pos.muted,'HUD Enter 应切换静音');
  await key('#btnMute','Space');assert.equal(await page.evaluate(()=>Sfx.muted),pos.muted,'HUD 空格应恢复声音');
  await key('#btnHelp','Enter');assert(await page.locator('#coach').isVisible(),'HUD Enter 应打开帮助');await key('#coachOk','Space');
  await key('#btnExit','Enter');assert(await page.locator('#exitConfirm').isVisible(),'HUD Enter 应打开离开确认');await key('#exitCancel','Space');
  await page.evaluate(()=>Game.ui.result({ok:true,why:'完成一件小事'}));await page.locator('#overlayMute').waitFor({state:'visible'});
  await key('#overlayMute','Enter');assert.equal(await page.evaluate(()=>Sfx.muted),!pos.muted,'弹层 Enter 应切换静音');
  await key('#overlayMute','Space');assert.equal(await page.evaluate(()=>Sfx.muted),pos.muted,'弹层空格应恢复声音');
  await key('#overlayExit','Enter');assert(await page.locator('#exitConfirm').isVisible(),'弹层 Enter 应打开离开确认');
  await key('#exitCancel','Space');assert(await page.locator('#result').isVisible(),'取消后保留结果卡');
  await page.screenshot({path:path.join(out,prefix+name+'-result.png')});
  await key('#resClose','Enter');assert.equal(await page.locator('#result').isVisible(),false,'结果卡 Enter 应能关闭');
  const after=await page.evaluate(()=>({started:Game.started,map:__world.mapId,x:__world.hero.x,y:__world.hero.y,mg:Game.mg,target:__world.target}));
  assert.equal(after.started,true);assert.equal(after.map,pos.map);assert.equal(after.mg,null);assert.equal(after.target,null);assert(Math.hypot(after.x-pos.x,after.y-pos.y)<1,'操作控件不应让玩家意外移动');
  assert.deepEqual(errors,[]);report.cases[name]={ok:true,errors};await context.close();
 }report.ok=true}finally{fs.writeFileSync(path.join(out,prefix+'report.json'),JSON.stringify(report,null,2));await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});

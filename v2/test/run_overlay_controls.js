// 全屏弹层和行囊滚动时，静音与离开仍可实际点击。
const path=require('path'),fs=require('fs'),assert=require('assert/strict');
const {chromium}=require(require.resolve('playwright',{paths:[path.join(__dirname,'../../test')]}));
const base=process.argv[2]||'http://127.0.0.1:18942/',out=path.join(__dirname,'../../shots'),prefix='overlay-controls-'+Date.now()+'-';
fs.mkdirSync(out,{recursive:true});
(async()=>{const browser=await chromium.launch(),report={ok:false,cases:{}};try{
 for(const [name,width,height] of [['desktop',1280,800],['mobile390',390,844],['mobile375',375,667]]){
  const context=await browser.newContext({viewport:{width,height},isMobile:width<500,hasTouch:width<500}),page=await context.newPage(),errors=[];
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text())});page.on('pageerror',e=>errors.push(String(e)));
  await page.goto(base+'?dev&reset&days=1&date=2026-11-12&hour=10');await page.waitForFunction(()=>window.__booted);await page.fill('#nick','山中客');await page.click('#enter');await page.click('[data-look-id="m_short"]');await page.click('#lookConfirm');await page.waitForFunction(()=>window.__world&&window.__world.hero);await page.click('#tripSkip');if(await page.locator('#coachOk').isVisible())await page.click('#coachOk');await page.waitForFunction(()=>Dao.daily&&Dao.daily.lines.length);
  const verify=async(selector,label)=>{
   await page.locator(selector).waitFor({state:'visible'});const before=await page.evaluate(()=>Sfx.muted);
   await page.locator('#overlayMute').waitFor({state:'visible',timeout:1500});
   await page.locator('#overlayMute').click();assert.equal(await page.evaluate(()=>Sfx.muted),!before,`${label} 应能静音`);
   await page.locator('#overlayMute').click();assert.equal(await page.evaluate(()=>Sfx.muted),before,`${label} 应能恢复声音`);
   await page.locator('#overlayExit').click();assert(await page.locator('#exitConfirm').isVisible(),`${label} 离开需确认`);
   await page.screenshot({path:path.join(out,prefix+name+'-'+label+'-confirm.png')});
   await page.locator('#exitCancel').click();assert(await page.locator(selector).isVisible(),`取消离开应保留 ${label}`);
  };
  await page.evaluate(()=>Game.ui.result({ok:true,why:'完成一件小事'}));await verify('#result','result');await page.click('#resClose');
  await page.evaluate(()=>Dao.showQian());await verify('#qian','qian');await page.click('#qianClose');
  await page.evaluate(()=>Slips.draw());await verify('#slip','slip');await page.click('#slipClose');
  await page.evaluate(()=>Game.daoGuide(0));await verify('#daoGuide','guide');await page.click('#daoSkip');
  await page.click('#btnBag');await page.click('.tabs button[data-tab="dao"]');await page.locator('#bag').evaluate(e=>e.scrollTop=e.scrollHeight);
  await verify('#bag','bag-scrolled');await page.screenshot({path:path.join(out,prefix+name+'-bag-scrolled.png')});await page.locator('#bag .x').click();
  await page.click('#btnBag');await page.click('.tabs button[data-tab="robe"]');await page.locator('#robeList .sw.lock').first().click();assert.match(await page.locator('#toast').innerText(),/再登录.*天/,'锁定袍色点击有提示');
  assert.deepEqual(errors,[]);report.cases[name]={ok:true,errors};await context.close();
 }
 report.ok=true;
 }finally{fs.writeFileSync(path.join(out,prefix+'report.json'),JSON.stringify(report,null,2));await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});

// 在真实禅堂播放期间打开地图，验证声音随场景暂停、静音同步及恢复。
const path=require('path'),assert=require('assert/strict');
const {chromium}=require(require.resolve('playwright',{paths:[path.join(__dirname,'../../test')]}));
const base=process.argv[2]||'http://127.0.0.1:18942/';
(async()=>{const browser=await chromium.launch();try{
 const page=await browser.newPage({viewport:{width:375,height:667}}),errors=[];
 page.on('pageerror',e=>errors.push(String(e)));page.on('console',m=>{if(m.type()==='error')errors.push(m.text())});
 await page.goto(base+'?dev&reset&days=1&date=2026-11-12&hour=10');await page.waitForFunction(()=>window.__booted);await page.fill('#nick','山中客');await page.click('#enter');await page.click('[data-look-id="m_short"]');await page.click('#lookConfirm');
 await page.waitForFunction(()=>window.__world&&window.__world.hero);await page.click('#tripSkip');if(await page.locator('#coachOk').isVisible())await page.click('#coachOk');
 await page.evaluate(()=>Game.startMinigame('zen'));await page.waitForFunction(()=>window.__zen&&__zen.man);await page.click('#mgBtnRow button[data-id="sit"]');
 await page.waitForFunction(()=>__zen.chant.audio&&!__zen.chant.audio.paused,null,{timeout:8000});await page.click('#mgMap');
 const first=await page.evaluate(()=>({paused:__zen.chant.audio.paused,t:__zen.chant.audio.currentTime}));assert.equal(first.paused,true,'打开地图时唱诵音频应暂停');
 await page.waitForTimeout(1300);const later=await page.evaluate(()=>__zen.chant.audio.currentTime);assert(Math.abs(later-first.t)<.1,'查看地图时音频位置不应前进');
 await page.click('#mapMute');assert.equal(await page.evaluate(()=>__zen.chant.audio.muted),true);await page.click('#map .x');
 await page.waitForFunction(()=>!__zen.chant.audio.paused,null,{timeout:5000});assert.equal(await page.evaluate(()=>__zen.chant.audio.muted),true,'恢复时仍应遵守静音');
 await page.click('#mgMute');assert.equal(await page.evaluate(()=>__zen.chant.audio.muted),false);
 await page.click('#mgMap');await page.click('#mapExit');await page.click('#exitAccept');assert(await page.locator('#login').isVisible());
 assert.equal(await page.evaluate(()=>__zen.chant.audio.paused),true,'地图内离开后不能继续播放');assert.deepEqual(errors,[]);console.log('mini-game map audio: PASS');
 }finally{await browser.close()}})().catch(e=>{console.error(e);process.exitCode=1});

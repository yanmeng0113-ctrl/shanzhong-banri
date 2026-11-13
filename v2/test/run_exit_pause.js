// 咬钩中打开离开确认，取消后仍可起竿；确认离开须停止活动。
const path=require('path'),assert=require('assert/strict');
const {chromium}=require(require.resolve('playwright',{paths:[path.join(__dirname,'../../test')]}));
const base=process.argv[2]||'http://127.0.0.1:18942/';
(async()=>{const browser=await chromium.launch();try{
 const page=await browser.newPage({viewport:{width:375,height:667}}),errors=[];page.on('pageerror',e=>errors.push(String(e)));page.on('console',m=>{if(m.type()==='error')errors.push(m.text())});
 await page.goto(base+'?dev&reset&days=1&date=2026-11-12&hour=10');await page.waitForFunction(()=>window.__booted);await page.fill('#nick','山中客');await page.click('#enter');await page.click('[data-look-id="m_short"]');await page.click('#lookConfirm');await page.waitForFunction(()=>window.__world&&window.__world.hero);await page.click('#tripSkip');if(await page.locator('#coachOk').isVisible())await page.click('#coachOk');
 await page.evaluate(()=>Game.startMinigame('fishing'));await page.waitForFunction(()=>Game.mg==='fishing');await page.click('#mgBtnRow button[data-id="cast"]');await page.waitForFunction(()=>__fishing.state==='bite',null,{timeout:10000});
 await page.click('#mgLeave');await page.waitForTimeout(2400);assert.equal(await page.evaluate(()=>__fishing.state),'bite','确认窗口应暂停咬钩倒计时');assert.equal(await page.locator('#result').isVisible(),false);
 await page.click('#exitCancel');await page.click('#mgBtnRow button[data-id="hook"]');assert.equal(await page.evaluate(()=>__fishing.state),'reel','取消后应能继续起竿');
 await page.click('#mgLeave');await page.click('#exitAccept');assert(await page.locator('#login').isVisible());assert.equal(await page.evaluate(()=>Game.mg),null);
 await page.click('#enter');await page.waitForFunction(()=>Game.started&&window.__world&&window.__world.hero);await page.evaluate(()=>Game.startMinigame('fishing'));await page.waitForFunction(()=>Game.mg==='fishing'&&Game.game.scene.isActive('Fishing'));
 assert.deepEqual(errors,[]);console.log('mini-game exit pause: PASS');
 }finally{await browser.close()}})().catch(e=>{console.error(e);process.exitCode=1});

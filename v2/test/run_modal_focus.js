// 验证去向卡/离开确认的 Tab 焦点循环及取消后的焦点恢复。
const path=require('path'),fs=require('fs'),assert=require('assert/strict');
const {chromium}=require(require.resolve('playwright',{paths:[path.join(__dirname,'../../test')]}));
const base=process.argv[2]||'http://127.0.0.1:18942/',out=path.join(__dirname,'../../shots'),prefix='modal-focus-'+Date.now()+'-';fs.mkdirSync(out,{recursive:true});
let sizes=[['desktop',1280,800],['mobile390',390,844],['mobile375',375,667]];if(process.env.VIEWPORT)sizes=sizes.filter(x=>x[0]===process.env.VIEWPORT);
(async()=>{const browser=await chromium.launch(),report={ok:false,cases:{}};
try{for(const [name,width,height] of sizes){const ctx=await browser.newContext({viewport:{width,height},isMobile:width<500,hasTouch:width<500}),page=await ctx.newPage(),errors=[];
page.on('console',m=>{if(m.type()==='error')errors.push(m.text())});page.on('pageerror',e=>errors.push(String(e)));
const inside=selector=>page.evaluate(s=>document.querySelector(s).contains(document.activeElement),selector);
const activeId=()=>page.evaluate(()=>document.activeElement.id);
const cycle=async(selector)=>{const buttons=page.locator(selector+' button:visible:not([disabled])'),count=await buttons.count();assert(count>=2,'模态卡至少有两个可聚焦按钮');
 assert(await inside(selector),selector+' 打开时应将焦点放进卡片');
 await buttons.last().focus();await page.keyboard.press('Tab');assert.equal(await activeId(),await buttons.first().getAttribute('id'),selector+' Tab 应从末尾回到首项');
 await buttons.first().focus();await page.keyboard.press('Shift+Tab');assert.equal(await activeId(),await buttons.last().getAttribute('id'),selector+' Shift+Tab 应从首项回到末项');
 for(let i=0;i<count*2+1;i++){await page.keyboard.press('Tab');assert(await inside(selector),selector+' 的 Tab 不应穿透到底层')}
};
const cancelFrom=async(opener)=>{await page.locator(opener).focus();await page.keyboard.press('Enter');assert(await page.locator('#exitConfirm').isVisible());await cycle('#exitConfirm');
 await page.locator('#exitCancel').focus();await page.keyboard.press('Enter');await page.waitForFunction(s=>document.activeElement===document.querySelector(s),opener,{timeout:3000});
};
await page.goto(base+'?dev&reset&days=1&date=2026-11-12&hour=10');await page.waitForFunction(()=>window.__booted);await page.fill('#nick','山中客');await page.click('#enter');await page.click('[data-look-id="m_short"]');await page.click('#lookConfirm');await page.waitForFunction(()=>window.__world&&Game.started);
await page.locator('#trip').waitFor({state:'visible'});if(process.env.FOCUS_PROBE)await page.locator('#tripMute').focus();await cycle('#trip');await cancelFrom('#tripExit');
await page.locator('#tripSkip').focus();await page.keyboard.press('Enter');assert.equal(await page.locator('#trip').isVisible(),false);assert(await page.locator('#coach').isVisible());assert.equal(await activeId(),'coachOk','去向卡关闭后应聚焦操作提示');await page.keyboard.press('Enter');
await cancelFrom('#btnExit');
await page.click('#btnMap');await cancelFrom('#mapExit');await page.click('#map .x');
await page.click('#btnBag');await page.click('#lookOpen');await cancelFrom('#lookExit');await page.click('#lookCancel');await page.click('#bag .x');
await page.evaluate(()=>Game.ui.result({ok:true,why:'完成一件小事'}));await page.locator('#overlayExit').waitFor({state:'visible'});await cancelFrom('#overlayExit');assert(await page.locator('#result').isVisible());
await page.screenshot({path:path.join(out,prefix+name+'-result.png')});await page.click('#resClose');assert.deepEqual(errors,[]);report.cases[name]={ok:true,errors};await ctx.close();
}report.ok=true}catch(e){report.failure=String(e);console.error(e)}finally{fs.writeFileSync(path.join(out,prefix+'report.json'),JSON.stringify(report,null,2));await browser.close()}if(!report.ok)process.exitCode=1})();

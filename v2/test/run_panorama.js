// 全景地图真实点击与缩放检查；依次运行浏览器，截图保存在 shots。
const path=require('path'),fs=require('fs'),assert=require('assert/strict');
const {chromium}=require(require.resolve('playwright',{paths:[path.join(__dirname,'../../test')]}));
const base=process.argv[2]||'http://127.0.0.1:18942/',out=path.join(__dirname,'../../shots'),prefix='panorama-'+Date.now()+'-';
fs.mkdirSync(out,{recursive:true});
(async()=>{const browser=await chromium.launch(),report={ok:false,cases:{}};
try{for(const [name,width,height] of [['desktop',1280,800],['mobile390',390,844],['mobile375',375,667]]){
 const context=await browser.newContext({viewport:{width,height},isMobile:width<500,hasTouch:width<500}),page=await context.newPage(),errors=[];
 page.on('console',m=>{if(m.type()==='error')errors.push(m.text())});page.on('pageerror',e=>errors.push(String(e)));
 await page.goto(base+'?dev&days=1&date=2026-11-12&hour=10');await page.waitForFunction(()=>window.__booted);await page.fill('#nick','山中客');await page.click('#enter');await page.click('[data-look-id="m_short"]');await page.click('#lookConfirm');await page.waitForFunction(()=>window.__world&&__world.hero);
 if(await page.locator('#tripSkip').isVisible())await page.click('#tripSkip');if(await page.locator('#coachOk').isVisible())await page.click('#coachOk');
 await page.click('#btnMap');await page.waitForTimeout(200);
 assert(await page.locator('#map').isVisible());
 const hit=async(x,y)=>{const p=await page.evaluate(([x,y])=>{const o=Panorama.origin(),r=Panorama.cv.getBoundingClientRect();return{x:r.left+o.x+x*o.s,y:r.top+o.y+y*o.s}},[x,y]);await page.mouse.click(p.x,p.y)};
 await page.screenshot({path:path.join(out,prefix+name+'-overview.png')});
 await hit(650,115);assert.match(await page.locator('#mapSelection').innerText(),/东院 · 抄经堂/);assert(await page.locator('#mapSelection [data-place-go]').isVisible());await page.screenshot({path:path.join(out,prefix+name+'-east.png')});
 for(const id of ['copy','zen','bamboo'])assert(await page.locator('#mapSelection [data-activity-id="'+id+'"]').isVisible());
 await hit(145,115);for(const id of ['slips','sweep','pond','hall','bell'])assert(await page.locator('#mapSelection [data-activity-id="'+id+'"]').isVisible());await page.screenshot({path:path.join(out,prefix+name+'-court-activities.png')});
 await hit(620,500);for(const id of ['taiji','herb','dan','star','qin','qian','jingshi'])assert(await page.locator('#mapSelection [data-activity-id="'+id+'"]').isVisible());await page.screenshot({path:path.join(out,prefix+name+'-dao-activities.png')});
 const mute=await page.evaluate(()=>Sfx.muted);await page.click('#mapMute');assert.equal(await page.evaluate(()=>Sfx.muted),!mute);assert.equal(await page.locator('#mapMute').getAttribute('aria-pressed'),String(!mute));await page.click('#mapMute');assert.equal(await page.evaluate(()=>Sfx.muted),mute);
 await page.locator('#mapLockHut').focus();await page.keyboard.press('Enter');assert.match(await page.locator('#mapSelection').innerText(),/再登录 2 天/);assert.equal(await page.locator('#mapSelection button').count(),0);
 await page.locator('#mapLockField').focus();await page.keyboard.press('Enter');assert.match(await page.locator('#mapSelection').innerText(),/再登录 6 天/);
 const before=await page.evaluate(()=>Panorama.zoom);await page.click('#mapZoomIn');assert((await page.evaluate(()=>Panorama.zoom))>before);
 await page.click('#mapReset');assert.equal(await page.evaluate(()=>Panorama.zoom),1);
 const cv=await page.locator('#mapCv').boundingBox();await page.mouse.move(cv.x+cv.width/2,cv.y+cv.height/2);await page.mouse.wheel(0,-120);assert((await page.evaluate(()=>Panorama.zoom))>1);
 await page.mouse.move(cv.x+cv.width/2,cv.y+cv.height/2);await page.mouse.down();await page.mouse.move(cv.x+cv.width/2+25,cv.y+cv.height/2+20,{steps:4});await page.mouse.up();assert((await page.evaluate(()=>Math.abs(Panorama.ox)+Math.abs(Panorama.oy)))>0);
 if(width<500){
  await page.click('#mapReset');const cdp=await context.newCDPSession(page),x=cv.x+cv.width/2,y=cv.y+cv.height/2;
  await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{id:1,x:x-20,y},{id:2,x:x+20,y}]});
  await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{id:1,x:x-50,y},{id:2,x:x+50,y}]});
  await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});assert((await page.evaluate(()=>Panorama.zoom))>1,'双指张开应放大地图');await cdp.detach();
 }
 await page.click('#mapReset');await hit(650,115);await page.click('#mapSelection [data-place-go]');assert.equal(await page.locator('#map').isVisible(),false);assert.equal(await page.evaluate(()=>__world.mapId),'foot','未访问地点不能传送');
 await page.click('#btnMap');await page.click('#mapExit');assert(await page.locator('#exitConfirm').isVisible(),'地图内离开应先确认');await page.click('#exitAccept');assert.equal(await page.locator('#map').isVisible(),false);assert(await page.locator('#login').isVisible(),'确认离开应返回登录页');
 assert.deepEqual(errors,[]);report.cases[name]={ok:true,errors};await context.close();
}report.ok=true}finally{fs.writeFileSync(path.join(out,prefix+'report.json'),JSON.stringify(report,null,2));await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});

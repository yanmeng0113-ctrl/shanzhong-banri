// Isolated synthetic saves; all observed gameplay actions use player controls.
// Run: CHROMIUM_PATH=... node v2/test/browser-audit-overlays.cjs http://127.0.0.1:PORT/
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {chromium}=require('playwright');
const url=new URL(process.argv[2]||'http://127.0.0.1:18940');
assert.ok(['127.0.0.1','localhost'].includes(url.hostname),'local QA origin only');
url.search='dev&reset&hour=10';
(async()=>{const browser=await chromium.launch(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{});
try{for(const [width,height] of [[375,667],[390,844],[1280,800]]){
 const phone=width<500,ctx=await browser.newContext({viewport:{width,height},isMobile:phone,hasTouch:phone,reducedMotion:'reduce'});
 try{const page=await ctx.newPage();page.setDefaultTimeout(30000);const errors=[];page.on('pageerror',e=>errors.push(e.message));
 let hold=true;const held=[];
 await page.route('**/*',async r=>{const req=new URL(r.request().url());if(req.origin!==url.origin)return r.abort();
  if(hold&&/\/map_(court|outer|dao|east|home)\.webp$/.test(req.pathname))await new Promise(resolve=>held.push(resolve));
  return r.continue().catch(()=>{})});
 const click=s=>phone?page.locator(s).tap():page.locator(s).click();
 async function shot(label){if(process.env.QA_ARTIFACTS){fs.mkdirSync(process.env.QA_ARTIFACTS,{recursive:true});await page.screenshot({path:path.join(process.env.QA_ARTIFACTS,width+'-'+label+'.png')})}}
 await page.goto(url.href,{waitUntil:'domcontentloaded'});await page.fill('#nick','松下测试客');await click('#enter');
 assert.ok(!await page.isVisible('#login .card'));assert.ok(await page.locator('#login').evaluate(x=>x.inert));
 assert.ok(await page.locator('#lookPicker').evaluate(x=>x.contains(document.activeElement)));await shot('picker');
 await page.keyboard.press('Escape');assert.equal(await page.inputValue('#nick'),'松下测试客');assert.ok(await page.isVisible('#login .card'));
 assert.equal(await page.evaluate(()=>document.activeElement.id),'enter');
 await click('#enter');await click('[data-look-id=m_short]');await click('#lookConfirm');
 await page.waitForSelector('#trip');assert.equal(await page.isVisible('#coachTxt'),false);
 assert.ok(await page.isVisible('#tripCoach'));await shot('trip');await click('#tripSkip');
 await click('#btnMap');
 await page.waitForFunction(()=>Panorama.atlas?.naturalWidth===480);
 const before=await page.evaluate(()=>Object.values(MAPS).filter(m=>!__world.textures.exists(m.key)).length);
 assert.ok(before>=4,'fixture must hold non-current map textures');
 // Map selections must remain usable before any full-sized new map arrives.
 await click('#mapDirectoryToggle');await page.waitForSelector('#mapBody .mpGo');await click('#mapDirectoryToggle');
 if(!phone){const preview=page.locator('.mapPreview');assert.ok(await preview.isVisible());
  const {w,h,view,colors,same}=await preview.evaluate(v=>{const b=v.getBoundingClientRect(),p=v.getContext('2d').getImageData(0,0,v.width,v.height).data;
   const original=document.createElement('canvas');original.width=v.width;original.height=v.height;const c=original.getContext('2d');c.drawImage(__world.textures.get(MAPS.foot.key).getSourceImage(),0,0,v.width,v.height);const q=c.getImageData(0,0,v.width,v.height).data;
   const colors=new Set();for(let i=0;i<p.length;i+=316)colors.add([p[i],p[i+1],p[i+2]].join(','));return {w:b.width,h:b.height,view:v.dataset.view,colors:colors.size,same:p.every((x,i)=>x===q[i])}});
  assert.ok(w>200&&h>120&&colors>=8&&same&&view==='map:foot',JSON.stringify({w,h,view,colors}));
 }
 // Select an unloaded map on the canvas using its real projected hit target (no direct select).
 const pixel=await page.evaluate(()=>{const p=Panorama,o=p.origin(),r=p.cv.getBoundingClientRect();return{x:r.x+o.x+185*o.s,y:r.y+o.y+148*o.s}});
 await (phone?page.touchscreen.tap(pixel.x,pixel.y):page.mouse.click(pixel.x,pixel.y));
 await page.waitForFunction(()=>Panorama.selected?.id==='court');
 if(!phone)await page.waitForFunction(()=>document.querySelector('.mapPreview').dataset.view==='postcard:court');
 await shot('map-without-full-textures');hold=false;held.splice(0).forEach(f=>f());
 await page.waitForFunction(()=>__world.textures.exists(MAPS.court.key));if(!phone)await page.waitForFunction(()=>document.querySelector('.mapPreview').dataset.view==='map:court');
 await click('#mapClose');await click('#btnMap');await click('#mapSelection [data-activity-id=down]');
 await page.waitForSelector('#mg[data-activity=trail] [data-id=start]',{timeout:45000});
 assert.ok(!await page.isVisible('#activityTip'));assert.match(await page.innerText('#mgInfo'),/开始探险/);await shot('trail-ready');
 await click('#mgBtnRow [data-id=start]');await page.waitForSelector('#mgBtnRow [data-id=atk]');
 assert.ok(!await page.isVisible('#activityTip'));assert.match(await page.innerText('#mgInfo'),/体力/);await click('#mgBtnRow [data-id=atk]');
 await shot('trail-combat');await click('#mgExit');await page.waitForSelector('#btnMap');assert.deepEqual(errors,[]);
 console.log(width+'x'+height+' PASS: chooser cancel/focus; single coach; six real map views with '+before+' slow textures; preview recovery; Trail entry/combat/exit.');
 }finally{await ctx.close()}
}}finally{await browser.close()}})().catch(e=>{console.error(e);process.exitCode=1});

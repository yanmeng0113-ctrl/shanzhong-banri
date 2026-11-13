// 按真实画布坐标控制收线，检查量条相对人物、缩放适配和钓鱼结果。
// 三个尺寸依次运行；场景由测试前置进入，玩法使用鼠标或触摸。
const path=require('path'),fs=require('fs'),assert=require('assert/strict');
const {chromium}=require(require.resolve('playwright',{paths:[path.join(__dirname,'../../test')]}));
const base=process.argv[2]||'http://127.0.0.1:18942/',out=path.join(__dirname,'../../shots');
const prefix='fishing-p2-'+Date.now()+'-',reportPath=path.join(out,prefix+'report.json');
fs.mkdirSync(out,{recursive:true});console.log('REPORT',reportPath);
(async()=>{
 const browser=await chromium.launch(),report={ok:false,cases:{}};let page,context,name;
 try{
  for(const [label,width,height] of [['desktop',1280,800],['mobile390',390,844],['mobile375',375,667]]){
   name=label;const mobile=width<500,errors=[],R=report.cases[name]={ok:false,errors};
   context=await browser.newContext({viewport:{width,height},isMobile:mobile,hasTouch:mobile});
   page=await context.newPage();page.on('console',m=>{if(m.type()==='error')errors.push(m.text())});page.on('pageerror',e=>errors.push(String(e)));
   const click=async selector=>{const el=page.locator(selector).first();if(mobile)await el.tap();else await el.click()};
   await page.goto(base+'?dev&reset&days=1&date=2026-11-12&hour=10');await page.waitForFunction(()=>window.__booted);
   await page.fill('#nick','山中客');await click('#enter');if(await page.locator('#lookPicker').isVisible()){await click('[data-look-id="m_short"]');await click('#lookConfirm')}
   await page.waitForFunction(()=>window.__world&&__world.hero);if(await page.locator('#tripSkip').isVisible())await click('#tripSkip');if(await page.locator('#coachOk').isVisible())await click('#coachOk');
   await page.evaluate(()=>Game.startMinigame('fishing'));await page.waitForFunction(()=>window.__fishing&&Game.mg==='fishing'&&__fishing.state==='idle');
   await click('#mgBtnRow button[data-id="cast"]');await page.waitForFunction(()=>__fishing.state==='bite',null,{timeout:10000});await click('#mgBtnRow button[data-id="hook"]');
   await page.waitForFunction(()=>__fishing.state==='reel');
   const geometry=await page.evaluate(()=>{
    const f=__fishing,cam=f.cameras.main,c=document.querySelector('#game canvas').getBoundingClientRect();
    const hero={x:c.left+(f.hero.x-cam.worldView.x)*cam.zoom*c.width/cam.width,y:c.top+(f.hero.y-cam.worldView.y)*cam.zoom*c.height/cam.height};
    const box=e=>{const r=e.getBoundingClientRect();return{x:r.x,y:r.y,w:r.width,h:r.height,right:r.right,bottom:r.bottom}};
    return {hero,bar:box(f.bar),progress:box(f.prog),label:document.getElementById('reelLabel')?.innerText,rule:document.getElementById('mgInfo')?.innerText};
   });R.geometry=geometry;
   assert.ok(geometry.bar.w>0&&geometry.bar.h>0,'拉力条应显示');
   assert.ok(geometry.bar.x>=0&&geometry.bar.y>=0&&geometry.bar.right<=width&&geometry.bar.bottom<=height,'拉力条不得超出视口');
   assert.ok(geometry.progress.x>=0&&geometry.progress.y>=0&&geometry.progress.right<=width&&geometry.progress.bottom<=height,'进度条不得超出视口');
   assert.ok(Math.abs((geometry.bar.x+geometry.bar.w/2)-geometry.hero.x)<150,'拉力条应紧邻人物');
   assert.match(geometry.label||'',/绿框|拉力|鱼/,'量条旁应说明用途');
   assert.match(geometry.rule||'',/按住|松开/,'规则说明应保留按住和松开的操作');
   await page.screenshot({path:path.join(out,prefix+name+'-reel.png')});
   // 实际以画布按下/松开控制绿框；连续采样只决定何时按下，不直接修改游戏状态。
   const c=await page.locator('#game canvas').boundingBox(),x=c.x+20,y=c.y+c.height*.48;
   const cdp=mobile?await context.newCDPSession(page):null;let down=false;
   const press=async value=>{if(value===down)return;down=value;if(mobile)await cdp.send('Input.dispatchTouchEvent',{type:value?'touchStart':'touchEnd',touchPoints:value?[{id:1,x,y}]:[]});else if(value){await page.mouse.move(x,y);await page.mouse.down()}else await page.mouse.up()};
   for(let i=0;i<300;i++){
    const s=await page.evaluate(()=>({state:__fishing.state,fish:__fishing.fishPos?.y,zone:__fishing.zone?.y,zoneH:__fishing.zone?.h}));
    if(s.state!=='reel')break;
    if(s.fish>s.zone+s.zoneH*.58)await press(true);else if(s.fish<s.zone+s.zoneH*.42)await press(false);
    await page.waitForTimeout(50);
   }
   await press(false);if(cdp)await cdp.detach();
   R.result=await page.evaluate(()=>({state:__fishing.state,catch:__fishing.lastCatch||null,visible:!document.getElementById('result').classList.contains('hidden'),text:document.getElementById('resWhy').innerText,book:Store.get('fishbook',{})}));
   assert.equal(R.result.state,'done','真实按住/松开应钓到至少一条鱼');assert.ok(R.result.catch&&R.result.visible,'成功应记录鱼并显示结果');
   assert.match(R.result.text,/放回|钓/);assert.deepEqual(errors,[]);await page.screenshot({path:path.join(out,prefix+name+'-caught.png')});
   await click('#resClose');await page.screenshot({path:path.join(out,prefix+name+'-caught-closed.png')});
   await click('#mgBtnRow button[data-id="again"]');
   await page.waitForFunction(()=>__fishing.state==='idle');
   R.again=await page.evaluate(()=>({info:document.getElementById('mgInfo').innerText,cast:!!document.querySelector('#mgBtnRow button[data-id="cast"]')}));
   assert.ok(R.again.cast,'再钓应回到可抛竿状态');assert.match(R.again.info,/起竿.*绿框/,'再钓应恢复操作规则');
   await page.screenshot({path:path.join(out,prefix+name+'-again.png')});assert.deepEqual(errors,[]);R.ok=true;
   await context.close();context=null;page=null;
  }
  report.ok=true;
 }catch(e){report.error=String(e&&e.stack||e);process.exitCode=1;if(page)await page.screenshot({path:path.join(out,prefix+name+'-failed.png')}).catch(()=>{})}
 finally{fs.writeFileSync(reportPath,JSON.stringify(report,null,2));if(context)await context.close();await browser.close();console.log(JSON.stringify({ok:report.ok,error:report.error,cases:report.cases},null,2))}
})().catch(e=>{console.error(e);process.exitCode=1});

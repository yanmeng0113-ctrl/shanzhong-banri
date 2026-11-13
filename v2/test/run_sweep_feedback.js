// 三尺寸顺序验证扫叶引导与真实拖动。场景入口为测试前置，拖扫使用鼠标或触摸。
const path=require('path'),fs=require('fs'),assert=require('assert/strict');
const {chromium}=require(require.resolve('playwright',{paths:[path.join(__dirname,'../../test')]}));
const base=process.argv[2]||'http://127.0.0.1:18942/',out=path.join(__dirname,'../../shots');
const prefix='sweep-feedback-'+Date.now()+'-',reportFile=path.join(out,prefix+'report.json');
fs.mkdirSync(out,{recursive:true});console.log('REPORT',reportFile);
const sleep=ms=>new Promise(resolve=>setTimeout(resolve,ms));
(async()=>{const browser=await chromium.launch(),report={ok:false,cases:{}};let context,page,name;
 try{
  for(const [n,width,height] of [['desktop',1280,800],['mobile390',390,844],['mobile375',375,667]]){
   name=n;const mobile=width<500;context=await browser.newContext({viewport:{width,height},isMobile:mobile,hasTouch:mobile});page=await context.newPage();
   const r=report.cases[name]={ok:false,errors:[]};page.on('console',m=>{if(m.type()==='error')r.errors.push(m.text())});page.on('pageerror',e=>r.errors.push(String(e)));
   const click=async selector=>{const el=page.locator(selector).first();if(mobile)await el.tap();else await el.click()};
   const shot=label=>page.screenshot({path:path.join(out,prefix+name+'-'+label+'.png')});
   await page.goto(base+'?dev&reset&days=1&date=2026-11-12&hour=10');await page.waitForFunction(()=>window.__booted);
   await page.locator('#nick').fill('山中客');await click('#enter');
   if(await page.locator('#lookPicker').isVisible()){await click('[data-look-id="m_short"]');await click('#lookConfirm')}
   await page.waitForFunction(()=>window.__world&&__world.hero);
   if(await page.locator('#tripSkip').isVisible())await click('#tripSkip');
   if(await page.locator('#coachOk').isVisible())await click('#coachOk');
   await page.evaluate(()=>Game.startMinigame('sweep'));
   await page.waitForFunction(()=>Game.mg==='sweep'&&window.__sweep);
   r.firstInfo=await page.locator('#mgInfo').innerText();assert.match(r.firstInfo,/按住扫帚拖过落叶/);assert.match(r.firstInfo,/还剩\s*16/);
   await shot('guide');
   await page.waitForFunction(()=>__sweep.drift.length>0,null,{timeout:8000});
   r.driftAlpha=await page.evaluate(()=>__sweep.drift[0].alpha);assert(r.driftAlpha<=.4);await shot('drift');
   await page.waitForFunction(()=>__sweep.leaves.every(l=>!l.falling),null,{timeout:12000});
   const toScreen=async(x,y)=>page.evaluate(([x,y])=>{const c=__sweep.cameras.main,b=document.querySelector('#game canvas').getBoundingClientRect();return {x:b.left+(x-c.worldView.x)*c.zoom,y:b.top+(y-c.worldView.y)*c.zoom}},[x,y]);
   const cdp=mobile?await context.newCDPSession(page):null;
   const drag=async(from,to,saveEffect)=>{
    if(mobile)await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{id:1,x:from.x,y:from.y}]});
    else{await page.mouse.move(from.x,from.y);await page.mouse.down()}
    for(let i=1;i<=10;i++){const p={x:from.x+(to.x-from.x)*i/10,y:from.y+(to.y-from.y)*i/10};
     if(mobile)await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{id:1,...p}]});else await page.mouse.move(p.x,p.y);
     await sleep(30);if(saveEffect&&i===5)await shot('moving');}
    await sleep(120);
    if(mobile)await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});else await page.mouse.up();
    await sleep(220);
   };
   for(let k=0;k<80;k++){
    const state=await page.evaluate(()=>({done:__sweep.done,pile:__sweep.pile,left:__sweep.leaves.filter(l=>!l.got&&!l.falling).map(l=>({x:l.x,y:l.y}))}));
    if(state.done||!state.left.length)break;
    const leaf=state.left[0],dx=state.pile.x-leaf.x,dy=state.pile.y-leaf.y,d=Math.hypot(dx,dy)||1;
    const x=Math.max(105,Math.min(325,leaf.x-dx/d*16)),y=Math.max(375,Math.min(525,leaf.y-dy/d*16));
    await drag(await toScreen(x,y),await toScreen(state.pile.x,state.pile.y),k===0);
   }
   await page.waitForFunction(()=>__sweep.done,null,{timeout:10000});await page.locator('#result').waitFor({state:'visible'});
   r.end=await page.evaluate(()=>({got:__sweep.got,total:__sweep.total,clean:Store.get('sweep_clean',0),seen:Store.get('sweep_guide_seen',false)}));
   assert.equal(r.end.got,16);assert.equal(r.end.total,16);assert.equal(r.end.clean,1);assert.equal(r.end.seen,true);await shot('complete');
   await click('#resClose');await click('#mgExit');await page.waitForFunction(()=>!Game.mg);
   await page.evaluate(()=>Game.startMinigame('sweep'));await page.waitForFunction(()=>Game.mg==='sweep'&&window.__sweep&&!__sweep.showGuide);
   r.repeatInfo=await page.locator('#mgInfo').innerText();assert.doesNotMatch(r.repeatInfo,/按住扫帚拖过落叶/);assert.match(r.repeatInfo,/还剩\s*16/);
   assert.deepEqual(r.errors,[]);r.ok=true;if(cdp)await cdp.detach();await context.close();context=null;page=null;
  }
  report.ok=true;
 }catch(error){report.error=String(error.stack||error);process.exitCode=1;if(page)await shotFailure(page,name)}
 finally{fs.writeFileSync(reportFile,JSON.stringify(report,null,2));if(context)await context.close();await browser.close();console.log(JSON.stringify({ok:report.ok,cases:report.cases,error:report.error}))}
})().catch(error=>{console.error(error);process.exitCode=1});
async function shotFailure(page,name){await page.screenshot({path:path.join(out,prefix+name+'-failure.png')}).catch(()=>{})}

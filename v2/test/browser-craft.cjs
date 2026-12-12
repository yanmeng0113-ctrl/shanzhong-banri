// Test-only inventory. Make a single sachet over six rotations by tapping its drawn position.
const assert=require('node:assert/strict');
const {chromium}=require('playwright');
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined});
 try{
  const p=await browser.newPage({viewport:{width:390,height:844},hasTouch:true,isMobile:true});
  const errors=[];p.on('pageerror',e=>errors.push(e.message));
  await p.goto(new URL('?dev&reset',process.argv[2]||'http://127.0.0.1:18956/').href);
  await p.fill('#nick','山客');await p.tap('#enter');await p.tap('[data-look-id=f_long]');
  await p.tap('#lookConfirm');await p.tap('#tripSkip');
  await p.evaluate(()=>{Game.coachDone();Store.set('inv',{herbs:{ai:4},goods:{}});Game.startMinigame('dan')});
  await p.tap('[data-k=sachet_ai]');await p.tap('#mgBtnRow [data-id=make]');
  for(const [width,height] of [[390,844],[320,568],[375,812],[844,390],[667,320],[360,900]]){
   await p.setViewportSize({width,height});
   await p.waitForFunction(()=>{
    const canvas=Game.game.canvas;
    return Math.abs(canvas.width-canvas.clientWidth)<2&&Math.abs(canvas.height-canvas.clientHeight)<2;
   },null,{timeout:3000});
   await p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r()))));
   const [x,y,count]=await p.evaluate(()=>{
    const scene=window.__dan,cam=scene.cameras.main,rect=scene.game.canvas.getBoundingClientRect();
    return [rect.left+(scene.sew.x-cam.worldView.left)*cam.zoom*rect.width/scene.scale.width,
            rect.top+(scene.sew.y-cam.worldView.top)*cam.zoom*rect.height/scene.scale.height,scene.n];
   });
   assert(x>18&&y>18&&x<width-18&&y<height-18,'sachet off screen at '+width);
   await p.touchscreen.tap(x,y);
   await p.waitForFunction(n=>window.__dan.n===n+1,count,{timeout:3500});
  }
  assert.deepEqual(await p.evaluate(()=>{const i=Store.get('inv');return [i.goods.sachet_ai,i.herbs.ai]}),[1,2]);
  await p.tap('#resClose');await p.waitForTimeout(1100);
  await p.tap('#mgExit');await p.waitForFunction(()=>Game.game.scene.isActive('World'));
  await p.evaluate(()=>Game.startMinigame('rain'));
  await p.waitForSelector('#mg[data-activity=rain]');
  assert.equal(await p.evaluate(()=>!!document.querySelector('#toast.on')?.textContent.includes('香囊')),false);
  assert.deepEqual(errors,[]);
  console.log('PASS sachet hit target after six viewport changes, inventory, scene cleanup');
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});

// node v2/test/browser-gestures.cjs http://127.0.0.1:18940/
// 使用 Chromium 多点触摸事件，在隔离的新存档中复现转屏、弹层和触摸中断。
const assert=require('node:assert/strict'),path=require('node:path');
const {chromium}=require(require.resolve('playwright',{paths:[__dirname,path.resolve(__dirname,'../../test')]}));
async function check(browser,base){
 const portrait={width:390,height:844};
 const ctx=await browser.newContext({viewport:portrait,isMobile:true,hasTouch:true});
 try{
  const errors=[],p=await ctx.newPage(),client=await ctx.newCDPSession(p);
  p.on('pageerror',e=>errors.push(e.message));
  const touch=(type,...positions)=>client.send('Input.dispatchTouchEvent',{type:'touch'+type,touchPoints:positions.map(([x,y],i)=>({x,y,id:i+1}))});
  const stopped=()=>p.evaluate(()=>{const w=__world;return !w.joy&&!w.target&&!w.hero.body.velocity.length()&&document.getElementById('joy').classList.contains('hidden')});
  await p.goto(base);
  await p.waitForFunction(()=>window.__booted&&!window.__assetErrors.length);
  await p.fill('#nick','观山客');await p.click('#enter');
  await p.click('[data-look-id="f_long"]');await p.click('#lookConfirm');await p.click('#tripSkip');
  await p.waitForFunction(()=>window.__world?.hero);
  await p.evaluate(()=>Game.coachDone());
  const hold=async()=>{
   await touch('Start',[110,510]);await touch('Move',[110,430]);
   await p.waitForFunction(()=>__world.joy?.on&&__world.hero.body.velocity.y<0);
  };
  await hold();await touch('Cancel');
  assert.ok(await stopped(),'触控被系统取消后摇杆仍在移动');
  await hold();await p.setViewportSize({width:844,height:390});
  await p.waitForFunction(()=>__world.scale.width>__world.scale.height);
  assert.ok(await stopped(),'横屏复用了竖屏下的摇杆');
  await touch('End');await p.setViewportSize(portrait);
  await p.waitForFunction(()=>__world.scale.width<__world.scale.height);
  await touch('Start',[130,470]);await p.evaluate(()=>Game.requestExit());await touch('End');
  await p.evaluate(()=>Game.cancelExit());
  assert.ok(await stopped(),'弹窗下松手误触发点地寻路');
  await hold();await p.evaluate(()=>Game.requestExit());
  await p.waitForFunction(()=>!__world.joy);
  await p.evaluate(()=>Game.cancelExit());await touch('End');
  assert.ok(await stopped(),'关闭弹窗后残留摇杆');
  await p.click('#btnMap');await p.waitForFunction(()=>Game._mapOpen);
  const [x,y]=await p.evaluate(()=>{
   const r=Panorama.cv.getBoundingClientRect(),o=Panorama.origin();
   return [r.left+o.x+o.s*180,r.top+o.y+o.s*160];
  });
  const state=()=>p.evaluate(()=>[Panorama.selected.id,Panorama.pointers.size,Panorama.zoom,Panorama.ox,Panorama.oy]);
  await touch('Start',[x,y]);await p.evaluate(()=>window.dispatchEvent(new Event('blur')));await touch('End');
  assert.deepEqual(await state(),['foot',0,1,0,0],'失焦松手不应选中地点');
  await touch('Start',[x,y]);await touch('Move',[x+1,y+1]);await touch('End');
  assert.deepEqual(await state(),['court',0,1,0,0],'轻触不应同时拖动地图');
  await touch('Start',[x,y]);await touch('Move',[x+5,y+4]);
  await p.evaluate(()=>Panorama.cv.releasePointerCapture([...Panorama.pointers.keys()][0]));
  await touch('Move',[x+20,15]);await touch('End');
  assert.equal((await state())[1],0,'画布丢失捕获后残留指针');
  await touch('Start',[x,y]);await touch('Move',[x+15,y+12]);await touch('End');
  const [,count,zoom,ox,oy]=await state();
  assert.ok(!count&&zoom===1&&ox>10&&oy>10,'下一次单指平移被误判为缩放');
  await touch('Start',[x,y],[x+50,y]);await touch('Move',[x,y],[x+100,y]);await touch('End');
  assert.ok((await state())[2]>1,'双指缩放不可用');
  assert.deepEqual(errors,[]);
  console.log('PASS touch cancellation, rotation, exit, map focus, capture loss, pan and pinch');
 }finally{await ctx.close()}
}
(async()=>{
 const b=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined});
 try{await check(b,process.argv[2]||'http://127.0.0.1:18940/')}
 finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1});

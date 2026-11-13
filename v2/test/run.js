// v2 里程碑 1 自测：node run.js [baseURL]；PREFIX 控制截图前缀（默认 v2m1-）
const {chromium}=require('/workspace/healing-temple/test/node_modules/playwright');
const BASE=process.argv[2]||'http://localhost:18940/';const PRE=process.env.PREFIX||'v2m1-';const OUT='/workspace/healing-temple/shots/';
const FULL=!process.env.QUICK;
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
(async()=>{
 const b=await chromium.launch({args:['--autoplay-policy=no-user-gesture-required']});const report={};global.__rep=report;
 for(const [name,vp,mob] of [['mobile',{width:390,height:844},true],['desktop',{width:1280,height:800},false]]){
  const ctx=await b.newContext({viewport:vp,deviceScaleFactor:mob?3:1,isMobile:mob,hasTouch:mob});const pg=await ctx.newPage();
  const errs=[];pg.on('console',m=>{if(m.type()==='error')errs.push(m.text())});pg.on('pageerror',e=>errs.push(String(e)));
  const R=report[name]={};const shot=n=>pg.screenshot({path:OUT+PRE+n+'-'+name+'.png'});
  const click=async sel=>{const l=pg.locator(sel);if(mob)await l.tap({force:true});else await l.click({force:true})};
  await pg.goto(BASE+'?dev&days=30&reset');await pg.waitForFunction(()=>window.__booted);
  R.audioCtxBeforeTap=await pg.evaluate(()=>!!Sfx.ctx());
  await shot('login');
  await pg.fill('#nick','山中客');await click('#enter');
  await pg.waitForFunction(()=>window.__world&&window.__world.hero);await sleep(1300);
  R.audioAfterTap=await pg.evaluate(()=>Sfx.ctx()&&Sfx.ctx().state);
  R.toast=await pg.evaluate(()=>document.getElementById('toast').innerText);
  await shot('robe-unlock');
  await sleep(3500);
  await click('#btnBag');await sleep(300);
  R.robeRows=await pg.evaluate(()=>[...document.querySelectorAll('#robeList .sw')].map(e=>e.innerText.replace(/\s+/g,' ')));
  await click('.sw[data-id=bamboo]');await sleep(1600);R.robeCur=await pg.evaluate(()=>Robe.cur.id+'/'+Store.get('robe'));
  await shot('robe-panel');
  await click('#tab-fish ~ *').catch(()=>{});await click('.tabs button[data-tab=fish]');await sleep(200);await shot('bag-fish');
  await click('[data-close=bag]');
  // 跟随镜头 + 键盘/摇杆
  const cam0=await pg.evaluate(()=>({sy:__world.cameras.main.worldView.y,z:__world.cameras.main.zoom,vw:__world.cameras.main.worldView.width,vh:__world.cameras.main.worldView.height,y:__world.hero.y}));
  if(mob){const box=await pg.locator('#game canvas').boundingBox();const cx=box.x+box.width*0.5,cy=box.y+box.height*0.7;
    await pg.mouse.move(cx,cy);await pg.mouse.down();await pg.mouse.move(cx,cy-20,{steps:3});await pg.mouse.move(cx,cy-60,{steps:5});await sleep(4500);R.joyVisible=await pg.evaluate(()=>!document.getElementById('joy').classList.contains('hidden'));await pg.mouse.up()}
  else{await pg.keyboard.down('ArrowUp');await sleep(4500);await pg.keyboard.up('ArrowUp')}
  const cam1=await pg.evaluate(()=>({sy:__world.cameras.main.worldView.y,y:__world.hero.y,anim:__world.hero.anims.currentAnim.key}));
  R.camera={before:cam0,after:cam1};
  R.canvas=await pg.evaluate(()=>{const c=document.querySelector('#game canvas').getBoundingClientRect();const v=__world.cameras.main.worldView;return{css:[Math.round(c.width),Math.round(c.height)],view:[Math.round(v.width),Math.round(v.height)],mapInsideView:v.width<=480&&v.height<=856}});
  await shot('outer');
  // 点地移动
  const box=await pg.locator('#game canvas').boundingBox();
  await pg.evaluate(()=>{__world.hero.body.reset(240,450);__world.target=null});await sleep(300);
  const tp=await pg.evaluate(()=>{const c=__world.cameras.main;const p=c.getWorldPoint?null:null;return {x:(300-c.worldView.x)*c.zoom,y:(420-c.worldView.y)*c.zoom}});
  if(mob)await pg.touchscreen.tap(box.x+tp.x,box.y+tp.y);else await pg.mouse.click(box.x+tp.x,box.y+tp.y);
  await sleep(1500);R.tapMove=await pg.evaluate(()=>({x:Math.round(__world.hero.x),y:Math.round(__world.hero.y)}));
  // 进山门
  await pg.evaluate(()=>{__world.hero.body.reset(186,268);__world.target=null;__world.face='up'});
  await pg.keyboard.down('ArrowUp');await sleep(500);await pg.keyboard.up('ArrowUp');
  R.gateAct=await pg.evaluate(()=>document.getElementById('act').innerText);
  await shot('gate');
  await click('#act');await sleep(1400);
  R.map=await pg.evaluate(()=>__world.mapId);
  await shot('court');
  // 钓鱼
  await pg.evaluate(()=>{__world.hero.body.reset(118,640);__world.target=null});await sleep(400);
  R.pondAct=await pg.evaluate(()=>document.getElementById('act').innerText);
  await click('#act');await sleep(800);R.afterPond=await pg.evaluate(()=>({mg:Game.mg,f:!!window.__fishing,st:window.__fishing&&__fishing.state,hot:__world.hot&&__world.hot.id,x:__world.hero.x,y:__world.hero.y}));await pg.waitForFunction(()=>window.__fishing&&window.__fishing.state==='idle');await sleep(500);
  await click('#mgBtnRow button');
  await pg.waitForFunction(()=>__fishing.state==='bite',null,{timeout:9000});await shot('fish-bite');
  await click('#mgBtnRow button');
  await pg.evaluate(()=>{window.__bot=setInterval(()=>{const f=__fishing;if(f.state!=='reel')return;f.holding=f.fishPos.y>f.zone.y+f.zone.h*.5},30)});
  await sleep(1500);await shot('fish-reel');
  await pg.waitForFunction(()=>__fishing.state==='done'||__fishing.state==='idle',null,{timeout:30000});
  R.fish=await pg.evaluate(()=>({state:__fishing.state,last:__fishing.lastCatch,info:document.getElementById('mgInfo').innerText,book:Store.get('fishbook')}));
  await shot('fish-catch');
  await click('#mgExit');await sleep(500);
  // 敲木鱼
  await pg.evaluate(()=>{__world.hero.body.reset(240,286);__world.target=null});await sleep(400);
  R.hallAct=await pg.evaluate(()=>document.getElementById('act').innerText);
  await click('#act');await pg.waitForFunction(()=>window.__muyu&&window.__muyu.man);await sleep(300);
  await click('#mgBtnRow button');
  // 自动敲：在拍点附近 ±30ms 敲击，偶尔故意漏一拍
  await pg.evaluate(()=>{let n=0;window.__mbot=setInterval(()=>{const m=__muyu;if(!m.running)return;const b=m.beatsNow();if(!b)return;b.beats.forEach((bt,j)=>{const k=b.i+':'+j;if(!m.hit.has(k)&&Math.abs(b.t-bt)<0.03){if((n++)%9!==8)m.strike()}})},8)});
  await sleep(4200);
  R.muyuMid=await pg.evaluate(()=>({seg:__muyu.chant.seg,t:__muyu.chant.time(),stats:{...__muyu.stats},on:document.querySelector('#subtitle span.on')?.innerText,done:document.querySelectorAll('#subtitle span.done').length,playing:!__muyu.chant.audio.paused}));
  await shot('muyu');
  if(FULL&&name==='desktop'){await pg.waitForFunction(()=>!__muyu.running&&__muyu.lastResult,null,{timeout:70000});R.muyuEnd=await pg.evaluate(()=>({res:__muyu.lastResult,info:document.getElementById('mgInfo').innerText}));await shot('muyu-result')}
  await click('#mgExit');await sleep(500);
  // 静音 / 退出
  await click('#btnMute');R.mute=await pg.evaluate(()=>({muted:Sfx.muted,label:document.getElementById('btnMute').innerText,stored:Store.get('mute')}));
  await click('#btnMute');
  await click('#btnExit');await sleep(300);R.exit=await pg.evaluate(()=>({login:!document.getElementById('login').classList.contains('hidden'),ctx:Sfx.ctx().state}));
  R.footer=await pg.evaluate(()=>{const f=document.getElementById('disclaimer').getBoundingClientRect();return{text:document.getElementById('disclaimer').innerText,top:Math.round(f.top),h:Math.round(f.height)}});
  // 合并解锁再验：days=8 首次进入 → 一次提示含 灰蓝、茶褐
  await pg.goto(BASE+'?dev&days=8&reset');await pg.waitForFunction(()=>window.__booted);await pg.fill('#nick','测试');await click('#enter');await pg.waitForFunction(()=>window.__world&&window.__world.hero);await sleep(1000);
  R.toast8=await pg.evaluate(()=>document.getElementById('toast').innerText);
  R.errs=errs;await ctx.close();
 }
 await b.close();console.log(JSON.stringify(report,null,1));
})().catch(e=>{console.error(e);console.log(JSON.stringify(global.__rep,null,1));process.exit(1)});

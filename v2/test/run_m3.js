// v2 里程碑 3 自测：node run_m3.js [baseURL]；PREFIX 控制截图前缀（默认 v2m3-）；QUICKSIT=1 跳过 62 秒等待（仅冒烟）
const {chromium}=require('/workspace/healing-temple/test/node_modules/playwright');const {execSync}=require('child_process');
const BASE=process.argv[2]||'http://localhost:18940/';const PRE=process.env.PREFIX||'v2m3-';const OUT='/workspace/healing-temple/shots/';const QS=!!process.env.QUICKSIT;
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const bands=f=>JSON.parse(execSync(`python3 -c "
from PIL import Image;import json
im=Image.open('${f}').convert('L');W,H=im.size
def row(y):
  px=[im.getpixel((x,y)) for x in range(0,W,max(1,W//60))];return round(sum(px)/len(px),1),round(sum(p<14 for p in px)/len(px),2)
print(json.dumps({'top':row(int(H*.09)),'upper':row(int(H*.16)),'lower':row(int(H*.80)),'bottom':row(int(H*.88))}))"`).toString());
(async()=>{
 const b=await chromium.launch({args:['--autoplay-policy=no-user-gesture-required']});const report={};global.__rep=report;
 for(const [name,vp,mob] of [['mobile',{width:390,height:844},true],['desktop',{width:1280,height:800},false]]){
  const ctx=await b.newContext({viewport:vp,deviceScaleFactor:mob?3:1,isMobile:mob,hasTouch:mob});const pg=await ctx.newPage();ctx.setDefaultTimeout(25000);
  const errs=[];pg.on('console',m=>{if(m.type()==='error')errs.push(m.text())});pg.on('pageerror',e=>errs.push(String(e)));
  const R=report[name]={};global.__R=R;const fn=n=>OUT+PRE+n+'-'+name+'.png';const shot=n=>pg.screenshot({path:fn(n)});
  const click=async sel=>{const l=pg.locator(sel).first();if(mob)await l.tap({force:true});else await l.click({force:true})};
  const btn=id=>click('#mgBtnRow button[data-id="'+id+'"]');
  const tp=(x,y,face)=>pg.evaluate(([x,y,face])=>{__world.hero.body.reset(x,y);__world.target=null;if(face)__world.face=face},[x,y,face]);
  const act=()=>pg.evaluate(()=>{const a=document.getElementById('act');return a.classList.contains('hidden')?null:a.innerText});
  const toasts=[];await pg.exposeFunction('__toastLog',t=>toasts.push(t));
  await pg.goto(BASE+'?dev&date=2026-11-13&hour=8&reset&fastsit');await pg.waitForFunction(()=>window.__booted);
  await pg.evaluate(()=>{const o=Game.ui.toast;Game.ui.toast=(h,ms)=>{window.__toastLog(h.replace(/<[^>]+>/g,' '));return o(h,ms)};window.__bowl=0;const ob=Sfx.bowl;Sfx.bowl=(...a)=>{window.__bowl++;return ob(...a)}});
  await pg.fill('#nick','山中客');await click('#enter');await pg.waitForFunction(()=>window.__world&&window.__world.hero);await sleep(900);
  R.tasks=await pg.evaluate(()=>Tasks.list().map(t=>t.id));
  // A) 庭院单片落叶（银杏树下）
  await pg.evaluate(()=>__world.scene.restart({map:'court'}));await pg.waitForFunction(()=>__world.mapId==='court'&&__world.hero);await tp(110,330);await sleep(5000);R.courtFalling=await pg.evaluate(()=>__world.falling.map(l=>({k:l.texture.key,a:Math.round(l.angle)})));await shot('court-leaffall');
  // B) 木鱼：鱼形精灵 + 木槌敲击动画
  await pg.evaluate(()=>Game.startMinigame('muyu'));await pg.waitForFunction(()=>window.__muyu&&__muyu.mallet);await sleep(900);
  R.muyuTex=await pg.evaluate(()=>({muyu:__muyu.muyu.texture.key+' '+__muyu.muyu.width+'x'+__muyu.muyu.height,mallet:__muyu.mallet.texture.key+' '+__muyu.mallet.width+'x'+__muyu.mallet.height,idle:Math.round(__muyu.mallet.angle)}));
  await shot('muyu-idle');
  R.muyuAnim=await pg.evaluate(()=>new Promise(res=>{const m=__muyu,a=[],s=[];m.strike();const t0=performance.now();(function f(){a.push(Math.round(m.mallet.angle));s.push(+m.muyu.scaleY.toFixed(2));if(performance.now()-t0<500)requestAnimationFrame(f);else res({min:Math.min(...a),max:Math.max(...a),end:a[a.length-1],squashMin:Math.min(...s),frames:a.length})})()}));
  await pg.evaluate(()=>{__muyu.strike()});await sleep(45);await shot('muyu-strike');
  await click('#mgExit');await sleep(600);
  // C) 撞钟：手机无上下黑带
  await pg.evaluate(()=>Game.startMinigame('bell'));await sleep(1500);await shot('bell');R.bellBands=bands(fn('bell'));
  await click('#mgExit');await sleep(600);
  // D) 扫叶：单片叶子飘落后才能扫
  await pg.evaluate(()=>Game.startMinigame('sweep'));await pg.waitForFunction(()=>window.__sweep&&__sweep.leaves&&__sweep.leaves.length);await sleep(500);
  R.sweepFall0=await pg.evaluate(()=>({n:__sweep.leaves.length,falling:__sweep.leaves.filter(l=>l.falling).length,keys:[...new Set(__sweep.leaves.map(l=>l.texture.key))]}));await shot('sweep-falling');
  await pg.waitForFunction(()=>__sweep.leaves.every(l=>!l.falling),null,{timeout:8000});await sleep(300);
  R.sweepFall1=await pg.evaluate(()=>({falling:__sweep.leaves.filter(l=>l.falling).length,angles:[...new Set(__sweep.leaves.map(l=>Math.round(l.angle/30)))].length}));await shot('sweep-landed');
  await click('#mgExit');await sleep(600);
  // E) 抄经：楷体子集字体
  await pg.evaluate(()=>Game.startMinigame('copy'));await pg.waitForFunction(()=>window.__copy&&__copy.line);await sleep(900);
  R.copyFont=await pg.evaluate(async()=>{await document.fonts.ready;const t=document.querySelector('.tile'),c=document.querySelector('#copyPaper .cell b')||t;
   const ff=[...document.fonts].filter(f=>f.family.includes('WenKai')).map(f=>f.family+':'+f.status);
   return{faces:ff,check:document.fonts.check('20px "LXGW WenKai Sub"',__copy.line.text),tile:getComputedStyle(t).fontFamily,cell:getComputedStyle(c).fontFamily}});
  await shot('copy-kai');await click('#mgExit');await sleep(600);
  // F) 东院：层次与新入口
  await pg.evaluate(()=>__world.scene.restart({map:'east'}));await pg.waitForFunction(()=>__world.mapId==='east'&&__world.hero);await sleep(900);
  R.eastDecor=await pg.evaluate(()=>{const k=__world.children.list.filter(o=>o.texture&&/^d_|^spr_fern/.test(o.texture.key));return{n:k.length,keys:[...new Set(k.map(o=>o.texture.key))].length,shadows:__world.children.list.filter(o=>o.type==='Ellipse').length}});
  await tp(250,330);await sleep(600);await shot('east-decor');await sleep(3000);R.eastFalling=await pg.evaluate(()=>__world.falling.length);
  // G) 禅堂
  await tp(402,384,'up');await sleep(500);R.zenAct=await act();await shot('east-zen-entry');await click('#act');
  await pg.waitForFunction(()=>window.__zen&&Game.mg==='zen'&&__zen.chant);await sleep(1200);
  R.zenReady=await pg.evaluate(()=>({lesson:__zen.lesson,sutra:__zen.sutra,info:document.getElementById('mgInfo').innerText,btns:[...document.querySelectorAll('#mgBtnRow button')].map(b=>b.innerText)}));await shot('zen-ready');
  await btn('sutra');await sleep(600);R.zenSutra2=await pg.evaluate(()=>({sutra:__zen.sutra,info:document.getElementById('mgInfo').innerText}));
  await btn('sutra');await sleep(600);R.zenSutra3=await pg.evaluate(()=>__zen.sutra);
  R.zenBreath0=await pg.evaluate(()=>__zen.breathOn);if(!R.zenBreath0)await btn('breath');await sleep(300);
  await btn('sit');await sleep(5200);
  R.zenSit=await pg.evaluate(()=>({state:__zen.state,elapsed:Math.round(__zen.elapsed),sitVis:__zen.sit.visible,sitFrame:__zen.sit.frame.name,ring:__zen.ring.visible,breathTxt:__zen.breathTxt.text,playing:!__zen.chant.audio.paused,src:__zen.chant.audio.src.split('/').slice(-2).join('/'),
   sub:document.getElementById('subtitle').innerText.slice(0,40),on:document.querySelectorAll('#subtitle span.on').length,done:document.querySelectorAll('#subtitle span.done').length,amb:Sfx.ambKind}));
  await shot('zen-sitting');
  await btn('breath');await sleep(500);R.zenBreathOff=await pg.evaluate(()=>({on:__zen.breathOn,ring:__zen.ring.visible,stored:Store.get('zen_breath')}));await btn('breath');
  if(!QS){await pg.waitForFunction(()=>__zen.elapsed>=61,null,{timeout:80000});await sleep(800)}
  R.zenTask=await pg.evaluate(()=>Tasks.list().find(t=>t.id==='zen'));await shot('zen-60s');
  await btn('rise');await sleep(900);R.zenEnd=await pg.evaluate(()=>({state:__zen.state,last:__zen.lastSession,info:document.getElementById('mgInfo').innerText,sitBy:Sit.by(),total:Sit.total()}));await shot('zen-done');
  await click('#mgExit');await sleep(700);
  // H) 竹林听雨
  await tp(259,622,'down');await sleep(500);R.rainAct=await act();await shot('east-bamboo-entry');await click('#act');
  await pg.waitForFunction(()=>window.__rain&&Game.mg==='rain');await sleep(1500);
  R.rainReady=await pg.evaluate(()=>({btns:[...document.querySelectorAll('#mgBtnRow button')].map(b=>b.innerText+(b.classList.contains('on')?'*':'')),drops:__rain.drops.length,leaves:__rain.leaves.length,amb:Sfx.ambKind}));
  await btn('m10');await sleep(200);R.rainM10=await pg.evaluate(()=>({mins:__rain.mins,stored:Store.get('rain_mins'),on:document.querySelector('#mgBtnRow button.on').innerText}));
  await btn('m5');await sleep(200);await shot('rain-ready');
  R.rainAnim=await pg.evaluate(()=>new Promise(r=>{const a=__rain.leaves.map(l=>l.angle);setTimeout(()=>r({leafMoved:__rain.leaves.filter((l,i)=>Math.abs(l.angle-a[i])>.3).length,ripples:__rain.ripples.length,splash:__rain.splash.length}),800)}));
  const bowl0=await pg.evaluate(()=>window.__bowl);
  await btn('start');await sleep(2500);await shot('rain-sitting');
  await pg.waitForFunction(()=>__rain.state==='done',null,{timeout:12000});await sleep(2200);
  R.rain5=await pg.evaluate(b0=>({last:__rain.lastSession,info:document.getElementById('mgInfo').innerText,bowls:window.__bowl-b0}),bowl0);
  R.rainToast=toasts.filter(t=>t.includes('雨'));await shot('rain-timeup');
  await btn('again');await sleep(400);await btn('m0');await sleep(200);await btn('start');
  if(!QS){await pg.waitForFunction(()=>__rain.elapsed>=61,null,{timeout:80000});await sleep(800)}else await sleep(3000);
  R.rainTask=await pg.evaluate(()=>Tasks.list().find(t=>t.id==='rain'));await shot('rain-unlimited');
  await btn('rise');await sleep(700);R.rainEnd=await pg.evaluate(()=>({last:__rain.lastSession,sitBy:Sit.by(),total:Sit.total()}));
  await click('#mgExit');await sleep(700);
  // I) 行囊 · 每日：累计静坐
  await click('#btnBag');await sleep(300);await click('.tabs button[data-tab=task]');await sleep(300);
  R.bag=await pg.evaluate(()=>({sit:document.getElementById('sitTotal').innerText,rows:[...document.querySelectorAll('#taskList .task')].map(e=>(e.classList.contains('done')?'[✓] ':'[ ] ')+e.innerText.replace(/\s+/g,' '))}));
  await shot('bag-sit');await click('[data-close=bag]');
  // J) 晚课默认往生咒；累计时长刷新后仍在
  await pg.goto(BASE+'?dev&date=2026-11-13&hour=20');await pg.waitForFunction(()=>window.__booted);await pg.fill('#nick','山中客');await click('#enter');await pg.waitForFunction(()=>window.__world&&window.__world.hero);await sleep(700);
  R.persistSit=await pg.evaluate(()=>Sit.total());
  await pg.evaluate(()=>Game.startMinigame('zen'));await pg.waitForFunction(()=>window.__zen&&__zen.chant);await sleep(1000);
  R.zenEvening=await pg.evaluate(()=>({lesson:__zen.lesson,sutra:__zen.sutra,sub:document.getElementById('subtitle').innerText.slice(0,30)}));await shot('zen-evening');
  await click('#mgExit');await sleep(500);
  await click('#btnMute');R.mute=await pg.evaluate(()=>Sfx.muted);await click('#btnMute');await click('#btnExit');await sleep(300);
  R.exit=await pg.evaluate(()=>!document.getElementById('login').classList.contains('hidden'));
  R.footer=await pg.evaluate(()=>document.getElementById('disclaimer').innerText);
  R.toasts=toasts;R.errs=errs;await ctx.close();
 }
 await b.close();console.log(JSON.stringify(report,null,1));
})().catch(e=>{console.error(e);console.log(JSON.stringify(global.__rep,null,1));process.exit(1)});

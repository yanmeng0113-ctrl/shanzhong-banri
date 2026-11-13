// v2 里程碑 2 自测：node run_m2.js [baseURL]；PREFIX 控制截图前缀（默认 v2m2-）
const {chromium}=require('/workspace/healing-temple/test/node_modules/playwright');
const BASE=process.argv[2]||'http://localhost:18940/';const PRE=process.env.PREFIX||'v2m2-';const OUT='/workspace/healing-temple/shots/';
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
(async()=>{
 const b=await chromium.launch({args:['--autoplay-policy=no-user-gesture-required']});const report={};global.__rep=report;
 for(const [name,vp,mob] of [['mobile',{width:390,height:844},true],['desktop',{width:1280,height:800},false]]){
  const ctx=await b.newContext({viewport:vp,deviceScaleFactor:mob?3:1,isMobile:mob,hasTouch:mob});const pg=await ctx.newPage();
  const errs=[];pg.on('console',m=>{if(m.type()==='error')errs.push(m.text())});pg.on('pageerror',e=>errs.push(String(e)));
  const R=report[name]={};global.__R=R;const shot=n=>pg.screenshot({path:OUT+PRE+n+'-'+name+'.png'});
  const click=async sel=>{const l=pg.locator(sel).first();if(mob)await l.tap({force:true});else await l.click({force:true})};
  const tp=(x,y,face)=>pg.evaluate(([x,y,face])=>{__world.hero.body.reset(x,y);__world.target=null;if(face)__world.face=face},[x,y,face]);
  const act=()=>pg.evaluate(()=>document.getElementById('act').innerText);
  const toMap=async m=>{await pg.evaluate(m=>__world.scene.restart({map:m}),m);await pg.waitForFunction(m=>__world.mapId===m&&__world.hero,m);await sleep(700)};
  const toasts=[];await pg.exposeFunction('__tlog',t=>toasts.push(t));
  await pg.goto(BASE+'?dev&days=30&reset');await pg.waitForFunction(()=>window.__booted);
  await pg.evaluate(()=>{const t=document.getElementById('toast');new MutationObserver(()=>{const s=t.innerText.trim();if(s)window.__tlog((t.querySelector('img[src*="assets/fish/"]')?'[img] ':'')+s)}).observe(t,{childList:true,subtree:true,characterData:true})});
  R.audioBeforeTap=await pg.evaluate(()=>!!Sfx.ctx());
  await pg.fill('#nick','山中客');await click('#enter');await pg.waitForFunction(()=>window.__world&&window.__world.hero);await sleep(4500);
  R.tasks0=await pg.evaluate(()=>({date:Tasks.state().date,list:Tasks.list().map(t=>t.id+':'+t.name+':'+t.done)}));
  // 1) HUD 标签底板
  R.who=await pg.evaluate(()=>{const e=document.getElementById('who'),cs=getComputedStyle(e),r=e.getBoundingClientRect();return{text:e.innerText,bg:cs.backgroundColor,pad:cs.padding,radius:cs.borderRadius,w:Math.round(r.width),h:Math.round(r.height)}});
  await shot('hud-outer');
  // 2) 袍色：换色后非掩码像素不变（浏览器内复验）
  R.robeCheck=await pg.evaluate(()=>{const rt=Robe.RobeTex._shared.hero;const a=new Uint8ClampedArray(rt.orig.data);const inMask=new Set(rt.idx);
    const res={};for(const t of Robe.TIERS){rt.apply(t,t,1);const d=rt.tex.context.getImageData(0,0,rt.w,rt.h).data;let non=0,mask=0;for(let i=0;i<d.length;i+=4){const diff=d[i]!==a[i]||d[i+1]!==a[i+1]||d[i+2]!==a[i+2]||d[i+3]!==a[i+3];if(diff){if(inMask.has(i))mask++;else non++}}res[t.id]={changedNonMask:non,changedMask:mask}}
    rt.apply(Robe.cur,Robe.cur,1);return{maskPx:rt.idx.length,res}});
  // 3) NPC：知了（外院）
  await tp(312,456,'up');await sleep(500);R.zhiliaoAct=await act();await shot('npc-near');
  await click('#act');await sleep(400);R.dlgTyping=await pg.evaluate(()=>({open:Dialog.open,typing:Dialog.typing,partial:document.getElementById('dlgText').innerText,full:Dialog.lines[0]}));
  await shot('dialog-typing');
  const talkAll=async()=>{let n=0;const seen=[];while(await pg.evaluate(()=>Dialog.open)&&n<12){await sleep(1800);seen.push(await pg.evaluate(()=>document.getElementById('dlgText').innerText));await click('#dlg');n++;await sleep(150)}return seen};
  await sleep(1500);await shot('dialog-zhiliao');R.zhiliao=await talkAll();
  // 4) 进庭院 → 阿墨
  R.afterTalk=await pg.evaluate(()=>({open:Dialog.open,act:document.getElementById('act').className,hot:__world.hot&&__world.hot.id}));
  await tp(186,268,'up');await pg.keyboard.down('ArrowUp');await sleep(400);await pg.keyboard.up('ArrowUp');await sleep(200);R.atGate=await pg.evaluate(()=>({open:Dialog.open,act:document.getElementById('act').className,hot:__world.hot&&__world.hot.id,y:__world.hero.y,mg:Game.mg,bag:document.getElementById('bag').className}));await click('#act');await pg.waitForFunction(()=>__world.mapId==='court');await sleep(900);
  await tp(166,604,'up');await sleep(500);R.amoAct=await act();await click('#act');await sleep(1400);await shot('dialog-amo');R.amo=await talkAll();
  // 5) 扫落叶
  await tp(142,505,'up');await sleep(500);R.sweepAct=await act();await click('#act');await pg.waitForFunction(()=>window.__sweep&&__sweep.leaves&&Game.mg==='sweep');await sleep(800);
  await shot('sweep-start');
  const box=await pg.locator('#game canvas').boundingBox();
  const w2s=(x,y)=>pg.evaluate(([x,y])=>{const c=__sweep.cameras.main,v=c.worldView;return{x:(x-v.x)*c.zoom,y:(y-v.y)*c.zoom}},[x,y]);
  let iter=0,shotMid=false;
  while(iter<120&&!(await pg.evaluate(()=>__sweep.done))){iter++;
   const L=await pg.evaluate(()=>{const s=__sweep,p=s.pile;const l=s.leaves.filter(l=>!l.got).sort((a,b)=>Phaser.Math.Distance.Between(a.x,a.y,p.x,p.y)-Phaser.Math.Distance.Between(b.x,b.y,p.x,p.y))[0];return l?{x:l.x,y:l.y,px:p.x,py:p.y}:null});
   if(!L)break;const dx=L.px-L.x,dy=L.py-L.y,d=Math.hypot(dx,dy)||1,ux=dx/d,uy=dy/d;
   const s0=await w2s(L.x-ux*24,L.y-uy*24),s1=await w2s(L.x+ux*Math.min(d,40),L.y+uy*Math.min(d,40));
   await pg.mouse.move(box.x+s0.x,box.y+s0.y);await pg.mouse.down();await sleep(220);
   for(let q=1;q<=8;q++){await pg.mouse.move(box.x+s0.x+(s1.x-s0.x)*q/8,box.y+s0.y+(s1.y-s0.y)*q/8);await sleep(30)}await sleep(250);await pg.mouse.up();await sleep(80);
   if(!shotMid&&(await pg.evaluate(()=>__sweep.got))>=6){shotMid=true;await shot('sweep-mid')}}
  await sleep(900);R.sweep={iter,done:await pg.evaluate(()=>__sweep.done),got:await pg.evaluate(()=>__sweep.got+'/'+__sweep.total),info:await pg.evaluate(()=>document.getElementById('mgInfo').innerText),btn:await pg.evaluate(()=>document.getElementById('mgBtnRow').innerText)};
  await shot('sweep-done');await click('#mgExit');await sleep(600);
  // 6) 撞钟
  await tp(404,578,'up');await sleep(500);R.bellAct=await act();await click('#act');await pg.waitForFunction(()=>window.__bell&&Game.mg==='bell'&&__bell.state==='idle');await sleep(800);
  await shot('bell-start');
  const cbox=await pg.locator('#game canvas').boundingBox();const cx=cbox.x+cbox.width/2,cy=cbox.y+cbox.height*0.55;
  R.bellStrikes=[];
  for(const target of [0.8,0.3,0.97]){await pg.waitForFunction(()=>__bell.state==='idle',null,{timeout:8000});
   await pg.mouse.move(cx,cy);await pg.mouse.down();
   await pg.waitForFunction(t=>__bell.power>=t,target,{timeout:5000,polling:'raf'});
   await pg.mouse.up();await sleep(target===0.8?650:300);if(target===0.8)await shot('bell-ripple');await sleep(1200);
   R.bellStrikes.push(await pg.evaluate(()=>__bell.strikes[__bell.strikes.length-1]))}
  await sleep(800);R.bellEnd=await pg.evaluate(()=>({state:__bell.state,info:document.getElementById('mgInfo').innerText,btn:document.getElementById('mgBtnRow').innerText}));
  await shot('bell-done');await click('#mgBtnRow button');await sleep(300);await pg.mouse.move(cx,cy);await pg.mouse.down();await pg.waitForFunction(()=>__bell.power>=0.6,null,{polling:'raf'});await shot('bell-charge');await pg.mouse.up();await sleep(1500);
  await click('#mgExit');await sleep(600);
  // 7) 走到庭院东口 → 东院
  await tp(426,566,'right');await pg.keyboard.down('ArrowRight');await sleep(900);await pg.keyboard.up('ArrowRight');await sleep(300);
  R.eastWalk=await pg.evaluate(()=>({x:Math.round(__world.hero.x),y:Math.round(__world.hero.y),hot:__world.hot&&__world.hot.id}));R.eastAct=await act();
  await shot('court-east-gate');await click('#act');await pg.waitForFunction(()=>__world.mapId==='east');await sleep(1200);
  R.eastPlace=await pg.evaluate(()=>document.getElementById('who').innerText);await shot('east');
  // 老师父
  await tp(150,372,'up');await sleep(500);R.masterAct=await act();await click('#act');await sleep(1600);await shot('dialog-master');R.master=await talkAll();
  // 8) 抄经
  await tp(240,300,'up');await sleep(500);R.copyAct=await act();await click('#act');
  await pg.waitForFunction(()=>window.__copy&&__copy.line&&Game.mg==='copy');await sleep(700);await shot('copy-start');
  const line=await pg.evaluate(()=>__copy.line.text);R.copyLine=line;
  // 故意点一个错字
  const wrong=await pg.evaluate(()=>{const ch=[...__copy.line.text];const n=__copy.tiles.findIndex(t=>t.c!==ch[0]&&!ch.includes(t.c));return n});
  if(wrong>=0){await click('.tile[data-n="'+wrong+'"]');await sleep(150);R.copyWrong=await pg.evaluate(()=>({info:document.getElementById('mgInfo').innerText,k:__copy.k}));await shot('copy-wrong')}
  for(let k=0;k<[...line].length;k++){const n=await pg.evaluate(k=>{const ch=[...__copy.line.text][k];return __copy.tiles.findIndex((t,i)=>t.c===ch&&!document.querySelector('.tile[data-n="'+i+'"]').disabled)},k);
   await click('.tile[data-n="'+n+'"]');await sleep(260);if(k===1)await shot('copy-mid')}
  await sleep(700);R.copyEnd=await pg.evaluate(()=>({k:__copy.k,info:document.getElementById('mgInfo').innerText,fin:document.getElementById('copyPaper').classList.contains('fin'),btn:document.getElementById('mgBtnRow').innerText,copied:Store.get('copied')}));
  R.copyInSutra=await pg.evaluate(async()=>{const d=await (await fetch('data/copy_lines.json')).json();return{n:d.lines.length,source:d.source}});
  await shot('copy-done');
  await click('#mgBtnRow button');await sleep(500);R.copyNext=await pg.evaluate(()=>({line:__copy.line.text,fin:document.getElementById('copyPaper').classList.contains('fin')}));
  await click('#mgExit');await sleep(600);R.copyPaperRemoved=await pg.evaluate(()=>!document.getElementById('copyPaper'));
  // 9) 回庭院：钓鱼（新鱼图）+ 木鱼殿新美术
  await tp(48,500,'left');await pg.keyboard.down('ArrowLeft');await sleep(300);await pg.keyboard.up('ArrowLeft');R.westAct=await act();await click('#act');await pg.waitForFunction(()=>__world.mapId==='court');await sleep(900);
  await tp(118,640);await sleep(400);await click('#act');await pg.waitForFunction(()=>window.__fishing&&__fishing.state==='idle');await sleep(400);
  await click('#mgBtnRow button');await pg.waitForFunction(()=>__fishing.state==='bite',null,{timeout:9000});await click('#mgBtnRow button');
  await pg.evaluate(()=>{window.__bot=setInterval(()=>{const f=__fishing;if(f.state!=='reel')return;f.holding=f.fishPos.y>f.zone.y+f.zone.h*.5},30)});
  await pg.waitForFunction(()=>__fishing.state==='done'||__fishing.state==='idle',null,{timeout:30000});await sleep(500);
  R.fish=await pg.evaluate(()=>({state:__fishing.state,last:__fishing.lastCatch,toastImg:null}));await shot('fish-catch');
  await pg.evaluate(()=>clearInterval(window.__bot));await click('#mgExit');await sleep(600);
  await tp(240,286);await sleep(400);await click('#act');await pg.waitForFunction(()=>window.__muyu&&__muyu.man);await sleep(300);await click('#mgBtnRow button');
  await pg.evaluate(()=>{window.__mbot=setInterval(()=>{const m=__muyu;if(!m.running)return;const b=m.beatsNow();if(!b)return;b.beats.forEach((bt,j)=>{const k=b.i+':'+j;if(!m.hit.has(k)&&Math.abs(b.t-bt)<0.03)m.strike()})},8)});
  await sleep(4000);R.muyu=await pg.evaluate(()=>({stats:{...__muyu.stats},playing:!__muyu.chant.audio.paused,src:__muyu.chant.audio.src.split('/').slice(-2).join('/')}));await shot('muyu-hall');
  await pg.evaluate(()=>clearInterval(window.__mbot));await click('#mgExit');await sleep(600);
  // 10) 行囊：图鉴剪影 + 每日
  await click('#btnBag');await sleep(300);await click('.tabs button[data-tab=fish]');await sleep(300);
  R.book=await pg.evaluate(()=>[...document.querySelectorAll('#fishList .fishimg')].map(i=>i.getAttribute('src').split('/').pop()));await shot('bag-fishbook');
  await click('.tabs button[data-tab=task]');await sleep(300);R.taskTab=await pg.evaluate(()=>({sub:document.getElementById('taskSub').innerText,rows:[...document.querySelectorAll('#taskList .task')].map(e=>(e.classList.contains('done')?'[✓] ':'[ ] ')+e.innerText.replace(/\s+/g,' '))}));
  await shot('bag-daily');await click('[data-close=bag]');
  R.taskToasts=toasts.filter(t=>t.includes('今日小事'));R.fishToast=[...new Set(toasts.filter(t=>t.startsWith('[img]')))];
  R.tasksEnd=await pg.evaluate(()=>Tasks.list().map(t=>t.id+':'+t.done));
  R.persist=await pg.evaluate(()=>localStorage.getItem(Object.keys(localStorage).find(k=>k.includes('daily'))));
  // 11) 不同日期生成不同任务
  R.dateSeeds=await pg.evaluate(async()=>null);
  await pg.goto(BASE+'?dev&date=2026-11-12');await pg.waitForFunction(()=>window.__booted);R.d1112=await pg.evaluate(()=>Tasks.list().map(t=>t.id));
  await pg.goto(BASE+'?dev&date=2026-11-13');await pg.waitForFunction(()=>window.__booted);R.d1113=await pg.evaluate(()=>Tasks.list().map(t=>t.id));
  // 静音/退出仍可用
  await pg.goto(BASE);await pg.waitForFunction(()=>window.__booted);await pg.fill('#nick','山中客');await click('#enter');await pg.waitForFunction(()=>window.__world&&window.__world.hero);await sleep(800);
  await click('#btnMute');R.mute=await pg.evaluate(()=>Sfx.muted);await click('#btnMute');await click('#btnExit');await sleep(300);R.exit=await pg.evaluate(()=>!document.getElementById('login').classList.contains('hidden'));
  R.footer=await pg.evaluate(()=>document.getElementById('disclaimer').innerText);
  R.errs=errs;await ctx.close();
 }
 await b.close();console.log(JSON.stringify(report,null,1));
})().catch(e=>{console.error(e);console.log(JSON.stringify(global.__rep,null,1));process.exit(1)});

// v2 里程碑 4 自测：node run_m4.js [baseURL]；PREFIX 控制截图前缀（默认 v2m4-）
// 覆盖：A 修正（圆木鱼声波圈、打坐呼吸起伏、雨声与檐滴、东院经幢）+ B 道观（山脚岔路、道观、道长、每日一句、晨练、药圃跨日、丹房、赠礼、观星昼夜、听琴抄经、行囊道观页、任务池）
const {chromium}=require('/workspace/healing-temple/test/node_modules/playwright');
const BASE=process.argv[2]||'http://localhost:18940/';const PRE=process.env.PREFIX||'v2m4-';const OUT='/workspace/healing-temple/shots/';
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
(async()=>{
 const b=await chromium.launch({args:['--autoplay-policy=no-user-gesture-required']});const report={};global.__rep=report;
 for(const [name,vp,mob] of [['mobile',{width:390,height:844},true],['desktop',{width:1280,height:800},false]].concat(process.env.SHORT?[['short375x667',{width:375,height:667},true]]:[])){
  const ctx=await b.newContext({viewport:vp,deviceScaleFactor:mob?3:1,isMobile:mob,hasTouch:mob});const pg=await ctx.newPage();ctx.setDefaultTimeout(25000);
  const errs=[];pg.on('console',m=>{if(m.type()==='error')errs.push(m.text())});pg.on('pageerror',e=>errs.push(String(e)));
  const R=report[name]={};const shot=n=>pg.screenshot({path:OUT+PRE+n+'-'+name+'.png'});
  const click=async sel=>{const l=pg.locator(sel).first();if(mob)await l.tap({force:true});else await l.click({force:true})};
  const btn=id=>click('#mgBtnRow button[data-id="'+id+'"]');
  const tp=(x,y,face)=>pg.evaluate(([x,y,face])=>{__world.hero.body.reset(x,y);__world.target=null;if(face)__world.face=face},[x,y,face]);
  const act=()=>pg.evaluate(()=>{const a=document.getElementById('act');return a.classList.contains('hidden')?null:a.innerText});
  const dlg=async()=>{if(await pg.evaluate(()=>Dialog.open))await click('#dlg')};
  const info=()=>pg.evaluate(()=>document.getElementById('mgInfo').innerText);
  // 把某个场景里的世界坐标换算成屏幕坐标后真实点击
  const tapWorld=async(scene,x,y)=>{const p=await pg.evaluate(([s,x,y])=>{const c=Game.game.scene.getScene(s).cameras.main;const r=document.querySelector('#game canvas').getBoundingClientRect();return{x:r.left+(x-c.worldView.x)*c.zoom,y:r.top+(y-c.worldView.y)*c.zoom}},[scene,x,y]);
   if(mob)await pg.touchscreen.tap(p.x,p.y);else await pg.mouse.click(p.x,p.y);return p};
  const cdp=await ctx.newCDPSession(pg);
  const toasts=[];await pg.exposeFunction('__toastLog',t=>toasts.push(t));
  const login=async q=>{await pg.goto(BASE+q);await pg.waitForFunction(()=>window.__booted);
   await pg.evaluate(()=>{const o=Game.ui.toast;Game.ui.toast=(h,ms)=>{window.__toastLog(h.replace(/<[^>]+>/g,' '));return o(h,ms)}});
   await pg.fill('#nick','山中客');await click('#enter');await pg.waitForFunction(()=>window.__world&&window.__world.hero);await sleep(800)};
  const goMap=async(id)=>{await pg.waitForFunction(id=>__world.mapId===id&&__world.hero&&__world.scene.isActive(),id);await sleep(700)};
  const ensureTask=id=>pg.evaluate(id=>{const s=Tasks.state();if(!s.ids.includes(id)){s.ids[2]=id;Store.set('daily',s)}},id); // 仅测试：把要测的任务放进今日 3 件
  const task=id=>pg.evaluate(id=>{const t=Tasks.list().find(t=>t.id===id);return t?t.done:'not-in-today'},id);
  await login('?dev&date=2026-11-23&hour=8&reset&fastsit');
  R.tasksDay1=await pg.evaluate(()=>Tasks.list().map(t=>t.id+':'+t.name));
  R.pool=await pg.evaluate(()=>Tasks.POOL.length);
  // —— B1 山门外 → 山脚岔路口 ——
  await tp(235,846,'down');await sleep(400);R.outerBottom=await act();await click('#act');await goMap('foot');
  R.foot={place:await pg.evaluate(()=>document.getElementById('place').innerText),hero:await pg.evaluate(()=>[Math.round(__world.hero.x),Math.round(__world.hero.y)])};
  await tp(230,440);await sleep(500);await shot('foot');
  await tp(212,470);await sleep(300);R.foot.stele=await act();
  await tp(75,668);await sleep(300);R.foot.wildAct=await act();await click('#act');await sleep(400);R.foot.wild=await pg.evaluate(()=>Dao.inv().herbs);
  await click('#act');await sleep(300);R.foot.wild2=toasts[toasts.length-1];
  await tp(96,140,'up');await sleep(300);R.foot.leftAct=await act();
  await tp(420,150,'up');await sleep(300);R.foot.rightAct=await act();await click('#act');await goMap('dao');
  // —— B2 道观 ——
  await sleep(500);R.dao={place:await pg.evaluate(()=>document.getElementById('place').innerText),daoTask:await task('dao')};
  await tp(238,560,'up');await sleep(500);await shot('dao');
  await tp(290,300,'right');await sleep(300);R.dao.npcAct=await act();await click('#act');await sleep(1200);await shot('daozhang-dialog');
  const lines=[];for(let i=0;i<8&&await pg.evaluate(()=>Dialog.open);i++){lines.push(await pg.evaluate(()=>document.getElementById('dlgText').innerText));await dlg();await sleep(400);await dlg();await sleep(300)}
  R.dao.dialog=await pg.evaluate(()=>({name:document.getElementById('dlgName').innerText}));R.dao.lines=lines;
  // 每日一句
  await ensureTask('qian');await tp(236,262,'up');await sleep(300);R.qianAct=await act();await click('#act');await sleep(900);
  R.qian=await pg.evaluate(async()=>{const c=await (await fetch('texts/daodejing.simp.json')).json();const q=Store.get('qian');const ch=c.chapters[String(q.ch)]||c.chapters[q.ch];
   return{shown:!document.getElementById('qian').classList.contains('hidden'),text:document.getElementById('qianText').innerText.replace(/\s/g,''),ch:document.getElementById('qianCh').innerText,note:document.querySelector('#qian .qn').innerText,inChapter:!!ch&&ch.includes(q.text),font:getComputedStyle(document.getElementById('qianText')).fontFamily.split(',')[0]}});
  R.qian.task=await task('qian');await shot('qian');await click('#qianClose');await sleep(300);
  // 晨练
  await tp(212,452,'up');await sleep(300);R.taijiAct=await act();await click('#act');await pg.waitForFunction(()=>window.__taiji&&Game.mg==='taiji');await sleep(800);await shot('taiji-ready');
  await btn('go');const T=[];let wrongDone=false,midShot=false;
  for(let i=0;i<80;i++){const st=await pg.evaluate(()=>({s:__taiji.state,cur:__taiji.cur&&!__taiji.cur.done?__taiji.cur.d:null,i:__taiji.i}));if(st.s==='done')break;
   if(st.cur){ if(!wrongDone){wrongDone=true;const w={up:'down',down:'up',left:'right',right:'left'}[st.cur];if(mob)await click('.taiji-pad button[data-d="'+w+'"]');else await pg.keyboard.press({up:'ArrowUp',down:'ArrowDown',left:'ArrowLeft',right:'ArrowRight'}[w]);await sleep(150);R.taijiWrong=await info()}
    if(st.i===6){await sleep(2000);continue} // 故意漏掉第 7 拍
    if(mob){ if(st.i%2)await click('.taiji-pad button[data-d="'+st.cur+'"]');else{const vp=pg.viewportSize();const cx=vp.width/2,cy=vp.height/2-60;const d={up:[0,-90],down:[0,90],left:[-90,0],right:[90,0]}[st.cur];
      await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:cx,y:cy}]});for(let k=1;k<=4;k++){await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:cx+d[0]*k/4,y:cy+d[1]*k/4}]});await sleep(16)}
      await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});}}
    else await pg.keyboard.press({up:'ArrowUp',down:'ArrowDown',left:'ArrowLeft',right:'ArrowRight'}[st.cur]);
    await sleep(120);T.push(await pg.evaluate(()=>({how:__taiji.lastHow,cue:__taiji.cur.d,hero:__taiji.hero.frame.name,dao:__taiji.dao.frame.name,ok:__taiji.ok})));
    if(!midShot&&st.i>=2){midShot=true;await shot('taiji-move')}}
   await sleep(150)}
  await pg.waitForFunction(()=>__taiji.state==='done',null,{timeout:30000});await sleep(500);
  R.taiji={steps:T,ok:await pg.evaluate(()=>__taiji.ok),log:await pg.evaluate(()=>__taiji.log),info:await info(),task:await task('taiji')};await shot('taiji-done');
  await click('#mgExit');await sleep(600);
  // 药圃（第 1 天）
  await tp(128,470,'left');await sleep(300);R.herbAct=await act();await click('#act');await pg.waitForFunction(()=>window.__herb&&Game.mg==='herb');await sleep(900);
  R.herbStart={inv:await pg.evaluate(()=>Dao.inv().herbs),info:await info()};
  await click('#mgPick .pk[data-k="ju"]');await sleep(200);
  const bed0=await pg.evaluate(()=>{const b=MAPS.dao.plots[0];return[(b[0]+b[2])/2,(b[1]+b[3])/2]});await tapWorld('Herb',bed0[0],bed0[1]);await sleep(400);
  await click('#mgPick .pk[data-k="mint"]');await pg.evaluate(()=>{__herb.tapPlot(1)});await click('#mgPick .pk[data-k="jyh"]');await pg.evaluate(()=>{__herb.tapPlot(2)});
  await btn('water');await sleep(900);
  R.herbDay1={plots:await pg.evaluate(()=>Dao.plots().map(p=>p&&(p.herb+'@'+p.date+(p.water?'+水':'')+':'+Dao.plotStage(p)))),again:(await pg.evaluate(()=>{__herb.tapPlot(0);return document.getElementById('toast').innerText})),task:await task('herb')};
  await shot('herb-day1');await click('#mgExit');await sleep(700);
  R.worldPlots=await pg.evaluate(()=>__world.plotImgs.filter(i=>i.type==="Image").map(i=>i.texture.key).join(','));
  // 丹房
  await ensureTask('dan');await tp(78,346,'up');await sleep(300);R.danAct=await act();await click('#act');await pg.waitForFunction(()=>window.__dan&&Game.mg==='dan');await sleep(800);
  R.danPick=await pg.evaluate(()=>[...document.querySelectorAll('#mgPick .pk')].map(e=>e.innerText.replace(/\s+/g,' ')+(e.classList.contains('dis')?'(不够)':'')));
  await click('#mgPick .pk[data-k="sachet_mix"]');await sleep(200);await shot('dan-pick');await btn('make');await sleep(300);
  for(let i=0;i<6;i++){await tapWorld('Dan',160,195);await sleep(180);if(i===3)await shot('dan-work')}
  await sleep(500);R.dan={goods:await pg.evaluate(()=>Dao.inv().goods),herbs:await pg.evaluate(()=>Dao.inv().herbs),task:await task('dan')};await shot('dan-done');
  await sleep(2600);await click('#mgExit');await sleep(600);
  // 赠礼：送给知了（山门外）
  await ensureTask('gift');await pg.evaluate(()=>__world.scene.restart({map:'outer'}));await goMap('outer');
  await tp(312,446,'up');await sleep(300);R.giftAct=await act();await click('#act');await sleep(1000);
  const glines=[];for(let i=0;i<6&&await pg.evaluate(()=>Dialog.open);i++){glines.push(await pg.evaluate(()=>document.getElementById('dlgText').innerText));if(i===0)await shot('gift-dialog');await dlg();await sleep(350);await dlg();await sleep(250)}
  await sleep(600);R.gift={lines:glines,book:await pg.evaluate(()=>Dao.gifts()),goods:await pg.evaluate(()=>Dao.inv().goods),task:await task('gift'),toast:toasts.filter(t=>t.includes('赠礼'))};
  R.gift.state=await pg.evaluate(()=>({hero:[Math.round(__world.hero.x),Math.round(__world.hero.y)],hot:__world.hot&&__world.hot.id,dlg:Dialog.open,mg:Game.mg,blocked:Game.ui.blocked()}));
  await tp(312,446,'up');await sleep(400);await click('#act');await sleep(900);R.gift.second=await pg.evaluate(()=>document.getElementById('dlgText').innerText);
  for(let i=0;i<6&&await pg.evaluate(()=>Dialog.open);i++){await dlg();await sleep(300);await dlg();await sleep(200)}
  // 行囊 · 道观页
  await click('#btnBag');await sleep(300);await click('.tabs button[data-tab=dao]');await sleep(400);
  R.bag=await pg.evaluate(()=>document.getElementById('daoBox').innerText.replace(/\n+/g,' | ').slice(0,700));await shot('bag-dao');
  await click('.tabs button[data-tab=task]');await sleep(200);R.bagTasks=await pg.evaluate(()=>[...document.querySelectorAll('#taskList .task')].map(e=>(e.classList.contains('done')?'[✓] ':'[ ] ')+e.innerText));
  await click('[data-close=bag]');
  // —— 第 2 天（?date 模拟）+ 夜里 ——
  await login('?dev&date=2026-11-24&hour=21');
  await pg.evaluate(()=>__world.scene.restart({map:'dao'}));await goMap('dao');
  R.day2Plots=await pg.evaluate(()=>Dao.plots().map(p=>p&&(p.herb+':'+Dao.plotStage(p))));await tp(140,470);await sleep(500);await shot('dao-day2-ready');
  await ensureTask('herb');await pg.evaluate(()=>Game.startMinigame('herb'));await pg.waitForFunction(()=>window.__herb&&Game.mg==='herb');await sleep(800);
  const b0=await pg.evaluate(()=>Dao.inv().herbs);await tapWorld('Herb',bed0[0],bed0[1]);await sleep(500);
  R.harvest={before:b0,after:await pg.evaluate(()=>Dao.inv().herbs),plots:await pg.evaluate(()=>Dao.plots().map(p=>p&&(p.herb+':'+Dao.plotStage(p)))),task:await task('herb')};await shot('herb-harvest');
  await click('#mgExit');await sleep(600);
  // 观星（夜）
  await ensureTask('star');await tp(377,400,'up');await sleep(300);R.starAct=await act();await click('#act');await pg.waitForFunction(()=>window.__star&&Game.mg==='star'&&__star.S);await sleep(900);
  await shot('star-night');const nx=await pg.evaluate(()=>__star.nextXiu());const pts=await pg.evaluate(n=>__star.S[n].pts,nx);
  for(const [i,p] of pts.entries()){await tapWorld('Star',p[0],p[1]);await sleep(250);if(i===1)await shot('star-connecting')}
  await sleep(500);R.star={first:nx,nStars:pts.length,lit:await pg.evaluate(()=>Dao.lit()),info:await info(),task:await task('star'),toast:toasts.filter(t=>t.includes('点亮')).slice(-1)};await shot('star-lit');
  await click('#mgPick .pk[data-i="1"]');await sleep(400);R.star.group2=await info();R.star.labels=await pg.evaluate(()=>__star.labels.map(l=>l.text).join(''));await shot('star-north');
  await click('#mgExit');await sleep(600);
  // 听琴抄经
  await ensureTask('qin');await tp(376,598,'up');await sleep(300);R.qinAct=await act();await click('#act');await pg.waitForFunction(()=>window.__qin&&Game.mg==='qin'&&__qin.line);await sleep(900);await shot('qin-start');
  const q0=await pg.evaluate(()=>Sfx.qinN||0);const qline=await pg.evaluate(()=>__qin.line);
  for(let k=0;k<[...qline.text].length;k++){const n=await pg.evaluate(k=>{const ch=[...__qin.line.text][k];return __qin.tiles.findIndex((t,i)=>t.c===ch&&!document.querySelector('.tile[data-n="'+i+'"]').disabled)},k);await click('.tile[data-n="'+n+'"]');await sleep(260)}
  await sleep(800);R.qin={line:qline,src:await pg.evaluate(()=>document.querySelector('#copyPaper .src').innerText),notes:(await pg.evaluate(()=>Sfx.qinN||0))-q0,info:await info(),task:await task('qin'),
   verified:await pg.evaluate(async l=>{const c=await (await fetch('texts/daodejing.simp.json')).json();const t=(c.chapters[String(l.ch)]||'').replace(/[，。；：、！？「」『』\s]/g,'');return t.includes(l.text)},qline),
   font:await pg.evaluate(()=>getComputedStyle(document.querySelector('#copyPaper .cell b')).fontFamily.split(',')[0]),btns:await pg.evaluate(()=>[...document.querySelectorAll('#mgBtnRow button')].map(b=>b.innerText))};
  await shot('qin-done');const q1=await pg.evaluate(()=>Sfx.qinN);await btn('listen');await sleep(3200);R.qin.phrase=(await pg.evaluate(()=>Sfx.qinN))-q1;
  await btn('yunqiang');await sleep(400);R.qin.yunqiang=toasts[toasts.length-1];
  await click('#mgExit');await sleep(600);
  // 观星（白天）
  await login('?dev&date=2026-11-24&hour=10');await pg.evaluate(()=>Game.startMinigame('star'));await sleep(1500);R.starDay=await info();await shot('star-day');await click('#mgExit');await sleep(500);
  // —— A 修正 ——
  // 东院经幢
  await pg.evaluate(()=>__world.scene.restart({map:'east'}));await goMap('east');await tp(300,380);await sleep(600);
  R.eastProps=await pg.evaluate(()=>__world.children.list.filter(o=>o.texture&&/jingchuang|xianglu|lantern/.test(o.texture.key)).map(o=>o.texture.key+'@'+o.x+','+o.y));await shot('east-jingchuang');
  // 木鱼：圆形 + 声波圈
  await pg.evaluate(()=>Game.startMinigame('muyu'));await pg.waitForFunction(()=>window.__muyu&&__muyu.mallet);await sleep(900);
  R.muyu=await pg.evaluate(()=>({tex:__muyu.muyu.texture.key+' '+__muyu.muyu.width+'x'+__muyu.muyu.height}));
  await pg.evaluate(()=>__muyu.strike());await sleep(110);await shot('muyu-waves');
  R.muyu.after=await pg.evaluate(()=>({waveN:__muyu.waveN,ellipses:__muyu.children.list.filter(o=>o.type==='Ellipse'&&o.visible).length,sparks:__muyu.children.list.filter(o=>o.type==='Rectangle'&&o.fillColor&&(o.fillColor>0xe00000)).length}));
  await click('#mgExit');await sleep(600);
  // 禅堂呼吸起伏
  await pg.evaluate(()=>Game.startMinigame('zen'));await pg.waitForFunction(()=>window.__zen&&__zen.chant);await sleep(900);
  if(!(await pg.evaluate(()=>__zen.breathOn)))await btn('breath');await btn('sit');await sleep(600);
  R.zenBreath=await pg.evaluate(()=>new Promise(r=>{const s=[];const t0=performance.now();(function f(){s.push([+__zen.sit.scaleY.toFixed(3),+__zen.breathE.toFixed(2),__zen.ring.visible]);if(performance.now()-t0<5200)setTimeout(f,200);else r({minY:Math.min(...s.map(x=>x[0])),maxY:Math.max(...s.map(x=>x[0])),ring:s.every(x=>x[2]),sync:s.every(x=>Math.abs(x[0]-(1+x[1]*.04))<.004),n:s.length})})()}));
  await shot('zen-breath');await btn('rise');await sleep(500);await click('#mgExit');await sleep(600);
  // 竹林：雨声 + 檐滴 + 呼吸起伏
  await pg.evaluate(()=>Game.startMinigame('rain'));await pg.waitForFunction(()=>window.__rain&&Game.mg==='rain');await sleep(800);
  const d0=await pg.evaluate(()=>Sfx.dripN||0);await btn('m0');await btn('start');await sleep(400);
  R.rain=await pg.evaluate(()=>new Promise(r=>{const s=[];const t0=performance.now();(function f(){s.push(+__rain.hero.scaleY.toFixed(3));if(performance.now()-t0<5000)setTimeout(f,200);else r({amb:Sfx.ambKind,minY:Math.min(...s),maxY:Math.max(...s)})})()}));
  R.rain.drips=(await pg.evaluate(()=>Sfx.dripN||0))-d0;await shot('rain-breath');await btn('rise');await sleep(500);await click('#mgExit');await sleep(500);
  await click('#btnMute');R.mute=await pg.evaluate(()=>Sfx.muted);await click('#btnMute');
  R.footer=await pg.evaluate(()=>document.getElementById('disclaimer').innerText);
  await click('#btnExit');await sleep(300);R.exit=await pg.evaluate(()=>!document.getElementById('login').classList.contains('hidden'));
  R.toasts=toasts;R.errs=errs;await ctx.close();
 }
 await b.close();console.log(JSON.stringify(report,null,1));
})().catch(e=>{console.error(e);console.log(JSON.stringify(global.__rep,null,1));process.exit(1)});

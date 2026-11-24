// Zeno P1（Z5–Z8）+ 回归：结果反馈、道观入口、观星台白天、去掉「占位」；撞钟/静坐/八段锦/丹房/祈愿亭/今日一句/米白袍。
// node run_fix1112_p1.js [baseURL]
// 截图 shots/fix-1112-*-{desktop,short375x667,mobile}.png
const path=require('path');
const {chromium}=require(require.resolve('playwright',{paths:[path.join(__dirname,'../../test')]}));
const BASE=process.argv[2]||'http://localhost:18940/';
const PRE=(process.env.PREFIX||'fix-1112-')+Date.now()+'-';
const OUT=path.join(__dirname,'../../shots')+path.sep;
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const fs=require('fs');
fs.mkdirSync(OUT,{recursive:true});
const REPORT=path.join(OUT,PRE+'p1-report.json');
console.log('REPORT',REPORT);
const report={ok:false,contractVersion:'p1-prayer-entry-v3',okMeaning:'ok 表示新的按需加载功能契约，绝不表示原固定 800ms P1 通过；既有失败不被覆盖。',priorOriginalP1Ok:false,priorFailureReference:'candidate-map-fixture-1794913077057-1794913303363-p1-report.json',legacyProbeMeaning:'仅为本次迁移序列中的旧 800ms 时点样本及旧 reg 断言；新增等待会改变后续缓存/时序，不能重算历史原 P1。',legacyTimingOk:null,legacyOriginalAssertionOk:null,base:BASE,at:new Date().toISOString(),completedViewports:[],fixture:'隔离 dev 测试档；保留原场景/种子/活动操作。直接重启前仅用 Game.waitForAssets(mapAssets(map)) 准备该地图，单列资源与场景前置耗时；不预载活动或鱼纹理。reg 保留旧 800ms probe，新增首次调用起 10 秒的本次 create/active/当前实例与面板契约；Z8 zen 同样严格等待本次活动。面板就绪仅指当前活动入口标题/信息可见，不证明异步唱诵或文本已加载。原 Chromium autoplay 放宽参数仅用于功能回归，不证明首次点击音频限制、真机或听感。requestfailed 另列，功能通过不代表网络全净。'};
let activeBrowser=null,activeContext=null,activePage=null,activeResult=null;
const writeReport=()=>fs.writeFileSync(REPORT,JSON.stringify(report,null,2));
const refreshLegacySummary=()=>{for(const key of ['legacyTimingOk','legacyOriginalAssertionOk']){const values=(report.selectedViewports||[]).map(name=>report[name]?.[key]);report[key]=values.includes(false)?false:values.length&&values.every(v=>v===true)?true:null}};

(async()=>{
 try{
 const b=activeBrowser=await chromium.launch({args:['--autoplay-policy=no-user-gesture-required']});
 const vps=[
  ['desktop',{width:1280,height:800},false],
  ['short375x667',{width:375,height:667},true],
 ];
 if(process.env.MOBILE!=='0') vps.push(['mobile',{width:390,height:844},true]);
 if(process.env.VIEWPORT){
  const chosen=[...vps,['landscape1024x572',{width:1024,height:572},true]].filter(([name])=>name===process.env.VIEWPORT);
  if(!chosen.length)throw new Error('未知测试尺寸：'+process.env.VIEWPORT);
  vps.splice(0,vps.length,...chosen);
 }
 report.selectedViewports=vps.map(([name])=>name);

 for(const [name,vp,mob] of vps){
  report.current={viewport:name,stage:'context-create'};writeReport();
  const ctx=activeContext=await b.newContext({viewport:vp,deviceScaleFactor:mob?2:1,isMobile:mob,hasTouch:mob});
  const pg=activePage=await ctx.newPage();ctx.setDefaultTimeout(25000);
  const errs=[];
  const R=activeResult=report[name]={errs,mapFixtures:[],requestfailed:[],activityAttempts:{},activityTimeline:[],legacyTimingOk:null,legacyOriginalAssertionOk:null};
  pg.on('console',m=>{if(m.type()==='error')errs.push(`${m.text()} [${m.location().url||'unknown'}]`)});
  pg.on('pageerror',e=>errs.push(String(e)));
  pg.on('requestfailed',r=>R.requestfailed.push({url:r.url(),type:r.resourceType(),error:r.failure()?.errorText,at:new Date().toISOString()}));
  const stage=label=>{report.current.stage=label;writeReport()};
  // The old eager Boot made direct restart safe. With lazy maps, explicitly
  // establish only the target map contract before using the same test spawn.
  const restartWorld=async(map,spawn,readyTimeout=15000)=>{
   const fixture={stage:report.current.stage,map,spawn,resourceTimeoutMs:25000,readyTimeoutMs:readyTimeout,startedAtUtc:new Date().toISOString()};
   R.mapFixtures.push(fixture);writeReport();
   await pg.evaluate(map=>{
    if(Store.NS!=='yq2t_')throw Error('拒绝操作正式存档');
    const w=window.__world,files=mapAssets(map),record={map,status:'preparing-map',startedAt:performance.now(),files:files.map(f=>({key:f.key,cachedBefore:Game.game.textures.exists(f.key)}))};
    window.__p1MapFixture={world:w,oldHero:w.hero,record};
    if(!Game.assetsReady(files)){w.target=null;w._navProgress=null;w.hero.setVelocity(0,0)}
    Game.waitForAssets(files,()=>Game.started&&window.__world===w,()=>{record.status='map-ready';record.mapReadyAt=performance.now();record.mapReadyMs=record.mapReadyAt-record.startedAt;record.files.forEach(f=>f.cachedAfter=Game.game.textures.exists(f.key))},{world:w,cancel:()=>{record.status='cancelled'},fail:()=>{record.status='load-failed'}});
   },map);
   await pg.waitForFunction(()=>__p1MapFixture.record.status!=='preparing-map',null,{timeout:25000});
   Object.assign(fixture,await pg.evaluate(()=>__p1MapFixture.record));writeReport();
   if(fixture.status!=='map-ready')throw Error('地图 fixture 未完成：'+fixture.status);
   await pg.evaluate(({map,spawn})=>{
    const f=__p1MapFixture,w=f.world;f.record.restartAt=performance.now();
    w.events.once('ready',()=>{f.record.readyEventAt=performance.now();f.record.newHeroAtReadyEvent=w.hero!==f.oldHero});
    w.scene.restart({map,spawn});
   },{map,spawn});
   await pg.waitForFunction(map=>{const f=__p1MapFixture,w=window.__world,key=MAPS[map].key;return f.record.readyEventAt!==undefined&&w===f.world&&w.mapId===map&&w.hero!==f.oldHero&&w.scene.isActive()&&w.children.list.some(o=>o.type==='Image'&&o.x===0&&o.y===0&&o.texture?.key===key)},map,{timeout:readyTimeout});
   Object.assign(fixture,await pg.evaluate(()=>{const f=__p1MapFixture,w=window.__world;return{...f.record,status:'world-ready',worldReadyAt:performance.now(),restartReadyMs:performance.now()-f.record.restartAt,newHero:w.hero!==f.oldHero,active:w.scene.isActive(),backgrounds:w.children.list.filter(o=>o.type==='Image'&&o.x===0&&o.y===0).map(o=>o.texture.key)}}));writeReport();
  };
  const shot=async n=>{const p=OUT+PRE+n+'-'+name+'.png';await pg.screenshot({path:p,fullPage:false});return p};
  const click=async sel=>{const l=pg.locator(sel).first();await l.waitFor({state:'visible',timeout:8000});if(mob)await l.tap({force:true});else await l.click({force:true})};
  const visible=sel=>pg.locator(sel).first().isVisible().catch(()=>false);
  const closeRes=async()=>{
   if(await visible('#result:not(.hidden)')){await click('#resClose');await sleep(250)}
   await pg.evaluate(()=>{if(window.Game&&Game.ui&&Game.ui.closeResult)Game.ui.closeResult()});
  };
  const dismiss=async(keepDao)=>{
   await pg.evaluate(keep=>{
    const c=document.getElementById('coach');if(c&&!c.classList.contains('hidden')){const b=document.getElementById('coachOk');if(b)b.click()}
    Store.set('coach_done',1);
    if(!keep){const g=document.getElementById('daoGuide');if(g&&!g.classList.contains('hidden')){const s=document.getElementById('daoSkip');if(s)s.click()}Store.set('dao_guide',1)}
   },!!keepDao);
   await sleep(200);
  };
  const captureActivityEvidence=async()=>{
   const observation=await pg.evaluate(()=>({documentId:performance.timeOrigin,url:location.href,attempt:window.__p1ActivityAttempt?.record,events:window.__p1ActivityTimeline||[]}));
   if(observation.attempt)R.activityAttempts[observation.attempt.stage]=observation.attempt;
   const previous=R.activityTimeline.find(x=>x.documentId===observation.documentId);
   if(previous)previous.events=observation.events;else R.activityTimeline.push({documentId:observation.documentId,url:observation.url,events:observation.events});
   writeReport();return observation.attempt;
  };
  const startTrackedActivity=async id=>{
   await pg.evaluate(({id,stage})=>{
    const titles={bell:'钟亭 · 撞钟',zen:'禅堂 · 打坐听唱诵',taiji:'当院晨练 · 八段锦（简化）',dan:'丹房 · 煮茶缝香囊',qin:'青崖小观 · 祈愿亭'};
    const scene=Game.game.scene.getScene(Game.MG[id]),originalCreate=scene.create;
    const record={id,stage,expectedTitle:titles[id],budgetMs:10000,createCompleted:false,outcome:null};
    window.__p1ActivityAttempt={record};
    const log=(event,extra)=>__p1ActivityTimeline.push({event,extra,t:performance.now(),wall:Date.now()});
    const sample=()=>{const panel=document.getElementById('mg'),rect=panel?.getBoundingClientRect(),title=document.getElementById('mgTitle')?.innerText||'',info=document.getElementById('mgInfo')?.innerText||'';
     const state={elapsedMs:performance.now()-record.startedAt,mg:Game.mg,title,info,hasZhanwei:document.body.innerText.includes('占位'),createCompleted:record.createCompleted,sceneActive:scene.scene.isActive(),instanceCurrent:id==='qin'?Game.game.scene.getScene(Game.MG.qin)===scene&&!!panel?.querySelector('.paper-prayer'):window['__'+id]===scene,panelVisible:!!panel&&!panel.classList.contains('hidden')&&rect.width>0&&rect.height>0,contentLoadState:scene._dataLoadState||scene._chantLoadState||null};
     state.ready=state.createCompleted&&state.sceneActive&&state.instanceCurrent&&state.mg===id&&state.panelVisible&&title===record.expectedTitle&&!!info.trim();return state;
    };
    window.__p1ActivitySample=sample;
    const trackedCreate=function(...args){try{const value=Reflect.apply(originalCreate,this,args);record.createCompleted=true;record.createCompletedAt=performance.now();log('activity-create-completed',{id,stage});return value}catch(e){record.createError=String(e);record.outcome='create-error';throw e}finally{if(scene.create===trackedCreate)scene.create=originalCreate}};
    scene.create=trackedCreate;
    const observe=()=>{if(record.outcome)return;const state=sample(),elapsed=performance.now()-record.startedAt;if(elapsed>=10000){record.outcome='timeout';record.deadlineState=state;log('activity-deadline',{id,stage,state});return}if(state.ready){record.outcome='ready';record.readyElapsedMs=elapsed;record.readyState=state;log('activity-ready',{id,stage,elapsedMs:elapsed});return}requestAnimationFrame(observe)};
    record.startedAt=performance.now();record.startedWall=Date.now();requestAnimationFrame(observe);Game.startMinigame(id);
   },{id,stage:report.current.stage});
  };
  const awaitTrackedActivity=async()=>{
   const remaining=await pg.evaluate(()=>Math.max(1,10000-(performance.now()-__p1ActivityAttempt.record.startedAt)));
   try{await pg.waitForFunction(()=>{const r=__p1ActivityAttempt.record;if(r.outcome&&r.outcome!=='ready')throw Error('新活动契约失败：'+r.id+' '+r.outcome);return r.outcome==='ready'},null,{timeout:remaining})}finally{await captureActivityEvidence().catch(e=>{R.activityCaptureError=String(e)})}
   const current=await pg.evaluate(()=>__p1ActivitySample());
   if(!current.ready)throw Error('活动入口已就绪后状态又发生变化');
   return current;
  };
  const login=async(q,keepDao)=>{
   if(await pg.evaluate(()=>!!window.__p1ActivityTimeline).catch(()=>false))await captureActivityEvidence();
   await pg.goto(BASE+q,{waitUntil:'domcontentloaded'});
   await pg.waitForFunction(()=>window.__booted,null,{timeout:20000});
   if(await pg.evaluate(()=>Store.NS)!=='yq2t_')throw Error('拒绝操作正式存档');
   await pg.evaluate(()=>{
    window.__p1ActivityTimeline=[];const log=(event,extra)=>__p1ActivityTimeline.push({event,extra,t:performance.now(),wall:Date.now()});
    for(const name of ['waitForAssets','cancelAssetWait','startMinigame']){const original=Game[name];Game[name]=function(...args){const enteredAt=performance.now(),enteredWall=Date.now();log(name,{enteredAt,enteredWall,args:name==='waitForAssets'?args[0].map(f=>f.key):name==='startMinigame'?args[0]:{active:!!Game._assetWait}});return Reflect.apply(original,this,args)}}
    Game.game.scene.getScene('Boot').load.on('filecomplete',(key,type)=>log('filecomplete',{key,type}));
   });
   await pg.fill('#nick','山中客');await click('#enter');
   if(await pg.locator('#lookPicker').isVisible()){
    if(await pg.locator('#lookSkip').isVisible())await click('#lookSkip');
    else{await click('[data-look-id="m_short"]');await click('#lookConfirm')}
   }
   await pg.waitForFunction(()=>window.__world&&window.__world.hero,null,{timeout:20000});
   if(await pg.locator('#tripSkip').isVisible())await click('#tripSkip');
   await sleep(400);await dismiss(keepDao);
  };
  const seed=async()=>{
   await pg.evaluate(()=>{
    Store.set('visited',['dao','foot','outer','court','east']);
    const s=Tasks.state();s.ids=['fish','herb','taiji'];s.done={};Store.set('daily',s);
    Store.set('fishbook',{});
    Store.set('stars',[]);
   });
  };
  const resText=()=>pg.evaluate(()=>{
   const r=document.getElementById('result');
   if(!r||r.classList.contains('hidden'))return {open:false};
   return {open:true,title:document.getElementById('resTitle').innerText,why:document.getElementById('resWhy').innerText,got:document.getElementById('resGot').innerText,task:document.getElementById('resTask').innerText};
  });
  const tapWorld=async(scene,x,y)=>{
   const p=await pg.evaluate(([s,x,y])=>{
    const sc=Game.game.scene.getScene(s),c=sc.cameras.main,r=document.querySelector('#game canvas').getBoundingClientRect();
    return{x:r.left+(x-c.worldView.x)*c.zoom,y:r.top+(y-c.worldView.y)*c.zoom};
   },[scene,x,y]);
   if(mob)await pg.touchscreen.tap(p.x,p.y);else await pg.mouse.click(p.x,p.y);
   return p;
  };
  const mgExit=async()=>{
   await closeRes();
   if(await visible('#mgExit')){await click('#mgExit');await sleep(400)}
  };

  // ================= Z5 钓鱼反馈 =================
  stage('Z5-fishing');
  await login('?dev&reset&days=3&date=2026-11-12&hour=10');
  await seed();
  await restartWorld('court',{x:140,y:650,face:'left'});
  await sleep(500);await dismiss();
  // Begin before the FIRST actual call, including all lazy activity resources.
  await pg.evaluate(()=>{window.__p1FishingTiming={startedAt:performance.now(),startedWall:Date.now()};Game.startMinigame('fishing')});
  await pg.waitForFunction(()=>{const timing=__p1FishingTiming,elapsed=performance.now()-timing.startedAt;if(elapsed>=10000)throw Error('首次 Fishing 调用后超过原 10000ms 预算');if(!window.__fishing)return false;timing.readyMs=elapsed;return true},null,{timeout:10000});
  R.fishingTiming=await pg.evaluate(()=>__p1FishingTiming);writeReport();
  await sleep(500);
  R.fish={rule:await pg.evaluate(()=>({info:document.getElementById('mgInfo')&&document.getElementById('mgInfo').innerText,bar:document.getElementById('fishRule')&&document.getElementById('fishRule').innerText}))};
  R.shots={fishRule:await shot('z5-fish-rule')};
  // 失败结果卡
  await pg.evaluate(()=>__fishing.miss('收线太晚，鱼跑了'));
  await sleep(400);
  R.fish.fail=await resText();
  R.shots.fishFail=await shot('z5-fish-fail');
  await closeRes();
  // 成功：直接收获一条（规则路径已在界面展示；验收看结果卡与图鉴）
  await pg.evaluate(()=>{__fishing.fish=FISH[0];__fishing.bob.setPosition(80,620);__fishing.land()});
  await sleep(600);
  R.fish.ok=await resText();
  R.fish.book=await pg.evaluate(()=>{const b=Store.get('fishbook',{});return {book:b,n:Object.values(b).filter(e=>e&&e.n).length,task:Tasks.list()}});
  R.shots.fishOk=await shot('z5-fish-ok');
  await closeRes();
  await mgExit();
  // 行囊图鉴 + 每日勾选（HUD 在小游戏里是收起的，先退出再打开）
  await click('#btnBag');
  await pg.locator('.tabs button[data-tab="fish"]').click({force:true});
  await sleep(300);
  R.fish.bagFish=await pg.evaluate(()=>document.getElementById('fishSub').innerText);
  R.shots.fishBook=await shot('z5-fish-book');
  await pg.locator('.tabs button[data-tab="task"]').click({force:true});
  await sleep(300);
  R.fish.bagTask=await pg.evaluate(()=>document.getElementById('tab-task').innerText);
  R.shots.fishTask=await shot('z5-fish-task');
  await pg.locator('#bag .x').click({force:true});
  await sleep(200);
  R.fish.okFlag=!!(R.fish.ok&&R.fish.ok.open&&R.fish.book.n>=1&&(R.fish.bagFish||'').includes('1')&&(R.fish.bagTask||'').includes('钓')&&R.fish.fail.open&&(R.fish.fail.why||'').includes('鱼跑了')&&(R.fish.rule.info||R.fish.rule.bar||'').includes('浮漂'));

  // ================= Z5 种植结果 =================
  stage('Z5-herb');
  await restartWorld('dao',{x:80,y:430,face:'up'});
  await sleep(500);await dismiss();
  await pg.evaluate(()=>Game.startMinigame('herb'));
  await pg.waitForFunction(()=>window.__herb,null,{timeout:10000});
  await sleep(400);
  await click('#mgPick .pk[data-k="mint"]');
  await sleep(200);
  const beds=await pg.evaluate(()=>__herb.beds);
  await tapWorld('Herb',(beds[0][0]+beds[0][2])/2,(beds[0][1]+beds[0][3])/2);
  await sleep(500);
  R.herb={plant:await resText()};
  R.shots.herbPlant=await shot('z5-herb-plant');
  await closeRes();
  // 设为可收，再点一次看收获卡
  await pg.evaluate(()=>{
    const P=Dao.plots();
    P[0]={herb:'mint',date:'2026-11-11',water:true};
    Dao.setPlots(P);__herb.dirt(0);
  });
  await sleep(200);
  await tapWorld('Herb',(beds[0][0]+beds[0][2])/2,(beds[0][1]+beds[0][3])/2);
  await sleep(500);
  R.herb.harvest=await resText();
  R.herb.count=await pg.evaluate(()=>Dao.count('herbs','mint'));
  R.shots.herbHarvest=await shot('z5-herb-harvest');
  await closeRes();
  await mgExit();
  R.herb.okFlag=!!(R.herb.plant.open&&R.herb.harvest.open&&R.herb.count>=2&&(R.herb.harvest.got||'').includes('药材'));

  // ================= Z6 道观引导 + 入口标记 + 地图可点 =================
  stage('Z6-dao-guide');
  // 新会话，不跳过引导
  await login('?dev&days=3&date=2026-11-12&hour=10',true);
  await pg.evaluate(()=>{Store.set('visited',['dao','foot','outer','court','east']);Store.set('dao_guide',0)});
  await restartWorld('dao',{x:240,y:500,face:'up'});
  await sleep(800);
  R.dao={guide:await pg.evaluate(()=>{
    const g=document.getElementById('daoGuide');
    return {open:g&&!g.classList.contains('hidden'),h:document.getElementById('daoGh')&&document.getElementById('daoGh').innerText,t:document.getElementById('daoGt')&&document.getElementById('daoGt').innerText,n:document.getElementById('daoGn')&&document.getElementById('daoGn').innerText};
  })};
  R.shots.daoGuide=await shot('z6-dao-guide');
  // 走完 3 步
  if(R.dao.guide.open){await click('#daoNext');await sleep(250);await click('#daoNext');await sleep(250);R.shots.daoGuide3=await shot('z6-dao-guide3');await click('#daoNext');await sleep(300)}
  R.dao.guideAfter=await pg.evaluate(()=>Store.get('dao_guide',0));
  // 走到八段锦附近看「！」和按钮
  await pg.evaluate(()=>{__world.hero.body.reset(210,470);__world.face='up';__world.target=null});
  await sleep(500);
  R.dao.near=await pg.evaluate(()=>{
    const a=document.getElementById('act');
    const marks=(__world.marks||[]).map(m=>({id:m.s.id,vis:m.bang.visible,glow:!!m.glow}));
    return {act:a.classList.contains('hidden')?null:a.innerText,marks,bangOn:marks.filter(m=>m.vis).map(m=>m.id)};
  });
  R.shots.daoMarks=await shot('z6-dao-marks');
  // 地图活动可点
  await pg.evaluate(()=>Game.openMap());
  await pg.locator('#mapCv').waitFor({state:'visible'});
  await pg.waitForFunction(()=>document.querySelectorAll('#mapBody .mpAct[data-map="dao"]').length>=5);
  R.dao.map=await pg.evaluate(()=>{
    const body=document.getElementById('mapBody').innerText;
    const acts=[...document.querySelectorAll('#mapBody .mpAct')].map(b=>({t:b.innerText,map:b.dataset.map,hot:b.dataset.hot,tag:b.tagName}));
    return {body,acts,hasTaiji:acts.some(a=>a.hot==='taiji'),hasHerb:acts.some(a=>a.hot==='herb'),hasStar:acts.some(a=>a.hot==='star'),hasDan:acts.some(a=>a.hot==='dan'),hasQin:acts.some(a=>a.hot==='qin'&&a.t.includes('点烛送纸'))};
  });
  R.shots.daoMap=await shot('z6-dao-map');
  // 点「跟道长做八段锦」应自动走并开始
  const taijiBtn=pg.locator('#mapBody .mpAct[data-hot="taiji"]').first();
  if(await taijiBtn.count()){if(mob)await taijiBtn.tap({force:true});else await taijiBtn.click({force:true});await sleep(2500)}
  R.dao.wentTaiji=await pg.evaluate(()=>({mg:Game.mg,title:document.getElementById('mgTitle')&&document.getElementById('mgTitle').innerText,map:$('map').classList.contains('hidden')}));
  R.shots.daoGoTaiji=await shot('z6-dao-go-taiji');
  await mgExit();
  R.dao.okFlag=!!(R.dao.guide.open===false&&R.dao.guideAfter&&R.dao.near.bangOn.length&&R.dao.map.hasTaiji&&R.dao.map.hasHerb&&R.dao.map.hasStar&&R.dao.map.hasDan&&R.dao.map.hasQin);

  // ================= Z7 观星台白天 =================
  stage('Z7-star-day');
  await pg.evaluate(()=>Game.startMinigame('star'));
  await pg.waitForFunction(()=>window.__star&&window.__star.X,null,{timeout:12000});
  await sleep(700);
  R.starDay={info:await pg.evaluate(()=>document.getElementById('mgInfo')&&document.getElementById('mgInfo').innerText),
    preview:await pg.evaluate(()=>({night:__star.night,preview:__star.preview,hour:Dao.hour(),n:(Dao.lit()||[]).length,groups:__star.X&&__star.X.groups.length}))};
  R.shots.starDay=await shot('z7-star-day');
  R.starDay.okFlag=!!((R.starDay.info||'').includes('星宿要入夜后才能看清')&&(R.starDay.info||'').includes('19:00')&&R.starDay.preview.preview);
  await mgExit();

  // ================= Z7 夜里点亮 =================
  stage('Z7-star-night');
  await login('?dev&days=3&date=2026-11-12&hour=20');
  await pg.evaluate(()=>{Store.set('visited',['dao','foot','outer','court','east']);Store.set('dao_guide',1);Store.set('stars',[]);Store.set('coach_done',1)});
  await restartWorld('dao',{x:360,y:420,face:'up'});
  await sleep(400);await dismiss();
  await pg.evaluate(()=>Game.startMinigame('star'));
  await pg.waitForFunction(()=>window.__star&&window.__star.X&&window.__star.night,null,{timeout:12000});
  await sleep(700);
  R.starNight={info:await pg.evaluate(()=>document.getElementById('mgInfo')&&document.getElementById('mgInfo').innerText),night:true};
  // 点亮当前宿的每一颗星
  const pts=await pg.evaluate(()=>{const s=__star,nx=s.nextXiu();return {nx,pts:s.S[nx].pts,sk:s.sk}});
  R.starNight.nx=pts.nx;
  for(const p of pts.pts){await tapWorld('Star',p[0],p[1]);await sleep(220)}
  await sleep(600);
  R.starNight.res=await resText();
  R.starNight.lit=await pg.evaluate(()=>({n:Dao.lit().length,lit:Dao.lit(),info:document.getElementById('mgInfo')&&document.getElementById('mgInfo').innerText}));
  R.shots.starNight=await shot('z7-star-night');
  R.starNight.okFlag=!!(R.starNight.lit.n>=1&&R.starNight.res.open&&(R.starNight.res.got||R.starNight.res.why||'').includes(pts.nx||'宿')&&(R.starNight.res.got||'').includes('1 / 28')||(R.starNight.lit.info||'').includes('1 / 28')||R.starNight.lit.n>=1);
  await closeRes();await mgExit();

  // ================= Z8 占位文案 =================
  stage('Z8-muyu');
  await restartWorld('court',{x:240,y:300,face:'up'});
  await sleep(400);
  await pg.evaluate(()=>Game.startMinigame('muyu'));
  await pg.waitForFunction(()=>window.__muyu,null,{timeout:10000});
  await sleep(1200);
  R.z8={muyu:await pg.evaluate(()=>{
    const body=document.body.innerText;
    const sub=document.getElementById('mg')?document.getElementById('mg').innerText:'';
    const src=document.querySelector('#mg .src, #mg span.src, .src');
    return {hasZhanwei:body.includes('占位'),sub,src:src&&src.innerText,allSrc:[...document.querySelectorAll('.src')].map(s=>s.innerText)};
  })};
  R.shots.muyu=await shot('z8-muyu');
  await mgExit();
  // 禅堂唱诵字幕
  stage('Z8-zen');
  await restartWorld('east',{x:200,y:300,face:'up'});
  await sleep(400);
  await startTrackedActivity('zen');
  R.z8.zenReadiness=await awaitTrackedActivity();
  await sleep(1200);
  R.z8.zen=await pg.evaluate(()=>{
    const body=document.body.innerText;
    return {hasZhanwei:body.includes('占位'),mg:document.getElementById('mg')&&document.getElementById('mg').innerText,src:[...document.querySelectorAll('.src')].map(s=>s.innerText)};
  });
  R.shots.zenChant=await shot('z8-zen');
  await mgExit();
  const noteOk=t=>t&&t.join?t.some(s=>s.includes('唱诵音频制作中')||s.includes('AI 合成')):((t||'').includes('唱诵音频制作中')||(t||'').includes('AI 合成')||((R.z8.muyu.sub||'')+ (R.z8.zen&&R.z8.zen.mg||'')).includes('唱诵音频制作中'));
  R.z8.okFlag=R.z8.muyu.hasZhanwei===false&&(!R.z8.zen||R.z8.zen.hasZhanwei===false);

  // ================= 回归 =================
  const reg=R.reg={};
  const openMg=async(id,shotName,map,spawn)=>{
   stage('regression-'+id);
   if(map){await restartWorld(map,spawn,12000);await sleep(350);await dismiss()}
   const entry=reg[id]={contractVersion:report.contractVersion};
   await startTrackedActivity(id);
   // Preserve the old time-point probe, including its actual elapsed time.
   // This migrated sequence is not a replay of historical eager-loading P1.
   await sleep(800);
   entry.legacy800ms=await pg.evaluate(()=>__p1ActivitySample());
   entry.legacy800msReady=entry.legacy800ms.ready;
   entry.legacyOriginalActivityAssertionOk=entry.legacy800ms.mg===id&&(!['bell','zen'].includes(id)||!entry.legacy800ms.hasZhanwei);
   if(!entry.legacy800msReady)R.legacyTimingOk=false;
   if(!entry.legacyOriginalActivityAssertionOk)R.legacyOriginalAssertionOk=false;
   refreshLegacySummary();await captureActivityEvidence();
   Object.assign(entry,await awaitTrackedActivity());
   entry.newContractReadyMs=R.activityAttempts[report.current.stage].readyElapsedMs;
   entry.shot=await shot(shotName);
   await mgExit();
   return entry;
  };
  reg.bell=await openMg('bell','reg-bell','outer',{x:200,y:400,face:'up'});
  reg.zen=await openMg('zen','reg-zen','east',{x:240,y:280,face:'up'});
  reg.taiji=await openMg('taiji','reg-taiji','dao',{x:220,y:470,face:'up'});
  reg.dan=await openMg('dan','reg-dan','dao',{x:80,y:350,face:'up'});
  reg.qin=await openMg('qin','reg-qin','dao',{x:360,y:580,face:'up'});
  // 今日一句
  stage('regression-qian');
  await pg.evaluate(()=>Dao.showQian());
  await sleep(500);
  reg.qian=await pg.evaluate(()=>{
    const q=document.getElementById('qian');
    return {open:q&&!q.classList.contains('hidden'),text:document.getElementById('qianText')&&document.getElementById('qianText').innerText,ch:document.getElementById('qianCh')&&document.getElementById('qianCh').innerText};
  });
  R.shots.qian=await shot('reg-qian');
  await pg.evaluate(()=>$('qian').classList.add('hidden'));
  // 米白袍
  stage('regression-robe');
  await click('#btnBag');
  await pg.locator('.tabs button[data-tab="robe"]').click({force:true});
  await sleep(300);
  reg.robe=await pg.evaluate(()=>({cur:Robe.cur,sub:document.getElementById('robeSub')&&document.getElementById('robeSub').innerText,list:document.getElementById('robeList')&&document.getElementById('robeList').innerText}));
  R.shots.robe=await shot('reg-robe');
  await pg.locator('#bag .x').click({force:true});
  R.reg=reg;
  const regAssertion=r=>!!(r.bell.mg==='bell'&&r.zen.mg==='zen'&&r.taiji.mg==='taiji'&&r.dan.mg==='dan'&&r.qin.mg==='qin'&&r.qian.open&&r.qian.text&&(r.robe.cur&&(r.robe.cur.id==='cream'||(r.robe.cur.name||'').includes('米白')||(r.robe.sub||'').includes('米白')||(r.robe.list||'').includes('米白')))&&!r.bell.hasZhanwei&&!r.zen.hasZhanwei);
  R.reg.okFlag=regAssertion(reg);
  const ids=['bell','zen','taiji','dan','qin'];
  R.legacyTimingOk=ids.every(id=>reg[id].legacy800msReady);
  R.legacyOriginalAssertionOk=regAssertion({...reg,...Object.fromEntries(ids.map(id=>[id,reg[id].legacy800ms]))});
  refreshLegacySummary();await captureActivityEvidence();

  R.errs=errs;
  R.ok=!!(R.fish.okFlag&&R.herb.okFlag&&R.dao.okFlag&&R.starDay.okFlag&&R.starNight.okFlag&&R.z8.okFlag&&R.reg.okFlag&&errs.length===0);
  R.strictNetworkClear=R.requestfailed.length===0;
  if(!R.ok)throw Error('视口新按需加载功能契约未通过：'+name);
  await ctx.close();activeContext=null;activePage=null;activeResult=null;
  report.completedViewports.push(name);writeReport();
 }
 report.ok=report.selectedViewports.every(k=>report[k]&&report[k].ok);
 report.current=null;writeReport();
 console.log(JSON.stringify({contractVersion:report.contractVersion,ok:report.ok,okMeaning:report.okMeaning,priorOriginalP1Ok:report.priorOriginalP1Ok,legacyTimingOk:report.legacyTimingOk,legacyOriginalAssertionOk:report.legacyOriginalAssertionOk,legacyProbeMeaning:report.legacyProbeMeaning,desktop:report.desktop&&report.desktop.ok,short:report.short375x667&&report.short375x667.ok,mobile:report.mobile&&report.mobile.ok,
  d:report.desktop&&{fish:report.desktop.fish&&report.desktop.fish.okFlag,herb:report.desktop.herb&&report.desktop.herb.okFlag,dao:report.desktop.dao&&report.desktop.dao.okFlag,starDay:report.desktop.starDay&&report.desktop.starDay.okFlag,starNight:report.desktop.starNight&&report.desktop.starNight.okFlag,z8:report.desktop.z8&&report.desktop.z8.okFlag,reg:report.desktop.reg&&report.desktop.reg.okFlag,errs:report.desktop.errs},
 },null,2));
 process.exitCode=report.ok?0:1;
 }catch(e){
  report.ok=false;report.error=String(e&&e.stack||e);report.failedAt={...report.current,at:new Date().toISOString()};
  if(activeResult)activeResult.ok=false;
  if(activePage){
   const state=await activePage.evaluate(()=>{
    const g=window.Game,w=window.__world,load=g?.game?.scene?.getScene('Boot')?.load;
    const files=s=>Array.isArray(s?.entries)?s.entries.map(f=>({key:f.key,state:f.state,url:f.url})):[];
    return{wall:Date.now(),t:performance.now(),documentId:performance.timeOrigin,url:location.href,ns:typeof Store!=='undefined'?Store.NS:null,started:g?.started,mg:g?.mg,map:w?.mapId,worldActive:w?.scene?.isActive(),worldStatus:w?.sys?.settings?.status,hero:w?.hero?{x:w.hero.x,y:w.hero.y,active:w.hero.active}:null,assetWait:g?._assetWait?{cancelled:g._assetWait.cancelled,worldSame:g._assetWait.world===w}:null,assetStatus:document.querySelector('#assetStatus')?.textContent,assetErrors:window.__assetErrors,cache:g?.game?.textures?.getTextureKeys(),images:(w?.children?.list||[]).filter(o=>o.type==='Image').map(o=>({key:o.texture?.key,x:o.x,y:o.y})),mapFixture:window.__p1MapFixture?.record,fishingTiming:window.__p1FishingTiming,activityAttempt:window.__p1ActivityAttempt?.record,activityCurrent:window.__p1ActivitySample?.(),activityTimeline:window.__p1ActivityTimeline,loader:load?{state:load.state,progress:load.progress,list:files(load.list),inflight:files(load.inflight),queue:files(load.queue)}:null};
   }).catch(error=>({captureError:String(error)}));
   report.failureState=state;
   if(activeResult&&state.activityAttempt)activeResult.activityAttempts[state.activityAttempt.stage]=state.activityAttempt;
   if(activeResult&&state.activityTimeline){const previous=activeResult.activityTimeline.find(x=>x.documentId===state.documentId);if(previous)previous.events=state.activityTimeline;else activeResult.activityTimeline.push({documentId:state.documentId,url:state.url,events:state.activityTimeline})}
   report.failureScreenshot=OUT+PRE+(report.current?.viewport||'startup')+'-failure.png';
   await activePage.screenshot({path:report.failureScreenshot,fullPage:false}).catch(error=>{report.failureScreenshotError=String(error)});
  }
  console.error(e);process.exitCode=2;
 }finally{
  report.cleanupErrors=[];
  if(activeContext)await activeContext.close().catch(e=>report.cleanupErrors.push(String(e)));
  if(activeBrowser)await activeBrowser.close().catch(e=>report.cleanupErrors.push(String(e)));
  for(const name of report.selectedViewports||[])if(report[name])report[name].strictNetworkClear=report[name].requestfailed.length===0;
  refreshLegacySummary();
  if(report.cleanupErrors.length){report.ok=false;process.exitCode=2}
  writeReport();
  console.log(JSON.stringify({contractVersion:report.contractVersion,ok:report.ok,priorOriginalP1Ok:report.priorOriginalP1Ok,legacyTimingOk:report.legacyTimingOk,legacyOriginalAssertionOk:report.legacyOriginalAssertionOk,report:REPORT}));
 }
})();

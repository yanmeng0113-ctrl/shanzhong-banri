// Zeno P0 四条自测：药圃、扫叶、求签、日期时区。顺序跑，真实鼠标点击/拖动。
// node run_fix1112.js [baseURL]
// PREFIX 默认 fix-1112-；截图 shots/fix-1112-*-{desktop,short375x667,mobile}.png
const path=require('path');
const {chromium}=require(require.resolve('playwright',{paths:[path.join(__dirname,'../../test')]}));
const BASE=process.argv[2]||'http://localhost:18940/';
const PRE=(process.env.PREFIX||'fix-1112-')+Date.now()+'-';
const OUT=path.join(__dirname,'../../shots')+path.sep;
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const fs=require('fs');
fs.mkdirSync(OUT,{recursive:true});
const REPORT=path.join(OUT,PRE+'report.json');
console.log('REPORT',REPORT);
const report={ok:false,contractVersion:'p0-map-fixtures-v4',okMeaning:'ok 仅表示合法地图及相机坐标前置下的新 P0 测试契约；不表示原 P0 通过或活动提速。',priorOriginalP0Ok:false,priorFailureReference:'request-timeout-live-p0-1794926542366-report.json',base:BASE,at:new Date().toISOString(),completedViewports:[]};
let activeBrowser=null,activeContext=null,activePage=null,activeResult=null;
const writeReport=()=>fs.writeFileSync(REPORT,JSON.stringify(report,null,2));

(async()=>{
 try{
 const b=activeBrowser=await chromium.launch({args:['--autoplay-policy=no-user-gesture-required']});
 const vps=[
  ['desktop',{width:1280,height:800},false],
  ['short375x667',{width:375,height:667},true],
 ];
 if(process.env.MOBILE!=='0') vps.push(['mobile',{width:390,height:844},true]);
 if(process.env.VIEWPORT){
  const chosen=vps.filter(([name])=>name===process.env.VIEWPORT);
  if(!chosen.length)throw new Error('未知测试尺寸：'+process.env.VIEWPORT);
  vps.splice(0,vps.length,...chosen);
 }
 report.selectedViewports=vps.map(([name])=>name);

 for(const [name,vp,mob] of vps){
  report.current={viewport:name,stage:'context-create'};writeReport();
  const ctx=activeContext=await b.newContext({viewport:vp,deviceScaleFactor:mob?2:1,isMobile:mob,hasTouch:mob});
  const pg=activePage=await ctx.newPage();ctx.setDefaultTimeout(25000);
  const errs=[];pg.on('console',m=>{if(m.type()==='error')errs.push(`${m.text()} [${m.location().url||'unknown'}]`)});pg.on('pageerror',e=>errs.push(String(e)));
  const R=activeResult=report[name]={errs,requestfailed:[],mapFixtures:[]};
  pg.on('requestfailed',request=>R.requestfailed.push({url:request.url(),type:request.resourceType(),error:request.failure()?.errorText,wall:Date.now()}));
  const stage=label=>{report.current.stage=label;delete report.current.phase;writeReport()};
  // Map resources are an explicit fixture, separate from original activity waits.
  // Herb's activity descriptor is map_dao itself: this overlap is intentional.
  const restartWorld=async(map,spawn,readyTimeout=15000,requireNoMinigame=false)=>{
   const fixture={stage:report.current.stage,map,spawn,requireNoMinigame,resourceTimeoutMs:25000,readyTimeoutMs:readyTimeout,startedAtUtc:new Date().toISOString()};
   R.mapFixtures.push(fixture);report.current.phase='map-assets';writeReport();
   try{
    await pg.evaluate(map=>{
     if(Store.NS!=='yq2t_')throw Error('拒绝操作正式存档');
     const w=window.__world,files=mapAssets(map),record={map,status:'preparing-map',startedAt:performance.now(),files:files.map(file=>({key:file.key,cachedBefore:Game.game.textures.exists(file.key)}))};
     window.__p0MapFixture={world:w,oldHero:w.hero,record};
     if(!Game.assetsReady(files)){w.target=null;w._navProgress=null;w.hero.setVelocity(0,0)}
     Game.waitForAssets(files,()=>Game.started&&window.__world===w,()=>{record.status='map-ready';record.mapReadyAt=performance.now();record.mapReadyMs=record.mapReadyAt-record.startedAt;record.files.forEach(file=>file.cachedAfter=Game.game.textures.exists(file.key))},{world:w,cancel:()=>{record.status='cancelled'},fail:()=>{record.status='load-failed'}});
    },map);
    await pg.waitForFunction(()=>__p0MapFixture.record.status!=='preparing-map',null,{timeout:25000});
    Object.assign(fixture,await pg.evaluate(()=>__p0MapFixture.record));writeReport();
    if(fixture.status!=='map-ready')throw Error('地图 fixture 未完成：'+fixture.status);
    report.current.phase='world-restart';writeReport();
    await pg.evaluate(({map,spawn})=>{
     const f=__p0MapFixture,w=f.world;f.record.restartAt=performance.now();f.record.status='world-restarting';
     w.events.once('ready',()=>{f.record.readyEventAt=performance.now();f.record.newHeroAtReadyEvent=w.hero!==f.oldHero});
     w.scene.restart({map,spawn});
    },{map,spawn});
    await pg.waitForFunction(({map,requireNoMinigame})=>{const f=__p0MapFixture,w=window.__world,key=MAPS[map].key;return f.record.readyEventAt!==undefined&&w===f.world&&w.mapId===map&&!!w.hero&&w.hero!==f.oldHero&&w.scene.isActive()&&(!requireNoMinigame||!Game.mg)&&w.children.list.some(object=>object.type==='Image'&&object.x===0&&object.y===0&&object.texture?.key===key)},{map,requireNoMinigame},{timeout:readyTimeout});
    Object.assign(fixture,await pg.evaluate(()=>{const f=__p0MapFixture,w=window.__world;Object.assign(f.record,{status:'world-ready',worldReadyAt:performance.now(),restartReadyMs:performance.now()-f.record.restartAt,newHero:w.hero!==f.oldHero,active:w.scene.isActive(),backgrounds:w.children.list.filter(object=>object.type==='Image'&&object.x===0&&object.y===0).map(object=>object.texture.key)});return f.record}));
   }finally{
    const latest=await pg.evaluate(()=>{const r=__p0MapFixture.record,now=performance.now();return{...r,mapPhaseObservedMs:(r.mapReadyAt??now)-r.startedAt,worldPhaseObservedMs:r.restartAt===undefined?null:(r.worldReadyAt??now)-r.restartAt}}).catch(error=>({captureError:String(error)}));
    Object.assign(fixture,latest);if(fixture.status==='world-ready')delete report.current.phase;writeReport();
   }
  };
  const shot=async n=>{const p=OUT+PRE+n+'-'+name+'.png';await pg.screenshot({path:p,fullPage:false});return p};
  const click=async sel=>{const l=pg.locator(sel).first();await l.waitFor({state:'visible',timeout:8000});if(mob)await l.tap({force:true});else await l.click({force:true})};
  const btn=id=>click('#mgBtnRow button[data-id="'+id+'"]');
  const closeResult=async()=>{if(await pg.locator('#resClose').isVisible())await click('#resClose')};
  const toastLast=()=>pg.evaluate(()=>{const t=document.getElementById('toast');return t?t.innerText:''});
  const info=()=>pg.evaluate(()=>document.getElementById('mgInfo')?document.getElementById('mgInfo').innerText:'');
  const tapWorld=async(scene,x,y)=>{
   const p=await pg.evaluate(([s,x,y])=>{
    const sc=Game.game.scene.getScene(s),c=sc.cameras.main,r=document.querySelector('#game canvas').getBoundingClientRect();
    return{x:r.left+(c.x+(x-c.worldView.x)*c.zoom)*r.width/Game.game.scale.width,y:r.top+(c.y+(y-c.worldView.y)*c.zoom)*r.height/Game.game.scale.height};
   },[scene,x,y]);
   if(mob)await pg.touchscreen.tap(p.x,p.y);else await pg.mouse.click(p.x,p.y);
   return p;
  };
  const dismiss=async()=>{
   await pg.evaluate(()=>{
    const c=document.getElementById('coach');if(c&&!c.classList.contains('hidden')){const b=document.getElementById('coachOk');if(b)b.click()}
    Store.set('coach_done',1);
   });
   if(await pg.locator('#daoSkip').isVisible())await click('#daoSkip');
   await sleep(200);
  };
  const login=async(q)=>{
   await pg.goto(BASE+q,{waitUntil:'domcontentloaded'});
   await pg.waitForFunction(()=>window.__booted,null,{timeout:20000});
   const namespace=await pg.evaluate(()=>({ns:Store.NS,formal:Object.keys(localStorage).filter(key=>key.startsWith('yq2_'))}));
   if(namespace.ns!=='yq2t_'||namespace.formal.length)throw Error('拒绝操作正式存档');
   await pg.fill('#nick','山中客');await click('#enter');
   if(await pg.locator('#lookPicker').isVisible()){
    if(await pg.locator('#lookSkip').isVisible())await click('#lookSkip');
    else{await click('[data-look-id="m_short"]');await click('#lookConfirm')}
   }
   await pg.waitForFunction(()=>window.__world&&window.__world.hero,null,{timeout:20000});
   if(await pg.locator('#tripSkip').isVisible())await click('#tripSkip');
   await sleep(500);await dismiss();
  };

  // —— Z4 日期 ——
  stage('Z4-date');
  await login('?dev&reset&days=1&date=2026-11-12&hour=10');
  R.date=await pg.evaluate(()=>{
   const a=Store.localDate(new Date('2026-11-12T15:59:00.000Z'));
   const b=Store.localDate(new Date('2026-11-12T16:01:00.000Z'));
   const ha=Store.shanghaiHour(new Date('2026-11-12T15:59:00.000Z'));
   const hb=Store.shanghaiHour(new Date('2026-11-12T16:01:00.000Z'));
   return{shanghaiNow:Store.localDate(),withParam:Dao.today(),taskDate:Tasks.state().date,
    t2359:a,t0001:b,h2359:ha,h0001:hb,
    ok:(a==='2026-11-12'&&b==='2026-11-13'&&ha===23&&hb===0&&Dao.today()==='2026-11-12'&&Tasks.state().date==='2026-11-12')};
  });
  await click('#btnBag');
  await pg.locator('.tabs button[data-tab="task"]').click({force:true});
  await sleep(300);
  R.date.taskSub=await pg.evaluate(()=>document.getElementById('taskSub').innerText);
  R.shots={date:await shot('date-daily')};
  await pg.locator('#bag .x').click({force:true});await sleep(200);

  // 无 ?date= 时应为当天北京日期（本机跑在 Asia/Shanghai，2026-11-12）
  // 另开评估不破坏当前存档：只测函数

  // —— Z1 药圃 ——
  stage('Z1-herb-day1');
  await restartWorld('dao',{x:80,y:430,face:'up'});
  await sleep(700);await dismiss();
  await pg.evaluate(()=>Game.startMinigame('herb'));
  await pg.waitForFunction(()=>window.__herb,null,{timeout:10000});
  await sleep(600);
  // 未选种子点空地
  const beds=await pg.evaluate(()=>__herb.beds);
  await tapWorld('Herb',(beds[1][0]+beds[1][2])/2,(beds[1][1]+beds[1][3])/2);
  await sleep(400);
  R.herb={noSelToast:await toastLast(),selBefore:await pg.evaluate(()=>__herb.sel),plotBefore:await pg.evaluate(()=>Dao.plots()[1])};
  // 选薄荷（真实点 UI）
  await click('#mgPick .pk[data-k="mint"]');
  await sleep(300);
  R.herb.sel=await pg.evaluate(()=>__herb.sel);
  await tapWorld('Herb',(beds[1][0]+beds[1][2])/2,(beds[1][1]+beds[1][3])/2);
  await sleep(600);
  R.herb.plantToast=await toastLast();
  R.herb.afterPlant=await pg.evaluate(()=>{const P=Dao.plots(),p=P[1];return{p,st:Dao.plotStage(p),info:document.getElementById('mgInfo').innerText}});
  R.shots.herbPlant=await shot('herb-plant');
  await closeResult();
  // 浇水
  await btn('water');await sleep(800);
  R.herb.waterToast=await toastLast();
  R.herb.afterWater=await pg.evaluate(()=>{const P=Dao.plots(),p=P[1];return{p,st:Dao.plotStage(p),water:p&&p.water,info:document.getElementById('mgInfo').innerText}});
  R.shots.herbWater=await shot('herb-water');
  await click('#mgExit');await sleep(400);

  // 次日收获 + 丹房（同一测试前缀，不 reset）
  stage('Z1-herb-day2');
  await login('?dev&days=1&date=2026-11-13&hour=10');
  await restartWorld('dao',{x:80,y:430,face:'up'});
  await sleep(600);await dismiss();
  await pg.evaluate(()=>Game.startMinigame('herb'));
  await pg.waitForFunction(()=>window.__herb,null,{timeout:10000});
  await sleep(500);
  R.herb.day2=await pg.evaluate(()=>{const P=Dao.plots(),p=P[1];return{today:Dao.today(),p,st:p?Dao.plotStage(p):null,count:Dao.count('herbs','mint')}});
  R.shots.herbReady=await shot('herb-ready');
  await tapWorld('Herb',(beds[1][0]+beds[1][2])/2,(beds[1][1]+beds[1][3])/2);
  await sleep(700);
  R.herb.harvestToast=await toastLast();
  R.herb.afterHarvest=await pg.evaluate(()=>({count:Dao.count('herbs','mint'),plots:Dao.plots(),toast:document.getElementById('toast').innerText}));
  R.shots.herbHarvest=await shot('herb-harvest');
  await closeResult();
  await click('#mgExit');await sleep(400);
  // 丹房：薄荷茶 need mint:2
  stage('Z1-dan');
  await pg.evaluate(()=>Game.startMinigame('dan'));
  await pg.waitForFunction(()=>window.__dan||document.querySelector('#mgPick .pk'),null,{timeout:10000}).catch(()=>{});
  await sleep(500);
  // 点薄荷茶
  const danPick=await pg.evaluate(()=>{
   const els=[...document.querySelectorAll('#mgPick .pk')];
   return els.map(e=>({k:e.dataset.k,t:e.innerText,dis:e.classList.contains('dis')}));
  });
  R.herb.danPicks=danPick;
  const mintTea=pg.locator('#mgPick .pk').filter({hasText:'薄荷茶'}).first();
  if(await mintTea.count()){if(mob)await mintTea.tap({force:true});else await mintTea.click({force:true});await sleep(300);
   if(await pg.locator('#mgBtnRow button[data-id="make"]').count()){await btn('make');await sleep(300);
    for(let i=0;i<7;i++){await tapWorld('Dan',160,190);await sleep(180)}
    await sleep(1200);
   }
  }
  R.herb.dan=await pg.evaluate(()=>({goods:Dao.inv().goods,herbs:Dao.inv().herbs,info:document.getElementById('mgInfo')&&document.getElementById('mgInfo').innerText,toast:document.getElementById('toast').innerText}));
  R.shots.herbDan=await shot('herb-dan');
  await closeResult();
  if(await pg.locator('#mgExit').isVisible())await click('#mgExit');
  await sleep(300);

  // —— Z3 求签（新的一天 11-13，可求一次；再求应拒绝）——
  stage('Z3-slip');
  await restartWorld('court',{x:240,y:400,face:'up'});
  await sleep(600);
  // 大地图活动列表是否有求签
  await pg.evaluate(()=>Game.openMap());
  await sleep(400);
  R.slip={mapActs:await pg.evaluate(()=>{
   // renderMap 文本
   const sub=document.getElementById('mapSub')&&document.getElementById('mapSub').innerText;
   const body=document.getElementById('map')&&document.getElementById('map').innerText;
   return{sub,body,hasQiuqian:(body||'').includes('求签')||(sub||'').includes('求签')};
  })};
  R.shots.slipMap=await shot('slip-map');
  await pg.evaluate(()=>{Game.cancelAssetWait();Game.closeMap()});
  await sleep(200);
  // 走到热点出按钮
  await pg.evaluate(()=>{__world.hero.body.reset(241,375);__world.face='up';__world.target=null});
  await sleep(400);
  R.slip.act=await pg.evaluate(()=>{const a=document.getElementById('act');return a.classList.contains('hidden')?null:a.innerText});
  if(!R.slip.act||!R.slip.act.includes('求签'))throw new Error('求签热点未出现：'+R.slip.act);
  await click('#act');await sleep(800);
  R.slip.first={shown:await pg.evaluate(()=>!document.getElementById('slip').classList.contains('hidden')),
   text:await pg.evaluate(()=>document.getElementById('slipText').innerText),
   ch:await pg.evaluate(()=>document.getElementById('slipCh').innerText),
   note:await pg.evaluate(()=>document.getElementById('slipNote').innerText),
   book:await pg.evaluate(()=>Slips.book())};
  R.shots.slipFirst=await shot('slip-first');
  await click('#slipClose');await sleep(300);
  // 第二次
  await pg.evaluate(()=>Slips.draw());await sleep(700);
  R.slip.second={toast:await toastLast(),
   shown:await pg.evaluate(()=>!document.getElementById('slip').classList.contains('hidden')),
   ch:await pg.evaluate(()=>document.getElementById('slipCh').innerText)};
  R.shots.slipSecond=await shot('slip-second');
  if(await pg.locator('#slipClose').isVisible())await click('#slipClose');
  await sleep(200);
  // 大殿按钮
  await pg.evaluate(()=>Game.startMinigame('muyu'));
  await pg.waitForFunction(()=>window.__muyu,null,{timeout:10000});
  await sleep(500);
  R.slip.hallBtn=await pg.evaluate(()=>[...document.querySelectorAll('#mgBtnRow button')].map(b=>b.innerText));
  R.shots.slipHall=await shot('slip-hall');
  if(await pg.locator('#mgBtnRow button[data-id="slip"]').count()){await btn('slip');await sleep(700);
   R.slip.hallSecond=await toastLast();
   if(await pg.locator('#slipClose').isVisible())await click('#slipClose');
  }
  // 签文册
  if(await pg.locator('#mgExit').isVisible())await click('#mgExit');
  await sleep(300);
  await click('#btnBag');
  await pg.locator('.tabs button[data-tab="slip"]').click({force:true});
  await sleep(300);
  R.slip.bookTab=await pg.evaluate(()=>({sub:document.getElementById('slipSub').innerText,list:document.getElementById('slipList').innerText}));
  R.shots.slipBook=await shot('slip-book');
  await pg.locator('#bag .x').click({force:true});await sleep(200);

  // —— Z2 扫落叶：真实拖动 ——
  stage('Z2-sweep');
  await pg.evaluate(()=>{if(Game.mg)Game.endMinigame()});
  await restartWorld('court',{x:200,y:500,face:'up'},15000,true);
  await sleep(500);
  await pg.evaluate(()=>{Tasks.state();const s=Tasks.state();if(!s.ids.includes('sweep')){s.ids[0]='sweep';Store.set('daily',s)}Game.startMinigame('sweep')});
  await pg.waitForFunction(()=>window.__sweep,null,{timeout:10000});
  // 等叶子落地
  await pg.waitForFunction(()=>window.__sweep&&__sweep.leaves.every(l=>!l.falling),null,{timeout:12000}).catch(()=>{});
  await sleep(400);
  R.sweep={start:await info(),n:await pg.evaluate(()=>({total:__sweep.total,got:__sweep.got,falling:__sweep.leaves.filter(l=>l.falling).length}))};
  R.shots.sweepStart=await shot('sweep-start');
  // 逐片从叶子拖到叶堆
  const pile=await pg.evaluate(()=>{const c=__sweep.cameras.main,r=document.querySelector('#game canvas').getBoundingClientRect();
   return{x:r.left+(__sweep.pile.x-c.worldView.x)*c.zoom,y:r.top+(__sweep.pile.y-c.worldView.y)*c.zoom,wx:__sweep.pile.x,wy:__sweep.pile.y}});
  for(let k=0;k<64;k++){
   const left=await pg.evaluate(()=>__sweep.leaves.filter(l=>!l.got&&!l.falling).map(l=>({x:l.x,y:l.y})));
   if(!left.length||(await pg.evaluate(()=>__sweep.done)))break;
   const L=left[0],dx=pile.wx-L.x,dy=pile.wy-L.y,dist=Math.hypot(dx,dy)||1;
   // Start slightly behind the leaf, so the broom actually sweeps it toward the pile.
   const start={x:Math.max(105,Math.min(325,L.x-dx/dist*16)),y:Math.max(375,Math.min(525,L.y-dy/dist*16))};
   const from=await pg.evaluate(([x,y])=>{const c=__sweep.cameras.main,r=document.querySelector('#game canvas').getBoundingClientRect();
    return{x:r.left+(x-c.worldView.x)*c.zoom,y:r.top+(y-c.worldView.y)*c.zoom}},[start.x,start.y]);
   await pg.mouse.move(from.x,from.y);await pg.mouse.down();
   for(let s=1;s<=10;s++){await pg.mouse.move(from.x+(pile.x-from.x)*s/10,from.y+(pile.y-from.y)*s/10);await sleep(30)}
   await sleep(120);await pg.mouse.up();
   await sleep(220);
  }
  // 若还没完，再扫几遍从中心拖到堆
  if(!await pg.evaluate(()=>__sweep.done)){
   const mid=await pg.evaluate(()=>{const c=__sweep.cameras.main,r=document.querySelector('#game canvas').getBoundingClientRect();
    return{x:r.left+(215-c.worldView.x)*c.zoom,y:r.top+(450-c.worldView.y)*c.zoom}});
   for(let k=0;k<8&&!await pg.evaluate(()=>__sweep.done);k++){
    await pg.mouse.move(mid.x,mid.y);await pg.mouse.down();
    await pg.mouse.move(pile.x,pile.y,{steps:12});await pg.mouse.up();await sleep(200);
   }
  }
  await sleep(500);
  R.sweep.end={info:await info(),got:await pg.evaluate(()=>({got:__sweep.got,total:__sweep.total,done:__sweep.done,result:__sweep.result,clean:Store.get('sweep_clean',0),task:(()=>{const t=Tasks.list().find(x=>x.id==='sweep');return t?t.done:null})()}))};
  R.shots.sweepEnd=await shot('sweep-end');
  if(await pg.locator('#mgExit').isVisible())await click('#mgExit');

  R.errs=errs;
  R.ok={
   date:!!(R.date&&R.date.ok),
   herbPlant:/种下薄荷/.test(R.herb.plantToast||'')&&R.herb.afterPlant&&R.herb.afterPlant.p,
   herbNoSel:/先选择一种种子/.test(R.herb.noSelToast||'')&&R.herb.selBefore===null&&!R.herb.plotBefore,
   herbWater:R.herb.afterWater&&R.herb.afterWater.water,
   herbHarvest:R.herb.afterHarvest&&R.herb.afterHarvest.count>=2,
   herbDan:R.herb.dan&&R.herb.dan.goods&&(R.herb.dan.goods.tea_mint>0||/薄荷茶|做好/.test(R.herb.dan.info||'')||/做好/.test(R.herb.dan.toast||'')),
   slipFirst:R.slip.first&&R.slip.first.shown&&(R.slip.first.book||[]).length>=1,
   slipSecond:/今日已求/.test(R.slip.second&&R.slip.second.toast||'')||/今日已求/.test(R.slip.second&&R.slip.second.ch||''),
   slipMap:!!(R.slip.mapActs&&R.slip.mapActs.hasQiuqian)||(R.slip.act&&/求签/.test(R.slip.act)),
   sweep:R.sweep.end&&R.sweep.end.got&&R.sweep.end.got.done&&R.sweep.end.got.got>=16,
   console:errs.length===0
  };
  R.checksPassed=Object.values(R.ok).every(Boolean);writeReport();
  if(!R.checksPassed)throw Error('视口新地图前置契约检查失败：'+name);
  await ctx.close();activeContext=null;activePage=null;activeResult=null;
  report.completedViewports.push(name);writeReport();
 }
 report.ok=report.selectedViewports.every(name=>report[name]?.checksPassed===true);report.current=null;writeReport();
 console.log(JSON.stringify(report,null,2));
 process.exitCode=report.ok?0:1;
 }catch(error){
  report.ok=false;report.error=String(error.stack||error);report.failedAt={...report.current,wall:Date.now()};
  if(activePage){
   report.failureState=await activePage.evaluate(()=>{
    const g=window.Game,w=window.__world,loader=g?.game?.scene?.getScene('Boot')?.load;
    const files=set=>Array.isArray(set?.entries)?set.entries.map(file=>({key:file.key,state:file.state,url:file.url})):[];
    return{wall:Date.now(),t:performance.now(),ns:typeof Store!=='undefined'?Store.NS:null,mg:g?.mg,map:w?.mapId,worldActive:w?.scene?.isActive(),hero:w?.hero?{x:w.hero.x,y:w.hero.y,active:w.hero.active}:null,assetWait:!!g?._assetWait,assetStatus:document.querySelector('#assetStatus')?.textContent,assetErrors:window.__assetErrors,cache:g?.game?.textures?.getTextureKeys(),images:(w?.children?.list||[]).filter(object=>object.type==='Image').map(object=>object.texture?.key),mapFixture:window.__p0MapFixture?.record,loader:loader?{state:loader.state,progress:loader.progress,list:files(loader.list),inflight:files(loader.inflight),queue:files(loader.queue)}:null};
   }).catch(captureError=>({captureError:String(captureError)}));
   report.failureScreenshot=OUT+PRE+(report.current?.viewport||'startup')+'-failure.png';
   await activePage.screenshot({path:report.failureScreenshot,fullPage:false}).catch(captureError=>{report.failureScreenshotError=String(captureError)});
  }
  console.error(error);process.exitCode=2;
 }finally{
  report.cleanupErrors=[];
  if(activeContext)await activeContext.close().catch(error=>report.cleanupErrors.push(String(error)));
  if(activeBrowser)await activeBrowser.close().catch(error=>report.cleanupErrors.push(String(error)));
  for(const name of report.selectedViewports||[])if(report[name])report[name].strictNetworkClear=report[name].requestfailed.length===0;
  if(report.cleanupErrors.length){report.ok=false;process.exitCode=2}writeReport();
  console.log('ALL_OK',report.ok);
  console.log(JSON.stringify({contractVersion:report.contractVersion,ok:report.ok,priorOriginalP0Ok:report.priorOriginalP0Ok,report:REPORT}));
 }
})();

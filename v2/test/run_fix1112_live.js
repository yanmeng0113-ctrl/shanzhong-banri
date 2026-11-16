// 生产专用派生回归；单浏览器串行，测试存档隔离，失败即停。
// Zeno P0 四条自测：药圃、扫叶、求签、日期时区。顺序跑，真实鼠标点击/拖动。
// node run_fix1112.js [baseURL]
// PREFIX 默认 fix-1112-；截图 shots/fix-1112-*-{desktop,short375x667,mobile}.png
const path=require('path');
const {chromium}=require(require.resolve('playwright',{paths:[path.join(__dirname,'../../test')]}));
const baseURL=new URL(process.argv[2]||'https://yunqi-shanzhong-v2.vercel.app/');
if(baseURL.href!=='https://yunqi-shanzhong-v2.vercel.app/')throw new Error('仅允许指定 v2 生产 HTTPS 根地址');
const BASE=baseURL.href;
const PRE=(process.env.PREFIX||'live-p0-')+Date.now()+'-';
const OUT=path.join(__dirname,'../../shots')+path.sep;
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const fs=require('fs');
fs.mkdirSync(OUT,{recursive:true});
const REPORT=path.join(OUT,PRE+'report.json');
console.log('REPORT',REPORT);

let activeBrowser=null,activePage=null,activeContext=null,activeName='';
const report={base:BASE,at:new Date().toISOString(),fixture:'沿用原回归的场景重启、活动直接入场、日期参数与测试任务前置。控件使用真实鼠标/触摸且不使用force；扫叶沿用鼠标拖动（包括手机尺寸）。保留原Chromium自动播放放宽参数，不用此脚本证明首点击音频限制；不验证自然登录天数增长或完整地图到达路径。'};
(async()=>{
 const b=activeBrowser=await chromium.launch({args:['--autoplay-policy=no-user-gesture-required']});
 const vps=[
  ['desktop',{width:1280,height:800},false],
  ['short375x667',{width:375,height:667},true],
  ['landscape1024',{width:1024,height:572},false],
 ];
 const selected=process.env.VIEWPORT?vps.filter(([name])=>name===process.env.VIEWPORT):vps;
 if(!selected.length)throw Error('未知VIEWPORT');report.selectedViewports=selected.map(([name])=>name);

 for(const [name,vp,mob] of selected){
  activeName=name;
  const ctx=activeContext=await b.newContext({viewport:vp,deviceScaleFactor:mob?2:1,isMobile:mob,hasTouch:mob});
  const pg=activePage=await ctx.newPage();ctx.setDefaultTimeout(25000);
  const errs=[];pg.on('console',m=>{if(m.type()==='error')errs.push(`${m.text()} [${m.location().url||'unknown'}]`)});pg.on('pageerror',e=>errs.push(String(e)));
  const R=report[name]={errs};
  const shot=async n=>{const p=OUT+PRE+n+'-'+name+'.png';await pg.screenshot({path:p,fullPage:false});return p};
  const click=async sel=>{const l=pg.locator(sel).first();await l.waitFor({state:'visible',timeout:8000});if(mob)await l.tap();else await l.click()};
  const btn=id=>click('#mgBtnRow button[data-id="'+id+'"]');
  const closeResult=async()=>{if(await pg.locator('#resClose').isVisible())await click('#resClose')};
  const toastLast=()=>pg.evaluate(()=>{const t=document.getElementById('toast');return t?t.innerText:''});
  const info=()=>pg.evaluate(()=>document.getElementById('mgInfo')?document.getElementById('mgInfo').innerText:'');
  const tapWorld=async(scene,x,y)=>{
   const p=await pg.evaluate(([s,x,y])=>{
    const sc=Game.game.scene.getScene(s),c=sc.cameras.main,canvas=Game.game.canvas,r=canvas.getBoundingClientRect();
    const sx=r.width/sc.scale.width,sy=r.height/sc.scale.height;
    const logical={x:c.x+(x-c.worldView.x)*c.zoom,y:c.y+(y-c.worldView.y)*c.zoom};
    const screen={x:r.left+logical.x*sx,y:r.top+logical.y*sy};
    const back=c.getWorldPoint(logical.x,logical.y),error=Math.hypot(back.x-x,back.y-y);
    if(!Number.isFinite(error)||error>.75||document.elementFromPoint(screen.x,screen.y)!==canvas)throw Error('真实画布点击点校验失败');
    return {...screen,geometry:{scene:s,world:{x,y},camera:{x:c.x,y:c.y,width:c.width,height:c.height,zoom:c.zoom},canvas:{x:r.left,y:r.top,width:r.width,height:r.height},scale:{x:sx,y:sy},roundTripError:error}};
   },[scene,x,y]);
   if(mob)await pg.touchscreen.tap(p.x,p.y);else await pg.mouse.click(p.x,p.y);
   (R.canvasClicks||(R.canvasClicks=[])).push(p);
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
   const url=new URL(q,BASE);if(!url.searchParams.has('days'))throw new Error('测试URL必须含days参数');
   await pg.goto(url.href,{waitUntil:'domcontentloaded'});
   await pg.waitForFunction(()=>window.__booted,null,{timeout:20000});
   const ns=await pg.evaluate(()=>Store.NS);if(ns!=='yq2t_')throw new Error('拒绝操作正式存档：'+ns);
   const productionKeys=await pg.evaluate(()=>Object.keys(localStorage).filter(k=>k.startsWith('yq2_')));if(productionKeys.length)throw new Error('测试浏览器存在正式存档键');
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
  await pg.locator('.tabs button[data-tab="task"]').click();
  await sleep(300);
  R.date.taskSub=await pg.evaluate(()=>document.getElementById('taskSub').innerText);
  R.shots={date:await shot('date-daily')};
  await pg.locator('#bag .x').click();await sleep(200);
  // 正常地图入口先准备延迟地图资源；不能用 scene.restart 绕过真实资源前置。
  await click('#btnMap');await pg.locator('#map').waitFor({state:'visible',timeout:60000});await click('#map [data-close="map"]');

  // 无 ?date= 时应为当天北京日期（本机跑在 Asia/Shanghai，2026-11-12）
  // 另开评估不破坏当前存档：只测函数

  // —— Z1 药圃 ——
  await pg.evaluate(()=>{window.__p0OldHero=__world.hero;__world.scene.restart({map:'dao',spawn:{x:80,y:430,face:'up'}})});
  await pg.waitForFunction(()=>__world&&__world.mapId==='dao'&&__world.hero&&__world.hero!==__p0OldHero&&__world.scene.isActive(),null,{timeout:15000});
  await sleep(700);await dismiss();
  await pg.evaluate(()=>Game.startMinigame('herb'));
  const herbWaitStarted=Date.now();await pg.waitForFunction(()=>window.__herb&&Game.mg==='herb'&&Game.game.scene.isActive('Herb'),null,{timeout:60000});R.herbReadyWaitMs=Date.now()-herbWaitStarted;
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
  await login('?dev&days=1&date=2026-11-13&hour=10');
  await pg.evaluate(()=>{__world.scene.restart({map:'dao',spawn:{x:80,y:430,face:'up'}})});
  await pg.waitForFunction(()=>__world&&__world.mapId==='dao',null,{timeout:15000});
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
  if(await mintTea.count()){if(mob)await mintTea.tap();else await mintTea.click();await sleep(300);
   if(await pg.locator('#mgBtnRow button[data-id="make"]').count()){await btn('make');await sleep(300);
    for(let i=0;i<6;i++){
     const before=await pg.evaluate(()=>({state:__dan.state,n:__dan.n,goal:__dan.goal}));
     if(before.state!=='work'||before.n!==i||before.goal!==6)throw Error('丹房点击前进度异常：'+JSON.stringify(before));
     await tapWorld('Dan',160,190);
     await pg.waitForFunction(n=>__dan.n===n,i+1,{timeout:3000});
    }
    await pg.waitForFunction(()=>__dan.state==='done'&&Dao.inv().goods.tea_mint===1,null,{timeout:3000});
    await sleep(1200);
   }
  }
  R.herb.dan=await pg.evaluate(()=>({goods:Dao.inv().goods,herbs:Dao.inv().herbs,info:document.getElementById('mgInfo')&&document.getElementById('mgInfo').innerText,toast:document.getElementById('toast').innerText}));
  R.shots.herbDan=await shot('herb-dan');
  await closeResult();
  if(await pg.locator('#mgExit').isVisible())await click('#mgExit');
  await sleep(300);

  // —— Z3 求签（新的一天 11-13，可求一次；再求应拒绝）——
  await pg.evaluate(()=>{__world.scene.restart({map:'court',spawn:{x:240,y:400,face:'up'}})});
  await pg.waitForFunction(()=>__world&&__world.mapId==='court',null,{timeout:15000});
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
  await pg.evaluate(()=>{$('map').classList.add('hidden');Game._mapOpen=false});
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
  await pg.locator('.tabs button[data-tab="slip"]').click();
  await sleep(300);
  R.slip.bookTab=await pg.evaluate(()=>({sub:document.getElementById('slipSub').innerText,list:document.getElementById('slipList').innerText}));
  R.shots.slipBook=await shot('slip-book');
  await pg.locator('#bag .x').click();await sleep(200);

  // —— Z2 扫落叶：真实拖动 ——
  await pg.evaluate(()=>{if(Game.mg)Game.endMinigame();__world.scene.restart({map:'court',spawn:{x:200,y:500,face:'up'}})});
  await pg.waitForFunction(()=>__world&&__world.mapId==='court'&&!Game.mg,null,{timeout:15000});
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
  // 扫净后产品正常弹出结果卡；先真实关闭，再点击被遮在下方的结束按钮。
  await closeResult();await pg.locator('#result').waitFor({state:'hidden'});
  R.sweep.resultClosed=true;
  if(await pg.locator('#mgExit').isVisible())await click('#mgExit');

  R.errs=errs;
  R.ok={
   date:!!(R.date&&R.date.ok),
   herbPlant:/种下薄荷/.test(R.herb.plantToast||'')&&R.herb.afterPlant&&R.herb.afterPlant.p,
   herbNoSel:R.herb.selBefore==null&&R.herb.plotBefore==null&&/先选择一种种子/.test(R.herb.noSelToast||''),
   herbWater:R.herb.afterWater&&R.herb.afterWater.water,
   herbHarvest:R.herb.afterHarvest&&R.herb.afterHarvest.count>=2,
   herbDan:!!(R.herb.dan&&R.herb.dan.goods&&R.herb.dan.goods.tea_mint===1),
   slipFirst:R.slip.first&&R.slip.first.shown&&(R.slip.first.book||[]).length>=1,
   slipSecond:/今日已求/.test(R.slip.second&&R.slip.second.toast||'')||/今日已求/.test(R.slip.second&&R.slip.second.ch||''),
   slipMap:!!(R.slip.mapActs&&R.slip.mapActs.hasQiuqian)||(R.slip.act&&/求签/.test(R.slip.act)),
   sweep:R.sweep.end&&R.sweep.end.got&&R.sweep.end.got.done&&R.sweep.end.got.got>=16,
   console:errs.length===0
  };
  const productionKeys=await pg.evaluate(()=>Object.keys(localStorage).filter(k=>k.startsWith('yq2_')));if(productionKeys.length)throw new Error('测试创建了正式存档键');
  if(!Object.values(R.ok).every(Boolean))throw new Error('当前尺寸回归失败：'+JSON.stringify(R.ok));
  await ctx.close();activeContext=null;activePage=null;
 }
 await b.close();
 const all=selected.every(([n])=>report[n]&&Object.values(report[n].ok||{}).every(Boolean));report.ok=all;
 fs.writeFileSync(REPORT,JSON.stringify(report,null,2));
 console.log(JSON.stringify(report,null,2));
 console.log('ALL_OK',all);
 process.exit(all?0:1);
})().catch(async e=>{report.ok=false;report.error=String(e&&e.stack||e);if(activePage){const p=OUT+PRE+activeName+'-failure.png';await activePage.screenshot({path:p}).catch(()=>{});report.failureScreenshot=p}fs.writeFileSync(REPORT,JSON.stringify(report,null,2));if(activeContext)await activeContext.close().catch(()=>{});if(activeBrowser)await activeBrowser.close().catch(()=>{});console.error(e);process.exitCode=2;});

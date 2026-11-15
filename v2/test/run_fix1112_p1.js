// Zeno P1（Z5–Z8）+ 回归：结果反馈、道观入口、观星台白天、去掉「占位」；撞钟/静坐/八段锦/丹房/古琴/今日一句/米白袍。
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

(async()=>{
 const b=await chromium.launch({args:['--autoplay-policy=no-user-gesture-required']});
 const report={base:BASE,at:new Date().toISOString()};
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

 for(const [name,vp,mob] of vps){
  const ctx=await b.newContext({viewport:vp,deviceScaleFactor:mob?2:1,isMobile:mob,hasTouch:mob});
  const pg=await ctx.newPage();ctx.setDefaultTimeout(25000);
  const errs=[];
  pg.on('console',m=>{if(m.type()==='error')errs.push(`${m.text()} [${m.location().url||'unknown'}]`)});
  pg.on('pageerror',e=>errs.push(String(e)));
  const R=report[name]={errs:[]};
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
  const login=async(q,keepDao)=>{
   await pg.goto(BASE+q,{waitUntil:'domcontentloaded'});
   await pg.waitForFunction(()=>window.__booted,null,{timeout:20000});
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
  await login('?dev&reset&days=3&date=2026-11-12&hour=10');
  await seed();
  await pg.evaluate(()=>{__world.scene.restart({map:'court',spawn:{x:140,y:650,face:'left'}})});
  await pg.waitForFunction(()=>__world&&__world.mapId==='court'&&__world.hero,null,{timeout:15000});
  await sleep(500);await dismiss();
  await pg.evaluate(()=>Game.startMinigame('fishing'));
  await pg.waitForFunction(()=>window.__fishing,null,{timeout:10000});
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
  await pg.evaluate(()=>{__world.scene.restart({map:'dao',spawn:{x:80,y:430,face:'up'}})});
  await pg.waitForFunction(()=>__world&&__world.mapId==='dao',null,{timeout:15000});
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
  // 新会话，不跳过引导
  await login('?dev&days=3&date=2026-11-12&hour=10',true);
  await pg.evaluate(()=>{Store.set('visited',['dao','foot','outer','court','east']);Store.set('dao_guide',0)});
  await pg.evaluate(()=>{__world.scene.restart({map:'dao',spawn:{x:240,y:500,face:'up'}})});
  await pg.waitForFunction(()=>__world&&__world.mapId==='dao',null,{timeout:15000});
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
    return {body,acts,hasTaiji:acts.some(a=>a.hot==='taiji'),hasHerb:acts.some(a=>a.hot==='herb'),hasStar:acts.some(a=>a.hot==='star'),hasDan:acts.some(a=>a.hot==='dan'),hasQin:acts.some(a=>a.hot==='qin')};
  });
  R.shots.daoMap=await shot('z6-dao-map');
  // 点「跟道长做八段锦」应自动走并开始
  const taijiBtn=pg.locator('#mapBody .mpAct[data-hot="taiji"]').first();
  if(await taijiBtn.count()){if(mob)await taijiBtn.tap({force:true});else await taijiBtn.click({force:true});await sleep(2500)}
  R.dao.wentTaiji=await pg.evaluate(()=>({mg:Game.mg,title:document.getElementById('mgTitle')&&document.getElementById('mgTitle').innerText,map:$('map').classList.contains('hidden')}));
  R.shots.daoGoTaiji=await shot('z6-dao-go-taiji');
  await mgExit();
  R.dao.okFlag=!!(R.dao.guide.open&&R.dao.guideAfter&&R.dao.near.bangOn.length&&R.dao.map.hasTaiji&&R.dao.map.hasHerb&&R.dao.map.hasStar&&R.dao.map.hasDan&&R.dao.map.hasQin);

  // ================= Z7 观星台白天 =================
  await pg.evaluate(()=>Game.startMinigame('star'));
  await pg.waitForFunction(()=>window.__star&&window.__star.X,null,{timeout:12000});
  await sleep(700);
  R.starDay={info:await pg.evaluate(()=>document.getElementById('mgInfo')&&document.getElementById('mgInfo').innerText),
    preview:await pg.evaluate(()=>({night:__star.night,preview:__star.preview,hour:Dao.hour(),n:(Dao.lit()||[]).length,groups:__star.X&&__star.X.groups.length}))};
  R.shots.starDay=await shot('z7-star-day');
  R.starDay.okFlag=!!((R.starDay.info||'').includes('星宿要入夜后才能看清')&&(R.starDay.info||'').includes('19:00')&&R.starDay.preview.preview);
  await mgExit();

  // ================= Z7 夜里点亮 =================
  await login('?dev&days=3&date=2026-11-12&hour=20');
  await pg.evaluate(()=>{Store.set('visited',['dao','foot','outer','court','east']);Store.set('dao_guide',1);Store.set('stars',[]);Store.set('coach_done',1)});
  await pg.evaluate(()=>{__world.scene.restart({map:'dao',spawn:{x:360,y:420,face:'up'}})});
  await pg.waitForFunction(()=>__world&&__world.mapId==='dao',null,{timeout:15000});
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
  await pg.evaluate(()=>{__world.scene.restart({map:'court',spawn:{x:240,y:300,face:'up'}})});
  await pg.waitForFunction(()=>__world&&__world.mapId==='court',null,{timeout:15000});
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
  await pg.evaluate(()=>{__world.scene.restart({map:'east',spawn:{x:200,y:300,face:'up'}})});
  await pg.waitForFunction(()=>__world&&__world.mapId==='east',null,{timeout:15000});
  await sleep(400);
  await pg.evaluate(()=>Game.startMinigame('zen'));
  await pg.waitForFunction(()=>window.__zen||document.getElementById('mgTitle'),null,{timeout:10000}).catch(()=>{});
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
  const reg={};
  const openMg=async(id,shotName,map,spawn)=>{
   if(map){await pg.evaluate(({m,s})=>__world.scene.restart({map:m,spawn:s}),{m:map,s:spawn});await pg.waitForFunction(m=>__world&&__world.mapId===m,map,{timeout:12000});await sleep(350);await dismiss()}
   await pg.evaluate(id=>Game.startMinigame(id),id);
   await sleep(800);
   const info=await pg.evaluate(()=>({title:document.getElementById('mgTitle')&&document.getElementById('mgTitle').innerText,info:document.getElementById('mgInfo')&&document.getElementById('mgInfo').innerText,mg:Game.mg,hasZhanwei:document.body.innerText.includes('占位')}));
   const path=await shot(shotName);
   await mgExit();
   return {...info,shot:path};
  };
  reg.bell=await openMg('bell','reg-bell','outer',{x:200,y:400,face:'up'});
  reg.zen=await openMg('zen','reg-zen','east',{x:240,y:280,face:'up'});
  reg.taiji=await openMg('taiji','reg-taiji','dao',{x:220,y:470,face:'up'});
  reg.dan=await openMg('dan','reg-dan','dao',{x:80,y:350,face:'up'});
  reg.qin=await openMg('qin','reg-qin','dao',{x:360,y:580,face:'up'});
  // 今日一句
  await pg.evaluate(()=>Dao.showQian());
  await sleep(500);
  reg.qian=await pg.evaluate(()=>{
    const q=document.getElementById('qian');
    return {open:q&&!q.classList.contains('hidden'),text:document.getElementById('qianText')&&document.getElementById('qianText').innerText,ch:document.getElementById('qianCh')&&document.getElementById('qianCh').innerText};
  });
  R.shots.qian=await shot('reg-qian');
  await pg.evaluate(()=>$('qian').classList.add('hidden'));
  // 米白袍
  await click('#btnBag');
  await pg.locator('.tabs button[data-tab="robe"]').click({force:true});
  await sleep(300);
  reg.robe=await pg.evaluate(()=>({cur:Robe.cur,sub:document.getElementById('robeSub')&&document.getElementById('robeSub').innerText,list:document.getElementById('robeList')&&document.getElementById('robeList').innerText}));
  R.shots.robe=await shot('reg-robe');
  await pg.locator('#bag .x').click({force:true});
  R.reg=reg;
  R.reg.okFlag=!!(reg.bell.mg==='bell'&&reg.zen.mg==='zen'&&reg.taiji.mg==='taiji'&&reg.dan.mg==='dan'&&reg.qin.mg==='qin'&&reg.qian.open&&reg.qian.text&&(reg.robe.cur&&(reg.robe.cur.id==='cream'||(reg.robe.cur.name||'').includes('米白')||(reg.robe.sub||'').includes('米白')||(reg.robe.list||'').includes('米白')))&&!reg.bell.hasZhanwei&&!reg.zen.hasZhanwei);

  R.errs=errs.slice();
  R.ok=!!(R.fish.okFlag&&R.herb.okFlag&&R.dao.okFlag&&R.starDay.okFlag&&R.starNight.okFlag&&R.z8.okFlag&&R.reg.okFlag&&errs.length===0);
  await ctx.close();
 }
 report.ok=['desktop','short375x667','mobile'].every(k=>!report[k]||report[k].ok);
 fs.writeFileSync(REPORT,JSON.stringify(report,null,2));
 console.log(JSON.stringify({ok:report.ok,desktop:report.desktop&&report.desktop.ok,short:report.short375x667&&report.short375x667.ok,mobile:report.mobile&&report.mobile.ok,
  d:report.desktop&&{fish:report.desktop.fish&&report.desktop.fish.okFlag,herb:report.desktop.herb&&report.desktop.herb.okFlag,dao:report.desktop.dao&&report.desktop.dao.okFlag,starDay:report.desktop.starDay&&report.desktop.starDay.okFlag,starNight:report.desktop.starNight&&report.desktop.starNight.okFlag,z8:report.desktop.z8&&report.desktop.z8.okFlag,reg:report.desktop.reg&&report.desktop.reg.okFlag,errs:report.desktop.errs},
 },null,2));
 await b.close();
 process.exit(report.ok?0:1);
})().catch(e=>{fs.writeFileSync(REPORT,JSON.stringify({ok:false,error:String(e)},null,2));console.error(e);process.exit(2)});

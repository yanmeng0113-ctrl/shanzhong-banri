// P1 地点连续带路与银杏遮挡证据。浏览器严格串行；tree 的视觉证据需人工复核。
const fs=require('fs'),path=require('path'),assert=require('node:assert/strict');
const {chromium}=require(require.resolve('playwright',{paths:[path.join(__dirname,'../../test')]}));
const base=new URL(process.argv[2]||'http://127.0.0.1:18943/');
assert(['127.0.0.1','localhost'].includes(base.hostname)||
  (process.env.ALLOW_PRODUCTION==='1'&&base.origin==='https://yunqi-shanzhong-v2.vercel.app'),'仅允许本地，线上须显式 ALLOW_PRODUCTION=1');
const mode=process.env.MODE||'places',view=process.env.VIEW,timeout=Number(process.env.ROUTE_TIMEOUT_MS||90000);
assert(['places','tree','all'].includes(mode));
const defaultSizes=[['desktop',1280,800],['mobile390',390,844],['mobile375',375,667]];
// 横向留白尺寸仅在显式 VIEW=wide1024 时运行，不扩展默认本地回归范围。
const sizes=view?[...defaultSizes,['wide1024',1024,572]].filter(s=>s[0]===view):defaultSizes;
assert(sizes.length,'VIEW 不存在');
const out=path.join(__dirname,'../../shots'),prefix='p1-places-tree-'+Date.now()+'-';fs.mkdirSync(out,{recursive:true});
const report={ok:false,mode,cases:{},visualReviewRequired:mode!=='places'},reportFile=path.join(out,prefix+'report.json');
console.log('REPORT',reportFile);
(async()=>{let browser,context,page,current;
try{browser=await chromium.launch();for(const [name,width,height] of sizes){
 current=report.cases[name]={errors:[],routes:[],screenshots:[]};
 context=await browser.newContext({viewport:{width,height},isMobile:width<500,hasTouch:width<500});page=await context.newPage();page.setDefaultTimeout(12000);
 page.on('console',m=>{if(m.type()==='error')current.errors.push(m.text())});page.on('pageerror',e=>current.errors.push(String(e)));
 const click=async selector=>{const e=page.locator(selector).first();if(width<500)await e.tap();else await e.click()};
 const shot=async suffix=>{const file=path.join(out,prefix+name+'-'+suffix+'.png');await page.screenshot({path:file});current.screenshots.push(file);return file};
 const state=()=>page.evaluate(()=>{const w=__world;return{map:w.mapId,x:w.hero.x,y:w.hero.y,target:!!w.target,guide:!!Game._taskGuide,transition:!!w._routeTransition,mg:Game.mg}});
 const login=async()=>{const url=new URL(base);url.search='?dev&reset&days=1&date=2026-11-13&hour=10';await page.goto(url.href);await page.waitForFunction(()=>window.__booted);
  await page.fill('#nick','山中客');await click('#enter');if(await page.locator('#lookPicker').isVisible()){await click('[data-look-id="m_short"]');await click('#lookConfirm')}
  await page.waitForFunction(()=>window.__world&&__world.hero);if(await page.locator('#tripSkip').isVisible())await click('#tripSkip');if(await page.locator('#coachOk').isVisible())await click('#coachOk');
  assert.equal(await page.evaluate(()=>Store.NS),'yq2t_','只能使用隔离测试存档');
 };
 const place=async(id,source)=>{await click('#btnMap');if(source==='list'){await click('.mpGo[data-go="'+id+'"],.mpGo[data-guide="'+id+'"]');return}
  const nodes={court:[210,100],east:[695,100],outer:[210,410],foot:[210,725],dao:[695,510]};
  const p=await page.evaluate(([x,y])=>{const r=document.getElementById('mapCv').getBoundingClientRect(),o=Panorama.origin();return{x:r.left+o.x+x*o.s,y:r.top+o.y+y*o.s}},nodes[id]);
  if(width<500)await page.touchscreen.tap(p.x,p.y);else await page.mouse.click(p.x,p.y);
  await click('#mapSelection [data-place-go]');
 };
 const traceStart=async()=>page.evaluate(()=>{clearInterval(window.__p1Timer);window.__p1Trace=[];window.__p1Timer=setInterval(()=>{const w=window.__world;if(w&&w.hero)__p1Trace.push({map:w.mapId,x:w.hero.x,y:w.hero.y,t:performance.now(),target:!!w.target,guide:!!Game._taskGuide})},100)});
 const traceEnd=async()=>page.evaluate(()=>{clearInterval(window.__p1Timer);return window.__p1Trace||[]});
 const route=async(id,source,expected)=>{const r={to:id,source,expected};current.routes.push(r);await traceStart();await place(id,source);
  // 首访道观的真实引导：观察静止，再真实关闭，路线应恢复。
  const deadline=Date.now()+timeout;while(Date.now()<deadline){if(await page.locator('#daoGuide').isVisible()){const a=await state();await page.waitForTimeout(550);const b=await state();assert(Math.hypot(a.x-b.x,a.y-b.y)<3,'引导期间须暂停移动');await shot('dao-guide');await click('#daoSkip');r.guideResumed=true}
   const s=await state();if(s.map===id&&!s.guide&&!s.transition&&!s.target)break;await page.waitForTimeout(150)}
  r.trace=await traceEnd();assert.equal((await state()).map,id,'一次地点选择必须抵达最终地图');
  assert.deepEqual(r.trace.reduce((a,p)=>(a.at(-1)!==p.map&&a.push(p.map),a),[]),expected,'必须按实际山路逐图经过');
  for(let i=1;i<r.trace.length;i++){const a=r.trace[i-1],b=r.trace[i];if(a.map===b.map)assert(Math.hypot(a.x-b.x,a.y-b.y)<=72*(b.t-a.t)/1000+18,'同图禁止瞬移')}
  const portals=await page.evaluate(sequence=>sequence.slice(0,-1).map((map,i)=>({map,hot:MAPS[map].hotspots.find(h=>h.to===sequence[i+1])})),expected);
  for(const {map,hot} of portals){
   assert(hot,map+' 需要真实出口');const pts=r.trace.filter(p=>p.map===map);assert(pts.length>=3,'经过 '+map+' 必须有行走采样');
   const distance=p=>Math.hypot(Math.max(hot.x-p.x,0,p.x-hot.x-hot.w),Math.max(hot.y-p.y,0,p.y-hot.y-hot.h));
   // 入口可能紧邻返回出口（东院仅约 8px）。按真实起点距离缩短最低行走量；
   // 16px 容差包含出口触发范围与 100ms 采样误差，仍要求可观测的实际移动。
   const minimum=Math.min(20,Math.max(2,distance(pts[0])-16));
   assert(Math.hypot(pts.at(-1).x-pts[0].x,pts.at(-1).y-pts[0].y)>minimum,map+' 必须实际行走，最低 '+minimum.toFixed(1)+'px');
   assert(distance(pts.at(-1))<25,map+' 切图前须走到出口');
  }
  const a=await state();assert(!a.guide&&!a.transition&&!a.target,'抵达须清理路线');await page.waitForTimeout(1100);const b=await state();assert.equal(b.map,id,'抵达不能反弹回上一张图');assert(Math.hypot(a.x-b.x,a.y-b.y)<3,'抵达后须停下');await shot('arrived-'+current.routes.length+'-'+id);
 };
 await login();
 if(mode==='places'||mode==='all'){
  await route('court','panorama',['foot','outer','court']);
  if(process.env.SCENARIO!=='first'){
   await route('dao','list',['court','outer','foot','dao']);
   await route('east','panorama',['dao','foot','outer','court','east']);
   await route('dao','list',['east','court','outer','foot','dao']); // 已到访也必须连续行走。
   await place('east','panorama');await page.waitForFunction(()=>!!__world.target);
   if(width<500){const r=await page.locator('#game canvas').boundingBox(),x=r.x+r.width*.45,y=r.y+r.height*.6,cdp=await context.newCDPSession(page);
    await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{id:1,x,y}]});await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{id:1,x:x+60,y:y+10}]});await page.waitForTimeout(250);await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});await cdp.detach();
   }else{await page.keyboard.down('ArrowDown');await page.waitForTimeout(250);await page.keyboard.up('ArrowDown')}
   await page.waitForTimeout(500);const a=await state();assert(!a.guide&&!a.target,'手动输入须取消地点带路');await page.waitForTimeout(900);const b=await state();assert.equal(b.map,a.map);assert(Math.hypot(a.x-b.x,a.y-b.y)<3);await shot('manual-cancel');
   // 取消后仍可重新选择活动，并完整跨图抵达。
   await page.evaluate(()=>Store.set('daily',{date:Tasks.today(),ids:['zen','copy','wild'],done:{}}));
   current.dailyFixture='只固定每日任务清单，不移动角色';await click('#btnBag');await click('.tabs button[data-tab="task"]');await click('#taskList button[data-id="zen"]');
   await page.waitForFunction(()=>Game.mg==='zen',null,{timeout});assert.equal(await page.evaluate(()=>__world.mapId),'east');await shot('activity-resumed');await click('#mgExit');
  }
 }
 if(mode==='tree'||mode==='all'){
  const routeOnly=process.env.TREE_ROUTE_ONLY==='1';current.treeRouteOnly=routeOnly;
  // 取景仪器暂停不属于产品等待时间。仅补偿同一导航进度对象的暂停时长，记录全部干预。
  await page.evaluate(()=>{
   window.__p1FramePauses=[];
   window.__p1NavState=()=>{const w=__world,t=w.target,p=w._navProgress,g=Game._taskGuide;return{performanceNow:performance.now(),loopNow:Game.game.loop.now,map:w.mapId,x:w.hero.x,y:w.hero.y,paused:w.scene.isPaused(),active:w.scene.isActive(),target:t?{x:t.x,y:t.y,pathLength:t.path&&t.path.length,guideToken:t.guideToken}:null,progress:p?{x:p.x,y:p.y,at:p.at}:null,guide:g?{map:g.map,key:g.key,token:g.token}:null,velocity:{x:w.hero.body.velocity.x,y:w.hero.body.velocity.y},blocked:{...w.hero.body.blocked},mg:Game.mg}};
   window.__p1PauseFrame=label=>{const w=__world,before=__p1NavState(),record={label,before,afterResume:[]};window.__p1FramePause={world:w,progress:w._navProgress,loopNow:Game.game.loop.now,performanceNow:performance.now(),record};__p1FramePauses.push(record);w.scene.pause()};
   window.__p1ResumeFrame=()=>{const p=window.__p1FramePause,w=__world;if(!p)throw Error('取景暂停记录缺失');if(w!==p.world)throw Error('取景期间发生场景切换');
    const elapsed=Math.max(0,Game.game.loop.now-p.loopNow),sameProgress=!!p.progress&&w._navProgress===p.progress,oldAt=sameProgress?w._navProgress.at:null;
    if(sameProgress)w._navProgress.at+=elapsed;
    p.record.compensation={clock:'Phaser loop.now (World.update time)',loopElapsedMs:elapsed,wallElapsedMs:performance.now()-p.performanceNow,sameProgress,appliedMs:sameProgress?elapsed:0,oldAt,newAt:sameProgress?w._navProgress.at:null};
    w.scene.resume();window.__p1FramePause=null;
   };
  });
  const resumeFrame=async()=>{await page.evaluate(()=>{__world.hero.setDepth(window.__p1Depth);__p1ResumeFrame()});
   for(const delay of [0,250,950]){if(delay)await page.waitForTimeout(delay);await page.evaluate(()=>__p1FramePauses.at(-1).afterResume.push(__p1NavState()))}
   current.framePauses=await page.evaluate(()=>__p1FramePauses);
  };
  const compareTreeOverlap=async(actual,reference)=>page.evaluate(async([a,b])=>{
   const decode=async data=>{const im=new Image();im.src='data:image/png;base64,'+data;await im.decode();const cv=document.createElement('canvas');cv.width=im.width;cv.height=im.height;const c=cv.getContext('2d');c.drawImage(im,0,0);return{width:cv.width,height:cv.height,data:c.getImageData(0,0,cv.width,cv.height).data}};
   const [aa,bb]=await Promise.all([decode(a),decode(b)]);if(aa.width!==bb.width||aa.height!==bb.height)throw Error('参考图尺寸不一致');
   const w=__world,h=w.hero,f=h.frame,source=w.ginkgoOccluder.texture.getSourceImage(),cv=document.createElement('canvas');cv.width=source.width;cv.height=source.height;const c=cv.getContext('2d');c.drawImage(source,0,0);const tree=c.getImageData(0,0,cv.width,cv.height).data;
   const av=document.createElement('canvas');av.width=f.cutWidth;av.height=f.cutHeight;const ac=av.getContext('2d');ac.drawImage(f.source.image,f.cutX,f.cutY,f.cutWidth,f.cutHeight,0,0,f.cutWidth,f.cutHeight);const actor=ac.getImageData(0,0,av.width,av.height).data;
   const camera=w.cameras.main,r=document.querySelector('#game canvas').getBoundingClientRect(),left=h.x-h.displayOriginX,top=h.y-h.displayOriginY,result={overlapScreenPixels:0,overlapDifferences:0,outsideDifferences:0,differences:[],geometry:{canvas:{left:r.left,top:r.top,width:r.width,height:r.height},camera:{x:camera.worldView.x,y:camera.worldView.y,zoom:camera.zoom},actor:{left,top,width:av.width,height:av.height}}};
   for(let y=0;y<aa.height;y++)for(let x=0;x<aa.width;x++){
    const wx=(x+.5-r.left)/camera.zoom+camera.worldView.x,wy=(y+.5-r.top)/camera.zoom+camera.worldView.y,tx=Math.floor(wx),ty=Math.floor(wy),ax=Math.floor(wx-left),ay=Math.floor(wy-top);
    const overlap=tx>=0&&tx<cv.width&&ty>=0&&ty<cv.height&&ax>=0&&ax<av.width&&ay>=0&&ay<av.height&&tree[(ty*cv.width+tx)*4+3]>32&&actor[(ay*av.width+ax)*4+3]>32;
    if(overlap)result.overlapScreenPixels++;const i=(y*aa.width+x)*4;if(aa.data[i]!==bb.data[i]||aa.data[i+1]!==bb.data[i+1]||aa.data[i+2]!==bb.data[i+2]||aa.data[i+3]!==bb.data[i+3]){
     if(overlap)result.overlapDifferences++;else result.outsideDifferences++;
     if(result.differences.length<200)result.differences.push({x,y,worldX:wx,worldY:wy,actorX:ax,actorY:ay,inTreeActorOverlap:overlap,actual:Array.from(aa.data.slice(i,i+4)),reference:Array.from(bb.data.slice(i,i+4))});
    }
   }return result;
  },[actual.toString('base64'),reference.toString('base64')]);
  // 明示独立场景前置，只建立东院入口；之后竹林与禅堂全部走真实 UI 路线。
  if(mode==='tree'){current.sceneFixture='World restart east spawn(62,522)，不计为连续跨图证据';await page.evaluate(()=>Game.game.scene.getScene('World').scene.restart({map:'east',spawn:{x:62,y:522,face:'right'}}));await page.waitForFunction(()=>__world.mapId==='east')}
  await click('#btnMap');await click('#mapBody .mpAct[data-map="east"][data-hot="bamboo"]');await page.waitForFunction(()=>Game.mg==='rain',null,{timeout});await click('#mgExit');await page.waitForFunction(()=>!Game.mg);
  current.bambooExit=await state();await shot('tree-bamboo-exit');
  await page.evaluate(()=>Store.set('daily',{date:Tasks.today(),ids:['zen','copy','wild'],done:{}}));current.dailyFixture='固定 zen 任务，角色位置未修改';
  await traceStart();
  await click('#btnBag');await click('.tabs button[data-tab="task"]');await click('#taskList button[data-id="zen"]');
  if(!routeOnly){
  await page.waitForFunction(()=>__world.hero.x>287&&__world.hero.x<345&&__world.hero.y>435&&__world.hero.y<480,null,{timeout:30000,polling:'raf'});
  // 暂停仅用于取得同一姿态的实际画面与强制前景参考；不移动角色或改路线。
  current.treeSample=await page.evaluate(()=>{const w=__world;__p1PauseFrame('tree-canopy');window.__p1Depth=w.hero.depth;return{x:w.hero.x,y:w.hero.y,depth:w.hero.depth}});
  await page.waitForTimeout(100);await shot('tree-actual');
  try{await page.evaluate(()=>__world.hero.setDepth(100000));await page.waitForTimeout(100);await shot('tree-forced-front-reference')}
  finally{await resumeFrame()}
  }
  await page.waitForFunction(()=>Game.mg==='zen',null,{timeout:30000});current.bambooToZenTrace=await traceEnd();await shot(routeOnly?'tree-unpaused-zen-arrival':'tree-zen-arrival');
  if(routeOnly){current.treeVerdict='仅验证无暂停的真实竹林退出→每日禅堂路线；未取得树冠前后遮挡对照，不可据此宣称树冠视觉验收完成。';current.framePauses=[]}
  else{
  await click('#mgExit');await page.waitForFunction(()=>!Game.mg);
  const fixture=async(spawn,label)=>{current.sceneFixtures=current.sceneFixtures||[];current.sceneFixtures.push({label,map:'east',spawn});await page.evaluate(spawn=>Game.game.scene.getScene('World').scene.restart({map:'east',spawn}),spawn);await page.waitForFunction(()=>__world.mapId==='east'&&__world.ginkgoOccluder&&__world.doorOccluder);await page.waitForTimeout(400)};
  const walk=async(x,y,label)=>{const start=await state(),p=await page.evaluate(([x,y])=>{const c=__world.cameras.main,r=document.querySelector('#game canvas').getBoundingClientRect();return{x:r.left+(x-c.worldView.x)*c.zoom,y:r.top+(y-c.worldView.y)*c.zoom}},[x,y]);
   assert(p.x>=0&&p.x<width&&p.y>=0&&p.y<height,label+' 点击必须在视口内');
   if(width<500)await page.touchscreen.tap(p.x,p.y);else await page.mouse.click(p.x,p.y);
   await page.waitForFunction(({start,x,y})=>__world.mapId==='east'&&!__world.target&&Math.hypot(__world.hero.x-x,__world.hero.y-y)<12&&Math.hypot(__world.hero.x-start.x,__world.hero.y-start.y)>15,{start,x,y},{timeout:15000});
   current.walkSamples=current.walkSamples||[];current.walkSamples.push({label,start,end:await state()});
  };
  // 每段前置单独标识；不以 restart 代替穿行。树前和邻路均真实点击走到。
  await fixture({x:340,y:530,face:'left'},'银杏树干正南短路段前置');await walk(300,522,'tree-front');
  current.treeFront=await page.evaluate(()=>{
   const w=__world,h=w.hero,tree=w.ginkgoOccluder,f=h.frame;
   // 独立读取原始 alpha：必须是人物不透明像素与树前景不透明像素重叠，不能只靠包围盒。
   const actor=document.createElement('canvas');actor.width=f.cutWidth;actor.height=f.cutHeight;const ac=actor.getContext('2d');ac.drawImage(f.source.image,f.cutX,f.cutY,f.cutWidth,f.cutHeight,0,0,f.cutWidth,f.cutHeight);
   const source=tree.texture.getSourceImage(),mask=document.createElement('canvas');mask.width=source.width;mask.height=source.height;const mc=mask.getContext('2d');mc.drawImage(source,0,0);
   const aa=ac.getImageData(0,0,actor.width,actor.height).data,ta=mc.getImageData(0,0,mask.width,mask.height).data;
   const left=h.x-h.displayOriginX,top=h.y-h.displayOriginY;let overlapPixels=0;
   for(let y=0;y<actor.height;y++)for(let x=0;x<actor.width;x++){const tx=Math.round(left+x),ty=Math.round(top+y);if(tx>=0&&tx<mask.width&&ty>=0&&ty<mask.height&&aa[(y*actor.width+x)*4+3]>32&&ta[(ty*mask.width+tx)*4+3]>32)overlapPixels++}
   __p1PauseFrame('tree-front');window.__p1Depth=h.depth;return{x:h.x,y:h.y,heroDepth:h.depth,treeDepth:tree.depth,overlapPixels};
  });
  assert(current.treeFront.heroDepth>current.treeFront.treeDepth,'树前人物必须画在银杏前景之上');
  assert(current.treeFront.overlapPixels>=8,'树前样本必须有至少8个不透明人物像素与树前景实际重叠');
  await page.waitForTimeout(100);await shot('tree-front');
  try{
   const actual=await page.screenshot();await page.evaluate(()=>__world.hero.setDepth(100000));await page.waitForTimeout(100);await shot('tree-front-forced-front-reference');const front=await page.screenshot();
   // 强制置顶同时改变脚下尘埃排序。树与人物真实alpha交集须零差异；树外差异完整记账，不设像素容错。
   current.treeFront.frontComparison=await compareTreeOverlap(actual,front);assert(current.treeFront.frontComparison.overlapScreenPixels>=8,'截图中的人物/树交集必须足够可见');
   assert.equal(current.treeFront.frontComparison.overlapDifferences,0,'树前实际人物在树交集区域须与置顶参考逐像素一致');
   await page.evaluate(()=>__world.hero.setDepth(__world.ginkgoOccluder.depth-1));await page.waitForTimeout(100);await shot('tree-front-forced-behind-reference');const behind=await page.screenshot();
   current.treeFront.behindComparison=await compareTreeOverlap(actual,behind);assert(current.treeFront.behindComparison.overlapDifferences>0,'树前实际人物须在树交集区域与树后参考不同，以证明真实覆盖树干');
  }finally{await resumeFrame()}
  await walk(400,465,'tree-road');
  current.treeRoad=await page.evaluate(()=>{const w=__world;__p1PauseFrame('tree-road');window.__p1Depth=w.hero.depth;return{x:w.hero.x,y:w.hero.y,heroDepth:w.hero.depth,treeDepth:w.ginkgoOccluder.depth}});
  await page.waitForTimeout(100);await shot('tree-road-actual');
  try{
   // 仅取人物区域，避免 UI/钟表等无关画面变化；场景已暂停，参考只改人物深度。
   const clip=await page.evaluate(()=>{const c=__world.cameras.main,r=document.querySelector('#game canvas').getBoundingClientRect(),x=r.left+(__world.hero.x-c.worldView.x)*c.zoom,y=r.top+(__world.hero.y-c.worldView.y)*c.zoom;return{x:Math.max(0,x-25*c.zoom),y:Math.max(0,y-48*c.zoom),width:50*c.zoom,height:54*c.zoom}});
   const actual=await page.screenshot({clip});await page.evaluate(()=>__world.hero.setDepth(100000));await page.waitForTimeout(100);await shot('tree-road-forced-front-reference');const front=await page.screenshot({clip});
   current.treeRoad.identicalToFrontReference=actual.equals(front);assert(current.treeRoad.identicalToFrontReference,'附近道路人物区域应与置顶参考一致，不能被树冠错误遮挡');
  }finally{await resumeFrame()}
  await fixture({x:62,y:522,face:'up'},'月洞门原有分层回归前置');
  await walk(44,410,'door-behind');current.doorBehind=await page.evaluate(()=>({x:__world.hero.x,y:__world.hero.y,heroDepth:__world.hero.depth,doorDepth:__world.doorOccluder.depth}));
  assert(current.doorBehind.heroDepth<current.doorBehind.doorDepth,'门后人物深度须低于月洞门');await shot('door-behind');
  // 从南侧走近门前，停在自动返回入口的 8px 触发范围之外，不关闭真实传送逻辑。
  await fixture({x:44,y:560,face:'up'},'月洞门南侧前景回归前置');await walk(44,530,'door-front');current.doorFront=await page.evaluate(()=>({x:__world.hero.x,y:__world.hero.y,heroDepth:__world.hero.depth,doorDepth:__world.doorOccluder.depth}));
  assert(current.doorFront.heroDepth>current.doorFront.doorDepth,'门前人物深度须高于月洞门');await shot('door-front');
  current.treeVerdict='需人工比较 actual 与 forced-front-reference 及树前、道路、月洞门截图：树冠下上半身应被遮挡，树前完整，门框外观保持原样。参考图是测试仪器画面，不能算产品截图。';
  }
 }
 assert.deepEqual(current.errors,[],'console/pageerror 须为零');current.automationPassed=true;await context.close();context=null;page=null;
 }report.ok=!report.visualReviewRequired;report.automationPassed=true;
}catch(e){report.error=String(e.stack||e);process.exitCode=1;if(page){current.lastState=await page.evaluate(()=>({map:window.__world&&__world.mapId,trace:window.__p1Trace||[],navigation:window.__p1NavState?__p1NavState():null,framePauses:window.__p1FramePauses||[]})).catch(()=>null);const file=path.join(out,prefix+'failure.png');await page.screenshot({path:file}).catch(()=>{});report.failureScreenshot=file}}
finally{fs.writeFileSync(reportFile,JSON.stringify(report,null,2));if(context)await context.close();if(browser)await browser.close();console.log(JSON.stringify({ok:report.ok,automationPassed:report.automationPassed,visualReviewRequired:report.visualReviewRequired,error:report.error},null,2))}
})();

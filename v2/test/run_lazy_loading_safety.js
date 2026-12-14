// 本地分阶段资源回归。单次一个浏览器，所有 case 串行且只使用虚构隔离存档。
// VIEW=desktop|mobile390|mobile375|wide1024；CASES 可用逗号分隔精确 case 名称，省略则全部。
// node v2/test/run_lazy_loading_safety.js http://127.0.0.1:18949/
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),{performance}=require('node:perf_hooks');
const {chromium}=require(require.resolve('playwright',{paths:[path.join(__dirname,'../../test')]}));
const base=new URL(process.argv[2]||'http://127.0.0.1:18949/');
assert.equal(base.protocol,'http:');assert(['127.0.0.1','localhost'].includes(base.hostname));
assert.equal(base.pathname,'/');assert(!base.search&&!base.hash&&!base.username&&!base.password,'仅允许本机根地址');
const monitoredRecordingPath='/audio/bgm/copy-loop-v1.mp3';
const daoRecording='/audio/bgm/kongshan-gui.mp3';
// 从道观进入丹房或观星台会主动销毁原播放器。只有网络、元素和切场记录都能对上才算主动取消。
function confirmedDaoRelease(r,R,base){
 if(!['activity-star','activity-dan'].includes(R.caseName)||r.resourceType!=='media'||r.error!=='net::ERR_ABORTED'||
    r.url!==new URL(daoRecording,base).href||!['activity-entering','activity-running'].includes(r.phase))return false;
 const {network,operations}=R.mediaEvidence;
 const requests=network.filter(t=>t.event==='requestWillBeSent'&&t.url===r.url);
 if(requests.length!==1||requests[0].redirect||R.requests.filter(t=>t.url===r.url).length!==1)return false;
 const events=network.filter(t=>t.requestId===requests[0].requestId);
 const failed=events.find(t=>t.event==='Network.loadingFailed'&&t.canceled&&t.errorText===r.error);
 if(!failed||!events.some(t=>t.event==='Network.responseReceived'&&[200,206].includes(t.status)))return false;
 const old=operations.find(t=>t.event==='remove-src-before'&&t.state.currentSrc===r.url&&t.state.paused&&t.state.readyState>=2);
 if(!old||failed.estimatedWallTimeMs<old.wallTimeMs-5||failed.estimatedWallTimeMs-old.wallTimeMs>1000)return false;
 const after=operations.filter(t=>t.id===old.id&&t.wallTimeMs>=old.wallTimeMs);
 const released=after.some(t=>t.event==='load-before'&&t.state.src===null)&&after.some(t=>t.event==='abort'&&t.state.src===null&&!t.errorCode)&&!after.some(t=>t.event==='error');
 return released&&R.timeline.some(t=>t.phase==='activity-entering'&&t.musicId==='dao')&&R.timeline.some(t=>t.phase==='activity-running'&&'activity-'+t.musicId===R.caseName);
}
const views={desktop:[1280,800],mobile390:[390,844],mobile375:[375,667],wide1024:[1024,572]},view=process.env.VIEW||'desktop';
assert(views[view],'未知视口');const [width,height]=views[view],mobile=width<500;
const out=path.join(__dirname,'../../shots');fs.mkdirSync(out,{recursive:true});
const prefix=`lazy-loading-safety-${Date.now()}-${view}-`,reportFile=path.join(out,prefix+'report.json');
const allCases=[...['foot','outer','court','east','dao','home'].map(x=>'continue-'+x),'looks','change-after-sit','change-after-exercise','status-unlock-toast-coexists','failure-status-unlock-toast-retry',...['cached-activity','cached-panorama','exit-login'].map(x=>'failure-clear-'+x),'panorama-first-render','panorama-failure-retry','panorama-cancel-loading','panorama-activity-cancel','map-webp-fallback','map-double-failure-retry','activity-failure-retry','unrelated-failure-does-not-block-fishing',...['muyu','fishing','bell','sweep','hut','field','copy','zen','rain','taiji','herb','dan','star','qin','jingshi'].map(x=>'activity-'+x),'walking-to-slow-activity','walking-to-slow-panorama-then-activity','cancel-slow-activity','cancel-slow-map','cancel-slow-portal-by-movement','held-key-slow-portal'];
const caseArg=(process.env.CASES||'').trim(),requested=caseArg?[...new Set(caseArg.split(',').map(x=>x.trim()).filter(Boolean))]:allCases.slice();
assert(requested.length>0,'CASES 至少应包含一个 case');assert(requested.every(x=>allCases.includes(x)),'CASES 包含未知 case：'+requested.filter(x=>!allCases.includes(x)).join(', '));
const selected=new Set(requested);
const report={ok:false,base:base.href,viewport:{view,width,height},cases:{},
 selection:{mode:caseArg?'selected':'all',requested,availableCount:allCases.length,notSelected:allCases.filter(x=>!selected.has(x)),executed:[],notExecuted:[]},
 fixture:'每项使用全新非持久 Chromium context；用 dev、days=8 和虚构 yq2t_ 测试数据预置续玩位置、已访问地图或形象，解锁小屋与田仅用于测试。实际入场、换装、带路、活动和退出使用点击或模拟触摸；未读取、清理或写入玩家正式 yq2_ 存档。',
 limitations:'网络故障由本机路由注入，预期 404 单列；移动端为模拟触摸。case 结束前等待非媒体请求空闲；关闭隔离 context 引起的媒体取消不作为场景验证。切场期间录音媒体请求的 ERR_ABORTED 单列未决，并使该 case 和总体失败，不代表已查明原因。地图与角色纹理检查结合截图，须人工检查画面；四套坐姿/晨练仅核验已创建缓存纹理换装后重绘，各活动初始画面另有截图，不代表四套姿势均重新进入场景实测。测试前置不代表独立自然试玩。'};
console.log('REPORT',reportFile);
const positions={foot:{x:240,y:780,face:'up'},outer:{x:220,y:800,face:'up'},court:{x:240,y:780,face:'up'},east:{x:62,y:522,face:'right'},dao:{x:238,y:800,face:'up'},home:{x:240,y:750,face:'up'}};
const lookValues={m_short:'male',m_band:'male',f_buns:'female',f_long:'female'};
(async()=>{
 let browser,context,page,active;
 try{
  browser=await chromium.launch();
  const run=async(name,seed,work)=>{
   if(!selected.has(name))return;
   const R=report.cases[name]={caseName:name,ok:false,errors:[],expectedErrors:[],teardownErrors:[],requests:[],responses:[],teardownResponses:[],finishedRequests:[],failedRequests:[],teardownFailures:[],unsettledRequests:[],audioAbortUnresolved:[],timeline:[],screenshots:{}};active=R;let phase='opening',sequence=0,lastNonMediaChange=performance.now(),closing=false;const requestIds=new WeakMap(),pending=new Map();
   context=await browser.newContext({viewport:{width,height},isMobile:mobile,hasTouch:mobile});page=await context.newPage();page.setDefaultTimeout(15000);
   // 媒体诊断仅记录浏览器原生调用与 CDP 时间戳；不重写 URL、不拦截媒体，也不据此自动放过错误。
   R.mediaEvidence={instrumentation:'HTMLMediaElement.load/removeAttribute 透传原 this、参数、返回值和异常；在首次观察到元素时监听 abort/emptied/error；CDP 与页面时钟均换算为 Unix 毫秒。记录可能带来少量观测开销，不能由同 URL 或时间相近单独认定请求对应。',operations:[],network:[]};
   const cdp=await context.newCDPSession(page),mediaRequestIds=new Map();await cdp.send('Network.enable');
   cdp.on('Network.requestWillBeSent',e=>{try{if(new URL(e.request.url).origin!==base.origin||![monitoredRecordingPath,daoRecording].includes(new URL(e.request.url).pathname))return;mediaRequestIds.set(e.requestId,{timestamp:e.timestamp,wallTime:e.wallTime});R.mediaEvidence.network.push({event:'requestWillBeSent',requestId:e.requestId,url:e.request.url,type:e.type,monotonicSeconds:e.timestamp,wallTimeMs:e.wallTime*1000,redirect:!!e.redirectResponse})}catch(_){}});
   for(const event of ['Network.responseReceived','Network.loadingFinished','Network.loadingFailed'])cdp.on(event,e=>{const start=mediaRequestIds.get(e.requestId);if(start)R.mediaEvidence.network.push({event,requestId:e.requestId,monotonicSeconds:e.timestamp,estimatedWallTimeMs:(start.wallTime+e.timestamp-start.timestamp)*1000,errorText:e.errorText??null,canceled:e.canceled??null,status:e.response?.status??null,mimeType:e.response?.mimeType??null})});
   await page.addInitScript(()=>{
    const proto=HTMLMediaElement.prototype,originalLoad=proto.load,originalRemove=proto.removeAttribute,ids=new WeakMap(),trace=window.__lazyMediaTrace=[];let next=0;
    const stamp=()=>performance.timeOrigin+performance.now(),snap=el=>({src:el.getAttribute('src'),currentSrc:el.currentSrc,readyState:el.readyState,networkState:el.networkState,paused:el.paused});
    const observe=el=>{if(ids.has(el))return ids.get(el);const id=++next;ids.set(el,id);for(const type of ['abort','emptied','error'])el.addEventListener(type,()=>{try{trace.push({event:type,id,wallTimeMs:stamp(),state:snap(el),errorCode:el.error?.code??null})}catch(_){}});return id};
    proto.load=function(...args){let id=null;try{id=observe(this);trace.push({event:'load-before',id,wallTimeMs:stamp(),state:snap(this)})}catch(_){}try{const result=Reflect.apply(originalLoad,this,args);try{trace.push({event:'load-after',id,wallTimeMs:stamp(),state:snap(this)})}catch(_){}return result}catch(e){try{trace.push({event:'load-throw',id,wallTimeMs:stamp(),error:String(e)})}catch(_){}throw e}};
    proto.removeAttribute=function(...args){if(typeof args[0]!=='string'||args[0].toLowerCase()!=='src')return Reflect.apply(originalRemove,this,args);let id=null;try{id=observe(this);trace.push({event:'remove-src-before',id,wallTimeMs:stamp(),state:snap(this)})}catch(_){}try{const result=Reflect.apply(originalRemove,this,args);try{trace.push({event:'remove-src-after',id,wallTimeMs:stamp(),state:snap(this)})}catch(_){}return result}catch(e){try{trace.push({event:'remove-src-throw',id,wallTimeMs:stamp(),error:String(e)})}catch(_){}throw e}};
   });
   const expected=new Set(), allowed=u=>{try{return expected.has(new URL(u).pathname)}catch{return false}};
   page.on('console',m=>{if(m.type()!=='error')return;const item={text:m.text(),url:m.location().url||'',atMs:performance.now(),phase};(closing?R.teardownErrors:allowed(item.url)?R.expectedErrors:R.errors).push(item)});
   page.on('pageerror',e=>(closing?R.teardownErrors:R.errors).push({text:String(e),atMs:performance.now(),phase}));
   page.on('request',r=>{const id=++sequence,atMs=performance.now(),item={id,url:r.url(),method:r.method(),resourceType:r.resourceType(),atMs,phase};requestIds.set(r,id);R.requests.push(item);if(item.resourceType!=='media'){pending.set(r,item);lastNonMediaChange=atMs}});
   page.on('response',r=>(closing?R.teardownResponses:R.responses).push({id:requestIds.get(r.request())??null,url:r.url(),status:r.status(),resourceType:r.request().resourceType(),atMs:performance.now(),phase,expected:allowed(r.url())}));
   page.on('requestfinished',r=>{const atMs=performance.now();R.finishedRequests.push({id:requestIds.get(r)??null,url:r.url(),resourceType:r.resourceType(),atMs,phase});if(pending.delete(r))lastNonMediaChange=atMs});
   page.on('requestfailed',r=>{const atMs=performance.now(),entry={id:requestIds.get(r)??null,url:r.url(),error:r.failure()?.errorText||'unknown',resourceType:r.resourceType(),atMs,phase,expected:allowed(r.url())};(closing?R.teardownFailures:R.failedRequests).push(entry);if(pending.delete(r))lastNonMediaChange=atMs});
   await page.addInitScript(values=>{for(const [key,value] of Object.entries(values))localStorage.setItem('yq2t_'+key,JSON.stringify(value))},seed);
   const click=async sel=>{
    if(sel.startsWith('#mapBody ')){
     await page.locator('#map').waitFor({state:'visible'});
     if(await page.locator('#mapDirectoryToggle').getAttribute('aria-expanded')==='false')await click('#mapDirectoryToggle');
    }
    const el=page.locator(sel).first();await el.waitFor({state:'visible'});if(mobile)await el.tap();else await el.click()};
   const shot=async label=>{const file=path.join(out,`${prefix}${name}-${label}.png`);await page.screenshot({path:file});R.screenshots[label]=file};
   const mark=async label=>{phase=label;const atMs=performance.now(),musicId=await page.evaluate(()=>window.Sfx?.musicId??null).catch(()=>null);R.timeline.push({phase:label,atMs,musicId,observedAtMs:performance.now()})};
   const classifyAudioAbort=()=>{const phases=new Set(['activity-entering','activity-running','activity-exiting','world-after-activity','exit-entering','exit-confirm','exit-accepting','after-exit']);R.audioAbortUnresolved=R.failedRequests.filter(r=>{try{const u=new URL(r.url);return !r.expected&&u.origin===base.origin&&u.pathname===monitoredRecordingPath&&r.resourceType==='media'&&r.error==='net::ERR_ABORTED'&&phases.has(r.phase)}catch{return false}})};
   const settleNonMedia=async()=>{const started=performance.now(),deadline=started+10000;while(pending.size||performance.now()-Math.max(started,lastNonMediaChange)<300){if(performance.now()>=deadline){R.unsettledRequests=[...pending.values()];throw Error('非媒体请求在 10 秒内未结束或未达到空闲状态')}await page.waitForTimeout(50)}};
   const state=()=>page.evaluate(()=>{
    const w=window.__world,g=window.Game,shown=id=>{const el=document.getElementById(id);return !!el&&!el.classList.contains('hidden')},size=s=>!s?null:typeof s.size==='number'?s.size:Array.isArray(s.entries)?s.entries.length:null;
    let l=null,textures=null;try{l=g?.game?.scene?.getScene('Boot')?.load||null;textures=g?.game?.textures||null}catch(_){}
    const keys=['map_foot','map_outer','map_court','bg_hall','fish_jil','fish_jin','fish_ji','fish_qing','fish_mo'],exists={};for(const key of keys)exists[key]=textures?textures.exists(key):null;
    const t=w&&w.target;return{started:!!g&&g.started,mg:g&&g.mg,map:w&&w.mapId,x:w&&w.hero&&w.hero.x,y:w&&w.hero&&w.hero.y,
     login:shown('login'),look:shown('lookPicker'),mapOpen:shown('map'),exit:shown('exitConfirm'),toast:document.getElementById('toast')?.textContent,assetStatus:{visible:shown('assetStatus'),text:document.getElementById('assetStatus')?.textContent??null},
     assets:{waiting:!!g?!!g._assetWait:null,waitCancelled:!!g?!!g._assetWait?.cancelled:null,textures:exists,loader:l?{isLoading:typeof l.isLoading==='function'?l.isLoading():null,list:size(l.list),inflight:size(l.inflight),processing:size(l.processing),queue:size(l.queue),totalToLoad:l.totalToLoad??null,totalFailed:l.totalFailed??null,totalComplete:l.totalComplete??null}:null},
     navigation:{version:g?._navVersion??null,guide:!!g?!!g._taskGuide:null,guideMap:g?._taskGuide?.map??null,target:t?{x:t.x??null,y:t.y??null,remaining:Array.isArray(t.path)?t.path.length:null}:null,portalTransition:!!w?!!w._routeTransition:null}}});
   const assertWorld=async map=>{const s=await state();assert.equal(s.map,map);assert(s.started&&!s.mg);const tex=await page.evaluate(()=>{const w=window.__world,t=w.textures.get(w.M.key),im=t&&t.getSourceImage();return {key:t&&t.key,width:im&&(im.naturalWidth||im.width),height:im&&(im.naturalHeight||im.height),visibleMap:w.children.list.some(x=>x.active&&x.visible&&x.alpha>0&&x.texture?.key===w.M.key),missing:w.children.list.filter(x=>x.visible!==false&&x.texture&&x.texture.key==='__MISSING').map(x=>x.type)}});assert.equal(tex.key,'map_'+map);assert(tex.width>0&&tex.height>0,'地图实际图像必须存在');assert(tex.visibleMap,'世界应实际显示当前地图纹理');assert.deepEqual(tex.missing,[],'世界图像不得丢失纹理');R.world=tex};
   const load=async()=>{const u=new URL(base);u.search='?dev&days=8&date=2026-11-13&hour=10';await page.goto(u.href,{waitUntil:'domcontentloaded'});await page.waitForFunction(()=>window.__booted,null,{timeout:30000});assert.equal(await page.evaluate(()=>Store.NS),'yq2t_');assert.deepEqual(await page.evaluate(()=>Object.keys(localStorage).filter(k=>k.startsWith('yq2_'))),[]);R.mediaEvidence.activeSource=await page.evaluate(()=>Sfx.RECORDED_TRACKS.copy.src);assert.equal(new URL(R.mediaEvidence.activeSource,base).pathname,monitoredRecordingPath,'媒体探针必须对应当前运行音轨')};
   const enter=async()=>{await click('#enter');await page.waitForFunction(()=>Game.started&&window.__world&&__world.hero,null,{timeout:30000});if(await page.locator('#tripSkip').isVisible())await click('#tripSkip');if(await page.locator('#coachOk').isVisible())await click('#coachOk');if(await page.locator('#daoGuide').isVisible())await click('#daoSkip');await mark('world-entered')};
   try{await work({R,expected,click,shot,mark,state,assertWorld,load,enter});await settleNonMedia();assert.deepEqual(await page.evaluate(()=>Object.keys(localStorage).filter(k=>k.startsWith('yq2_'))),[]);
    R.mediaEvidence.operations=await page.evaluate(()=>window.__lazyMediaTrace||[]).catch(()=>[]);
    // 最后一次 await 之后同步完成分类、断言和收尾标记，避免异步空档漏掉请求失败。
    classifyAudioAbort();assert.deepEqual(R.errors,[],'不得有非预期 console/pageerror');assert(!R.responses.some(r=>r.status>=400&&!r.expected),'不得有非预期 HTTP 错误');
    R.releasedMedia=R.failedRequests.filter(r=>confirmedDaoRelease(r,R,base));
    assert(!R.failedRequests.some(r=>!r.expected&&!R.releasedMedia.includes(r)&&!R.audioAbortUnresolved.includes(r)),'不得有其他非预期网络失败');
    if(R.audioAbortUnresolved.length){R.error='切场期间录音媒体请求中止原因未决，需进一步查证';R.status='audioAbortUnresolved'}else R.ok=true;
    closing=true;phase='teardown'}
   catch(e){R.error=String(e.stack||e);R.errorAtMs=performance.now();R.failureState=await state().catch(()=>null);if(name==='activity-failure-retry')R.validTrace=await page.evaluate(()=>window.__lazyValidTrace||[]).catch(()=>[]);if(name.startsWith('walking-to-slow-'))R.inputTrace=await page.evaluate(()=>window.__lazyWalkingInputs||[]).catch(()=>[]);if(name==='failure-clear-exit-login')R.exitClickTrace=await page.evaluate(()=>window.__lazyExitClick||[]).catch(()=>[]);await shot('failure').catch(()=>{});await settleNonMedia().catch(error=>{R.settleError=String(error);R.unsettledRequests=[...pending.values()]});R.mediaEvidence.operations=await page.evaluate(()=>window.__lazyMediaTrace||[]).catch(()=>[]);classifyAudioAbort();closing=true;phase='teardown'}
   finally{closing=true;phase='teardown';await context.close();context=null;page=null}
  };
  const seed=(map='foot')=>({nick:'山中测试客',look:{id:'m_short',gender:'male',skin:'light'},last_pos:{map,...positions[map]},visited:Object.keys(positions),coach_done:1,visits:1,robe_seen:['cream','greyblue','tea']});
  // 记录 mapCv 实际绘制的纹理源；不改变 drawImage 的 this、参数、返回值和异常。
  const observePanorama=async()=>page.evaluate(()=>{const proto=CanvasRenderingContext2D.prototype,original=proto.drawImage,draws=window.__lazyPanoramaDraws=[];
   proto.drawImage=function(...args){if(this.canvas?.id==='mapCv')try{for(const id of ['foot','outer','court','east','dao','home']){const key='map_'+id,t=Game.game.textures;if(t.exists(key)){const tex=t.get(key),im=tex.getSourceImage();if(im===args[0]&&!draws.some(x=>x.key===key))draws.push({key,actualKey:tex.key,width:im.naturalWidth||im.width,height:im.naturalHeight||im.height,atPageMs:performance.now()})}}}catch(_){}return Reflect.apply(original,this,args)};
  });
  const verifyPanorama=async R=>{await page.locator('#map').waitFor({state:'visible',timeout:30000});await page.waitForFunction(()=>['foot','outer','court','east','dao','home'].every(id=>(window.__lazyPanoramaDraws||[]).some(x=>x.key==='map_'+id&&x.actualKey===x.key&&x.width>0&&x.height>0)),null,{timeout:30000});R.panoramaDraws=await page.evaluate(()=>window.__lazyPanoramaDraws||[]);assert.equal(new Set(R.panoramaDraws.map(x=>x.key)).size,6,'六张地图必须由全景画布实际绘制真实纹理')};
  const captureCamera=()=>page.evaluate(()=>{const c=window.__world?.cameras.main,f=c?.fadeEffect;return{visible:c?.visible??null,alpha:c?.alpha??null,fadeRunning:!!f?.isRunning,fadeProgress:f?.progress??null,fadeDirection:f?.direction??null}});
  const assertLoadingStatus=async()=>{const status=page.locator('#assetStatus');await status.waitFor({state:'visible',timeout:10000});assert(/正在准备|正在加载|正在载入/.test(await status.textContent()),'独立资源状态须显示正在加载提示')};
  const waitFailureStatus=()=>page.waitForFunction(()=>{const e=document.getElementById('assetStatus');return !!e&&!e.classList.contains('hidden')&&/暂时没有载入|未能|失败|网络|重试|再试/.test(e.textContent||'')},null,{timeout:30000});
  const statusLayout=()=>page.evaluate(()=>{const bounds=e=>{const r=e.getBoundingClientRect();return{id:e.id||e.getAttribute('aria-label')||e.textContent,left:r.left,right:r.right,top:r.top,bottom:r.bottom,width:r.width,height:r.height}},visible=e=>{if(!e.getClientRects().length)return false;for(let p=e;p;p=p.parentElement){const s=getComputedStyle(p);if(s.display==='none'||s.visibility==='hidden'||Number(s.opacity)===0)return false}const r=e.getBoundingClientRect();return r.width>0&&r.height>0&&r.right>0&&r.bottom>0&&r.left<innerWidth&&r.top<innerHeight};return{status:bounds(document.getElementById('assetStatus')),toast:bounds(document.getElementById('toast')),buttons:[...document.querySelectorAll('button')].filter(visible).map(bounds)}});
  const assertStatusLayout=R=>{const overlaps=(a,b)=>a.left<b.right&&a.right>b.left&&a.top<b.bottom&&a.bottom>b.top;assert(!overlaps(R.layout.status,R.layout.toast),'独立状态和解锁提示不能相互遮挡');R.overlaps=R.layout.buttons.filter(b=>overlaps(R.layout.status,b)||overlaps(R.layout.toast,b));assert.deepEqual(R.overlaps,[],'独立状态与解锁提示不得遮挡可见按钮')};
  await run('status-unlock-toast-coexists',{...seed('outer'),last_pos:{map:'outer',x:188,y:280,face:'up'},robe_seen:['cream']},async({R,shot,load,enter,assertWorld,state})=>{
   let release,seen,held=false;const blocked=new Promise(r=>release=r),requested=new Promise(r=>seen=r);
   try{await load();await enter();await assertWorld('outer');await page.route('**/assets/map_court.webp',async route=>{seen();await blocked;await route.continue().catch(()=>{})});await page.keyboard.down('ArrowUp');held=true;await Promise.race([requested,new Promise((_,reject)=>setTimeout(()=>reject(Error('未观察到门口慢加载')),15000))]);await assertLoadingStatus();
    await page.waitForFunction(()=>{const t=document.getElementById('toast');return t?.classList.contains('on')&&/解锁新袍色/.test(t.textContent||'')&&Number(getComputedStyle(t).opacity)>.9},null,{timeout:6000});
    R.layout=await statusLayout();assertStatusLayout(R);await shot('status-and-unlock-toast');
    await page.waitForFunction(()=>!document.getElementById('toast').classList.contains('on'),null,{timeout:8000});await assertLoadingStatus();R.afterToast=await state();assert(R.afterToast.assets.waiting&&R.afterToast.assetStatus.visible,'解锁提示消失后加载状态应继续可见');await shot('status-after-toast');
    const response=page.waitForResponse(r=>new URL(r.url()).pathname==='/assets/map_court.webp',{timeout:15000});release();await response;await page.waitForFunction(()=>window.__world?.mapId==='court'&&Game.started,null,{timeout:30000});await page.keyboard.up('ArrowUp');held=false;R.arrived=await state();assert(!R.arrived.assetStatus.visible,'加载结束后状态须消失');await shot('status-cleared');
   }catch(error){R.immediateFailureState=await state().catch(()=>null);await shot('immediate-failure').catch(()=>{});throw error}finally{release();if(held)await page.keyboard.up('ArrowUp').catch(()=>{})}
  });
  await run('failure-status-unlock-toast-retry',{...seed('outer'),last_pos:{map:'outer',x:188,y:280,face:'up'},robe_seen:['cream']},async({R,expected,shot,load,enter,assertWorld,state})=>{
   let release,seen,held=null;const blocked=new Promise(r=>release=r),requested=new Promise(r=>seen=r);
   try{for(const p of ['/assets/map_court.webp','/assets/map_court.png']){expected.add(p);await page.route('**'+p,route=>route.fulfill({status:404,body:''}))}
    await load();await enter();await assertWorld('outer');await page.keyboard.down('ArrowUp');held='ArrowUp';await waitFailureStatus();await page.keyboard.up(held);held=null;
    await page.waitForFunction(()=>{const t=document.getElementById('toast');return t?.classList.contains('on')&&/解锁新袍色/.test(t.textContent||'')&&Number(getComputedStyle(t).opacity)>.9},null,{timeout:6000});
    R.failure=await state();assert(R.failure.started&&R.failure.map==='outer'&&!R.failure.assets.waiting&&R.failure.assetStatus.visible&&/未能|失败|重试|再试|没有载入/.test(R.failure.assetStatus.text||''),'失败状态应独立显示并结束等待');for(const p of ['/assets/map_court.webp','/assets/map_court.png'])assert(R.responses.some(x=>new URL(x.url).pathname===p&&x.expected&&x.status===404),'须观察到注入故障 '+p);
    R.layout=await statusLayout();assertStatusLayout(R);await shot('failure-and-unlock-toast');
    for(const p of ['/assets/map_court.webp','/assets/map_court.png']){await page.unroute('**'+p);expected.delete(p)}await page.route('**/assets/map_court.webp',async route=>{seen();await blocked;await route.continue().catch(()=>{})});
    await page.keyboard.down('ArrowDown');held='ArrowDown';await page.waitForFunction(()=>{const w=window.__world,s=w?.hots?.find(h=>h.id==='gate');return !!s&&w.portalDistance(s)>20},null,{timeout:10000});await page.keyboard.up(held);held=null;await page.keyboard.down('ArrowUp');held='ArrowUp';await Promise.race([requested,new Promise((_,reject)=>setTimeout(()=>reject(Error('重试未发出延迟地图请求')),15000))]);await assertLoadingStatus();await page.waitForTimeout(3500);await assertLoadingStatus();R.retryWaiting=await state();assert(R.retryWaiting.assets.waiting&&R.retryWaiting.assetStatus.visible,'旧失败提示计时不得清除新的加载状态');await shot('retry-status-after-old-timer');
    const response=page.waitForResponse(r=>new URL(r.url()).pathname==='/assets/map_court.webp',{timeout:15000});release();await response;await page.waitForFunction(()=>window.__world?.mapId==='court'&&Game.started,null,{timeout:30000});await page.keyboard.up(held);held=null;R.arrived=await state();assert(!R.arrived.assetStatus.visible,'重试成功后状态应消失');await shot('retry-arrived');
   }catch(error){R.immediateFailureState=await state().catch(()=>null);await shot('immediate-failure').catch(()=>{});throw error}finally{release();if(held)await page.keyboard.up(held).catch(()=>{})}
  });
  // 缓存预热及普通 toast 是隔离测试前置；activity 情况直接调用入口，不代表自然行走。
  for(const mode of ['cached-activity','cached-panorama','exit-login'])await run('failure-clear-'+mode,{...seed('court'),last_pos:{map:'court',x:115,y:632,face:'left'}},async({R,expected,click,shot,mark,load,enter,assertWorld,state})=>{
   R.fixture='隔离 context：直接调用资源门预热已缓存资源，并注入不属于游戏任何提示作用域的普通 toast；撞钟活动通过 Game.startMinigame 直接调用入口，地图及离开使用真实按钮。故障通过真实钓鱼按钮与 404 路由触发，不代表自然游玩路线。';
   await load();await enter();await assertWorld('court');
   if(mode==='exit-login')await page.evaluate(()=>{const trace=window.__lazyExitClick=[],ids=new WeakMap();let seq=0;const snap=()=>{const s=document.getElementById('assetStatus'),t=document.getElementById('toast'),css=s&&getComputedStyle(s);return{atPageMs:performance.now(),statusVisible:!!s&&!s.classList.contains('hidden')&&css.display!=='none'&&css.visibility!=='hidden',statusText:s?.textContent??null,started:!!Game.started,toastOn:!!t?.classList.contains('on'),toastText:t?.textContent??null}};
    document.addEventListener('click',e=>{if(!e.target?.closest?.('#exitAccept'))return;const id=++seq;ids.set(e,id);trace.push({phase:'capture-before-target',id,trusted:e.isTrusted,...snap()})},true);
    document.addEventListener('click',e=>{if(!ids.has(e))return;trace.push({phase:'bubble-after-target',id:ids.get(e),trusted:e.isTrusted,...snap()})});
   });
   if(mode!=='exit-login'){R.prewarm=await page.evaluate(async mode=>{const files=mode==='cached-activity'?activityAssets('bell'):Object.keys(MAPS).map(id=>mapAssets(id)[0]);const ok=await Game.assetGate.ensure(files);return{ok,ready:Game.assetsReady(files),keys:files.map(f=>f.key)}},mode);assert(R.prewarm.ok&&R.prewarm.ready,'隔离前置必须确实预热目标资源')}
   await page.evaluate(()=>Game.ui.toast('隔离测试普通提示，须保留',15000,{}));expected.add('/assets/fish/fish_ji.png');await page.route('**/assets/fish/fish_ji.png',route=>route.fulfill({status:404,body:''}));await page.waitForFunction(()=>{const a=document.getElementById('act');return !a.classList.contains('hidden')&&/钓鱼/.test(a.textContent||'')},null,{timeout:10000});await mark('activity-entering');await click('#act');await waitFailureStatus();const observedAt=performance.now();
   R.before=await state();assert(R.before.assetStatus.visible&&!R.before.assets.waiting&&/没有载入|失败|重试|再试/.test(R.before.assetStatus.text||''),'须先真实观察失败状态');assert(R.responses.some(x=>new URL(x.url).pathname==='/assets/fish/fish_ji.png'&&x.expected&&x.status===404),'须观察钓鱼资源 404');assert(await page.locator('#toast').evaluate(e=>e.classList.contains('on')&&e.textContent.includes('隔离测试普通提示，须保留')),'失败时普通 toast 应保留');
   if(mode==='cached-activity'){await page.evaluate(()=>Game.startMinigame('bell'));await page.waitForFunction(()=>Game.mg==='bell'&&Game.game.scene.isActive(Game.MG.bell),null,{timeout:10000})}
   else if(mode==='cached-panorama'){await click('#btnMap');await page.locator('#map').waitFor({state:'visible',timeout:10000})}
   else{await click('#btnExit');await click('#exitAccept');await page.locator('#login').waitFor({state:'visible',timeout:10000})}
   R.after=await state();R.elapsedMs=performance.now()-observedAt;
   if(mode==='exit-login'){R.exitClickTrace=await page.evaluate(()=>window.__lazyExitClick||[]);const before=R.exitClickTrace.find(x=>x.phase==='capture-before-target'&&x.trusted),after=before&&R.exitClickTrace.find(x=>x.phase==='bubble-after-target'&&x.trusted&&x.id===before.id);assert(before&&after,'须记录同一次可信确认离开点击的捕获与冒泡阶段');assert(before.started&&before.statusVisible&&/没有载入|失败|重试|再试/.test(before.statusText||''),'确认离开点击发生时失败提示必须仍然显示');assert(!after.started&&!after.statusVisible&&!after.statusText,'同一点击处理完毕必须立即清除失败状态并退出');assert(before.toastOn&&after.toastOn&&before.toastText?.includes('隔离测试普通提示，须保留')&&after.toastText===before.toastText,'同一点击前后普通提示须保留')}
   else assert(R.elapsedMs<2500,'须在失败状态自然过期前完成目标操作，避免把计时清除误判为成功');
   assert(!R.after.assetStatus.visible&&!R.after.assetStatus.text,'进入缓存目标或退出后旧失败状态应立即清除');assert(await page.locator('#toast').evaluate(e=>e.classList.contains('on')&&e.textContent.includes('隔离测试普通提示，须保留')),'清除资源状态不得误删普通 toast');await shot('failure-cleared-toast-preserved');
  });
  await run('panorama-first-render',seed('foot'),async({R,click,shot,load,enter,assertWorld})=>{
   await load();await enter();await assertWorld('foot');assert.equal(await page.evaluate(()=>Game.game.textures.exists('map_east')),false,'首次打开前东院应未缓存');await observePanorama();await click('#btnMap');await verifyPanorama(R);await shot('six-real-map-thumbnails');
  });
  await run('panorama-failure-retry',seed('foot'),async({R,expected,click,shot,load,enter,assertWorld,state})=>{
   await load();await enter();await assertWorld('foot');await observePanorama();
   for(const p of ['/assets/map_east.webp','/assets/map_east.png']){expected.add(p);await page.route('**'+p,route=>route.fulfill({status:404,body:''}))}
   const failed=page.waitForResponse(r=>new URL(r.url()).pathname==='/assets/map_east.png'&&r.status()===404);
   await click('#btnMap');await page.locator('#map').waitFor({state:'visible'});await failed;
   await page.waitForFunction(()=>!Game.game.scene.getScene('Boot').load.isLoading(),null,{timeout:30000});
   for(const p of ['/assets/map_east.webp','/assets/map_east.png'])assert(R.responses.some(x=>new URL(x.url).pathname===p&&x.expected&&x.status===404),'须观察到注入故障 '+p);
   R.failedState=await state();assert(R.failedState.started&&R.failedState.map==='foot'&&!R.failedState.mg&&R.failedState.mapOpen&&!R.failedState.assetStatus.visible&&!R.failedState.assets.waiting,'东院图失败不关闭地图、不阻塞目录或切换世界');await assertWorld('foot');R.failedCamera=await captureCamera();assert(!await page.evaluate(()=>Game.game.textures.exists('map_east')));await shot('map-with-missing-thumbnail');await click('#mapClose');await assertWorld('foot');
   for(const p of ['/assets/map_east.webp','/assets/map_east.png']){await page.unroute('**'+p);expected.delete(p)}
   await click('#btnMap');await verifyPanorama(R);await shot('retry-six-thumbnails');
  });
  await run('panorama-cancel-loading',seed('foot'),async({R,click,shot,load,enter,assertWorld,state})=>{
   let release,seen;const blocked=new Promise(r=>release=r),requested=new Promise(r=>seen=r);
   try{await load();await enter();await assertWorld('foot');await observePanorama();await page.route('**/assets/map_east.webp',async route=>{seen();await blocked;await route.continue().catch(()=>{})});
    await click('#btnMap');await Promise.race([requested,new Promise((_,reject)=>setTimeout(()=>reject(Error('首次打开全景未请求东院地图')),15000))]);await page.locator('#map').waitFor({state:'visible'});R.waiting=await state();assert(R.waiting.started&&R.waiting.map==='foot'&&!R.waiting.mg&&R.waiting.mapOpen&&!R.waiting.assets.waiting&&!R.waiting.assetStatus.visible,'全景立即展开，原世界保留，缩略图不得阻塞');await assertWorld('foot');R.waitCamera=await captureCamera();await shot('map-with-pending-east');
    await page.keyboard.press('Escape');R.cancelled=await state();assert(R.cancelled.started&&R.cancelled.map==='foot'&&!R.cancelled.mg&&!R.cancelled.mapOpen&&!R.cancelled.exit&&!R.cancelled.assets.waiting&&!R.cancelled.assetStatus.visible,'Esc 应取消等待、清除加载状态且不打开退出弹层');await assertWorld('foot');R.cancelCamera=await captureCamera();await shot('cancelled-world');
    const response=page.waitForResponse(r=>new URL(r.url()).pathname==='/assets/map_east.webp',{timeout:15000});release();await response;await page.waitForFunction(()=>!Game.game.scene.getScene('Boot').load.isLoading(),null,{timeout:30000});await page.waitForTimeout(300);R.afterRelease=await state();assert(!R.afterRelease.mapOpen&&R.afterRelease.started&&R.afterRelease.map==='foot'&&!R.afterRelease.mg,'取消后迟到资源不得打开地图');
    await click('#btnMap');await verifyPanorama(R);await shot('opened-after-cancel');
   }catch(error){R.immediateFailureState=await state().catch(()=>null);R.panoramaDraws=await page.evaluate(()=>window.__lazyPanoramaDraws||[]).catch(()=>[]);await shot('immediate-failure').catch(()=>{});throw error}finally{release()}
  });
  await run('panorama-activity-cancel',{...seed('court'),last_pos:{map:'court',x:115,y:632,face:'left'}},async({R,click,shot,mark,load,enter,state})=>{
   let release,seen;const blocked=new Promise(r=>release=r),requested=new Promise(r=>seen=r);
   try{await load();await enter();await page.waitForFunction(()=>/钓鱼/.test(document.getElementById('act')?.textContent||'')&&!document.getElementById('act').classList.contains('hidden'),null,{timeout:10000});await mark('activity-entering');await click('#act');await page.waitForFunction(()=>Game.mg==='fishing'&&Game.game.scene.isActive(Game.MG.fishing),null,{timeout:30000});await mark('activity-running');
    await page.route('**/assets/map_east.webp',async route=>{seen();await blocked;await route.continue().catch(()=>{})});await click('#mgMap');await Promise.race([requested,new Promise((_,reject)=>setTimeout(()=>reject(Error('活动内全景未请求东院地图')),15000))]);
    await page.locator('#map').waitFor({state:'visible'});R.waiting=await state();R.sceneWhileWaiting=await page.evaluate(()=>({paused:Game.game.scene.isPaused(Game.MG.fishing),active:Game.game.scene.isActive(Game.MG.fishing),visible:Game.game.scene.getScene(Game.MG.fishing).scene.isVisible(),missing:Game.game.scene.getScene(Game.MG.fishing).children.list.filter(o=>o.texture?.key==='__MISSING').length}));
    assert(R.waiting.mg==='fishing'&&R.waiting.mapOpen&&!R.waiting.assets.waiting&&!R.waiting.assetStatus.visible&&R.sceneWhileWaiting.paused&&R.sceneWhileWaiting.visible&&R.sceneWhileWaiting.missing===0,'全景等待时钓鱼应暂停且场景保留');await shot('fishing-paused-during-map-load');
    await page.keyboard.press('Escape');R.cancelled=await state();R.sceneAfterCancel=await page.evaluate(()=>({active:Game.game.scene.isActive(Game.MG.fishing),paused:Game.game.scene.isPaused(Game.MG.fishing)}));assert(R.cancelled.mg==='fishing'&&!R.cancelled.mapOpen&&!R.cancelled.exit&&!R.cancelled.assets.waiting&&!R.cancelled.assetStatus.visible&&R.sceneAfterCancel.active&&!R.sceneAfterCancel.paused,'取消后应清除状态并恢复钓鱼且不弹退出确认');await shot('fishing-resumed-after-cancel');
    const response=page.waitForResponse(r=>new URL(r.url()).pathname==='/assets/map_east.webp',{timeout:15000});release();await response;await page.waitForFunction(()=>!Game.game.scene.getScene('Boot').load.isLoading(),null,{timeout:30000});await page.waitForTimeout(300);R.afterRelease=await state();assert(R.afterRelease.mg==='fishing'&&!R.afterRelease.mapOpen,'取消后迟到资源不得打开全景');
   }catch(error){R.immediateFailureState=await state().catch(()=>null);await shot('immediate-failure').catch(()=>{});throw error}finally{release()}
  });
  // 使用虚构存档验证五地图续玩与当前地图纹理；不声称走遍自然路线。
  for(const map of Object.keys(positions))await run('continue-'+map,seed(map),async({R,shot,assertWorld,load,enter,state})=>{await load();await enter();await page.waitForTimeout(500);await assertWorld(map);R.state=await state();await shot('world')});
  // 真实选角预览、进入后通过山中记更换四套访客；画布像素须非空。
  await run('looks',{coach_done:1,robe_seen:['cream','greyblue','tea']},async({R,click,shot,load,assertWorld})=>{
   await load();await page.fill('#nick','山中测试客');await click('#enter');await page.locator('#lookPicker').waitFor({state:'visible'});
   R.previews={};for(const id of Object.keys(lookValues)){await click(`[data-look-id="${id}"]`);const info=await page.locator(`[data-look-id="${id}"] canvas`).evaluate(c=>({alpha:[...c.getContext('2d').getImageData(0,0,c.width,c.height).data].filter((_,i)=>i%4===3).some(a=>a>0),width:c.width,height:c.height}));assert(info.alpha&&info.width>0&&info.height>0,`${id} 预览不得为空`);R.previews[id]=info}await shot('four-previews');
   await click('[data-look-id="m_short"]');await click('#lookConfirm');await page.waitForFunction(()=>Game.started&&window.__world&&__world.hero,null,{timeout:30000});if(await page.locator('#tripSkip').isVisible())await click('#tripSkip');if(await page.locator('#coachOk').isVisible())await click('#coachOk');await assertWorld('foot');
   R.changed=[];for(const id of Object.keys(lookValues)){await click('#btnBag');await click('#bag .tabs [data-tab="robe"]');await click('#lookOpen');await click(`[data-look-id="${id}"]`);await click('#lookConfirm');assert.equal(await page.evaluate(()=>Look.current()?.id),id);await click('#bag .x');await assertWorld('foot');
    const hash=await page.evaluate(()=>{const t=__world.robe.tex.getSourceImage(),data=t.getContext('2d').getImageData(0,0,t.width,t.height).data;let h=2166136261;for(const x of data)h=Math.imul(h^x,16777619);return h>>>0});R.changed.push({id,hash});await shot('changed-'+id)}
   assert.equal(new Set(R.changed.map(x=>x.hash)).size,4,'四套换装后的行走纹理应各不相同');
  });
  // 分别创建坐姿/晨练纹理，再退出活动、逐套换装，校验缓存姿势实际重绘。
  for(const pose of [
   {name:'sit',map:'east',spawn:{x:388,y:390,face:'up'},hot:'zen',mg:'zen',texture:'hero_sit'},
   {name:'exercise',map:'dao',spawn:{x:210,y:466,face:'up'},hot:'taiji',mg:'taiji',texture:'hero_lian'}
  ])await run('change-after-'+pose.name,{...seed(pose.map),last_pos:{map:pose.map,...pose.spawn}},async({R,click,shot,mark,load,enter,assertWorld})=>{
   await load();await enter();await assertWorld(pose.map);await click('#btnMap');await mark('activity-entering');await click(`#mapBody .mpAct[data-map="${pose.map}"][data-hot="${pose.hot}"]`);
   await page.waitForFunction(({mg,key})=>Game.mg===mg&&Robe.RobeTex._shared?.[key],{mg:pose.mg,key:pose.texture},{timeout:120000});await page.locator('#mg').waitFor({state:'visible'});await mark('activity-running');await shot('pose-created');await mark('activity-exiting');await click('#mgExit');await page.waitForFunction(()=>!Game.mg);await mark('world-after-activity');await assertWorld(pose.map);await page.waitForTimeout(2400);
   R.changed=[];for(const id of Object.keys(lookValues)){
    await click('#btnBag');await click('#bag .tabs [data-tab="robe"]');await click('#lookOpen');await click(`[data-look-id="${id}"]`);await click('#lookConfirm');
    const value=await page.evaluate(key=>{const t=Robe.RobeTex._shared[key],c=t?.tex?.getSourceImage();if(!c||typeof c.getContext!=='function')return null;const data=c.getContext('2d').getImageData(0,0,c.width,c.height).data;let h=2166136261;for(const x of data)h=Math.imul(h^x,16777619);return{current:Look.current()?.id,walk:Robe.RobeTex._shared.hero?.lookSig,pose:t.lookSig,hash:h>>>0}},pose.texture);
    assert(value,`${pose.texture} 纹理必须存在`);assert.equal(value.current,id);assert.equal(value.walk,id+':light');assert.equal(value.pose,id+':light');R.changed.push({id,...value});await click('#bag .x');await shot('changed-'+id);
   }
   assert.equal(new Set(R.changed.map(x=>x.hash)).size,4,`${pose.name} 四套形象纹理应各不相同`);
  });
  const nearCourt={...seed('outer'),last_pos:{map:'outer',x:188,y:280,face:'up'}};
  // 用 404 明确检验 WebP 失败后 PNG 的回退；响应由用例注入。
  await run('map-webp-fallback',nearCourt,async({R,expected,click,shot,load,enter,assertWorld})=>{
   expected.add('/assets/map_court.webp');await page.route('**/assets/map_court.webp',route=>route.fulfill({status:404,body:''}));
   await load();await enter();await assertWorld('outer');await page.keyboard.down('ArrowUp');try{await page.waitForFunction(()=>window.__world&&__world.mapId==='court',null,{timeout:30000})}finally{await page.keyboard.up('ArrowUp')}await assertWorld('court');
   assert(R.responses.some(x=>new URL(x.url).pathname==='/assets/map_court.webp'&&x.expected&&x.status===404),'须观测到注入的 WebP 故障');assert(R.responses.some(x=>new URL(x.url).pathname==='/assets/map_court.png'&&x.status===200),'须观测到 PNG 回退成功响应');await shot('png-fallback');
  });
  // 两种格式都失败时保留原世界并允许重试。错误前景也不能变黑屏。
  await run('map-double-failure-retry',nearCourt,async({R,expected,click,shot,load,enter,assertWorld,state})=>{
   for(const p of ['/assets/map_court.webp','/assets/map_court.png']){expected.add(p);await page.route('**'+p,route=>route.fulfill({status:404,body:''}))}
   await load();await enter();await assertWorld('outer');await page.keyboard.down('ArrowUp');try{await waitFailureStatus()}finally{await page.keyboard.up('ArrowUp')}
   for(const p of ['/assets/map_court.webp','/assets/map_court.png'])assert(R.responses.some(x=>new URL(x.url).pathname===p&&x.expected&&x.status===404),`须观测到 ${p} 故障`);await assertWorld('outer');R.failedState=await state();await shot('failure-stays');
   await page.unroute('**/assets/map_court.webp');await page.unroute('**/assets/map_court.png');expected.delete('/assets/map_court.webp');expected.delete('/assets/map_court.png');await page.keyboard.down('ArrowDown');try{await page.waitForFunction(()=>{const w=window.__world,s=w?.hots?.find(h=>h.id==='gate');return !!s&&w.portalDistance(s)>20},null,{timeout:10000})}finally{await page.keyboard.up('ArrowDown')}await page.keyboard.down('ArrowUp');try{await page.waitForFunction(()=>window.__world&&__world.mapId==='court',null,{timeout:30000})}finally{await page.keyboard.up('ArrowUp')}await assertWorld('court');await shot('retry');
  });
  // 钓鱼本身需要的一张图失败时不得提前切换场景，解除故障后重新点击活动。
  await run('activity-failure-retry',seed('court'),async({R,expected,click,shot,mark,load,enter,assertWorld,state})=>{
   await load();await enter();await assertWorld('court');
   // 测试插桩只包装现有回调：不主动调用 valid，透传 this、参数、返回值和异常。
   // 坐标/速度在浏览器 performance.now 时钟下采样，可能产生微小测量开销。
   R.instrumentation={kind:'waitForAssets valid wrapper and observing input listeners',scope:'仅当前隔离 case',clock:'浏览器 performance.now 毫秒；请求日志使用 Node performance.now，不能直接混算',behavior:'包装函数保留原 this、参数、返回值和异常，不主动调用 valid；监听器仅读取取消相关输入及界面状态，不阻止事件、不修改游戏状态'};
   await page.evaluate(()=>{
    const game=window.Game,original=game.waitForAssets;if(typeof original!=='function')throw Error('waitForAssets 不存在');
    const trace=window.__lazyValidTrace=[],worldIds=new WeakMap();let sequence=0,worldSequence=0;
    const snapshot=()=>{try{const w=window.__world,h=w&&w.hero,v=h&&h.body&&h.body.velocity,shown=id=>{const e=document.getElementById(id);return !!e&&!e.classList.contains('hidden')};
     if(w&&!worldIds.has(w))worldIds.set(w,++worldSequence);const layers={};for(const id of ['login','lookPicker','map','bag','trip','coach','exitConfirm','journal','result','qian','slip','daoGuide'])layers[id]=shown(id);
     return{atPageMs:performance.now(),worldId:w?worldIds.get(w):null,x:h?.x??null,y:h?.y??null,vx:v?.x??null,vy:v?.y??null,navVersion:game._navVersion??null,guide:!!game._taskGuide,assetWaiting:!!game._assetWait,started:!!game.started,blocked:game.ui.blocked(),map:w?.mapId??null,mapOpen:layers.map,exit:layers.exitConfirm,look:layers.lookPicker,layers,dialogOpen:!!window.Dialog?.open,mg:game.mg??null,worldActive:w?.scene?.isActive()??null}}
     catch(e){return{atPageMs:performance.now(),captureError:String(e)}}};
    for(const type of ['pointerdown','keydown'])document.addEventListener(type,e=>{trace.push({kind:'input',type,key:e.key||null,repeat:!!e.repeat,trusted:e.isTrusted,targetId:e.target?.id||null,targetTag:e.target?.tagName||null,before:snapshot()})},true);
    game.waitForAssets=function(...args){const id=++sequence,valid=args[1];trace.push({kind:'waitForAssets',id,files:Array.isArray(args[0])?args[0].map(f=>f&&f.key):null,before:snapshot()});
     if(typeof valid==='function')args[1]=function(...params){const before=snapshot();try{const result=Reflect.apply(valid,this,params);trace.push({kind:'valid',id,before,after:snapshot(),result:typeof result==='boolean'?result:null,resultType:typeof result});return result}catch(e){trace.push({kind:'valid-error',id,before,after:snapshot(),error:String(e)});throw e}};
     return Reflect.apply(original,this,args)};
   });
   expected.add('/assets/fish/fish_ji.png');await page.route('**/assets/fish/fish_ji.png',route=>route.fulfill({status:404,body:''}));
   const selectPond=async()=>{await click('#btnMap');await click('#mapBody .mpAct[data-map="court"][data-hot="pond"]')};
   const waitForOutcome=async phase=>{const handle=await page.waitForFunction(phase=>{if((window.__lazyValidTrace||[]).some(e=>e.kind==='valid'&&e.result===false))return 'invalid';if(phase==='retry'&&Game.mg==='fishing')return 'ready';const e=document.getElementById('assetStatus');if(phase==='failure'&&e&&!e.classList.contains('hidden')&&/未能|失败|网络|重试|再试|没有载入/.test(e.textContent||''))return 'status';return false},phase,{timeout:120000});const outcome=await handle.jsonValue();R.validTrace=await page.evaluate(()=>window.__lazyValidTrace||[]);assert.notEqual(outcome,'invalid','资源等待结束时 valid() 返回 false；见 validTrace');return outcome};
   await mark('activity-entering');await selectPond();assert.equal(await waitForOutcome('failure'),'status');
   assert(R.responses.some(x=>new URL(x.url).pathname==='/assets/fish/fish_ji.png'&&x.expected&&x.status===404),'须观测到注入的钓鱼资源故障');await assertWorld('court');R.failedState=await state();await shot('failure-stays');
   await page.unroute('**/assets/fish/fish_ji.png');expected.delete('/assets/fish/fish_ji.png');await mark('activity-entering');await selectPond();assert.equal(await waitForOutcome('retry'),'ready');await page.locator('#mg').waitFor({state:'visible'});await mark('activity-running');await shot('retry-activity');
  });
  // 先使木鱼专属背景载入失败，再尝试钓鱼：互不依赖的失败不得阻塞钓鱼。
  await run('unrelated-failure-does-not-block-fishing',{...seed('court'),last_pos:{map:'court',x:220,y:350,face:'up'}},async({R,expected,click,shot,mark,load,enter,assertWorld})=>{
   await load();await enter();await assertWorld('court');expected.add('/assets/bg_hall.png');await page.route('**/assets/bg_hall.png',route=>route.fulfill({status:404,body:''}));
   await click('#btnMap');await mark('activity-entering');await click('#mapBody .mpAct[data-map="court"][data-hot="hall"]');await waitFailureStatus();
   assert(R.responses.some(x=>new URL(x.url).pathname==='/assets/bg_hall.png'&&x.expected&&x.status===404),'必须确实观察到木鱼专属资源失败');await assertWorld('court');await shot('muyu-failed');
   await click('#btnMap');await mark('activity-entering');await click('#mapBody .mpAct[data-map="court"][data-hot="pond"]');await page.waitForFunction(()=>Game.mg==='fishing',null,{timeout:120000});await page.locator('#mg').waitFor({state:'visible'});await mark('activity-running');
   assert.deepEqual(await page.evaluate(()=>window.__assetErrors||[]),[],'非启动资源失败不可污染首屏错误');await shot('fishing-after-unrelated-failure');
  });
  // 每次重新打开隔离 context，仅预置入口附近位置；真实地图/活动按钮触发各场景。
  const activityCases=[
   {map:'court',hot:'hall',id:'muyu',xy:[220,350],texture:'bg_hall'},
   {map:'court',hot:'pond',id:'fishing',xy:[115,632],texture:'map_court'},
   {map:'court',hot:'bell',id:'bell',xy:[365,590],texture:'bg_bell'},
   {map:'court',hot:'sweep',id:'sweep',xy:[150,510],texture:'map_court'},
   {map:'home',hot:'hut',id:'hut',xy:[240,650],label:'小屋'},
   {map:'home',hot:'field',id:'field',xy:[240,336],label:'我的田'},
   {map:'east',hot:'copy',id:'copy',xy:[220,320],texture:'bg_copy'},
   {map:'east',hot:'zen',id:'zen',xy:[388,390],texture:'bg_zen'},
   {map:'east',hot:'bamboo',id:'rain',xy:[245,584],texture:'bg_rain'},
   {map:'dao',hot:'taiji',id:'taiji',xy:[210,466],texture:'map_dao'},
   {map:'dao',hot:'herb',id:'herb',xy:[145,485],texture:'map_dao'},
   {map:'dao',hot:'dan',id:'dan',xy:[130,355],texture:'bg_dan'},
   {map:'dao',hot:'star',id:'star',xy:[380,389],texture:'bg_star'},
   {map:'dao',hot:'qin',id:'qin',xy:[360,575],texture:'bg_qin'},
   {map:'dao',hot:'jingshi',id:'jingshi',xy:[300,275],texture:'bg_jingshi'}
  ];
  for(const act of activityCases)await run('activity-'+act.id,{...seed(act.map),last_pos:{map:act.map,x:act.xy[0],y:act.xy[1],face:'up'}},async({R,click,shot,mark,load,enter,assertWorld})=>{
   await load();await enter();await assertWorld(act.map);
   if(act.label){await page.waitForFunction(label=>!document.getElementById('act').classList.contains('hidden')&&document.getElementById('act').textContent.includes(label),act.label,{timeout:10000});await mark('activity-entering');await click('#act')}
   else{await click('#btnMap');await mark('activity-entering');await click(`#mapBody .mpAct[data-map="${act.map}"][data-hot="${act.hot}"]`)}
   await page.waitForFunction(id=>Game.mg===id&&Game.game.scene.isActive(Game.MG[id])&&!document.getElementById('mg').classList.contains('hidden'),act.id,{timeout:120000});
   await mark('activity-running');
   R.scene=await page.evaluate(id=>{const s=Game.game.scene.getScene(Game.MG[id]);return{count:s.children.list.length,keys:s.children.list.filter(o=>o.texture).map(o=>o.texture.key),missing:s.children.list.filter(o=>o.texture&&o.texture.key==='__MISSING').map(o=>o.type)}},act.id);
   assert(R.scene.count>0,'活动场景应实际生成内容');assert.deepEqual(R.scene.missing,[],'活动场景不得含缺失纹理');if(act.texture)assert(R.scene.keys.includes(act.texture),`活动场景必须实际使用 ${act.texture}`);await shot('scene');
  });
  // 人物在等待活动包期间主动走开；资源完成后不能突然打开活动。
  const nearPond={...seed('court'),last_pos:{map:'court',x:115,y:632,face:'left'}};
  // 通过画布真实点击开始长路线，在行走且钓鱼按钮仍出现时触发活动；不注入路线或调用处理器。
  await run('walking-to-slow-activity',nearPond,async({R,click,shot,mark,load,enter,assertWorld,state})=>{
   let release,seen;const blocked=new Promise(r=>release=r),requested=new Promise(r=>seen=r);
   try{
    await load();await enter();await assertWorld('court');
    await page.evaluate(()=>{const trace=window.__lazyWalkingInputs=[];for(const type of ['pointerdown','pointerup','keydown','keyup'])document.addEventListener(type,e=>{const w=window.__world,h=w?.hero;trace.push({atPageMs:performance.now(),type,key:e.key||null,trusted:e.isTrusted,targetId:e.target?.id||null,targetTag:e.target?.tagName||null,clientX:e.clientX??null,clientY:e.clientY??null,x:h?.x??null,y:h?.y??null,vx:h?.body?.velocity?.x??null,vy:h?.body?.velocity?.y??null,hot:w?.hot?.id??null,targetActive:!!w?.target})},true)});
    await page.waitForFunction(()=>/钓鱼/.test(document.getElementById('act')?.textContent||'')&&!document.getElementById('act').classList.contains('hidden'),null,{timeout:10000});
    await page.route('**/assets/fish/fish_ji.png',async route=>{seen();await blocked;await route.continue().catch(()=>{})});
    // 候选点来自当前画布可见区域，避开 HTML 控件、热点和地图边缘。
    const choice=await page.evaluate(()=>{const w=window.__world,cam=w.cameras.main,rect=w.game.canvas.getBoundingClientRect(),h=w.hero,candidates=[];
     for(const fx of [.15,.3,.5,.7,.85])for(const fy of [.22,.38,.55,.7,.82]){const sx=rect.left+rect.width*fx,sy=rect.top+rect.height*fy;if(document.elementFromPoint(sx,sy)!==w.game.canvas)continue;
      const p=cam.getWorldPoint((sx-rect.left)*w.scale.width/rect.width,(sy-rect.top)*w.scale.height/rect.height),dist=Math.hypot(p.x-h.x,p.y-h.y);
      if(p.x<20||p.y<20||p.x>w.M.w-20||p.y>w.M.h-20||w.hots.some(s=>p.x>=s.x-8&&p.x<=s.x+s.w+8&&p.y>=s.y-8&&p.y<=s.y+s.h+8))continue;
      candidates.push({sx,sy,x:p.x,y:p.y,dist})}return candidates.sort((a,b)=>b.dist-a.dist)[0]||null});
    assert(choice&&choice.dist>90,'画布上须有可点击的长路线目标');R.walkTarget=choice;R.walkStart=await state();
    if(mobile)await page.touchscreen.tap(choice.sx,choice.sy);else await page.mouse.click(choice.sx,choice.sy);
    await page.waitForFunction(start=>{const w=window.__world,h=w?.hero,v=h?.body?.velocity,a=document.getElementById('act');return !!w?.target&&Math.hypot(v?.x||0,v?.y||0)>5&&Math.hypot(h.x-start.x,h.y-start.y)>2&&!a.classList.contains('hidden')&&/钓鱼/.test(a.textContent||'')},R.walkStart,{timeout:10000});
    R.walking=await state();await mark('activity-entering');if(mobile)await click('#act');else await page.keyboard.press('E');
    R.inputTrace=await page.evaluate(()=>window.__lazyWalkingInputs||[]);assert(R.inputTrace.some(e=>e.trusted&&(mobile?e.type==='pointerdown'&&e.targetId==='act':e.type==='keydown'&&e.key.toLowerCase()==='e')&&e.hot==='pond'&&e.targetActive&&Math.hypot(e.vx||0,e.vy||0)>5),'可信互动事件发生时须仍在沿路线行走且当前热点为钓鱼');
    await Promise.race([requested,new Promise((_,reject)=>setTimeout(()=>reject(Error('行走中互动未触发钓鱼资源请求')),15000))]);
    await page.waitForTimeout(100);R.waitStart=await state();await page.waitForTimeout(500);R.waitEnd=await state();
    assert(R.waitStart.assets.waiting&&R.waitEnd.assets.waiting,'放行前应持续等待资源');assert(Math.hypot(R.waitEnd.x-R.waitStart.x,R.waitEnd.y-R.waitStart.y)<2,'活动加载期间人物应静止');await shot('walking-stopped-during-load');
    const response=page.waitForResponse(r=>new URL(r.url()).pathname==='/assets/fish/fish_ji.png',{timeout:15000});release();await response;
    await page.waitForFunction(()=>Game.mg==='fishing'&&Game.game.scene.isActive(Game.MG.fishing)&&!document.getElementById('mg').classList.contains('hidden'),null,{timeout:30000});
    await mark('activity-running');R.finalState=await state();R.inputTrace=await page.evaluate(()=>window.__lazyWalkingInputs||[]);await shot('entered-fishing-after-walking');
   }catch(error){R.immediateFailureState=await state().catch(()=>null);R.inputTrace=await page.evaluate(()=>window.__lazyWalkingInputs||[]).catch(()=>[]);await shot('immediate-failure').catch(()=>{});throw error}finally{release()}
  });
  // 行走时打开未缓存全景，等待完成后真实选择已到访小院的钓鱼活动。
  await run('walking-to-slow-panorama-then-activity',{...seed('foot'),last_pos:{map:'foot',x:240,y:600,face:'up'}},async({R,click,shot,mark,load,enter,assertWorld,state})=>{
   R.trigger='行走中打开全景时延迟小院纹理并等待超过 1 秒；Esc 取消后旧路线恢复，资源就绪后重新打开全景并点击已到访小院的钓鱼活动。此用例不声称 travel 阶段本身发生慢加载，也未选择「带我去」';
   let release,seen;const blocked=new Promise(r=>release=r),requested=new Promise(r=>seen=r);
   try{
    await load();await enter();await assertWorld('foot');assert.equal(await page.evaluate(()=>Game.game.textures.exists('map_court')),false,'目的地图必须尚未缓存');
    assert(await page.evaluate(()=>Store.get('visited',[]).includes('court')),'虚构存档应已到访小院');
    await page.evaluate(()=>{const trace=window.__lazyWalkingInputs=[];for(const type of ['pointerdown','pointerup','keydown','keyup'])document.addEventListener(type,e=>{const w=window.__world,h=w?.hero,activity=e.target?.closest?.('.mpAct[data-map][data-hot]');trace.push({atPageMs:performance.now(),type,key:e.key||null,trusted:e.isTrusted,targetId:e.target?.id||null,mapButton:!!e.target?.closest?.('#btnMap'),activityMap:activity?.dataset.map??null,activityHot:activity?.dataset.hot??null,x:h?.x??null,y:h?.y??null,vx:h?.body?.velocity?.x??null,vy:h?.body?.velocity?.y??null,map:w?.mapId??null,targetActive:!!w?.target})},true)});
    await page.route('**/assets/map_court.webp',async route=>{seen();await blocked;await route.continue().catch(()=>{})});
    const choice=await page.evaluate(()=>{const w=window.__world,cam=w.cameras.main,rect=w.game.canvas.getBoundingClientRect(),h=w.hero,candidates=[];
     for(const fx of [.15,.3,.5,.7,.85])for(const fy of [.22,.38,.55,.7,.82]){const sx=rect.left+rect.width*fx,sy=rect.top+rect.height*fy;if(document.elementFromPoint(sx,sy)!==w.game.canvas)continue;
      const p=cam.getWorldPoint((sx-rect.left)*w.scale.width/rect.width,(sy-rect.top)*w.scale.height/rect.height),dist=Math.hypot(p.x-h.x,p.y-h.y);
      if(p.x<20||p.y<20||p.x>w.M.w-20||p.y>w.M.h-20||w.hots.some(s=>p.x>=s.x-8&&p.x<=s.x+s.w+8&&p.y>=s.y-8&&p.y<=s.y+s.h+8)||w.M.blocks.some(([x,y,bw,bh])=>p.x>=x-8&&p.x<=x+bw+8&&p.y>=y-8&&p.y<=y+bh+8))continue;
      candidates.push({sx,sy,x:p.x,y:p.y,dist})}return candidates.sort((a,b)=>b.dist-a.dist)[0]||null});
    assert(choice&&choice.dist>90,'画布上须有可点击的长路线目标');R.walkTarget=choice;R.walkStart=await state();if(mobile)await page.touchscreen.tap(choice.sx,choice.sy);else await page.mouse.click(choice.sx,choice.sy);
    await page.waitForFunction(start=>{const w=window.__world,h=w?.hero,v=h?.body?.velocity;return !!w?.target&&Math.hypot(v?.x||0,v?.y||0)>5&&Math.hypot(h.x-start.x,h.y-start.y)>2},R.walkStart,{timeout:10000});
    await click('#btnMap');R.inputTrace=await page.evaluate(()=>window.__lazyWalkingInputs||[]);assert(R.inputTrace.some(e=>e.type==='pointerdown'&&e.trusted&&e.mapButton&&e.map==='foot'&&e.targetActive&&Math.hypot(e.vx||0,e.vy||0)>5),'打开地图的可信点击发生时，人物须仍沿旧路线行走');
    await mark('panorama-loading');await Promise.race([requested,new Promise((_,reject)=>setTimeout(()=>reject(Error('全景未请求目的地图资源')),15000))]);
    const sampleWait=()=>page.evaluate(()=>{const w=window.__world,h=w?.hero,b=h?.body;return{started:!!Game.started,mg:Game.mg??null,map:w?.mapId??null,worldActive:!!w?.scene?.isActive(),open:!!Game._mapOpen,waiting:!!Game._assetWait,target:!!w?.target,sprite:h?{x:h.x,y:h.y}:null,body:b?{x:b.position.x,y:b.position.y,vx:b.velocity.x,vy:b.velocity.y}:null}});
    await page.waitForFunction(()=>{const v=window.__world?.hero?.body?.velocity;return Game._mapOpen&&!Game._assetWait&&!!v&&Math.hypot(v.x,v.y)<1},null,{timeout:5000});R.waitStart=await sampleWait();await page.waitForTimeout(1500);R.waitEnd=await sampleWait();for(const s of [R.waitStart,R.waitEnd]){assert(s.started&&s.map==='foot'&&!s.mg&&s.worldActive&&s.open&&!s.waiting,'等待时必须保留原世界且未进入活动');assert(s.target,'全景等待期间必须保留原点地路线');assert(s.sprite&&s.body,'等待时人物精灵和物理体必须存在');assert(Math.hypot(s.body.vx,s.body.vy)<1,'全景等待时人物物理速度应为零')}
    assert(Math.hypot(R.waitEnd.sprite.x-R.waitStart.sprite.x,R.waitEnd.sprite.y-R.waitStart.sprite.y)<2,'等待时人物精灵不得继续走动');assert(Math.hypot(R.waitEnd.body.x-R.waitStart.body.x,R.waitEnd.body.y-R.waitStart.body.y)<2,'等待时物理体不得继续走动');await assertWorld('foot');R.waitCamera=await captureCamera();await shot('panorama-waiting');
    assert((await state()).mapOpen&&!(await state()).assetStatus.visible);await page.keyboard.press('Escape');R.inputTrace=await page.evaluate(()=>window.__lazyWalkingInputs||[]);assert(R.inputTrace.some(e=>e.type==='keydown'&&e.trusted&&e.key==='Escape'),'须观察到可信 Esc 输入');R.cancelled=await state();assert(R.cancelled.started&&!R.cancelled.mapOpen&&!R.cancelled.exit&&!R.cancelled.assets.waiting&&!R.cancelled.assetStatus.visible&&R.cancelled.navigation.target,'Esc 应取消等待并保留原路线');
    await page.waitForFunction(()=>{const w=window.__world,v=w?.hero?.body?.velocity;return !!w?.target&&!!v&&Math.hypot(v.x,v.y)>5},null,{timeout:5000});R.resumed=await state();await shot('walking-resumed-after-cancel');
    const response=page.waitForResponse(r=>new URL(r.url()).pathname==='/assets/map_court.webp',{timeout:15000});release();await response;await page.waitForFunction(()=>!Game.game.scene.getScene('Boot').load.isLoading(),null,{timeout:30000});await page.waitForTimeout(300);assert(!(await state()).mapOpen,'取消后迟到的纹理不得打开全景');
    await click('#btnMap');await page.locator('#map').waitFor({state:'visible',timeout:30000});await mark('activity-entering');await click('#mapBody .mpAct[data-map="court"][data-hot="pond"]');R.inputTrace=await page.evaluate(()=>window.__lazyWalkingInputs||[]);assert(R.inputTrace.some(e=>e.type==='pointerdown'&&e.trusted&&e.activityMap==='court'&&e.activityHot==='pond'),'须观察到可信输入命中小院钓鱼活动按钮');
    await page.waitForFunction(()=>window.__world?.mapId==='court'&&Game.started,null,{timeout:30000});await assertWorld('court');R.arrivedState=await state();await shot('travel-arrived');
    // goHot 的目的地不是仅切到小院，还要继续走到池塘并打开钓鱼。
    await page.waitForFunction(()=>Game.mg==='fishing'&&Game.game.scene.isActive(Game.MG.fishing)&&!document.getElementById('mg').classList.contains('hidden'),null,{timeout:120000});
    await mark('activity-running');R.finalState=await state();assert.equal(await page.evaluate(()=>Game._afterTravel),null,'后续活动目标应已消费');R.inputTrace=await page.evaluate(()=>window.__lazyWalkingInputs||[]);await shot('travel-fishing-open');
   }catch(error){R.immediateFailureState=await state().catch(()=>null);R.inputTrace=await page.evaluate(()=>window.__lazyWalkingInputs||[]).catch(()=>[]);await shot('immediate-failure').catch(()=>{});throw error}finally{release()}
  });
  await run('cancel-slow-activity',nearPond,async({R,click,shot,mark,load,enter,assertWorld,state})=>{
   let release,seen;const blocked=new Promise(r=>release=r),requested=new Promise(r=>seen=r);
   try{await load();await enter();await assertWorld('court');await page.route('**/assets/fish/fish_ji.png',async route=>{seen();await blocked;await route.continue().catch(()=>{})});await page.waitForFunction(()=>/钓鱼/.test(document.getElementById('act')?.textContent||'')&&!document.getElementById('act').classList.contains('hidden'),null,{timeout:10000});
    await mark('activity-entering');await click('#act');await Promise.race([requested,new Promise((_,reject)=>setTimeout(()=>reject(Error('未观察到延迟活动资源请求')),15000))]);
    const before=await state();await page.keyboard.down('ArrowRight');try{await page.waitForTimeout(1800)}finally{await page.keyboard.up('ArrowRight')}
    const after=await state();assert(Math.hypot(after.x-before.x,after.y-before.y)>10,'等待时真实方向键须能让人物走开');
    const response=page.waitForResponse(r=>new URL(r.url()).pathname==='/assets/fish/fish_ji.png',{timeout:15000});release();await response;await page.waitForFunction(()=>Game.game.textures.exists('fish_ji')&&!Game.game.scene.getScene('Boot').load.isLoading(),null,{timeout:30000});await page.waitForTimeout(300);
    R.finalState=await state();assert(R.finalState.started&&!R.finalState.mg&&R.finalState.map==='court','走开后不得由迟到资源打开活动');await shot('walked-away-after-release');
   }finally{release()}
  });
  // 延迟地图时真实离开游戏，释放请求后不得迟到切场。
  await run('cancel-slow-map',nearCourt,async({R,click,shot,mark,load,enter,assertWorld,state})=>{
   let release,seen;const blocked=new Promise(r=>release=r),requested=new Promise(r=>seen=r);let handled=false;
   await page.route('**/assets/map_court.webp',async route=>{handled=true;seen();await blocked;await route.continue().catch(()=>{})});
   try{await load();await enter();await assertWorld('outer');await page.keyboard.down('ArrowUp');try{await Promise.race([requested,new Promise((_,reject)=>setTimeout(()=>reject(Error('未观察到延迟地图请求')),15000))])}finally{await page.keyboard.up('ArrowUp')}
    await mark('exit-entering');await click('#btnExit');await mark('exit-confirm');await mark('exit-accepting');await click('#exitAccept');await page.locator('#login').waitFor({state:'visible'});await mark('after-exit');const response=page.waitForResponse(r=>new URL(r.url()).pathname==='/assets/map_court.webp',{timeout:15000});release();await response;await page.waitForFunction(()=>Game.game.textures.exists('map_court')&&!Game.game.scene.getScene('Boot').load.isLoading(),null,{timeout:30000});await page.waitForTimeout(300);R.finalState=await state();assert(!R.finalState.started&&R.finalState.login&&!R.finalState.mg,'退出后不得由迟到资源恢复世界或活动');assert(handled);await shot('left-after-release');
   }finally{release()}
  });
  // 门口等待时改按反方向离开；迟到地图纹理不能触发旧切场。
  await run('cancel-slow-portal-by-movement',nearCourt,async({R,shot,load,enter,assertWorld,state})=>{
   let release,seen,held=null;const blocked=new Promise(r=>release=r),requested=new Promise(r=>seen=r);
   try{await load();await enter();await assertWorld('outer');await page.route('**/assets/map_court.webp',async route=>{seen();await blocked;await route.continue().catch(()=>{})});
    await page.keyboard.down('ArrowUp');held='ArrowUp';await Promise.race([requested,new Promise((_,reject)=>setTimeout(()=>reject(Error('未观察到门口延迟地图请求')),15000))]);await page.keyboard.up(held);held=null;R.before=await state();
    await page.keyboard.down('ArrowDown');held='ArrowDown';await page.waitForFunction(()=>{const w=window.__world,s=w?.hots?.find(h=>h.id==='gate');return !Game._assetWait&&!!s&&w.portalDistance(s)>20},null,{timeout:10000});await page.keyboard.up(held);held=null;R.walkedAway=await state();assert(R.walkedAway.started&&R.walkedAway.map==='outer'&&!R.walkedAway.mg&&!R.walkedAway.assets.waiting,'转向走开后应取消旧门口等待');assert(Math.hypot(R.walkedAway.x-R.before.x,R.walkedAway.y-R.before.y)>10,'须确实由反向输入走离门口');await assertWorld('outer');R.walkedAwayCamera=await captureCamera();await shot('walked-away');
    const response=page.waitForResponse(r=>new URL(r.url()).pathname==='/assets/map_court.webp',{timeout:15000});release();await response;await page.waitForFunction(()=>Game.game.textures.exists('map_court')&&!Game.game.scene.getScene('Boot').load.isLoading(),null,{timeout:30000});await page.waitForTimeout(1200);R.finalState=await state();assert(R.finalState.started&&R.finalState.map==='outer'&&!R.finalState.mg,'走离后迟到资源不得切场');await assertWorld('outer');R.finalCamera=await captureCamera();await shot('late-resource-stayed');
   }catch(error){R.immediateFailureState=await state().catch(()=>null);await shot('immediate-failure').catch(()=>{});throw error}finally{release();if(held)await page.keyboard.up(held).catch(()=>{})}
  });
  // 普通玩家持续按方向键靠近尚未缓存的门：长等待仍提示，资源就绪后自动进入。
  await run('held-key-slow-portal',nearCourt,async({R,shot,load,enter,assertWorld,state})=>{
   let release,seen;const blocked=new Promise(r=>release=r),requested=new Promise(r=>seen=r);let held=false;
   await page.route('**/assets/map_court.webp',async route=>{seen();await blocked;await route.continue().catch(()=>{})});
   try{await load();await enter();await assertWorld('outer');
    // 只读采样每个渲染帧，并透传资源等待调用，以证明门口等待紧接人物行走发生。
    await page.evaluate(()=>{const trace=window.__lazyPortalTrace={frames:[],waits:[]},original=Game.waitForAssets,sample=()=>{const w=window.__world,h=w?.hero,b=h?.body,gate=w?.hots?.find(s=>s.id==='gate');return{atPageMs:performance.now(),map:w?.mapId??null,x:h?.x??null,y:h?.y??null,bodyX:b?.position?.x??null,bodyY:b?.position?.y??null,vx:b?.velocity?.x??null,vy:b?.velocity?.y??null,distance:gate&&h?w.portalDistance(gate):null,target:!!w?.target}};
     const tick=()=>{trace.frames.push(sample());if(trace.frames.length>5000)trace.frames.shift();requestAnimationFrame(tick)};requestAnimationFrame(tick);
     Game.waitForAssets=function(...args){try{trace.waits.push({files:Array.isArray(args[0])?args[0].map(x=>x?.key):null,...sample()})}catch(_){}return Reflect.apply(original,this,args)};
    });
    await page.keyboard.down('ArrowUp');held=true;
    await Promise.race([requested,new Promise((_,reject)=>setTimeout(()=>reject(Error('按住方向键未触发目的地图请求')),15000))]);await page.waitForTimeout(3600);
    R.portalTrace=await page.evaluate(()=>window.__lazyPortalTrace);const wait=R.portalTrace.waits.find(e=>e.files?.includes('map_court'));assert(wait,'须记录真实门口目的地图等待');assert(R.portalTrace.frames.some(f=>f.map==='outer'&&f.distance!==null&&f.distance<=18&&f.atPageMs<=wait.atPageMs&&wait.atPageMs-f.atPageMs<300&&Math.hypot(f.vx||0,f.vy||0)>5),'门口资源等待之前的邻近帧须有真实行走速度');
    const stopped=R.portalTrace.frames.filter(f=>f.atPageMs>=wait.atPageMs+150&&f.map==='outer');assert(stopped.length>=3,'须保留多帧等待期间采样');const first=stopped[0];assert(stopped.every(f=>Math.hypot(f.vx||0,f.vy||0)<1&&Math.hypot(f.x-first.x,f.y-first.y)<2&&Math.hypot(f.bodyX-first.bodyX,f.bodyY-first.bodyY)<2),'门口等待期间精灵与物理体必须持续静止');
    R.waiting=await state();assert(R.waiting.started&&R.waiting.map==='outer'&&!R.waiting.mg,'等待时应保留原世界');await assertWorld('outer');R.waitCamera=await page.evaluate(()=>{const c=__world.cameras.main,f=c.fadeEffect;return{visible:c.visible,alpha:c.alpha,fadeRunning:!!f?.isRunning,fadeProgress:f?.progress??null,fadeDirection:f?.direction??null}});
    await assertLoadingStatus();await shot('still-loading-after-3s');
    const response=page.waitForResponse(r=>new URL(r.url()).pathname==='/assets/map_court.webp',{timeout:15000});release();await response;
    await page.waitForFunction(()=>window.__world&&__world.mapId==='court'&&Game.started,null,{timeout:30000});R.arrived=await state();await page.keyboard.up('ArrowUp');held=false;await assertWorld('court');await shot('arrived-while-held');
   }catch(error){R.immediateFailureState=await state().catch(()=>null);R.portalTrace=await page.evaluate(()=>window.__lazyPortalTrace||null).catch(()=>null);await shot('immediate-failure').catch(()=>{});throw error}finally{release();if(held)await page.keyboard.up('ArrowUp').catch(()=>{})}
  });
  report.selection.executed=Object.keys(report.cases);report.selection.notExecuted=requested.filter(x=>!Object.hasOwn(report.cases,x));report.ok=report.selection.notExecuted.length===0&&Object.values(report.cases).every(c=>c.ok);report.failedCases=Object.entries(report.cases).filter(([,c])=>!c.ok).map(([name])=>name);report.audioAbortUnresolved=Object.entries(report.cases).filter(([,c])=>c.audioAbortUnresolved.length).map(([name])=>name);if(!report.ok)process.exitCode=1;
 }catch(e){report.error=String(e.stack||e);process.exitCode=1;if(active)active.error=report.error;if(page){const f=path.join(out,prefix+'failure.png');await page.screenshot({path:f}).catch(()=>{});report.failureScreenshot=f}}
 finally{if(context)await context.close();if(browser)await browser.close();report.selection.executed=Object.keys(report.cases);report.selection.notExecuted=requested.filter(x=>!Object.hasOwn(report.cases,x));report.failedCases=Object.entries(report.cases).filter(([,c])=>!c.ok).map(([name])=>name);report.audioAbortUnresolved=Object.entries(report.cases).filter(([,c])=>c.audioAbortUnresolved.length).map(([name])=>name);if(report.selection.notExecuted.length||report.error){report.ok=false;process.exitCode=1}fs.writeFileSync(reportFile,JSON.stringify(report,null,2));console.log(JSON.stringify({ok:report.ok,selection:report.selection,failedCases:report.failedCases,audioAbortUnresolved:report.audioAbortUnresolved,report:reportFile,error:report.error,cases:Object.fromEntries(Object.entries(report.cases).map(([k,v])=>[k,{ok:v.ok,errors:v.errors.length}]))},null,2))}
})().catch(e=>{console.error(e);process.exitCode=1});

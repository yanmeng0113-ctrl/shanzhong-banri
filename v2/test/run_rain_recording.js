// 单浏览器、各视口及故障场景串行运行。使用真实按钮及模拟触摸；音频图插桩不能代替听感或真机验收。
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {chromium}=require(require.resolve('playwright',{paths:[path.join(__dirname,'../../test')]}));
const base=new URL(process.argv[2]||'http://127.0.0.1:18972/');
assert(base.protocol==='http:'&&['localhost','127.0.0.1'].includes(base.hostname)&&base.pathname==='/'&&!base.search&&!base.hash);
const out=path.join(__dirname,'../../shots');fs.mkdirSync(out,{recursive:true});
const prefix=`rain-recording-${Date.now()}-`,reportPath=path.join(out,prefix+'report.json');
const report={base:base.href,ok:false,fixture:'隔离测试存档，预置东院竹林入口，真实鼠标或模拟触摸；故障、慢响应由本地拦截注入。',limitations:'Chromium 音频图插桩和 AudioContext 时钟不能证明实际听感、循环接缝或手机真机；注入 503 和取消慢请求的错误单独记录。页面后台方式在各场景明确标注，模拟事件不代表操作系统后台。',cases:{}};
const fixture=process.env.RAIN_FIXTURE;if(fixture){assert(path.isAbsolute(fixture),'RAIN_FIXTURE 必须是本机绝对路径');assert(fs.statSync(fixture).isFile());report.fixture+=' 所有录音响应由临时测试音频替代，不能证明最终选曲或部署音频。';report.fixturePath=fixture}
function installProbe(){
 const arrays=new WeakSet(),decoded=new WeakSet(),links=new WeakMap(),records=[],events=[];let seq=0;
 const log=(event,data={})=>events.push({event,at:performance.now(),wallTimeMs:performance.timeOrigin+performance.now(),...data});
 const originalFetch=window.fetch;
 window.fetch=function(input,...args){const p=originalFetch.call(this,input,...args);let u;try{u=new URL(typeof input==='string'?input:input.url,location.href)}catch(_){return p}
  if(u.pathname!=='/audio/ambient/rain-loop.mp3')return p;
  const signal=args[0]?.signal;if(signal)signal.addEventListener('abort',()=>log('rain-signal-abort',{url:u.href}),{once:true});
  log('fetch',{url:u.href});return p.then(response=>{log('rain-response',{status:response.status});const old=response.arrayBuffer;response.arrayBuffer=function(){return old.call(this).then(data=>{arrays.add(data);return data})};return response})};
 // 不改写媒体 URL：记录原始请求前后的音乐实例操作；同 URL 并发时仍不能仅凭时间匹配实例与网络请求。
 const media=HTMLMediaElement.prototype,src=Object.getOwnPropertyDescriptor(media,'src'),mediaIds=new WeakMap();let mediaSeq=0;
 const snapshot=e=>({src:e.getAttribute('src'),currentSrc:e.currentSrc,paused:e.paused,currentTime:e.currentTime});
 const observe=e=>{if(mediaIds.has(e))return mediaIds.get(e);const id=++mediaSeq;mediaIds.set(e,id);for(const name of ['abort','emptied','playing','pause','error'])e.addEventListener(name,()=>log('music-'+name,{id,...snapshot(e)}));return id};
 Object.defineProperty(media,'src',{...src,set(v){try{if(new URL(String(v),location.href).pathname==='/audio/bgm/xinjing.mp3')log('music-assign',{id:observe(this),value:String(v),...snapshot(this)})}catch(_){}return Reflect.apply(src.set,this,[v])}});
 for(const name of ['play','pause','load','removeAttribute']){const original=media[name];media[name]=function(...args){const id=mediaIds.get(this);if(id)log('music-'+name+'-before',{id,args:name==='removeAttribute'?args:[],...snapshot(this)});const result=Reflect.apply(original,this,args);if(id)log('music-'+name+'-after',{id,...snapshot(this)});return result}}
 document.addEventListener('click',e=>{if(e.isTrusted){const target=e.target?.closest?.('[id]');if(target)log('trusted-click',{id:target.id})}},true);
 const proto=(window.AudioContext||window.webkitAudioContext).prototype,decode=proto.decodeAudioData,create=proto.createBufferSource,connect=AudioNode.prototype.connect;
 proto.decodeAudioData=function(data,...args){const isRain=arrays.has(data),result=decode.call(this,data,...args);if(isRain&&result&&typeof result.then==='function')result.then(buffer=>{decoded.add(buffer);log('decode',{duration:buffer.duration})},()=>log('decode-error'));return result};
 AudioNode.prototype.connect=function(destination,...args){let a=links.get(this);if(!a){a=[];links.set(this,a)}a.push(destination);return connect.call(this,destination,...args)};
 proto.createBufferSource=function(...args){const node=create.apply(this,args),start=node.start,stop=node.stop;
  node.start=function(...a){if(decoded.has(node.buffer)){const record={id:++seq,node,context:node.context,startedAt:node.context.currentTime,stopped:false,ended:false};records.push(record);log('start',{id:record.id,loop:node.loop,duration:node.buffer.duration});node.addEventListener('ended',()=>{record.ended=true;log('ended',{id:record.id})})}return start.apply(this,a)};
  node.stop=function(...a){const record=records.find(r=>r.node===node);if(record){record.stopped=true;log('stop',{id:record.id})}return stop.apply(this,a)};return node};
 window.__rainProbe={events,snapshot(){return{contextState:window.Sfx?.ctx()?.state??null,contextTime:window.Sfx?.ctx()?.currentTime??null,masterGain:window.Sfx?.out()?.gain?.value??null,muted:window.Sfx?.muted??null,status:window.Sfx?.rainStatus??null,ambient:window.Sfx?.ambKind??null,started:!!window.Game?.started,mg:window.Game?.mg??null,nodes:records.map(r=>({id:r.id,loop:r.node.loop,startedAt:r.startedAt,stopped:r.stopped,ended:r.ended,duration:r.node.buffer?.duration??null,connectsToMaster:(links.get(r.node)||[]).some(g=>(links.get(g)||[]).includes(window.Sfx?.out()))}))}}};
}
const specs=[['desktop',1280,800,'normal'],['mobile390',390,844,'normal'],['mobile375',375,667,'normal'],['failure-retry',1280,800,'failure'],['late-exit',1280,800,'late'],['timeout-fallback',1280,800,'timeout']];
const selected=process.env.CASE?specs.filter(x=>x[0]===process.env.CASE):specs;assert(selected.length,'未知 CASE');
(async()=>{let browser,activePage,activeContext;
 try{browser=await chromium.launch();for(const [name,width,height,mode] of selected){
  const R=report.cases[name]={ok:false,errors:[],network:[],states:{},screenshots:{}};let release=()=>{},held=false,seen;
  try{const mobile=width<500;activeContext=await browser.newContext({viewport:{width,height},isMobile:mobile,hasTouch:mobile});activePage=await activeContext.newPage();const page=activePage;page.setDefaultTimeout(15000);
   await page.addInitScript(installProbe);await page.addInitScript(()=>{const values={nick:'山中测试客',look:{id:'m_short',gender:'male',skin:'light'},last_pos:{map:'east',x:259,y:622,face:'down'},visited:['foot','outer','court','east','dao'],coach_done:1,visits:1,robe_seen:['cream','greyblue','tea']};for(const [key,value] of Object.entries(values))localStorage.setItem('yq2t_'+key,JSON.stringify(value))});
   page.on('pageerror',e=>R.errors.push({kind:'pageerror',text:String(e)}));page.on('console',m=>{if(m.type()==='error')R.errors.push({kind:'console',text:m.text()})});
   const requestIds=new WeakMap();let requestSeq=0;const audioRequest=r=>['/audio/ambient/rain-loop.mp3','/audio/bgm/xinjing.mp3'].includes(new URL(r.url()).pathname);
   page.on('request',r=>{const id=++requestSeq;requestIds.set(r,id);if(audioRequest(r))R.network.push({event:'request',id,url:r.url(),type:r.resourceType(),at:Date.now()})});
   page.on('response',r=>{const req=r.request();if(audioRequest(req))R.network.push({event:'response',id:requestIds.get(req),url:r.url(),status:r.status(),at:Date.now()})});
   page.on('requestfailed',r=>R.network.push({event:'failed',id:requestIds.get(r),url:r.url(),type:r.resourceType(),error:r.failure()?.errorText,at:Date.now()}));
   let attempt=0,requestedResolve;const requested=new Promise(resolve=>{requestedResolve=resolve});
   if(mode!=='normal'||fixture)await page.route('**/audio/ambient/rain-loop.mp3*',async route=>{attempt++;if(mode==='failure'&&attempt===1)return route.fulfill({status:503,body:'intentional test failure'});if(['late','timeout'].includes(mode)&&attempt===1){held=true;requestedResolve();await new Promise(resolve=>{release=resolve})}try{await(fixture?route.fulfill({status:200,path:fixture,contentType:'audio/mpeg'}):route.continue());R.network.push({event:'route-released',attempt,at:Date.now()})}catch(e){R.network.push({event:'route-release-error',attempt,error:String(e),at:Date.now()})}});
   const click=async selector=>{const el=page.locator(selector).first();await el.waitFor({state:'visible'});if(mobile)await el.tap();else await el.click()};
   const shot=async label=>{const dest=path.join(out,prefix+name+'-'+label+'.png');await page.screenshot({path:dest});R.screenshots[label]=dest};
   const snap=async label=>{R.states[label]={...(await page.evaluate(()=>window.__rainProbe.snapshot())),at:Date.now()};return R.states[label]};
   await page.goto(new URL('?dev&days=8&date=2026-11-13&hour=10',base).href,{waitUntil:'domcontentloaded'});await page.waitForFunction(()=>window.__booted,null,{timeout:30000});
   const rainRequests=()=>R.network.filter(x=>x.event==='request'&&new URL(x.url).pathname==='/audio/ambient/rain-loop.mp3');
   assert.equal(await page.evaluate(()=>Store.NS),'yq2t_');R.states.beforeEnter=await snap('beforeEnter');assert.equal(rainRequests().length,0,'进入前不得请求雨声文件');assert.equal(R.states.beforeEnter.nodes.length,0,'首次点击前不得启动录音');
   await click('#enter');await page.waitForFunction(()=>Game.started&&window.__world?.hero,null,{timeout:30000});for(const [a,z] of [['#tripSkip','#tripSkip'],['#coachOk','#coachOk'],['#daoGuide','#daoSkip']])if(await page.locator(a).isVisible())await click(z);
   await page.waitForFunction(()=>{const e=document.querySelector('#act');return e&&!e.classList.contains('hidden')&&/听雨/.test(e.textContent||'')});
   await snap('world');assert.equal(rainRequests().length,0,'进世界但未进雨景不得请求雨声');
   await click('#act');await page.waitForFunction(()=>Game.mg==='rain'&&window.__rain,null,{timeout:30000});
   if(mode==='late'){
    await Promise.race([requested,new Promise((_,reject)=>setTimeout(()=>reject(Error('未观察到被延迟的雨声请求')),15000))]);assert(held);
    await click('#mgExit');await page.waitForFunction(()=>!Game.mg);await snap('exitedBeforeRelease');release();await page.waitForTimeout(1500);const after=await snap('afterLateRelease');
    assert.equal(after.mg,null);assert.notEqual(after.ambient,'rain');assert.equal(after.nodes.filter(n=>!n.stopped&&!n.ended).length,0,'离场后的迟到资源不能开始录音');await shot('late-exit');
   }else if(mode==='timeout'){
    await Promise.race([requested,new Promise((_,reject)=>setTimeout(()=>reject(Error('未观察到被延迟的雨声请求')),15000))]);assert(held);
    await page.waitForFunction(()=>Sfx.rainStatus?.mode==='fallback',null,{timeout:16000});await snap('timeoutFallback');release();await page.waitForTimeout(1200);const after=await snap('afterTimeoutRelease');assert.equal(after.status?.mode,'fallback');assert.equal(after.nodes.length,0,'超时回退后旧响应不得开启录音');await shot('timeout-fallback');
   }else if(mode==='failure'){
    await page.waitForFunction(()=>Sfx.rainStatus?.mode==='fallback',null,{timeout:20000});const fallback=await snap('fallback');assert.equal(fallback.ambient,'rain');assert.equal(fallback.nodes.length,0,'失败后录音源不应启动');
    await click('#mgExit');await page.waitForFunction(()=>!Game.mg);await click('#act');await page.waitForFunction(()=>Game.mg==='rain');await page.waitForFunction(()=>Sfx.rainStatus?.mode==='recorded',null,{timeout:20000});const retried=await snap('retried');assert.equal(retried.nodes.filter(n=>!n.stopped&&!n.ended).length,1);assert.equal(attempt,2,'下次进入须重新请求');await shot('retry');
   }else{
    await page.waitForFunction(()=>Sfx.rainStatus?.mode==='recorded',null,{timeout:20000});const playing=await snap('playing');assert.equal(playing.contextState,'running');assert.equal(playing.nodes.length,1);assert(playing.nodes[0].loop&&playing.nodes[0].connectsToMaster,'雨声须循环并接入主音量');assert.equal(playing.nodes.filter(n=>!n.stopped&&!n.ended).length,1);await shot('rain');
    await page.waitForTimeout(500);const later=await snap('later');assert(later.contextTime-playing.contextTime>.2,'AudioContext 时钟应前进');assert.equal(later.nodes[0].stopped,false);
    if(name==='desktop'){
     // 自然经过完整录音时长，证明同一循环源在时钟跨界后仍运行；不能从状态推断接缝听感。
     await page.waitForFunction(()=>{const s=window.__rainProbe.snapshot(),n=s.nodes[0];return n&&s.contextTime-n.startedAt>n.duration+0.5},null,{timeout:70000});
     const looped=await snap('naturalLoop');assert.equal(looped.nodes.length,1);assert(looped.nodes[0].loop&&!looped.nodes[0].stopped&&!looped.nodes[0].ended,'自然跨过一次时长后录音循环源应保持运行');
     // 优先以同上下文另一标签切到后台；不可用时模拟 visibilitychange，仅验证事件处理。
     const other=await activeContext.newPage();await other.goto('about:blank');await other.bringToFront();await page.waitForTimeout(400);
     const reallyHidden=await page.evaluate(()=>document.hidden);R.visibilityMethod=reallyHidden?'background-tab':'simulated-visibilitychange';
     if(!reallyHidden){await page.bringToFront();await page.evaluate(()=>{Object.defineProperty(document,'hidden',{configurable:true,get:()=>true});document.dispatchEvent(new Event('visibilitychange'))})}
     await page.waitForFunction(()=>Sfx.ctx().state==='suspended',null,{timeout:5000});await snap('hidden');
     if(reallyHidden)await page.bringToFront();else await page.evaluate(()=>{delete document.hidden;document.dispatchEvent(new Event('visibilitychange'))});
     await page.waitForFunction(()=>Sfx.ctx().state==='running',null,{timeout:5000});const visible=await snap('visible');assert.equal(visible.nodes.filter(n=>!n.stopped&&!n.ended).length,1,'返回后只允许一个雨声源');await other.close();
    }
    await click('#mgMute');await page.waitForTimeout(500);const muted=await snap('muted');assert(muted.muted&&muted.masterGain<.01,'静音须作用于 Web Audio 总输出');
    await click('#mgMute');await page.waitForTimeout(500);const unmuted=await snap('unmuted');assert(!unmuted.muted&&unmuted.masterGain>.99,'恢复后总音量应恢复');
    await click('#mgExit');await page.waitForFunction(()=>!Game.mg);const exited=await snap('exited');assert(exited.nodes[0].stopped||exited.nodes[0].ended,'退出须停止旧录音');
    await click('#act');await page.waitForFunction(()=>Game.mg==='rain');await page.waitForFunction(()=>Sfx.rainStatus?.mode==='recorded',null,{timeout:20000});const reentered=await snap('reentered');assert.equal(reentered.nodes.length,2);assert.equal(reentered.nodes.filter(n=>!n.stopped&&!n.ended).length,1,'重进只允许一个活动录音源');await shot('reenter');
    if(name==='desktop'){await click('#mgLeave');await click('#exitAccept');await page.locator('#login').waitFor({state:'visible'});const left=await snap('gameExit');assert.equal(left.started,false);assert.equal(left.nodes.filter(n=>!n.stopped&&!n.ended).length,0,'离开游戏须停止全部雨声录音源')}
    else{await click('#mgExit');await page.waitForFunction(()=>!Game.mg);const ended=await snap('final');assert.equal(ended.nodes.filter(n=>!n.stopped&&!n.ended).length,0)}
   }
   const unexpected=R.errors.filter(e=>!(mode==='failure'&&e.kind==='console'&&/503/.test(e.text)));assert.deepEqual(unexpected,[],'非故障注入的 console/pageerror 应为空');
   assert.deepEqual(await page.evaluate(()=>Object.keys(localStorage).filter(k=>k.startsWith('yq2_'))),[]);R.workflowComplete=true;
   // 所有失败逐条保留，人工按请求、操作与信号事件判定，不能按 URL/错误一概豁免。
   R.unresolvedRequests=R.network.filter(e=>e.event==='failed');
   R.ok=R.unresolvedRequests.length===0;
  }catch(e){R.error=String(e.stack||e);if(activePage){const dest=path.join(out,prefix+name+'-failure.png');await activePage.screenshot({path:dest}).then(()=>R.screenshots.failure=dest).catch(()=>{});R.last=await activePage.evaluate(()=>window.__rainProbe?.snapshot()).catch(()=>null)}}
  finally{release();if(activePage)R.events=await activePage.evaluate(()=>window.__rainProbe?.events||[]).catch(()=>[]);if(activeContext)await activeContext.close();activeContext=activePage=null;fs.writeFileSync(reportPath,JSON.stringify(report,null,2))}
 }
 report.workflowComplete=selected.every(([name])=>report.cases[name]?.workflowComplete);report.ok=selected.every(([name])=>report.cases[name]?.ok)}catch(e){report.fatal=String(e.stack||e)}finally{if(activeContext)await activeContext.close();if(browser)await browser.close();fs.writeFileSync(reportPath,JSON.stringify(report,null,2));console.log(JSON.stringify({report:reportPath,workflowComplete:report.workflowComplete,ok:report.ok},null,2));if(!report.ok)process.exitCode=1}
})();

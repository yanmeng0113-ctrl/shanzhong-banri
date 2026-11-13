// 本机诊断；逐项串行，独立非持久存档。VARIANT=candidate|baseline，SOURCE_ROOT 为服务器的 v2 目录，CASES 可选逗号分隔。
// node v2/test/run_media_causality.js http://127.0.0.1:18949/
// 为区分同 URL 并发，测试专用注入会改写录音 URL；它改变了缓存行为，不能替代无扰动回归或真人听感。
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const crypto=require('node:crypto'),http=require('node:http');
const {chromium}=require(require.resolve('playwright',{paths:[path.join(__dirname,'../../test')]}));
const base=new URL(process.argv[2]||'http://127.0.0.1:18949/');
assert.equal(base.protocol,'http:');assert(['localhost','127.0.0.1'].includes(base.hostname));
assert.equal(base.pathname,'/');assert(!base.search&&!base.hash&&!base.username&&!base.password);
const variant=process.env.VARIANT;assert(['candidate','baseline'].includes(variant),'必须指定 VARIANT=candidate 或 baseline');
assert(process.env.SOURCE_ROOT&&path.isAbsolute(process.env.SOURCE_ROOT),'必须指定对应服务器的绝对路径 SOURCE_ROOT');
const available=variant==='candidate'?['change-after-sit','ordinary-exit','failure-clear-exit-login','cancel-slow-map']:['change-after-sit','ordinary-exit'];
const cases=process.env.CASES?[...new Set(process.env.CASES.split(',').map(s=>s.trim()).filter(Boolean))]:available;
assert(cases.length&&cases.every(x=>available.includes(x)),'CASES 不属于所选版本的可用用例');
const out=path.join(__dirname,'../../shots');fs.mkdirSync(out,{recursive:true});
const prefix=`media-causality-${Date.now()}-${variant}-`,file=path.join(out,prefix+'report.json');
const report={variant,base:base.href,cases:{},selected:cases,limitations:'测试注入为媒体实例修改 URL 查询参数，影响缓存且有观测开销；本机资源字节对照不证明生产环境或听感。各用例为虚构隔离存档；网络错误仅按证据记录，不自动认定为预期。',comparison:null};
function getBytes(query){return new Promise((resolve,reject)=>{const u=new URL('audio/bgm/xinjing.mp3'+query,base);http.get(u,r=>{const chunks=[];r.on('data',c=>chunks.push(c));r.on('end',()=>{const b=Buffer.concat(chunks);resolve({url:u.href,status:r.statusCode,bytes:b.length,sha256:crypto.createHash('sha256').update(b).digest('hex')})});r.on('error',reject)}).on('error',reject)})}
const seeds={east:{map:'east',x:388,y:390,face:'up'},court:{map:'court',x:115,y:632,face:'left'},outer:{map:'outer',x:188,y:280,face:'up'}};
function seed(map){return {nick:'山中测试客',look:{id:'m_short',gender:'male',skin:'light'},last_pos:seeds[map],visited:['foot','outer','court','east','dao'],coach_done:1,visits:1,robe_seen:['cream','greyblue','tea']}}
(async()=>{
 let browser;
 try{
  const [plain,tagged]=await Promise.all([getBytes(''),getBytes('?probe_media=bytecheck')]);
  const sourcePath=path.join(process.env.SOURCE_ROOT,'audio','bgm','xinjing.mp3'),sourceBytes=fs.readFileSync(sourcePath);
  const source={path:sourcePath,bytes:sourceBytes.length,sha256:crypto.createHash('sha256').update(sourceBytes).digest('hex')};
  report.comparison={source,plain,tagged,equal:plain.status===200&&tagged.status===200&&source.bytes>0&&source.bytes===plain.bytes&&source.bytes===tagged.bytes&&source.sha256===plain.sha256&&source.sha256===tagged.sha256};
  assert(report.comparison.equal,'带查询参数的音频与原音频不相同');
  browser=await chromium.launch();
  for(const name of cases){
   const R=report.cases[name]={workflowComplete:false,events:[],network:[],screenshots:{},errors:[],requests:[],states:[]};let ctx,page,cdp,phase='opening',release=()=>{};
   try{
    ctx=await browser.newContext({viewport:{width:1280,height:800}});page=await ctx.newPage();page.setDefaultTimeout(15000);
    cdp=await ctx.newCDPSession(page);await cdp.send('Network.enable');const ids=new Map();
    cdp.on('Network.requestWillBeSent',e=>{try{const u=new URL(e.request.url);if(u.origin!==base.origin||u.pathname!=='/audio/bgm/xinjing.mp3')return;ids.set(e.requestId,{wall:e.wallTime,mono:e.timestamp});R.network.push({event:'request',requestId:e.requestId,url:e.request.url,probeId:u.searchParams.get('probe_media'),type:e.type,wallTimeMs:e.wallTime*1000,phase})}catch(_){}});
    for(const event of ['Network.responseReceived','Network.loadingFinished','Network.loadingFailed'])cdp.on(event,e=>{const start=ids.get(e.requestId);if(start)R.network.push({event,requestId:e.requestId,wallTimeMs:(start.wall+e.timestamp-start.mono)*1000,error:e.errorText??null,canceled:e.canceled??null,status:e.response?.status??null,phase})});
    await page.addInitScript(()=>{
     const p=HTMLMediaElement.prototype,src=Object.getOwnPropertyDescriptor(p,'src'),old={load:p.load,pause:p.pause,play:p.play,remove:p.removeAttribute};
     const ids=new WeakMap(),trace=window.__mediaProbe=[],all=new Map();let seq=0;
     const snap=e=>({src:e.getAttribute('src'),currentSrc:e.currentSrc,paused:e.paused,currentTime:e.currentTime,readyState:e.readyState,networkState:e.networkState,error:e.error?.code??null});
     const record=(event,e,extra={})=>{const id=ids.get(e);if(id)trace.push({event,id,wallTimeMs:performance.timeOrigin+performance.now(),...snap(e),...extra})};
     const observe=e=>{if(ids.has(e))return ids.get(e);const id=String(++seq);ids.set(e,id);all.set(id,e);for(const type of ['abort','emptied','error','playing','pause','waiting','stalled','ended'])e.addEventListener(type,()=>record(type,e));record('observed',e);return id};
     Object.defineProperty(p,'src',{...src,set(value){let v=value;try{const u=new URL(String(value),location.href);if(u.origin===location.origin&&u.pathname==='/audio/bgm/xinjing.mp3'){const id=observe(this);u.searchParams.set('probe_media',id);v=u.href;record('assign-src-before',this,{original:String(value),assigned:v})}}catch(_){}const result=Reflect.apply(src.set,this,[v]);record('assign-src-after',this);return result}});
     for(const name of ['load','pause','play'])p[name]=function(...args){record(name+'-before',this);try{const result=Reflect.apply(old[name],this,args);record(name+'-after',this);if(name==='play'&&result&&typeof result.then==='function')result.then(()=>record('play-resolved',this),e=>record('play-rejected',this,{reason:String(e)}));return result}catch(e){record(name+'-throw',this,{reason:String(e)});throw e}};
     p.removeAttribute=function(...args){if(String(args[0]).toLowerCase()==='src')record('remove-src-before',this);const result=Reflect.apply(old.remove,this,args);if(String(args[0]).toLowerCase()==='src')record('remove-src-after',this);return result};
     window.__mediaProbeSnapshot=label=>{for(const e of all.values())record('sample',e,{label})};
     setInterval(()=>window.__mediaProbeSnapshot('periodic'),500);
    });
    await page.addInitScript(values=>{for(const [k,v] of Object.entries(values))localStorage.setItem('yq2t_'+k,JSON.stringify(v))},seed(name==='change-after-sit'?'east':name==='cancel-slow-map'?'outer':'court'));
    page.on('pageerror',e=>R.errors.push({kind:'pageerror',text:String(e),phase}));page.on('console',m=>{if(m.type()==='error')R.errors.push({kind:'console',text:m.text(),phase})});
    page.on('requestfailed',r=>R.requests.push({url:r.url(),type:r.resourceType(),error:r.failure()?.errorText,phase}));
    const shot=async label=>{const dest=path.join(out,prefix+name+'-'+label+'.png');await page.screenshot({path:dest});R.screenshots[label]=dest};
    const mark=async label=>{phase=label;R.states.push(await page.evaluate(label=>{window.__mediaProbeSnapshot(label);return{label,wallTimeMs:performance.timeOrigin+performance.now(),musicId:window.Sfx?.musicId??null,started:!!window.Game?.started,map:window.__world?.mapId??null,mg:window.Game?.mg??null}},label))};
    const click=async selector=>{const e=page.locator(selector).first();await e.waitFor({state:'visible'});await e.click()};
    const url=new URL(base);url.search='?dev&days=8&date=2026-11-13&hour=10';
    let held=false,requested;
    if(name==='cancel-slow-map'){let seen;const blocked=new Promise(r=>release=r);requested=new Promise(r=>seen=r);await page.route('**/assets/map_court.webp',async route=>{seen();await blocked;await route.continue().catch(()=>{})})}
    await page.goto(url.href,{waitUntil:'domcontentloaded'});await page.waitForFunction(()=>window.__booted,null,{timeout:30000});assert.equal(await page.evaluate(()=>Store.NS),'yq2t_');
    await click('#enter');await page.waitForFunction(()=>Game.started&&window.__world?.hero,null,{timeout:30000});
    for(const [selector,close] of [['#tripSkip','#tripSkip'],['#coachOk','#coachOk'],['#daoGuide','#daoSkip']])if(await page.locator(selector).isVisible())await click(close);
    await mark('world-entered');await page.waitForTimeout(1500);await mark('world-before-action');
    if(name==='change-after-sit'){
     await click('#btnMap');await click('#mapBody .mpAct[data-map="east"][data-hot="zen"]');await page.waitForFunction(()=>Game.mg==='zen',null,{timeout:120000});await mark('zen');await page.waitForTimeout(1500);await shot('zen');
     await click('#mgExit');await page.waitForFunction(()=>!Game.mg);await mark('east-return');await page.waitForTimeout(4000);await mark('east-settled');assert.equal(await page.evaluate(()=>window.__world?.mapId),'east');
    }else{
     if(name==='failure-clear-exit-login'){
      await page.route('**/assets/fish/fish_ji.png',r=>r.fulfill({status:404,body:''}));await page.waitForFunction(()=>{const a=document.getElementById('act');return !a.classList.contains('hidden')&&/钓鱼/.test(a.textContent||'')});await click('#act');await page.waitForFunction(()=>{const e=document.getElementById('assetStatus');return !!e&&!e.classList.contains('hidden')&&/暂时没有载入|未能|失败|网络|重试|再试/.test(e.textContent||'')},null,{timeout:30000});await mark('failure-visible');
      await page.evaluate(()=>{window.__probeExitClick=[];const snap=phase=>{const e=document.getElementById('assetStatus');window.__probeExitClick.push({phase,at:performance.timeOrigin+performance.now(),visible:!!e&&!e.classList.contains('hidden'),text:e?.textContent??null,started:!!Game.started})};document.addEventListener('click',e=>{if(e.isTrusted&&e.target?.closest?.('#exitAccept'))snap('capture')},true);document.addEventListener('click',e=>{if(e.isTrusted&&e.target?.closest?.('#exitAccept'))snap('bubble')})});
     }
     if(name==='cancel-slow-map'){await page.keyboard.down('ArrowUp');held=true;try{await Promise.race([requested,new Promise((_,reject)=>setTimeout(()=>reject(Error('未观察到延迟地图请求')),15000))])}finally{await page.keyboard.up('ArrowUp');held=false}await mark('map-waiting')}
     await click('#btnExit');await click('#exitAccept');await page.locator('#login').waitFor({state:'visible'});await mark('exited');
     if(name==='failure-clear-exit-login'){R.exitClick=await page.evaluate(()=>window.__probeExitClick);assert(R.exitClick.length===2&&R.exitClick[0].phase==='capture'&&R.exitClick[0].visible&&R.exitClick[0].started&&R.exitClick[1].phase==='bubble'&&!R.exitClick[1].visible&&!R.exitClick[1].text&&!R.exitClick[1].started,'同一确认点击前须有失败提示，点击后须立即清除并退出')}
     if(name==='cancel-slow-map'){const response=page.waitForResponse(r=>new URL(r.url()).pathname==='/assets/map_court.webp',{timeout:15000});release();await response;await page.waitForFunction(()=>Game.game.textures.exists('map_court')&&!Game.game.scene.getScene('Boot').load.isLoading(),null,{timeout:30000})}else release();
     await page.waitForTimeout(3000);await mark('exit-settled');assert.equal(await page.evaluate(()=>!!Game.started),false);assert(await page.locator('#login').isVisible());
    }
    await shot('final');assert.deepEqual(await page.evaluate(()=>Object.keys(localStorage).filter(k=>k.startsWith('yq2_'))),[]);R.workflowComplete=true;
   }catch(e){R.error=String(e.stack||e);if(page)await page.screenshot({path:path.join(out,prefix+name+'-failure.png')}).then(()=>{R.screenshots.failure=path.join(out,prefix+name+'-failure.png')}).catch(()=>{})}
   finally{release();if(page)R.events=await page.evaluate(()=>window.__mediaProbe||[]).catch(()=>[]);const observed=[...new Set(R.events.map(e=>e.id))];const requestedIds=[...new Set(R.network.filter(e=>e.event==='request').map(e=>e.probeId).filter(Boolean))];R.evidence={observedIds:observed,requestedIds,allRequestsBound:R.network.filter(e=>e.event==='request').length>0&&R.network.filter(e=>e.event==='request').every(e=>e.probeId&&observed.includes(e.probeId)),playingIds:[...new Set(R.events.filter(e=>e.event==='playing').map(e=>e.id))],advancedIds:observed.filter(id=>{const t=R.events.filter(e=>e.id===id&&typeof e.currentTime==='number').map(e=>e.currentTime);return t.length>1&&Math.max(...t)-Math.min(...t)>.1}),classification:'未自动分类，需逐请求检查事件顺序及错误；浏览器听感未经人工验证'};if(ctx)await ctx.close();fs.writeFileSync(file,JSON.stringify(report,null,2))}
  }
 }catch(e){report.fatal=String(e.stack||e)}finally{if(browser)await browser.close();report.workflowComplete=!report.fatal&&cases.every(name=>report.cases[name]?.workflowComplete);fs.writeFileSync(file,JSON.stringify(report,null,2));console.log('REPORT',file,'WORKFLOW_COMPLETE',report.workflowComplete);if(!report.workflowComplete)process.exitCode=1}
})();

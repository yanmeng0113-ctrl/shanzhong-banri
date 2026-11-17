const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {chromium}=require(require.resolve('playwright',{paths:[path.resolve(__dirname,'../../test')]}));
const base=new URL(process.argv[2]||'http://127.0.0.1:18972/');
if(base.username||base.password||!['127.0.0.1','localhost','yunqi-shanzhong-v2.vercel.app'].includes(base.hostname))throw Error('Only localhost or the original v2 production host is allowed');
const production=base.hostname==='yunqi-shanzhong-v2.vercel.app';if(production&&base.protocol!=='https:')throw Error('Production requires HTTPS');
const prefix='new-bgm-'+(production?'live':'local')+'-'+Date.now(),out=path.resolve(__dirname,'../../shots');fs.mkdirSync(out,{recursive:true});
const reportFile=path.join(out,prefix+'-report.json'),report={ok:false,okMeaning:'Functional assertions only. All media ERR_ABORTED remain unresolved; ok does not establish that those requests were expected or that the network was clear.',base:base.href,fixture:'Fresh isolated contexts with dev namespace; world restarts only establish scene preconditions. Login, map activity, copy character, mute and exit use real mouse/touch. East/copy transitions assert the same media and advancing playback with no play/pause/load calls. NATURAL_LOOP=1 additionally waits one full desktop cycle without seeking. Other loop checks use a controlled seek. This is not a real iPhone or physical hearing test.',cases:{}};
(async()=>{let browser,ctx,page,R;try{
 browser=await chromium.launch();
 const views=production?[['desktop',1280,800],['mobile375',375,667],['landscape',1024,572]]:[['desktop',1280,800],['mobile390',390,844],['mobile375',375,667],['landscape',1024,572]];
 for(const [label,width,height]of views){
  R=report.cases[label]={ok:false,states:{},errors:[],failedRequests:[],responses:[],shots:{}};
  const observed=R;
  const touch=width<500;ctx=await browser.newContext({viewport:{width,height},isMobile:touch,hasTouch:touch});
  await ctx.addInitScript(()=>{
   const Native=window.Audio;window.__newBgm={media:[],sources:new WeakMap(),calls:[]};
   for(const name of ['play','pause','load']){const original=HTMLMediaElement.prototype[name];HTMLMediaElement.prototype[name]=function(...args){__newBgm.calls.push({name,id:__newBgm.media.indexOf(this),src:this.getAttribute('src'),time:this.currentTime,at:performance.now()});return original.apply(this,args);};}
   __newBgm.findByFile=file=>{const p=window.Sfx?.audioState().players.find(p=>p.src.endsWith(file)&&!p.paused);return __newBgm.media.find(m=>!m.paused&&(p?.mediaSrc?m.getAttribute('src')===p.mediaSrc:m.getAttribute('src')?.endsWith(file)))};
   function Observed(...a){const m=new Native(...a);__newBgm.media.push(m);return m;}Observed.prototype=Native.prototype;Object.setPrototypeOf(Observed,Native);window.Audio=Observed;
   const P=(window.AudioContext||window.webkitAudioContext).prototype,f=P.createMediaElementSource;
   P.createMediaElementSource=function(m){const s=f.call(this,m);__newBgm.sources.set(m,s);return s;};
  });
  page=await ctx.newPage();page.setDefaultTimeout(30000);
  page.on('pageerror',e=>observed.errors.push('pageerror '+e.message));page.on('console',m=>{if(m.type()==='error')observed.errors.push('console '+m.text());});
  page.on('response',r=>{if(r.url().includes('/audio/bgm/'))observed.responses.push({url:r.url(),status:r.status()});if(r.status()>=400)observed.errors.push('HTTP '+r.status()+' '+r.url());});
  page.on('requestfailed',r=>observed.failedRequests.push({url:r.url(),error:r.failure()?.errorText,type:r.resourceType()}));
  const click=async sel=>{const e=page.locator(sel).first();if(touch)await e.tap();else await e.click();};
  const shot=async name=>{const f=path.join(out,prefix+'-'+label+'-'+name+'.png');await page.screenshot({path:f});R.shots[name]=f;};
  const snapshot=()=>page.evaluate(()=>({music:Sfx.audioState(),map:__world?.mapId,mg:Game.mg,ambient:Sfx.ambKind,active:__newBgm.media.filter(a=>a.getAttribute('src')&&!a.paused).map(a=>({src:a.getAttribute('src'),time:a.currentTime,duration:a.duration,error:a.error?.code||null}))}));
  const playing=async(scene,file)=>{
   await page.waitForFunction(({scene,file})=>Sfx.musicId===scene&&Sfx.recordedMusic?.status==='playing'&&Sfx.recordedMusic.src.endsWith(file),{scene,file},{timeout:45000});
   await page.evaluate(file=>{const m=__newBgm.findByFile(file),ac=Sfx.ctx();if(!m)throw Error('Missing media');const a=ac.createAnalyser();a.fftSize=2048;__newBgm.sources.get(m).connect(a);window.__newBgm.sourceMeter=a;if(!__newBgm.masterMeter){const master=ac.createAnalyser();master.fftSize=2048;Sfx.out().connect(master);__newBgm.masterMeter=master;}},file);
   await page.waitForFunction(()=>{return [__newBgm.sourceMeter,__newBgm.masterMeter].every(a=>{const b=new Float32Array(a.fftSize);a.getFloatTimeDomainData(b);return b.some(v=>Math.abs(v)>1e-5);});},null,{timeout:15000});
   const s=await snapshot();assert.equal(s.active.length,1);assert.equal(s.active[0].error,null);assert.equal(s.music.context,'running');assert.equal(s.music.lastMusicFailure,null);R.states[scene]=s;return s;
  };
  const fixture=async map=>{await page.evaluate(map=>{if(Store.NS!=='yq2t_')throw Error('Unsafe namespace');window.__oldHero=__world.hero;Game.game.scene.getScene('World').scene.restart({map,spawn:{x:240,y:600,face:'up'}});},map);await page.waitForFunction(map=>__world.mapId===map&&__world.hero&&__world.hero!==__oldHero,map,{timeout:30000});if(await page.locator('#daoGuide').isVisible())await click('#daoSkip');};
  const u=new URL(base);u.search='?dev&days=8&date=2026-11-16&hour=10';await page.goto(u.href,{waitUntil:'domcontentloaded'});await page.waitForFunction(()=>window.__booted,null,{timeout:60000});assert.equal(await page.evaluate(()=>Store.NS),'yq2t_');
  assert.equal(await page.evaluate(()=>Sfx.ctx()),null);assert.equal(await page.evaluate(()=>__newBgm.media.length),0);assert.equal(R.responses.length,0);
  await page.fill('#nick','听山客');await click('#enter');if(await page.locator('#lookPicker').isVisible()){await click('[data-look-id="m_short"]');await click('#lookConfirm');}
  await page.waitForFunction(()=>Game.started&&window.__world?.hero,null,{timeout:60000});for(const sel of ['#tripSkip','#coachOk','#daoSkip'])if(await page.locator(sel).isVisible())await click(sel);
  await click('#btnMap');await page.locator('#map').waitFor({state:'visible'});await click('#map [data-close="map"]');
  for(const [scene,file]of [['outer','outer-loop-v1.mp3'],['home','home-loop-v1.mp3']]){await fixture(scene);await playing(scene,file);await shot(scene);}
  await fixture('east');await playing('east','copy-loop-v1.mp3');
  await page.waitForTimeout(1500);await shot('east');
  const checkpoint=()=>page.evaluate(()=>{const m=__newBgm.findByFile('copy-loop-v1.mp3');if(!m)throw Error('Missing shared media');return{id:__newBgm.media.indexOf(m),time:m.currentTime,calls:__newBgm.calls.length};});
  const continuous=async(before,label)=>{const after=await checkpoint(),calls=await page.evaluate(({from,id})=>__newBgm.calls.slice(from).filter(c=>c.id===id),{from:before.calls,id:before.id});assert.equal(after.id,before.id);assert(after.time>before.time,label+' playback did not advance');assert.deepEqual(calls,[]);R.states[label]={before,after,mediaCalls:calls};};
  const beforeCopy=await checkpoint();
  await click('#btnMap');await click('#mapBody .mpAct[data-map="east"][data-hot="copy"]');await page.waitForFunction(()=>Game.mg==='copy'&&window.__copy?.line,null,{timeout:90000});
  await playing('copy','copy-loop-v1.mp3');assert.equal(await page.evaluate(()=>Sfx.ambKind),null);await continuous(beforeCopy,'eastToCopy');
  const n=await page.evaluate(()=>__copy.tiles.findIndex(t=>t.c===[...__copy.line.text][0]));await click('#copyPaper .tile[data-n="'+n+'"]');assert.equal(await page.evaluate(()=>__copy.k),1);await shot('copy');
  await click('#mgMute');await page.waitForFunction(()=>Sfx.muted&&Sfx.out().gain.value<.001);await page.waitForFunction(()=>{const a=__newBgm.masterMeter,b=new Float32Array(a.fftSize);a.getFloatTimeDomainData(b);return b.every(v=>Math.abs(v)<1e-6);});R.states.muted=await snapshot();
  await click('#mgMute');await page.waitForFunction(()=>!Sfx.muted&&Sfx.out().gain.value>.99);await playing('copy','copy-loop-v1.mp3');
  if(process.env.NATURAL_LOOP==='1'&&label==='desktop'){
   await page.evaluate(()=>{const m=__newBgm.findByFile('copy-loop-v1.mp3');window.__naturalLoop={start:performance.now(),time:m.currentTime,duration:m.duration,samples:[]};window.__naturalTimer=setInterval(()=>__naturalLoop.samples.push({at:performance.now(),time:m.currentTime,paused:m.paused,error:m.error?.code||null}),100);});
   console.log('Waiting for one natural desktop loop');
   await page.waitForFunction(()=>performance.now()-__naturalLoop.start>(__naturalLoop.duration+2)*1000,null,{timeout:150000});
   const natural=await page.evaluate(()=>{clearInterval(__naturalTimer);return __naturalLoop;});
   assert(natural.samples.length>100);assert(natural.samples.every(s=>!s.paused&&s.error===null));
   natural.wraps=natural.samples.filter((s,i)=>i&&s.time<natural.samples[i-1].time-2).length;assert(natural.wraps>=1);
   natural.maxSampleGapMs=Math.max(...natural.samples.slice(1).map((s,i)=>s.at-natural.samples[i].at));
   R.states.naturalLoop=natural;
  }
  await page.waitForFunction(()=>{const a=__newBgm.media.find(a=>a.getAttribute('src')?.endsWith('copy-loop-v1.mp3')&&!a.paused);return a&&a.buffered.length&&a.buffered.end(a.buffered.length-1)>a.duration-.1;},null,{timeout:60000});
  await page.evaluate(()=>{const a=__newBgm.media.find(a=>a.getAttribute('src')?.endsWith('copy-loop-v1.mp3')&&!a.paused);a.currentTime=a.duration-.35;});
  await page.waitForFunction(()=>__newBgm.media.some(a=>a.getAttribute('src')?.endsWith('copy-loop-v1.mp3')&&!a.paused&&a.currentTime<1.5),null,{timeout:6000});R.states.controlledLoop=await snapshot();
  await page.waitForTimeout(300);const beforeReturn=await checkpoint();
  await click('#mgExit');await page.waitForFunction(()=>!Game.mg);await playing('east','copy-loop-v1.mp3');await continuous(beforeReturn,'copyToEast');await shot('returned-east');
  for(const [scene,file]of [['court','dabei-loop.mp3'],['dao','kongshan-gui.mp3'],['home','home-loop-v1.mp3']]){await fixture(scene);await playing(scene,file);}
  await click('#btnExit');await click('#exitAccept');await page.locator('#login').waitFor({state:'visible'});assert.equal(await page.evaluate(()=>Game.started),false);assert.equal((await snapshot()).active.length,0);await shot('exit');
  await ctx.close();ctx=null;page=null;
  assert.deepEqual(R.errors,[]);const unresolved=R.failedRequests.filter(r=>r.error==='net::ERR_ABORTED'&&r.type==='media'&&(r.url.includes('/audio/bgm/')||r.url.startsWith('blob:')));
  const otherFailures=R.failedRequests.filter(r=>!unresolved.includes(r));assert.deepEqual(otherFailures,[]);
  R.abortedMediaRequests=R.failedRequests.filter(r=>r.error==='net::ERR_ABORTED');R.unresolvedMediaAborts=unresolved;R.strictNetworkClear=R.failedRequests.length===0;R.functionalChecksPassed=true;R.ok=true;
  fs.writeFileSync(reportFile,JSON.stringify(report,null,2));
 }
 report.ok=true;
}catch(e){report.error=String(e.stack||e);if(page)await page.screenshot({path:path.join(out,prefix+'-failure.png')}).catch(()=>{});process.exitCode=1;}
finally{if(ctx)await ctx.close();if(browser)await browser.close();fs.writeFileSync(reportFile,JSON.stringify(report,null,2));console.log(JSON.stringify({ok:report.ok,report:reportFile,error:report.error}));}})();

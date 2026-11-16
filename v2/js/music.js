// 场景配乐：三处原创配乐，以及老板确认可用于游戏的《心经》《大悲咒》《空山归》录音。
// 每个场景 = 一条很轻的长音底（根音 + 五度，慢速起伏）+ 稀疏的五声音阶旋律（2.5–7 秒一个音）+ 场景环境声。
// 切场景时旧的 2 秒淡出、新的 2.5 秒淡入；所有声音都走 Sfx 的总音量（静音键全管），第一次点击（进入）之后才会出声。
(function(){
const A=window.Sfx;let cur=null,verb=null;const fading=new Set();
// 五声音阶（宫调式）：1 2 3 5 6；base 为宫音频率
const PENTA=[0,2,4,7,9];
const hz=(base,step)=>{const o=Math.floor(step/5),k=((step%5)+5)%5;return base*Math.pow(2,o+PENTA[k]/12)};
function reverb(ac){if(verb)return verb;const len=ac.sampleRate*3.2,b=ac.createBuffer(2,len,ac.sampleRate);
 for(let c=0;c<2;c++){const d=b.getChannelData(c);for(let i=0;i<len;i++)d[i]=(Math.random()*2-1)*Math.pow(1-i/len,2.6)}
 const cv=ac.createConvolver();cv.buffer=b;const g=ac.createGain();g.gain.value=.55;cv.connect(g).connect(A.out());verb=cv;return cv}
function noiseBuf(ac,sec,brown){const n=ac.sampleRate*sec,b=ac.createBuffer(1,n,ac.sampleRate),d=b.getChannelData(0);let l=0;
 for(let i=0;i<n;i++){const w=Math.random()*2-1;if(brown){l=(l+.02*w)/1.02;d[i]=l*3.2}else d[i]=w}return b}
// —— 场景声部 ——
// S.drone: [宫音倍数, 音量]；S.mel: {base, lo, hi, gap:[min,max], voice, vol}；S.env: 环境声列表
const SCENES={
 outer:{name:'山门外',base:196,drone:.018,mel:{lo:5,hi:12,gap:[4,8],voice:'bell',vol:.035},env:['wind','farBell']},
 court:{name:'云栖小院',base:220,drone:.014,mel:{lo:5,hi:12,gap:[3.5,7],voice:'pluck',vol:.06},env:['birds','water']},
 east:{name:'东院',base:174.6,drone:.014,mel:{lo:4,hi:11,gap:[4,8],voice:'flute',vol:.03},env:['bamboo','birds']},
 foot:{name:'山脚岔路口',base:196,drone:.012,mel:{lo:5,hi:11,gap:[4,8],voice:'pluck',vol:.05},env:['stream','wind','birds']},
 dao:{name:'青崖小观',base:146.8,drone:.014,mel:{lo:3,hi:10,gap:[3,6.5],voice:'qin',vol:.09},env:['pine']},
 muyu:{name:'大殿',base:130.8,drone:.012,mel:null,env:['farBell']},           // 历史配置；当前佛堂仅用指定录音，失败保持安静。
 bell:{name:'钟亭',base:98,drone:.016,mel:{lo:5,hi:10,gap:[6,11],voice:'bell',vol:.025},env:['wind']},
 zen:{name:'禅堂',base:130.8,drone:.02,mel:{lo:5,hi:9,gap:[9,15],voice:'bowl',vol:.05},env:[]},
 copy:{name:'抄经堂',base:174.6,drone:.012,mel:{lo:6,hi:12,gap:[5,9],voice:'bell',vol:.02},env:['waterClock']},
 rain:{name:'竹林雨亭',base:146.8,drone:.01,mel:{lo:4,hi:9,gap:[6,11],voice:'flute',vol:.022},env:[]},  // 雨声沿用原雨景
 star:{name:'观星台',base:110,drone:.02,mel:{lo:7,hi:14,gap:[5,10],voice:'bell',vol:.018},env:['insects']},
 qin:{name:'琴亭',base:146.8,drone:.01,mel:null,env:['pine']},                // 琴亭本身就弹琴，只留松风
 dan:{name:'丹房',base:164.8,drone:.012,mel:{lo:3,hi:9,gap:[5,9],voice:'qin',vol:.05},env:['fire']},
 jingshi:{name:'静室',base:146.8,drone:.018,mel:{lo:3,hi:8,gap:[8,14],voice:'xun',vol:.03},env:['pine']},
 fishing:null,sweep:null,taiji:null,herb:null,                                // 室外小游戏：沿用所在地图的配乐
};
SCENES.home={...SCENES.court,name:'我的家园'}; // 家园此前使用小院的程序回退。
const LIST={};
const RECORDING={src:'audio/bgm/xinjing-trim40-loop-v2.mp3',label:'背景唱诵《心经》',volume:.45};
// 先前整曲测得《空山归》比未剪辑《心经》高约 9.06 LU；沿用原播放增益。
const DAO_RECORDING={src:'audio/bgm/kongshan-gui.mp3',label:'背景音乐《空山归》',volume:.159};
const HALL_RECORDING={src:'audio/bgm/dabei-loop.mp3',label:'背景唱诵《大悲咒》',volume:.45};
const SCENE_RECORDINGS={
 home:{src:'audio/bgm/home-loop-v1.mp3',label:'背景音乐 · 家园',volume:.45},
 copy:{src:'audio/bgm/copy-loop-v1.mp3',label:'背景音乐 · 抄经堂',volume:.45},
 outer:{src:'audio/bgm/outer-loop-v1.mp3',label:'背景音乐 · 山门外',volume:.45},
};
const RECORDED_SCENES=new Set(['east']);
const DAO_SCENES=new Set(['dao','jingshi']);
const HALL_SCENES=new Set(['court','muyu']);
const recordingFor=id=>HALL_SCENES.has(id)?HALL_RECORDING:DAO_SCENES.has(id)?DAO_RECORDING:SCENE_RECORDINGS[id]||(RECORDED_SCENES.has(id)?RECORDING:null);
const RECORDING_TIMEOUT=20000;
const failedRecordings=new Set();let recordingNoticeShown=false,pageRestore=null,practiceSynth=null;
const recordingPlayers=new Map();let playerId=0,courtRetry=null,hallWarmAllowed=false,hallWarmTask=null,hallWarmURL=null,hallWarmVersion=0;
function clearCourtRetry(){if(courtRetry)courtRetry.remove();courtRetry=null}
function showCourtRetry(){
 if(document.hidden||courtRetry)return;const controls=document.getElementById?.('hud')?.querySelector?.('.btns');if(!controls?.appendChild||!document.createElement)return;
 const button=document.createElement('button');button.id='courtMusicRetry';button.type='button';button.textContent='背景音乐未能载入 · 重试';button.setAttribute('aria-live','polite');
 button.style.cssText='position:fixed;left:50%;top:calc(230px + env(safe-area-inset-top));transform:translateX(-50%);z-index:12;pointer-events:auto;max-width:90vw;background:#3a2c22f2;color:#fff3d6;border:1px solid #8a6f52;border-radius:10px;padding:9px 14px;font-size:14px;';
 button.addEventListener('pointerdown',e=>e.stopPropagation());button.onclick=e=>{e.stopPropagation();A.retryMusic(true)};controls.appendChild(button);courtRetry=button;
}

// 原创 20ms 零值 PCM，仅在玩家首次点击内解锁媒体实例，不替代背景录音。
const SILENT_PRIMER='data:audio/wav;base64,UklGRmQBAABXQVZFZm10IBAAAAABAAEAQB8AAIA+AAACABAAZGF0YUABAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA==';
function recordingPlayer(recording,ac){
 let p=recordingPlayers.get(recording.src);if(p)return p;
 const media=new Audio();media.preload='none';media.loop=true;media.playsInline=true;
 const source=ac.createMediaElementSource(media);p={id:++playerId,media,source,epoch:0};recordingPlayers.set(recording.src,p);return p;
}
// 完整取回原件再交给同一已解锁媒体，避免原生 preload 播放时续发 Range。
function revokeHallURL(url){if(url)try{URL.revokeObjectURL(url)}catch(e){}}
function discardPageRestore(){revokeHallURL(pageRestore&&pageRestore.blobURL);pageRestore=null}
function prepareHallMusic(){
 if(!hallWarmAllowed||document.hidden)return;const p=recordingPlayers.get(HALL_RECORDING.src);if(!p||cur&&cur.media===p.media)return;
 if(p.priming){p.warmAfterPrime=true;return}
 if(hallWarmTask||hallWarmURL||typeof fetch!=='function'||typeof AbortController!=='function'||typeof URL==='undefined'||typeof URL.createObjectURL!=='function'||typeof URL.revokeObjectURL!=='function')return;
 const version=++hallWarmVersion,controller=new AbortController(),active=()=>hallWarmAllowed&&!document.hidden&&hallWarmVersion===version;
 const task={version,controller,timer:setTimeout(()=>{if(hallWarmTask===task)takeHallWarm()},RECORDING_TIMEOUT)};hallWarmTask=task;
 try{Promise.resolve(fetch(HALL_RECORDING.src,{signal:controller.signal,cache:'default',priority:'low'})).then(response=>{
   if(!active())return null;if(!response.ok||response.status!==200||response.type==='opaque')throw Error('hall prefetch response');
   const length=Number(response.headers?.get?.('content-length')||0);
   return response.blob().then(blob=>{if(length>0&&blob.size!==length)throw Error('hall prefetch incomplete');return blob});
  }).then(blob=>{
   if(!active()||!blob)return;if(!blob.size||!blob.type.startsWith('audio/'))throw Error('hall prefetch body');
   const url=URL.createObjectURL(blob);if(!active()){revokeHallURL(url);return}hallWarmURL=url;
  }).catch(()=>{}).finally(()=>{clearTimeout(task.timer);if(hallWarmTask===task)hallWarmTask=null})
 }catch(e){clearTimeout(task.timer);if(hallWarmTask===task)hallWarmTask=null}
}
// 已完成的URL转交调用者；未完成的请求取消，迟到结果失效。
function takeHallWarm(){
 const url=hallWarmURL;hallWarmURL=null;hallWarmVersion++;
 if(hallWarmTask){clearTimeout(hallWarmTask.timer);hallWarmTask.controller.abort();hallWarmTask=null}
 const p=recordingPlayers.get(HALL_RECORDING.src);if(p)p.warmAfterPrime=false;return url;
}
function clearHallWarm(){
 hallWarmAllowed=false;revokeHallURL(takeHallWarm());
}
A.primeMusic=function(){const ac=A.ctx();if(!ac)return;hallWarmAllowed=true;
 for(const recording of [RECORDING,DAO_RECORDING,HALL_RECORDING,...Object.values(SCENE_RECORDINGS)]){let p;
  try{p=recordingPlayer(recording,ac);if(p.primed||p.priming||cur&&cur.media===p.media)continue;
   const epoch=++p.epoch;p.priming=true;p.media.loop=false;p.media.src=SILENT_PRIMER;
   const finish=ok=>{p.priming=false;p.primed=ok;if(p.epoch!==epoch)return;p.media.pause();p.media.removeAttribute('src');p.media.load();if(p.warmAfterPrime){p.warmAfterPrime=false;prepareHallMusic()}};
   const playing=p.media.play();if(playing&&playing.then)playing.then(()=>finish(true),e=>{p.primeError={name:e.name,message:e.message};finish(false)});else finish(true);
  }catch(e){if(p){p.priming=false;p.primeError={name:e.name,message:e.message}}}
 }
 prepareHallMusic();
};
function voice(S,bus,f,v){const ac=A.ctx(),t=ac.currentTime;
 const env=(o,g,att,dec)=>{g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(v,t+att);g.gain.exponentialRampToValueAtTime(.0001,t+att+dec);o.start(t);o.stop(t+att+dec+.1)};
 const osc=(type,ff)=>{const o=ac.createOscillator();o.type=type;o.frequency.value=ff;return o};
 switch(S.mel.voice){
  case 'qin':A.qin(f,{vol:v,dur:3.2,glide:Math.random()<.25?2:0,out:bus});break;
  case 'pluck':{const o=osc('triangle',f),g=ac.createGain(),fl=ac.createBiquadFilter();fl.type='lowpass';fl.frequency.value=1800;o.connect(fl).connect(g).connect(bus);env(o,g,.01,2.2);break}
  case 'bell':{[[1,1],[2.76,.3],[5.4,.1]].forEach(([k,a])=>{const o=osc('sine',f*k),g=ac.createGain();o.connect(g).connect(bus);const vv=v*a;g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(vv,t+.008);g.gain.exponentialRampToValueAtTime(.0001,t+3.6/k);o.start(t);o.stop(t+4)});break}
  case 'bowl':{[[1,1],[2.71,.35],[5.13,.12]].forEach(([k,a])=>{const o=osc('sine',f*k),o2=osc('sine',f*k*1.004),g=ac.createGain();o.connect(g);o2.connect(g);g.connect(bus);g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(v*a,t+.05);g.gain.exponentialRampToValueAtTime(.0001,t+7);[o,o2].forEach(x=>{x.start(t);x.stop(t+7.2)})});break}
  case 'flute':case 'xun':{const o=osc('sine',f),g=ac.createGain(),vib=osc('sine',4.6),vg=ac.createGain();vg.gain.value=f*.006;vib.connect(vg).connect(o.frequency);
   const h=osc('sine',f*2),hg=ac.createGain();hg.gain.value=S.mel.voice==='xun'?.08:.22;h.connect(hg).connect(g);o.connect(g).connect(bus);
   const len=2.4+Math.random()*1.6;g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(v,t+.6);g.gain.setValueAtTime(v,t+len-.9);g.gain.linearRampToValueAtTime(0,t+len);
   [o,vib,h].forEach(x=>{x.start(t);x.stop(t+len+.1)});
   const nb=ac.createBufferSource();nb.buffer=noiseBuf(ac,len,false);const nf=ac.createBiquadFilter();nf.type='bandpass';nf.frequency.value=f*2;nf.Q.value=2;const ng=ac.createGain();ng.gain.value=v*.12;nb.connect(nf).connect(ng).connect(bus);nb.start(t);break}
 }}
// 环境声：返回 stop()
const ENV={
 wind(ac,bus){return loopNoise(ac,bus,{f:380,q:.6,vol:.05,lfo:.05,depth:.6,brown:true})},
 pine(ac,bus){return loopNoise(ac,bus,{f:900,q:.5,vol:.028,lfo:.07,depth:.7,brown:false,type:'bandpass'})},
 bamboo(ac,bus){const s=loopNoise(ac,bus,{f:1800,q:.7,vol:.012,lfo:.11,depth:.8,type:'bandpass'});return s},
 stream(ac,bus){return loopNoise(ac,bus,{f:1100,q:.9,vol:.03,lfo:.9,depth:.35,type:'bandpass'})},
 water(ac,bus){return every(1.2,3.2,()=>{const t=ac.currentTime,o=ac.createOscillator(),g=ac.createGain(),f=500+Math.random()*500;o.type='sine';o.frequency.setValueAtTime(f,t);o.frequency.exponentialRampToValueAtTime(f*1.6,t+.05);
   g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(.022,t+.006);g.gain.exponentialRampToValueAtTime(.0001,t+.16);o.connect(g).connect(bus);o.start(t);o.stop(t+.2)})},
 waterClock(ac,bus){return every(3.5,6,()=>{const t=ac.currentTime,o=ac.createOscillator(),g=ac.createGain();o.frequency.setValueAtTime(900,t);o.frequency.exponentialRampToValueAtTime(1500,t+.04);g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(.02,t+.004);g.gain.exponentialRampToValueAtTime(.0001,t+.2);o.connect(g).connect(bus);o.start(t);o.stop(t+.25)})},
 birds(ac,bus){return every(3,8,()=>{const f=2300+Math.random()*1500,n=2+Math.floor(Math.random()*3);for(let k=0;k<n;k++){const t=ac.currentTime+k*.13,o=ac.createOscillator(),g=ac.createGain();o.type='sine';o.frequency.setValueAtTime(f,t);o.frequency.exponentialRampToValueAtTime(f*1.22,t+.08);
   g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(.012,t+.01);g.gain.exponentialRampToValueAtTime(.0001,t+.1);o.connect(g).connect(bus);o.start(t);o.stop(t+.12)}})},
 farBell(ac,bus){return every(18,34,()=>{[[1,1],[2.01,.45],[2.76,.3],[4.07,.15]].forEach(([k,a])=>{const t=ac.currentTime,o=ac.createOscillator(),g=ac.createGain(),fl=ac.createBiquadFilter();fl.type='lowpass';fl.frequency.value=900;
   o.frequency.value=87*k;g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(.03*a,t+.02);g.gain.exponentialRampToValueAtTime(.0001,t+7);o.connect(fl).connect(g).connect(bus);o.start(t);o.stop(t+7.2)})},6)},
 insects(ac,bus){return every(.9,2.4,()=>{const t=ac.currentTime,f=4200+Math.random()*900,n=3+Math.floor(Math.random()*5);for(let k=0;k<n;k++){const tt=t+k*.07,o=ac.createOscillator(),g=ac.createGain();o.frequency.value=f;
   g.gain.setValueAtTime(0,tt);g.gain.linearRampToValueAtTime(.006,tt+.01);g.gain.linearRampToValueAtTime(0,tt+.045);o.connect(g).connect(bus);o.start(tt);o.stop(tt+.06)}})},
 fire(ac,bus){const s=loopNoise(ac,bus,{f:260,q:.7,vol:.03,lfo:.3,depth:.4,brown:true});const c=every(.25,1.4,()=>{const t=ac.currentTime,nb=ac.createBufferSource();nb.buffer=noiseBuf(ac,.03,false);const f=ac.createBiquadFilter();f.type='highpass';f.frequency.value=1800;const g=ac.createGain();g.gain.value=.03*Math.random();nb.connect(f).connect(g).connect(bus);nb.start(t)});
   return{stop(){s.stop();c.stop()}}},
};
function loopNoise(ac,bus,{f,q,vol,lfo,depth,brown,type='lowpass'}){const s=ac.createBufferSource();s.buffer=noiseBuf(ac,6,brown);s.loop=true;const fl=ac.createBiquadFilter();fl.type=type;fl.frequency.value=f;fl.Q.value=q;
 const g=ac.createGain();g.gain.value=vol;const l=ac.createOscillator(),lg=ac.createGain();l.frequency.value=lfo;lg.gain.value=vol*depth;l.connect(lg).connect(g.gain);
 s.connect(fl).connect(g).connect(bus);s.start();l.start();return{stop(){try{s.stop();l.stop()}catch(e){}}}}
function every(min,max,fn,first){let alive=true,h;const go=()=>{if(!alive)return;fn();h=setTimeout(go,(min+Math.random()*(max-min))*1000)};h=setTimeout(go,(first!=null?first:min*.5)*1000);return{stop(){alive=false;clearTimeout(h)}}}
// —— 对外接口 ——
function synthMusic(id){const ac=A.ctx();if(id===undefined)return;if(!(id in SCENES))return;const S=SCENES[id];if(!S)return;   // null：沿用当前
 if(cur&&cur.id===id)return;A.musicOff(2);A.musicId=id;if(!ac)return;
 const bus=ac.createGain();bus.gain.value=0;bus.gain.setValueAtTime(0,ac.currentTime);bus.gain.linearRampToValueAtTime(1,ac.currentTime+2.5);
 const dry=ac.createGain();dry.gain.value=.8;bus.connect(dry).connect(A.out());bus.connect(reverb(ac));
 const parts=[];
 if(S.drone){const dg=ac.createGain();dg.gain.value=S.drone;const lf=ac.createOscillator(),lg=ac.createGain();lf.frequency.value=.04;lg.gain.value=S.drone*.45;lf.connect(lg).connect(dg.gain);
  const os=[[S.base/2,1,'sine'],[S.base/2*1.003,.6,'sine'],[S.base*.75,.5,'sine'],[S.base,.25,'triangle']].map(([f,a,t])=>{const o=ac.createOscillator(),g=ac.createGain();o.type=t;o.frequency.value=f;g.gain.value=a;o.connect(g).connect(dg);o.start();return o});
  const fl=ac.createBiquadFilter();fl.type='lowpass';fl.frequency.value=700;dg.connect(fl).connect(bus);lf.start();parts.push({stop(){os.forEach(o=>{try{o.stop()}catch(e){}});try{lf.stop()}catch(e){}}})}
 if(S.mel){let step=S.mel.lo+Math.floor(Math.random()*(S.mel.hi-S.mel.lo));
  parts.push(every(S.mel.gap[0],S.mel.gap[1],()=>{step+=[-2,-1,-1,1,1,2,0][Math.floor(Math.random()*7)];step=Math.max(S.mel.lo,Math.min(S.mel.hi,step));voice(S,bus,hz(S.base,step),S.mel.vol*(.7+Math.random()*.3));A.musicNotes=(A.musicNotes||0)+1;
   if(Math.random()<.2)setTimeout(()=>cur&&cur.bus===bus&&voice(S,bus,hz(S.base,step+(Math.random()<.5?2:-2)),S.mel.vol*.6),700)},1.5))}
 (S.env||[]).forEach(e=>parts.push(ENV[e](ac,bus)));
 cur={id,bus,parts}};
function stopPart(c){if(!c||c.stopped)return;c.stopped=true;fading.delete(c);c.parts.forEach(p=>p.stop());try{c.bus.disconnect()}catch(e){}}
function stopFading(){[...fading].forEach(stopPart);if(verb){try{verb.disconnect()}catch(e){}verb=null}}
A.musicOff=function(fade=2){clearCourtRetry();practiceSynth=null;const ac=A.ctx(),c=cur;cur=null;if(c||A.musicId!==undefined)A.musicId=null;if(c||A.recordedMusic!==undefined)A.recordedMusic=null;
 if(fade<=0){stopPart(c);stopFading();return}
 if(!c)return;if(!ac){stopPart(c);return}
 c.bus.gain.cancelScheduledValues(ac.currentTime);c.bus.gain.setValueAtTime(c.bus.gain.value,ac.currentTime);c.bus.gain.linearRampToValueAtTime(0,ac.currentTime+fade);
 fading.add(c);setTimeout(()=>stopPart(c),fade*1000+200)};
function playRecording(r){
 if(cur!==r||r.practicePaused||document.hidden)return;
 const version=++r.playVersion;
 clearTimeout(r.playTimer);r.playTimer=setTimeout(()=>{if(cur===r&&r.playVersion===version&&!r.practicePaused&&!document.hidden)recordingFailed(r)},RECORDING_TIMEOUT);
 A.recordedMusic={id:r.id,src:r.src,label:r.recording.label,status:'loading'};
 try{const p=r.media.play();if(p&&p.then)p.then(()=>{if(r.playVersion===version)recordingPlaying(r)},e=>{if(r.playVersion===version&&!r.practicePaused&&!document.hidden)recordingRejected(r,e)})}catch(e){recordingRejected(r,e)}
}
function recordingRejected(r,e){if(cur!==r)return;A.lastMusicFailure={src:r.src,name:e&&e.name||'Error',message:e&&e.message||''};
 if(e&&e.name==='NotAllowedError'){clearTimeout(r.playTimer);r.needsGesture=true;A.musicError='轻触屏幕以开启声音';A.recordedMusic={id:r.id,src:r.src,label:r.recording.label,status:'awaiting-gesture',mediaId:r.playerId};
  if(!r.gestureNotice&&window.Game&&Game.ui){r.gestureNotice=true;Game.ui.toast(A.musicError)}return}
 recordingFailed(r);
}
function recordingPlaying(r){if(cur!==r||r.practicePaused||document.hidden||r.media.paused||r.media.ended)return;clearTimeout(r.playTimer);r.playTimer=null;A.recordedMusic={id:r.id,src:r.src,label:r.recording.label,status:'playing'};
 r.needsGesture=false;A.musicError=null;clearCourtRetry();
 if(r.src===RECORDING.src&&!recordingNoticeShown&&window.Game&&Game.ui&&Game.ui.toast){recordingNoticeShown=true;Game.ui.toast(RECORDING.label+' · 录音音轨，非同步跟唱')}
}
function hallRecordingUnavailable(id,paused=false){
 A.musicOff(0);A.musicId=id;practiceSynth=paused?id:null;
 A.musicError='背景音乐未能载入，请重试';A.recordedMusic={id,src:HALL_RECORDING.src,label:HALL_RECORDING.label,status:'error'};if(id==='court')showCourtRetry();
}
function recordingFailed(r){
 if(cur!==r)return;
 // 内存URI失败时只安全退回原件一次，不永久禁用原曲或循环重试。
 if(r.blobURL){const url=r.blobURL;r.blobURL=null;r.playVersion++;clearTimeout(r.playTimer);
  try{r.media.pause();r.media.removeAttribute('src');r.media.load()}catch(e){}revokeHallURL(url);
  try{r.media.src=r.src;
   if(r.practicePaused||document.hidden)A.recordedMusic={id:r.id,src:r.src,label:r.recording.label,status:r.practicePaused?'paused-for-practice':'loading'};else playRecording(r);return;
  }catch(e){}
 }
 failedRecordings.add(r.src);A.musicError='背景音乐暂时无法播放，已切换为程序配乐';
 if(r.media.error)A.lastMusicFailure={src:r.src,name:'MediaError',code:r.media.error.code,message:r.media.error.message||''};
 const id=r.id,paused=r.practicePaused;if(HALL_SCENES.has(id)){hallRecordingUnavailable(id,paused);return}A.musicOff(0);synthMusic(id);if(paused)A.pauseMusicRecording(true);
}
A.music=function(id,initialPaused=false){
 discardPageRestore(); // 新场景选择取代缓存页恢复，并释放未采用的URI。
 practiceSynth=null;
 // 本批涉及的场景只允许一个背景；重新进入同一首曲目时复用原媒体。
 const recording=recordingFor(id),available=recording&&!failedRecordings.has(recording.src);
 const focus=new Set(['outer','court','home','copy','muyu','dao','jingshi']),target=!!recording||!!SCENES[id];
 if(target&&(focus.has(id)||focus.has(cur?.id))){
  if(cur?.media&&available&&cur.src===recording.src)stopFading();
  else if(cur?.id!==id||fading.size)A.musicOff(0);
 }
 if(!available){if(HALL_SCENES.has(id)){hallRecordingUnavailable(id,initialPaused);return}synthMusic(id);if(initialPaused)A.pauseMusicRecording(true);return}
 const ac=A.ctx();if(!ac||!A.out())return; // 首次玩家点击解锁前不创建媒体、不请求录音。
 if(cur&&cur.media&&cur.src===recording.src){
  const changed=cur.id!==id;cur.id=id;A.musicId=id;if(initialPaused)A.pauseMusicRecording(true);else if(changed||cur.needsGesture){cur.practicePaused=false;if(cur.media.paused||cur.needsGesture)playRecording(cur);else if(A.recordedMusic?.status==='playing')recordingPlaying(cur);else if(A.recordedMusic)A.recordedMusic={...A.recordedMusic,id}}
  return;
 }
 A.musicOff(2);const bus=ac.createGain();bus.gain.setValueAtTime(0,ac.currentTime);bus.gain.linearRampToValueAtTime(recording.volume,ac.currentTime+2.5);bus.connect(A.out());
 let media,source,player,blobURL=null;
 try{player=recordingPlayer(recording,ac);media=player.media;source=player.source;[...fading].filter(old=>old.media===media).forEach(stopPart);player.epoch++;media.loop=true;if(recording===HALL_RECORDING)blobURL=takeHallWarm();media.src=blobURL||recording.src;source.connect(bus)}catch(e){
  try{media&&media.pause();if(blobURL&&media){media.removeAttribute('src');media.load()}source&&source.disconnect();bus.disconnect()}catch(_){}revokeHallURL(blobURL);failedRecordings.add(recording.src);if(HALL_SCENES.has(id)){hallRecordingUnavailable(id,initialPaused);return}A.musicError='背景音乐暂时无法播放，已切换为程序配乐';synthMusic(id);if(initialPaused)A.pauseMusicRecording(true);return;
 }
 const r={id,src:recording.src,recording,bus,media,blobURL,playerId:player.id,practicePaused:false,playVersion:0,parts:[]};let stopped=false;
 r.parts.push({stop(){if(stopped)return;stopped=true;r.playVersion++;clearTimeout(r.playTimer);media.onplaying=null;media.onerror=null;try{media.pause();media.removeAttribute('src');media.load()}catch(e){}revokeHallURL(r.blobURL);r.blobURL=null;try{source.disconnect()}catch(e){}}});
 media.onerror=()=>recordingFailed(r);media.onplaying=()=>recordingPlaying(r);
 cur=r;A.musicId=id;A.musicError=null;if(initialPaused)A.pauseMusicRecording(true);else playRecording(r);
};
A.pauseMusicRecording=function(paused){
 if(!cur||!cur.media){
  // 关停程序兜底及混响尾音；恢复标记由切图和 musicOff 一并清除。
  if(paused&&cur){const id=cur.id;A.musicOff(0);practiceSynth=id;A.musicId=id}
  else if(!paused&&practiceSynth){const id=practiceSynth;practiceSynth=null;A.music(id)}
  return;
 }
 cur.practicePaused=!!paused;if(paused){cur.playVersion++;clearTimeout(cur.playTimer);cur.media.pause();A.recordedMusic={id:cur.id,src:cur.src,label:cur.recording.label,status:'paused-for-practice'}}else playRecording(cur)
};
A.retryMusic=function(retryFailure=false){if(A.muted||practiceSynth||cur&&cur.practicePaused)return;
 if(cur&&cur.media&&cur.needsGesture){playRecording(cur);return}
 const id=A.musicId,recording=recordingFor(id);if(retryFailure&&recording&&failedRecordings.has(recording.src)){failedRecordings.delete(recording.src);A.music(id)}
};
A.audioState=function(){return{context:A.ctx()?.state||'unavailable',contextError:A.contextError||null,muted:A.muted,masterGain:A.out()?.gain.value,music:A.recordedMusic||null,rain:A.rainStatus||null,lastMusicFailure:A.lastMusicFailure||null,
 players:[...recordingPlayers.entries()].map(([src,p])=>({id:p.id,src,mediaSrc:p.media.getAttribute('src'),warmState:src===HALL_RECORDING.src?(hallWarmURL?'ready':hallWarmTask?'loading':null):null,primed:!!p.primed,primeError:p.primeError||null,paused:p.media.paused,currentTime:p.media.currentTime,readyState:p.media.readyState,networkState:p.media.networkState,errorCode:p.media.error?.code||null}))}};
const suspend=A.suspend;A.suspend=function(){discardPageRestore();A.musicOff(0);clearHallWarm();return suspend.call(A)};
document.addEventListener('visibilitychange',()=>{if(document.hidden){clearCourtRetry();clearHallWarm()}else if(A.musicId==='court'&&A.recordedMusic?.status==='error')showCourtRetry();if(!cur||!cur.media)return;if(document.hidden){cur.playVersion++;clearTimeout(cur.playTimer);cur.media.pause()}else if(!window.Game||Game.started)playRecording(cur)});
window.addEventListener('pagehide',e=>{discardPageRestore();pageRestore=window.Game&&Game.started?(cur?{id:A.musicId,practicePaused:!!cur.practicePaused}:practiceSynth?{id:practiceSynth,practicePaused:true}:A.recordedMusic?.status==='error'?{id:A.musicId,practicePaused:false}:null):null;if(e?.persisted&&pageRestore&&cur?.blobURL){pageRestore.blobURL=cur.blobURL;cur.blobURL=null}A.musicOff(0);clearHallWarm()});
window.addEventListener('pageshow',e=>{const saved=pageRestore;pageRestore=null;if(!e.persisted||!saved||!window.Game||!Game.started||!A.ctx()||A.ctx().state==='closed'){revokeHallURL(saved&&saved.blobURL);return}if(saved.blobURL){revokeHallURL(takeHallWarm());hallWarmURL=saved.blobURL}A.music(saved.id,saved.practicePaused)});
A.RECORDED_MUSIC={...RECORDING,scenes:[...RECORDED_SCENES]};
A.RECORDED_TRACKS={xinjing:{...RECORDING,scenes:[...RECORDED_SCENES]},dao:{...DAO_RECORDING,scenes:[...DAO_SCENES]},dabei:{...HALL_RECORDING,scenes:[...HALL_SCENES]},...Object.fromEntries(Object.entries(SCENE_RECORDINGS).map(([id,r])=>[id,{...r,scenes:[id]}]))};
A.MUSIC=SCENES;
})();

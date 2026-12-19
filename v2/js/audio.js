// Web Audio：首次点击后才创建/恢复；竹林雨声按需加载录音，其余音效程序合成。
(function(){
let ac=null,master=null,effects=null,amb=null,rainLoad=null,ambientVersion=0,muyuOnly=false;const qinSources=new Set();
const RAIN_SRC='audio/ambient/rain-loop.mp3',RAIN_TIMEOUT=10000;
function stopAmbientSource(){if(!amb)return;try{amb.g&&amb.g.gain.setValueAtTime(0,ac.currentTime)}catch(e){}amb.stop&&amb.stop();for(const n of [amb.s,amb.s2,amb.lfo])try{n&&n.stop()}catch(e){}try{amb.g&&amb.g.disconnect()}catch(e){}clearInterval(amb.birds);clearTimeout(amb.birds);amb=null}
// 仅在进入雨景后请求。离场使代次失效，防止旧请求或解码完成后重新出声。
function recordedRain(){
 const version=ambientVersion,controller=new AbortController();let done=false;
 const active=()=>!done&&version===ambientVersion&&A.ambKind==='rain';
 const cancelTimer=()=>{if(rainLoad&&rainLoad.version===version){clearTimeout(rainLoad.timer);rainLoad=null}};
 const failed=()=>{if(!active())return;done=true;cancelTimer();controller.abort();A.rainStatus={mode:'error',src:RAIN_SRC}};
 // 只播放老板选定的第3段；等待或失败时保持安静，由雨景显示状态和重试。
 const timer=setTimeout(failed,RAIN_TIMEOUT);rainLoad={version,controller,timer};A.rainStatus={mode:'loading',src:RAIN_SRC};
 try{fetch(RAIN_SRC,{signal:controller.signal}).then(r=>{if(!r.ok)throw Error('rain HTTP '+r.status);return r.arrayBuffer()})
  .then(data=>ac.decodeAudioData(data)).then(buffer=>{
   if(!active())return;
   let s,g;try{s=ac.createBufferSource();g=ac.createGain();s.buffer=buffer;s.loop=true;g.gain.value=.22;s.connect(g).connect(master);s.start()}
   catch(e){try{s&&s.disconnect();g&&g.disconnect()}catch(_){}failed();return}
   done=true;cancelTimer();stopAmbientSource();amb={s,g};A.rainStatus={mode:'recorded',src:RAIN_SRC};
  }).catch(failed)}catch(e){failed()}
}
const A={
 muted:false,
 unlock(){
   // 某些浏览器虽提供 AudioContext，音频设备不可用时构造仍会抛错。允许无声进入，下次进入再试。
   if(!ac){
     const C=window.AudioContext||window.webkitAudioContext;
     try{
       if(C){ac=new C();master=ac.createGain();master.connect(ac.destination);effects=ac.createGain();effects.gain.value=muyuOnly?0:1;effects.connect(master)}
       else A.contextError={name:'NotSupportedError'};
     }catch(e){
       A.contextError={name:e.name,message:e.message};
       try{ac?.close()?.catch(()=>{})}catch(_){}
       ac=master=effects=null;
     }
   }
   const muted=!!Store.get('mute',false);
   if(!ac){A.muted=muted;document.dispatchEvent(new CustomEvent('mute',{detail:A.muted}));return null}
   // 首次创建和重新入山都在恢复音频时钟前压到零，避免从默认增益 1 淡出。
   if(muted){master.gain.value=0;A.resumeContext()}
   A.setMuted(muted);A.primeMusic&&A.primeMusic();return ac },
 resumeContext(){if(!ac||ac.state==='closed')return Promise.resolve(false);A.contextError=null;
  try{return Promise.resolve(ac.state==='running'?null:ac.resume()).then(()=>ac.state==='running',e=>{A.contextError={name:e.name,message:e.message};return false})}
  catch(e){A.contextError={name:e.name,message:e.message};return Promise.resolve(false)}},
 ctx(){return ac},
 // 暂停时音频时钟不再前进，跳过定时器节拍，避免恢复时积压的鸟鸣和乐音一起响起。
 canScheduleAmbient(){return !A.muted&&!document.hidden&&ac?.state==='running'},
 out(){return master},
 setMuted(m){A.muted=m;Store.set('mute',m);if(master)master.gain.setTargetAtTime(m?0:1,ac.currentTime,0.05);if(!m){A.resumeContext();A.retryMusic&&A.retryMusic(true)}document.dispatchEvent(new CustomEvent('mute',{detail:m}))},
 // 佛堂只允许木鱼：关闭效果总线（包括此前排程的声音），保留 master 的静音控制。
 setMuyuOnly(m){muyuOnly=!!m;if(effects)effects.gain.setValueAtTime(muyuOnly?0:1,ac.currentTime);if(muyuOnly){for(const s of qinSources){try{s.stop()}catch(e){}}qinSources.clear()}},
 now(){return ac?ac.currentTime:0},
 tone(f,dur,{type='sine',vol=0.1,at=0,attack=0.005,to=null,out=effects}={}){if(!ac)return;const t=ac.currentTime+at,o=ac.createOscillator(),g=ac.createGain();o.type=type;o.frequency.setValueAtTime(f,t);if(to)o.frequency.exponentialRampToValueAtTime(to,t+dur);
   g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(vol,t+attack);g.gain.exponentialRampToValueAtTime(0.0001,t+dur);o.connect(g).connect(out);o.start(t);o.stop(t+dur+0.05)},
 noise(dur,{vol=0.1,f=1000,q=1,type='bandpass',at=0,out=effects}={}){if(!ac)return;const n=Math.floor(ac.sampleRate*dur),b=ac.createBuffer(1,n,ac.sampleRate),d=b.getChannelData(0);for(let i=0;i<n;i++)d[i]=(Math.random()*2-1)*(1-i/n);
   const s=ac.createBufferSource();s.buffer=b;const fl=ac.createBiquadFilter();fl.type=type;fl.frequency.value=f;fl.Q.value=q;const g=ac.createGain();g.gain.value=vol;s.connect(fl).connect(g).connect(out);s.start(ac.currentTime+at)},
 // —— 音效 ——
 chime(){[[784,0],[1046.5,.12],[1318.5,.24],[1568,.38]].forEach(([f,d])=>{A.tone(f,1.6,{vol:.1,at:d});A.tone(f*2.76,.6,{vol:.025,at:d})})},
 tok(strong){A.tone(strong?820:760,.12,{vol:.35,type:'sine',to:520,out:master});A.tone(1640,.05,{vol:.08,type:'triangle',out:master});A.noise(.05,{vol:.12,f:1800,q:2,out:master})},
 tick(){A.tone(1200,.04,{vol:.05,type:'square'})},
 step(){A.noise(.06,{vol:.05,f:500+Math.random()*300,q:.8,type:'lowpass'})},
 splash(){A.noise(.5,{vol:.25,f:900,q:.6});A.noise(.25,{vol:.15,f:2600,q:1,at:.05})},
 bite(){A.tone(660,.12,{vol:.12,type:'triangle'});A.tone(990,.18,{vol:.1,type:'triangle',at:.1})},
 reel(){A.tone(300+Math.random()*80,.03,{vol:.03,type:'square'})},
 catchJingle(){[523,659,784,1046].forEach((f,i)=>A.tone(f,.5,{vol:.09,at:i*.09,type:'triangle'}))},
 miss(){A.tone(300,.25,{vol:.08,to:180,type:'triangle'})},
 ui(){A.tone(880,.06,{vol:.05,type:'triangle'})},
 door(){A.noise(.6,{vol:.12,f:300,q:.7,type:'lowpass'});A.tone(140,.5,{vol:.08,to:110})},
 // 大钟：低频基音 + 非谐泛音，长衰减；power 0..1 控制响度与长度，harsh 为用力过猛
 bigBell(power,harsh){const v=.12+.28*power,d=3+5*power;[[1,1],[2.01,.5],[2.76,.35],[4.07,.18],[5.4,.1]].forEach(([k,a],i)=>A.tone(98*k*(harsh?1.02:1),d*(1-i*.12),{vol:v*a,attack:.004}));
   A.tone(49,d*1.2,{vol:v*.45});A.noise(.12,{vol:.25*power,f:harsh?2400:900,q:.7});A.tone(98,d,{vol:v*.25,at:.03,to:97})},
 ramCreak(){A.noise(.25,{vol:.04,f:350,q:6})},
 sweep(){A.noise(.18,{vol:.06,f:2200+Math.random()*1200,q:.6,type:'highpass'})},
 rustle(){A.noise(.12,{vol:.05,f:3500,q:1.2})},
 brush(){A.noise(.22,{vol:.07,f:1400,q:.5,type:'lowpass'});A.tone(220,.12,{vol:.02,type:'triangle'})},
 soft(){A.tone(330,.12,{vol:.05,type:'triangle',to:300})},
 type(){A.tone(1500+Math.random()*200,.02,{vol:.018,type:'sine'})},
 meow(){A.tone(700,.35,{vol:.06,type:'triangle',to:1000});A.tone(1000,.25,{vol:.05,type:'triangle',at:.25,to:650})},
 purr(){for(let i=0;i<10;i++)A.noise(.06,{vol:.05,f:120,q:2,type:'lowpass',at:i*.07})},
 task(){[[659,0],[880,.1],[1175,.2]].forEach(([f,d])=>A.tone(f,.7,{vol:.07,at:d,type:'triangle'}))},
 // 颂钵式的轻柔提示音（打坐到时）：基音 + 非谐泛音，缓起长尾
 bowl(){[[1,1],[2.71,.4],[5.13,.15]].forEach(([k,a])=>A.tone(196*k,6,{vol:.09*a,attack:.03}));A.tone(197.5,6,{vol:.05,attack:.03})},
 breath(inhale){A.noise(inhale?3.2:4.2,{vol:.012,f:inhale?900:600,q:.4,type:'lowpass'})},
 // 环境声：风（滤波噪声缓慢起伏）+ 随机鸟鸣
 ambient(kind){A.stopAmbient();A.ambKind=ac?kind:null;if(!ac)return;if(kind==='rain')return recordedRain();const n=ac.sampleRate*4,b=ac.createBuffer(1,n,ac.sampleRate),d=b.getChannelData(0);let last=0;for(let i=0;i<n;i++){last=(last+0.02*(Math.random()*2-1))/1.02;d[i]=last*3}
   const s=ac.createBufferSource();s.buffer=b;s.loop=true;const fl=ac.createBiquadFilter();fl.type='lowpass';const quiet=kind==='hall'||kind==='zen';fl.frequency.value=quiet?300:700;const g=ac.createGain();g.gain.value=kind==='zen'?0.035:quiet?0.05:0.09;
   const lfo=ac.createOscillator(),lg=ac.createGain();lfo.frequency.value=.07;lg.gain.value=.04;lfo.connect(lg).connect(g.gain);lfo.start();s.connect(fl).connect(g).connect(master);s.start();
   const birds=quiet?null:setInterval(()=>{if(A.canScheduleAmbient()&&Math.random()<.5){const f=2200+Math.random()*1400;for(let k=0;k<2+Math.random()*3;k++)A.tone(f+Math.random()*300,.09,{vol:.025,at:k*.12,to:f*1.25})}},2600);
   amb={s,lfo,birds,g}},
 // 雨：褐噪声（积分后的噪声，能量集中在低频）经两级低通做雨幕，不再有高频白噪声；另叠一层檐下滴水（随机「嗒、滴」）
 rainAmb(){const n=ac.sampleRate*4,b=ac.createBuffer(1,n,ac.sampleRate),d=b.getChannelData(0);let last=0;for(let i=0;i<n;i++){last=(last+0.04*(Math.random()*2-1))/1.04;d[i]=last*3.2}
   const bus=ac.createBiquadFilter();bus.type='lowpass';bus.frequency.value=1600;bus.Q.value=.3;const bg=ac.createGain();bg.gain.value=1;bus.connect(bg).connect(master);
   const mk=(f,q,v,off)=>{const s=ac.createBufferSource();s.buffer=b;s.loop=true;const fl=ac.createBiquadFilter();fl.type='lowpass';fl.frequency.value=f;fl.Q.value=q;const g=ac.createGain();g.gain.value=v;s.connect(fl).connect(g).connect(bus);s.start(0,off);return{s,g}};
   const body=mk(520,.4,.16,0),patter=mk(1300,.5,.05,1.7);
   const lfo=ac.createOscillator(),lg=ac.createGain();lfo.frequency.value=.05;lg.gain.value=.035;lfo.connect(lg).connect(body.g.gain);lfo.start();
   // 檐下滴水：间隔 0.3–1.8 秒随机；水滴是一声很短的上滑正弦（「滴」），偶尔落在石上（低通短噪声「嗒」）或连滴两下
   const drip=(at)=>{const t=ac.currentTime+at,f=700+Math.random()*500,o=ac.createOscillator(),g=ac.createGain(),fl=ac.createBiquadFilter();fl.type='lowpass';fl.frequency.value=2200;
     o.type='sine';o.frequency.setValueAtTime(f,t);o.frequency.exponentialRampToValueAtTime(f*1.9,t+.045);g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(.05+Math.random()*.03,t+.004);g.gain.exponentialRampToValueAtTime(.0001,t+.13);
     o.connect(g).connect(fl).connect(bus);o.start(t);o.stop(t+.2)};
   let alive=true;const loop=()=>{if(!alive)return;const r=Math.random();if(r<.7)drip(0);else if(r<.85){drip(0);drip(.09+Math.random()*.05)}else A.noise(.04,{vol:.05,f:900,q:.7,type:'lowpass',out:bus});A.dripN=(A.dripN||0)+1;
     amb&&(amb.birds=setTimeout(loop,300+Math.random()*1500))};
   amb={s:body.s,s2:patter.s,lfo,g:bg,birds:setTimeout(loop,400),stop:()=>{alive=false}}},
 // 古琴：Karplus-Strong 拨弦（噪声激励 + 延迟反馈低通）+ 可选滑音（按住弦往上推，音高缓慢上滑）
 qin(f,{at=0,glide=0,vol=.22,dur=2.6,out=master}={}){if(!ac||muyuOnly)return;const sr=ac.sampleRate,N=Math.floor(sr*dur),b=ac.createBuffer(1,N,sr),d=b.getChannelData(0);
   let p=Math.max(2,Math.round(sr/f));const buf=new Float32Array(Math.round(sr/40));for(let i=0;i<p;i++)buf[i]=(Math.random()*2-1)*(i<p*.5?1:.6);
   let idx=0,prev=0;for(let i=0;i<N;i++){const tt=i/sr;if(glide&&tt>.18){const ff=f*Math.pow(2,glide/12*Math.min(1,(tt-.18)/.5));const np=Math.max(2,Math.round(sr/ff));if(np!==p){p=np}}
     const j=idx%p,k=(idx+1)%p,v=buf[j];const nv=.4985*(v+buf[k]);d[i]=v*(1-tt/dur);buf[j]=nv*.996+prev*.002;prev=v;idx++}
   const s=ac.createBufferSource();s.buffer=b;const fl=ac.createBiquadFilter();fl.type='lowpass';fl.frequency.value=2600;const g=ac.createGain();g.gain.value=vol;
   const body=ac.createBiquadFilter();body.type='peaking';body.frequency.value=180;body.gain.value=6;s.connect(fl).connect(body).connect(g).connect(out);qinSources.add(s);s.onended=()=>qinSources.delete(s);s.start(ac.currentTime+at);A.qinN=(A.qinN||0)+1},
 stopAmbient(){ambientVersion++;A.ambKind=null;A.rainStatus=null;if(rainLoad){clearTimeout(rainLoad.timer);rainLoad.controller.abort();rainLoad=null}stopAmbientSource()},
 suspend(){A.stopAmbient();if(ac&&ac.state==='running')Promise.resolve(ac.suspend()).catch(()=>{})}
};
window.Sfx=A;
// 在真实输入回调内恢复上下文并重试被权限拦住的录音；不改玩家保存的静音选择。
const resumeOnGesture=e=>{if(e.isTrusted===false||e.repeat||document.hidden||!window.Game||!Game.started||!ac||A.muted)return;A.resumeContext();A.retryMusic&&A.retryMusic()};
document.addEventListener('pointerdown',resumeOnGesture,true);document.addEventListener('keydown',resumeOnGesture,true);
// 触屏按下时若还拿不到播放权限，在手指离开时用同一次真实手势再试。
document.addEventListener('touchend',resumeOnGesture,{capture:true,passive:true});
})();

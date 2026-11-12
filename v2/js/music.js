// 场景配乐（M5）：全部 Web Audio 实时合成，无录音、无 TTS。
// 每个场景 = 一条很轻的长音底（根音 + 五度，慢速起伏）+ 稀疏的五声音阶旋律（2.5–7 秒一个音）+ 场景环境声。
// 切场景时旧的 2 秒淡出、新的 2.5 秒淡入；所有声音都走 Sfx 的总音量（静音键全管），第一次点击（进入）之后才会出声。
(function(){
const A=window.Sfx;let cur=null,verb=null;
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
 muyu:{name:'大殿',base:130.8,drone:.012,mel:null,env:['farBell']},           // 大殿里有跟唱，配乐只留很低的长音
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
const LIST={};
function voice(S,bus,f,v){const ac=A.ctx(),t=ac.currentTime;
 const env=(o,g,att,dec)=>{g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(v,t+att);g.gain.exponentialRampToValueAtTime(.0001,t+att+dec);o.start(t);o.stop(t+att+dec+.1)};
 const osc=(type,ff)=>{const o=ac.createOscillator();o.type=type;o.frequency.value=ff;return o};
 switch(S.mel.voice){
  case 'qin':A.qin(f,{vol:v,dur:3.2,glide:Math.random()<.25?2:0});break;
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
A.music=function(id){const ac=A.ctx();if(id===undefined)return;if(!(id in SCENES))return;const S=SCENES[id];if(!S)return;   // null：沿用当前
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
A.musicOff=function(fade=2){const ac=A.ctx();if(!cur)return;const c=cur;cur=null;A.musicId=null;if(!ac){return}
 c.bus.gain.cancelScheduledValues(ac.currentTime);c.bus.gain.setValueAtTime(c.bus.gain.value,ac.currentTime);c.bus.gain.linearRampToValueAtTime(0,ac.currentTime+fade);
 setTimeout(()=>{c.parts.forEach(p=>p.stop());try{c.bus.disconnect()}catch(e){}},fade*1000+200)};
A.MUSIC=SCENES;
})();

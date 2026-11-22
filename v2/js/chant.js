// 唱诵音频接口：按段播放预渲染 mp3，字幕逐字高亮。
// manifest.json（yunqi.chant.v1）：segments[{src,text,duration,charTimes[],beats[]}]，时间单位秒、相对段起点。
// 换成正式音频：同名替换 mp3，并改 charTimes/beats；不需要改代码。不使用 TTS。
(function(){
function validateManifest(man){
 if(!man||!Array.isArray(man.segments)||!man.segments.length)throw new Error('Invalid chant manifest');
 for(const s of man.segments){
  if(!s||typeof s.text!=='string'||!s.text)throw new Error('Invalid chant segment');
  if(man.pending)continue;
  if(typeof s.src!=='string'||!s.src||!Number.isFinite(s.duration)||s.duration<=0||!Array.isArray(s.charTimes)||s.charTimes.length!==[...s.text].length||!Array.isArray(s.beats))throw new Error('Invalid chant timing');
  for(const times of [s.charTimes,s.beats])if(times.some((t,i)=>!Number.isFinite(t)||t<0||t>s.duration||(i&&t<times[i-1])))throw new Error('Invalid chant timing');
 }
 return man;
}
class ChantPlayer{
 constructor(base,{silent=false}={}){this.base=base;this.silent=!!silent;this.man=null;this.audios=[];this.audio=null;this.seg=-1;this.onChar=null;this.onSegEnd=null;this.onEnd=null;this._raf=0}
 async load({signal,timeoutMs=0}={}){
   const controller=new AbortController();let timer,rejectCancel;
   const cancelled=new Promise((_,reject)=>{rejectCancel=reject});
   const cancel=()=>{controller.abort();const e=new Error('Chant loading cancelled');e.name='AbortError';rejectCancel(e)};
   if(signal){if(signal.aborted)cancel();else signal.addEventListener('abort',cancel,{once:true})}
   if(timeoutMs>0)timer=setTimeout(()=>{controller.abort();const e=new Error('Chant manifest load timed out');e.name='TimeoutError';rejectCancel(e)},timeoutMs);
   try{return await Promise.race([cancelled,(async()=>{
     if(controller.signal.aborted)throw new Error('Chant loading cancelled');
     const r=await fetch(this.base+'manifest.json',{signal:controller.signal});
     if(controller.signal.aborted)throw new Error('Chant loading cancelled');
     if(!r.ok)throw new Error('Chant manifest HTTP '+r.status);
     const man=validateManifest(await r.json());
     if(controller.signal.aborted)throw new Error('Chant loading cancelled');
     const audios=this.silent?[]:man.segments.map(s=>{const a=new Audio();a.preload='auto';a.src=this.base+s.src;return a});
     this.man=man;this.audios=audios;return man;
   })()])}finally{clearTimeout(timer);if(signal)signal.removeEventListener('abort',cancel)}
 }
 get segments(){return this.man?this.man.segments:[]}
 time(){return this.silent?(this.seg<0?0:Math.max(0,((this._silentPausedAt??performance.now())-this._silentStart)/1000)):(this.audio?this.audio.currentTime:0)}
 pauseClock(){if(!this.silent||this.seg<0||this._silentPausedAt!=null)return false;this._silentPausedAt=performance.now();cancelAnimationFrame(this._raf);return true}
 resumeClock(){if(!this.silent||this.seg<0||this._silentPausedAt==null)return;this._silentStart+=performance.now()-this._silentPausedAt;this._silentPausedAt=null;this._raf=requestAnimationFrame(this._silentLoop)}
 playSeg(i){this.stop(true);const playVersion=this._playVersion;this.seg=i;let a=null;if(this.silent){this.audio=null;this._silentStart=performance.now()}else{a=this.audio=this.audios[i];a.currentTime=0;a.muted=Sfx.muted;
   const p=a.play();if(p&&p.catch)p.catch(e=>{if(this._playVersion===playVersion&&this.audio===a&&this.seg===i)console.warn('chant play',e)})}
   let last=-1;const s=this.man.segments[i];
   const loop=()=>{const t=this.time();let k=-1;for(let j=0;j<s.charTimes.length;j++)if(t>=s.charTimes[j])k=j;
     if(k!==last){last=k;this.onChar&&this.onChar(i,k)}
     if((a&&a.ended)||t>=s.duration-0.02){this.onSegEnd&&this.onSegEnd(i);if(i+1<this.man.segments.length&&!this._single)this.playSeg(i+1);else{this.seg=-1;this.onEnd&&this.onEnd()}return}
     this._raf=requestAnimationFrame(loop)};
   if(this.silent)this._silentLoop=loop;this._raf=requestAnimationFrame(loop)}
 play(from=0){this._single=false;this.playSeg(from)}
 stop(keep){this._playVersion=(this._playVersion||0)+1;cancelAnimationFrame(this._raf);this._silentPausedAt=null;this._silentLoop=null;if(this.audio){this.audio.pause()}if(!keep)this.seg=-1}
 setMuted(m){(this.audios||[]).forEach(a=>a.muted=this.silent||m)}
}
// 字幕渲染：每字一个 span，当前字 .on，已唱 .done
function renderSubtitle(el,text,src){const span=t=>{const x=document.createElement('span');x.textContent=t;return x};const nodes=[...text].map(span);if(src){const x=span(src);x.className='src';nodes.push(x)}el.replaceChildren(...nodes)}
function highlight(el,k){const sp=el.querySelectorAll('span:not(.src)');sp.forEach((s,i)=>{s.className=i<k?'done':(i===k?'on':'')})}
// 明确当前练习音的真实来源；不承诺未定档的人声内容。
function audioNote(man,withTitle){
  if(!man)return '';
  const head=withTitle&&man.title?man.title+' · ':'';
  if(man.placeholder)return head+'程序合成的节奏练习，非真人唱诵';
  const src=man.source||'';
  const ai=(man.ai!==false&&src.indexOf('AI')<0)?' · AI 合成':'';
  return head+src+ai;
}
window.Chant={ChantPlayer,renderSubtitle,highlight,audioNote};
})();

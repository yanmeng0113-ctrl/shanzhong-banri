// 唱诵音频接口：按段播放预渲染 mp3，字幕逐字高亮。
// manifest.json（yunqi.chant.v1）：segments[{src,text,duration,charTimes[],beats[]}]，时间单位秒、相对段起点。
// 换成正式音频：同名替换 mp3，并改 charTimes/beats；不需要改代码。不使用 TTS。
(function(){
class ChantPlayer{
 constructor(base){this.base=base;this.man=null;this.audio=null;this.seg=-1;this.onChar=null;this.onSegEnd=null;this.onEnd=null;this._raf=0}
 async load(){const r=await fetch(this.base+'manifest.json');this.man=await r.json();
   this.audios=this.man.segments.map(s=>{const a=new Audio();a.preload='auto';a.src=this.base+s.src;return a});return this.man}
 get segments(){return this.man?this.man.segments:[]}
 time(){return this.audio?this.audio.currentTime:0}
 playSeg(i){this.stop(true);this.seg=i;const a=this.audio=this.audios[i];a.currentTime=0;a.muted=Sfx.muted;
   const p=a.play();if(p&&p.catch)p.catch(e=>console.warn('chant play',e));
   let last=-1;const s=this.man.segments[i];
   const loop=()=>{const t=a.currentTime;let k=-1;for(let j=0;j<s.charTimes.length;j++)if(t>=s.charTimes[j])k=j;
     if(k!==last){last=k;this.onChar&&this.onChar(i,k)}
     if(a.ended||t>=s.duration-0.02){this.onSegEnd&&this.onSegEnd(i);if(i+1<this.audios.length&&!this._single)this.playSeg(i+1);else{this.seg=-1;this.onEnd&&this.onEnd()}return}
     this._raf=requestAnimationFrame(loop)};
   this._raf=requestAnimationFrame(loop)}
 play(from=0){this._single=false;this.playSeg(from)}
 stop(keep){cancelAnimationFrame(this._raf);if(this.audio){this.audio.pause()}if(!keep)this.seg=-1}
 setMuted(m){(this.audios||[]).forEach(a=>a.muted=m)}
}
// 字幕渲染：每字一个 span，当前字 .on，已唱 .done
function renderSubtitle(el,text,src){el.innerHTML=[...text].map(c=>'<span>'+c+'</span>').join('')+(src?'<span class="src">'+src+'</span>':'')}
function highlight(el,k){const sp=el.querySelectorAll('span:not(.src)');sp.forEach((s,i)=>{s.className=i<k?'done':(i===k?'on':'')})}
// 人声定稿前：说「制作中」，界面上不出现「占位」二字；接入后保留「AI 合成」
function audioNote(man,withTitle){
  if(!man)return '';
  const head=withTitle&&man.title?man.title+' · ':'';
  if(man.placeholder)return head+'唱诵音频制作中，先用木鱼节奏练习';
  const src=man.source||'';
  const ai=(man.ai!==false&&src.indexOf('AI')<0)?' · AI 合成':'';
  return head+src+ai;
}
window.Chant={ChantPlayer,renderSubtitle,highlight,audioNote};
})();

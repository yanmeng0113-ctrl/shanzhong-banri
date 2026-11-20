// 琴亭 · 听琴抄经：复用抄经玩法（CopyScene），句子取 texts/qin_lines.json（《道德经》王弼本原句，去标点，verify.py 逐字校验）。
// 随手抚琴（M5）：七弦五声（D E G A B d e），轻点弹一声，按住左右滑出滑音，上下划过连拨；不评分、不判对错；可开关淡淡的松风。
// 每抄对一个字，弹一个五声音阶的琴音（Web Audio 合成拨弦，偶尔带上滑音）。韵腔入口仅在音频清单明确就绪时显示。
class QinScene extends CopyScene{
 constructor(){super('Qin');this.cfg={bg:'bg_qin',url:'texts/qin_lines.json',idx:'qin_idx',count:'qin_copied',task:'qin',amb:'forest',title:'琴亭 · 抄经 / 抚琴'}}
 create(){this.free=false;this.board=null;this.line=null;super.create()}
 // 竖屏照顾画面左侧的琴，超宽屏保留桌面下缘；镜头始终留在原图范围内。
 fit(){const W=this.scale.width,H=this.scale.height,cam=this.cameras.main,z=Math.max(W/this.W,H/this.H),halfW=W/(2*z),halfH=H/(2*z);
  const x=W<H?Math.max(halfW,118):this.W/2,y=Math.min(this.H-halfH,Math.max(this.H/2,255-halfH));cam.setZoom(z);cam.centerOn(x,y)}
 setup(){this.scale5=[146.8,164.8,196,220,246.9,293.7,329.6,392,440];this.paper.classList.add('qin');
  // 韵腔接口：只有 manifest.ready === true 才提供入口。
  fetch('audio/chant/qingjing/manifest.json').then(r=>r.json()).then(m=>{this.chantM=m;if(this.line)Game.ui.mgBtns(this.btns())}).catch(()=>{})}
 srcOf(l){return '《道德经》第 '+l.ch+' 章（王弼本，维基文库）'}
 btns(){if(this.free)return this.freeBtns();const ready=this.chantM&&this.chantM.ready===true&&!this.chantM.pending;return[{id:'free',label:'随手抚琴'},{id:'listen',label:'听一段琴',ghost:true},...(ready?[{id:'yunqiang',label:'《清静经》韵腔',ghost:true}]:[])]}
 freeBtns(){return [{id:'pine',label:'松风：'+(this.pineOn?'开':'关'),ghost:true,on:this.pineOn},{id:'back',label:'回去抄经',ghost:true}]}
 enterFree(){this.free=true;this.pineOn=Store.get('qin_pine',true);if(!this.pineOn)Sfx.musicOff(1);this.paper.style.display='none';
  const el=this.board=document.createElement('div');el.id='qinFree';const names=['一','二','三','四','五','六','七'];
  el.innerHTML='<div class="qf-hui">'+Array.from({length:13},()=>'<i></i>').join('')+'</div>'+names.map((n,i)=>'<button type="button" class="qf-s" data-i="'+i+'" aria-label="第'+n+'弦"><span>'+n+'</span><b></b></button>').join('');
  document.getElementById('mg').appendChild(el);
  const strs=[...el.querySelectorAll('.qf-s')];let cur=-1,lx=0,down=false;
  const hit=e=>{const y=e.clientY;let best=-1,bd=1e9;strs.forEach((s,i)=>{const r=s.getBoundingClientRect(),d=Math.abs(r.top+r.height/2-y);if(d<bd){bd=d;best=i}});return best};
  const pluck=(i,glide)=>{this.freeNote(i,glide);const b=strs[i];b.classList.remove('ring');void b.offsetWidth;b.classList.add('ring');this.plucks=(this.plucks||0)+1;Tasks.hit('qin_free')};
  el.addEventListener('keydown',e=>{const s=e.target.closest('.qf-s');if(!s||(e.key!=='Enter'&&e.key!==' '))return;e.preventDefault();e.stopPropagation();if(!e.repeat)pluck(Number(s.dataset.i),0)});
  el.addEventListener('pointerdown',e=>{e.stopPropagation();e.preventDefault();down=true;try{el.setPointerCapture(e.pointerId)}catch(_){};cur=hit(e);lx=e.clientX;pluck(cur,0)});
  el.addEventListener('pointermove',e=>{if(!down)return;const i=hit(e);if(i!==cur){cur=i;lx=e.clientX;pluck(i,0);return}
   const dx=e.clientX-lx;if(Math.abs(dx)>=34){lx=e.clientX;pluck(cur,dx>0?2:-2)}});
  const up=()=>{down=false;cur=-1};el.addEventListener('pointerup',up);el.addEventListener('pointercancel',up);
  document.getElementById('mgTitle').textContent='琴亭 · 随手抚琴';Game.ui.mgInfo('轻点琴弦弹一声 · 按住左右滑出滑音 · 上下划过连拨 · 怎么弹都好听');Game.ui.mgBtns(this.freeBtns());
  this.events.once('shutdown',()=>this.board&&this.board.remove())}
 exitFree(){this.free=false;this.board&&this.board.remove();this.board=null;this.paper.style.display='';document.getElementById('mgTitle').textContent=this.cfg.title;if(!this.pineOn)Sfx.music('qin');Game.ui.mgBtns(this.btns());Game.ui.mgInfo('按顺序轻触纸面下方的字块（共 '+[...this.line.text].length+' 字）')}
 freeNote(i,glide){const f=[146.8,164.8,196,220,246.9,293.7,329.6][i];Sfx.qin(f,{glide,vol:glide?.15:.2});this.ripple()}
 onBtn(id){if(id==='free'){this.enterFree();return}if(id==='back'){this.exitFree();return}
  if(id==='pine'){this.pineOn=!this.pineOn;Store.set('qin_pine',this.pineOn);this.pineOn?Sfx.music('qin'):Sfx.musicOff(1);Game.ui.mgBtns(this.freeBtns());return}
  if(id==='listen')this.phrase();
  else if(id==='yunqiang'){if(!this.chantM||this.chantM.ready!==true||this.chantM.pending)return;
   const el=document.getElementById('subtitle');
   const go=()=>{this.chant.onChar=(i,k)=>{if(k===0||k<0)Chant.renderSubtitle(el,this.chant.segments[i].text,'《清静经》');Chant.highlight(el,k)};this.chant.play()};
   if(!this.chant){this.chant=new Chant.ChantPlayer('audio/chant/qingjing/');this.chant.load().then(go);this.events.once('shutdown',()=>this.chant.stop())}else go()}}
 note(i,glide){const f=this.scale5[(i%this.scale5.length+this.scale5.length)%this.scale5.length];Sfx.qin(f,{glide:glide||0,vol:.2});this.ripple()}
 onChar(k){const g=Math.random()<.3?(Math.random()<.5?2:3):0;this.note([2,4,3,5,4,6,5,3][k%8]+(k>7?1:0),g)}
 onFinish(){[5,4,2,0].forEach((n,i)=>this.time.delayedCall(i*260,()=>Sfx.qin(this.scale5[n],{vol:.16,glide:i===3?2:0})))}
 phrase(){const seq=[[0,0],[2,0],[3,0],[4,2],[3,0],[2,0],[0,3]];seq.forEach(([n,g],i)=>this.time.delayedCall(i*420,()=>this.note(n,g)))}
 ripple(){const c=this.add.ellipse(160,214,20,6).setStrokeStyle(1,0xfff3d6,.7).setDepth(20);this.tweens.add({targets:c,scaleX:5,scaleY:5,alpha:0,duration:1100,onComplete:()=>c.destroy()})}
}

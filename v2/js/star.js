// 观星台：夜里把二十八宿一宿一宿连起来，点亮星图。名称与四象分组按 texts/xiu28.json（来源见 sources.md）；
// 星点位置、颗数、连线都是风格化简化版，不是真实星位。只认星，不做占星，不做任何吉凶解读。白天提示“夜里再来”（?hour=H 可测试）。
var StarScene;
if(!globalThis.ActivityScripts?.isExpired()){
StarScene=class StarScene extends Phaser.Scene{
 constructor(){super('Star')}
 create(){
  // Phaser 会复用场景实例；每次进入都从新的临时状态开始，已点亮的星宿仍由存档保存。
  this.preview=false;this.k=0;this.X=null;this.pg=null;this.pick=null;this.short=false;
  const run=this.starRun=(this.starRun||0)+1;
  this.cameras.main.setBackgroundColor('#000a1d');
  this.add.rectangle(160,-300,960,600,0x000a1d);this.add.rectangle(160,480,960,320,0x16191a);
  this.add.image(0,0,'bg_star').setOrigin(0);
  this.g=this.add.graphics().setDepth(10);this.labels=[];
  this.night=Dao.isNight();this.targetXiu=null;
  this.fit();this.scale.on('resize',this.fit,this);this.events.once('shutdown',()=>{this.starRun++;this.scale.off('resize',this.fit,this);this.pick&&this.pick.remove()});
  this.cameras.main.fadeIn(400,0,0,0);Sfx.ambient('forest');Sfx.music('star');
  Game.ui.mgOpen('观星台 · 二十八宿','',[]);
  this.pick=document.createElement('div');this.pick.id='mgPick';document.getElementById('mg').appendChild(this.pick);
  // 背景小星
  this.tw=[];const r=this.rng('bg');for(let i=0;i<150;i++){const s=this.add.rectangle(r()*320,-300+r()*490,1,1,0xdfe8ff,.25+r()*.4).setDepth(2);this.tw.push(s)}
  const go=()=>{if(this.starRun!==run)return;this.X=Dao.xiu;this.gi=this.savedGroup();Tasks.hit('star');this.build();if(!this.night)this.day();this.draw();this.fit()};
  const load=async()=>{
   Game.ui.mgInfo('正在载入星图…');Game.ui.mgBtns([]);
   const ok=await Dao.loadStars();if(this.starRun!==run)return;
   if(ok){Game.ui.onMgBtn=null;go();return}
   Game.ui.mgInfo('星图未能载入，请检查网络后重试。');
   Game.ui.onMgBtn=id=>{if(id==='retryStars')load()};
   Game.ui.mgBtns([{id:'retryStars',label:'重新载入星图'}]);
  };
  if(Dao.xiu)go();else load();
  // 动画帧只读当前目标，其他标签页的进度在存储事件中同步。
  const sync=e=>{if(this.X&&(e.key===null||e.key===Store.NS+'stars'))this.draw()};
  window.addEventListener?.('storage',sync);
  this.events.once('shutdown',()=>window.removeEventListener?.('storage',sync));
  this.input.on('pointerdown',p=>{if(!Game.onCanvas(p))return;if(!this.night){Game.ui.toast('星宿要入夜后才能看清，北京时间 19:00 后再来');return}
   const w=Game.pointerWorld?Game.pointerWorld(this,p):{x:p.worldX,y:p.worldY};this.tap(w.x,w.y)});window.__star=this;
 }
 // 以画面中的可用天空排布星图。标题与组别选择都在画布外层，超宽屏也要给它们留位置。
 fit(){
  const W=this.scale.width,H=this.scale.height,cam=this.cameras.main,por=W<H,z=W/320;
  const canvas=this.game.canvas.getBoundingClientRect(),info=document.getElementById('mgInfo');
  const header=Math.max(120,(info?.getBoundingClientRect().bottom||0)-canvas.top+8);
  const bottom=this.pick?.childElementCount?this.pick.getBoundingClientRect().top-canvas.top-6:H-126;
  const top=por?Math.min(320-(H-8)/z,-120):92-H/(2*z);
  cam.setZoom(z);cam.centerOn(160,top+H/(2*z));
  this.por=por;this.short=H/W<1.9;this.sk=Math.max(.65,Math.min(1.6,2.4/z));this.z=z;
  const start=top+header/z,end=Math.min(171,top+bottom/z);
  this.sky=[start,Math.max(start+24,end)];
  if(this.X){this.build();this.draw()}
 }
 rng(seed){let h=2166136261;for(const c of seed)h=Math.imul(h^c.charCodeAt(0),16777619);return()=>{h+=0x6D2B79F5;let t=h;t=Math.imul(t^t>>>15,t|1);t^=t+Math.imul(t^t>>>7,t|61);return((t^t>>>14)>>>0)/4294967296}}
 day(){const h=Dao.hour();this.preview=true;this.add.rectangle(160,0,960,500,h<12?0xbfd6e6:0xe6cfa8,.5).setDepth(5);window.__star=this;
  const n=Dao.lit().length;Game.ui.mgInfo('星宿要入夜后才能看清，北京时间 19:00 后再来 · 下面是星图灰色剪影 · 已点亮 '+n+' / 28 宿')}
 build(){// 每个四象一组 7 宿：分两排排开；每宿 3–5 颗星，位置由名字决定（固定，风格化）
  // 手机上天空够高时改成 3/2/2 三排，排距按天空高度均分，每宿上下展开也随之放大
  const sky=this.sky,ROWS=sky[1]-sky[0]>=330?[3,2,2]:[4,3],
   rh=(sky[1]-sky[0])/ROWS.length,sp=Math.min(28,rh*.24),hw=20;
  this.lab=sp+Math.min(14,Math.max(8/this.z,rh*.14));
  this.S={};this.X.groups.forEach(g=>g.xiu.forEach((x,j)=>{const r=this.rng('xiu-'+x),n=3+Math.floor(r()*3);let row=0,col=j;while(col>=ROWS[row]){col-=ROWS[row];row++}
   const nc=ROWS[row],w=320/nc,cx=w*(col+.5)+(nc===2?(row%2?-18:18):0),cy=sky[0]+rh*(row+.37);
   const pts=[];let px=cx-hw,py=cy+(r()*16-8)*sp/16;
   for(let k=0;k<n;k++){pts.push([Math.round(px),Math.round(py)]);px+=2*hw/(n-1)+(r()*6-3);py+=(r()*22-11)*sp/16;py=Math.max(cy-sp,Math.min(cy+sp,py))}
   this.S[x]={pts,cx,cy}}))}
 savedGroup(){const i=Store.get('star_group',0);return Number.isInteger(i)&&i>=0&&i<this.X.groups.length?i:0}
 group(){return this.X.groups[this.gi]}
 nextXiu(lit){return this.group().xiu.find(x=>!lit.includes(x))}
 // 连线期间若另一页点亮了该宿，下一宿从第一颗开始，不沿用上一宿的下标。
 trackTarget(state){
  const next=state.ok?this.nextXiu(state.stars):null;
  if(this.targetXiu!==next){this.k=0;this.targetXiu=next}
  return next
 }
 draw(){const state=Dao.starState(),g=this.g,lit=state.stars,G=this.group(),nx=this.trackTarget(state),preview=!state.ok||this.preview||!this.night;g.clear();this.labels.forEach(l=>l.destroy());this.labels=[];
  G.xiu.forEach(x=>{const s=this.S[x],on=lit.includes(x),act=!preview&&x===nx;const pts=s.pts;
   if(preview){g.lineStyle(this.sk,0xd0deea,.7);for(let k=1;k<pts.length;k++)g.lineBetween(pts[k-1][0],pts[k-1][1],pts[k][0],pts[k][1]);
    pts.forEach(p=>g.fillStyle(on?0xffe1a3:0xd4e1e8,on?1:.85).fillCircle(p[0],p[1],2*this.sk))}
   else{
    if(on){g.lineStyle(this.sk,0xe9c98a,.85);for(let k=1;k<pts.length;k++)g.lineBetween(pts[k-1][0],pts[k-1][1],pts[k][0],pts[k][1])}
    else if(act&&this.k>0){g.lineStyle(this.sk,0xe9c98a,.85);for(let k=1;k<this.k;k++)g.lineBetween(pts[k-1][0],pts[k-1][1],pts[k][0],pts[k][1])}
    pts.forEach((p,k)=>{const lightK=on||(act&&k<this.k);g.fillStyle(lightK?0xfff2c8:0xb8c6e0,lightK?1:(act?.9:.45)).fillCircle(p[0],p[1],(lightK?2.6:2)*this.sk)})}
   const t=this.add.text(s.cx,s.cy+this.lab,x,{fontFamily:'"LXGW WenKai Sub","KaiTi",serif',fontSize:Math.max(14/this.z,Math.min(13,21/this.z))+'px',color:on?'#ffe2a0':'#ebeff5',stroke:'#182b3e',strokeThickness:2/this.z,resolution:6}).setOrigin(.5).setDepth(11);this.labels.push(t)});
  const n=lit.length;
  GameHTML.into(this.pick).value=this.X.groups.map((q,i)=>{const m=state.ok?q.xiu.filter(x=>lit.includes(x)).length:'--';return'<button type="button" aria-pressed="'+(i===this.gi)+'" class="pk'+(i===this.gi?' sel':'')+'" data-i="'+i+'"><span class="star-lbl">'+q.dir+q.xiang+'</span> <small>'+m+'/7</small></button>'}).join('');
  this.pick.querySelectorAll('.pk').forEach(e=>{e.addEventListener('pointerdown',ev=>ev.stopPropagation());e.onclick=ev=>{ev.stopPropagation();Sfx.ui();this.gi=+e.dataset.i;Store.set('star_group',this.gi);this.k=0;this.draw();this.pick.querySelector('[data-i="'+this.gi+'"]')?.focus({preventScroll:true})}});
  if(!state.ok) Game.ui.mgInfo('星图暂时无法读取，请检查浏览器存储后重试');
  else if(preview) Game.ui.mgInfo('星图预览 · 北京时间 19:00 后可连线 · 已点亮 '+n+' / 28 宿');
  else Game.ui.mgInfo(nx?G.dir+G.xiang+' · 轻触发亮的那颗星，把「'+nx+'」宿连起来 · 全图 '+n+' / 28':G.dir+G.xiang+'七宿都点亮了 · 全图 '+n+' / 28'+(n<28?'，换一组看看':'，二十八宿全亮了'))}
 tap(x,y){if(!this.X||this.preview||!this.night||Game.ui.blocked(true))return;const state=Dao.starState();if(!state.ok){this.draw();return}const nx=this.trackTarget(state);if(!nx)return;this.k=this.k||0;const pts=this.S[nx].pts,p=pts[this.k],distance=Math.hypot(x-p[0],y-p[1]);
  // 命中区可重叠；当点击更靠近已点过的星时，不把它当作下一颗。
  if(distance>16*this.sk||pts.slice(0,this.k).some(q=>Math.hypot(x-q[0],y-q[1])<=distance))return;
  this.k++;Sfx.qin([293.7,329.6,392,440,493.9][this.k%5]*1,{vol:.1});
  if(this.k>=this.S[nx].pts.length){this.k=0;const saved=Dao.light(nx);if(!saved.ok){Game.ui.toast('星图未能保存，请检查浏览器存储后重试');this.draw();return}const n=saved.count;Sfx.chime();const s=this.S[nx];
   const c=this.add.circle(s.cx,s.cy,6*this.sk,0xfff2c8,.3).setDepth(9).setBlendMode(Phaser.BlendModes.ADD);this.tweens.add({targets:c,scale:5,alpha:0,duration:900,onComplete:()=>c.destroy()});
   const G=this.group(),idx=G.xiu.indexOf(nx)+1;
   const explain='「'+nx+'」是'+G.dir+G.xiang+'七宿的第'+idx+'宿。星点位置是游戏风格化简化，不是真实星位。';
   Game.ui.toast('点亮「'+nx+'」宿 · '+G.dir+G.xiang+' · 全图 '+n+' / 28');Game.renderBag&&Game.renderBag();
   Game.ui.result({ok:true,why:'点亮了「'+nx+'」宿',got:[explain,'星图进度 '+n+' / 28'],taskId:'star'})}
  this.draw()}
 update(t){if(this.X&&this.night){const pg=this.pg||(this.pg=this.add.graphics().setDepth(12));pg.clear();const nx=this.targetXiu;if(nx){const p=this.S[nx].pts[this.k||0];pg.lineStyle(1,0xfff2c8,.5+.4*Math.sin(t/200)).strokeCircle(p[0],p[1],6*this.sk)}}this.tw.forEach((s,i)=>{if((i+Math.floor(t/400))%23===0)s.alpha=.2+Math.random()*.6})}
};
}

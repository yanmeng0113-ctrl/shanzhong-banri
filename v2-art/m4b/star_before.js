// 观星台：夜里把二十八宿一宿一宿连起来，点亮星图。名称与四象分组按 texts/xiu28.json（来源见 sources.md）；
// 星点位置、颗数、连线都是风格化简化版，不是真实星位。只认星，不做占星，不做任何吉凶解读。白天提示“夜里再来”（?hour=H 可测试）。
class StarScene extends Phaser.Scene{
 constructor(){super('Star')}
 create(){
  this.cameras.main.setBackgroundColor('#000a1d');
  this.add.rectangle(160,-300,960,600,0x000a1d);this.add.rectangle(160,480,960,320,0x16191a);
  this.add.image(0,0,'bg_star').setOrigin(0);
  this.g=this.add.graphics().setDepth(10);this.labels=[];
  this.night=Dao.isNight();Tasks.hit('star');
  this.fit();this.scale.on('resize',this.fit,this);this.events.once('shutdown',()=>{this.scale.off('resize',this.fit,this);this.pick&&this.pick.remove()});
  this.cameras.main.fadeIn(400,0,0,0);Sfx.ambient('forest');
  Game.ui.mgOpen('观星台 · 二十八宿','',[]);
  this.pick=document.createElement('div');this.pick.id='mgPick';document.getElementById('mg').appendChild(this.pick);
  // 背景小星
  this.tw=[];const r=this.rng('bg');for(let i=0;i<90;i++){const s=this.add.rectangle(r()*320,-120+r()*310,1,1,0xdfe8ff,.25+r()*.4).setDepth(2);this.tw.push(s)}
  if(!this.night){this.day();return}
  const go=()=>{this.X=Dao.xiu;this.gi=Store.get('star_group',0);this.build();this.draw()};
  if(Dao.xiu)go();else fetch('texts/xiu28.json').then(r=>r.json()).then(d=>{Dao.xiu=d;go()});
  this.input.on('pointerdown',p=>{if(Game.onCanvas(p))this.tap(p.worldX,p.worldY)});window.__star=this;
 }
 fit(){const W=this.scale.width,H=this.scale.height,cam=this.cameras.main,por=W<H;cam.setZoom(por?W/320:Math.max(W/320,H/320)*.95);cam.centerOn(160,por?(H/2)/(W/320)-100:112)}
 rng(seed){let h=2166136261;for(const c of seed)h=Math.imul(h^c.charCodeAt(0),16777619);return()=>{h+=0x6D2B79F5;let t=h;t=Math.imul(t^t>>>15,t|1);t^=t+Math.imul(t^t>>>7,t|61);return((t^t>>>14)>>>0)/4294967296}}
 day(){const h=Dao.hour();this.add.rectangle(160,0,960,500,h<12?0xbfd6e6:0xe6cfa8,.82).setDepth(5);window.__star=this;
  const n=Dao.lit().length;Game.ui.mgInfo('天还亮着，星星看不见。夜里（19 点以后）再来 · 星图已点亮 '+n+' / 28 宿');this.pick.style.display='none'}
 build(){// 每个四象一组 7 宿：分两排排开；每宿 3–5 颗星，位置由名字决定（固定，风格化）
  this.S={};this.X.groups.forEach(g=>g.xiu.forEach((x,j)=>{const r=this.rng('xiu-'+x),n=3+Math.floor(r()*3);const row=j<4?0:1,col=row?j-4:j;
   const cx=row?75+col*85:42+col*79,cy=row?118:40;const pts=[];let px=cx-16,py=cy+(r()*16-8);
   for(let k=0;k<n;k++){pts.push([Math.round(px),Math.round(py)]);px+=32/(n-1)+(r()*6-3);py+=r()*22-11;py=Math.max(cy-16,Math.min(cy+16,py))}
   this.S[x]={pts,cx,cy}}))}
 group(){return this.X.groups[this.gi]}
 nextXiu(){const lit=Dao.lit();return this.group().xiu.find(x=>!lit.includes(x))}
 draw(){const g=this.g,lit=Dao.lit(),G=this.group(),nx=this.nextXiu();g.clear();this.labels.forEach(l=>l.destroy());this.labels=[];
  G.xiu.forEach(x=>{const s=this.S[x],on=lit.includes(x),act=x===nx;const pts=s.pts;
   if(on){g.lineStyle(1,0xe9c98a,.85);for(let k=1;k<pts.length;k++)g.lineBetween(pts[k-1][0],pts[k-1][1],pts[k][0],pts[k][1])}
   else if(act&&this.k>0){g.lineStyle(1,0xe9c98a,.85);for(let k=1;k<this.k;k++)g.lineBetween(pts[k-1][0],pts[k-1][1],pts[k][0],pts[k][1])}
   pts.forEach((p,k)=>{const lightK=on||(act&&k<this.k);g.fillStyle(lightK?0xfff2c8:0xb8c6e0,lightK?1:(act?.9:.45)).fillCircle(p[0],p[1],lightK?2.6:2);
    });
   const t=this.add.text(s.cx,s.cy+24,x,{fontFamily:'"LXGW WenKai Sub","KaiTi",serif',fontSize:'12px',color:on?'#ffe2a0':'#7f8aa6',resolution:8}).setOrigin(.5).setDepth(11);this.labels.push(t)});
  const n=lit.length;
  this.pick.innerHTML=this.X.groups.map((q,i)=>{const m=q.xiu.filter(x=>lit.includes(x)).length;return'<div class="pk'+(i===this.gi?' sel':'')+'" data-i="'+i+'"><span class="star-lbl">'+q.dir+q.xiang+'</span> <small>'+m+'/7</small></div>'}).join('');
  this.pick.querySelectorAll('.pk').forEach(e=>{e.addEventListener('pointerdown',ev=>ev.stopPropagation());e.onclick=ev=>{ev.stopPropagation();Sfx.ui();this.gi=+e.dataset.i;Store.set('star_group',this.gi);this.k=0;this.draw()}});
  Game.ui.mgInfo(nx?G.dir+G.xiang+' · 轻触发亮的那颗星，把「'+nx+'」宿连起来 · 全图 '+n+' / 28':G.dir+G.xiang+'七宿都点亮了 · 全图 '+n+' / 28'+(n<28?'，换一组看看':'，二十八宿全亮了'))}
 tap(x,y){if(!this.X||Game.ui.blocked(true))return;const nx=this.nextXiu();if(!nx)return;this.k=this.k||0;const p=this.S[nx].pts[this.k];
  if(Math.hypot(x-p[0],y-p[1])>16){return}
  this.k++;Sfx.qin([293.7,329.6,392,440,493.9][this.k%5]*1,{vol:.1});
  if(this.k>=this.S[nx].pts.length){this.k=0;const n=Dao.light(nx);Sfx.chime();const s=this.S[nx];
   const c=this.add.circle(s.cx,s.cy,6,0xfff2c8,.3).setDepth(9).setBlendMode(Phaser.BlendModes.ADD);this.tweens.add({targets:c,scale:5,alpha:0,duration:900,onComplete:()=>c.destroy()});
   Game.ui.toast('点亮「'+nx+'」宿 · '+this.group().dir+this.group().xiang+' · 全图 '+n+' / 28');Game.renderBag&&Game.renderBag()}
  this.draw()}
 update(t){if(this.X&&this.night){const pg=this.pg||(this.pg=this.add.graphics().setDepth(12));pg.clear();const nx=this.nextXiu();if(nx){const p=this.S[nx].pts[this.k||0];pg.lineStyle(1,0xfff2c8,.5+.4*Math.sin(t/200)).strokeCircle(p[0],p[1],6)}}this.tw.forEach((s,i)=>{if((i+Math.floor(t/400))%23===0)s.alpha=.2+Math.random()*.6})}
}

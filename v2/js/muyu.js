// 一次写入同时保存今日与累计；未保存的真实敲击留在会话中等待恢复。
const MuyuCounts=(()=>{
 const key='muyu_counts',pending=new Map();let cached=null;
 const count=n=>Number.isSafeInteger(n)&&n>=0;
 function read(){
  const r=Store.read(key);if(!r.ok)return{ok:false,value:cached};
  const v=r.found?r.value:{v:1,date:Tasks.today(),today:0,total:0};
  if(!v||v.v!==1||typeof v.date!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(v.date)||
   !Number.isFinite(Date.parse(v.date+'T00:00:00Z'))||new Date(v.date+'T00:00:00Z').toISOString().slice(0,10)!==v.date||
   !count(v.today)||!count(v.total)||v.today>v.total)return{ok:false,value:cached};
  cached={...v};return{ok:true,value:cached};
 }
 function snapshot(){
  const date=Tasks.today(),base=read(),sum=[...pending.values()].reduce((n,v)=>n+v,0);let value=base.value;
  if(sum&&base.ok&&value.date<=date&&Tasks.today()===date){
   const next={...value,date,today:(value.date===date?value.today:0)+(pending.get(date)||0),total:value.total+sum};
   if(count(next.total)&&count(next.today)&&Store.set(key,next)===true){pending.clear();cached=value=next}
  }
  const unsaved=[...pending.values()].reduce((n,v)=>n+v,0);
  return{date,known:!!value,saved:base.ok&&unsaved===0,today:(value&&value.date===date?value.today:0)+(pending.get(date)||0),total:(value?value.total:0)+unsaved,pending:unsaved};
 }
 globalThis.addEventListener?.('pagehide',()=>snapshot());
 return{snapshot,hit(){const date=Tasks.today();pending.set(date,(pending.get(date)||0)+1);return snapshot()}};
})();
// 佛堂自由敲木鱼：背景录音持续循环，不显示字幕或节奏练习。
class MuyuScene extends Phaser.Scene{
 constructor(){super('Muyu')}
 create(){
  const W=320,H=320;this.W=W;this.H=H;
  this.add.image(0,0,'bg_hall').setOrigin(0);           // Agnes 像素风殿内景（hibit_plate 量化）
  // 灯火微光
  this.lamps=[];[[34,108],[286,108],[46,52],[274,52]].forEach(([x,y])=>{const l=this.add.circle(x,y,16,0xe9b36a,.14).setBlendMode(Phaser.BlendModes.ADD);this.lamps.push(l);this.tweens.add({targets:l,alpha:.05,duration:1100+Math.random()*600,yoyo:true,repeat:-1})});
  // 木鱼与木槌（Agnes 道具图）
  this.mx=160;this.my=186;this.muyu=this.add.image(this.mx,this.my+27,'spr_muyu').setOrigin(.5,1);
  // 木槌：握柄末端为支点，平时略抬起，敲击时下落、回弹
  this.mallet=this.add.image(this.mx+42,this.my+12,'spr_mallet').setOrigin(.88,.9).setFlipX(true).setAngle(this.MAL_UP=36).setDepth(5);
  this.tweens.add({targets:this.mallet,angle:this.MAL_UP+4,duration:1400,yoyo:true,repeat:-1,ease:'Sine.easeInOut'});
  this.target=this.add.circle(this.mx,this.my,25).setStrokeStyle(1,0xfff3d6,.35);
  this.scale.on('resize',this.fit,this);this.events.once('shutdown',()=>{this.scale.off('resize',this.fit,this);this.cleanup()});
  this.cameras.main.fadeIn(400,10,8,6);Sfx.setMuyuOnly(false);Sfx.stopAmbient();Sfx.music('muyu');
  this._closed=false;this._nextCountsRefresh=0;
  this.sub=document.getElementById('subtitle');
  this.makeTong();
  this.sub.replaceChildren();Game.ui.mgOpen('佛堂 · 敲木鱼祈福','',[]);
  this.prayer=PrayerPanel.open({active:()=>!this._closed&&!Game.ui.blocked(true),onCandle:lit=>{if(this.candleLight)this.candleLight.setVisible(lit)},extras:[{label:'求签',run:()=>Slips.draw()},{label:'重试背景音乐',run:()=>{Sfx.retryMusic(true);this.refreshCounts()},show:()=>Sfx.musicId==='muyu'&&Sfx.recordedMusic?.status==='error'}]});
  this.candleLight=this.add.graphics().setDepth(8).setVisible(false);
  this.candleLight.fillStyle(0xffbb6a,.18).fillCircle(198,151,13).fillStyle(0xffd089,1).fillEllipse(198,150,4,7).fillStyle(0xd6ae7a,1).fillRoundedRect(195,154,6,13,1);
  this.input.on('pointerdown',p=>{if(Game.ui.blocked(true)||!Game.onCanvas(p))return;const w=Game.pointerWorld(this,p);if(this.hitTong(w.x,w.y)){Slips.draw();return}if(this.muyu.getBounds().contains(w.x,w.y))this.strike()});
  this.input.keyboard.on('keydown-SPACE',event=>{if(!event.repeat&&!/^(INPUT|SELECT|TEXTAREA|BUTTON)$/.test(event.target?.tagName||''))this.strike()});
  Game.ui.room?.('hall');window.__muyu=this;this.refreshCounts();
  this.fit();
  if(typeof ResizeObserver==='function'){
   this.roomObserver=new ResizeObserver(()=>this.fit());
   for(const el of document.querySelectorAll('#mg,#mgTop,#mgInfo,#mgMusicStatus,.prayer-panel'))this.roomObserver.observe(el);
  }
 }
 fit(){
  const canvas=this.game.canvas.getBoundingClientRect(), panel=document.querySelector('#mg .prayer-panel');
  if(!panel||!canvas.width||!canvas.height)return;
  const card=panel.getBoundingClientRect(), info=document.getElementById('mgInfo').getBoundingClientRect();
  const split=card.left>canvas.left+canvas.width*.45;
  const top=Math.max(0,info.bottom-canvas.top)+3;
  const right=split?card.left-canvas.left-6:canvas.width;
  const bottom=(split?canvas.height:card.top-canvas.top)-3;
  const sx=this.scale.width/canvas.width,sy=this.scale.height/canvas.height;
  const zoom=Math.max(.01,Math.min(right*sx/this.W,(bottom-top)*sy/this.H));
  const cam=this.cameras.main;
  cam.setBackgroundColor('#281e18');cam.setZoom(zoom);
  cam.centerOn(this.W/2+(this.scale.width-right*sx)/(2*zoom),
               this.H/2+(this.scale.height-(top+bottom)*sy)/(2*zoom));
 }
 cleanup(){this.roomObserver?.disconnect();Game.ui.room?.('');this._closed=true;this.prayer?.close();this.prayer=null;MuyuCounts.snapshot();this.sub.replaceChildren();Sfx.setMuyuOnly(false)}
 refreshCounts(view=MuyuCounts.snapshot()){
  this._countsDate=view.date;
  const failed=Sfx.musicId==='muyu'&&Sfx.recordedMusic?.status==='error';
  if(this._bgmFailed!==failed){this._bgmFailed=failed;this.prayer?.draw()}
  const info=view.known?'今日敲击 '+view.today+' 次 · 累计敲击 '+view.total+' 次'+(view.saved?'':' · 本次记录待保存'):'累计记录暂不可读 · 本次 '+view.pending+' 次待保存';
  Game.ui.mgInfo(info+(failed?' · 背景音乐未能载入，请重试':''));
  // 真实当日敲击达到门槛即交给既有每日事务；不要等计数恢复写入才越过午夜。
  if(view.today>=10)Tasks.hit('muyu');
 }
 strike(){if(this._closed||Game.ui.blocked(true))return;const id=this.prayer?.subject;if(id==null){this.prayer?.needsSubject?.('先写下你想为谁敲，再敲木鱼。');return}const hit=Prayer.record(id,'hits');if(!hit.ok){this.prayer.tell(hit.reason);return}Sfx.tok(false);this.bonk();this.judge('轻轻一敲',0xf3ecdf);this.refreshCounts(MuyuCounts.hit());this.prayer.draw()}
 bonk(){this.tweens.killTweensOf(this.muyu);this.muyu.setScale(1.06,.92);this.tweens.add({targets:this.muyu,scaleX:1,scaleY:1,duration:160,ease:'Back.easeOut'});
  this.tweens.killTweensOf(this.mallet);this.mallet.setAngle(this.MAL_UP+10);
  this.tweens.add({targets:this.mallet,angle:10,duration:65,ease:'Quad.easeIn',onComplete:()=>{
   this.waves();
   this.tweens.add({targets:this.mallet,angle:this.MAL_UP,duration:260,ease:'Back.easeOut'})}});
}
 // 敲击反馈：三道由木鱼向外扩散的声波圈（扁椭圆，淡米色）+ 两三粒木屑
 waves(){const cy=this.my-2;this.waveN=(this.waveN||0)+1;
  for(let k=0;k<3;k++){const w=this.add.ellipse(this.mx,cy,40,30).setStrokeStyle(1.5-k*.3,0xf3e3c3,.75-k*.15).setDepth(4);
   this.tweens.add({targets:w,scaleX:1.9+k*.35,scaleY:1.7+k*.3,alpha:0,delay:k*90,duration:620,ease:'Sine.easeOut',onComplete:()=>w.destroy()})}
  for(let k=0;k<2+Math.floor(Math.random()*2);k++){const p=this.add.rectangle(this.mx+10+Math.random()*10,cy-16,2,1,0x8a5a36).setDepth(6);
   this.tweens.add({targets:p,x:p.x+(Math.random()-.2)*14,y:p.y+8+Math.random()*6,angle:Math.random()*180,alpha:0,duration:520,ease:'Quad.easeIn',onComplete:()=>p.destroy()})}}
 judge(t,c){const x=this.add.text(this.mx,this.my-30,t,{fontSize:'14px',color:'#'+c.toString(16).padStart(6,'0'),fontStyle:'bold',stroke:'#2b1d16',strokeThickness:3,resolution:6}).setOrigin(.5);
  this.tweens.add({targets:x,y:x.y-12,alpha:0,duration:700,onComplete:()=>x.destroy()});
  if(t==='妙'){const w=this.add.ellipse(this.mx,this.my,46,34).setStrokeStyle(2,0xffd896,.8);this.tweens.add({targets:w,scaleX:1.6,scaleY:1.5,alpha:0,duration:520,onComplete:()=>w.destroy()})}}
 update(time){if(this._closed)return;if(this._countsDate!==Tasks.today()||time>=this._nextCountsRefresh){this._nextCountsRefresh=time+1000;this.refreshCounts()}}
 makeTong(){
  // 程序绘制竹签筒（不调 Agnes），放在殿内左侧，可点。
  this.tx=58;this.ty=210;
  const g=this.add.graphics().setDepth(6);
  g.fillStyle(0x2b1d16,.28).fillEllipse(this.tx,this.ty+28,28,8);
  g.fillStyle(0x8a5a36,1).fillRoundedRect(this.tx-12,this.ty-28,24,54,4);
  g.fillStyle(0xc4a06a,1).fillRoundedRect(this.tx-10,this.ty-26,20,8,2);
  g.lineStyle(1,0x5a3820,1).strokeRoundedRect(this.tx-12,this.ty-28,24,54,4);
  for(let i=0;i<5;i++){g.lineStyle(1,0xe8d2a0,.95);const a=-.25+i*.13;g.lineBetween(this.tx+Math.sin(a)*4,this.ty-38-i,this.tx+Math.sin(a)*3,this.ty-26)}
  this.add.text(this.tx,this.ty+36,'求签',{fontSize:'14px',color:'#fff3d6',backgroundColor:'#3a2c22',padding:{x:3,y:1},resolution:8}).setOrigin(.5).setDepth(7);
  const mark=this.add.text(this.tx,this.ty-48,'！',{fontSize:'12px',color:'#ffd896',stroke:'#2b1d16',strokeThickness:3,resolution:8}).setOrigin(.5).setDepth(8);
  this.tweens.add({targets:mark,y:mark.y-3,alpha:.6,duration:800,yoyo:true,repeat:-1,ease:'Sine.easeInOut'});
 }
 hitTong(x,y){return Math.abs(x-this.tx)<22&&y>this.ty-50&&y<this.ty+48}
}

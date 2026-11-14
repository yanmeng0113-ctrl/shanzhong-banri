// 木鱼节奏：分段媒体只作为静音计时器，字幕逐字高亮；每个字一拍，光圈收拢到木鱼时敲击。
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
  this.fit();this.scale.on('resize',this.fit,this);this.events.once('shutdown',()=>{this.scale.off('resize',this.fit,this);this.cleanup()});
  this.cameras.main.fadeIn(400,10,8,6);Sfx.setMuyuOnly(true);Sfx.stopAmbient();Sfx.music('muyu');
  this.stats={perfect:0,good:0,miss:0,combo:0,best:0};this.rings=[];this.hit=new Set();this.running=false;
  this.man=null;this._chantClosed=false;
  this.sub=document.getElementById('subtitle');
  this.makeTong();
  Game.ui.mgOpen('晚课 · 木鱼节奏练习','节奏正在加载，请稍候。',[{id:'slip',label:'求签'}]);
  Game.ui.onMgBtn=id=>{if(id==='start'||id==='again')this.begin();if(id==='retry')this.loadChant();if(id==='slip')Slips.draw()};
  this.input.on('pointerdown',p=>{if(Game.ui.blocked(true)||!Game.onCanvas(p))return;const w=Game.pointerWorld(this,p);if(!this.running&&this.hitTong(w.x,w.y)){Slips.draw();return}this.strike()});
  this.input.keyboard.on('keydown-SPACE',()=>this.strike());
  this.combo=this.add.text(this.mx,this.my+38,'',{fontSize:'9px',color:'#ffd896',resolution:6}).setOrigin(.5);
  window.__muyu=this;this.loadChant();
 }
 fit(){const W=this.scale.width,H=this.scale.height;const z=Math.max(W/this.W,H/this.H);const cam=this.cameras.main;cam.setZoom(z);cam.centerOn(this.W/2,H/W>1.3?178:170)}
 loadChant(){
  if(this._chantClosed)return Promise.resolve();
  if(this._chantLoadController)this._chantLoadController.abort();if(this.chant)this.chant.stop();
  const version=this._chantLoadVersion=(this._chantLoadVersion||0)+1,controller=this._chantLoadController=new AbortController(),chant=this.chant=new Chant.ChantPlayer('audio/chant/xinjing/',{silent:true});
  const current=()=>!this._chantClosed&&this._chantLoadVersion===version&&this.chant===chant;
  this.man=null;this._chantLoadState='loading';this.sub.innerHTML='';Game.ui.mgInfo('节奏正在加载，请稍候。');Game.ui.mgBtns([{id:'slip',label:'求签'}]);
  chant.onChar=(i,k)=>{if(!current()||!this.man)return;if(k===0||k===-1)Chant.renderSubtitle(this.sub,this.man.segments[i].text,'无声节奏练习');Chant.highlight(this.sub,k)};
  chant.onEnd=()=>{if(current())this.finish()};
  return chant.load({signal:controller.signal,timeoutMs:20000}).then(man=>{
   if(!current())return;this.man=man;this._chantLoadState='ready';Chant.renderSubtitle(this.sub,man.segments[0].text,'无声节奏练习');
   Game.ui.mgInfo('无声节奏：光圈收拢到木鱼时轻触屏幕（或空格）。左侧签筒可求一张纸签。');Game.ui.mgBtns([{id:'start',label:'开始练习'},{id:'slip',label:'求签'}]);
  }).catch(()=>{if(!current())return;this._chantLoadState='error';Game.ui.mgInfo('节奏未能加载，请检查网络后重试。也可以先敲敲木鱼或求签。');Game.ui.mgBtns([{id:'retry',label:'重新加载'},{id:'slip',label:'求签'}])});
 }
 cleanup(){this._chantClosed=true;this._chantLoadVersion=(this._chantLoadVersion||0)+1;if(this._chantLoadController)this._chantLoadController.abort();this.chant&&this.chant.stop();this.man=null;this.sub.innerHTML='';Sfx.setMuyuOnly(false)}
 begin(){if(!this.man){Game.ui.mgInfo(this._chantLoadState==='error'?'节奏未能加载，请检查网络后重试。':'节奏正在加载，请稍候。');return}Sfx.pauseMusicRecording&&Sfx.pauseMusicRecording(true);this.stats={perfect:0,good:0,miss:0,combo:0,best:0};this._taskDate=Tasks.today();this._taskHits=0;this.hit=new Set();this.running=true;Game.ui.mgBtns([]);Game.ui.mgInfo('');this.chant.setMuted(Sfx.muted);this.chant.play(0)}
 beatsNow(){const i=this.chant.seg;if(i<0)return null;return{i,beats:this.man.segments[i].beats,t:this.chant.time()}}
 strike(){if(!this.running){Sfx.tok(false);this.bonk();this.judge('轻轻一敲',0xf3ecdf);return}
  const b=this.beatsNow();this.bonk();Sfx.tok(true);if(!b){this.judge('轻轻一敲',0xf3ecdf);return}
  let best=null;b.beats.forEach((bt,j)=>{const key=b.i+':'+j;if(this.hit.has(key))return;const d=b.t-bt;if(best===null||Math.abs(d)<Math.abs(best.d))best={d,key}});
  if(!best||Math.abs(best.d)>0.32){this.judge('轻轻一敲',0xf3ecdf);return}
  this.hit.add(best.key);const ad=Math.abs(best.d);
  if(ad<0.09){this.stats.perfect++;this.judge('妙',0xffd896)}else if(ad<0.18){this.stats.good++;this.judge('好',0xf3ecdf)}else{this.stats.miss++;this.stats.combo=-1;this.judge(best.d<0?'早':'晚',0x9a948a)}
  if(ad<0.18){const day=Tasks.today();if(this._taskDate!==day){this._taskDate=day;this._taskHits=0}this._taskHits++;if(this._taskHits>=10)Tasks.hit('muyu')}
  this.stats.combo++;this.stats.best=Math.max(this.stats.best,this.stats.combo);this.combo.setText(this.stats.combo>1?this.stats.combo+' 连击':'')}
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
 update(){if(!this.running)return;const b=this.beatsNow();if(!b)return;const LEAD=0.9;
  b.beats.forEach((bt,j)=>{const key=b.i+':'+j;const dt=bt-b.t;
   if(dt<LEAD&&dt>-0.05&&!this.rings.find(r=>r.key===key)){const r=this.add.circle(this.mx,this.my,25+60).setStrokeStyle(2,0xfff3d6,.9);r.key=key;r.bt=bt;r.seg=b.i;this.rings.push(r)}
   if(dt<-0.3&&!this.hit.has(key)){this.hit.add(key);this.stats.miss++;this.stats.combo=0;this.combo.setText('')}});
  this.rings=this.rings.filter(r=>{if(r.seg!==b.i){r.destroy();return false}const dt=r.bt-b.t;if(dt<-0.12||this.hit.has(r.key)){r.destroy();return false}
   r.setRadius(25+Math.max(0,dt/LEAD)*60);r.setStrokeStyle(2,dt<0.09?0xffd896:0xfff3d6,Math.min(1,1.2-dt/LEAD));return true})}
 makeTong(){
  // 程序绘制竹签筒（不调 Agnes），放在殿内左侧，可点。
  this.tx=58;this.ty=210;
  const g=this.add.graphics().setDepth(6);
  g.fillStyle(0x2b1d16,.28).fillEllipse(this.tx,this.ty+28,28,8);
  g.fillStyle(0x8a5a36,1).fillRoundedRect(this.tx-12,this.ty-28,24,54,4);
  g.fillStyle(0xc4a06a,1).fillRoundedRect(this.tx-10,this.ty-26,20,8,2);
  g.lineStyle(1,0x5a3820,1).strokeRoundedRect(this.tx-12,this.ty-28,24,54,4);
  for(let i=0;i<5;i++){g.lineStyle(1,0xe8d2a0,.95);const a=-.25+i*.13;g.lineBetween(this.tx+Math.sin(a)*4,this.ty-38-i,this.tx+Math.sin(a)*3,this.ty-26)}
  this.add.text(this.tx,this.ty+36,'求签',{fontSize:'9px',color:'#fff3d6',backgroundColor:'#3a2c22cc',padding:{x:3,y:1},resolution:8}).setOrigin(.5).setDepth(7);
  const mark=this.add.text(this.tx,this.ty-48,'！',{fontSize:'12px',color:'#ffd896',stroke:'#2b1d16',strokeThickness:3,resolution:8}).setOrigin(.5).setDepth(8);
  this.tweens.add({targets:mark,y:mark.y-3,alpha:.6,duration:800,yoyo:true,repeat:-1,ease:'Sine.easeInOut'});
 }
 hitTong(x,y){return Math.abs(x-this.tx)<22&&y>this.ty-50&&y<this.ty+40}
 finish(){this.running=false;Sfx.pauseMusicRecording&&Sfx.pauseMusicRecording(false);this.rings.forEach(r=>r.destroy());this.rings=[];const s=this.stats,tot=s.perfect+s.good+s.miss||1;
  const best=Store.get('muyu_best',0),score=Math.round((s.perfect+s.good*.6)/tot*100);if(score>best)Store.set('muyu_best',score);
  const info='一段唱完 · 妙 '+s.perfect+' · 好 '+s.good+' · 未合拍 '+s.miss+' · 最长连击 '+s.best+' · 合拍度 '+score+'%'+(score>best?'（新纪录）':'');
  Game.ui.mgInfo(info);
  Game.ui.mgBtns([{id:'again',label:'再来一遍'},{id:'slip',label:'求签'}]);this.lastResult={...s,score};
  const hits=s.perfect+s.good,ok=hits>=10;
  if(this._taskDate===Tasks.today()&&this._taskHits>=10)Tasks.hit('muyu',{quiet:true});
  Game.ui.result({ok,why:ok?'这一段合上了节拍':'合拍还少一点，可以再来一遍',got:['合拍度 '+score+'%'+(score>best?' · 新纪录':''),'妙 '+s.perfect+' · 好 '+s.good+' · 未合拍 '+s.miss],taskId:'muyu'})}
}

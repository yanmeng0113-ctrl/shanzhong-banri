// 静室打坐（道观）：素墙、矮几小香炉一缕烟、窗外松影在地上轻轻晃；蒲团打坐，呼吸光圈（吸 4 呼 6），
// 时长 5/10/15 分钟或不限；可选静读《清静经》前三段（texts/qingjing.simp.json，维基文库正统道藏本，verify.py 校验），
// 字幕一句一句出现、逐字点亮（只有字幕，不配人声，不用 TTS）；时长计入累计静坐（来源 jingshi）。?fastsit 仅测试用。
class JingshiScene extends Phaser.Scene{
 constructor(){super('Jingshi')}
 create(){
  this.W=320;this.H=320;this.add.image(0,0,'bg_jingshi').setOrigin(0);
  // 静室沿用《空山归》，先清理来路环境声，避免持续合成底声叠加。
  this.cameras.main.fadeIn(450,10,8,6);Sfx.stopAmbient();Sfx.music('jingshi');
  const light=this.add.graphics();
  for(const pane of QuietRoom.panes) light.fillStyle(0xffe4ac,pane.alpha).fillPoints(pane.points,true);
  for(const p of QuietRoom.objects)this.add.image(p.x,p.y,'spr_'+p.key).setOrigin(.5,1).setDisplaySize(p.w,p.h);
  this.shade=this.add.graphics();
  this.reducedMotion=window.matchMedia?.('(prefers-reduced-motion: reduce)');
  this.sitTex=new Robe.RobeTex(this,'sit_src','sit_mask','hero_sit',{fw:32,fh:42,n:2,cols:2});this.sitTex.apply(Robe.cur,Robe.cur,1);
  new Robe.RobeTex(this,'hero_src','hero_mask','hero');
  this.sx=168;this.sy=238;
  this.add.ellipse(this.sx,this.sy-2,34,8,0x1a120c,.35);
  this.cushion=this.add.image(this.sx,this.sy,'spr_cushion').setOrigin(.5,1);
  this.stand=this.add.image(this.sx,this.sy-6,'hero',22).setOrigin(.5,45/48).setDisplaySize(48,48);
  this.sit=this.add.image(this.sx,this.sy,'hero_sit',1).setOrigin(.5,1).setDisplaySize(32,42).setVisible(false);
  this.standScale=this.stand.scaleX;this.sitScale=this.sit.scaleX;
  this.ring=this.add.circle(this.sx,this.sy-22,18).setStrokeStyle(1.5,0xf2f0d8,.7).setVisible(false);
  this.ringGlow=this.add.circle(this.sx,this.sy-22,18,0xf2f0d8,.08).setVisible(false).setBlendMode(Phaser.BlendModes.ADD);
  this.breathTxt=this.add.text(this.sx,this.sy-62,'',{fontSize:'8px',color:'#fffbe8',resolution:6}).setOrigin(.5).setAlpha(.85);
  this.fit();this.scale.on('resize',this.fit,this);this.events.once('shutdown',()=>{this.scale.off('resize',this.fit,this);this.cleanup()});
  this.mins=Store.get('js_mins',10);this.breathOn=Store.get('js_breath',true);this.readOn=Store.get('js_read',false);
  this.fast=Store.P.has('fastsit');this.state='ready';this.elapsed=0;this.saved=0;
  this.sub=document.getElementById('subtitle');
  this.lines=null;this.li=0;this.loadReading();
  Game.ui.mgOpen('静室 · 打坐',this.readyInfo(),this.readyBtns());Game.ui.onMgBtn=id=>this.onBtn(id);
  window.__jingshi=this;
 }
 readyInfo(){return '选好时长，坐上蒲团 · 累计静坐 '+Sit.fmt(Sit.total())}
 readyBtns(){return [...[5,10,15].map(m=>({id:'m'+m,label:m+' 分钟',ghost:true,on:this.mins===m})),{id:'m0',label:'不限时',ghost:true,on:this.mins===0},
  this.readButton(),{id:'breath',label:'呼吸光圈：'+(this.breathOn?'开':'关'),ghost:true,on:this.breathOn},{id:'sit',label:'坐上蒲团'}]}
 sitBtns(){return [this.readButton(),{id:'breath',label:'光圈：'+(this.breathOn?'开':'关'),ghost:true,on:this.breathOn},{id:'rise',label:'起身'}]}
 readButton(){return {id:'read',label:'静读《清静经》：'+(this.readOn?'开':'关'),ghost:true,on:this.readOn}}
 fit(){Game.fitRoom(this,{top:82,bottom:115,color:'#22281e'})}
 btns(){Game.ui.mgBtns(this.state==='sitting'?this.sitBtns():this.readyBtns())}
 onBtn(id){
  if(id[0]==='m'&&this.state==='ready'){this.mins=+id.slice(1);Store.set('js_mins',this.mins);this.btns()}
  if(id==='breath'){this.breathOn=!this.breathOn;Store.set('js_breath',this.breathOn);this.btns();if(!this.breathOn){this.ring.setVisible(false);this.ringGlow.setVisible(false);this.breathTxt.setText('')}}
  if(id==='read'){this.readOn=!this.readOn;Store.set('js_read',this.readOn);this.btns();if(!this.readOn)this.sub.replaceChildren();else{if(this.state==='sitting')this.startRead();if(!this.lines&&!this.readingRequest)this.loadReading()}}
  if(id==='sit'&&this.state==='ready')this.sitDown();
  if(id==='rise'&&this.state==='sitting')this.end(false);
  if(id==='again'&&this.state==='done'){this.state='ready';this.stand.setVisible(true).setAlpha(1).setY(this.sy-6);this.cushion.setVisible(true);this.sit.setVisible(false);this.btns();Game.ui.mgInfo(this.readyInfo())}}
 sitDown(){this.state='sitting';Sfx.soft();this.btns();
  this.tweens.add({targets:this.stand,y:this.sy+2,scaleY:this.standScale*.86,alpha:0,duration:420,ease:'Quad.easeIn',onComplete:()=>{this.stand.setVisible(false).setScale(this.standScale);this.cushion.setVisible(false);
   this.sit.setVisible(true).setScale(this.sitScale*1.06,this.sitScale*.92);this.tweens.add({targets:this.sit,scaleX:this.sitScale,scaleY:this.sitScale,duration:260,ease:'Back.easeOut'})}});
  this.elapsed=0;this.saved=0;Sit.beginSession(this);this.target=this.mins?this.mins*60:0;if(this.readOn)this.startRead()}
 async loadReading(){const request=this.readingRequest=new AbortController();
  try{const r=await fetch('texts/qingjing.simp.json',{signal:request.signal});if(!r.ok)throw new Error('Text HTTP '+r.status);
   const d=await r.json();if(this.readingRequest!==request)return;
   const lines=d.paras.slice(0,3).flatMap(p=>p.split(/(?<=[。；？])/).map(s=>s.trim()).filter(Boolean));
   if(!lines.length)throw new Error('Empty quiet text');this.lines=lines;
   if(this.readOn&&this.state==='sitting')this.startRead();
  }catch(e){if(this.readingRequest===request&&this.readOn)Game.ui.toast('经文未能加载，重新开启静读可重试。')}
  finally{if(this.readingRequest===request)this.readingRequest=null}}
 // 一句一句，每字约 0.55 秒点亮，句间停 2.2 秒；读完三段从头再来。
 startRead(){this.li=this.li||0;this.readT=0;this.readK=-1;this.showLine()}
 showLine(){if(!this.lines)return;const L=this.lines[this.li%this.lines.length];Chant.renderSubtitle(this.sub,L,'《清静经》'+(this.li%this.lines.length+1)+'/'+this.lines.length+' · 维基文库 正统道藏本');Chant.highlight(this.sub,-1);this.readT=0;this.readK=-1}
 tickRead(s){if(!this.readOn||!this.lines)return;const L=[...this.lines[this.li%this.lines.length]];this.readT+=s;const k=Math.floor(this.readT/.55);
  if(k!==this.readK&&k<=L.length){this.readK=k;Chant.highlight(this.sub,k)}
  if(this.readT>L.length*.55+2.2){this.li++;this.showLine()}}
 commit(){Sit.commitSession(this,'jingshi')}
 end(timeUp){this.state='done';this.commit();this.ring.setVisible(false);this.ringGlow.setVisible(false);this.breathTxt.setText('');this.sub.replaceChildren();Sfx.bowl();if(timeUp)this.time.delayedCall(1800,()=>Sfx.bowl());
  this.tweens.add({targets:this.sit,scaleY:this.sitScale*1.05,duration:200,yoyo:true});
  Game.ui.mgInfo((timeUp?'时间到了，慢慢睁开眼睛 · ':'')+'本次静坐 '+Sit.fmt(this.saved)+' · 累计 '+Sit.fmt(Sit.total()));
  Game.ui.mgBtns([{id:'again',label:'再坐一会儿'}]);this.lastSession={sec:Math.round(this.elapsed),timeUp};
  const ok=this.elapsed+1e-8>=60;if(Sit.taskSecondsToday(this)+1e-8>=60)Tasks.hit('jingshi',{quiet:true});
  Game.ui.result({ok,why:(timeUp?'时间到了，慢慢睁开眼睛':'起身了')+' · 本次 '+Sit.fmt(this.saved),got:['累计静坐 '+Sit.fmt(Sit.total())],taskId:'jingshi'})}
 cleanup(){if(this.state==='sitting')this.commit();const request=this.readingRequest;this.readingRequest=null;request?.abort();this.sub.replaceChildren()}
 update(t,dt){const s=Math.min(dt,50)/1000;
  const g=this.shade;g.clear();
  QuietRoom.incense(this.reducedMotion?.matches?0:t,(x,y,r,a)=>g.fillStyle(0xf4f0e6,a).fillCircle(x,y,r));
  {const B=Breath.cycle(this.state==='sitting'?this.elapsed:t/1600),e=B.e;
   if(this.state==='sitting'){this.sit.setScale(this.sitScale*(1+e*.015),this.sitScale*(1+e*.04));
    if(this.breathOn){const r=16+e*22;this.ring.setVisible(true).setRadius(r).setStrokeStyle(1.5,0xf2f0d8,.35+.45*e);this.ringGlow.setVisible(true).setRadius(r).setAlpha(.04+.08*e);
     this.breathTxt.setText(B.inh?'吸 ……':'呼 ……').setY(this.sy-50-e*18);const ph=B.inh?'in':'out';if(ph!==this._ph){this._ph=ph;Sfx.breath(B.inh)}}}}
  if(this.state!=='sitting')return;
  if(Sit.advanceSession(this,s*(this.fast?60:1),'jingshi')+1e-8>=60)Tasks.hit('jingshi');this.tickRead(s);
  const tot=Sit.fmt(Sit.total()+this.elapsed-this.saved);
  if(this.target){const left=this.target-this.elapsed;Game.ui.mgInfo('静坐中 · 还剩 '+Sit.clock(left)+' · 累计 '+tot);if(left<=0)this.end(true)}
  else Game.ui.mgInfo('静坐中 '+Sit.clock(this.elapsed)+'（不限时）· 累计 '+tot)}
}

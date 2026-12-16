// 禅堂 · 静坐：主角坐上蒲团开始计时，经文字幕按静读节奏逐字点亮。
// 可选经（早课默认《心经》、晚课默认《往生咒》），呼吸引导光圈可开关；静坐时长累计到本地。
const SUTRAS=[{id:'xinjing',name:'心经'},{id:'wangsheng',name:'往生咒'}];
function lessonNow(){const q=Store.P.get('hour');const h=q!==null&&q!==''?+q:Store.shanghaiHour();return h>=4&&h<12?'morning':'evening'}
class ZenScene extends Phaser.Scene{
 constructor(){super('Zen')}
 create(){
  this._chantClosed=false;this._chantLoadVersion=(this._chantLoadVersion||0)+1;this._chantLoadController=null;this._chantLoadState='loading';this.man=null;this.chant=null;
  this.W=320;this.H=320;this.add.image(0,0,'bg_zen').setOrigin(0);
  const cam=this.cameras.main;cam.fadeIn(400,10,8,6);Sfx.ambient('zen');Sfx.music('zen');
  // 窗光里的浮尘 + 烛光
  this.motes=[];for(let i=0;i<22;i++){const side=i%2?1:-1,x=side>0?250+Math.random()*50:20+Math.random()*50,p=this.add.rectangle(x,40+Math.random()*180,1,1,0xfff3d6,.5).setBlendMode(Phaser.BlendModes.ADD);p.vx=(Math.random()-.5)*3;p.vy=-1-Math.random()*2;this.motes.push(p)}
  this.candle=this.add.circle(160,65,9,0xffd896,.22).setBlendMode(Phaser.BlendModes.ADD);this.tweens.add({targets:this.candle,alpha:.08,scale:.8,duration:700,yoyo:true,repeat:-1,ease:'Sine.easeInOut'});
  // 主角：先站在蒲团上，开始后坐下（打坐图用 RobeTex 重映射袍色）
  this.sx=160;this.sy=232;
  this.sitTex=new Robe.RobeTex(this,'sit_src','sit_mask','hero_sit',{fw:32,fh:42,n:2,cols:2});this.sitTex.apply(Robe.cur,Robe.cur,1);
  new Robe.RobeTex(this,'hero_src','hero_mask','hero');
  this.shadow=this.add.ellipse(this.sx,this.sy-2,34,8,0x1a120c,.35);
  this.cushion=this.add.image(this.sx,this.sy,'spr_cushion').setOrigin(.5,1);
  this.stand=this.add.image(this.sx,this.sy-6,'hero',22).setOrigin(.5,45/48).setDisplaySize(48,48);
  this.sit=this.add.image(this.sx,this.sy,'hero_sit',1).setOrigin(.5,1).setDisplaySize(32,42).setVisible(false);
  this.standScale=this.stand.scaleX;this.sitScale=this.sit.scaleX;
  // 呼吸光圈
  this.ring=this.add.circle(this.sx,this.sy-22,18).setStrokeStyle(1.5,0xffe9bf,.7).setVisible(false);
  this.ringGlow=this.add.circle(this.sx,this.sy-22,18,0xffe9bf,.08).setVisible(false).setBlendMode(Phaser.BlendModes.ADD);
  this.breathTxt=this.add.text(this.sx,this.sy-62,'',{fontSize:'8px',color:'#fff3d6',resolution:6}).setOrigin(.5).setAlpha(.85);
  this.fit();this.scale.on('resize',this.fit,this);this.events.once('shutdown',()=>{this.scale.off('resize',this.fit,this);this.cleanup()});
  this.lesson=lessonNow();const def=this.lesson==='morning'?'xinjing':'wangsheng';
  const saved=Store.get('zen_sutra_'+this.lesson,def);this.sutra=SUTRAS.some(s=>s.id===saved)?saved:def;
  this.breathOn=Store.get('zen_breath',true);this.fast=Store.P.has('fastsit');this.state='ready';this.elapsed=0;this.saved=0;
  this.sub=document.getElementById('subtitle');
  Game.ui.mgOpen('禅堂 · 静坐',this.readyInfo(),this.readyBtns());
  Game.ui.onMgBtn=id=>this.onBtn(id);
  this.loadChant();
  window.__zen=this;
 }
 readyInfo(){const L=this.lesson==='morning'?'早课':'晚课',def=this.lesson==='morning'?'xinjing':'wangsheng',n=SUTRAS.find(s=>s.id===this.sutra).name;return L+(this.sutra===def?'默认':' · 已选')+'《'+n+'》 · 静读 · 累计静坐 '+Sit.fmt(Sit.total())}
 readyBtns(){const buttons=[{id:'sutra',label:'经：'+SUTRAS.find(s=>s.id===this.sutra).name,ghost:true},{id:'breath',label:'呼吸光圈：'+(this.breathOn?'开':'关'),ghost:true,on:this.breathOn}];
  if(this._chantLoadState==='ready')buttons.push({id:'sit',label:'坐上蒲团'});
  if(this._chantLoadState==='error')buttons.push({id:'sit',label:'坐上蒲团（仅静坐）'},{id:'retry',label:'重新加载',ghost:true});
  return buttons}
 showReady(){Game.ui.mgInfo(this._chantLoadState==='error'?'经文未能加载。可以先静坐，或重新加载。':this.readyInfo());Game.ui.mgBtns(this.readyBtns())}
 sitBtns(){return [{id:'breath',label:'呼吸光圈：'+(this.breathOn?'开':'关'),ghost:true,on:this.breathOn},{id:'rise',label:'起身'}]}
 fit(){Game.fitRoom(this,{top:82,bottom:115,color:'#29231b'})}
 async loadChant(){if(this._chantClosed)return;if(this._chantLoadController)this._chantLoadController.abort();if(this.chant)this.chant.stop();
  const version=this._chantLoadVersion=(this._chantLoadVersion||0)+1,controller=this._chantLoadController=new AbortController(),chant=this.chant=new Chant.ChantPlayer('audio/chant/'+this.sutra+'/',{silent:true});
  const current=()=>!this._chantClosed&&this._chantLoadVersion===version&&this.chant===chant;
  this.man=null;this._chantLoadState='loading';this.sub.replaceChildren();Game.ui.mgInfo('经文正在加载，请稍候。');Game.ui.mgBtns(this.readyBtns());
  try{const man=await chant.load({signal:controller.signal,timeoutMs:20000});if(!current())return;this.man=man;this._chantLoadState='ready';
   chant.onChar=(i,k)=>{if(!current())return;if(k<0)Chant.renderSubtitle(this.sub,man.segments[i].text,Chant.audioNote(man));Chant.highlight(this.sub,k)};
   chant.onEnd=()=>{if(current()&&this.state==='sitting')this.scheduleChant(chant,2500)};
   Chant.renderSubtitle(this.sub,man.segments[0].text,Chant.audioNote(man));this.showReady();
  }catch(e){if(!current())return;this.man=null;this._chantLoadState='error';this.showReady()}}
 onBtn(id){
  if(id==='sutra'&&this.state==='ready'){const i=SUTRAS.findIndex(s=>s.id===this.sutra);this.sutra=SUTRAS[(i+1)%SUTRAS.length].id;Store.set('zen_sutra_'+this.lesson,this.sutra);this.loadChant()}
  if(id==='retry'&&this.state==='ready'&&this._chantLoadState==='error')this.loadChant();
  if(id==='breath'){this.breathOn=!this.breathOn;Store.set('zen_breath',this.breathOn);Game.ui.mgBtns(this.state==='sitting'?this.sitBtns():this.readyBtns());if(!this.breathOn){this.ring.setVisible(false);this.ringGlow.setVisible(false);this.breathTxt.setText('')}}
  if(id==='sit'&&this.state==='ready')this.sitDown();
  if(id==='rise'&&this.state==='sitting')this.rise();
  if(id==='again'&&this.state==='done'){this.state='ready';this.stand.setVisible(true).setAlpha(1).setY(this.sy-6);this.cushion.setVisible(true);this.sit.setVisible(false);if(this.man)Chant.renderSubtitle(this.sub,this.man.segments[0].text,Chant.audioNote(this.man));this.showReady()}}
 scheduleChant(chant,delay){const session=this._chantSession;
  this.time.delayedCall(delay,()=>{
   if(!this._chantClosed&&this.state==='sitting'&&this._chantSession===session&&this._chantLoadState==='ready'&&this.chant===chant)chant.play(0)
  })}
 sitDown(){const state=this._chantLoadState;if(this.state!=='ready'||(state!=='ready'&&state!=='error'))return;
  this.state='sitting';this._chantSession={};Sfx.soft();Game.ui.mgBtns(this.sitBtns());
  this.tweens.add({targets:this.stand,y:this.sy+2,scaleY:this.standScale*.86,alpha:0,duration:420,ease:'Quad.easeIn',onComplete:()=>{this.stand.setVisible(false).setScale(this.standScale);this.cushion.setVisible(false);
   this.sit.setVisible(true).setScale(this.sitScale*1.06,this.sitScale*.92);this.tweens.add({targets:this.sit,scaleX:this.sitScale,scaleY:this.sitScale,duration:260,ease:'Back.easeOut'})}});
  this.elapsed=0;this.saved=0;Sit.beginSession(this);this.t0=this.time.now;
  if(state==='ready'){const chant=this.chant;chant.setMuted(Sfx.muted);this.scheduleChant(chant,900)}}
 commit(){Sit.commitSession(this,'zen')}
 rise(){this.state='done';this.commit();if(this._chantLoadState==='ready')this.chant.stop();this.ring.setVisible(false);this.ringGlow.setVisible(false);this.breathTxt.setText('');Sfx.bowl();
  this.tweens.add({targets:this.sit,scaleY:this.sitScale*1.05,duration:200,yoyo:true});
  Game.ui.mgInfo('本次静坐 '+Sit.fmt(this.saved)+' · 累计 '+Sit.fmt(Sit.total()));Game.ui.mgBtns([{id:'again',label:'再坐一会儿'}]);this.lastSession=this.saved;
  const todaySec=Sit.taskSecondsToday(this),ok=todaySec+1e-8>=60,crossed=this.elapsed+1e-8>=60&&!ok;Sit.checkMinute(this,'zen',true);
  Game.ui.result({ok,why:ok?'静坐满了一分钟':(crossed?'跨过零点，今日已计 '+Sit.fmt(todaySec)+'，满一分钟会记入今日小事':'这次坐了 '+Sit.fmt(this.saved)+'，满一分钟会记入今日小事'),got:['本次 '+Sit.fmt(this.saved),'累计 '+Sit.fmt(Sit.total())],taskId:'zen'})}
 cleanup(){if(this.state==='sitting')this.commit();this._chantClosed=true;this._chantLoadVersion=(this._chantLoadVersion||0)+1;if(this._chantLoadController)this._chantLoadController.abort();this.chant&&this.chant.stop();this.man=null;this.sub.replaceChildren()}
 update(t,dt){const s=dt/1000;
  this.motes.forEach(p=>{p.x+=p.vx*s;p.y+=p.vy*s;p.alpha=.25+.25*Math.sin(t/700+p.x);if(p.y<20){p.y=220;}});
  if(this.state!=='sitting')return;
  Sit.tickSession(this,dt,'zen');
  Sit.updateHud(this,this.elapsed,'静坐中 ');
  {const B=Breath.cycle(this.elapsed),inh=B.inh,e=B.e,r=16+e*22;this.breathE=e;this.sit.setScale(this.sitScale*(1+e*.015),this.sitScale*(1+e*.04));
  if(this.breathOn){
   this.ring.setVisible(true).setRadius(r).setStrokeStyle(1.5,0xffe9bf,.35+.45*e);this.ringGlow.setVisible(true).setRadius(r).setAlpha(.04+.08*e);
   const label=inh?'吸 ……':'呼 ……';if(this.breathTxt.text!==label)this.breathTxt.setText(label);
   this.breathTxt.setY(this.sy-50-e*18);
   const ph=inh?'in':'out';if(ph!==this._ph){this._ph=ph;Sfx.breath(inh)}}}}
}

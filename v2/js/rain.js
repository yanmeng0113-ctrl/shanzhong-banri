// 竹林听雨：只播放选定第3段雨声原录音，等待及失败明确提示，不混入合成配乐或替代雨声。
// 打坐计时可选 5/10/15 分钟或不限时，到时颂钵轻响；时长计入累计静坐。?fastsit 仅测试用（1 分钟按 1 秒算）。
class RainScene extends Phaser.Scene{
 constructor(){super('Rain')}
 create(){
  this.W=320;this.H=320;this.add.image(0,0,'bg_rain').setOrigin(0);
  this.cameras.main.fadeIn(500,10,12,10);Sfx.musicOff(0);Sfx.ambient('rain');this._rainSoundMode=null;
  this.add.rectangle(160,160,320,320,0x4a5a60,.12).setBlendMode(Phaser.BlendModes.MULTIPLY);
  // 竹叶：两侧上方成簇摇动
  this.leaves=[];const clusters=[[18,24],[46,8],[30,60],[70,36],[10,104],[56,92],[300,20],[272,6],[288,64],[250,40],[310,108],[262,96],[96,10],[226,12],[124,28],[196,26],[92,66],[232,64],[150,6],[176,8]];
  clusters.forEach(([cx,cy],ci)=>{for(let k=0;k<5;k++){const l=this.add.image(cx+(Math.random()-.5)*18,cy+(Math.random()-.5)*14,'spr_leaf_bamboo').setOrigin(.5,0).setDepth(50).setAngle(-40+Math.random()*80+(cx>160?20:-20));
   l.base=l.angle;l.ph=Math.random()*6.28;l.amp=4+Math.random()*5;this.leaves.push(l)}});
  this.fall=[];this.nextFall=1500;this.gust=0;this.gustT=6000;
  // 主角：坐在亭下石台上（正面，闭目）
  this.sitTex=new Robe.RobeTex(this,'sit_src','sit_mask','hero_sit',{fw:32,fh:42,n:2,cols:2});this.sitTex.apply(Robe.cur,Robe.cur,1);
  for(const x of [121,199]){
   const lamp=this.add.circle(x,134,8,0xffad51,.18).setBlendMode(Phaser.BlendModes.ADD);
   this.tweens.add({targets:lamp,alpha:.07,scale:.75,duration:1750,yoyo:true,repeat:-1,ease:'Sine.easeInOut'});
  }
  this.sx=160;this.sy=182;this.add.ellipse(this.sx,this.sy-2,30,7,0x10160f,.35);
  this.hero=this.add.image(this.sx,this.sy,'hero_sit',0).setOrigin(.5,1).setDisplaySize(32,42).setDepth(10);
  this.sitScale=this.hero.scaleX;
  // 雨
  this.g=this.add.graphics().setDepth(40);this.rip=this.add.graphics().setDepth(5);
  this.drops=[];for(let i=0;i<170;i++)this.drops.push(this.newDrop(true));
  this.puddles=[[85,231,10],[124,255,8],[200,251,11],[82,285,9],[213,285,10],[157,301,12],[224,215,7],[241,240,8]];
  this.ripples=[];this.splash=[];
  this.shelter={x:122,y:116,w:76,h:68};
  this.fit();this.scale.on('resize',this.fit,this);this.events.once('shutdown',()=>{this.scale.off('resize',this.fit,this);this.cleanup()});
  this.mins=Store.get('rain_mins',10);this.state='ready';this.elapsed=0;this.saved=0;
  this.fast=Store.P.has('fastsit');
  Game.ui.mgOpen('竹林 · 听雨',this.readyInfo(),this.readyBtns());Game.ui.onMgBtn=id=>this.onBtn(id);
  window.__rain=this;
 }
 newDrop(init){const near=Math.random()<.4;return{x:Math.random()*360-20,y:init?Math.random()*320:-10-Math.random()*40,near,len:near?10+Math.random()*5:5+Math.random()*3,v:near?330+Math.random()*80:200+Math.random()*60,ground:120+Math.random()*200}}
 soundNote(){const mode=Sfx.rainStatus&&Sfx.rainStatus.mode;return mode==='loading'?' · 雨声正在载入':mode==='error'?' · 雨声未能载入，请重试':''}
 soundButtons(buttons){return Sfx.rainStatus&&Sfx.rainStatus.mode==='error'?[...buttons,{id:'retryAudio',label:'重试雨声'}]:buttons}
 syncSound(){const mode=Sfx.rainStatus&&Sfx.rainStatus.mode;if(mode===this._rainSoundMode)return;this._rainSoundMode=mode;
  if(this.state==='ready'){Game.ui.mgInfo(this.readyInfo());Game.ui.mgBtns(this.readyBtns())}
  else{Game.ui.mgBtns(this.soundButtons(this.state==='sitting'?[{id:'rise',label:'起身'}]:[{id:'again',label:'再听一会儿'}]));if(mode==='error')Game.ui.toast('雨声未能载入，可点击“重试雨声”')}
 }
 readyInfo(){return '选好时长，静静听一会儿雨 · 累计静坐 '+Sit.fmt(Sit.total())+this.soundNote()}
 readyBtns(){return this.soundButtons([...[5,10,15].map(m=>({id:'m'+m,label:m+' 分钟',ghost:true,on:this.mins===m})),{id:'m0',label:'不限时',ghost:true,on:this.mins===0},{id:'start',label:'开始静坐'}])}
 fit(){const W=this.scale.width,H=this.scale.height,cam=this.cameras.main;cam.setZoom(Math.max(W/this.W,H/this.H));cam.centerOn(this.W/2,W<H?this.H/2:178)}
 onBtn(id){
  if(id==='retryAudio'){Sfx.ambient('rain');this.syncSound();return}
  if(id[0]==='m'&&this.state==='ready'){this.mins=+id.slice(1);Store.set('rain_mins',this.mins);Game.ui.mgBtns(this.readyBtns())}
  if(id==='start'&&this.state==='ready'){this.state='sitting';this.elapsed=0;this.saved=0;Sit.beginSession(this);this.target=this.mins?this.mins*60:0;Sfx.soft();Game.ui.mgBtns(this.soundButtons([{id:'rise',label:'起身'}]))}
  if(id==='rise'&&this.state==='sitting')this.end(false);
  if(id==='again'&&this.state==='done'){this.state='ready';Game.ui.mgBtns(this.readyBtns());Game.ui.mgInfo(this.readyInfo())}}
 commit(){Sit.commitSession(this,'rain')}
 end(timeUp){this.state='done';this.commit();Sfx.bowl();if(timeUp)this.time.delayedCall(1800,()=>Sfx.bowl());
  Game.ui.mgInfo((timeUp?'时间到了，慢慢睁开眼睛 · ':'')+'本次静坐 '+Sit.fmt(this.saved)+' · 累计 '+Sit.fmt(Sit.total()));
  if(timeUp)Game.ui.toast('雨还在下 · 这一程静坐结束了',3000);
  Game.ui.mgBtns(this.soundButtons([{id:'again',label:'再听一会儿'}]));this.lastSession={sec:Math.round(this.elapsed),timeUp};
  const ok=this.elapsed+1e-8>=60;if(Sit.taskSecondsToday(this)+1e-8>=60)Tasks.hit('rain',{quiet:true});
  Game.ui.result({ok,title:timeUp?'时间到了':'起身了',why:(timeUp?'时间到了，慢慢睁开眼睛':'起身了')+' · 本次 '+Sit.fmt(this.saved),got:['累计静坐 '+Sit.fmt(Sit.total())],taskId:'rain',leave:true})}
 cleanup(){if(this.state==='sitting')this.commit();Sfx.stopAmbient()}
 update(t,dt){const s=Math.min(dt,50)/1000;
  this.syncSound();
  // 阵风：竹叶摆幅与雨丝斜度一起变化
  this.gustT-=dt;if(this.gustT<=0){this.gustT=5000+Math.random()*7000;this.tweens.add({targets:this,gust:1,duration:1600,yoyo:true,hold:1200,ease:'Sine.easeInOut'})}
  const wind=.12+.22*this.gust;
  this.leaves.forEach(l=>{l.setAngle(l.base+Math.sin(t/700+l.ph)*l.amp*(1+1.6*this.gust))});
  this.nextFall-=dt;if(this.nextFall<=0){this.nextFall=1800+Math.random()*2600;const c=this.leaves[Math.floor(Math.random()*this.leaves.length)];
   const f=this.add.image(c.x,c.y+6,'spr_leaf_bamboo').setDepth(45).setAngle(c.angle);f.vy=14+Math.random()*10;f.ph=Math.random()*6;f.life=0;f.gy=200+Math.random()*100;this.fall.push(f)}
  this.fall=this.fall.filter(f=>{f.life+=s;if(f.y<f.gy){f.y+=f.vy*s;f.x+=Math.sin(f.life*2.2+f.ph)*22*s+wind*30*s;f.angle+=Math.cos(f.life*2.2+f.ph)*90*s}else{f.alpha-=s*.25}
   if(f.alpha<=0){f.destroy();return false}return true});
  // 雨丝
  const g=this.g;g.clear();const sh=this.shelter;
  this.drops.forEach(d=>{d.y+=d.v*s;d.x+=d.v*wind*s;
   if(d.y>d.ground||d.y>330){if(d.near&&d.y<325&&Math.random()<.5)this.splash.push({x:d.x,y:d.ground,t:0});Object.assign(d,this.newDrop(false));return}
   if(d.x>sh.x&&d.x<sh.x+sh.w&&d.y>sh.y&&d.y<sh.y+sh.h)return;
   g.lineStyle(1,0xd9e4e8,d.near?.42:.2);g.lineBetween(d.x,d.y,d.x-d.len*wind,d.y-d.len)});
  // 溅点
  this.splash=this.splash.filter(p=>{p.t+=s;if(p.t>.18)return false;g.fillStyle(0xe6eef0,.5*(1-p.t/.18));g.fillRect(p.x-1-p.t*8,p.y-p.t*10,1,1);g.fillRect(p.x+p.t*8,p.y-p.t*10,1,1);return true});
  // 水洼涟漪
  if(Math.random()<s*6){const p=this.puddles[Math.floor(Math.random()*this.puddles.length)];this.ripples.push({x:p[0]+(Math.random()-.5)*p[2],y:p[1]+(Math.random()-.5)*p[2]*.4,r:1,max:p[2]*.8+Math.random()*3})}
  const rg=this.rip;rg.clear();this.ripples=this.ripples.filter(r=>{r.r+=s*9;const a=1-r.r/r.max;if(a<=0)return false;rg.lineStyle(1,0xcfe0e4,.55*a);rg.strokeEllipse(r.x,r.y,r.r*2,r.r*.9);return true});
  // 呼吸起伏：静坐时按「吸 4 秒、呼 6 秒」（与禅堂光圈同一节律），未开始时放慢
  {const B=Breath.cycle(this.state==='sitting'?this.elapsed:t/1600);this.breathE=B.e;this.hero.setScale(this.sitScale*(1+B.e*.015),this.sitScale*(1+B.e*(this.state==='sitting'?.04:.015)))}
  if(this.state!=='sitting')return;
  if(Sit.advanceSession(this,s*(this.fast?60:1),'rain')+1e-8>=60)Tasks.hit('rain');
  if(this.target){const left=this.target-this.elapsed;if(left<=0)this.end(true);else Sit.updateHud(this,left,'静坐中 · 还剩 ','',this.soundNote())}
  else Sit.updateHud(this,this.elapsed,'静坐中 ','（不限时）',this.soundNote())}
}

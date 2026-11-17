// 钟楼撞钟：按住蓄力（撞木后摆，力度在 0–1 间往复），在金色区间松手最好；钟体摆动 + 余音涟漪 + 合成钟声。
class BellScene extends Phaser.Scene{
 constructor(){super('Bell')}
 create(){
  this.W=320;this.H=320;this.add.image(0,0,'bg_bell').setOrigin(0);this.add.image(0,0,'bg_bell').setOrigin(1,0).setFlipX(true);this.add.image(320,0,'bg_bell').setOrigin(0).setFlipX(true);
  this.bx=160;this.by=52;                          // 钟挂点（横梁下）
  this.rope=this.add.rectangle(this.bx,this.by-6,3,12,0x3b2618).setOrigin(.5,0);
  this.bell=this.add.image(this.bx,this.by,'spr_bell').setOrigin(.5,0).setDepth(10);
  this.cy=this.by+this.bell.height*0.55;          // 钟身中心（涟漪圆心）
  this.ram=this.add.image(this.bx-this.bell.width/2-30,this.by-4,'spr_ram').setOrigin(.5,0).setDepth(11);
  this.ripples=this.add.graphics().setDepth(9);
  // 力度条（画在钟右侧）
  this.meter=this.add.graphics().setDepth(20);this.mx=this.bx+60;this.my=this.by+8;this.mh=70;
  this.SW=[0.72,0.9];
  this.fit();this.scale.on('resize',this.fit,this);this.events.once('shutdown',()=>{this.scale.off('resize',this.fit,this)});
  this.cameras.main.fadeIn(350,10,8,6);Sfx.ambient('forest');Sfx.music('bell');
  this.state='idle';this.power=0;this.hold=0;this.strikes=[];
  Game.ui.mgOpen('钟亭 · 撞钟','按住蓄力，撞木荡到金色区间时松手（键盘：按住空格）',[]);
  this.input.on('pointerdown',()=>{if(!Game.ui.blocked(true))this.press()});
  this.input.on('pointerup',()=>this.release());
  const sp=this.input.keyboard.addKey('SPACE');sp.on('down',()=>this.press());sp.on('up',()=>this.release());
  Game.ui.onMgBtn=id=>{if(id==='again'){this.strikes=[];this.state='idle';Game.ui.mgBtns([]);Game.ui.mgInfo('按住蓄力，金色区间松手')}};
  this.drawMeter();window.__bell=this;
 }
 fit(){const W=this.scale.width,H=this.scale.height,cam=this.cameras.main,por=W<H;
  // 竖屏：按高度铺满（不留上下黑带），撞木缩小、靠近钟，力度条收进画面
  const z=por?Math.max(W/this.W,H/this.H):Math.max(H/262,W/960);cam.setZoom(z);
  const vw=W/z;this.ram.setScale(por?.7:1).setX(por?this.bx-this.bell.width/2-2-this.ram.width*.35:this.bx-this.bell.width/2-30);
  this.mx=por?Math.min(this.bx+50,this.bx-8+vw/2-14):this.bx+60;
  cam.centerOn(por?this.bx-8:this.W/2,por?this.H/2:142);if(this.drawMeter&&this.meter)this.drawMeter()}
 press(){if(this.state!=='idle')return;this.state='charge';this.hold=0;Sfx.ramCreak()}
 release(){if(this.state!=='charge')return;this.state='swing';const p=this.power;
  this.tweens.add({targets:this.ram,angle:-4,duration:220,ease:'Quad.easeIn',onComplete:()=>this.strike(p)})}
 strike(p){const sweet=p>=this.SW[0]&&p<=this.SW[1],harsh=p>this.SW[1],q=sweet?'浑厚':harsh?'太急了':p>=0.4?'清亮':'轻了';
  Sfx.bigBell(Math.max(.25,p),harsh);this.cameras.main.shake(sweet?260:150,sweet?0.006:0.003);
  // 钟体摆动（衰减）
  this.tweens.killTweensOf(this.bell);const amp=2+p*7;this.bell.setAngle(amp);
  this.tweens.add({targets:this.bell,angle:{from:amp,to:-amp*.6},duration:420,yoyo:true,repeat:3,ease:'Sine.easeInOut',onComplete:()=>this.tweens.add({targets:this.bell,angle:0,duration:600})});
  // 撞木回弹
  this.tweens.add({targets:this.ram,angle:10*p,duration:380,ease:'Sine.easeOut',yoyo:true,onComplete:()=>{this.ram.setAngle(0);this.state=this.strikes.length>=3?'done':'idle'}});
  // 余音涟漪：力度越大圈越多、越远
  const n=sweet?6:Math.max(2,Math.round(2+p*3));
  for(let k=0;k<n;k++){const r={rad:10,a:.9,delay:k*260,max:90+p*90+(sweet?40:0)};this.addRipple(r)}
  const txt=this.add.text(this.bx,this.cy-46,q,{fontSize:'14px',color:sweet?'#ffd896':'#fff3d6',fontStyle:'bold',stroke:'#2b1d16',strokeThickness:3,resolution:6}).setOrigin(.5).setDepth(30);
  this.tweens.add({targets:txt,y:txt.y-14,alpha:0,duration:1400,delay:300,onComplete:()=>txt.destroy()});
  this.strikes.push({p:Math.round(p*100)/100,raw:p,q});Journal.recordBell();Tasks.hit('bell');
  // 先按听感判定选最佳，同档才比较与金色区间中心的距离。
  const quality=q=>q==='浑厚'?2:q==='清亮'?1:0;
  const best=this.strikes.slice().sort((a,b)=>quality(b.q)-quality(a.q)||Math.abs(a.p-.81)-Math.abs(b.p-.81))[0];
  const position=p=>(Math.round(p*10000)/100)+'%（'+(p<this.SW[0]?'偏轻':p>this.SW[1]?'过重':'正好')+'）';
  if(this.strikes.length>=3){Game.ui.mgInfo('三声钟响 · 最好的一声：「'+best.q+'」 · 余音还在山谷里');Game.ui.mgBtns([{id:'again',label:'再撞三声'}]);Store.set('bell_total',Store.get('bell_total',0)+3);
   Tasks.hit('bell',{quiet:true});
   Game.ui.result({ok:true,why:'三声钟响，余音还在山谷里',got:['最好的一声：「'+best.q+'」','金区 '+Math.round(this.SW[0]*100)+'%–'+Math.round(this.SW[1]*100)+'%','三次落点：'+this.strikes.map(x=>position(x.raw)).join('、'),'累计撞钟 '+(Store.get('bell_total',0))+' 声'],taskId:'bell'})}
  else Game.ui.mgInfo('第 '+this.strikes.length+' 声：「'+q+'」 · 落点 '+position(p)+' · 金区 '+Math.round(this.SW[0]*100)+'%–'+Math.round(this.SW[1]*100)+'% · 还可以再撞 '+(3-this.strikes.length)+' 声')}
 addRipple(r){this.rip=this.rip||[];this.time.delayedCall(r.delay,()=>this.rip.push(r))}
 drawMeter(){const g=this.meter,x=this.mx,y=this.my,h=this.mh;g.clear();g.fillStyle(0x1d231d,.75).fillRoundedRect(x-5,y-3,10,h+6,4);
  g.fillStyle(0xe9b36a,.55).fillRect(x-3,y+h*(1-this.SW[1]),6,h*(this.SW[1]-this.SW[0]));
  g.fillStyle(0xfff3d6,1).fillRect(x-3,y+h*(1-this.power),6,2);g.lineStyle(1,0x8a6f52,1).strokeRoundedRect(x-5,y-3,10,h+6,4)}
 update(t,dt){const s=dt/1000;
  if(this.state==='charge'){this.hold+=s;this.power=(1-Math.cos(this.hold*Math.PI/0.9))/2;this.ram.setAngle(34*this.power)}
  else if(this.state==='idle'){this.power=Math.max(0,this.power-s*2)}
  this.drawMeter();
  const g=this.ripples;g.clear();if(this.rip){this.rip=this.rip.filter(r=>{r.rad+=s*48;r.a=Math.max(0,.9*(1-r.rad/r.max));if(r.a<=0.02)return false;
    g.lineStyle(2,0xfff3d6,r.a*.8).strokeEllipse(this.bx,this.cy,r.rad*2,r.rad*1.2);g.lineStyle(1,0xe9b36a,r.a*.5).strokeEllipse(this.bx,this.cy,r.rad*2+6,r.rad*1.2+4);return true})}}
}

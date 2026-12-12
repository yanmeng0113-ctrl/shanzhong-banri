// 庭院扫落叶：拖动扫帚（或方向键）把银杏叶和枯叶扫进叶堆；全部扫完结算。
class SweepScene extends Phaser.Scene{
 constructor(){super('Sweep')}
 create(){
  this.add.image(0,0,'map_court').setOrigin(0);
  const cam=this.cameras.main;cam.setBounds(0,0,480,856);this.fit();this.scale.on('resize',this.fit,this);this.events.once('shutdown',()=>this.scale.off('resize',this.fit,this));
  cam.centerOn(215,450);cam.fadeIn(300,20,24,20);Sfx.ambient('court');
  this.area={x:130,y:388,w:180,h:120};this.pile={x:300,y:500,r:16};
  // 叶堆：几片叶子叠成的小堆 + 竹筐圈
  this.pileG=this.add.graphics().setDepth(400);this.pileG.lineStyle(2,0x8a6f52,.9).strokeEllipse(this.pile.x,this.pile.y,this.pile.r*2+6,this.pile.r*1.2+4);
  this.pileG.fillStyle(0x2b1d16,.18).fillEllipse(this.pile.x,this.pile.y,this.pile.r*2,this.pile.r*1.2);
  this.heap=[];
  this.leaves=[];const N=16;
  // 单片叶子：开场从银杏树上一片片飘落（左右摆、翻转），落地后才能扫
  const K=['spr_leaf_ginkgo','spr_leaf_ginkgo','spr_leaf_ginkgo','spr_leaf_brown'];
  for(let i=0;i<N;i++){let x,y;do{x=this.area.x+Math.random()*this.area.w;y=this.area.y+Math.random()*this.area.h}while(Phaser.Math.Distance.Between(x,y,this.pile.x,this.pile.y)<40);
   const l=this.add.image(x,y,K[i%K.length]).setAngle(Math.random()*360).setDepth(300+y);l.vx=0;l.vy=0;l.spin=0;
   l.falling=true;l.tx=x;l.ty=y;l.fy=y-90-Math.random()*90;l.fd=1.4+Math.random()*1.4;l.fdel=i*.12+Math.random()*.3;l.ft=0;l.ph=Math.random()*6.28;l.y=l.fy;l.alpha=0;this.leaves.push(l)}
  this.drift=[];this.driftT=1200;
  this.broom=this.add.image(240,470,'spr_broom').setOrigin(.5,.92).setDepth(900);this.head={x:240,y:470};this.prev={x:240,y:470};
  this.total=N;this.got=0;this.t0=0;this.done=false;this.swishT=0;
  this.showGuide=!Store.get('sweep_guide_seen',false);if(this.showGuide)Store.set('sweep_guide_seen',true);
  Game.ui.mgOpen('银杏树下 · 扫落叶','按住扫帚拖过落叶，归拢到右下角圆圈（键盘：方向键）',[]);
  const wp=p=>{const w=Game.pointerWorld(this,p);return {x:w.x,y:w.y}};
  this.input.on('pointerdown',p=>{if(Game.ui.blocked(true)||!Game.onCanvas(p))return;this.drag=true;const w=wp(p);this.aim=w;this.head.x=Phaser.Math.Clamp(w.x,100,340);this.head.y=Phaser.Math.Clamp(w.y,370,530);this.prev={x:this.head.x,y:this.head.y}});
  this.input.on('pointermove',p=>{if(this.drag)this.aim=wp(p)});
  this.input.on('pointerup',()=>{this.drag=false});
  this.keys=this.input.keyboard.addKeys('UP,DOWN,LEFT,RIGHT');
  Game.ui.onMgBtn=id=>{if(id==='again')this.scene.restart()};
  this.counter();window.__sweep=this;
 }
 fit(){const W=this.scale.width,H=this.scale.height;this.cameras.main.setZoom(Math.max(W/480,Math.min(W/230,H/300)))}
 counter(){Game.ui.mgInfo(this.done?this.result:((this.showGuide?'按住扫帚拖过落叶，归拢到右下角圆圈（键盘：方向键） · ':'')+'还剩 '+(this.total-this.got)+' 片落叶'))}
 update(t,dt){if(this.done)return;const s=dt/1000,h=this.head,k=this.keys;
  let kx=(k.LEFT.isDown?-1:0)+(k.RIGHT.isDown?1:0),ky=(k.UP.isDown?-1:0)+(k.DOWN.isDown?1:0);
  if(kx||ky){h.x+=kx*90*s;h.y+=ky*90*s}else if(this.aim){h.x+=(this.aim.x-h.x)*Math.min(1,s*14);h.y+=(this.aim.y-h.y)*Math.min(1,s*14)}
  h.x=Phaser.Math.Clamp(h.x,100,340);h.y=Phaser.Math.Clamp(h.y,370,530);
  const vx=(h.x-this.prev.x)/Math.max(s,1e-3),vy=(h.y-this.prev.y)/Math.max(s,1e-3);this.prev={x:h.x,y:h.y};
  const sp=Math.hypot(vx,vy);this.broom.setPosition(h.x,h.y).setAngle(Phaser.Math.Clamp(vx*.08,-25,25));
  if(sp>30){if(!this.t0)this.t0=t;this.swishT-=dt;if(this.swishT<=0){Sfx.sweep();this.swishT=170}}
  this.leaves.forEach(l=>{if(!l.falling)return;l.ft+=s;const k=Math.max(0,(l.ft-l.fdel)/l.fd);if(k<=0)return;l.alpha=Math.min(1,k*4);
   if(k>=1){l.falling=false;l.x=l.tx;l.y=l.ty;l.setScale(1);return}
   l.y=l.fy+(l.ty-l.fy)*k;l.x=l.tx+Math.sin(k*9+l.ph)*10*(1-k);l.angle+=Math.cos(k*9+l.ph)*220*s;l.setScale(1,.55+.45*Math.abs(Math.cos(k*7+l.ph)))});
  // 装饰：偶尔再飘下一片（不计数，落地后淡出）
  this.driftT-=dt;if(this.driftT<=0){this.driftT=1600+Math.random()*2400;const v=this.cameras.main.worldView,d=this.add.image(v.x+Math.random()*v.width,v.y-8,Math.random()<.7?'spr_leaf_ginkgo':'spr_leaf_brown').setDepth(950).setAlpha(.35);d.ph=Math.random()*6;d.t=0;d.gy=v.y+v.height*(.55+Math.random()*.4);this.drift.push(d)}
  this.drift=this.drift.filter(d=>{d.t+=s;if(d.y<d.gy){d.y+=22*s;d.x+=Math.sin(d.t*2+d.ph)*20*s;d.angle+=Math.cos(d.t*2+d.ph)*120*s;d.scaleY=.55+.45*Math.abs(Math.cos(d.t*3+d.ph))}else d.alpha-=s*.4;if(d.alpha<=0){d.destroy();return false}return true});
  this.leaves.forEach(l=>{if(l.got||l.falling)return;const d=Phaser.Math.Distance.Between(l.x,l.y,h.x,h.y);
   if(d<32&&sp>6){const m=Math.hypot(vx,vy),c=Math.min(1,170/m),ux=vx/m,uy=vy/m,ahead=(l.x-h.x)*ux+(l.y-h.y)*uy;if(ahead<6){l.x+=ux*(6-ahead);l.y+=uy*(6-ahead)}l.vx=vx*c*1.05;l.vy=vy*c*1.05;l.spin=(Math.random()-.5)*600;if(!l.rs||t-l.rs>300){l.rs=t;Sfx.rustle();
    // 短暂飘起的影子不改变可扫叶子的物理位置和计数。
    const puff=this.add.image(l.x,l.y,l.texture.key).setDepth(900).setAlpha(.8).setScale(.8);
    this.tweens.add({targets:puff,x:l.x+ux*12,y:l.y-14,alpha:0,scale:.35,duration:350,onComplete:()=>puff.destroy()})}}
   l.x+=l.vx*s;l.y+=l.vy*s;l.vx*=Math.pow(.04,s);l.vy*=Math.pow(.04,s);l.angle+=l.spin*s;l.spin*=Math.pow(.05,s);
   l.x=Phaser.Math.Clamp(l.x,100,340);l.y=Phaser.Math.Clamp(l.y,370,530);l.setDepth(300+l.y);
   if(Phaser.Math.Distance.Between(l.x,l.y,this.pile.x,this.pile.y)<this.pile.r+12){this.collect(l,t)}});
 }
 collect(l,t){if(l.got||this.done)return;l.got=true;this.got++;Sfx.rustle();const n=this.heap.length;
  this.tweens.add({targets:l,x:this.pile.x+(Math.random()-.5)*14,y:this.pile.y-2-Math.min(6,n*.4)+(Math.random()-.5)*4,scale:.8,duration:260,ease:'Quad.easeOut'});l.setDepth(420+n);this.heap.push(l);
  const p=this.add.circle(this.pile.x,this.pile.y,4).setStrokeStyle(1,0xffd896,.9).setDepth(500);this.tweens.add({targets:p,radius:14,alpha:0,duration:400,onComplete:()=>p.destroy()});
  if(this.got>=this.total){
   this.done=true;
   const sec=Math.max(1,Math.round((t-(this.t0||t))/1000));
   const cleanRead=Store.read('sweep_clean'),prior=cleanRead.found?cleanRead.value:0;
   const clean=Number.isSafeInteger(prior)&&prior>=0?prior+1:NaN;
   const saved=cleanRead.ok&&Number.isSafeInteger(clean)&&Store.set('sweep_clean',clean)===true;
   const bestRead=Store.read('sweep_best'),best=bestRead.found?bestRead.value:0;
   const freshBest=saved&&bestRead.ok&&Number.isSafeInteger(best)&&best>=0&&(!best||sec<best);
   const bestSaved=freshBest&&Store.set('sweep_best',sec)===true;
   if(saved)Tasks.hit('sweep',{quiet:true});
   const record=saved?'庭院清净 +1（累计 '+clean+'）':'本轮清扫未能保存';
   const timing='用时 '+sec+' 秒'+(bestSaved?'（最快一次）':freshBest?'（最快记录未能保存）':'');
   const L=(Dao.daily&&Dao.daily.lines)||[];let hh=2166136261;const day=Store.localDate();for(const c of 'sw-'+day)hh=Math.imul(hh^c.charCodeAt(0),16777619);const line=L.length?L[(hh>>>0)%L.length]:null;
   const zen=line?'「'+line.text+'」':'院子清清爽爽的。';
   this.result='落叶扫净了 · '+record+' · '+timing+' · '+zen+'（只当寄语）';
   Sfx.chime();Game.ui.mgBtns([{id:'again',label:'再扫一次'}]);Game.renderBag&&Game.renderBag();
   Game.ui.result({ok:true,why:'落叶扫净了',got:[record,timing,'寄语：'+zen+'（只当寄语）'],taskId:'sweep'});
   for(let i=0;i<10;i++){const a=i/10*Math.PI*2,q=this.add.rectangle(this.pile.x,this.pile.y-6,2,2,i%2?0xe9b440:0xd0573c).setDepth(600);this.tweens.add({targets:q,x:this.pile.x+Math.cos(a)*24,y:this.pile.y-6+Math.sin(a)*14,alpha:0,duration:700,onComplete:()=>q.destroy()})}}
  this.counter()}
}

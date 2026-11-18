// 可走动的大地图场景：键盘 / 虚拟摇杆 / 点地移动；跟随镜头；进门切场景。
// 用前景真实 alpha 的少量人体区域采样，避免仅凭矩形范围在透明树枝间误亮。
const GINKGO_MARKER_SAMPLES=[[-8,-34],[0,-34],[8,-34],[-8,-25],[0,-25],[8,-25],[-8,-16],[0,-16],[8,-16],[-5,-7],[0,-7],[5,-7]];
function ginkgoCoversHero(mask,hero,depth){
 if(!mask||!hero||hero.y>=depth)return false;
 let covered=0;for(const [dx,dy] of GINKGO_MARKER_SAMPLES){const x=Math.round(hero.x+dx),y=Math.round(hero.y+dy);
  if(x>=0&&y>=0&&x<mask.width&&y<mask.height&&mask.data[(y*mask.width+x)*4+3]>80&&++covered>=3)return true}
 return false;
}
// 入口光圈落在真实可达的脚点；门中央可能有香炉、墙或 NPC，不能直接以热点中心作落点。
function portalEntryCue(nav,start,hot){
 if(hot.entryCue&&WorldPath.isFree(nav,hot.entryCue.x,hot.entryCue.y))return hot.entryCue;
 const route=WorldPath.find(nav,start,{x:hot.x+hot.w/2,y:hot.y+hot.h/2},{rect:hot,reach:6});
 return route.reached?route.points[route.points.length-1]:null;
}
function portalCueLabel(hot,near,blocked){
 const name=MAPS[hot.to]&&MAPS[hot.to].name||hot.label,prefix=/^(回|下山|走出)/.test(hot.label)?'返回':'前往';
 return prefix+name+(near?(blocked?' · 离开门口后再靠近':' · 靠近进入'):'');
}
class WorldScene extends Phaser.Scene{
 constructor(){super('World')}
 init(d){this.mapId=d.map||'outer';this.spawn=d.spawn||null}
 create(){
  const M=this.M=MAPS[this.mapId];
  this.ginkgoLocator=null;this.ginkgoAlpha=null;
  const navToastScope=this._navToastScope={};this.events.once('shutdown',()=>Game.ui.clearToast(navToastScope));
  this.add.image(0,0,M.key).setOrigin(0);
  this.physics.world.setBounds(0,0,M.w,M.h);
  this.walls=this.physics.add.staticGroup();
  const dbg=Store.P.has('debug');
  M.blocks.forEach(([x,y,w,h])=>{const z=this.add.zone(x+w/2,y+h/2,w,h);this.physics.add.existing(z,true);this.walls.add(z);if(dbg)this.add.rectangle(x+w/2,y+h/2,w,h,0xff0000,.25).setDepth(5000)});
  if(dbg)M.hotspots.forEach(h=>this.add.rectangle(h.x+h.w/2,h.y+h.h/2,h.w,h.h,0x00ffff,.25).setDepth(5000));
  this.robe=new Robe.RobeTex(this,'hero_src','hero_mask','hero');
  if(!this.anims.exists('walk-down'))['down','left','right','up'].forEach((d,r)=>{
   this.anims.create({key:'walk-'+d,frames:[0,1,2,3].map(i=>({key:'hero',frame:r*6+i})),frameRate:8,repeat:-1});
   this.anims.create({key:'idle-'+d,frames:[4,4,5].map(i=>({key:'hero',frame:r*6+i})),frameRate:2,repeat:-1})});
  const sp=this.spawn||M.spawn;this.face=sp.face||'up';
  this.shadow=this.add.ellipse(sp.x,sp.y,18,6,0x2b1d16,.28);
  this.hero=this.physics.add.sprite(sp.x,sp.y,'hero',4).setOrigin(.5,45/48);
  this.hero.body.setSize(14,8).setOffset(17,37);this.hero.setCollideWorldBounds(true);
  this.physics.add.collider(this.hero,this.walls);
  this.hero.anims.play('idle-'+this.face);
  // 场景道具与 NPC（NPC 自带一个小碰撞块和对话热点）
  (M.props||[]).forEach(p=>{const im=this.add.image(p.x,p.y,p.key).setOrigin(.5,1).setAngle(p.angle||0).setDepth(p.flat?2:p.y);
   if(p.sh)this.add.ellipse(p.x,p.y-1,im.width*.9,Math.max(4,im.width*.25),0x2b1d16,.22).setDepth(1);
   if(p.sway)this.tweens.add({targets:im,angle:{from:-2.5,to:2.5},duration:1600+Math.random()*900,yoyo:true,repeat:-1,ease:'Sine.easeInOut',delay:Math.random()*800})});
  // 使用清晰的运行时文字标注原图牌匾与活动指示，不更改地图素材。
  (M.placards||[]).forEach(p=>this.add.text(p.x,p.y,p.text,{fontFamily:'"LXGW WenKai Sub","KaiTi",serif',fontSize:'10px',color:'#f2d391',fontStyle:'bold',stroke:'#352619',strokeThickness:2,shadow:{offsetX:0,offsetY:1,color:'#1c160f',blur:2,fill:true},resolution:8}).setOrigin(.5).setDepth(p.y-1));
  // 入口标识仅作指引，不增加碰撞体，保留原来的通路。
  (M.hotspots||[]).filter(h=>h.id==='hut'||h.id==='field').forEach(h=>{const x=h.x+h.w/2,y=h.y+h.h/2,r=HomeAccess.signRect(h);
   const g=this.add.graphics().setDepth(y-1);g.fillStyle(0x79583c);g.fillRect(x-1,r.y+r.h,2,8);g.fillRoundedRect(r.x,r.y,r.w,r.h,3);g.lineStyle(1,0xe8d3a5);g.strokeRoundedRect(r.x,r.y,r.w,r.h,3);
   this.add.text(x,r.y+r.h/2,h.id==='hut'?'小屋':'我的田',{fontFamily:'sans-serif',fontSize:'9px',color:'#fff4d6',resolution:4}).setOrigin(.5).setDepth(y);
  });
  // 落叶：从树冠里一片片飘下，左右摆动、翻转，落地后淡出
  this.falling=[];this.leafT=800;
  this.hots=[...M.hotspots];this.npcs={};
  (M.npcs||[]).forEach(n=>{const d=Dialog.NPC[n.id];const sp=this.add.image(n.x,n.y,d.tex).setOrigin(.5,1).setDepth(n.y);this.npcs[n.id]=sp;
   this.add.ellipse(n.x,n.y-1,d.cat?16:16,5,0x2b1d16,.25).setDepth(n.y-1);
   const z=this.add.zone(n.x,n.y-3,d.cat?14:14,7);this.physics.add.existing(z,true);this.walls.add(z);
   if(d.cat){this.time.addEvent({delay:5200,loop:true,callback:()=>{const lie=sp.texture.key==='cat_sit';sp.setTexture(lie?'cat_lie':'cat_sit')}})}
   else this.tweens.add({targets:sp,scaleY:1.03,duration:900+Math.random()*300,yoyo:true,repeat:-1,ease:'Sine.easeInOut'});
   this.hots.push({id:'npc_'+n.id,x:n.x-22,y:n.y-14,w:44,h:30,label:d.cat?'摸摸'+d.name:'和'+d.name+'说话',npc:n.id})});
  // 寻路使用与物理碰撞同一批矩形；人物脚下小碰撞块也计入。
  this.navMap={w:M.w,h:M.h,blocks:[...M.blocks,...(M.npcs||[]).map(n=>[n.x-7,n.y-6.5,14,7])]};
  if(!WorldPath.isFree(this.navMap,this.hero.x,this.hero.y)){
   const safe=WorldPath.find(this.navMap,{x:this.hero.x,y:this.hero.y},{x:this.hero.x,y:this.hero.y});
   if(safe.recovered)this.hero.body.reset(safe.start.x,safe.start.y);
  }
  if(this.mapId==='foot'){
   // 家园门楼按原热点定位：地面、柱脚、瓦檐分层绘制，不增加碰撞。
   const trail=this.add.graphics().setDepth(1);
   trail.fillStyle(0xbcb58e,.25);trail.fillPoints([{x:251,y:735},{x:273,y:721},{x:297,y:714},{x:319,y:705},{x:329,y:712},{x:306,y:722},{x:280,y:730},{x:256,y:743}],true);
   [[259,736,8,3],[273,728,10,4],[289,723,8,3],[304,716,9,4],[318,712,8,3]].forEach(([x,y,w,h],i)=>{
    trail.fillStyle(i%2?0xc2b99a:0xd0c6a1,.78);trail.fillEllipse(x,y,w,h);
    trail.fillStyle(0x777e65,.6);trail.fillRect(x-w/2+1,y+h/2-1,w-2,1)});
   const gateGround=this.add.graphics().setDepth(2);
   gateGround.fillStyle(0x364438,.28);gateGround.fillEllipse(324,709,55,11);
   gateGround.fillStyle(0x8f957e,.9);gateGround.fillRoundedRect(300,706,9,6,1);gateGround.fillRoundedRect(339,706,9,6,1);
   gateGround.fillStyle(0xc8c0a1,.8);gateGround.fillRect(301,706,7,2);gateGround.fillRect(340,706,7,2);
   const homeGate=this.add.graphics().setDepth(710);
   homeGate.fillStyle(0x40392e);homeGate.fillRect(303,666,6,41);homeGate.fillRect(339,666,6,41);
   homeGate.fillStyle(0x806447);homeGate.fillRect(304,667,3,38);homeGate.fillRect(340,667,3,38);
   homeGate.fillStyle(0xb69a70);homeGate.fillRect(304,668,1,34);homeGate.fillRect(340,668,1,34);
   const homeRoof=this.add.graphics({x:0,y:-10}).setDepth(711);
   homeRoof.fillStyle(0x3a352c);homeRoof.fillRect(299,674,50,6);
   homeRoof.fillStyle(0x81674b);homeRoof.fillRect(301,675,46,2);
   homeRoof.fillStyle(0x263b34);homeRoof.fillPoints([{x:294,y:674},{x:303,y:661},{x:311,y:655},{x:337,y:655},{x:345,y:661},{x:354,y:674},{x:351,y:678},{x:297,y:678}],true);
   homeRoof.fillStyle(0x596d5e);homeRoof.fillPoints([{x:299,y:672},{x:307,y:662},{x:312,y:659},{x:336,y:659},{x:341,y:662},{x:349,y:672}],true);
   homeRoof.lineStyle(1,0x90a08b,.9);homeRoof.lineBetween(311,657,337,657);
   [663,667,671].forEach((y,i)=>{homeRoof.lineStyle(1,0x354c40,.95);homeRoof.lineBetween(306-i*2,y,342+i*2,y);
    homeRoof.lineStyle(1,0x8b9a83,.65);for(let x=310-i*2;x<340+i*2;x+=6)homeRoof.lineBetween(x,y+1,x-1,y+2)});
   homeRoof.lineStyle(3,0x29382f,1);homeRoof.lineBetween(296,675,352,675);
   homeRoof.lineStyle(1,0xc0ac85,.85);homeRoof.lineBetween(300,677,348,677);
   homeRoof.fillStyle(0x503c2c);homeRoof.fillRoundedRect(306,668,36,10,1);
   homeRoof.lineStyle(1,0xc3ab7d);homeRoof.strokeRoundedRect(306,668,36,10,1);
   this.add.text(324,663,'我的家园',{fontFamily:'"LXGW WenKai Sub","KaiTi",serif',fontSize:'7px',color:'#fff0ca',resolution:8}).setOrigin(.5).setDepth(712);
  }
  if(this.mapId==='court'){
   // 南门楼原在底图中：仅重绘屋檐和木柱，门洞与周围路面保持透明。
   // 按门基脚位排序，不改碰撞与进出门路径。
   this.southGateOccluder=this.add.image(0,0,'court_south_gate_front').setOrigin(0).setDepth(802);
   // 东院通道的提示放在钟亭南侧地面；不是钟亭的一道门。
   const threshold=this.add.graphics().setDepth(2);
   threshold.fillStyle(0x9b9985,.48);threshold.fillRoundedRect(439,578.5,39,11,4);
   threshold.lineStyle(1,0xd8cba7,.8);threshold.lineBetween(443,581,474,581);
   threshold.lineStyle(1,0x797d6b,.7);threshold.lineBetween(443,588,474,588);
   const glow=this.add.ellipse(458,584,37,12,0xffdf96,.16)
    .setStrokeStyle(1,0xffdfaa,.78).setDepth(3).setBlendMode(Phaser.BlendModes.ADD);
   this.tweens.add({targets:glow,alpha:{from:.55,to:.95},duration:1100,yoyo:true,repeat:-1,ease:'Sine.easeInOut'});
  }
  if(this.mapId==='foot'){
   // 凉亭烘焙在底图中。只把原图屋顶轮廓重绘到前景，屋檐两旁的山路保留透明。
   // 以亭基脚位排序，走在亭后的人物会被屋檐遮住；不改变碰撞或寻路。
   const shape=this.make.graphics({x:0,y:0,add:false});shape.fillStyle(0xffffff);
   shape.fillPoints([{x:316,y:276},{x:319,y:277},{x:319,y:281},{x:324,y:285},{x:330,y:287},{x:340,y:287},{x:349,y:285},{x:358,y:280},{x:366,y:271},{x:371,y:261},{x:371,y:254},{x:374,y:253},{x:378,y:254},{x:379,y:261},{x:391,y:264},{x:404,y:267},{x:415,y:268},{x:416,y:263},{x:420,y:264},{x:422,y:270},{x:430,y:278},{x:441,y:284},{x:450,y:287},{x:464,y:287},{x:470,y:284},{x:476,y:278},{x:479,y:278},{x:479,y:287},{x:475,y:293},{x:468,y:299},{x:459,y:306},{x:455,y:314},{x:448,y:320},{x:438,y:324},{x:426,y:329},{x:415,y:331},{x:403,y:329},{x:392,y:326},{x:379,y:325},{x:367,y:325},{x:354,y:322},{x:345,y:317},{x:337,y:310},{x:330,y:304},{x:324,y:298},{x:320,y:292},{x:318,y:286}],true);
   const mask=shape.createGeometryMask();
   this.footPavilionOccluder=this.add.image(0,0,M.key).setOrigin(0).setDepth(407).setMask(mask);
   this.events.once('shutdown',()=>{mask.destroy();shape.destroy()});
  }
  if(this.mapId==='dao'){
   // 牌坊与底图同源：只重绘屋顶、横梁和两根柱子，门洞中的道路保持透明。
   // 人物脚位在柱基以北时显示于牌坊后方，不改变碰撞或寻路。
   const shape=this.make.graphics({x:0,y:0,add:false});shape.fillStyle(0xffffff);
   shape.fillPoints([{x:176,y:646},{x:178,y:650},{x:182,y:650},{x:188,y:647},{x:188,y:627},{x:185,y:626},{x:183,y:621},{x:183,y:619},{x:185,y:618},{x:190,y:623},{x:196,y:626},{x:198,y:624},{x:198,y:613},{x:199,y:611},{x:201,y:611},{x:203,y:615},{x:208,y:617},{x:265,y:617},{x:270,y:615},{x:273,y:611},{x:275,y:611},{x:277,y:615},{x:277,y:624},{x:280,y:626},{x:286,y:624},{x:290,y:619},{x:292,y:619},{x:292,y:625},{x:290,y:630},{x:290,y:646},{x:296,y:649},{x:300,y:648},{x:300,y:645},{x:301,y:644},{x:302,y:649},{x:300,y:653},{x:296,y:657},{x:286,y:662},{x:190,y:662},{x:180,y:657},{x:177,y:653}],true);
   shape.fillRect(195,661,86,16);
   shape.fillRect(194,676,17,62);shape.fillRect(265,676,17,62);
   const mask=shape.createGeometryMask();
   this.daoGateOccluder=this.add.image(0,0,M.key).setOrigin(0).setDepth(738).setMask(mask);
   this.events.once('shutdown',()=>{mask.destroy();shape.destroy()});
  }
  if(this.mapId==='east'){
   // 大殿原有门洞描一圈低亮暖色木框；标识与脚下光圈均不参与寻路或交互。
   const copyFrame=this.add.graphics().setDepth(250);
   copyFrame.lineStyle(2,0xc9a777,.72);copyFrame.strokeRect(177,175,107,72);
   copyFrame.lineStyle(1,0xf3d49b,.4);copyFrame.lineBetween(181,178,280,178);
   const copyThreshold=this.add.ellipse(240,306,76,14,0xffd78a,.12)
    .setStrokeStyle(2,0xffd995,.65).setDepth(3).setBlendMode(Phaser.BlendModes.ADD);
   this.tweens.add({targets:copyThreshold,alpha:{from:.55,to:.9},duration:1300,yoyo:true,repeat:-1,ease:'Sine.easeInOut'});
   // 银杏同样烘焙在底图；透明前景取自原图树叶和树干，脚位越过树根后角色才走到树前。
   // 不添加树冠碰撞，避免改变下方通路；透明区域保留树枝间的空隙。
   this.ginkgoOccluder=this.add.image(0,0,'east_ginkgo_front').setOrigin(0).setDepth(510);
   // 前景遮住角色时，在树层之上显示脚下定位圈；原画面与角色排序不变。
   this.ginkgoAlpha=null;
   try{const src=this.textures.get('east_ginkgo_front').getSourceImage(),cv=document.createElement('canvas');cv.width=src.width;cv.height=src.height;
    const cx=cv.getContext('2d',{willReadFrequently:true});cx.drawImage(src,0,0);this.ginkgoAlpha=cx.getImageData(0,0,cv.width,cv.height)}catch(e){/* 遮挡检测不可用时不影响行走 */}
   this.ginkgoLocator=this.add.ellipse(0,0,24,10,0x2b1d16,.55).setStrokeStyle(2,0xffe6a6,1).setDepth(511).setVisible(false);
   // 月洞门与墙体烘焙在底图中；从同一底图按门框轮廓取前景，角色脚位决定前后层次。
   const shape=this.make.graphics({x:0,y:0,add:false});shape.fillStyle(0xffffff);
   shape.fillRect(0,397,117,33);
   shape.fillPoints([{x:0,y:430},{x:32,y:430},{x:23,y:437},{x:15,y:448},{x:10,y:462},{x:10,y:493},{x:0,y:493}],true);
   shape.fillPoints([{x:58,y:430},{x:117,y:430},{x:117,y:493},{x:82,y:493},{x:82,y:463},{x:78,y:449},{x:71,y:438}],true);
   const mask=shape.createGeometryMask();
   this.doorOccluder=this.add.image(0,0,M.key).setOrigin(0).setDepth(493).setMask(mask);
   this.events.once('shutdown',()=>{mask.destroy();shape.destroy()});
  }
  // 出口牌使用「前往/返回」区分目的地与 HUD 当前地点。光圈不增加交互按钮或碰撞。
  this.portalMarks=[];
  this.signs=(M.hotspots||[]).filter(h=>h.to).map(h=>{const cx=h.x+h.w/2,cy=h.y+h.h/2,right=h.x+h.w>=M.w-12,left=h.x<=12,bottom=h.y+h.h>=M.h-30;
   const txt=portalCueLabel(h,false,false),labelY=this.mapId==='court'&&h.id==='east'?h.y+h.h+29:bottom?h.y-4:cy-h.h/2-6;
   const t=this.add.text(right?h.x-2:left?h.x+h.w+2:cx,labelY,txt,{fontFamily:'"LXGW WenKai Sub","KaiTi",serif',fontSize:'10px',color:'#fff3d6',backgroundColor:'#3a2c22cc',padding:{x:3,y:1},resolution:8})
    .setOrigin(right?1:left?0:.5,1).setDepth(9000).setAlpha(.92);
   t.signAnchor={x:t.x,y:t.y};t.portal=h;
   const p=portalEntryCue(this.navMap,M.spawn,h);
   if(p){const glow=this.add.ellipse(p.x,p.y,28,10,0xffdf96,.16).setStrokeStyle(1,0xffdfaa,.78).setDepth(3).setBlendMode(Phaser.BlendModes.ADD);
    const arrow=this.add.text(p.x,p.y-4,'⌃',{fontSize:'15px',color:'#fff0bc',stroke:'#493722',strokeThickness:2,resolution:4}).setOrigin(.5).setRotation(Math.atan2(cy-p.y,cx-p.x)+Math.PI/2).setDepth(9000);
    this.portalMarks.push({s:h,glow,arrow});}
   return t});
  // 家园锁定提示直接放在入口前；累计登录日与自然经过天数不同。
  if(this.mapId==='home')M.hotspots.filter(h=>h.game==='hut'||h.game==='field').forEach(h=>{
   const t=this.add.text(h.x+h.w/2,h.y+h.h+18,HomeAccess.entryHint(h.game,Robe.days),{fontFamily:'"LXGW WenKai Sub","KaiTi",serif',fontSize:'9px',color:'#fff3d6',backgroundColor:'#3a2c22cc',padding:{x:3,y:2},resolution:8}).setOrigin(.5,0).setDepth(9000);
   t.signAnchor={x:t.x,y:t.y};this.signs.push(t);
  });
  this.moved=0;
  if(this.mapId==='east')this.time.delayedCall(600,()=>Tasks.hit('east'));
  if(this.mapId==='dao')this.time.delayedCall(600,()=>Tasks.hit('dao'));
  if(M.plots){this.plotImgs=[];this.drawPlots()}
  if(M.fieldBeds){this.homeFieldImgs=[];this.drawHomeField()}
  const cam=this.cameras.main;cam.setBounds(0,0,M.w,M.h);cam.startFollow(this.hero,true,.12,.12);cam.setRoundPixels(true);
  if(window.AmbientFX)AmbientFX.mount(this);
  this.fitCamera();this.scale.on('resize',this.fitCamera,this);
  this.events.once('shutdown',()=>this.scale.off('resize',this.fitCamera,this));
  this.keys=this.input.keyboard.addKeys('UP,DOWN,LEFT,RIGHT,W,A,S,D,SPACE,E,ENTER');
  this.target=null;this.stepT=0;
  // 指针：短按=点地移动；拖动=虚拟摇杆
  this.joy=null;
  this.input.on('pointerdown',p=>{if(Dialog.open){if(Dialog.canAdvance())Dialog.next();return}if(Game.ui.blocked()||!Game.onCanvas(p)||performance.now()-(Dialog.closedAt||0)<400)return;Game.cancelTaskGuide();this.joy={sx:p.x,sy:p.y,id:p.id,on:false,t:this.time.now}});
  this.input.on('pointermove',p=>{const j=this.joy;if(!j||p.id!==j.id||!p.isDown)return;const dx=p.x-j.sx,dy=p.y-j.sy;
    if(!j.on&&Math.hypot(dx,dy)>12){j.on=true;Game.ui.joyShow(j.sx,j.sy);this.target=null}
    if(j.on){const m=Math.min(1,Math.hypot(dx,dy)/45),a=Math.atan2(dy,dx);j.vx=Math.cos(a)*m;j.vy=Math.sin(a)*m;Game.ui.joyKnob(Math.cos(a)*m*32,Math.sin(a)*m*32)}});
  this.input.on('pointerup',p=>{const j=this.joy;if(!j||p.id!==j.id)return;
    if(!j.on&&this.time.now-j.t<400){
     const x=p.worldX,y=p.worldY;
     const hit=this.hots.filter(s=>s.npc?Math.abs(x-(s.x+s.w/2))<21&&y>s.y-42&&y<s.y+s.h+4:x>=s.x&&x<=s.x+s.w&&y>=s.y&&y<=s.y+s.h)
      .sort((a,b)=>Math.hypot(x-(a.x+a.w/2),y-(a.y+a.h/2))-Math.hypot(x-(b.x+b.w/2),y-(b.y+b.h/2)))[0];
     // 活动入口与人物、出口一样，到达后执行；采药、求签等会产生记录的操作仍需确认。
     if(hit)this.navigateHot(hit,!!(hit.npc||hit.to||hit.game));else this.navigateTo(x,y);
    }
    this.joy=null;Game.ui.joyHide()});
  // Phaser 在画布外松手会发另一事件；只结束所属摇杆，不执行短按导航。
  this.input.on('pointerupoutside',p=>{if(!this.joy||p.id!==this.joy.id)return;
   this.joy=null;this.hero.setVelocity(0,0);Game.ui.joyHide()});
  this.cameras.main.fadeIn(350,20,24,20);
  Game.ui.setPlace(M.name);Sfx.ambient(M.ambient);Sfx.music(M.music||this.mapId);
  // Z6：可互动处脚下光斑，走近时头顶出「！」
  this.marks=(this.hots.filter(s=>s.game||s.qian||s.slips||s.wild||s.npc)).map(s=>{
    const cx=s.x+s.w/2,cy=s.y+s.h-2;
    const glow=this.add.ellipse(cx,cy,this.mapId==='court'&&s.id==='bell'?42:Math.max(26,s.w*.85),12,0xffe08a,.22).setDepth(3).setBlendMode(Phaser.BlendModes.ADD);
    this.tweens.add({targets:glow,alpha:{from:.16,to:.42},scaleX:{from:.92,to:1.12},duration:900,yoyo:true,repeat:-1,ease:'Sine.easeInOut'});
    // NPC 热点靠近脚下，标记应根据人物贴图顶部定位，避免遮住脸。
    const person=s.npc&&this.npcs[s.npc],markY=person?person.y-person.displayHeight-12:s.y-16;
    const bang=this.add.text(cx,markY,'！',{fontSize:'14px',color:'#ffd896',fontStyle:'bold',stroke:'#2b1d16',strokeThickness:3,resolution:8}).setOrigin(.5).setDepth(9200).setVisible(false);
    this.tweens.add({targets:bang,alpha:{from:1,to:.55},y:bang.y-4,duration:700,yoyo:true,repeat:-1,ease:'Sine.easeInOut'});
    return {s,glow,bang};
  });
  this.hot=null;this._selectedHot=null;this.preparePortalEntries();Game.ui.setAct(null);window.__world=this;
  this.events.emit('ready');Game.onWorldReady&&Game.onWorldReady(this);
 }
 fitCamera(){const W=this.scale.width,H=this.scale.height;
  // 竖屏：可视宽约 270 原生像素（主角约占屏宽 1/6）；横屏：铺满宽度，至少显示约 300 高
  const z=Math.max(W/this.M.w,Math.min(W/270,H/300));this.cameras.main.setZoom(z)}
 updateSigns(time){const cam=this.cameras.main,v=cam.worldView,pad=4/cam.zoom;
  (this.signs||[]).forEach(t=>{if(t.portal){const s=t.portal,near=this.portalDistance(s)<110,blocked=this._portalBlocked&&this._portalBlocked.has(s.id),text=portalCueLabel(s,near,blocked);if(t.text!==text)t.setText(text)}});
  (this.portalMarks||[]).forEach(m=>{const near=this.portalDistance(m.s)<110,pulse=.72+Math.sin(time/700)*.18;m.glow.setAlpha(near?pulse:.35);m.arrow.setVisible(near).setAlpha(pulse)});
  // 把可见的 HUD 控件转换为世界坐标，路牌优先留在原位，重叠时移到附近空位。
  const canvas=this.game.canvas.getBoundingClientRect(),sx=cam.zoom*canvas.width/this.scale.width,sy=cam.zoom*canvas.height/this.scale.height;
  const controls=['#who','#hud .btns','#act','#hint'].map(selector=>{const el=document.querySelector(selector);if(!el)return null;
   const style=getComputedStyle(el),r=el.getBoundingClientRect();
   return style.display==='none'||style.visibility==='hidden'||+style.opacity===0||!r.width||!r.height?null:
    {left:v.left+(r.left-canvas.left)/sx,right:v.left+(r.right-canvas.left)/sx,top:v.top+(r.top-canvas.top)/sy,bottom:v.top+(r.bottom-canvas.top)/sy};
  }).filter(Boolean);
  (this.signs||[]).forEach(t=>{const a=t.signAnchor,w=t.displayWidth,h=t.displayHeight,ox=t.originX,oy=t.originY;
   const left=a.x-ox*w,right=a.x+(1-ox)*w,top=a.y-oy*h,bottom=a.y+(1-oy)*h;
   const near=right>=v.left-pad&&left<=v.right+pad&&bottom>=v.top-pad&&top<=v.bottom+pad;
   t.setVisible(near);if(!near)return;
   const minX=v.left+pad+ox*w,maxX=v.right-pad-(1-ox)*w,minY=v.top+pad+oy*h,maxY=v.bottom-pad-(1-oy)*h;
   const x=Phaser.Math.Clamp(a.x,minX,maxX),y=Phaser.Math.Clamp(a.y-1-Math.sin(time/900*Math.PI)*1,minY,maxY);
   const xs=[x],ys=[y];controls.forEach(c=>{xs.push(c.left-(1-ox)*w-pad,c.right+ox*w+pad);ys.push(c.top-(1-oy)*h-pad,c.bottom+oy*h+pad)});
   let best=null;xs.forEach(cx=>ys.forEach(cy=>{if(cx<minX||cx>maxX||cy<minY||cy>maxY)return;
    const l=cx-ox*w,r=cx+(1-ox)*w,top=cy-oy*h,b=cy+(1-oy)*h;
    if(controls.some(c=>l<c.right&&r>c.left&&top<c.bottom&&b>c.top))return;
    const dist=(cx-x)**2+(cy-y)**2;if(!best||dist<best.dist)best={x:cx,y:cy,dist};
   }));
   t.setPosition(best?best.x:x,best?best.y:y)});
 }
 ring(x,y){const c=this.add.circle(x,y,3,0xfff2c8,0).setStrokeStyle(1,0xfff2c8,.9).setDepth(9000);this.tweens.add({targets:c,radius:9,alpha:0,duration:420,onComplete:()=>c.destroy()})}
 navigateTo(x,y,after,options={}){
  const h=this.hero,route=WorldPath.find(this.navMap,{x:h.x,y:h.y},{x,y},options);
  this.target=null;this._navProgress=null;this._selectedHot=null;
  if(!route.points.length){Game.ui.toast('那里过不去',3200,this._navToastScope);return false}
  if(route.recovered){h.body.reset(route.start.x,route.start.y);h.setVelocity(0,0)}
  const points=route.points.slice(),first=points.shift();
  this.target={...first,path:points,reached:route.reached,after,guideToken:options.guideToken,onFailure:options.onFailure};this.ring(x,y);return route.reached;
 }
 navigateHot(s,activate=false,options={}){
  const area=s.approach||s,x=area.x+area.w/2,y=area.y+area.h/2,reach=s.to?6:s.npc?8:20;
  return this.navigateTo(x,y,()=>{if(options.guard&&!options.guard())return;if(options.onArrive)options.onArrive();this._selectedHot=s.to?null:s;this.hot=s.to?null:s;Game.ui.setAct(this.hot);if(activate)this.trigger(s,options.guard,options.guideToken)},
   {rect:area,reach,guideToken:options.guideToken,onFailure:options.onFailure});
 }
 portalDistance(s){const h=this.hero;return Math.hypot(Math.max(s.x-h.x,0,h.x-s.x-s.w),Math.max(s.y-h.y,0,h.y-s.y-s.h))}
 preparePortalEntries(){
  // 返回点可能靠近原门；先走出缓冲范围，再靠近才视为一次新的进门。
  this._portalBlocked=new Set(this.hots.filter(s=>s.to&&this.portalDistance(s)<=18).map(s=>s.id));
 }
 updatePortalEntries(){
  if(!this._portalBlocked)this.preparePortalEntries();
  const portals=this.hots.filter(s=>s.to);
  portals.forEach(s=>{if(this.portalDistance(s)>18)this._portalBlocked.delete(s.id)});
  // 带回调的热点引路先执行自身校验；普通点地路线经过门口时立即进入。
  if((this.target&&(this.target.after||this.target.guideToken!=null))||this._routeTransition||Game.ui.blocked()||Dialog.open)return;
  const portal=portals.filter(s=>!this._portalBlocked.has(s.id)&&this.portalDistance(s)<=8)
   .sort((a,b)=>this.portalDistance(a)-this.portalDistance(b))[0];
  if(portal)this.trigger(portal);
 }
 update(time,dt){
  Mini.tick(time);this.updateSigns(time);if(this.moved<60&&Game._coachT&&!document.getElementById('coach').classList.contains('hidden')){const h=this.hero;if(h.body&&(Math.abs(h.body.velocity.x)+Math.abs(h.body.velocity.y)>1))this.moved+=dt/16;if(this.moved>=60)Game.coachDone()}
  const h=this.hero,k=this.keys,sp=72;let vx=0,vy=0;
  // 自动门加载时停在门口；持续按住原方向不取消，新的操作仍可中断。
  const loading=this._routeTransition;
  if(loading&&loading.loading){
   const a=loading.joy,b=this.joy;
   if(a&&b&&b.on){const al=Math.hypot(a.vx,a.vy),bl=Math.hypot(b.vx||0,b.vy||0);if(bl>.15&&(al<=.15||(a.vx*b.vx+a.vy*b.vy)/(al*bl)<.94))Game.cancelAssetWait()}
   if(this._routeTransition===loading){h.setVelocity(0,0);h.anims.play('idle-'+this.face,true);return}
  }
  if(!Game.ui.blocked()){
   if(k.LEFT.isDown||k.A.isDown)vx=-1;else if(k.RIGHT.isDown||k.D.isDown)vx=1;
   if(k.UP.isDown||k.W.isDown)vy=-1;else if(k.DOWN.isDown||k.S.isDown)vy=1;
   if(vx||vy){Game.cancelTaskGuide();this.target=null;this._navProgress=null;this._selectedHot=null}
   else if(this.joy&&this.joy.on){vx=this.joy.vx||0;vy=this.joy.vy||0;if(vx||vy)this._selectedHot=null}
   else if(this.target&&!(Game._assetWait&&Game._assetWait.world===this)){const dx=this.target.x-h.x,dy=this.target.y-h.y,nav=Array.isArray(this.target.path);
    if(Math.hypot(dx,dy)<(nav?2:6)){
     if(nav&&this.target.path.length){const next=this.target.path.shift();this.target.x=next.x;this.target.y=next.y}
     else{const t=this.target;this.target=null;this._navProgress=null;if(t.reached===false)Game.ui.toast('那里过不去',3200,this._navToastScope);else if(t.after)t.after()}
    }else{vx=dx;vy=dy}}
   if((Phaser.Input.Keyboard.JustDown(k.SPACE)||Phaser.Input.Keyboard.JustDown(k.E)||Phaser.Input.Keyboard.JustDown(k.ENTER))&&this.hot)Game.ui.act()}
  else if(Dialog.open){const advance=Phaser.Input.Keyboard.JustDown(k.SPACE)||Phaser.Input.Keyboard.JustDown(k.E)||Phaser.Input.Keyboard.JustDown(k.ENTER);if(advance&&Dialog.canAdvance())Dialog.next()}
  // 若本帧按键开启了活动资源等待，不能再用本帧先前算出的方向恢复速度；已按住的摇杆明显转向则取消等待。
  const activityWait=Game._assetWait;
  if(activityWait&&activityWait.world===this){const a=activityWait.joy,b=this.joy;
   if(a&&b&&b.on){const al=Math.hypot(a.vx,a.vy),bl=Math.hypot(b.vx||0,b.vy||0);if(bl>.15&&(al<=.15||(a.vx*b.vx+a.vy*b.vy)/(al*bl)<.94))Game.cancelAssetWait()}
   if(Game._assetWait===activityWait){vx=0;vy=0}}
  const m=Math.hypot(vx,vy);
  if(m>0.15){let s=sp*Math.min(1,m);if(this.target&&Array.isArray(this.target.path))s=Math.min(s,m*1000/Math.max(1,dt));h.setVelocity(vx/m*s,vy/m*s);
   this.face=Math.abs(vx)>Math.abs(vy)?(vx<0?'left':'right'):(vy<0?'up':'down');h.anims.play('walk-'+this.face,true);
   this.stepT+=dt;if(this.stepT>290){this.stepT=0;Sfx.step();this.dust()}}
  else{h.setVelocity(0,0);h.anims.play('idle-'+this.face,true)}
  // 实际位置而不是仅依赖物理 blocked 标志，防止动态障碍或角落卡住输入。
  if(this.target&&!Game.ui.blocked()&&!(Game._assetWait&&Game._assetWait.world===this)){
   const p=this._navProgress;if(!p||Math.hypot(h.x-p.x,h.y-p.y)>3)this._navProgress={x:h.x,y:h.y,at:time,last:time};
   // 页面卡顿期间没有足够的物理更新机会，不能把间隔直接算成角色受阻。
   else{const gap=Math.max(0,time-(p.last??p.at));if(gap>250)p.at+=gap-250;p.last=time;
    if(time-p.at>1000){const t=this.target;this.target=null;this._navProgress=null;if(t.onFailure)t.onFailure();Game.ui.toast('那里过不去',3200,this._navToastScope)}}
  }else this._navProgress=null;
  h.setDepth(h.y);this.shadow.setPosition(Math.round(h.x),Math.round(h.y)-1).setDepth(h.y-1);
  if(this.ginkgoLocator)this.ginkgoLocator.setPosition(Math.round(h.x),Math.round(h.y)-1).setVisible(ginkgoCoversHero(this.ginkgoAlpha,h,510));
  const LF=this.M.leafFall;if(LF){this.leafT-=dt;if(this.leafT<=0){this.leafT=LF.every*(.6+Math.random()*.8);const l=this.add.image(LF.x+Math.random()*LF.w,LF.y+Math.random()*LF.h*.5,LF.keys[Math.floor(Math.random()*LF.keys.length)]).setDepth(8000).setAngle(Math.random()*360);
    l.t=0;l.ph=Math.random()*6.28;l.gy=l.y+LF.drop*(.7+Math.random()*.6);this.falling.push(l)}
   const s=dt/1000;this.falling=this.falling.filter(l=>{l.t+=s;if(l.y<l.gy){l.y+=20*s;l.x+=Math.sin(l.t*2.1+l.ph)*18*s;l.angle+=Math.cos(l.t*2.1+l.ph)*140*s;l.scaleY=.5+.5*Math.abs(Math.cos(l.t*2.7+l.ph))}else{l.setDepth(3);l.alpha-=s*.25}
    if(l.alpha<=0){l.destroy();return false}return true})}
  // 热点
  let hot=null,best=Infinity;for(const s of this.hots){if(s.to)continue;const cx=s.x+s.w/2,cy=s.y+s.h/2,r=Math.max(42,(s.w+s.h)/2+18),dist=Math.hypot(h.x-cx,h.y-cy);
   if((dist<r||(h.x>s.x-6&&h.x<s.x+s.w+6&&h.y>s.y-8&&h.y<s.y+s.h+14))&&dist<best){hot=s;best=dist}}
  // 用户主动点选的热点优先于相邻热点，直到下一次移动或重新选点。
  if(this._selectedHot&&!this.target)hot=this._selectedHot;
  if(this.marks){this.marks.forEach(m=>{const s=m.s,cx=s.x+s.w/2,cy=s.y+s.h/2;m.bang.setVisible(Math.hypot(h.x-cx,h.y-cy)<110)})}
  if(Dialog.open)hot=null;
  if(hot!==this.hot){this.hot=hot;Game.ui.setAct(hot)}
  this.updatePortalEntries();
 }
 drawPlots(){(this.plotImgs||[]).forEach(i=>i.destroy());this.plotImgs=[];const P=Dao.plots();
  this.M.plots.forEach(([x0,y0,x1,y1],i)=>{const p=P[i],st=Dao.plotStage(p);if(st==='empty')return;const tex=st==='ready'?Dao.HERBS[p.herb].tex:(st==='young'?'spr_h_young':'spr_h_seed');
   plantBed(this,[x0,y0,x1,y1],tex,st,this.plotImgs,y=>y)})}
 // 家园外观只读私人田；不要用 Dao.plots（道观药圃），也不要在查看地图时恢复或改写收获事务。
 drawHomeField(){(this.homeFieldImgs||[]).forEach(i=>i.destroy());this.homeFieldImgs=[];
  if(!this.M.fieldBeds||!Field.canEnter())return;const r=Field.read();if(!r.ok)return;
  this.M.fieldBeds.forEach((bed,i)=>{const p=r.value[i],st=Dao.plotStage(p);if(st==='empty')return;
   const tex=st==='ready'?Dao.HERBS[p.herb].tex:(st==='young'?'spr_h_young':'spr_h_seed');
   plantBed(this,bed,tex,st,this.homeFieldImgs,y=>y)})}
 dust(){const h=this.hero;for(let i=0;i<2;i++){const p=this.add.rectangle(h.x+(Math.random()*8-4),h.y-1,2,2,0xd8cdb2,.8).setDepth(h.y-2);this.tweens.add({targets:p,y:p.y-3-Math.random()*3,x:p.x+(Math.random()*6-3),alpha:0,duration:420,onComplete:()=>p.destroy()})}}
 trigger(s,guard,guideToken){
  if((s.game==='hut'||s.game==='field')&&!Game.homeAllowed(s.game))return;
  if(s.info){Game.ui.toast(s.label);return}
  if(s.qian){Dao.showQian();return}
  if(s.slips){Slips.draw();return}
  if(s.wild){const result=Dao.wild();if(!result.ok){Game.ui.toast(result.reason==='done'?'今天已经采过了，明天再来':'采药未能保存，请检查浏览器存储');return}Sfx.rustle();Game.ui.toast('采到一把 <b>'+Dao.HERBS[result.id].name+'</b>（药材 +1）');Tasks.hit('wild');return}
  if(s.npc){this.target=null;this.hero.setVelocity(0,0);Dialog.start(s.npc);return}
  if(s.to){if(this._routeTransition)return;if(!this._portalBlocked)this.preparePortalEntries();this._portalBlocked.add(s.id);
   this.target=null;this._navProgress=null;this._selectedHot=null;this.hot=null;this.hero.setVelocity(0,0);Game.ui.setAct(null);
   const files=mapAssets(s.to),from=this.mapId,version=Game._navVersion,anchor=()=>{const p=this.hero.body&&this.hero.body.position;return p&&Number.isFinite(p.x)&&Number.isFinite(p.y)?p:this.hero},x=anchor().x,y=anchor().y,marker={timer:null,guideToken,loading:!Game.assetsReady(files),joy:this.joy?{vx:this.joy.vx||0,vy:this.joy.vy||0}:null};this._routeTransition=marker;
   const clear=()=>{if(this._routeTransition===marker)this._routeTransition=null};
   const valid=()=>Game.started&&window.__world===this&&this.scene.isActive()&&!Game.ui.blocked()&&document.getElementById('lookPicker').classList.contains('hidden')&&this._routeTransition===marker&&this.mapId===from&&Game._navVersion===version&&Math.hypot(anchor().x-x,anchor().y-y)<2&&this.portalDistance(s)<=18&&(!guard||guard());
   const fail=()=>{clear();if(guideToken!=null)Game.cancelTaskGuide()};
   Game.waitForAssets(files,valid,()=>{marker.loading=false;Sfx.door();this.cameras.main.fadeOut(300,20,24,20);
    marker.timer=this.time.delayedCall(320,()=>{clear();if(!Game.started||this.mapId!==from||Game._navVersion!==version||(guard&&!guard())){this.cameras.main.fadeIn(180,20,24,20);return}this.scene.restart({map:s.to,spawn:s.spawn})})},{cancel:fail,fail});return}
  if(s.game){Game.startMinigame(s.game)}
 }
 celebrate(tiers){ // 合并解锁：一次光晕动画 + 一次提示
  const h=this.hero,last=tiers[tiers.length-1],c=Phaser.Display.Color.HexStringToColor(last.hex||'#f3ecdf').color;
  for(let k=0;k<3;k++){const g=this.add.circle(h.x,h.y-20,6,0xfff2c8,0).setStrokeStyle(2,k?c:0xfff2c8,.9).setDepth(9500);this.tweens.add({targets:g,radius:30+k*8,alpha:0,delay:k*220,duration:900,ease:'Cubic.easeOut',onComplete:()=>g.destroy()})}
  const glow=this.add.circle(h.x,h.y-20,22,0xfff2c8,.35).setDepth(h.depth-2).setBlendMode(Phaser.BlendModes.ADD);this.tweens.add({targets:glow,alpha:0,scale:1.6,duration:1500,onComplete:()=>glow.destroy()});
  for(let k=0;k<16;k++){const a=k/16*Math.PI*2,p=this.add.rectangle(h.x,h.y-20,2,2,k%2?c:0xfff2c8).setDepth(9501);this.tweens.add({targets:p,x:h.x+Math.cos(a)*26,y:h.y-28+Math.sin(a)*20,alpha:0,duration:1000+Math.random()*400,ease:'Quad.easeOut',onComplete:()=>p.destroy()})}
  this.tweens.add({targets:h,y:h.y-3,yoyo:true,duration:180,repeat:1});
  Sfx.chime();Game.setRobe(last,true);
 }
 robeTween(from,to){const o={t:0};this.tweens.add({targets:o,t:1,duration:1400,ease:'Sine.easeInOut',onUpdate:()=>this.robe.apply(from,to,o.t)})}
}

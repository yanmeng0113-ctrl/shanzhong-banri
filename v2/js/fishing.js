// 钓鱼：抛竿 → 等待 → 咬钩（限时起竿）→ 拉力条（按住上浮、松开下沉，让绿区罩住鱼）→ 收获，记入图鉴。
const FISH=[
 {id:'jil',name:'红白锦鲤',w:40,c1:'#f3ecdf',c2:'#d0573c',rare:1,min:24,max:46},
 {id:'jin',name:'黄金鲤',w:22,c1:'#e9b440',c2:'#f6d77a',rare:2,min:20,max:40},
 {id:'ji',name:'鲫鱼',w:30,c1:'#8d8f78',c2:'#b9b59a',rare:1,min:12,max:26},
 {id:'qing',name:'青鳉',w:22,c1:'#6e9aa0',c2:'#b7d3cf',rare:1,min:4,max:9},
 {id:'mo',name:'墨鳞鲤',w:6,c1:'#2f3436',c2:'#8a96a0',rare:3,min:35,max:60},
];
// 鱼的图标改用 Agnes 像素风透明底精灵；未解锁显示剪影
function fishImg(f,dim){const i=document.createElement('img');i.src='assets/fish/fish_'+f.id+(dim?'_sil':'')+'.png';i.alt=dim?'未解锁':f.name;i.className='fishimg';i.onload=()=>{i.style.width=Math.min(84,i.naturalWidth*2)+'px'};return i}

function saveFishToBook(id,size){
 const record=Store.read('fishbook');
 if(!record.ok)return null;
 const book=record.found?record.value:{};
 if(!book||typeof book!=='object'||Array.isArray(book))return null;
 const valid=Object.values(book).every(entry=>entry&&Number.isSafeInteger(entry.n)&&entry.n>=0&&
  Number.isSafeInteger(entry.max)&&entry.max>=0);
 if(!valid)return null;
 const previous=book[id]||{n:0,max:0};
 if(!Number.isSafeInteger(previous.n+1))return null;
 const updated={...book,[id]:{...previous,n:previous.n+1,max:Math.max(size,previous.max)}};
 if(!Store.set('fishbook',updated))return null;
 return {isNew:previous.n===0,species:FISH.filter(fish=>updated[fish.id]?.n>0).length};
}
class FishingScene extends Phaser.Scene{
 constructor(){super('Fishing')}
 create(){
  this.add.image(0,0,'map_court').setOrigin(0);
  const cam=this.cameras.main;cam.setBounds(0,0,480,856);this.fit();this.scale.on('resize',this.fit,this);this.events.once('shutdown',()=>{this.scale.off('resize',this.fit,this);this.cleanup()});
  cam.centerOn(110,630);cam.fadeIn(300,20,24,20);
  new Robe.RobeTex(this,'hero_src','hero_mask','hero');
  this.hero=this.add.sprite(128,646,'hero',10).setOrigin(.5,45/48).setDisplaySize(48,48).setDepth(646); // 左向待机：坐在木台边
  this.add.ellipse(128,645,18,6,0x2b1d16,.28).setDepth(645);
  this.line=this.add.graphics().setDepth(700);
  this.bob=this.add.container(0,0).setDepth(701).setVisible(false);
  this.bob.add([this.add.rectangle(0,0,3,4,0xf3ecdf),this.add.rectangle(0,-2,3,2,0xd0573c)]);
  this.state='idle';this.tipX=112;this.tipY=618;
  Game.ui.mgOpen('后院池塘 · 钓鱼','规则：浮漂下沉后 6 秒内点「起竿」，按住或松开让绿框罩住鱼',[{id:'cast',label:'抛竿'}]);
  this.bar=document.createElement('div');this.bar.id='reelbar';GameHTML.into(this.bar).value='<div id="rz"></div><div id="rf"></div><div id="rp"><i></i></div>';
  Object.assign(this.bar.style,{position:'fixed',width:'34px',background:'#1d231dcc',border:'2px solid #8a6f52',borderRadius:'10px',zIndex:16,display:'none',overflow:'hidden',pointerEvents:'none'});
  document.body.appendChild(this.bar);
  const st=(id,s)=>Object.assign(this.bar.querySelector(id).style,s);
  st('#rz',{position:'absolute',left:'3px',right:'3px',background:'#7fb38a99',border:'1px solid #b7e0bd',borderRadius:'6px'});
  st('#rf',{position:'absolute',left:'8px',right:'8px',height:'12px',background:'#e9b440',borderRadius:'50%',border:'2px solid #2b1d16'});
  st('#rp',{position:'absolute',left:'-14px',bottom:'0',width:'8px',height:'100%'});
  this.prog=document.createElement('div');Object.assign(this.prog.style,{position:'fixed',width:'8px',background:'#1d231dcc',border:'1px solid #8a6f52',borderRadius:'4px',zIndex:16,display:'none',pointerEvents:'none'});
  this.progIn=document.createElement('div');Object.assign(this.progIn.style,{position:'absolute',left:0,right:0,bottom:0,background:'#e9b36a',borderRadius:'4px'});this.prog.appendChild(this.progIn);document.body.appendChild(this.prog);
  this.reelLabel=document.createElement('div');this.reelLabel.id='reelLabel';this.reelLabel.textContent='拉力 · 绿框罩住鱼';
  Object.assign(this.reelLabel.style,{position:'fixed',width:'116px',padding:'3px 5px',color:'#fff3d6',background:'#1d231dcc',border:'1px solid #8a6f52',borderRadius:'6px',fontSize:'11px',textAlign:'center',zIndex:16,display:'none',pointerEvents:'none'});document.body.appendChild(this.reelLabel);
  this.holding=false;
  this.input.on('pointerdown',()=>{if(this.state==='reel')this.holding=true;else if(this.state==='bite')this.hook();else if(this.state==='idle'&&!Game.ui.blocked(true))this.cast()});
  this.input.on('pointerup',()=>this.holding=false);
  this.keySpace=this.input.keyboard.addKey('SPACE');
  this.keySpace.on('down',()=>{if(this.state==='reel')this.holding=true;else if(this.state==='bite')this.hook();else if(this.state==='idle')this.cast()});
  this.keySpace.on('up',()=>this.holding=false);
  Game.ui.onMgBtn=id=>{if(id==='cast')this.cast();if(id==='hook')this.hook();if(id==='again')this.reset();if(id==='record')this.recordCatch()};
  window.__fishing=this;
 }
 fit(){const W=this.scale.width,H=this.scale.height;this.cameras.main.setZoom(Math.max(W/480,Math.min(W/240,H/300)))}
 cleanup(){this.bar&&this.bar.remove();this.prog&&this.prog.remove();this.reelLabel&&this.reelLabel.remove();if(this._bt){this._bt.remove(false);this._bt=null}if(this.nibble){this.nibble.remove(false);this.nibble=null}if(this._prebite){this._prebite.remove(false);this._prebite=null}}
 layoutReel(){
  const c=this.cameras.main,r=this.game.canvas.getBoundingClientRect(),sx=r.width/c.width,sy=r.height/c.height;
  const x=r.left+(this.hero.x-c.worldView.x)*c.zoom*sx,y=r.top+(this.hero.y-c.worldView.y)*c.zoom*sy;
  const left=Math.max(10,r.left+10),right=Math.min(innerWidth,r.right)-10;
  const height=Math.min(280,Math.max(110,r.height*.4),Math.max(110,r.height-160));
  const radius=Math.min(70,this.hero.displayWidth*c.zoom*sx/2);let bx=x+radius+12;
  if(bx+54>right)bx=x-radius-66;bx=Math.max(left,Math.min(right-54,bx));
  const top=Math.max(r.top+80,Math.min(r.bottom-height-48,y-height/2));
  Object.assign(this.bar.style,{left:bx+'px',top:top+'px',height:height+'px'});
  Object.assign(this.prog.style,{left:(bx+40)+'px',top:top+'px',height:height+'px'});
  Object.assign(this.reelLabel.style,{left:Math.max(left,Math.min(right-116,bx-30))+'px',top:(top-25)+'px'});
 }
 miss(why){Sfx.miss();this.reset();
  Game.ui.result({ok:false,why,got:[],taskId:'fish',extra:'歇一歇，再试一竿。浮漂下沉后 6 秒内点「起竿」，按住或松开让绿框罩住鱼。'})}
 drawLine(){this.line.clear();if(!this.bob.visible)return;this.line.lineStyle(1,0xf3ecdf,.8);this.line.beginPath();this.line.moveTo(this.tipX,this.tipY);
  const mx=(this.tipX+this.bob.x)/2,my=Math.max(this.tipY,this.bob.y)+6;const c=new Phaser.Curves.QuadraticBezier(new Phaser.Math.Vector2(this.tipX,this.tipY),new Phaser.Math.Vector2(mx,my),new Phaser.Math.Vector2(this.bob.x,this.bob.y));
  this.line.strokePoints(c.getPoints(10));
  this.line.lineStyle(1,0x6b462d,1);this.line.lineBetween(122,632,this.tipX,this.tipY)}
 cast(){if(this.state!=='idle')return;this.state='cast';Sfx.ui();this.hero.setFrame(11);
  const tx=40+Math.random()*30,ty=600+Math.random()*60;this.bob.setPosition(this.tipX,this.tipY).setVisible(true);
  this.tweens.add({targets:this.bob,x:tx,duration:600,ease:'Sine.easeOut'});
  this.tweens.add({targets:this.bob,y:{from:this.tipY,to:ty},duration:600,ease:t=>t<.5?-Math.sin(t*Math.PI)*0.6:t*1,onComplete:()=>{Sfx.splash();this.ripple(tx,ty,3);this.wait()}});
  Game.ui.mgInfo('静静等待……浮漂下沉点「起竿」，按住或松开让绿框罩住鱼');Game.ui.mgBtns([])}
 ripple(x,y,n=1){for(let i=0;i<n;i++){const r=this.add.ellipse(x,y+1,4,2).setStrokeStyle(1,0xd8ecec,.9).setDepth(699);this.tweens.add({targets:r,scaleX:4,scaleY:3,alpha:0,delay:i*180,duration:900,onComplete:()=>r.destroy()})}}
 wait(){this.state='wait';this.hero.setFrame(10);const t=1500+Math.random()*3000;
  this.nibble=this.time.addEvent({delay:700,loop:true,callback:()=>{if(Math.random()<.5){this.tweens.add({targets:this.bob,y:this.bob.y+1,yoyo:true,duration:120});this.ripple(this.bob.x,this.bob.y)}}});
  this._prebite=this.time.delayedCall(t-800,()=>{if(this.state!=='wait')return;Game.ui.mgInfo('浮漂轻轻晃了，留意下沉再起竿');this.tweens.add({targets:this.bob,y:this.bob.y+1,yoyo:true,repeat:2,duration:100});this.ripple(this.bob.x,this.bob.y)});
  this._bt=this.time.delayedCall(t,()=>this.bite())}
 bite(){if(this.state!=='wait')return;this.nibble.remove();this.state='bite';Sfx.bite();
  this.tweens.add({targets:this.bob,y:this.bob.y+3,duration:90,yoyo:true,repeat:3});this.ripple(this.bob.x,this.bob.y,2);
  const ex=this.add.text(this.bob.x,this.bob.y-14,'!',{fontSize:'14px',color:'#ffd896',fontStyle:'bold',stroke:'#2b1d16',strokeThickness:3}).setOrigin(.5).setDepth(800);this.tweens.add({targets:ex,y:ex.y-4,yoyo:true,repeat:3,duration:120,onComplete:()=>ex.destroy()});
  Game.ui.mgInfo('浮漂下沉了！马上点「起竿」，按住或松开让绿框罩住鱼');Game.ui.mgBtns([{id:'hook',label:'起竿！'}]);
  this._bt=this.time.delayedCall(6000,()=>{if(this.state==='bite'){this.miss('这次没赶上起竿，鱼儿游走了')}})}
 hook(){if(this.state!=='bite')return;if(this._bt)this._bt.remove(false);this.state='reel';Sfx.splash();
  // 选鱼（按权重）
  const pool=FISH.flatMap(f=>Array(f.w).fill(f));this.fish=pool[Math.floor(Math.random()*pool.length)];
  this.zone={y:.32,h:.36,v:0};this.fishPos={y:.5,t:.5,v:0};this.progress=.3;this.bar.style.display='block';this.prog.style.display='block';this.reelLabel.style.display='block';this.layoutReel();
  Game.ui.mgInfo('按住屏幕让绿框上浮，松开下沉——罩住鱼');Game.ui.mgBtns([])}
 reset(){this.state='idle';this.bob.setVisible(false);this.line.clear();this.hero.setFrame(10);this.bar.style.display='none';this.prog.style.display='none';this.reelLabel.style.display='none';if(this._bt){this._bt.remove(false);this._bt=null}if(this.nibble){this.nibble.remove(false);this.nibble=null}if(this._prebite){this._prebite.remove(false);this._prebite=null}
  Game.ui.mgInfo('规则：浮漂下沉后 6 秒内点「起竿」，按住或松开让绿框罩住鱼');Game.ui.mgBtns([{id:'cast',label:'抛竿'}])}
 land(){
  if(this.state!=='reel')return;
  this.state='unrecorded';
  this.catchSize=Math.round(this.fish.min+Math.random()*(this.fish.max-this.fish.min));
  this.catchDate=Tasks.today();
  this.bar.style.display='none';this.prog.style.display='none';this.reelLabel.style.display='none';
  this.bob.setVisible(false);this.line.clear();
  this.recordCatch();
 }
 recordCatch(){
  if(this.state!=='unrecorded')return;
  const f=this.fish,size=this.catchSize;
  const saved=saveFishToBook(f.id,size);
  if(!saved){
   Game.ui.mgInfo('钓到了'+f.name+'（'+size+' cm），图鉴暂时无法保存。可以在这里重试，离开活动会放走这条鱼。');
   Game.ui.mgBtns([{id:'record',label:'重试记录这条鱼'}]);
   return;
  }
  const {isNew,species}=saved;
  this.state='done';Sfx.catchJingle();Tasks.trackActivity('fish',1,this.catchDate);
  // 鱼跃出水面：从浮漂处弹到半空再落回
  const fs=this.add.image(this.bob.x,this.bob.y,'fish_'+f.id).setDepth(950).setScale(.8);this.ripple(this.bob.x,this.bob.y,3);
  this.tweens.add({targets:fs,y:this.bob.y-26,angle:-20,duration:420,ease:'Quad.easeOut',yoyo:true,hold:900,onComplete:()=>{Sfx.splash();this.ripple(fs.x,fs.y,2);fs.destroy()}});
  Game.ui.toast('<img src="assets/fish/fish_'+f.id+'.png" style="height:24px;image-rendering:pixelated;vertical-align:middle;margin-right:6px">'+(isNew?'<b>新图鉴！</b>':'')+f.name+' · '+size+' cm',3800);
  const caughtToday=this.catchDate===Tasks.today();
  if(caughtToday)Tasks.hit('fish',{quiet:true});
  Game.ui.mgInfo('再钓：浮漂下沉起竿，按住松开罩住鱼');
  Game.ui.mgBtns([{id:'again',label:'再钓一竿'}]);Game.refreshFish&&Game.refreshFish();Game.renderBag&&Game.renderBag();
  this.lastCatch={id:f.id,size,isNew};
  Game.ui.result({ok:true,why:'轻轻把鱼放回池中',got:[(isNew?'鱼类图鉴 +1 · 新记录「':'又钓到「')+f.name+'」','体长 '+size+' cm','鱼类图鉴 '+species+' / '+FISH.length],taskId:caughtToday?'fish':null})}
 update(time,dt){this.drawLine();if(this.state!=='reel')return;this.layoutReel();const s=dt/1000;const z=this.zone,f=this.fishPos;
  z.v+=(this.holding?1.25:-1.02)*s;z.v*=0.92;z.y=Math.max(0,Math.min(1-z.h,z.y+z.v*s*2));if(z.y===0||z.y===1-z.h)z.v*=-.3;
  if(Math.random()<s*(.8+this.fish.rare*.5)*.8)f.t=Math.random();f.v+=(f.t-f.y)*s*(2+this.fish.rare)*.75;f.v*=.95;f.y=Math.max(.02,Math.min(.98,f.y+f.v*s));
  const inside=f.y>=z.y&&f.y<=z.y+z.h;this.progress+=s*(inside?.28:-.15)/(1+(this.fish.rare-1)*.25);
  if(inside&&Math.random()<s*8)Sfx.reel();
  this.progress=Math.max(0,Math.min(1,this.progress));
  const H=this.bar.clientHeight;const rz=this.bar.querySelector('#rz'),rf=this.bar.querySelector('#rf');
  rz.style.bottom=(z.y*H)+'px';rz.style.height=(z.h*H)+'px';rf.style.bottom=(f.y*H-6)+'px';rz.style.background=inside?'#9fdcaacc':'#7fb38a77';
  this.progIn.style.height=(this.progress*100)+'%';
  this.bob.x+=Math.sin(time/120)*.2;
  if(this.progress>=1)this.land();else if(this.progress<=0){this.miss('鱼儿游出了绿框，轻轻游走了')}}
}

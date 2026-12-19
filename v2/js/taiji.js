// 当院晨练：跟明溪道长做简化的八段锦。道长先摆出动作，屏幕上出现方向提示，
// 在提示条走完前划屏 / 按方向键 / 点方向按钮，做对了主角就跟着摆出同一个动作。只计“跟上几拍”，不写任何功效。
var TaijiScene;
if(!globalThis.ActivityScripts?.isExpired()){
TaijiScene=class TaijiScene extends Phaser.Scene{
 constructor(){super('Taiji')}
 create(){
  this.MOVES={up:{f:1,name:'两手托天',arr:'↑'},right:{f:2,name:'单手上举',arr:'→'},down:{f:3,name:'马步冲拳',arr:'↓'},left:{f:4,name:'合掌收势',arr:'←'}};
  this.SEQ=['up','right','down','left','up','down','right','left'];this.BEAT=3400;this.WIN=2600;
  this.add.image(0,0,'map_dao').setOrigin(0);
  this.cx=211;this.cy=410;
  const sh=(x)=>this.add.ellipse(x,455,22,7,0x2b1d16,.3);sh(182);sh(240);
  this.dao=this.add.sprite(182,456,'daozhang',0).setOrigin(.5,54/56).setDisplaySize(56,56);
  this.dao.texture.setFilter(Phaser.Textures.FilterMode.LINEAR);
  this.robe=new Robe.RobeTex(this,'lian_src','lian_mask','hero_lian',{fw:56,fh:56,n:5,cols:5});this.robe.apply(Robe.cur,Robe.cur,1);
  this.hero=this.add.sprite(240,456,'hero_lian',0).setOrigin(.5,54/56).setDisplaySize(56,56);
  this.fx=this.add.graphics().setDepth(50);
  this.fit();this.scale.on('resize',this.fit,this);this.events.once('shutdown',()=>{this.scale.off('resize',this.fit,this);this.cleanup()});
  this.cameras.main.fadeIn(350,10,8,6);Sfx.ambient('forest');
  Game.ui.mgOpen('当院晨练 · 八段锦（简化）','明溪道长在前面做，你跟着比划。准备好了就点「开始」',[{id:'go',label:'开始'}]);
  this.cue=document.createElement('div');this.cue.className='taiji-cue';document.getElementById('mg').appendChild(this.cue);
  this.pad=document.createElement('div');this.pad.className='taiji-pad';GameHTML.into(this.pad).value=['up','left','down','right'].map(d=>'<button data-d="'+d+'">'+this.MOVES[d].arr+'</button>').join('');
  document.getElementById('mg').appendChild(this.pad);this.pad.style.display='none';
  this.bindPad();
  Game.ui.onMgBtn=id=>{if(id==='go')this.begin()};
  const K=this.input.keyboard;[['UP','up'],['W','up'],['DOWN','down'],['S','down'],['LEFT','left'],['A','left'],['RIGHT','right'],['D','right']].forEach(([k,d])=>K.on('keydown-'+k,e=>this.input_(d,'key',e)));
  this.input.on('pointerdown',p=>{this.sw=Game.onCanvas(p)?{x:p.x,y:p.y}:null});
  this.input.on('pointerup',p=>{if(!this.sw)return;const dx=p.x-this.sw.x,dy=p.y-this.sw.y;this.sw=null;if(Math.hypot(dx,dy)<30)return;
   this.input_(Math.abs(dx)>Math.abs(dy)?(dx>0?'right':'left'):(dy>0?'down':'up'),'swipe')});
  this.state='ready';this.i=-1;this.ok=0;this.log=[];this._timers=[];window.__taiji=this;
 }
 fit(){const W=this.scale.width,H=this.scale.height,cam=this.cameras.main;cam.setZoom(Math.max(W/320,H/320)*(W<H?1.15:1));cam.centerOn(this.cx,this.cy)}
 clearTimers(){
  if(this._timers)this._timers.forEach(timer=>timer&&timer.remove(false));
  this._timers=[];
 }
 cleanup(){this.clearTimers();this.cue&&this.cue.remove();this.pad&&this.pad.remove()}
 bindPad(){this.pad.querySelectorAll('button').forEach(b=>{
  b.addEventListener('pointerdown',e=>{e.stopPropagation();this.input_(b.dataset.d,'pad')});
  // 指针在按下时计分；键盘或辅助技术产生的 click(detail=0) 才在这里计分。
  b.addEventListener('click',e=>{e.stopPropagation();if(e.detail===0)this.input_(b.dataset.d,'pad')});
 })}
 waitCue(){GameHTML.into(this.cue).value='<div class="nm">稍候，准备下一式</div>'}
 begin(){this.clearTimers();this.state='play';this.i=-1;this.ok=0;this.log=[];Game.ui.mgBtns([]);this.pad.style.display='';
  Game.ui.mgInfo('划屏、方向键或下面的按钮都可以 · 慢一点也没关系');this.next()}
 next(){this.clearTimers();this.dao.setFrame(0);this.hero.setFrame(0);this.cur=null;this.waitCue();this.i++;
  if(this.i>=this.SEQ.length){this.finish();return}
  this._timers.push(this.time.delayedCall(500,()=>{if(this.state!=='play'||!this.scene?.isActive())return;
   const d=this.SEQ[this.i],m=this.MOVES[d];this.cur={d,t0:this.time.now,done:false};
   this.dao.setFrame(m.f);Sfx.tok&&Sfx.tok();this.say('现在按 '+m.arr+' · '+m.name);
   GameHTML.into(this.cue).value='<div class="arr">'+m.arr+'</div><div class="nm">跟着按 '+m.arr+' · '+m.name+' <small>'+(this.i+1)+'/'+this.SEQ.length+'</small></div><div class="bar"><i style="width:100%"></i></div>';
   this._timers.push(this.time.delayedCall(this.WIN,()=>{if(this.state!=='play'||!this.scene?.isActive())return;if(this.cur&&!this.cur.done){this.cur.done=true;this.log.push(0);this.say('这一拍时间到了，准备下一式');this.waitCue()}}));
   this._timers.push(this.time.delayedCall(this.BEAT-500,()=>{if(this.state!=='play'||!this.scene?.isActive())return;this.next()}))}))}
 input_(d,how,event){if(this.state!=='play'||(event&&event.repeat))return;if(!this.cur||this.cur.done){this.say('稍候，准备下一式');return}this.lastHow=how||'key';
  if(d!==this.cur.d){Sfx.soft();this.say('方向不一样，试试 '+this.MOVES[this.cur.d].arr+'（'+this.MOVES[this.cur.d].name+'）');return}
  this.cur.done=true;this.ok++;this.log.push(1);this.hero.setFrame(this.MOVES[d].f);this.waitCue();
  Sfx.qin([196,220,246.9,293.7][this.ok%4],{vol:.12});this.glow();this.say('跟上了 · '+this.MOVES[d].name);
  this.tweens.add({targets:this.hero,y:{from:458,to:456},duration:220,ease:'Quad.easeOut'})}
 say(t){Game.ui.mgInfo(t)}
 glow(){for(let k=0;k<2;k++){const c=this.add.ellipse(240,452,16,5).setStrokeStyle(1,0xfff3d6,.8).setDepth(40);this.tweens.add({targets:c,scaleX:3.4,scaleY:3.4,alpha:0,delay:k*160,duration:800,onComplete:()=>c.destroy()})}}
 finish(){if(this.state!=='play')return;this.clearTimers();
  this.state='done';this.pad.style.display='none';this.cue.replaceChildren();this.dao.setFrame(4);this.hero.setFrame(this.ok?4:0);
  const n=this.ok,tot=this.SEQ.length,r=Store.read('taiji_total'),prior=r.found?r.value:0;
  const saved=r.ok&&Number.isSafeInteger(prior)&&prior>=0&&Number.isSafeInteger(prior+1)&&Store.set('taiji_total',prior+1)===true;
  const saveNotice=saved?'':' · 本轮累计未保存';
  if(n>=5)Tasks.hit('taiji',{quiet:true});
  Game.ui.mgInfo('一套做完 · 跟上 '+n+' / '+tot+' 拍'+(n>=5?'。道长点点头：“明天再来。”':'。道长说：“不急，跟着走就好。”')+saveNotice);
  Sfx.qin(196,{vol:.14,glide:2});Game.ui.mgBtns([{id:'go',label:'再来一套'}]);
  Game.ui.result({ok:n>=5,why:(n>=5?'一套做完，道长点点头：“明天再来。”':'一套做完，道长说：“不急，跟着走就好。”')+saveNotice,got:['跟上 '+n+' / '+tot+' 拍'],taskId:'taiji'})}
 update(){if(this.state==='play'&&this.cur&&!this.cur.done){const b=this.cue.querySelector('.bar i');if(b)b.style.width=Math.max(0,100-(this.time.now-this.cur.t0)/this.WIN*100)+'%'}}
};
}

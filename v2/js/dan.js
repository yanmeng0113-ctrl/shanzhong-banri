// 丹房：用药圃收来的草药配成茶包或缝成香囊（不称仙丹，不写功效）。选方子 → 点炉子扇火 / 点布缝针 6 下 → 成品进山中记。
var DanScene;
if(!globalThis.ActivityScripts?.isExpired()){
DanScene=class DanScene extends Phaser.Scene{
 constructor(){super('Dan')}
 create(){
  this.add.image(0,0,'bg_dan').setOrigin(0);this.sx=160;this.sy=216;
  this.fire=this.add.ellipse(this.sx,this.sy,10,6,0xffa040,.0).setBlendMode(Phaser.BlendModes.ADD);
  this.hit=this.add.zone(160,190,80,80).setInteractive();this.hit.on('pointerdown',p=>{if(Game.onCanvas(p))this.work()});
  this.sew=this.add.image(220,210,'spr_p_sachet').setScale(1.5).setDepth(5).setVisible(false);
  this.input.keyboard.on('keydown-SPACE',e=>{if(!e.repeat&&e.target?.tagName!=='BUTTON')this.work()});
  this.fit();this.scale.on('resize',this.fit,this);this.events.once('shutdown',()=>{this.scale.off('resize',this.fit,this);if(this._doneTimer){this._doneTimer.remove(false);this._doneTimer=null}this.pick&&this.pick.remove();Game.ui.clearToast(this);if(window.__dan===this)delete window.__dan});
  this.cameras.main.fadeIn(350,10,8,6);Sfx.ambient('hall');Sfx.music('dan');
  Game.ui.mgOpen('丹房 · 煮茶缝香囊','',[]);Game.ui.onMgBtn=id=>this.button(id);
  this.pick=document.createElement('div');this.pick.id='mgPick';this.pick.className='danPick';this.pick.setAttribute('role','group');this.pick.setAttribute('aria-label','选择方子');document.getElementById('mg').appendChild(this.pick);
  this.state='pick';this.sel=null;this.draw();window.__dan=this;
 }
 fit(){
  const W=this.scale.width,H=this.scale.height,cam=this.cameras.main;
  if(!W||!H)return;
  // 细长屏幕上，按高度铺满会把香囊裁到画外；保留炉子与右侧整张小桌。
  const zoom=Math.min(Math.max(W,H)/320,W/190,H/150);
  cam.setBackgroundColor('#25281e');cam.setZoom(zoom);
  cam.centerOn(W<H?175:160,W<H?180:166);
 }
 button(id){if(id==='make')this.start();else if(id==='retry'&&this.state==='retry')this.done();else if(id==='cancel'&&['retry','pick'].includes(this.state)){this.state='pick';this.draw()}else if(id==='herb'&&this.state==='pick'&&Game.mg==='dan'&&!Game.ui.blocked(true))Game.goGuidedHot('dao','herb')}
 inventory(){return Dao.readInventory()}
 can(g,v){if(!Dao.GOODS[g])return false;v=v||this.inventory();return !!v&&Object.entries(Dao.GOODS[g].need).every(([k,n])=>Number.isSafeInteger(v.herbs[k])&&v.herbs[k]>=n)}
 needTxt(g,v){return Object.entries(Dao.GOODS[g].need).map(([k,n])=>{const count=v.herbs[k]===undefined?0:v.herbs[k];return Dao.HERBS[k].name+' '+(Number.isSafeInteger(count)&&count>=0?count:'—')+'/'+n}).join(' · ')}
 draw(){for(const p of this.stitches||[])p.destroy();this.stitches=[];if(this.sew)this.sew.setVisible(false);const v=this.inventory();if(!v){this.pick.style.display='none';Game.ui.mgInfo('库存暂时无法读取，请检查浏览器存储。');Game.ui.mgBtns([{id:'cancel',label:'重试读取'}]);return}
  if(this.sel&&!Dao.GOODS[this.sel])this.sel=null;if(!this.sel)this.sel=Object.keys(Dao.GOODS).find(g=>this.can(g,v))||null;
  const scroll=this.pick.scrollTop;
  GameHTML.into(this.pick).value=Object.entries(Dao.GOODS).map(([k,g])=>'<button type="button" class="pk'+(this.can(k,v)?'':' dis')+(k===this.sel?' sel':'')+'" data-k="'+k+'" aria-pressed="'+(k===this.sel)+'"><img alt="" src="assets/spr/'+g.tex.slice(4)+'.png"><span>'+g.name+' <small>'+this.needTxt(k,v)+(this.can(k,v)?'':' · 材料不足')+'</small></span></button>').join('');
  this.pick.scrollTop=scroll;
  this.pick.querySelectorAll('.pk').forEach(e=>{e.addEventListener('pointerdown',ev=>ev.stopPropagation());e.onclick=ev=>{ev.stopPropagation();Sfx.ui();this.sel=e.dataset.k;this.draw();const selected=this.pick.querySelector('[data-k="'+this.sel+'"]');if(selected)selected.focus({preventScroll:true})}});
  this.pick.style.display='';
  if(this.sel&&this.can(this.sel,v)){Game.ui.mgInfo('选一个方子，点「开始」。'+Dao.GOODS[this.sel].desc);Game.ui.mgBtns([{id:'make',label:'开始做'+Dao.GOODS[this.sel].name}])}
  else{const starter=Store.read('herb_starter'),first=starter.ok&&(!starter.found||starter.value===0||starter.value===false);
   const prefix=this.sel?Dao.GOODS[this.sel].name+'材料不足：'+this.needTxt(this.sel,v)+'。':'草药不够了。';
   Game.ui.mgInfo(prefix+(first?'首次去药圃可领一小篮草药。':'去药圃种一些（过一天能收），或在山脚路边采一把。'));Game.ui.mgBtns([{id:'herb',label:'前往药圃'}])}}
 start(){if(this.state!=='pick')return;const v=this.inventory();if(!v||!this.sel||!this.can(this.sel,v)){this.draw();return}const g=this.sel;
  this.state='work';this.n=0;this.goal=6;this.stitches=[];this.tea=g.startsWith('tea');this.workX=this.tea?160:220;this.workY=this.tea?190:210;this.hit.setPosition(this.workX,this.workY);this.sew.setVisible(!this.tea);this.pick.style.display='none';Game.ui.mgBtns([]);
  Game.ui.mgInfo(this.tea?'点炉子扇火，把水烧开（0/6）':'点桌上的香囊，缝一针（0/6）')}
 work(){if(this.state!=='work'||Game.ui.blocked(true))return;this.n++;
  if(this.tea){Sfx.sweep&&Sfx.sweep();this.fire.setAlpha(.3+this.n*.1).setScale(1+this.n*.25);this.tweens.add({targets:this.fire,scaleX:'+=.4',duration:120,yoyo:true});
   for(let k=0;k<2+this.n;k++){const s=this.add.circle(this.sx-14+Math.random()*28,150,2+Math.random()*2,0xf3ecdf,.5);this.tweens.add({targets:s,y:110-Math.random()*20,x:s.x+(Math.random()*16-8),alpha:0,scale:2.2,duration:1200+Math.random()*600,onComplete:()=>s.destroy()})}}
  else{Sfx.brush();const p=this.add.rectangle(this.workX+(this.n-3.5)*5,this.workY,3,1,0xc94a3a);(this.stitches??=[]).push(p);this.tweens.add({targets:p,alpha:{from:1,to:.6},duration:400})}
  Game.ui.mgInfo((this.tea?'扇火（':'缝针（')+this.n+'/6）');if(this.n>=this.goal)this.done()}
 done(){if(!['work','retry'].includes(this.state)||this.n<this.goal)return;const g=this.sel,v=this.inventory();
  if(!v||!this.can(g,v)){this.retry(v?'草药数量发生变化，材料不足。补齐后可重试，或返回选方子。':'库存暂时无法读取，请检查浏览器存储后重试。');return}
  const count=v.goods[g]===undefined?0:v.goods[g];if(!Number.isSafeInteger(count)||count<0||!Number.isSafeInteger(count+1)){this.retry('成品库存异常，暂时不能保存。');return}
  const event=Dao.prepareEvent(v,'dan',g);if(!event){this.retry('成品记录暂时无法保存，请检查浏览器存储后重试。');return}
  for(const [k,n] of Object.entries(Dao.GOODS[g].need)){v.herbs[k]-=n;if(v.herbs[k]===0)delete v.herbs[k]}v.goods[g]=count+1;
  if(!Store.set('inv',v)){this.retry('成品没有保存，请检查浏览器存储后重试。');return}
  this.state='done';for(const p of this.stitches||[])p.destroy();this.stitches=[];this.sew.setVisible(false);Game.ui.mgBtns([]);Game.renderBag&&Game.renderBag();
  const recorded=Dao.recoverPending();
  const totalText=recorded?'山中记 +1（累计做了 '+event.total+' 份）':'成品已保存，山中记待补写';
  Sfx.chime();
  Game.ui.result({ok:true,why:'做好一份「'+Dao.GOODS[g].name+'」',got:[totalText,'可以先收好，或选择一位朋友去送礼'],taskId:'dan',gift:g});
  const im=this.add.image(this.workX,this.workY,Dao.GOODS[g].tex).setScale(.5).setDepth(30);this.tweens.add({targets:im,y:this.workY-40,scale:2,duration:700,ease:'Back.easeOut'});
  this.tweens.add({targets:this.fire,alpha:0,duration:1500});
  this._doneTimer=this.time.delayedCall(900,()=>{if(!this.scene?.isActive()||this.state!=='done')return;
   if(!Game.ui.blocked(true))Game.ui.toast('做好一份 <b>'+Dao.GOODS[g].name+'</b>，已放入成品库存<br><span style="font-size:12px;opacity:.85">可以送给知了、松云师父或阿墨</span>',3000,this);
   this._doneTimer=this.time.delayedCall(1400,()=>{if(!this.scene?.isActive()||this.state!=='done')return;im.destroy();this.state='pick';this.draw()})})}
 retry(message){this.state='retry';Game.ui.mgInfo(message);Game.ui.mgBtns([{id:'retry',label:'重试保存'},{id:'cancel',label:'返回选方子',ghost:true}])}
};
}

// 药圃：选一种草药，点空地种下；可以浇水；按本地日期过了一天就能收（每块地收 2 份）。?date=YYYY-MM-DD 可模拟日期。
// 只种常见温和的草：薄荷、菊、艾草、金银花。不写任何功效。
// 每块地种两排、每排三株：后排小一点、前排大一点，根部落在垄沟上，脚下一块椭圆阴影（往右下偏，跟地图里树影同方向）。
// 药圃小游戏和道观地图共用这一个画法，保证两边透视一致。
function plantBed(scene,[x0,y0,x1,y1],tex,st,out,depth){const w=x1-x0,h=y1-y0,rows=[[.47,.68,0],[.9,.78,1]];
 rows.forEach(([fy,sc,r])=>{for(let k=0;k<3;k++){const x=x0+w*(k+.5)/3+(r?w*.06:-w*.06),y=y0+h*fy,s=st==='seed'?sc*.9:sc;
  const fr=scene.textures.get(tex).getSourceImage(),sw=fr.width*s;
  const sh=scene.add.ellipse(x+1.5,y-.5,sw*.85,Math.max(3,sw*.28),0x1a0e06,.38);out.push(sh);
  const im=scene.add.image(x,y+.5,tex).setOrigin(.5,1).setScale(s);out.push(im);
  if(depth!=null){sh.setDepth(depth(y)-.5);im.setDepth(depth(y))}
  if(st==='ready')scene.tweens.add({targets:im,angle:{from:-2.5,to:2.5},duration:1400+k*220+r*150,yoyo:true,repeat:-1,ease:'Sine.easeInOut'})}})}
class HerbScene extends Phaser.Scene{
 constructor(){super('Herb')}
 create(){
  this.add.image(0,0,'map_dao').setOrigin(0);this.beds=MAPS.dao.plots;this.cx=80;this.cy=470;
  this.tx=Farm.herbTransactions({read:k=>Store.read(k),write:(k,v)=>Store.set(k,v),herbs:Object.keys(Dao.HERBS),id:()=>globalThis.crypto&&crypto.randomUUID?crypto.randomUUID():Date.now().toString(36)+'-'+Math.random().toString(36).slice(2),today:()=>Dao.today(),onHarvest:(herb,date)=>Tasks.hitForDate('herb',date)});
  this.farm=Farm.create({beds:this.beds,read:()=>{const r=this.tx.readPlots();return r.ok?r.value:null},write:p=>Dao.setPlots(p),today:()=>Dao.today(),stage:p=>Dao.plotStage(p)});
  this.add.image(128,600,'spr_p_basket').setOrigin(.5,1);
  this.imgs=[];
  this.fit();this.scale.on('resize',this.fit,this);this.events.once('shutdown',()=>{this.scale.off('resize',this.fit,this);this.pick&&this.pick.remove();this.side&&this.side.remove()});
  this.cameras.main.fadeIn(350,10,8,6);Sfx.ambient('forest');
  Game.ui.mgOpen('药圃 · 种药采药','',[{id:'water',label:'浇水'}]);
  Game.ui.onMgBtn=id=>this.button(id);
  this.sel=null;this.side=document.createElement('div');this.side.id='herbSide';this.side.setAttribute('aria-hidden','true');document.getElementById('mg').appendChild(this.side);this.pick=document.createElement('div');this.pick.id='mgPick';this.pick.className='herbPick';this.pick.setAttribute('role','group');this.pick.setAttribute('aria-label','选择草药种子');document.getElementById('mg').appendChild(this.pick);
  this.pick.addEventListener('keydown',e=>{if((e.key==='Enter'||e.key===' ')&&e.target instanceof HTMLButtonElement){e.preventDefault();e.stopPropagation();if(!e.repeat)e.target.click()}});
  this.input.on('pointerdown',p=>{if(!Game.onCanvas(p)||Game.ui.blocked(true))return;const w=Game.pointerWorld(this,p);this.lastClick={x:w.x,y:w.y};const i=this.hitPlot(w.x,w.y);if(i>=0)this.tapPlot(i)});
  window.__herb=this;this.prepare();this.fit();
 }
 button(id){if(id==='water')this.water();else if(id==='retry')this.prepare();else if(id==='dan'&&!this.storageError&&Game.mg==='herb'&&!Game.ui.blocked(true))Game.goGuidedHot('dao','dan')}
 prepare(){const recovered=this.tx.recover();if(!recovered.ok){this.fail(recovered);return}const started=this.tx.starter();if(!started.ok){this.fail(started);return}
  this.storageError=false;Game.ui.mgBtns([{id:'water',label:'浇水'},{id:'dan',label:'前往丹房',ghost:true}]);this.draw();
  if(recovered.kind==='harvest'){Game.renderBag&&Game.renderBag();Game.ui.result({ok:true,why:'已恢复收获：'+Dao.HERBS[recovered.herb].name,got:['药材 +2，已放入山中记','可以拿去丹房煮茶或缝香囊'],taskId:'herb'})}
  if(recovered.kind==='starter'||started.kind==='starter')this.time.delayedCall(400,()=>Game.ui.toast('明溪道长赠草药各一份 · 可去丹房试试',2800));
 }
 fail(result){this.storageError=true;Game.ui.mgInfo(result.reason);Game.ui.mgBtns([{id:'retry',label:'重试保存'}]);if(this.pick)this.pick.replaceChildren();Game.ui.toast(result.reason)}
 fit(){
  // 将三畦置于标题和下方操作之间。竖屏右侧留出选种区，宽屏的选种区在左侧。
  const W=this.scale.width,H=this.scale.height,cam=this.cameras.main,por=W<H;
  const top=Math.min(H*.4,H<480?110:137),base=H-(H<480?50:68);
  const z=Math.max(.45,Math.min((base-top)/216,H/278,W/180));
  const side=W>=700&&H>=470?124:0,viewW=Math.min(W-side,480*z);
  const left=W>=700?Math.max(side,(W-viewW)/2):Math.max(0,(W-viewW)/2);
  cam.setViewport(left,0,viewW,H);cam.setZoom(z);
  cam.centerOn(por?Math.max(viewW/(2*z),73+48/z):viewW/(2*z),472+(H-top-base)/(2*z));
  if(this.side)this.side.style.width=left+'px';
  this.fs=[Math.min(15,14/z),Math.min(16,15/z)];if(this.pick)this.draw()
 }
 draw(){if(this.storageError)return;const r=this.tx.readPlots();if(!r.ok){this.fail({reason:'药圃存档暂时无法读取，请检查浏览器存储后重试'});return}const P=r.value;this.imgs.forEach(i=>i.destroy());this.imgs=[];
  this.beds.forEach(([x0,y0,x1,y1],i)=>{const p=P[i],st=Dao.plotStage(p);
   if(p&&p.water&&st!=='empty'){const wet=this.add.ellipse((x0+x1)/2,(y0+y1)/2+2,(x1-x0)*.92,(y1-y0)*.72,0x2a160c,.48);this.imgs.push(wet)}
   if(st==='empty'){if(this.sel){const outline=this.add.rectangle((x0+x1)/2,(y0+y1)/2,x1-x0,y1-y0).setStrokeStyle(2,0xffd896,.85);this.imgs.push(outline)}const t=this.add.text((x0+x1)/2,(y0+y1)/2,this.sel?'可种植':'空地',{fontSize:this.fs[1]+'px',color:'#f3e3c3',resolution:8}).setOrigin(.5).setAlpha(.85);this.imgs.push(t);return}
   const tex=st==='ready'?Dao.HERBS[p.herb].tex:'spr_h_young'; // 种下即见幼苗
   plantBed(this,[x0,y0,x1,y1],tex,st==='seed'?'young':st,this.imgs,null);
   const lbl=Dao.HERBS[p.herb].name+'\n'+(st==='ready'?'可以收了':st==='young'?'浇过水了':'刚种下');
   const t=this.add.text((x0+x1)/2,y0+3,lbl,{fontSize:this.fs[0]+'px',align:'center',color:st==='ready'?'#ffe2a0':'#f3e3c3',stroke:'#2b1d16',strokeThickness:this.fs[0]<8?1.5:2,resolution:8}).setOrigin(.5,0).setDepth(5);this.imgs.push(t)});
  GameHTML.into(this.pick).value=Object.entries(Dao.HERBS).map(([k,h])=>'<button type="button" class="pk'+(k===this.sel?' sel':'')+'" data-k="'+k+'" aria-pressed="'+(k===this.sel)+'"><img alt="" src="assets/spr/'+h.tex.slice(4)+'.png">'+h.name+' <small>'+Dao.count('herbs',k)+'</small></button>').join('');
  this.pick.querySelectorAll('.pk').forEach(e=>{e.addEventListener('pointerdown',ev=>ev.stopPropagation());e.onclick=ev=>{ev.stopPropagation();Sfx.ui();this.sel=e.dataset.k;this.draw();const selected=this.pick.querySelector('[data-k="'+this.sel+'"]');if(selected)selected.focus({preventScroll:true})}});
  const n=P.filter(p=>Dao.plotStage(p)==='ready').length;
  Game.ui.mgInfo((this.sel?'已选'+Dao.HERBS[this.sel].name+'，点空地种下':'选草药，再点空地')+' · 北京时间次日 0:00 可收'+(n?' · '+n+' 块已成熟':''))}
 hitPlot(x,y){return this.farm.hitPlot(x,y)}
 tapPlot(i){if(this.storageError||Game.ui.blocked(true))return;const r=this.tx?this.tx.readPlots():{ok:true,value:Dao.plots()};if(!r.ok){this.fail({reason:'药圃存档暂时无法读取，请检查浏览器存储后重试'});return}const P=r.value,p=P[i],st=Dao.plotStage(p);
  if(st==='empty'){if(!this.sel){Game.ui.toast('先选择一种种子');return}if(!this.farm.plant(i,this.sel)){Game.ui.toast('种植没有成功，请检查存档后重试');this.draw();return}Sfx.rustle();this.dirt(i);Tasks.hit('herb',{quiet:true});Game.ui.toast('种下'+Dao.HERBS[this.sel].name);Game.renderBag&&Game.renderBag();
    Game.ui.result({ok:true,why:'种下了'+Dao.HERBS[this.sel].name,got:['苗已经冒出来了','再登录 1 天可收（浇水后也一样）'],taskId:'herb'})}
  else if(st==='ready'){const result=this.tx.harvest(i,p);if(!result.ok){this.fail(result);return}const n=Dao.count('herbs',p.herb);Sfx.rustle();Sfx.chime();this.dirt(i);Game.ui.toast('收了 <b>'+Dao.HERBS[p.herb].name+' × 2</b>，山中记里现在有 '+n+' 份，可以拿去丹房');Game.renderBag&&Game.renderBag();
    Game.ui.result({ok:true,why:'收获了'+Dao.HERBS[p.herb].name,got:['药材 +2（山中记里现在有 '+n+' 份）','可以拿去丹房煮茶或缝香囊'],taskId:'herb'})}
  else{Sfx.soft();Game.ui.toast(Dao.HERBS[p.herb].name+'还小，再登录 1 天可收（北京时间明天 0:00 后）')}
  this.draw()}
 water(){if(this.storageError)return;const n=this.farm.water();
  if(n===false){Game.ui.toast('浇水没有成功，请检查存档后重试');return}
  if(!n){Game.ui.toast('没有需要浇水的地');return}Sfx.splash&&Sfx.splash(.3);Game.ui.toast('浇过水了 · 再登录 1 天可收');
  this.beds.forEach(([x0,y0,x1,y1])=>{for(let k=0;k<10;k++){const d=this.add.rectangle(x0+Math.random()*(x1-x0),y0-20,1,3,0xbfe0f0,.9);this.tweens.add({targets:d,y:y0+Math.random()*(y1-y0),alpha:0,duration:500+Math.random()*300,onComplete:()=>d.destroy()})}});
  this.time.delayedCall(500,()=>this.draw())}
 dirt(i){const [x0,y0,x1,y1]=this.beds[i];for(let k=0;k<8;k++){const p=this.add.rectangle((x0+x1)/2,(y0+y1)/2,2,2,0x7a5236);this.tweens.add({targets:p,x:p.x+(Math.random()*40-20),y:p.y-6-Math.random()*8,alpha:0,duration:500,onComplete:()=>p.destroy()})}}
}
